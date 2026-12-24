// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.ROLL_MODE_COLLECTOR BATTLE.ABILITY_CHECK.ROLL_MODE_COLLECTOR BATTLE.SAVING_THROW.MODIFIER_COLLECTOR
//
// The table reports whether a creature is in a light one of its traits names,
// whenever that changes: the creature moved, or the light did. Each D20
// Test reads what was last reported (ASSUMPTIONS A148).
// RAW: .references/srd-5.2.1/monsters-A-Z.md, "Kobold Warrior", Sunlight
// Sensitivity ("While in sunlight") and "Cloaker", Light Sensitivity ("While in
// Bright Light").
import type { BattleTraitLight } from "../battle-action-options.ts";
import type {
  BattleCreatureState,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import { nonEmptyArrayProperty } from "../optional-property.ts";
import { combatantIsInLight, combatantTraitLights } from "./light-exposure.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";

type ReportLightExposureSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "reportLightExposure";
  }
>;

function combatantWithLightExposure(
  combatant: BattleCreatureState,
  light: BattleTraitLight,
  inLight: boolean,
): BattleCreatureState {
  if (combatantIsInLight(combatant, light) === inLight) return combatant;
  const { inLights = [], ...rest } = combatant;
  return {
    ...rest,
    ...nonEmptyArrayProperty(
      "inLights",
      inLight
        ? [...inLights, light]
        : inLights.filter((reported) => reported !== light),
    ),
  };
}

/**
 * Record whether the creature is in the light. Discovery offers the report
 * only between subjects, since it changes the roll mode an offered hole shows;
 * it keeps the battle's turn as it is.
 */
export function resolveLightExposureReport(
  input: BattleResolutionInputForSubject<ReportLightExposureSubject>,
): BattleResolutionResult {
  if (input.fills.length > 0) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Reporting a creature's light accepts no fills.",
    );
  }
  const { creatureId, light, inLight } = input.subject;
  const creature = input.state.combatants.get(creatureId);
  if (creature === undefined) {
    return invalidResult(
      input.state,
      "missingCombatant",
      "The creature reported in a light must be in the battle.",
    );
  }
  if (!combatantTraitLights(input.state, creature).includes(light)) {
    return invalidResult(
      input.state,
      "unsupportedActOption",
      "Report only a light that one of the creature's traits names.",
    );
  }
  return resolvedResult({
    ...input.state,
    combatants: new Map(input.state.combatants).set(
      creatureId,
      combatantWithLightExposure(creature, light, inLight),
    ),
  });
}
