import { type SpellInvocationRef } from "../battle-subjects.ts";
import type { SupportedSpellInvocation } from "../battle-state-execution.ts";
type AuthoredSpellInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly access: unknown;
    readonly spell: unknown;
  }
>;
export declare function supportedSpellInvocationRef(
  invocation: AuthoredSpellInvocation,
): SpellInvocationRef;
export {};
