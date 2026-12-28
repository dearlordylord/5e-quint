// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-bestow-curse
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-curse-removal
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CURSE_EFFECTS
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CURSE_REMOVAL
//
// The curses a spell put on a creature, and what each one does to it.
//
// RAW anchors:
//   - SRD 5.2.1, spells.md, Bestow Curse: the caster picks one effect.
//   - SRD 5.2.1, spells.md, Combining Spell Effects: castings of one spell
//     don't combine. Curses aren't more or less potent than each other, so
//     the most recent applies.
//   - SRD 5.2.1, spells.md, Hex: "You place a curse on a creature". Hunter's
//     Mark, which works the same way, names no curse.

import type { Ability } from "@dnd/surface/surface/types";
import type { BattleActiveEffect, SpellCurse } from "../active-effect/types.ts";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { combinedSpellEffects } from "./combining-spell-effects.ts";
import {
  combatantsAfterConcentrationSpellEffectsEndedIfNoEffectsForSources,
  spellConcentrationEffectSourceFromEffect,
} from "./spell-condition-effects-helpers.ts";

type SpellCurseEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "spellCurse" }
>;
type TurnStartDodgeCurse = Extract<
  SpellCurse,
  { readonly kind: "turnStartDodge" }
>;
export type TurnStartDodgeCurseEffect = SpellCurseEffect & {
  readonly curse: TurnStartDodgeCurse;
};

type ExtraDamageCurse = Extract<
  SpellCurse,
  { readonly kind: "extraDamageFromCaster" }
>;

/** The curses that apply to the creature, one for each spell. */
function appliedSpellCurses(
  creature: BattleCreatureState,
): readonly SpellCurseEffect[] {
  return combinedSpellEffects(
    creature.activeEffects.filter((effect) => effect.kind === "spellCurse"),
    () => 0,
  );
}

/** Whether a curse gives the creature Disadvantage on rolls with the ability. */
export function abilityIsCursed(
  creature: BattleCreatureState,
  ability: Ability,
): boolean {
  return appliedSpellCurses(creature).some(
    ({ curse }) =>
      curse.kind === "abilityDisadvantage" && curse.ability === ability,
  );
}

/** Whether a curse of the target's gives the attacker Disadvantage against it. */
export function attackerIsCursedAgainst(
  attacker: BattleCreatureState,
  targetId: CombatantId,
): boolean {
  return appliedSpellCurses(attacker).some(
    ({ curse, sourceCombatantId }) =>
      curse.kind === "attacksAgainstCasterDisadvantage" &&
      sourceCombatantId === targetId,
  );
}

/** The curses that ask the creature for a save as its turn starts. */
export function turnStartDodgeCurses(
  creature: BattleCreatureState,
): readonly TurnStartDodgeCurseEffect[] {
  return appliedSpellCurses(creature).filter(
    (effect): effect is TurnStartDodgeCurseEffect =>
      effect.curse.kind === "turnStartDodge",
  );
}

/** The curses that make the creature take extra damage from the caster. */
export function extraDamageCursesFrom(
  creature: BattleCreatureState,
  casterId: CombatantId,
): readonly (SpellCurseEffect & { readonly curse: ExtraDamageCurse })[] {
  return appliedSpellCurses(creature).filter(
    (
      effect,
    ): effect is SpellCurseEffect & { readonly curse: ExtraDamageCurse } =>
      effect.curse.kind === "extraDamageFromCaster" &&
      effect.sourceCombatantId === casterId,
  );
}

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
 * (ASSUMPTIONS.md A216).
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
