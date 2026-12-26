import { finiteConcentrationForTest } from "./finite-concentration.test-support.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L3-BEACON-OF-HOPE beacon_of_hope
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-saving-throw-advantage-and-maximized-healing
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.MAXIMIZED_HEALING
//
// RAW: .references/srd-5.2.1/spells.md, "Beacon of Hope": "Choose any number of
// creatures within range. For the duration, each target has Advantage on
// Wisdom saving throws and Death Saving Throws and regains the maximum number
// of Hit Points possible from any healing."
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { tickBattleStateDurationEffects } from "./battle-reducer/turn-boundary-lifecycle.ts";
import {
  beaconAllyId as allyId,
  beaconBattle,
  beaconOfHopeUnitId,
  castBeaconOfHope,
  deathSaveRollMode,
  healWithMassHealingWord,
  saveRollMode,
  withFreshTurn,
} from "./beacon-of-hope.test-support.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  type BattleRuntimeSession,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  breakBattleConcentration,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

function hp(state: BattleState, id: CombatantId): number {
  return Number(requireCombatant(state, id).hp);
}

function beaconEffects(state: BattleState, id: CombatantId) {
  return requireCombatant(state, id).activeEffects.map(({ kind }) => kind);
}

const BEACON_EFFECTS = [
  "savingThrowRollMode",
  "deathSavingThrowAdvantage",
  "hitPointRegainMaximized",
];

/** Heals with both dice of Mass Healing Word rolling a 1. */
function healWithMinimumRolls(
  session: BattleRuntimeSession,
  targetIds: readonly CombatantId[],
): BattleState {
  return healWithMassHealingWord(session, targetIds, [1, 1]);
}

describe("Beacon of Hope", () => {
  test("is a Magic action on any number of creatures within 30 feet, the caster among them", () => {
    const session = beaconBattle();
    const act = spellAct({ session, spellId: beaconOfHopeUnitId });
    const targets = requireHole(act.initialHoles, "spellTargetList");
    expect(targets).toMatchObject({
      choices: [spellCasterId, spellTargetId, allyId],
      minTargets: 1,
      maxTargets: 3,
    });
    expect(battleActSpellPresentation(act)?.invocation).toMatchObject({
      procedure: "savingThrowAdvantageAndMaximizedHealing",
    });
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          spellTargetListFill(targets, spellCasterId, beaconOfHopeUnitId, []),
        ],
      }).tag,
    ).toBe("invalid");

    const { state } = castBeaconOfHope(session, [spellCasterId, allyId]);
    expect(beaconEffects(state, spellCasterId)).toEqual(BEACON_EFFECTS);
    expect(beaconEffects(state, allyId)).toEqual(BEACON_EFFECTS);
    expect(beaconEffects(state, spellTargetId)).toEqual([]);
    expect(state.currentTurnResources.actionResources).toHaveLength(0);
    expect(requireCombatant(state, spellCasterId).concentration).not.toBeNull();
  });

  test("the effects survive saving and restoring the battle", () => {
    const session = castBeaconOfHope(beaconBattle(), [allyId]);
    const saved = Result.getOrThrow(
      retainBattleRuntimeContinuation(session, null),
    );
    const restored = Result.getOrThrow(restoreBattleRuntimeContinuation(saved));
    expect(
      requireCombatant(restored.session.state, allyId).activeEffects,
    ).toEqual(requireCombatant(session.state, allyId).activeEffects);
  });

  test("a level 4 Spell Slot gives the same effects", () => {
    const { state } = castBeaconOfHope(beaconBattle(), [allyId], 4);
    expect(beaconEffects(state, allyId)).toEqual(BEACON_EFFECTS);
  });

  test("gives Advantage on Wisdom saving throws and Death Saving Throws only", () => {
    const { state } = castBeaconOfHope(beaconBattle(), [allyId]);
    expect(saveRollMode(state, allyId, "wis")).toBe("advantage");
    expect(saveRollMode(state, allyId, "con")).toBeUndefined();
    expect(saveRollMode(state, allyId, "cha")).toBeUndefined();
    expect(deathSaveRollMode(state, allyId)).toBe("advantage");
    expect(saveRollMode(state, spellTargetId, "wis")).toBeUndefined();
    expect(deathSaveRollMode(state, spellTargetId)).toBeUndefined();
  });

  test("a healing roll counts as its maximum for the targets alone", () => {
    const beacon = withFreshTurn(castBeaconOfHope(beaconBattle(), [allyId]));
    const healed = healWithMinimumRolls(beacon, [allyId, spellTargetId]);
    expect(hp(healed, allyId)).toBe(1 + 8 + 3);
    expect(hp(healed, spellTargetId)).toBe(1 + 2 + 3);
  });

  test("maximized healing stops at the Hit Point maximum", () => {
    const beacon = withFreshTurn(
      castBeaconOfHope(beaconBattle({ extraTargetMaxHp: 6 }), [allyId]),
    );
    expect(hp(healWithMinimumRolls(beacon, [allyId]), allyId)).toBe(6);
  });

  test("a creature that can't regain Hit Points still regains none", () => {
    const { state, ...session } = withFreshTurn(
      castBeaconOfHope(beaconBattle(), [allyId]),
    );
    const ally = requireCombatant(state, allyId);
    const [effect] = ally.activeEffects;
    if (effect?.kind !== "savingThrowRollMode")
      throw new Error("Expected Beacon of Hope's saving throw Advantage.");
    const { effectRef, sourceProcedureRef } = effect;
    const prevented = battleRuntimeSessionForTest({
      ...session,
      state: {
        ...state,
        combatants: new Map(state.combatants).set(allyId, {
          ...ally,
          activeEffects: [
            ...ally.activeEffects,
            {
              kind: "hitPointRegainPrevented",
              effectRef,
              sourceProcedureRef,
              sourceCombatantId: spellTargetId,
              expiresAt: finiteConcentrationForTest(spellTargetId, {
                unit: "round",
                amount: 3,
              }),
            },
          ],
        }),
      },
    });
    expect(hp(healWithMinimumRolls(prevented, [allyId]), allyId)).toBe(1);
  });

  test("ends on every target with the caster's Concentration", () => {
    const { state } = castBeaconOfHope(beaconBattle(), [spellCasterId, allyId]);
    const ended = breakBattleConcentration(state, spellCasterId);
    expect(beaconEffects(ended, spellCasterId)).toEqual([]);
    expect(beaconEffects(ended, allyId)).toEqual([]);
    expect(saveRollMode(ended, allyId, "wis")).toBeUndefined();
    expect(deathSaveRollMode(ended, allyId)).toBeUndefined();
  });

  test("ends after one minute", () => {
    let { state } = castBeaconOfHope(beaconBattle(), [allyId]);
    for (let round = 1; round < 10; round += 1)
      state = tickBattleStateDurationEffects(state).value;
    expect(beaconEffects(state, allyId)).toEqual(BEACON_EFFECTS);
    state = tickBattleStateDurationEffects(state).value;
    expect(beaconEffects(state, allyId)).toEqual([]);
    expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
  });

  test("a recast ends the first casting's effects", () => {
    const first = withFreshTurn(castBeaconOfHope(beaconBattle(), [allyId]));
    const { state } = castBeaconOfHope(first, [spellTargetId]);
    expect(beaconEffects(state, allyId)).toEqual([]);
    expect(beaconEffects(state, spellTargetId)).toEqual(BEACON_EFFECTS);
  });
});
