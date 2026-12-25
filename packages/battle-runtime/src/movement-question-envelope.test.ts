// A host can read a movement question that belongs to a spell or a feature of
// its own while another spell's area, wind or Levitate stands. The question
// then names that other spell's procedure, which must be its caster's.
import { movementFeet } from "@dnd/shared/types";
import { map } from "effect/Array";
import { describe, expect, test } from "vitest";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import {
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest,
  battleResolutionHolesForTest,
  rageResource,
  requireCharacterUnitProcedureRefForTest,
  requireResolved,
  supportedBattleUnitRef,
  unitFeatureDecisionFill,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleMovementFactRequest,
  BattleMovementHole,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import type { BattleProcedureExecutionRef } from "./identity.ts";
import { endTurn, resolveBattleSubject, snapshotBattle } from "./index.ts";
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
  requireResultHole,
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
      "barbarian_fast_movement",
      "barbarian_feral_instinct",
      "barbarian_instinctive_pounce",
    ].map((id) => supportedBattleUnitRef(unitLibrary.requireUnit(id))),
  });
  const { state } = session;
  const { subject } = spellAct({ session, spellId, slotLevel: 2 });
  const fills: BattleFill[] = [];
  let cast = resolveBattleSubject({ state, subject, fills });
  while (cast.tag === "needsHoles") {
    fills.push(...battleResolutionHolesForTest(cast).slice(0, 1).map(answer));
    cast = resolveBattleSubject({ state, subject, fills });
  }
  return battleRuntimeSessionWithState(
    session,
    requireResolved(
      endTurn({ state: requireResolved(cast).state, actorId: spellCasterId }),
    ).state,
  );
}

/** Rage with Instinctive Pounce. */
function pounces(session: BattleRuntimeSession): Question {
  const { state } = session;
  const subject = {
    tag: "unitFeature" as const,
    actorId: spellTargetId,
    procedureRef: requireCharacterUnitProcedureRefForTest(
      session,
      spellTargetId,
      "barbarian_rage",
    ),
  };
  const decision = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "unitFeatureDecision",
  );
  const asked = resolveBattleSubject({
    state,
    subject,
    fills: [unitFeatureDecisionFill(decision, "use")],
  });
  return { session, subject, hole: requireResultHole(asked, "movement") };
}

/** The Reaction walk of a creature that fails its save. */
function hearsWhispers(barbarianTurn: BattleRuntimeSession): Question {
  const { state } = requireResolved(
    endTurn({ state: barbarianTurn.state, actorId: spellTargetId }),
  );
  const session = battleRuntimeSessionWithState(barbarianTurn, state);
  const { subject, initialHoles } = spellAct({
    session,
    spellId: dissonantWhispersUnitId,
  });
  const ask = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills });
  const target = spellTargetFill(
    requireHole(initialHoles, "targetChoice"),
    dissonantWhispersUnitId,
    spellCasterId,
    spellTargetId,
  );
  const save = savingThrowOutcomeFill(
    requireResultHole(ask([target]), "savingThrowOutcome"),
    [{ targetId: spellTargetId, succeeded: false, withoutRoll: true }],
  );
  const damage = damageRollFillWithGroups(
    requireResultHole(ask([target, save]), "rolledDice"),
    [[3, 4, 5]],
  );
  const hole = requireResultHole(ask([target, save, damage]), "movement");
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
