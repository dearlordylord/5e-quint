// A host can read a movement question that belongs to a spell or a feature of
// its own while another spell's area, wind or Levitate stands. The question
// then names that other spell's procedure, which must be its caster's.
import { movementFeet } from "@dnd/shared/types";
import { map } from "effect/Array";
import { describe, expect, test } from "vitest";
import { discoverBattleActs } from "./battle-act-composition.ts";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import {
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest,
  rageResource,
  requireCharacterUnitProcedureRefForTest,
  requireResolved,
  supportedBattleUnitRef,
  unitFeatureDecisionFill,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import {
  type BattleRuntimeResolutionResult,
  resolveBattleRuntimeSubject,
} from "./battle-session-execution.ts";
import type {
  BattleFill,
  BattleHole,
  BattleMovementFactRequest,
  BattleMovementHole,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "./identity.ts";
import { endTurn, snapshotBattle } from "./index.ts";
import {
  dissonantWhispersUnitId,
  gustOfWindUnitId,
  levitateUnitId,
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
  directionalPersistentAreaSavingThrowOutcomeFill,
  knownWillingSpellTargetFill,
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type Question = {
  readonly session: BattleRuntimeSession;
  readonly subject: BattleSubject;
  readonly hole: BattleMovementHole;
};
type StandingSpell = {
  readonly spellId: string;
  /** The answer to each question of its casting. */
  readonly answer: (hole: BattleHole) => BattleFill;
};

const holesOf = (
  result: BattleRuntimeResolutionResult,
): readonly BattleHole[] =>
  result.tag === "needsHoles" && result.envelope.frontier.kind === "holes"
    ? result.envelope.frontier.holes
    : [];

const unexpected = (hole: BattleHole): never => {
  throw new Error(`Unexpected ${hole.kind}.`);
};

const standingSpells = {
  areaDifficultTerrain: {
    spellId: spikeGrowthUnitId,
    answer: (hole) =>
      hole.kind === "spellAreaChoice"
        ? spikeGrowthAreaFill(hole)
        : unexpected(hole),
  },
  directionalPersistentAreaMovement: {
    spellId: gustOfWindUnitId,
    answer: (hole) =>
      hole.kind === "savingThrowOutcome"
        ? directionalPersistentAreaSavingThrowOutcomeFill(hole, [
            { targetId: spellTargetId, succeeded: true, withoutRoll: true },
          ])
        : unexpected(hole),
  },
  controlledVerticalSuspensionMovement: {
    spellId: levitateUnitId,
    answer: (hole) => {
      if (hole.kind === "targetChoice") {
        return knownWillingSpellTargetFill(
          hole,
          levitateUnitId,
          spellCasterId,
          spellTargetId,
        );
      }
      return hole.kind === "controlledVerticalSuspensionInitialRise"
        ? {
            kind: hole.kind,
            holeId: hole.holeId,
            value: { distanceFeet: movementFeet(10) },
          }
        : unexpected(hole);
    },
  },
} as const satisfies Partial<
  Record<BattleMovementHole["factRequests"][number]["kind"], StandingSpell>
>;

/** The Barbarian's turn, while the caster's spell stands. */
function barbarianBeside({
  spellId,
  answer,
}: StandingSpell): BattleRuntimeSession {
  const session = spellBattle({
    preparedSpells: [
      spellRecord(spellId),
      spellRecord(dissonantWhispersUnitId),
    ],
    spellSlots: [
      { spellLevel: 1, count: 1 },
      { spellLevel: 2, count: 1 },
    ],
    targetHp: 60,
    targetMaxHp: 60,
    targetClassLevels: [{ className: "barbarian", level: 7 }],
    targetResources: [rageResource()],
    targetUnitRefs: [
      "barbarian_rage",
      "barbarian_fast_movement",
      "barbarian_feral_instinct",
      "barbarian_instinctive_pounce",
    ].map((id) => supportedBattleUnitRef(unitLibrary.requireUnit(id))),
  });
  const { subject } = spellAct({ session, spellId, slotLevel: 2 });
  const fills: BattleFill[] = [];
  let cast = resolveBattleRuntimeSubject({ session, subject, fills });
  while (cast.tag === "needsHoles") {
    fills.push(...holesOf(cast).slice(0, 1).map(answer));
    cast = resolveBattleRuntimeSubject({ session, subject, fills });
  }
  if (cast.tag !== "resolved") throw new Error(JSON.stringify(cast));
  return afterTurnOf(cast.session, spellCasterId);
}

const afterTurnOf = (
  session: BattleRuntimeSession,
  actorId: CombatantId,
): BattleRuntimeSession =>
  battleRuntimeSessionWithState(
    session,
    requireResolved(endTurn({ state: session.state, actorId })).state,
  );

/** Rage with Instinctive Pounce. */
function pounces(session: BattleRuntimeSession): Question {
  const rage = requireCharacterUnitProcedureRefForTest(
    session,
    spellTargetId,
    "barbarian_rage",
  );
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "unitFeature" && subject.procedureRef === rage,
  );
  if (act === undefined) throw new Error("Expected Rage to be offered.");
  const { subject } = act;
  const ask = (fills: readonly BattleFill[]) =>
    holesOf(resolveBattleRuntimeSubject({ session, subject, fills }));
  const decision = requireHole(ask([]), "unitFeatureDecision");
  const asked = ask([unitFeatureDecisionFill(decision, "use")]);
  return { session, subject, hole: requireHole(asked, "movement") };
}

/** The Reaction walk of a creature that fails its save. */
function hearsWhispers(barbarianTurn: BattleRuntimeSession): Question {
  const session = afterTurnOf(barbarianTurn, spellTargetId);
  const { subject, initialHoles } = spellAct({
    session,
    spellId: dissonantWhispersUnitId,
  });
  const ask = (fills: readonly BattleFill[]) =>
    holesOf(resolveBattleRuntimeSubject({ session, subject, fills }));
  const target = spellTargetFill(
    requireHole(initialHoles, "targetChoice"),
    dissonantWhispersUnitId,
    spellCasterId,
    spellTargetId,
  );
  const save = savingThrowOutcomeFill(
    requireHole(ask([target]), "savingThrowOutcome"),
    [{ targetId: spellTargetId, succeeded: false, withoutRoll: true }],
  );
  const damage = damageRollFillWithGroups(
    requireHole(ask([target, save]), "rolledDice"),
    [[3, 4, 5]],
  );
  const hole = requireHole(ask([target, save, damage]), "movement");
  return { session, subject, hole };
}

const decode =
  ({ session, subject, hole }: Question) =>
  () =>
    assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
      snapshot: snapshotBattle(session.state),
      subject,
      holes: [hole],
    });

/** The request with another procedure as the source of what it names. */
function namesProcedure(
  request: BattleMovementFactRequest,
  sourceProcedureRef: BattleProcedureExecutionRef,
): BattleMovementFactRequest {
  switch (request.kind) {
    case "areaDifficultTerrain":
      return {
        ...request,
        sources: map(request.sources, (area) => ({
          ...area,
          sourceProcedureRef,
        })),
      };
    case "directionalPersistentAreaMovement":
      return {
        ...request,
        areas: map(request.areas, (area) => ({ ...area, sourceProcedureRef })),
      };
    case "controlledVerticalSuspensionMovement":
      return { ...request, sourceProcedureRef };
    case "creatureSpaceTraversal":
    case "acrobaticMovement":
    case "movementCostArea":
    case "fixedCostMovementReplacement":
    case "directedMove":
      return request;
  }
}

const kinds = [
  "areaDifficultTerrain",
  "directionalPersistentAreaMovement",
  "controlledVerticalSuspensionMovement",
] as const satisfies readonly (keyof typeof standingSpells)[];

describe.each([
  ["Instinctive Pounce", pounces],
  ["Dissonant Whispers", hearsWhispers],
] as const)("the movement question of %s", (_act, question) => {
  test.each(kinds)("can be read while it asks for %s", (kind) => {
    const asked = question(barbarianBeside(standingSpells[kind]));
    expect(asked.hole.factRequests).toMatchObject([{ kind }]);
    expect(decode(asked)).not.toThrow();
  });

  test.each(kinds)(
    "is refused when the procedure of %s isn't its caster's",
    (kind) => {
      const asked = question(barbarianBeside(standingSpells[kind]));
      const rage = requireCharacterUnitProcedureRefForTest(
        asked.session,
        spellTargetId,
        "barbarian_rage",
      );
      const factRequests = asked.hole.factRequests.map((request) =>
        namesProcedure(request, rage),
      );
      expect(factRequests).not.toEqual(asked.hole.factRequests);
      expect(
        decode({ ...asked, hole: { ...asked.hole, factRequests } }),
      ).toThrow();
    },
  );
});
