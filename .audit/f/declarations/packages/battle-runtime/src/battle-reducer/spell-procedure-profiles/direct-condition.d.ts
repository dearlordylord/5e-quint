import type { SupportedSpellInvocation } from "../../battle-state-execution.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import type { SpellDefinitionRuleFacts } from "../../procedure-execution/spell-rule-facts.ts";
import { type SpellCanonicalDurationValue } from "./spell-mechanics-admission.ts";
import {
  type PositiveInteger as PositiveIntegerType,
  type SpellSlotLevel,
} from "@dnd/shared/types";
type DirectConditionInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "directCondition";
  }
>;
type DirectConditionSupportedSelection = {
  readonly mode: "choose_up_to";
  readonly count: DirectConditionSupportedCount;
};
type DirectConditionSupportedCount =
  | PositiveIntegerType
  | {
      readonly kind: "linear";
      readonly base: PositiveIntegerType;
      readonly perSlotAboveBase: PositiveIntegerType;
      readonly baseLevel: SpellSlotLevel;
    };
type DirectConditionRange = Extract<
  SpellDefinitionRuleFacts["range"],
  {
    readonly kind: "touch";
  }
>;
type DirectConditionConcentrationDuration = Extract<
  SpellDefinitionRuleFacts["duration"],
  {
    readonly kind: "concentration";
  }
>;
type DirectConditionDuration = DirectConditionConcentrationDuration & {
  readonly upTo: SpellCanonicalDurationValue & {
    readonly unit: "hour";
    readonly amount: 1;
  };
};
type DirectConditionAppliedCondition = Extract<
  DirectConditionInvocation["activeEffect"],
  {
    readonly kind: "condition";
  }
>["conditions"][number];
type DirectConditionMechanicsFacts = Omit<
  SpellDefinitionRuleFacts,
  "range" | "duration"
> & {
  readonly range: DirectConditionRange;
  readonly duration: DirectConditionDuration;
  readonly selection: DirectConditionSupportedSelection;
  readonly condition: DirectConditionAppliedCondition;
};
export declare const DIRECT_CONDITION_FAILED_FACTS: readonly [
  "mechanics",
  "level",
  "school",
  "components",
  "castingTime",
  "range",
  "duration",
  "durationValue",
  "durationExtension",
  "durationEnding",
  "phaseCount",
  "phaseOrder",
  "attachment",
  "effects",
  "condition",
];
export declare const directConditionProfile: SpellProcedureDeclaration<
  "directCondition",
  DirectConditionInvocation,
  DirectConditionMechanicsFacts
>;
export {};
