// RAW: .references/srd-5.2.1/classes.md "Potent Cantrip": "the target takes
// half the cantrip's damage (if any) but suffers no additional effect from the
// cantrip". The caster's features name the spell outcomes they fire on; this
// module asks whether any of them fires for one outcome.
import type { BattleCreatureState } from "../battle-state-execution.ts";
import { characterUnitProcedureBindings } from "../character-execution-queries.ts";
import {
  spellOutcomeTriggerFires,
  type SpellOutcomeEvent,
  type SpellOutcomeFacts,
} from "../spell-outcome-trigger.ts";

/**
 * Whether one of the caster's features makes this outcome of its spell deal
 * half the spell's damage (if any) with no additional effect.
 */
export function spellOutcomeHalfDamageApplies(input: {
  readonly caster: BattleCreatureState | undefined;
  readonly event: SpellOutcomeEvent;
  readonly facts: SpellOutcomeFacts;
}): boolean {
  if (input.caster?.origin.kind !== "character") return false;
  return characterUnitProcedureBindings(input.caster.origin.execution).some(
    ({ procedure }) =>
      procedure.kind === "unitFeature" &&
      procedure.execution.kind === "potentCantrip" &&
      procedure.execution.potentCantrip.triggers.some((trigger) =>
        spellOutcomeTriggerFires(trigger, input.event, input.facts),
      ),
  );
}
