// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-curse-removal
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CURSE_REMOVAL
//
// Ending the curses that spells put on a creature.
//
// RAW anchors:
//   - SRD 5.2.1, spells.md, Bestow Curse: the target must save "or become
//     cursed for the duration".
//   - SRD 5.2.1, spells.md, Hex: "You place a curse on a creature". Hunter's
//     Mark, which works the same way, names no curse.

import type { BattleActiveEffect } from "../active-effect/types.ts";
import type { BattleState } from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  combatantsAfterConcentrationSpellEffectsEndedIfNoEffectsForSources,
  spellConcentrationEffectSourceFromEffect,
} from "./spell-condition-effects-helpers.ts";

/** Whether the effect, which its bearer or its caster carries, curses the creature. */
function effectCurses(
  effect: BattleActiveEffect,
  bearerId: CombatantId,
  creatureId: CombatantId,
): boolean {
  return effect.kind === "spellCurse"
    ? bearerId === creatureId
    : effect.kind === "spellMarkedDamageRider" &&
        effect.isCurse === true &&
        effect.targetCombatantId === creatureId;
}

/**
 * The battle once every curse on the creature has ended. A curse is all that
 * its spell does, so the spell and its caster's Concentration end with it
 * (ASSUMPTIONS.md A220).
 */
export function battleWithoutCursesOn(
  state: BattleState,
  creatureId: CombatantId,
): BattleState {
  const endedCurses: BattleActiveEffect[] = [];
  const combatants = new Map(state.combatants);
  for (const [bearerId, bearer] of state.combatants) {
    const curses = bearer.activeEffects.filter((effect) =>
      effectCurses(effect, bearerId, creatureId),
    );
    if (curses.length === 0) continue;
    endedCurses.push(...curses);
    combatants.set(bearerId, {
      ...bearer,
      activeEffects: bearer.activeEffects.filter(
        (effect) => !curses.includes(effect),
      ),
    });
  }
  return {
    ...state,
    combatants:
      combatantsAfterConcentrationSpellEffectsEndedIfNoEffectsForSources(
        combatants,
        endedCurses.flatMap(
          (curse) => spellConcentrationEffectSourceFromEffect(curse) ?? [],
        ),
      ),
  };
}
