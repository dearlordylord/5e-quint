// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L3-BESTOW-CURSE bestow_curse
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-bestow-curse
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CURSE_EFFECTS
// RAW: .references/srd-5.2.1/spells.md, "Bestow Curse", and "Combining Spell
// Effects": castings of one spell don't combine, the most recent applies.
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  ELAPSED_TIME_TICKS_PER_HOUR,
  ELAPSED_TIME_TICKS_PER_MINUTE,
} from "@dnd/shared-algebras/elapsed-time-algebra";
import { describe, expect, test } from "vitest";
import { breakBattleConcentration } from "./battle-reducer/damage-apply.ts";
import { turnBoundaryEffectLifecycleRouteForResolution } from "./battle-reducer/effect-lifecycle-routes.ts";
import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import {
  attackCurse,
  bestowCurseUnitId,
  curse,
  curseBattle,
  curseBystanderId,
  curseCasting,
  damageCurse,
  cursedTargetAttackRollMode,
  dodgeCurse,
  startCursedTurn,
  startTargetTurn,
  targetCheckRollMode,
  targetCurses,
  targetSaveRollMode,
  wisdomCurse,
  withFreshTurn,
} from "./bestow-curse.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { requireResolved } from "./battle-runtime.test-support.ts";
import {
  battleFrontierInterruptDecisionForState,
  type BattleFill,
  type BattleResolutionResult,
  type BattleRuntimeSession,
} from "./index.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  interruptDecisionFill,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  counterspellSeesCasterFact,
  counterspellTargetSpellcasting,
  endCasterTurnAndReadyTargetRayOfFrost,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  endTurn,
  resolveBattleInterrupt,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

function slotsLeft(session: { state: BattleRuntimeSession["state"] }) {
  const { origin } = requireCombatant(session.state, spellCasterId);
  if (origin.kind !== "character" || origin.spellcasting === undefined) {
    throw new Error("Expected a character spellcaster.");
  }
  return origin.spellcasting.spellSlots;
}

function decline(result: BattleResolutionResult) {
  if (result.tag !== "needsHoles") throw new Error("Expected a window.");
  const decision = battleFrontierInterruptDecisionForState(result.state);
  if (decision === null) throw new Error("Expected a Reaction decision.");
  const declined = resolveBattleInterrupt({
    state: result.state,
    fill: interruptDecisionFill(decision.decisionHole, {
      kind: "decline",
      responderId: spellTargetId,
    }),
  });
  if (declined.tag !== "needsHoles") throw new Error("Expected more holes.");
  return declined;
}

describe("casting Bestow Curse", () => {
  test("asks for the target, its Wisdom save and then the curse", () => {
    const casting = curseCasting(curseBattle());
    expect(casting.act.initialHoles.map(({ kind }) => kind)).toEqual([
      "targetChoice",
    ]);
    expect(casting.saveHole).toMatchObject({
      ability: "wis",
      dc: { kind: "caster_spell_save_dc" },
    });
    expect(casting.choiceHole().choices).toEqual([
      ...(["str", "dex", "con", "int", "wis", "cha"] as const).map(
        (ability) => ({ kind: "abilityDisadvantage", ability }),
      ),
      attackCurse,
      dodgeCurse,
      damageCurse,
    ]);
  });

  test("a target that saves isn't cursed, and the slot is spent", () => {
    const session = curseBattle();
    const casting = curseCasting(session);
    const { state } = requireResolved(casting.resolve([casting.save(true)]));
    expect(targetCurses(state)).toEqual([]);
    expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
    expect(slotsLeft({ state })).toEqual(
      [3, 4, 5, 6, 7, 8, 9].map((spellLevel) => ({
        slotPool: "spellcasting",
        spellLevel,
        count: 1,
        expended: spellLevel === 3 ? 1 : 0,
      })),
    );
  });

  test("refuses a curse for a target that saved, one it doesn't offer, and a second one", () => {
    const casting = curseCasting(curseBattle());
    const refused = { tag: "invalid", reason: "invalidFill" };
    expect(
      casting.resolve([casting.save(true), casting.choice(wisdomCurse)]),
    ).toMatchObject(refused);
    expect(
      casting.resolve([
        casting.save(false),
        casting.choice({
          kind: "turnStartDodge",
          save: {
            ability: "cha",
            dc: { kind: "caster_spell_save_dc" },
            failureForces: "dodge",
          },
        }),
      ]),
    ).toMatchObject(refused);
    expect(
      casting.resolve([
        casting.save(false),
        casting.choice(wisdomCurse),
        casting.choice(attackCurse),
      ]),
    ).toMatchObject(refused);
  });

  test("asks for each Reaction once: to the casting, then to the failed save, before the curse is picked", () => {
    const readied = endCasterTurnAndReadyTargetRayOfFrost({
      session: curseBattle({
        targetSpellcasting: {
          ...counterspellTargetSpellcasting(),
          cantrips: [spellRecord("ray_of_frost")],
        },
      }),
      casterId: spellCasterId,
    });
    const session = battleRuntimeSessionForTest({
      ...readied,
      state: requireResolved(
        endTurn({ state: readied.state, actorId: spellTargetId }),
      ).state,
    });
    const act = spellAct({ session, spellId: bestowCurseUnitId, slotLevel: 3 });
    const fills: BattleFill[] = [
      spellTargetFill(
        requireHole(act.initialHoles, "targetChoice"),
        bestowCurseUnitId,
        spellCasterId,
        spellTargetId,
      ),
      {
        kind: "targetSpatialFacts",
        holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
        spatialFacts: [counterspellSeesCasterFact(session)],
      },
    ];
    const castingWindow = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills,
    });
    expect(castingWindow).toMatchObject({ frontier: { trigger: "spellCast" } });
    const awaitingSave = decline(castingWindow);
    const failedSave = savingThrowOutcomeFill(
      requireResultHole(awaitingSave, "savingThrowOutcome"),
      [{ targetId: spellTargetId, succeeded: false, withoutRoll: true }],
    );
    const saveWindow = resolveBattleSubject({
      state: awaitingSave.state,
      subject: act.subject,
      fills: [...fills, failedSave],
    });
    expect(saveWindow).toMatchObject({ frontier: { trigger: "saveFailed" } });
    const awaitingChoice = decline(saveWindow);
    const choice = requireResultHole(awaitingChoice, "spellCurseChoice");
    const { state } = requireResolved(
      resolveBattleSubject({
        state: awaitingChoice.state,
        subject: act.subject,
        fills: [
          ...fills,
          failedSave,
          {
            kind: "spellCurseChoice",
            holeId: choice.holeId,
            value: wisdomCurse,
          },
        ],
      }),
    );
    expect(targetCurses(state)).toHaveLength(1);
  });
});

describe("Bestow Curse's duration", () => {
  const minute = ELAPSED_TIME_TICKS_PER_MINUTE;
  const hour = ELAPSED_TIME_TICKS_PER_HOUR;
  test.each([
    { slotLevel: 3, durationTicks: minute, concentration: true },
    { slotLevel: 4, durationTicks: 10 * minute, concentration: true },
    { slotLevel: 5, durationTicks: 8 * hour, concentration: false },
    { slotLevel: 6, durationTicks: 8 * hour, concentration: false },
    { slotLevel: 7, durationTicks: 24 * hour, concentration: false },
    { slotLevel: 8, durationTicks: 24 * hour, concentration: false },
  ])(
    "a level $slotLevel slot lasts $durationTicks rounds, Concentration $concentration",
    ({ slotLevel, durationTicks, concentration }) => {
      const { state } = curse(curseBattle(), wisdomCurse, slotLevel);
      expect(targetCurses(state).map(({ expiresAt }) => expiresAt)).toEqual([
        concentration
          ? {
              kind: "concentration",
              combatantId: spellCasterId,
              durationTicks,
            }
          : { kind: "duration", durationTicks },
      ]);
      expect(
        requireCombatant(state, spellCasterId).concentration !== null,
      ).toBe(concentration);
    },
  );

  test("a level 9 slot lasts until dispelled, without Concentration", () => {
    const { state } = curse(curseBattle(), wisdomCurse, 9);
    expect(targetCurses(state).map(({ expiresAt }) => expiresAt)).toEqual([
      { kind: "untilDispelled" },
    ]);
    expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
  });

  test("losing Concentration ends the curse of a level 4 slot, not of a level 5 slot", () => {
    const cursed = (slotLevel: number) =>
      targetCurses(
        breakBattleConcentration(
          curse(curseBattle(), wisdomCurse, slotLevel).state,
          spellCasterId,
        ),
      ).length;
    expect([cursed(4), cursed(5)]).toEqual([0, 1]);
  });

  test("a level 3 slot's curse ends after a minute", () => {
    let { state } = curse(curseBattle(), wisdomCurse);
    const cursedAfterRound: boolean[] = [];
    for (let round = 1; round <= 10; round += 1) {
      state = requireResolved(endTurn({ state, actorId: spellCasterId })).state;
      state = requireResolved(endTurn({ state, actorId: spellTargetId })).state;
      cursedAfterRound.push(targetCurses(state).length > 0);
    }
    expect(cursedAfterRound).toEqual([...Array(9).fill(true), false]);
  });
});

describe("the curses of Bestow Curse", () => {
  test("give Disadvantage on checks and saves with the picked ability only", () => {
    const { state } = curse(curseBattle(), wisdomCurse);
    expect(targetSaveRollMode(state, "wis")).toBe("disadvantage");
    expect(targetCheckRollMode(state, "wis")).toBe("disadvantage");
    expect(targetSaveRollMode(state, "int")).toBeUndefined();
    expect(targetCheckRollMode(state, "int")).toBeUndefined();
  });

  test("give Disadvantage on attack rolls against the caster only", () => {
    const session = curse(
      curseBattle({ extraTargetIds: [curseBystanderId] }),
      attackCurse,
    );
    const turn = requireResolved(startTargetTurn(session.state)).state;
    expect(cursedTargetAttackRollMode(session, turn, spellCasterId)).toBe(
      "disadvantage",
    );
    expect(
      cursedTargetAttackRollMode(session, turn, curseBystanderId),
    ).toBeUndefined();
  });

  test("a second casting replaces the first curse until it ends", () => {
    const first = curse(curseBattle(), wisdomCurse, 5);
    const second = curse(withFreshTurn(first), attackCurse, 3);
    expect(targetSaveRollMode(second.state, "wis")).toBeUndefined();
    const ended = breakBattleConcentration(second.state, spellCasterId);
    expect(targetSaveRollMode(ended, "wis")).toBe("disadvantage");
  });
});

describe("Bestow Curse's save at the start of the target's turns", () => {
  test("a failed save makes the target take the Dodge action", () => {
    const { state } = curse(curseBattle(), dodgeCurse);
    const save = requireResultHole(
      startTargetTurn(state),
      "savingThrowOutcome",
    );
    expect(save).toMatchObject({
      ability: "wis",
      spellTurnStartSave: {
        targetId: spellTargetId,
        sourceCombatantId: spellCasterId,
        save: { ability: "wis", failureForces: "dodge" },
      },
    });
    const turn = startCursedTurn(state, false);
    expect(requireCombatant(turn, spellTargetId).dodging).toBe(true);
    expect(turn.currentTurnResources).toEqual({
      ...startCursedTurn(state, true).currentTurnResources,
      actionResources: [],
      actionTakenThisTurn: true,
    });
  });

  test("a successful save leaves the turn alone and the curse in place", () => {
    const { state } = curse(curseBattle(), dodgeCurse);
    const turn = startCursedTurn(state, true);
    expect(requireCombatant(turn, spellTargetId).dodging).toBe(false);
    expect(targetCurses(turn)).toHaveLength(1);
    const casterTurn = requireResolved(
      endTurn({ state: turn, actorId: spellTargetId }),
    ).state;
    requireResultHole(startTargetTurn(casterTurn), "savingThrowOutcome");
  });

  test("isn't asked of a target that can't take the action", () => {
    const { state } = curse(curseBattle(), dodgeCurse);
    const target = requireCombatant(state, spellTargetId);
    if (target.positiveHpUnconscious !== null) {
      throw new Error("Expected a conscious target.");
    }
    const incapacitated = {
      ...state,
      combatants: new Map(state.combatants).set(spellTargetId, {
        ...target,
        standaloneConditions: applyCondition(
          target.standaloneConditions,
          "incapacitated",
        ),
      }),
    };
    const turn = requireResolved(startTargetTurn(incapacitated)).state;
    expect(requireCombatant(turn, spellTargetId).dodging).toBe(false);
  });

  test("isn't asked once a later casting's curse applies instead", () => {
    const first = curse(curseBattle(), dodgeCurse, 5);
    const second = curse(withFreshTurn(first), wisdomCurse, 6);
    requireResolved(startTargetTurn(second.state));
  });

  test("a save that names another creature is refused", () => {
    const { state } = curse(curseBattle(), dodgeCurse);
    const save = requireResultHole(
      startTargetTurn(state),
      "savingThrowOutcome",
    );
    expect(
      startTargetTurn(state, [
        savingThrowOutcomeFill(save, [
          { targetId: spellCasterId, succeeded: false, withoutRoll: true },
        ]),
      ]),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("routes the save as a turn-boundary effect's", () => {
    const { state } = curse(curseBattle(), dodgeCurse);
    const asked = startTargetTurn(state);
    const fill = savingThrowOutcomeFill(
      requireResultHole(asked, "savingThrowOutcome"),
      [{ targetId: spellTargetId, succeeded: false, withoutRoll: true }],
    );
    const subject = {
      tag: "runtimeCommand" as const,
      actorId: spellCasterId,
      command: "endTurn" as const,
    };
    expect(
      turnBoundaryEffectLifecycleRouteForResolution(
        { state, subject, fills: [] },
        asked,
      ),
    ).toEqual([
      {
        kind: "discoverBattleActs",
        subject: "turnBoundaryEffectLifecycle",
        holes: ["savingThrowOutcome"],
        owner: "battleTurnBoundary",
      },
    ]);
    expect(
      turnBoundaryEffectLifecycleRouteForResolution(
        { state, subject, fills: [fill] },
        startTargetTurn(state, [fill]),
      ),
    ).toEqual([
      {
        kind: "resolveBattleSubject",
        subject: "turnBoundaryEffectLifecycle",
        fill: "savingThrowOutcome",
        holes: [],
        owner: "battleActiveEffect",
      },
    ]);
  });
});
