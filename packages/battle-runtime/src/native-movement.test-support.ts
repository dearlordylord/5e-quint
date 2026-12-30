/** Table facts for moves, pushes and areas in the native movement scenes. */
import { unitId as parseUnitId } from "@dnd/shared/game-facts";
import { damageAmount, movementFeet, PositiveInteger } from "@dnd/shared/types";
import {
  attackExecutionSelectionForSubjectForTest,
  battleTablePositionId,
  characterAttackSubjectForTest,
  movementFill,
  pushedTargetFill,
  testMovementPath,
} from "./battle-runtime.test-support.ts";
import { settleCreatureFallsRuntimeTransaction } from "./battle-runtime-transaction.ts";
import { discoverBattleActs, type CombatantId } from "./index.ts";
import {
  answer,
  hero,
  table,
  type Answer,
  type Table,
} from "./native-healing.test-support.ts";
import {
  spikeGrowthAreaFill,
  webAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { greaseAreaId } from "./unit-profile-admission-catalog.test-support.ts";

/** A level 2 Warlock can take Repelling Blast (classes.md:9207). */
export const repelling: Parameters<typeof hero>[0]["seed"] = {
  invocationFeatures: [
    {
      tag: "cantripHitPush",
      className: "warlock",
      spellId: parseUnitId("eldritch_blast"),
      largestTargetSize: "large",
      upToFeet: PositiveInteger(10),
    },
  ],
};

const pushed = (feet: number) => ({
  kind: "pushed" as const,
  distanceFeet: movementFeet(feet),
  destinationId: battleTablePositionId("after-the-push"),
  provokesOpportunityAttacks: false as const,
});

/** A walk. `inSpikes` feet of it cross the one area that hurts by distance. */
export const walks = (input: {
  readonly feet: number;
  readonly inSpikes?: true;
  readonly drags?: CombatantId;
  readonly leavesReachOf?: CombatantId;
  readonly weapon?: string;
}): Answer =>
  answer("movement", (hole, state) => {
    const request = hole.factRequests.find(
      (candidate) => candidate.kind === "areaDifficultTerrain",
    );
    if (input.inSpikes === true && request === undefined)
      throw new Error("The movement asks about no area.");
    return movementFill(hole, {
      path: testMovementPath({
        distanceFeet: input.feet,
        ...(input.inSpikes === true
          ? { difficultTerrain: "areaDifficultTerrain" as const }
          : {}),
        ...(input.drags === undefined
          ? {}
          : { draggedGrappledTargetIds: [input.drags] }),
      }),
      provokedOpportunityAttacks:
        input.leavesReachOf === undefined
          ? []
          : [
              {
                reactorId: input.leavesReachOf,
                distanceFeet: movementFeet(5),
                ...attackExecutionSelectionForSubjectForTest(
                  characterAttackSubjectForTest(
                    state,
                    input.leavesReachOf,
                    input.weapon ?? "Mace",
                  ),
                ),
              },
            ],
      ...(input.inSpikes === true && request !== undefined
        ? {
            areaDifficultTerrain: {
              ...request,
              sources: request.sources.map((source) => {
                if (source.kind !== "areaMovementDistanceDamage")
                  throw new Error(`Expected spikes, got ${source.kind}.`);
                return {
                  ...source,
                  kind: source.kind,
                  damageDistanceFeet: movementFeet(input.feet),
                };
              }),
            },
          }
        : {}),
    });
  });

/** Where a chosen push leaves its target. */
export const pushes = (feet: number, grappleHolds = true): Answer =>
  answer("targetChoice", (hole) =>
    pushedTargetFill(hole, pushed(feet), () => grappleHolds),
  );

export const uses = (value: "use" | "decline"): Answer =>
  answer("triggeredUseDecision", ({ holeId }) => ({
    kind: "triggeredUseDecision",
    holeId,
    value,
  }));

export const shoved = (feet: number): Answer =>
  answer("shoveOutcome", ({ holeId }) => ({
    kind: "shoveOutcome",
    holeId,
    value: {
      succeeded: false,
      withoutRoll: true,
      failedEffect: { kind: "pushAway", disposition: pushed(feet) },
    },
  }));

/** Thunderwave's failed save and 10-foot push. */
export const blasted = (casterId: CombatantId, targetId: CombatantId): Answer =>
  answer("savingThrowOutcome", ({ holeId }) => ({
    kind: "savingThrowOutcome",
    holeId,
    value: {
      area: {
        kind: "selfOriginCubePushArea",
        originAnchorId: casterId,
        affectedTargetIds: [targetId],
        creaturePushes: [{ targetId, disposition: pushed(10) }],
        unsecuredObjectPushes: [],
        audibleBoom: {
          sound: "thunderous boom",
          audibleRadiusFeet: movementFeet(300),
        },
      },
      outcomes: [{ targetId, succeeded: false, withoutRoll: true }],
    },
  }));

export const spikesHere = answer("spellAreaChoice", (hole) =>
  spikeGrowthAreaFill(hole),
);
export const websHere = answer("spellAreaChoice", (hole) => webAreaFill(hole));
/** Grease that appears under nobody. */
export const greaseHere = (casterId: CombatantId): Answer =>
  answer("savingThrowOutcome", ({ holeId }) => ({
    kind: "savingThrowOutcome",
    holeId,
    value: {
      area: {
        kind: "persistentAreaSaveConditionArea",
        areaId: greaseAreaId,
        originAnchorId: casterId,
        affectedTargetIds: [],
      },
      outcomes: [],
    },
  }));

/** The offered report that the creature whose turn it is entered an area. */
export function entry(
  at: Table,
  command:
    | "persistentAreaSaveConditionSave"
    | "persistentAreaSaveConditionEscapeSave",
) {
  const act = discoverBattleActs(at.session()).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === command &&
      subject.actorId === at.actorId() &&
      "trigger" in subject &&
      subject.trigger === "entersArea",
  );
  if (act === undefined) throw new Error(`${command} isn't offered.`);
  return act.subject;
}

/** The table reports a fall and what it deals. The battle asks nothing else. */
export function falls(at: Table, id: CombatantId, damage: number): Table {
  const reported = settleCreatureFallsRuntimeTransaction({
    session: at.session(),
    transaction: null,
    fallingCreatureId: id,
    reactionSpellTargetFacts: [],
  });
  if (reported.tag !== "settled")
    throw new Error(`Expected a settled fall, got ${reported.tag}.`);
  const landing = table(reported.session);
  landing.command(
    "resolveFallDamageLanding",
    answer("fallDamageLanding", ({ kind, holeId }) => ({
      kind,
      holeId,
      value: { kind: "rawFallDamage", amount: damageAmount(damage) },
    })),
  );
  return landing;
}
