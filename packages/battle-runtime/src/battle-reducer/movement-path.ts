// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spirit-guardians-moving-emanation
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MOVING_EMANATION_SAVE_DAMAGE
// KERNEL-COVERAGE: runtime-owner BATTLE.MOVEMENT.FRONTIER_AND_RESOURCE_SPEND BATTLE.SPELL.GUST_OF_WIND_LINE_LIFECYCLE
//
// Movement path pricing: the runtime derives a move's cost from the path
// segments the table supplies, instead of accepting a caller-supplied total.
//
// SRD 5.2.1 "Movement and Position": "Your movement can include climbing,
// crawling, jumping, and swimming ... These different modes of movement can be
// combined with your regular movement", and "you deduct the distance of each
// part of your move from it". The Rules Glossary prices each part: Climbing,
// Crawling and Swimming cost 1 extra foot per foot (Climbing and Swimming
// ignore it with the matching Speed), Difficult Terrain costs 1 extra foot per
// foot and isn't cumulative, and a Grappled creature that is dragged costs its
// grappler 1 extra foot per foot unless it is Tiny or two or more sizes
// smaller. A Speed halved in a Spirit Guardians Emanation doubles what each
// foot costs a member (ASSUMPTIONS A100). Difficult Terrain and such an
// Emanation cost a creature whose movement is kept free nothing extra (Freedom
// of Movement, ASSUMPTIONS A127). Route and terrain adjudication stay
// with the table: the table says which segments are Difficult Terrain and how
// the creature moves along each.
import {
  combatantConditions,
  type CombatantConditionsBattle,
} from "./combatant-conditions.ts";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  movementCost,
  type MovementActivity,
} from "@dnd/shared-algebras/movement-cost-algebra";
import { movementFeet, type MovementFeet } from "@dnd/shared/types";
import { Match } from "effect";
import type {
  BattleAreaDifficultTerrainMovementFact,
  BattleAreaDifficultTerrainSource,
  BattleCreatureState,
  BattleDirectionalPersistentAreaMovementFact,
  BattleMovementFillValueCommon,
  BattleMovementPath,
  BattleMovementPathActivity,
  BattleMovementPathSegment,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleMovementSpeedKind } from "../active-effect/execution-vocabulary.ts";
import type { CombatantId } from "../identity.ts";
import { emanationAuraMovementCostMultiplier } from "./emanation-aura-membership.ts";
import { grappleTargetExemptFromDragCost } from "./movement-speed.ts";
import { creatureIsMistCloud } from "../active-effect/mist-cloud-form.ts";
import { unhinderedMovementEffect } from "../active-effect/unhindered-movement.ts";
import {
  areaDifficultTerrainAreas,
  directionalPersistentAreaForMovementFact,
  sameDifficultTerrainArea,
} from "./movement-areas.ts";
import type { BoundDirectionalPersistentAreaEffect } from "./persistent-spell-area-binding.ts";

/** The priced path of one move. */
export type BattleMovementPathCost = {
  /** The sum of the path's segment distances. */
  readonly distanceFeet: MovementFeet;
  /** The feet the path costs beyond its distance. */
  readonly extraCostFeet: MovementFeet;
};

export type BattleMovementPathCostResult =
  | ({ readonly tag: "ok" } & BattleMovementPathCost)
  | { readonly tag: "invalid"; readonly message: string };

/**
 * The cost of a path that something else carries the mover along: its distance,
 * whatever the ground and the mover's posture.
 */
export function carriedMovementPathCost(
  path: BattleMovementPath,
): BattleMovementPathCostResult {
  return path.every(segmentDistanceIsValid)
    ? {
        tag: "ok",
        distanceFeet: sumFeet(path, (segment) => segment.distanceFeet),
        extraCostFeet: movementFeet(0),
      }
    : { tag: "invalid", message: SEGMENT_DISTANCE_MESSAGE };
}

/** The cost of a priced path when every foot is spent at its own price. */
export function battleMovementPathCostFeet(
  cost: BattleMovementPathCost,
): MovementFeet {
  return movementFeet(Number(cost.distanceFeet) + Number(cost.extraCostFeet));
}

/**
 * The activity of a mover's plain steps: Rules Glossary "Prone" leaves a Prone
 * creature only crawling, and every other mover walks them.
 */
export function plainStepMovementActivity(
  state: CombatantConditionsBattle,
  mover: BattleCreatureState,
): Extract<BattleMovementPathActivity, "crawling" | "ordinary"> {
  return hasCondition(combatantConditions(state, mover), "prone")
    ? "crawling"
    : "ordinary";
}

export const PRONE_MOVEMENT_PATH_MESSAGE =
  "A Prone mover can only crawl, so every movement path segment must be crawling.";

export const MIST_CLOUD_MOVEMENT_PATH_MESSAGE =
  "A misty cloud can only fly, so it can't climb, swim or crawl along any movement path segment.";

/**
 * Validates a move's path and the area facts it cites, and prices it.
 *
 * Each segment must be a positive whole number of feet. A Prone creature's
 * only movement option is to crawl (Rules Glossary "Prone"), so its segments
 * must all be crawling. A misty cloud's only method of movement is its Fly
 * Speed (spells.md "Gaseous Form"), so none of its segments may climb, swim or
 * crawl. A segment inside a cited spell area's Difficult
 * Terrain needs the `areaDifficultTerrain` fact, and that fact needs at least
 * one such segment. The same holds for moving closer through a directional
 * persistent area and its `directionalPersistentAreaMovement` fact. A dragged
 * creature must be Grappled by the mover.
 */
export function priceBattleMovementPath(
  state: BattleState,
  mover: BattleCreatureState,
  value: BattleMovementFillValueCommon,
): BattleMovementPathCostResult {
  const segments = value.path;
  for (const segment of segments) {
    const issue = movementPathSegmentIssue(state, mover, segment);
    if (issue !== null) {
      return { tag: "invalid", message: issue };
    }
  }
  const distanceFeet = sumFeet(segments, (segment) => segment.distanceFeet);
  const areaDifficultTerrainDistanceFeet = sumFeet(
    segments.filter(
      (segment) => segment.difficultTerrain === "areaDifficultTerrain",
    ),
    (segment) => segment.distanceFeet,
  );
  const areaIssue = areaDifficultTerrainMovementFactIssue(
    state,
    value.areaDifficultTerrain,
    { distanceFeet, areaDifficultTerrainDistanceFeet },
  );
  if (areaIssue !== null) {
    return { tag: "invalid", message: areaIssue };
  }
  const directional = directionalPersistentAreaMovementFactResult(
    state,
    value.directionalPersistentAreaMovement,
    segments.some((segment) => segment.movesCloserThroughDirectionalArea),
  );
  if (directional.tag === "invalid") {
    return directional;
  }
  return pricedSegments(state, mover, segments, value.speedKind, directional);
}

/** The segments of the path from one foot of it to another. */
export function pathBetweenFeet(
  path: BattleMovementPath,
  fromFoot: number,
  toFoot: number,
): readonly BattleMovementPathSegment[] {
  let foot = 0;
  return path.flatMap((segment) => {
    const starts = Math.max(foot, fromFoot);
    foot += Number(segment.distanceFeet);
    const distanceFeet = Math.min(foot, toFoot) - starts;
    return distanceFeet > 0
      ? [{ ...segment, distanceFeet: movementFeet(distanceFeet) }]
      : [];
  });
}

/**
 * What these feet of an admitted path cost in the battle as it is now. A
 * creature that isn't grappled any more is not dragged, and an area that is over
 * costs nothing extra.
 */
export function pathCostNowFeet(
  state: BattleState,
  mover: BattleCreatureState,
  movement: Pick<
    BattleMovementFillValueCommon,
    "speedKind" | "directionalPersistentAreaMovement"
  >,
  path: readonly BattleMovementPathSegment[],
  areaGround: "difficult" | "plain",
): MovementFeet {
  const effect =
    movement.directionalPersistentAreaMovement === undefined
      ? null
      : directionalPersistentAreaForMovementFact(
          state,
          movement.directionalPersistentAreaMovement,
        );
  const priced = pricedSegments(
    state,
    mover,
    path.map((segment) => ({
      ...segment,
      difficultTerrain:
        areaGround === "plain" &&
        segment.difficultTerrain === "areaDifficultTerrain"
          ? ("none" as const)
          : segment.difficultTerrain,
      draggedGrappledTargetIds: segment.draggedGrappledTargetIds.filter(
        (targetId) => isDraggedBy(state, mover, targetId),
      ),
    })),
    movement.speedKind,
    effect === null ? { tag: "notApplicable" } : { tag: "ok", effect },
  );
  /* v8 ignore next -- @preserve -- Internal invariant: the declared path was admitted, and only creatures still grappled are left in it. */
  return priced.tag === "ok"
    ? battleMovementPathCostFeet(priced)
    : movementFeet(0);
}

function pricedSegments(
  state: BattleState,
  mover: BattleCreatureState,
  segments: readonly BattleMovementPathSegment[],
  speedKind: BattleMovementSpeedKind,
  directional: Exclude<
    DirectionalPersistentAreaMovementFactResult,
    { readonly tag: "invalid" }
  >,
): BattleMovementPathCostResult {
  let extraCostFeet = 0;
  for (const segment of segments) {
    const priced = priceBattleMovementPathSegment(
      state,
      mover,
      segment,
      speedKind,
      directional,
    );
    if (priced.tag === "invalid") return priced;
    extraCostFeet += Number(priced.extraCostFeet);
  }
  return emanationAuraPricedPath(state, mover, {
    distanceFeet: sumFeet(segments, (segment) => segment.distanceFeet),
    extraCostFeet: movementFeet(extraCostFeet),
  });
}

function isDraggedBy(
  state: BattleState,
  mover: BattleCreatureState,
  targetId: CombatantId,
): boolean {
  return (
    state.combatants.has(targetId) &&
    state.grapples.some(
      (grapple) =>
        grapple.grapplerId === mover.combatantId &&
        grapple.targetId === targetId,
    )
  );
}

/** The foot of the path where the mover has travelled so far in spell areas. */
export function pathFootAtAreaFoot(
  path: BattleMovementPath,
  areaFoot: number,
): number {
  let foot = 0;
  let areaFeet = 0;
  for (const { distanceFeet, difficultTerrain } of path) {
    if (difficultTerrain === "areaDifficultTerrain") {
      if (areaFeet + Number(distanceFeet) >= areaFoot)
        return foot + areaFoot - areaFeet;
      areaFeet += Number(distanceFeet);
    }
    foot += Number(distanceFeet);
  }
  return foot;
}

// A member of an Emanation that halves its Speed pays each foot of the move
// at its whole price times the Emanation's multiplier, after Difficult
// Terrain and the other extra costs (ASSUMPTIONS A100). The table reports
// membership between moves, so it splits a move at the Emanation's edge.
function emanationAuraPricedPath(
  state: BattleState,
  mover: BattleCreatureState,
  cost: BattleMovementPathCost,
): Extract<BattleMovementPathCostResult, { readonly tag: "ok" }> {
  const multiplier =
    unhinderedMovementEffect(mover) === undefined
      ? emanationAuraMovementCostMultiplier(state, mover.combatantId)
      : 1;
  const costFeet = Number(battleMovementPathCostFeet(cost)) * multiplier;
  return {
    tag: "ok",
    distanceFeet: cost.distanceFeet,
    extraCostFeet: movementFeet(costFeet - Number(cost.distanceFeet)),
  };
}

function priceBattleMovementPathSegment(
  state: BattleState,
  mover: BattleCreatureState,
  segment: BattleMovementPathSegment,
  speedKind: BattleMovementSpeedKind,
  directional: Exclude<
    DirectionalPersistentAreaMovementFactResult,
    { readonly tag: "invalid" }
  >,
): BattleMovementPathCostResult {
  const drag = grappleDragExtraCostPerFoot(state, mover, segment);
  if (drag.tag === "invalid") {
    return drag;
  }

  const directionalExtraCostPerFoot =
    segment.movesCloserThroughDirectionalArea && directional.tag === "ok"
      ? directional.effect.movementCost.multiplier - 1
      : 0;
  const priced = movementCost({
    distanceFeet: segment.distanceFeet,
    activity: movementPathActivity(segment.activity, speedKind),
    difficultTerrain:
      segment.difficultTerrain !== "none" &&
      unhinderedMovementEffect(mover) === undefined,
    effectExtraCostPerFoot: drag.extraCostPerFoot + directionalExtraCostPerFoot,
  });
  return {
    tag: "ok",
    distanceFeet: priced.distanceFeet,
    extraCostFeet: movementFeet(
      Number(priced.costFeet) - Number(priced.distanceFeet),
    ),
  };
}

/**
 * A path of one segment: ordinary movement over `distanceFeet` outside any
 * Difficult Terrain, dragging nothing.
 */
export function ordinaryMovementPath(
  distanceFeet: MovementFeet,
): BattleMovementPath {
  return [
    {
      distanceFeet,
      activity: "ordinary",
      difficultTerrain: "none",
      movesCloserThroughDirectionalArea: false,
      draggedGrappledTargetIds: [],
    },
  ];
}

/** Whether any segment of the path drags a Grappled creature. */
export function battleMovementPathDragsGrappledCreature(
  value: BattleMovementFillValueCommon,
): boolean {
  return value.path.some(
    (segment) => segment.draggedGrappledTargetIds.length > 0,
  );
}

/** Whether every segment of the path is climbing. */
export function battleMovementPathIsClimbing(
  path: BattleMovementPath,
): boolean {
  return path.every((segment) => segment.activity === "climbing");
}

/** Whether every segment is crawled, as a Prone mover's must be. */
export function battleMovementPathIsCrawled(path: BattleMovementPath): boolean {
  return path.every((segment) => segment.activity === "crawling");
}

/**
 * The Speed a segment's activity is priced against. Climbing and swimming
 * ignore their extra cost only when the mover uses its Climb or Swim Speed
 * (Rules Glossary "Climbing", "Swimming"); crawling always costs extra.
 */
function movementPathActivity(
  activity: BattleMovementPathActivity,
  speedKind: BattleMovementSpeedKind,
): MovementActivity {
  return Match.value(activity).pipe(
    Match.when("ordinary", () => ({
      kind: "ordinary" as const,
      speedType: speedKind,
    })),
    Match.when("climbing", () => ({
      kind: "climbing" as const,
      speedType: speedKind === "climb" ? ("climb" as const) : ("walk" as const),
    })),
    Match.when("swimming", () => ({
      kind: "swimming" as const,
      speedType: speedKind === "swim" ? ("swim" as const) : ("walk" as const),
    })),
    Match.when("crawling", () => ({
      kind: "crawling" as const,
      speedType: "walk" as const,
    })),
    Match.exhaustive,
  );
}

const SEGMENT_DISTANCE_MESSAGE =
  "Movement path segment distance must be a positive integer.";

function segmentDistanceIsValid({
  distanceFeet,
}: BattleMovementPathSegment): boolean {
  return Number.isInteger(distanceFeet) && Number(distanceFeet) > 0;
}

function movementPathSegmentIssue(
  state: CombatantConditionsBattle,
  mover: BattleCreatureState,
  segment: BattleMovementPathSegment,
): string | null {
  if (!segmentDistanceIsValid(segment)) return SEGMENT_DISTANCE_MESSAGE;
  if (
    plainStepMovementActivity(state, mover) === "crawling" &&
    segment.activity !== "crawling"
  ) {
    return PRONE_MOVEMENT_PATH_MESSAGE;
  }
  if (creatureIsMistCloud(mover) && segment.activity !== "ordinary") {
    return MIST_CLOUD_MOVEMENT_PATH_MESSAGE;
  }
  return null;
}

function sumFeet<T>(
  items: readonly T[],
  feet: (item: T) => MovementFeet,
): MovementFeet {
  return movementFeet(
    items.reduce((total, item) => total + Number(feet(item)), 0),
  );
}

type GrappleDragExtraCostResult =
  | { readonly tag: "ok"; readonly extraCostPerFoot: number }
  | { readonly tag: "invalid"; readonly message: string };

/**
 * The extra feet each foot of a segment costs the mover for the Grappled
 * creatures it drags along that segment (Rules Glossary "Grappled",
 * _Movable_). Each dragged creature that isn't exempt adds its own extra foot.
 */
function grappleDragExtraCostPerFoot(
  state: BattleState,
  mover: BattleCreatureState,
  segment: BattleMovementPathSegment,
): GrappleDragExtraCostResult {
  const seenTargets = new Set<CombatantId>();
  let extraCostPerFoot = 0;
  for (const targetId of segment.draggedGrappledTargetIds) {
    if (seenTargets.has(targetId)) {
      return {
        tag: "invalid",
        message:
          "Movement path segment drags the same Grappled creature twice.",
      };
    }
    seenTargets.add(targetId);
    const link = state.grapples.find(
      (candidate) =>
        candidate.grapplerId === mover.combatantId &&
        candidate.targetId === targetId,
    );
    const draggedTarget = state.combatants.get(targetId);
    if (link === undefined || draggedTarget === undefined) {
      return {
        tag: "invalid",
        message:
          "Movement path segment can only drag a creature Grappled by the mover.",
      };
    }
    if (!grappleTargetExemptFromDragCost(state, mover, draggedTarget)) {
      extraCostPerFoot += 1;
    }
  }
  return { tag: "ok", extraCostPerFoot };
}

function areaDifficultTerrainSourceKey(
  source: BattleAreaDifficultTerrainSource,
): string {
  return `${source.kind}\u0000${source.effectRef}`;
}

function areaDifficultTerrainMovementFactIssue(
  state: BattleState,
  fact: BattleAreaDifficultTerrainMovementFact | undefined,
  path: {
    readonly distanceFeet: MovementFeet;
    readonly areaDifficultTerrainDistanceFeet: MovementFeet;
  },
): string | null {
  if (fact === undefined) {
    return Number(path.areaDifficultTerrainDistanceFeet) === 0
      ? null
      : "A movement path segment in a spell area's Difficult Terrain requires the areaDifficultTerrain fact naming that area.";
  }
  if (fact.sources.length === 0) {
    return "Area Difficult Terrain movement fact requires a source.";
  }
  if (Number(path.areaDifficultTerrainDistanceFeet) === 0) {
    return "Area Difficult Terrain movement fact requires a movement path segment in that area's Difficult Terrain.";
  }
  return areaDifficultTerrainSourcesIssue(
    state,
    fact.sources,
    path.areaDifficultTerrainDistanceFeet,
  );
}

function areaDifficultTerrainSourcesIssue(
  state: BattleState,
  sources: BattleAreaDifficultTerrainMovementFact["sources"],
  areaDifficultTerrainDistanceFeet: MovementFeet,
): string | null {
  const sourceKeys = new Set<string>();
  let damageDistanceFeet = 0;
  for (const source of sources) {
    const key = areaDifficultTerrainSourceKey(source);
    if (sourceKeys.has(key)) {
      return "Area Difficult Terrain movement fact repeats a source.";
    }
    sourceKeys.add(key);
    if (source.kind === "areaMovementDistanceDamage") {
      const damageIssue = areaMovementDistanceDamageSourceIssue(
        source,
        areaDifficultTerrainDistanceFeet,
      );
      if (damageIssue !== null) return damageIssue;
      damageDistanceFeet += Number(source.damageDistanceFeet);
    }
  }
  if (damageDistanceFeet > Number(areaDifficultTerrainDistanceFeet)) {
    return "area movement-distance damage movement damage distances cannot exceed the path's area Difficult Terrain distance.";
  }
  const areas = areaDifficultTerrainAreas(state);
  return sources.every((source) =>
    areas.some((area) => sameDifficultTerrainArea(area, source)),
  )
    ? null
    : "Area Difficult Terrain movement fact does not match an active Difficult Terrain area.";
}

function areaMovementDistanceDamageSourceIssue(
  source: Extract<
    BattleAreaDifficultTerrainSource,
    { readonly kind: "areaMovementDistanceDamage" }
  >,
  areaDifficultTerrainDistanceFeet: MovementFeet,
): string | null {
  if (
    !Number.isInteger(source.damageDistanceFeet) ||
    source.damageDistanceFeet <= 0
  ) {
    return "area movement-distance damage movement damage distance must be a positive integer.";
  }
  if (
    Number(source.damageDistanceFeet) > Number(areaDifficultTerrainDistanceFeet)
  ) {
    return "area movement-distance damage movement damage distance cannot exceed the path's area Difficult Terrain distance.";
  }
  return null;
}

type DirectionalPersistentAreaMovementFactResult =
  | { readonly tag: "notApplicable" }
  | { readonly tag: "invalid"; readonly message: string }
  | {
      readonly tag: "ok";
      readonly effect: BoundDirectionalPersistentAreaEffect;
    };

function directionalPersistentAreaMovementFactResult(
  state: BattleState,
  fact: BattleDirectionalPersistentAreaMovementFact | undefined,
  pathMovesCloser: boolean,
): DirectionalPersistentAreaMovementFactResult {
  if (fact === undefined) {
    return pathMovesCloser
      ? {
          tag: "invalid",
          message:
            "A movement path segment moving closer through a directional persistent area requires the directionalPersistentAreaMovement fact naming that area.",
        }
      : { tag: "notApplicable" };
  }
  if (!pathMovesCloser) {
    return {
      tag: "invalid",
      message:
        "directional persistent area Line movement fact requires a movement path segment moving closer through that Line.",
    };
  }
  const effect = directionalPersistentAreaForMovementFact(state, fact);
  if (effect === null) {
    return {
      tag: "invalid",
      message:
        "directional persistent area Line movement fact does not match an active directional persistent area Line.",
    };
  }
  return { tag: "ok", effect };
}
