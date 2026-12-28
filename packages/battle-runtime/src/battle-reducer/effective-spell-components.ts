// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-cast-component-suppression
import type { RuntimeSpellProcedureExecution } from "../character-execution.ts";
import {
  subtleSpellComponentProjectionForApplications,
  type SpellMetamagicApplicationFact,
} from "./metamagic-support.ts";
import { spellInvocationIsSpellcasting } from "./spell-turn-resources.ts";

/**
 * Whether casting the spell takes the component: the spell has it, and no
 * Subtle Spell suppresses it.
 */
export function spellCastTakesComponent(input: {
  readonly component: "verbal" | "somatic";
  readonly invocation: RuntimeSpellProcedureExecution;
  readonly metamagicApplications?:
    | readonly SpellMetamagicApplicationFact[]
    | undefined;
}): boolean {
  const { component, invocation } = input;
  if (
    !spellInvocationIsSpellcasting(invocation) ||
    !("spellRuleFacts" in invocation) ||
    !invocation.spellRuleFacts.components[component]
  ) {
    return false;
  }
  const projection = subtleSpellComponentProjectionForApplications(
    input.metamagicApplications,
  );
  return (
    projection?.suppressedComponents.some(({ kind }) => kind === component) !==
    true
  );
}
