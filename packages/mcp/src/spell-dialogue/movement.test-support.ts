// The table's answers about creatures that move.
import {
  combatantId,
  battleTablePositionId,
  type BattleFill,
  type BattleMovementFillValue,
  type BattleTargetSpatialFact,
} from "@dnd/battle-runtime";
import { d20Roll, movementFeet, type MovementFeet } from "@dnd/shared/types";
import { Match } from "effect";
import {
  beyond,
  eitherPlay,
  inPreference,
  NEAR_FEET,
  NEARBY_FEET,
  POSITION_ID,
  SEEN,
  UNSEEN,
  viewOfPoint,
  world,
  type Asked,
} from "./facts.test-support.ts";
import type { Handling } from "./handling.test-support.ts";

type Movement = Asked<"movement">;
type Route = Pick<
  Extract<BattleMovementFillValue, { readonly compelledFlee?: object }>,
  "compelledFlee" | "compelledApproach"
>;

function routes(
  question: Movement,
  farther: { readonly canGoNoFarther?: true },
  near: boolean,
): Route {
  if (question.compelledRoute === undefined) return {};
  return Match.value(question.compelledRoute.fact).pipe(
    Match.when("compelledFlee", () => ({
      compelledFlee: {
        kind: "compelledFleeFastestAvailableRouteAwayFromSource" as const,
        ...farther,
      },
    })),
    Match.when("compelledApproach", () => ({
      compelledApproach: {
        kind: "compelledApproachShortestDirectRouteTowardSource" as const,
        movedWithinFiveFeetOfSource: near,
      },
    })),
    Match.exhaustive,
  );
}

type FactRequest = Movement["factRequests"][number];
const NOTHING_CROSSED: Partial<BattleMovementFillValue> = {};

/** The facts that a movement can't do without, as the question's request gives them. */
const needed = (request: FactRequest): Partial<BattleMovementFillValue> =>
  Match.value(request).pipe(
    Match.discriminatorsExhaustive("kind")({
      creatureSpaceTraversal: () => NOTHING_CROSSED,
      acrobaticMovement: () => NOTHING_CROSSED,
      areaDifficultTerrain: () => NOTHING_CROSSED,
      directionalPersistentAreaMovement: () => NOTHING_CROSSED,
      movementCostArea: () => NOTHING_CROSSED,
      fixedCostMovementReplacement: ({ kind }) => ({
        [kind]: {
          kind,
          landing: {
            kind: "legalLanding" as const,
            difficultTerrainAcrobatics: "notRequired" as const,
          },
        },
      }),
      controlledVerticalSuspensionMovement: ({
        maxAltitudeChangeFeet: _limit,
        required: _required,
        ...suspension
      }) => ({
        [suspension.kind]: {
          ...suspension,
          fixedObjectOrSurfaceWithinReach: true as const,
        },
      }),
      directedMove: ({ kind, directionId }) => ({
        [kind]: {
          kind: "directedMoveSafestRouteInDirection" as const,
          directionId,
        },
      }),
    }),
  );

const levitates = ({ factRequests }: Movement): boolean =>
  factRequests.some(
    ({ kind }) => kind === "controlledVerticalSuspensionMovement",
  );

function moved(
  question: Movement,
  distanceFeet: MovementFeet,
  route: Route,
): BattleFill {
  const [speed] = question.speedKinds;
  return {
    kind: "movement",
    holeId: question.holeId,
    value: {
      speedKind: speed?.kind ?? "walk",
      path: [
        {
          distanceFeet,
          activity: levitates(question) ? "climbing" : "ordinary",
          difficultTerrain: "none",
          movesCloserThroughDirectionalArea: false,
          draggedGrappledTargetIds: [],
        },
      ],
      provokedOpportunityAttacks: [],
      ...(question.frightenedSourceIds === undefined
        ? {}
        : {
            frightenedSourceApproaches: question.frightenedSourceIds.map(
              (sourceId) => ({ sourceId, movesCloser: false }),
            ),
          }),
      ...Object.assign({}, ...question.factRequests.map(needed)),
      ...route,
    },
  };
}

export function movement(question: Movement): Handling {
  const none = movementFeet(0);
  const short = (farther: { readonly canGoNoFarther?: true }, near: boolean) =>
    moved(question, NEAR_FEET, routes(question, farther, near));
  return world(
    [moved(question, question.movementBudgetFeet, routes(question, {}, false))],
    [
      moved(question, none, {}),
      ...(question.compelledRoute?.fact === "compelledApproach"
        ? []
        : [short({}, false)]),
    ],
    [
      ...(question.compelledRoute?.fact === "compelledFlee"
        ? [short({ canGoNoFarther: true }, false)]
        : []),
      ...(question.compelledRoute?.fact === "compelledApproach"
        ? [short({}, true)]
        : []),
      ...(question.acceptsNotTaken === true
        ? [{ kind: "notTaken", holeId: question.holeId } as const]
        : []),
    ],
  );
}

export function teleportDestination(
  question: Asked<"teleportDestination">,
): Handling {
  const to = (distanceFeet: MovementFeet): BattleFill => ({
    kind: "teleportDestination",
    holeId: question.holeId,
    value: {
      kind: question.destinationKind,
      actorId: question.actorId,
      sourceProcedureRef: question.sourceProcedureRef,
      destinationId: POSITION_ID,
      distanceFeet,
      magicSuppressionTransit: [],
    },
  });
  return world(
    [to(movementFeet(Math.min(10, question.maxDistanceFeet)))],
    [to(movementFeet(0)), to(beyond(question.maxDistanceFeet))],
  );
}

/** One answer for each form, since the caster chooses it. */
export function summonedCreaturePlacement(
  question: Asked<"summonedCreaturePlacement">,
): Handling {
  const appears = (
    { formOrdinal, initiativeModifier }: (typeof question.forms)[number],
    distanceFeet: MovementFeet,
    sight: typeof SEEN | typeof UNSEEN = SEEN,
  ): BattleFill => ({
    kind: "summonedCreaturePlacement",
    holeId: question.holeId,
    value: {
      combatantId: combatantId("summoned"),
      formOrdinal,
      positionId: POSITION_ID,
      distanceFeet,
      occupancy: "unoccupied",
      ...(question.requiresCasterSight === true
        ? { casterSightFacts: { ...viewOfPoint(sight), distanceFeet } }
        : {}),
      ...(initiativeModifier === undefined
        ? {}
        : { initiativeD20: d20Roll(10) }),
    },
  });
  const [first] = question.forms;
  return world(
    question.forms.map((form) => appears(form, NEAR_FEET)),
    [
      appears(first, beyond(question.rangeFeet)),
      ...(question.requiresCasterSight === true
        ? [appears(first, NEAR_FEET, UNSEEN)]
        : []),
    ],
  );
}

/** The caster arrives alone or with a companion, or somebody is in the way. */
export function accompaniedTeleportation({
  holeId,
  actorId,
  sourceProcedureRef,
  companion,
}: Asked<"accompaniedTeleportation">): Handling {
  const companions = inPreference(companion.choices).map((combatantId) => ({
    combatantId,
    disposition: "willing" as const,
    distanceFromCasterFeet: companion.withinFeet,
    destinationId: battleTablePositionId("beside-table-position"),
    distanceFromDestinationFeet: companion.arrivesWithinFeet,
    magicSuppressionTransit: [],
  }));
  return eitherPlay(
    [null, ...companions].flatMap((brought) =>
      (["clear", "blocked"] as const).map((arrival) => ({
        kind: "accompaniedTeleportation" as const,
        holeId,
        value: {
          actorId,
          sourceProcedureRef,
          destinationId: POSITION_ID,
          distanceFeet: NEARBY_FEET,
          companion: brought,
          arrival,
          magicSuppressionTransit: [],
        },
      })),
    ),
  );
}

/** Either of two creatures takes a blocked arrival's damage first. */
export function simultaneousDamageOrder({
  holeId,
  damagedIds: [first, second, ...others],
}: Asked<"simultaneousDamageOrder">): Handling {
  return eitherPlay(
    [[first, second] as const, [second, first] as const].map((order) => ({
      kind: "simultaneousDamageOrder" as const,
      holeId,
      value: { damagedIds: [...order, ...others] },
    })),
  );
}

const zoneStep = (maximum: MovementFeet): MovementFeet =>
  movementFeet(Math.min(10, maximum));

export function movableZoneRamMovement(
  question: Asked<"movableZoneRamMovement">,
): Handling {
  const by = (moveFeet: MovementFeet): BattleFill => ({
    kind: "movableZoneRamMovement",
    holeId: question.holeId,
    value: { moveFeet },
  });
  const { maxMoveFeet } = question.movableZone;
  return world(
    [by(zoneStep(maxMoveFeet))],
    [by(movementFeet(0)), by(beyond(maxMoveFeet))],
  );
}

export function movableZoneRepositionMovement(
  question: Asked<"movableZoneRepositionMovement">,
): Handling {
  const { maxMoveFeet, destination } = question.movableZone;
  const by = (moveFeet: MovementFeet, seen = true): BattleFill => ({
    kind: "movableZoneRepositionMovement",
    holeId: question.holeId,
    value: {
      moveFeet,
      ...(destination === undefined
        ? {}
        : {
            casterSightFacts: {
              distanceFeet: moveFeet,
              cover: "none",
              hasSightLine: seen,
              illumination: seen ? "brightLight" : "darkness",
            },
          }),
    },
  });
  const step = zoneStep(maxMoveFeet);
  return world(
    [by(step)],
    [
      by(movementFeet(0)),
      by(beyond(maxMoveFeet)),
      ...(destination === undefined ? [] : [by(step, false)]),
    ],
  );
}

export function spatialMeleeSpellAttackProxyPosition(
  question: Asked<"spatialMeleeSpellAttackProxyPosition">,
): Handling {
  const at = (distance: MovementFeet): BattleFill => ({
    kind: "spatialMeleeSpellAttackProxyPosition",
    holeId: question.holeId,
    value:
      question.mode === "cast"
        ? {
            mode: "cast",
            positionId: POSITION_ID,
            distanceFromCasterFeet: distance,
          }
        : {
            mode: "reposition",
            positionId: POSITION_ID,
            moveDistanceFeet: distance,
          },
  });
  return world(
    [at(movementFeet(Math.min(NEAR_FEET, question.maxDistanceFeet)))],
    [at(movementFeet(0)), at(beyond(question.maxDistanceFeet))],
  );
}

export function controlledVerticalSuspensionAltitudeChange(
  question: Asked<"controlledVerticalSuspensionAltitudeChange">,
): Handling {
  const by = (
    distanceFeet: MovementFeet,
    spatialFacts: readonly BattleTargetSpatialFact[],
  ): readonly BattleFill[] =>
    question.directions.map((direction) => ({
      kind: "controlledVerticalSuspensionAltitudeChange",
      holeId: question.holeId,
      value: { direction, distanceFeet },
      spatialFacts,
    }));
  const within = [question.targetRangeFactRequest];
  const near = movementFeet(Math.min(NEAR_FEET, question.maxDistanceFeet));
  return world(by(near, within), [
    ...by(beyond(question.maxDistanceFeet), within),
    ...by(near, []),
  ]);
}
