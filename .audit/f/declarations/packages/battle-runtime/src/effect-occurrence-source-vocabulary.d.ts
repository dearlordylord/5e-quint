import type { BattleEffectExecutionRef } from "./identity.ts";
export declare const EFFECT_OCCURRENCE_SOURCE_KINDS: readonly [
  "nextAttackRollBySelf",
  "stagedConditionPendingRepeatSave",
  "condition",
  "spellTurnEndDamage",
  "spellTurnStartDamageAndSave",
];
export type EffectOccurrenceSourceKind =
  (typeof EFFECT_OCCURRENCE_SOURCE_KINDS)[number];
export type EffectOccurrenceSourceProcedure = {
  readonly kind: "effectOccurrenceSource";
  readonly effectRef: BattleEffectExecutionRef;
  readonly effectKind: EffectOccurrenceSourceKind;
};
