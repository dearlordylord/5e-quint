import { type CombatantConditionsBattle } from "./combatant-conditions.ts";
import { type MovementFeet } from "@dnd/shared/types";
import type {
  BattleCreatureState,
  BattleMovementFillValueCommon,
  BattleMovementPath,
  BattleMovementPathActivity,
  BattleState,
} from "../battle-state-execution.ts";
/** The priced path of one move. */
export type BattleMovementPathCost = {
  /** The sum of the path's segment distances. */
  readonly distanceFeet: MovementFeet;
  /** The feet the path costs beyond its distance. */
  readonly extraCostFeet: MovementFeet;
};
export type BattleMovementPathCostResult =
  | ({
      readonly tag: "ok";
    } & BattleMovementPathCost)
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
/** The cost of a priced path when every foot is spent at its own price. */
export declare function battleMovementPathCostFeet(
  cost: BattleMovementPathCost,
): MovementFeet;
/**
 * The activity of a mover's plain steps: Rules Glossary "Prone" leaves a Prone
 * creature only crawling, and every other mover walks them.
 */
export declare function plainStepMovementActivity(
  state: CombatantConditionsBattle,
  mover: BattleCreatureState,
): Extract<BattleMovementPathActivity, "crawling" | "ordinary">;
export declare const PRONE_MOVEMENT_PATH_MESSAGE =
  "A Prone mover can only crawl, so every movement path segment must be crawling.";
/**
 * Validates a move's path and the area facts it cites, and prices it.
 *
 * Each segment must be a positive whole number of feet. A Prone creature's
 * only movement option is to crawl (Rules Glossary "Prone"), so its segments
 * must all be crawling. A segment inside a cited spell area's Difficult
 * Terrain needs the `areaDifficultTerrain` fact, and that fact needs at least
 * one such segment. The same holds for moving closer through a directional
 * persistent area and its `directionalPersistentAreaMovement` fact. A dragged
 * creature must be Grappled by the mover.
 */
export declare function priceBattleMovementPath(
  state: BattleState,
  mover: BattleCreatureState,
  value: BattleMovementFillValueCommon,
): BattleMovementPathCostResult;
/**
 * A path of one segment: ordinary movement over `distanceFeet` outside any
 * Difficult Terrain, dragging nothing.
 */
export declare function ordinaryMovementPath(
  distanceFeet: MovementFeet,
): BattleMovementPath;
/** Whether any segment of the path drags a Grappled creature. */
export declare function battleMovementPathDragsGrappledCreature(
  value: BattleMovementFillValueCommon,
): boolean;
/** Whether every segment of the path is climbing. */
export declare function battleMovementPathIsClimbing(
  path: BattleMovementPath,
): boolean;
