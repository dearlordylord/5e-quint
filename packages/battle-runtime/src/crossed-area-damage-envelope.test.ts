// A host can read each question of a jump, and of a walk that a spell compels,
// while its route crosses another spell's area. SRD 5.2.1 spells.md:5145,
// "Spike Growth": "it takes 2d4 Piercing damage for every 5 feet it travels."
// The damage and the Concentration save after it refer to Spike Growth, and not
// to the spell that the act belongs to.
import { movementFeet } from "@dnd/shared/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { discoverBattleActs } from "./battle-act-composition.ts";
import { BattleCheckpointFrontierEnvelopeSchema } from "./battle-reducer/battle-codecs.ts";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import {
  concentrationSavingThrowFill,
  persistentAreaTraitAreaFill,
  requireResolved,
  testMovementPath,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { resolveBattleRuntimeSubject } from "./battle-session-execution.ts";
import type {
  BattleFill,
  BattleHole,
  BattleMovementHole,
  BattleOrdinaryMovementFillValue,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import { battleAreaId, type CombatantId } from "./identity.ts";
import { endTurn } from "./index.ts";
import { LANDS_ON_ROUGH_GROUND } from "./movement-question-facts.test-support.ts";
import {
  commandUnitId,
  jumpUnitId,
  spellCasterId,
  spellTargetId,
  spikeGrowthUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  executeCompelledFleeMovementFill,
  jumpSpellTargetListFill,
  savingThrowOutcomeFill,
  spellAct,
  spellTargetListFill,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type Answer = (hole: BattleHole) => BattleFill;

/** Answers each question of the act, once a host has read it. */
function plays(
  session: BattleRuntimeSession,
  subject: BattleSubject,
  answer: Answer,
): { readonly session: BattleRuntimeSession; readonly asked: string[] } {
  const fills: BattleFill[] = [];
  const asked: string[] = [];
  for (;;) {
    const result = resolveBattleRuntimeSubject({ session, subject, fills });
    if (result.tag === "resolved") return { session: result.session, asked };
    if (
      result.tag !== "needsHoles" ||
      result.envelope.frontier.kind !== "holes"
    )
      throw new Error(JSON.stringify(result));
    const { envelope } = result;
    expect(
      Schema.decodeUnknownSync(BattleCheckpointFrontierEnvelopeSchema)(
        Schema.encodeSync(BattleCheckpointFrontierEnvelopeSchema)(envelope),
      ),
    ).toEqual(envelope);
    const [hole] = result.envelope.frontier.holes;
    asked.push(hole.kind);
    fills.push(answer(hole));
  }
}

const afterTurnOf = (
  session: BattleRuntimeSession,
  actorId: CombatantId,
): BattleRuntimeSession =>
  battleRuntimeSessionWithState(
    session,
    requireResolved(endTurn({ state: session.state, actorId })).state,
  );

/** The target concentrates on Fog Cloud while the caster's spikes stand. */
function concentratesAmongSpikes(spellId: string): BattleRuntimeSession {
  const session = spellBattle({
    preparedSpells: [spellRecord(spikeGrowthUnitId), spellRecord(spellId)],
    spellSlots: [
      { spellLevel: 1, count: 1 },
      { spellLevel: 2, count: 1 },
    ],
    targetSpellcasting: wizardSpellcasting({
      preparedSpells: [spellRecord("fog_cloud")],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    }),
    targetHp: 60,
    targetMaxHp: 60,
  });
  const spikes = spellAct({
    session,
    spellId: spikeGrowthUnitId,
    slotLevel: 2,
  });
  const targetTurn = afterTurnOf(
    plays(session, spikes.subject, (hole) =>
      spikeGrowthAreaFill(requireHole([hole], "spellAreaChoice")),
    ).session,
    spellCasterId,
  );
  const fog = spellAct({
    session: targetTurn,
    spellId: "fog_cloud",
    slotLevel: 1,
  });
  return afterTurnOf(
    plays(targetTurn, fog.subject, (hole) =>
      persistentAreaTraitAreaFill(
        requireHole([hole], "spellAreaChoice"),
        battleAreaId("fog"),
      ),
    ).session,
    spellTargetId,
  );
}

/** Goes this far through the spikes, which the question names. */
function crossesSpikes(
  hole: BattleMovementHole,
  distanceFeet: number,
  route: Partial<BattleOrdinaryMovementFillValue>,
): BattleFill {
  const request = hole.factRequests.find(
    (candidate) => candidate.kind === "areaDifficultTerrain",
  );
  if (request === undefined) throw new Error("Expected the area's request.");
  const sources = request.sources.flatMap(({ kind, ...area }) =>
    kind === "areaMovementDistanceDamage"
      ? [{ kind, ...area, damageDistanceFeet: movementFeet(distanceFeet) }]
      : [],
  );
  return {
    kind: "movement",
    holeId: hole.holeId,
    value: {
      speedKind: "walk",
      path: testMovementPath({
        distanceFeet,
        difficultTerrain: "areaDifficultTerrain",
      }),
      provokedOpportunityAttacks: [],
      areaDifficultTerrain: { kind: request.kind, sources },
      ...route,
    },
  };
}

/** The spikes hurt the mover, and it keeps its Concentration. */
const isHurt: Answer = (hole) =>
  hole.kind === "rolledDice" && "areaMovementDistanceDamage" in hole
    ? damageRollFillWithGroups(hole, [
        Array<number>(hole.areaMovementDistanceDamage.damage.expr.dice).fill(2),
      ])
    : concentrationSavingThrowFill(hole, true);

const flees: Answer = (hole) => {
  if (hole.kind !== "movement") return isHurt(hole);
  const distanceFeet = Number(hole.movementBudgetFeet) / 2;
  const { compelledFlee } = executeCompelledFleeMovementFill(hole, {
    distanceFeet,
    provokedOpportunityAttacks: [],
  }).value;
  if (compelledFlee === undefined) throw new Error("Expected the flight.");
  return crossesSpikes(hole, distanceFeet, { compelledFlee });
};

const jumps: Answer = (hole) => {
  if (hole.kind !== "movement") return isHurt(hole);
  const landing = hole.factRequests.find(
    (request) => request.kind === "fixedCostMovementReplacement",
  );
  if (landing === undefined) throw new Error("Expected the jump's request.");
  const {
    required: _required,
    movementCostFeet: _cost,
    maxDistanceFeet,
    ...jump
  } = landing;
  return crossesSpikes(hole, Number(maxDistanceFeet), {
    fixedCostMovementReplacement: {
      ...jump,
      landing: LANDS_ON_ROUGH_GROUND,
    },
  });
};

const orderedToFlee: Answer = (hole) => {
  if (hole.kind === "spellTargetList")
    return spellTargetListFill(hole, spellCasterId, commandUnitId, [
      spellTargetId,
    ]);
  if (hole.kind === "compelledBehaviorOptionChoice")
    return { kind: hole.kind, holeId: hole.holeId, value: "flee" };
  return savingThrowOutcomeFill(requireHole([hole], "savingThrowOutcome"), [
    { targetId: spellTargetId, succeeded: false, withoutRoll: true },
  ]);
};

const enabledToJump: Answer = (hole) =>
  jumpSpellTargetListFill(
    requireHole([hole], "spellTargetList"),
    spellCasterId,
    jumpUnitId,
    [spellTargetId],
  );

describe("a host reads each question of a route through Spike Growth", () => {
  test.each([
    {
      name: "a flight that Command compels",
      spellId: commandUnitId,
      act: spellAct,
      cast: orderedToFlee,
      command: "executeCompelledFlee",
      goes: flees,
      feet: 15,
    },
    {
      name: "the Jump spell's jump",
      spellId: jumpUnitId,
      act: bonusSpellAct,
      cast: enabledToJump,
      command: "fixedCostMovementReplacement",
      goes: jumps,
      feet: 30,
    },
  ])("$name", ({ spellId, act, cast, command, goes, feet }) => {
    const casterTurn = concentratesAmongSpikes(spellId);
    const { subject } = act({ session: casterTurn, spellId, slotLevel: 1 });
    const targetTurn = afterTurnOf(
      plays(casterTurn, subject, cast).session,
      spellCasterId,
    );
    const route = discoverBattleActs(targetTurn).find(
      (candidate) =>
        candidate.subject.tag === "runtimeCommand" &&
        candidate.subject.command === command,
    );
    if (route === undefined) throw new Error(`Expected ${command}.`);
    expect(plays(targetTurn, route.subject, goes).asked).toEqual([
      "movement",
      ...Array.from({ length: feet / 5 }, () => [
        "rolledDice",
        "concentrationSavingThrow",
      ]).flat(),
    ]);
  });
});
