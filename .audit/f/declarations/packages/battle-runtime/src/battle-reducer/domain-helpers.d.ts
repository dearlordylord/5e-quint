import { Result } from "effect";
import type { CreatureType } from "@dnd/shared/game-facts";
import {
  type DifficultyClass,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type {
  BattleStateInitIssueFacts,
  BattleCreatureState,
  BattleStateInitIssue,
  BattleStateInitLeafIssue,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
export declare function scoreModifier(score: number): number;
export declare function concentrationSavingThrowDc(
  damageAmount: number,
): DifficultyClass;
export declare function battleStateInitIssue(
  message: string,
): Result.Result<never, BattleStateInitLeafIssue>;
export declare function duplicateCombatantIdIssue(
  combatantId: CombatantId,
  ownerPath?: readonly (string | number)[],
): {
  readonly tag: "battleStateInitIssue";
  readonly message: string;
  readonly ownerPath?: readonly (string | number)[];
} & Extract<
  BattleStateInitIssueFacts,
  {
    readonly kind: "duplicateCombatantId";
  }
>;
export declare function weaponLoadoutMismatchMessage(
  slot: "main-hand" | "off-hand",
): string;
export declare function battleStateInitIssueMessage(
  issue: BattleStateInitIssue,
): string;
export declare function battleStateInitIssueLeaves(
  issue: BattleStateInitIssue,
): ReadonlyNonEmptyArray<BattleStateInitLeafIssue>;
export declare function battleStateInitIssues(
  first: BattleStateInitLeafIssue,
  second: BattleStateInitLeafIssue,
  ...rest: ReadonlyArray<BattleStateInitLeafIssue>
): Result.Result<
  never,
  Extract<
    BattleStateInitIssue,
    {
      tag: "battleStateInitIssues";
    }
  >
>;
export declare function weaponLoadoutMismatchIssue(
  slot: "main-hand" | "off-hand",
): Result.Result<never, BattleStateInitLeafIssue>;
export declare function battleCreatureType(
  combatant: BattleCreatureState,
): CreatureType;
