import { Hp, movementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import { expect, test } from "vitest";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  battlePendingTransactionEnvelopeForSession,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  monksFocusResource,
  supportedBattleUnitRef,
  testMovementPath,
  heightenedStepOfTheWindCarryFillsForTest,
} from "./battle-runtime.test-support.ts";
import { battleTablePositionId, combatantId } from "./identity.ts";
import { discoverBattleActs } from "./battle-act-composition.ts";
import { endTurn, resolveBattleSubject, snapshotBattle } from "./index.ts";
import type { BattleFill } from "./battle-state-execution.ts";
import {
  spellCasterId,
  spellTargetId,
  spikeGrowthUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type Pending = Extract<
  BattleRuntimeTransactionResult,
  { readonly tag: "needsHoles" }
>;
function damageHole(result: Pending) {
  const frontier = result.resolution.envelope.frontier;
  if (frontier.kind !== "holes")
    throw new Error("Expected ordinary movement damage.");
  const roll = requireHole(frontier.holes, "rolledDice");
  if (!("areaMovementDistanceDamage" in roll))
    throw new Error("Expected the area damage owner.");
  return roll;
}

test("reopens independently scoped Spike Growth rolls for the carrier and carried creature", () => {
  const companionId = combatantId("spike-growth-carried-companion");
  const focusResource = monksFocusResource({ usesRemaining: 10 });
  const initial = spellBattle({
    casterClassLevels: [{ className: "druid", level: 3 }],
    preparedSpells: [spellRecord(spikeGrowthUnitId)],
    spellSlots: [
      { spellLevel: 1, count: 4 },
      { spellLevel: 2, count: 2 },
    ],
    targetClassLevels: [{ className: "monk", level: 10 }],
    targetResources: [focusResource],
    targetUnitRefs: [supportedBattleUnitRef(focusResource.unit)],
    targetHp: 40,
    targetMaxHp: 40,
    extraTargetIds: [companionId],
    extraTargetHp: 40,
    extraTargetMaxHp: 40,
  });
  const cast = spellAct({
    session: initial,
    spellId: spikeGrowthUnitId,
    slotLevel: 2,
  });
  const grown = resolveBattleSubject({
    state: initial.state,
    subject: cast.subject,
    fills: [
      spikeGrowthAreaFill(requireHole(cast.initialHoles, "spellAreaChoice")),
    ],
  });
  if (grown.tag !== "resolved")
    throw new Error("Expected actual Spike Growth to resolve.");
  const monkTurn = endTurn({ state: grown.state, actorId: spellCasterId });
  if (monkTurn.tag !== "resolved") throw new Error("Expected the Monk's turn.");
  const hazard = requireCombatant(
    monkTurn.state,
    spellCasterId,
  ).activeEffects.find(
    (effect) =>
      effect.kind === "areaMovementDistanceDamage" &&
      effect.sourceProcedureRef === cast.subject.procedureRef,
  );
  if (hazard?.kind !== "areaMovementDistanceDamage")
    throw new Error("Expected the live area created by that cast.");
  const focus = discoverBattleActs(
    battleRuntimeSessionWithState(initial, monkTurn.state),
  ).find(
    ({ subject }) =>
      subject.tag === "monkFocusOption" &&
      subject.actorId === spellTargetId &&
      subject.option === "stepOfTheWind" &&
      subject.mode === "focusDisengageDash" &&
      subject.speedKind === "walk",
  );
  if (focus?.subject.tag !== "monkFocusOption")
    throw new Error("Expected the paid Step of the Wind.");
  const stepped = resolveBattleSubject({
    state: monkTurn.state,
    subject: focus.subject,
    fills: heightenedStepOfTheWindCarryFillsForTest(
      { state: monkTurn.state, subject: focus.subject },
      companionId,
    ),
  });
  if (stepped.tag !== "resolved")
    throw new Error("Expected the paid carry to resolve.");
  const session = battleRuntimeSessionWithState(initial, stepped.state);
  const move = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "move" &&
      subject.actorId === spellTargetId,
  );
  if (move === undefined) throw new Error("Expected the carrier's Move.");

  const areaSource = (feet: number) => ({
    kind: "areaMovementDistanceDamage" as const,
    effectRef: hazard.effectRef,
    areaId: hazard.areaId,
    sourceCombatantId: spellCasterId,
    sourceProcedureRef: hazard.sourceProcedureRef,
    damageDistanceFeet: movementFeet(feet),
  });
  const placement = {
    combatantId: companionId,
    sourceProcedureRef: focus.subject.procedureRef,
    destinationId: battleTablePositionId("spikes-carried-destination"),
    areaCrossing: { kind: "movementDistanceDamage", sources: [areaSource(10)] },
  } as const;
  const moveFill = {
    kind: "movement",
    holeId: requireHole(move.initialHoles, "movement").holeId,
    value: {
      speedKind: "walk",
      path: testMovementPath(
        { distanceFeet: 5, difficultTerrain: "areaDifficultTerrain" },
        { distanceFeet: 5 },
      ),
      provokedOpportunityAttacks: [],
      areaDifficultTerrain: {
        kind: "areaDifficultTerrain",
        sources: [areaSource(5)],
      },
      carriedCreaturePlacement: placement,
    },
  } satisfies BattleFill;
  const operation = (...fills: BattleFill[]) => ({
    kind: "ordinarySubject" as const,
    subject: move.subject,
    fills,
  });
  const first = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: operation(moveFill),
  });
  if (first.tag !== "needsHoles")
    throw new Error("Expected carrier damage first.");
  const carrierRoll = damageHole(first);
  expect(carrierRoll.areaMovementDistanceDamage).toMatchObject({
    targetId: spellTargetId,
    effectRef: hazard.effectRef,
    distanceFeet: 5,
    damage: { expr: { dice: 2, dieSize: 4 } },
  });
  const carrierResult = damageRollFillWithGroups(carrierRoll, [[1, 1]]);
  const second = settleBattleRuntimeTransaction({
    session: first.resolution.session,
    transaction: first.transaction,
    operation: operation(carrierResult),
  });
  if (second.tag !== "needsHoles")
    throw new Error("Expected companion damage after carrier damage.");
  const companionRoll = damageHole(second);
  expect(companionRoll.holeId).not.toBe(carrierRoll.holeId);
  expect(companionRoll.areaMovementDistanceDamage).toMatchObject({
    targetId: companionId,
    effectRef: hazard.effectRef,
    distanceFeet: 5,
    damage: { expr: { dice: 2, dieSize: 4 } },
  });
  for (const pending of [first, second]) {
    expect(pending.resolution).not.toHaveProperty("movements");
    for (const id of [spellTargetId, companionId]) {
      expect(
        requireCombatant(pending.resolution.session.state, id),
      ).toMatchObject({
        hp: Hp(40),
        movementSpentFeet: 0,
        reactionAvailable: true,
      });
    }
  }
  const replacement = settleBattleRuntimeTransaction({
    session: second.resolution.session,
    transaction: second.transaction,
    operation: operation(
      damageRollFillWithGroups(carrierRoll, [[2, 1]]),
      damageRollFillWithGroups(companionRoll, [[2, 2]]),
    ),
  });
  expect(replacement.tag).toBe("invalid");

  const retained = Result.getOrThrow(
    retainBattleRuntimeContinuation(
      second.resolution.session,
      second.transaction,
    ),
  );
  const restored = Result.getOrThrow(
    restoreBattleRuntimeContinuation(structuredClone(retained)),
  );
  if (restored.transaction === null)
    throw new Error("Expected a restored pending Move.");
  expect(
    battlePendingTransactionEnvelopeForSession(
      restored.transaction,
      restored.session,
    ),
  ).toEqual({
    tag: "valid",
    envelope: second.resolution.envelope,
  });
  // The companion travels 10 feet in the area: 2d4 for each 5 of them.
  const settlesFrom = (
    from: Pick<Pending["resolution"], "session">,
    transaction: Pending["transaction"],
  ) => {
    const third = settleBattleRuntimeTransaction({
      session: from.session,
      transaction,
      operation: operation(damageRollFillWithGroups(companionRoll, [[2, 2]])),
    });
    if (third.tag !== "needsHoles")
      throw new Error("Expected the companion's next 5 feet.");
    const nextRoll = damageHole(third);
    expect(nextRoll.holeId).not.toBe(companionRoll.holeId);
    expect(nextRoll.areaMovementDistanceDamage).toEqual(
      companionRoll.areaMovementDistanceDamage,
    );
    return settleBattleRuntimeTransaction({
      session: third.resolution.session,
      transaction: third.transaction,
      operation: operation(damageRollFillWithGroups(nextRoll, [[2, 2]])),
    });
  };
  const resumed = settlesFrom(restored, restored.transaction);
  const uninterrupted = settlesFrom(second.resolution, second.transaction);
  if (resumed.tag !== "settled" || uninterrupted.tag !== "settled")
    throw new Error("Expected both Move resolutions to settle.");
  expect(snapshotBattle(resumed.resolution.session.state)).toEqual(
    snapshotBattle(uninterrupted.resolution.session.state),
  );
  expect(resumed.resolution.movements).toEqual(
    uninterrupted.resolution.movements,
  );
  expect(resumed.resolution.movements).toEqual([
    expect.objectContaining({
      moverId: spellTargetId,
      movementCostFeet: 15,
      carriedCreature: { ...placement, provokesOpportunityAttacks: false },
    }),
  ]);
  expect(
    requireCombatant(resumed.resolution.session.state, spellTargetId),
  ).toMatchObject({
    hp: Hp(38),
    movementSpentFeet: 15,
  });
  expect(
    requireCombatant(resumed.resolution.session.state, companionId),
  ).toMatchObject({
    hp: Hp(32),
    movementSpentFeet: 0,
    reactionAvailable: true,
  });
});
