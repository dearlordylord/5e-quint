import {
  abilityModifier,
  abilityScoreToMod,
  type AbilityModifier,
  type DamageType,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { Ability } from "@dnd/surface/surface/types";
import { isReadonlyArrayNonEmpty } from "effect/Array";

import type {
  BattleCreatureState,
  BattleRolledDiceFill,
} from "../battle-state-execution.ts";
import { spellDamageRollAbilityModifierBindings } from "../character-execution-queries.ts";
import type { BattleProcedureExecutionRef } from "../identity.ts";
import { spellDamageRerollUnsupportedIssue } from "./spell-reroll-issues.ts";

/**
 * A feature's ability modifier the caster can add to a damage roll of a spell
 * they cast that deals the damage type: "you can add your Charisma modifier to
 * one damage roll of that spell" (SRD 5.2.1 classes.md: Elemental Affinity).
 */
export type BattleSpellDamageRollAbilityModifierOption = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly label: string;
  readonly ability: Ability;
  readonly damageType: DamageType;
  readonly abilityModifier: AbilityModifier;
};

/** A modifier the caster adds to the spell damage roll. */
export type BattleSpellDamageRollAbilityModifierFill = {
  readonly procedureRef: BattleProcedureExecutionRef;
};

export const SPELL_DAMAGE_ROLL_ABILITY_MODIFIER_UNSUPPORTED_DAMAGE_ROLL_OWNER_MESSAGE =
  "Spell damage roll ability modifiers are not available for this damage-roll owner.";

/** Rejects added ability modifiers on a damage roll that doesn't offer them. */
export function spellDamageRollAbilityModifierUnsupportedIssue(
  damageRoll: Pick<BattleRolledDiceFill, "spellDamageRollAbilityModifiers">,
): string | null {
  return damageRoll.spellDamageRollAbilityModifiers === undefined
    ? null
    : SPELL_DAMAGE_ROLL_ABILITY_MODIFIER_UNSUPPORTED_DAMAGE_ROLL_OWNER_MESSAGE;
}

/**
 * The modifiers the caster can add to the one damage roll of a spell whose
 * damage is of the given types.
 */
export function spellDamageRollAbilityModifierOptions(
  caster: BattleCreatureState | undefined,
  spellDamageTypes: readonly DamageType[],
): ReadonlyNonEmptyArray<BattleSpellDamageRollAbilityModifierOption> | null {
  if (caster?.origin.kind !== "character") return null;
  const abilityScores = caster.origin.d20Statistics.abilityScores;
  const options = spellDamageRollAbilityModifierBindings(
    caster.origin.execution,
  ).flatMap(({ procedureRef, modifier }) =>
    spellDamageTypes.includes(modifier.damageType)
      ? [
          {
            procedureRef,
            label: `Add ${modifier.ability.toUpperCase()} modifier to ${modifier.damageType} spell damage`,
            ability: modifier.ability,
            damageType: modifier.damageType,
            abilityModifier: abilityModifier(
              abilityScoreToMod(abilityScores[modifier.ability]),
            ),
          },
        ]
      : [],
  );
  return isReadonlyArrayNonEmpty(options) ? options : null;
}

/**
 * The total the caster's chosen modifiers add to the damage roll, or why the
 * choice doesn't match the modifiers the roll offered. Each feature's
 * modifier is added at most once.
 */
export function selectedSpellDamageRollAbilityModifierTotal(
  offered: readonly BattleSpellDamageRollAbilityModifierOption[],
  damageRoll: Pick<BattleRolledDiceFill, "spellDamageRollAbilityModifiers">,
):
  | { readonly tag: "total"; readonly total: number }
  | {
      readonly tag: "invalid";
      readonly message: string;
    } {
  const selected = damageRoll.spellDamageRollAbilityModifiers ?? [];
  const procedureRefs = selected.map((fill) => fill.procedureRef);
  if (new Set(procedureRefs).size !== procedureRefs.length) {
    return {
      tag: "invalid",
      message: "A spell damage roll ability modifier can be added only once.",
    };
  }
  let total = 0;
  for (const procedureRef of procedureRefs) {
    const option = offered.find(
      (candidate) => candidate.procedureRef === procedureRef,
    );
    if (option === undefined) {
      return {
        tag: "invalid",
        message: "The spell damage roll doesn't offer that ability modifier.",
      };
    }
    total += option.abilityModifier;
  }
  return { tag: "total", total };
}

/**
 * Rejects the spell damage roll options, an Empowered Spell reroll or added
 * ability modifiers, on a damage roll that offers neither.
 */
export function spellDamageRollOptionsUnsupportedIssue(
  damageRoll: Pick<
    BattleRolledDiceFill,
    "spellDamageReroll" | "spellDamageRollAbilityModifiers"
  >,
): string | null {
  return (
    spellDamageRerollUnsupportedIssue(damageRoll) ??
    spellDamageRollAbilityModifierUnsupportedIssue(damageRoll)
  );
}
