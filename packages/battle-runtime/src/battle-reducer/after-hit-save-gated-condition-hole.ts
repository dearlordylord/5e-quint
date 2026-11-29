import type { Size } from "@dnd/shared/types";
import type {
  AfterHitSaveGatedConditionSpellInvocation,
  BattleCreatureState,
  BattleExecutableSpellInvocation,
  BattleSpellSavingThrowOutcomeHole,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { combatantEffectiveSize } from "./druid-wild-shape.ts";
import {
  NO_SAVE_METAMAGIC_SELECTIONS,
  spellSavingThrowOutcomeHole,
} from "./spells-damage-fills.ts";

export function afterHitSaveGatedConditionSavingThrowOutcomeHole(
  state: BattleState,
  casterId: CombatantId,
  target: BattleCreatureState,
  invocation: BattleExecutableSpellInvocation<AfterHitSaveGatedConditionSpellInvocation>,
): BattleSpellSavingThrowOutcomeHole {
  // Large or larger targets have Advantage on this save.
  return {
    ...spellSavingThrowOutcomeHole(state, casterId, invocation, {
      metamagicSelections: NO_SAVE_METAMAGIC_SELECTIONS,
      procedureRollModes: creatureSizeIsLargeOrLarger(
        combatantEffectiveSize(state, target),
      )
        ? [{ targetId: target.combatantId, rollMode: "advantage" }]
        : [],
    }),
    label: "Spell Saving Throw outcome",
  };
}

function creatureSizeIsLargeOrLarger(size: Size): boolean {
  return size === "large" || size === "huge" || size === "gargantuan";
}
