// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH695-HIT-POINT-MAXIMUM-DECREASE harm
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-failed-save-hit-point-maximum-decrease
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-aura-of-life-emanation-aura
// KERNEL-COVERAGE: parity-witness BATTLE.HIT_POINTS.MAXIMUM_DECREASE
//
// RAW: .references/srd-5.2.1/spells.md, "Harm": "The target makes a
// Constitution saving throw. On a failed save, it takes 14d6 Necrotic damage,
// and its Hit Point maximum is reduced by an amount equal to the Necrotic
// damage it took. On a successful save, it takes half as much damage only.
// This spell can't reduce a target's Hit Point maximum below 1."
// playing-the-game.md, "Hit Point Maximum of 0": "A creature dies if its Hit
// Point maximum reaches 0."
import { describe, expect, test } from "vitest";
import { Hp } from "@dnd/shared/types";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { SpellRecord } from "@dnd/surface/surface/types";
import auraOfLifeInput from "../../surface/content/aura_of_life.json";
import harmInput from "../../surface/content/harm.json";
import type {
  BattleFill,
  BattleRuntimeSession,
  BattleState,
} from "./unit-profile-admission.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleResolutionHolesForTest,
  concentrationSavingThrowFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { zeroHpLifecycleIsTerminal } from "./zero-hp-lifecycle.ts";
import type { CombatantId } from "./identity.ts";
import { combatantId } from "./identity.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellHoleInvocation,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

const harmUnitId = "harm";
const allyId = combatantId("unit-profile-harm-ally");

function spellRecordOf(input: unknown): SpellRecord {
  const unit = decodeUnitRecordSync(input);
  if (unit.kind !== "spell") throw new Error("Expected a spell record.");
  return unit;
}

const harm = spellRecordOf(harmInput);

// A synthetic drain like Harm's, but with no floor: its maximum may reach 0.
const floorlessDrainUnitId = "synthetic_floorless_drain";
const floorlessDrain = spellRecordOf({
  ...harmInput,
  id: floorlessDrainUnitId,
  name: "Synthetic Floorless Drain",
  mechanics: {
    ...harmInput.mechanics,
    phases: harmInput.mechanics.phases.map((phase) => ({
      ...phase,
      onFail: {
        ...phase.onFail,
        effects: phase.onFail.effects.map((effect) => {
          if (effect.kind !== "modify_max_hp") return effect;
          const { floor: _floor, ...rest } = effect;
          return rest;
        }),
      },
    })),
  },
});

function harmBattle(input: {
  readonly targetHp: number;
  readonly spells?: readonly SpellRecord[];
}): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: input.spells ?? [harm],
    spellSlots: [{ spellLevel: 6, count: 1 }],
    targetHp: input.targetHp,
    targetMaxHp: input.targetHp,
  });
}

// The target's damage roll after a failed or successful save: 14 dice.
function castAt(input: {
  readonly session: BattleRuntimeSession;
  readonly state?: BattleState;
  readonly spellId?: string;
  readonly casterId?: CombatantId;
  readonly targetId?: CombatantId;
  readonly succeeded: boolean;
  readonly dice: readonly number[];
}) {
  const state = input.state ?? input.session.state;
  const spellId = input.spellId ?? harmUnitId;
  const casterId = input.casterId ?? spellCasterId;
  const targetId = input.targetId ?? spellTargetId;
  const act = spellAct({
    session: battleRuntimeSessionForTest({ ...input.session, state }),
    spellId,
    slotLevel: 6,
  });
  const targetFill = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    spellId,
    casterId,
    targetId,
  );
  const savingThrow = requireResultHole(
    resolveBattleSubject({ state, subject: act.subject, fills: [targetFill] }),
    "savingThrowOutcome",
  );
  const saveFill = savingThrowOutcomeFill(savingThrow, [
    { targetId, succeeded: input.succeeded, withoutRoll: true as const },
  ]);
  const damageHole = requireResultHole(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [targetFill, saveFill],
    }),
    "rolledDice",
  );
  const fills: BattleFill[] = [
    targetFill,
    saveFill,
    damageRollFillWithGroups(damageHole, [input.dice]),
  ];
  const result = resolveBattleSubject({ state, subject: act.subject, fills });
  // A concentrating target keeps its Concentration.
  const concentration =
    result.tag === "needsHoles"
      ? battleResolutionHolesForTest(result).find(
          (hole) => hole.kind === "concentrationSavingThrow",
        )
      : undefined;
  return {
    savingThrow,
    result:
      concentration === undefined
        ? result
        : resolveBattleSubject({
            state,
            subject: act.subject,
            fills: [
              ...fills,
              concentrationSavingThrowFill(concentration, {
                succeeded: true,
                withoutRoll: true,
              }),
            ],
          }),
  };
}

function resolvedState(result: ReturnType<typeof castAt>["result"]) {
  if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
  return result.state;
}

function snapshotOf(state: BattleState, id: CombatantId) {
  const snapshot = snapshotBattle(state).combatants.find(
    (combatant) => combatant.combatantId === id,
  );
  if (snapshot === undefined) throw new Error("Expected the combatant.");
  return snapshot;
}

const dice = (total: number): readonly number[] => {
  // 14 dice of 1 to 6 that add up to total (14 to 84).
  const values = Array.from({ length: 14 }, () => 1);
  let remaining = total - 14;
  for (let index = 0; index < values.length && remaining > 0; index += 1) {
    const added = Math.min(5, remaining);
    values[index] = 1 + added;
    remaining -= added;
  }
  return values;
};

describe("Harm", () => {
  test("is a single-target Constitution save whose failure drains the maximum to a floor of 1", () => {
    const session = harmBattle({ targetHp: 100 });
    const { savingThrow } = castAt({
      session,
      succeeded: false,
      dice: dice(30),
    });
    expect(spellHoleInvocation(session, [savingThrow])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedDamage",
        ability: "con",
        targeting: { kind: "singleCombatant" },
        damage: {
          expr: { dice: 14, dieSize: 6, flat: 0 },
          damageType: "necrotic",
        },
        successDamage: "half",
        failedSavePostDamageRiders: [
          { kind: "hitPointMaximumDecrease", amount: "damageTaken", floor: 1 },
        ],
      }),
    );
  });

  test("a failed save reduces the maximum by the Necrotic damage taken", () => {
    const state = resolvedState(
      castAt({
        session: harmBattle({ targetHp: 100 }),
        succeeded: false,
        dice: dice(30),
      }).result,
    );
    expect(snapshotOf(state, spellTargetId)).toMatchObject({
      hp: 70,
      maxHp: 70,
    });
    expect(
      requireCombatant(state, spellTargetId).hitPointMaximumReduction,
    ).toBe(Hp(30));
  });

  test("a successful save deals half damage only", () => {
    const state = resolvedState(
      castAt({
        session: harmBattle({ targetHp: 100 }),
        succeeded: true,
        dice: dice(30),
      }).result,
    );
    expect(snapshotOf(state, spellTargetId)).toMatchObject({
      hp: 85,
      maxHp: 100,
    });
  });

  test("damage Temporary Hit Points absorb is damage taken, and Hit Points drop to the new maximum", () => {
    const session = harmBattle({ targetHp: 100 });
    const target = requireCombatant(session.state, spellTargetId);
    const withTemporary: BattleState = {
      ...session.state,
      combatants: new Map(session.state.combatants).set(spellTargetId, {
        ...target,
        tempHp: Hp(20),
      }),
    };
    const state = resolvedState(
      castAt({
        session,
        state: withTemporary,
        succeeded: false,
        dice: dice(30),
      }).result,
    );
    // 20 of the 30 go to Temporary Hit Points: 90 Hit Points, maximum 70.
    expect(snapshotOf(state, spellTargetId)).toMatchObject({
      hp: 70,
      maxHp: 70,
      tempHp: 0,
    });
  });

  test("it can't reduce the maximum below 1", () => {
    const state = resolvedState(
      castAt({
        session: harmBattle({ targetHp: 30 }),
        succeeded: false,
        dice: dice(40),
      }).result,
    );
    const target = requireCombatant(state, spellTargetId);
    expect(snapshotOf(state, spellTargetId)).toMatchObject({
      hp: 0,
      maxHp: 1,
    });
    expect(zeroHpLifecycleIsTerminal(target)).toBe(false);
  });

  test("a drain with no floor kills the creature when its maximum reaches 0", () => {
    const state = resolvedState(
      castAt({
        session: harmBattle({ targetHp: 60, spells: [floorlessDrain] }),
        spellId: floorlessDrainUnitId,
        succeeded: false,
        dice: dice(40),
      }).result,
    );
    // 40 damage leaves 20 Hit Points; the maximum drops to 20.
    expect(snapshotOf(state, spellTargetId)).toMatchObject({
      hp: 20,
      maxHp: 20,
    });
    const killed = resolvedState(
      castAt({
        session: harmBattle({ targetHp: 30, spells: [floorlessDrain] }),
        spellId: floorlessDrainUnitId,
        succeeded: false,
        dice: dice(30),
      }).result,
    );
    const target = requireCombatant(killed, spellTargetId);
    expect(snapshotOf(killed, spellTargetId)).toMatchObject({
      hp: 0,
      maxHp: 0,
    });
    expect(zeroHpLifecycleIsTerminal(target)).toBe(true);
  });
});

describe("Aura of Life against a drain", () => {
  const auraOfLife = spellRecordOf(auraOfLifeInput);

  function endedTurn(state: BattleState): BattleState {
    const result = endTurn({
      state,
      actorId: currentActorId(state),
      fills: [],
    });
    if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
    return result.state;
  }

  test("the caster in its aura takes the damage, Resisted, but keeps its maximum", () => {
    const session = spellBattle({
      preparedSpells: [auraOfLife],
      spellSlots: [{ spellLevel: 4, count: 1 }],
      casterHp: 100,
      casterMaxHp: 100,
      extraTargetIds: [allyId],
      extraTargetSpellcasting: wizardSpellcasting({
        preparedSpells: [harm],
        spellSlots: [{ spellLevel: 6, count: 1 }],
      }),
    });
    const auraAct = spellAct({
      session,
      spellId: "aura_of_life",
      slotLevel: 4,
    });
    const aura = resolveBattleSubject({
      state: session.state,
      subject: auraAct.subject,
      fills: [],
    });
    if (aura.tag !== "resolved") throw new Error(JSON.stringify(aura));
    const allyTurn = endedTurn(endedTurn(aura.state));
    expect(currentActorId(allyTurn)).toBe(allyId);
    const state = resolvedState(
      castAt({
        session,
        state: allyTurn,
        casterId: allyId,
        targetId: spellCasterId,
        succeeded: false,
        dice: dice(30),
      }).result,
    );
    expect(snapshotOf(state, spellCasterId)).toMatchObject({
      hp: 85,
      maxHp: 100,
    });
  });
});
