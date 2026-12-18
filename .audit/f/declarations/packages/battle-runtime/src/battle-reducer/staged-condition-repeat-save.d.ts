import { Brand } from "effect";
import type {
  BattleCreatureState,
  BattleFill,
  BattleHoleId,
  BattleSaveGatedConditionRepeatSavingThrowOutcomeHole,
  BattleSavingThrowOutcomeValue,
  BattleState,
} from "../battle-state-execution.ts";
import type {
  BattleProcedureExecutionRef,
  BattleStartTurnOccurrenceId,
  CombatantId,
} from "../identity.ts";
import type { Index, ReadonlyNonEmptyArray, Round } from "@dnd/shared/types";
import type {
  ConditionActiveEffectEndingBy,
  ConditionEffectEndTurnSaveEnd,
} from "../active-effect/types.ts";
/** A condition effect whose save is offered at the end of each turn and on damage. */
export type SaveGatedConditionWithRepeatEffect = Omit<
  ConditionActiveEffectEndingBy<"endTurnSave">,
  "end"
> & {
  readonly end: ConditionActiveEffectEndingBy<"endTurnSave">["end"] & {
    readonly damageSave: NonNullable<
      ConditionEffectEndTurnSaveEnd["damageSave"]
    >;
  };
};
export type SaveGatedConditionDamageOccurrenceKey = string &
  Brand.Brand<"SaveGatedConditionDamageOccurrenceKey">;
export declare function saveGatedConditionDamageOccurrenceKeyForHole(
  holeId: BattleHoleId,
): SaveGatedConditionDamageOccurrenceKey;
export declare function saveGatedConditionDamageOccurrenceKeyForHoleTarget(input: {
  readonly holeId: BattleHoleId;
  readonly targetId: CombatantId;
}): SaveGatedConditionDamageOccurrenceKey;
export declare function saveGatedConditionDamageOccurrenceKeyForChainedSpellStep(input: {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly stepIndex: Index;
  readonly targetId: CombatantId;
}): SaveGatedConditionDamageOccurrenceKey;
export declare function saveGatedConditionDamageOccurrenceKeyForStartTurn(input: {
  readonly actorId: CombatantId;
  readonly round: Round;
  readonly occurrenceId: BattleStartTurnOccurrenceId;
}): SaveGatedConditionDamageOccurrenceKey;
export declare function saveGatedConditionDamageOccurrenceKeyForAttackResume(input: {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly targetId: CombatantId;
}): SaveGatedConditionDamageOccurrenceKey;
type SavingThrowOutcomeFill = Extract<
  BattleFill,
  {
    readonly kind: "savingThrowOutcome";
  }
>;
type SaveGatedConditionWithRepeatDamageRepeatSaveFillCheckResult =
  | {
      readonly tag: "ok";
      readonly holes: readonly BattleSaveGatedConditionRepeatSavingThrowOutcomeHole[];
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleSaveGatedConditionRepeatSavingThrowOutcomeHole>;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
/** Whether an active effect is a condition effect that the target may also shake off by saving when damaged. */
export declare function isSaveGatedConditionWithRepeatEffect(
  effect: BattleCreatureState["activeEffects"][number],
): effect is BattleCreatureState["activeEffects"][number] &
  SaveGatedConditionWithRepeatEffect;
export declare function saveGatedConditionWithRepeatEffects(
  combatant: BattleCreatureState | undefined,
): readonly SaveGatedConditionWithRepeatEffect[];
export declare function saveGatedConditionWithRepeatRepeatSavingThrowOutcomeHole(
  targetId: CombatantId,
  effect: SaveGatedConditionWithRepeatEffect,
  occurrenceKey: SaveGatedConditionDamageOccurrenceKey,
  state?: BattleState,
): BattleSaveGatedConditionRepeatSavingThrowOutcomeHole;
export declare function saveGatedConditionWithRepeatDamageRepeatSaveHoles(
  state: BattleState,
  target: BattleCreatureState,
  occurrenceKey: SaveGatedConditionDamageOccurrenceKey,
): BattleSaveGatedConditionRepeatSavingThrowOutcomeHole[];
export declare function isSaveGatedConditionWithRepeatDamageRepeatSaveFill(
  fill: SavingThrowOutcomeFill,
): boolean;
export declare function saveGatedConditionWithRepeatDamageRepeatSaveFillsForTarget(
  state: BattleState,
  target: BattleCreatureState,
  fills: readonly SavingThrowOutcomeFill[],
  occurrenceKey: SaveGatedConditionDamageOccurrenceKey,
): readonly SavingThrowOutcomeFill[];
export declare function saveGatedConditionWithRepeatDamageRepeatSaveFillCheck(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  readonly fills: readonly SavingThrowOutcomeFill[];
  readonly occurrenceKey: SaveGatedConditionDamageOccurrenceKey;
}): SaveGatedConditionWithRepeatDamageRepeatSaveFillCheckResult;
export declare function checkSaveGatedConditionWithRepeatDamageRepeatSaveFills(input: {
  readonly holes: readonly BattleSaveGatedConditionRepeatSavingThrowOutcomeHole[];
  readonly fills: readonly SavingThrowOutcomeFill[];
}): SaveGatedConditionWithRepeatDamageRepeatSaveFillCheckResult;
export declare function validateSaveGatedConditionWithRepeatRepeatSavingThrowOutcome(
  value: BattleSavingThrowOutcomeValue,
  targetId: CombatantId,
): string | null;
export {};
