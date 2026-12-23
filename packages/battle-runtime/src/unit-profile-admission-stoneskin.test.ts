// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L4-STONESKIN stoneskin
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.scalar-buff
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SCALAR_BUFF_ACTIVE_EFFECTS
import { describe, expect, test } from "vitest";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { tickDurationEffects } from "./battle-reducer/turn-boundary-lifecycle.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  requireCharacterSpellProcedureRefForTest,
  requireResolved,
} from "./battle-runtime.test-support.ts";
import type { BattleActiveEffect } from "./battle-state-execution.ts";
import type { BattleRuntimeSession, BattleState } from "./index.ts";
import {
  fireBoltUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  completedWeaponDamageInput,
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  knownWillingSpellTargetFill,
  spellAct,
  spellActInvocation,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  breakBattleConcentration,
  elapsedTimeTicks,
  endTurn,
  Hp,
  resolveBattleSubject,
  spellSlotInvocationRef,
} from "./unit-profile-admission.test-support.ts";

const stoneskinUnitId = "stoneskin";
const stoneskinDurationTicks = elapsedTimeTicks(600);

describe("SPELLS-L4-STONESKIN deterministic Stoneskin admission", () => {
  test("stoneskin admits as a level 4 touch buff with one Resistance per weapon damage type", () => {
    const session = stoneskinBattle();
    const act = spellAct({ session, spellId: stoneskinUnitId, slotLevel: 4 });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        spellCasterId,
        spellSlotInvocationRef(stoneskinUnitId, 4, "scalarBuff"),
      ),
      mode: { tag: "cast" },
    });
    expect(spellActInvocation(session, act)).toMatchObject({
      procedure: "scalarBuff",
      rangeFeet: 5,
      effect: {
        kind: "damageResistances",
        activeEffects: ["bludgeoning", "piercing", "slashing"].map(
          (damageType) => ({
            kind: "damageResistance",
            sourceCombatantId: spellCasterId,
            damageType,
            expiresAt: {
              kind: "concentration",
              combatantId: spellCasterId,
              durationTicks: stoneskinDurationTicks,
            },
          }),
        ),
      },
    });
  });

  test("stoneskin needs a willing target", () => {
    const session = stoneskinBattle();
    const act = spellAct({ session, spellId: stoneskinUnitId, slotLevel: 4 });
    const fill = spellTargetFill(
      requireHole(act.initialHoles, "targetChoice"),
      stoneskinUnitId,
      spellCasterId,
      spellTargetId,
    );

    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          {
            ...fill,
            spatialFacts: (fill.spatialFacts ?? []).filter(
              ({ kind }) => kind !== "spellTargetKnownWilling",
            ),
          },
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("stoneskin halves slashing damage and leaves fire damage alone", () => {
    const session = stoneskinBattle();
    const casterTurn = nextCasterTurn(castStoneskin(session));
    const targetHp = Number(requireCombatant(casterTurn, spellTargetId).hp);

    const weapon = requireResolved(
      resolveBattleSubject({
        state: casterTurn,
        ...completedWeaponDamageInput(casterTurn),
      }),
    );
    expect(requireCombatant(weapon.state, spellTargetId).hp).toBe(
      Hp(targetHp - 2),
    );

    const fireAct = spellAct({
      session: battleRuntimeSessionForTest({ ...session, state: casterTurn }),
      spellId: fireBoltUnitId,
    });
    const targetFill = spellTargetFill(
      requireHole(fireAct.initialHoles, "targetChoice"),
      fireBoltUnitId,
      spellCasterId,
      spellTargetId,
    );
    const attackFill = attackRollFill(
      requireResultHole(
        resolveBattleSubject({
          state: casterTurn,
          subject: fireAct.subject,
          fills: [targetFill],
        }),
        "attackRoll",
      ),
      { total: 18, naturalD20: 12 },
    );
    const damageHole = requireResultHole(
      resolveBattleSubject({
        state: casterTurn,
        subject: fireAct.subject,
        fills: [targetFill, attackFill],
      }),
      "rolledDice",
    );
    const fire = requireResolved(
      resolveBattleSubject({
        state: casterTurn,
        subject: fireAct.subject,
        fills: [
          targetFill,
          attackFill,
          damageRollFillWithGroups(damageHole, [[8]]),
        ],
      }),
    );
    expect(requireCombatant(fire.state, spellTargetId).hp).toBe(
      Hp(targetHp - 8),
    );
  });

  test("breaking Concentration ends every stoneskin Resistance", () => {
    const cast = castStoneskin(stoneskinBattle());
    expect(resistances(cast)).toHaveLength(3);
    expect(
      resistances(breakBattleConcentration(cast, spellCasterId)),
    ).toStrictEqual([]);
  });

  test("stoneskin expiry removes every Resistance and the caster's Concentration", () => {
    const cast = castStoneskin(stoneskinBattle());
    const target = requireCombatant(cast, spellTargetId);
    const expired = tickDurationEffects(
      new Map(cast.combatants).set(spellTargetId, {
        ...target,
        activeEffects: target.activeEffects.map((effect) =>
          effect.kind === "damageResistance" &&
          effect.expiresAt.kind === "concentration"
            ? {
                ...effect,
                expiresAt: {
                  ...effect.expiresAt,
                  durationTicks: elapsedTimeTicks(1),
                },
              }
            : effect,
        ),
      }),
    ).value;

    const expiredState = { ...cast, combatants: expired };
    expect(resistances(expiredState)).toStrictEqual([]);
    expect(
      requireCombatant(expiredState, spellCasterId).concentration,
    ).toBeNull();
  });

  test("recasting stoneskin replaces its own Resistances and keeps another source's", () => {
    const session = stoneskinBattle();
    const otherSource = battleProcedureExecutionRefForTest(
      "synthetic-stoneskin-unrelated",
    );
    const state = battleStateWithAllocatedEffectForTest({
      state: session.state,
      ownerId: spellTargetId,
      effect: {
        kind: "damageResistance",
        sourceProcedureRef: otherSource,
        sourceCombatantId: spellCasterId,
        damageType: "slashing",
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
      },
    });
    const casterTurn = nextCasterTurn(
      castStoneskin(battleRuntimeSessionForTest({ ...session, state })),
    );
    const recast = castStoneskin(
      battleRuntimeSessionForTest({ ...session, state: casterTurn }),
    );

    const effects = resistances(recast);
    expect(
      effects
        .filter(({ sourceProcedureRef }) => sourceProcedureRef === otherSource)
        .map(({ damageType }) => damageType),
    ).toStrictEqual(["slashing"]);
    expect(
      effects
        .filter(({ sourceProcedureRef }) => sourceProcedureRef !== otherSource)
        .map(({ damageType, expiresAt }) => ({ damageType, expiresAt })),
    ).toStrictEqual(
      ["bludgeoning", "piercing", "slashing"].map((damageType) => ({
        damageType,
        expiresAt: {
          kind: "concentration",
          combatantId: spellCasterId,
          durationTicks: stoneskinDurationTicks,
        },
      })),
    );
  });
});

function stoneskinBattle(): BattleRuntimeSession {
  return spellBattle({
    attack: zeroAbilityWeaponAttack("weapon_longsword"),
    cantrips: [spellRecord(fireBoltUnitId)],
    preparedSpells: [spellRecord(stoneskinUnitId)],
    spellSlots: [{ spellLevel: 4, count: 2 }],
  });
}

function castStoneskin(session: BattleRuntimeSession): BattleState {
  const act = spellAct({ session, spellId: stoneskinUnitId, slotLevel: 4 });
  return requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          requireHole(act.initialHoles, "targetChoice"),
          stoneskinUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    }),
  ).state;
}

function nextCasterTurn(state: BattleState): BattleState {
  const targetTurn = requireResolved(
    endTurn({ state, actorId: spellCasterId }),
  );
  return requireResolved(
    endTurn({ state: targetTurn.state, actorId: spellTargetId }),
  ).state;
}

function resistances(
  state: BattleState,
): readonly Extract<
  BattleActiveEffect,
  { readonly kind: "damageResistance" }
>[] {
  return requireCombatant(state, spellTargetId).activeEffects.filter(
    (effect) => effect.kind === "damageResistance",
  );
}
