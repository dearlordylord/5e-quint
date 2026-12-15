import type { SpellOutcomeTrigger as AuthoredSpellOutcomeTrigger } from "@dnd/surface/surface/types";
import type {
  SpellOutcomeEvent,
  SpellOutcomeTrigger,
} from "./spell-outcome-trigger.ts";

const SPELL_OUTCOME_EVENT = {
  attack_missed: "attackMissed",
  saving_throw_succeeded: "savingThrowSucceeded",
} as const satisfies Record<
  AuthoredSpellOutcomeTrigger["on"],
  SpellOutcomeEvent
>;

/** Reads a record's Spell Outcome Trigger; an absent filter names no facet. */
export function spellOutcomeTrigger(
  trigger: AuthoredSpellOutcomeTrigger,
): SpellOutcomeTrigger {
  return {
    on: SPELL_OUTCOME_EVENT[trigger.on],
    filter: {
      ...(trigger.filter?.spellLevel === undefined
        ? {}
        : { spellLevel: trigger.filter.spellLevel }),
      ...(trigger.filter?.target === undefined
        ? {}
        : { target: trigger.filter.target }),
    },
  };
}
