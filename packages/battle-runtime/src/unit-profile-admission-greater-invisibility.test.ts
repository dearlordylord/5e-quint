// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L4-GREATER-INVISIBILITY greater_invisibility
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-direct-condition
import { describe, expect, test } from "vitest";
import { isConditionActiveEffectEndingBy } from "./active-effect/condition-ledger.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { tickDurationEffects } from "./battle-reducer/turn-boundary-lifecycle.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  requireCharacterSpellProcedureRefForTest,
  requireResolved,
} from "./battle-runtime.test-support.ts";
import type {
  BattleRuntimeSession,
  BattleState,
  CombatantId,
} from "./index.ts";
import {
  blurUnitId,
  invisibilityUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
  statBlockAttackAct,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellActInvocation,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  abilityModifier,
  breakBattleConcentration,
  combatantId,
  elapsedTimeTicks,
  endTurn,
  proficiencyBonus,
  resolveBattleSubject,
  spellSlotInvocationRef,
} from "./unit-profile-admission.test-support.ts";

const greaterInvisibilityUnitId = "greater_invisibility";
const greaterInvisibilityDurationTicks = elapsedTimeTicks(10);

describe("SPELLS-L4-GREATER-INVISIBILITY deterministic Greater Invisibility admission", () => {
  test.each([4, 5] as const)(
    "greater invisibility in a level %i slot takes one target for one minute",
    (slotLevel) => {
      const session = greaterInvisibilityBattle({ slotLevel });
      const act = spellAct({
        session,
        spellId: greaterInvisibilityUnitId,
        slotLevel,
      });

      expect({
        ...act.subject,
        invocation: battleActSpellPresentation(act)?.invocation,
      }).toMatchObject({
        tag: "actionSpell",
        actorId: spellCasterId,
        procedureRef: requireCharacterSpellProcedureRefForTest(
          session,
          spellCasterId,
          spellSlotInvocationRef(
            greaterInvisibilityUnitId,
            slotLevel,
            "directCondition",
          ),
        ),
        mode: { tag: "cast" },
      });
      expect(spellActInvocation(session, act)).toMatchObject({
        procedure: "directCondition",
        targeting: { kind: "targetList", minTargets: 1, maxTargets: 1 },
        activeEffect: {
          kind: "condition",
          sourceCombatantId: spellCasterId,
          conditions: ["invisible"],
          end: { kind: "expiry" },
          expiresAt: {
            kind: "concentration",
            combatantId: spellCasterId,
            durationTicks: greaterInvisibilityDurationTicks,
          },
        },
        rangeFeet: 5,
      });
    },
  );

  test("the Invisible target attacks with Advantage and stays Invisible after dealing damage", () => {
    const attackerId = combatantId(
      "unit-profile-greater-invisibility-attacker",
    );
    const session = greaterInvisibilityBattle({
      statBlockTargets: [
        {
          combatantId: attackerId,
          statBlock: statBlockWithCreatureType("humanoid"),
          initiative: 19,
        },
      ],
    });
    const cast = castGreaterInvisibility(session, attackerId);
    const { state } = requireResolved(
      endTurn({ state: cast, actorId: spellCasterId }),
    );
    const { subject } = statBlockAttackAct(
      battleRuntimeSessionForTest({ ...session, state }),
      attackerId,
      "Scimitar",
    );
    const targetFill = attackTargetFill(
      requireResultHole(
        resolveBattleSubject({ state, subject, fills: [] }),
        "targetChoice",
      ),
      attackerId,
      spellTargetId,
      [
        {
          kind: "attackTargetCannotSeeAttacker",
          attackerId,
          targetId: spellTargetId,
        },
      ],
    );
    const roll = requireResultHole(
      resolveBattleSubject({ state, subject, fills: [targetFill] }),
      "attackRoll",
    );
    expect(roll.rollMode).toBe("advantage");
    const rollFill = attackRollFill(roll, {
      total: 15,
      naturalD20: 10,
      rollMode: "advantage",
    });
    const damage = requireResultHole(
      resolveBattleSubject({ state, subject, fills: [targetFill, rollFill] }),
      "rolledDice",
    );
    const attacked = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          targetFill,
          rollFill,
          damageRollFillWithGroups(damage, [[1], [1]]),
        ],
      }),
    );

    expect(
      Number(requireCombatant(attacked.state, spellTargetId).hp),
    ).toBeLessThan(Number(requireCombatant(state, spellTargetId).hp));
    expect(invisibleEffects(attacked.state, attackerId)).toHaveLength(1);
  });

  test("the target stays Invisible after casting a spell", () => {
    const session = greaterInvisibilityBattle({
      targetSpellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [],
        preparedSpells: [spellRecord(blurUnitId)],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      },
    });
    const { state } = requireResolved(
      endTurn({
        state: castGreaterInvisibility(session, spellTargetId),
        actorId: spellCasterId,
      }),
    );
    const blur = spellAct({
      session: battleRuntimeSessionForTest({ ...session, state }),
      spellId: blurUnitId,
      slotLevel: 2,
    });
    const blurred = requireResolved(
      resolveBattleSubject({ state, subject: blur.subject, fills: [] }),
    );

    expect(invisibleEffects(blurred.state, spellTargetId)).toHaveLength(1);
    expect(
      requireCombatant(blurred.state, spellCasterId).concentration,
    ).not.toBeNull();
  });

  test("breaking Concentration ends greater invisibility", () => {
    const cast = castGreaterInvisibility(
      greaterInvisibilityBattle(),
      spellTargetId,
    );
    expect(invisibleEffects(cast, spellTargetId)).toHaveLength(1);
    expect(
      invisibleEffects(
        breakBattleConcentration(cast, spellCasterId),
        spellTargetId,
      ),
    ).toStrictEqual([]);
  });

  test("greater invisibility ends after ten rounds along with the caster's Concentration", () => {
    const cast = castGreaterInvisibility(
      greaterInvisibilityBattle(),
      spellTargetId,
    );
    const afterRounds = (rounds: number): BattleState =>
      Array.from({ length: rounds }).reduce<BattleState>(
        (state) => ({
          ...state,
          combatants: tickDurationEffects(state.combatants).value,
        }),
        cast,
      );

    expect(invisibleEffects(afterRounds(9), spellTargetId)).toHaveLength(1);
    expect(invisibleEffects(afterRounds(10), spellTargetId)).toStrictEqual([]);
    expect(
      requireCombatant(afterRounds(10), spellCasterId).concentration,
    ).toBeNull();
  });

  test("recasting greater invisibility replaces the earlier effect", () => {
    const session = greaterInvisibilityBattle();
    const cast = castGreaterInvisibility(session, spellTargetId);
    const targetTurn = requireResolved(
      endTurn({ state: cast, actorId: spellCasterId }),
    );
    const casterTurn = requireResolved(
      endTurn({ state: targetTurn.state, actorId: spellTargetId }),
    );
    expect(
      invisibleEffects(casterTurn.state, spellTargetId).map(
        ({ expiresAt }) => expiresAt,
      ),
    ).toMatchObject([{ durationTicks: 9 }]);

    const recast = castGreaterInvisibility(
      battleRuntimeSessionForTest({ ...session, state: casterTurn.state }),
      spellTargetId,
    );
    expect(
      invisibleEffects(recast, spellTargetId).map(({ expiresAt }) => expiresAt),
    ).toMatchObject([{ durationTicks: 10 }]);
  });

  test("greater invisibility takes the caster's Concentration from Invisibility", () => {
    const session = greaterInvisibilityBattle({
      preparedSpells: [
        spellRecord(greaterInvisibilityUnitId),
        spellRecord(invisibilityUnitId),
      ],
    });
    const invisibility = castOn(session, invisibilityUnitId, spellTargetId);
    const targetTurn = requireResolved(
      endTurn({ state: invisibility, actorId: spellCasterId }),
    );
    const casterTurn = requireResolved(
      endTurn({ state: targetTurn.state, actorId: spellTargetId }),
    );
    const greater = castGreaterInvisibility(
      battleRuntimeSessionForTest({ ...session, state: casterTurn.state }),
      spellTargetId,
    );

    expect(
      requireCombatant(greater, spellTargetId).activeEffects,
    ).toMatchObject([
      {
        kind: "condition",
        conditions: ["invisible"],
        end: { kind: "expiry" },
      },
    ]);
  });
});

function greaterInvisibilityBattle({
  slotLevel = 4,
  ...input
}: Partial<Parameters<typeof spellBattle>[0]> & {
  readonly slotLevel?: 4 | 5;
} = {}): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(greaterInvisibilityUnitId)],
    spellSlots: [{ spellLevel: slotLevel, count: 2 }],
    ...input,
  });
}

function castGreaterInvisibility(
  session: BattleRuntimeSession,
  targetId: CombatantId,
): BattleState {
  return castOn(session, greaterInvisibilityUnitId, targetId);
}

function castOn(
  session: BattleRuntimeSession,
  spellId: string,
  targetId: CombatantId,
): BattleState {
  const act = spellAct({ session, spellId, slotLevel: 4 });
  return requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        spellTargetListFill(
          requireHole(act.initialHoles, "spellTargetList"),
          spellCasterId,
          spellId,
          [targetId],
        ),
      ],
    }),
  ).state;
}

function invisibleEffects(state: BattleState, targetId: CombatantId) {
  return requireCombatant(state, targetId).activeEffects.filter((effect) =>
    isConditionActiveEffectEndingBy(effect, "expiry"),
  );
}
