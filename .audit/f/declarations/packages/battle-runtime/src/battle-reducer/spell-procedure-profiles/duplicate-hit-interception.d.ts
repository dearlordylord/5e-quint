import { type SupportedSpellInvocation } from "../../battle-state-execution.ts";
import type { SpellProcedureDeclaration } from "./profile.ts";
import type { SpellDefinitionRuleFacts } from "../../procedure-execution/spell-rule-facts.ts";
import { type SpellCanonicalDurationValue } from "./spell-mechanics-admission.ts";
type DuplicateHitInterceptionInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "duplicateHitInterception";
  }
>;
type DuplicateHitInterceptionDuration = Extract<
  SpellDefinitionRuleFacts["duration"],
  {
    readonly kind: "timed";
  }
> & {
  readonly value: SpellCanonicalDurationValue & {
    readonly unit: "minute";
    readonly amount: 1;
  };
};
type DuplicateHitInterceptionRange = Extract<
  SpellDefinitionRuleFacts["range"],
  {
    readonly kind: "self";
  }
>;
type DuplicateHitInterceptionMechanicsFacts = Omit<
  SpellDefinitionRuleFacts,
  "range" | "duration"
> & {
  readonly range: DuplicateHitInterceptionRange;
  readonly duration: DuplicateHitInterceptionDuration;
};
export declare const DUPLICATE_HIT_INTERCEPTION_FAILED_FACTS: readonly [
  "level",
  "castingTime",
  "range",
  "components",
  "duration",
  "durationValue",
  "durationExtension",
  "durationEnding",
  "attachment",
  "duplicatePool",
];
export declare const duplicateHitInterceptionProfile: SpellProcedureDeclaration<
  "duplicateHitInterception",
  DuplicateHitInterceptionInvocation,
  DuplicateHitInterceptionMechanicsFacts
>;
export {};
