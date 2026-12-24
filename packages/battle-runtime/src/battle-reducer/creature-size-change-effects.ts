// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-size-change
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_SIZE_CHANGE_LIFECYCLE
import type {
  BattleActiveEffect,
  BattleCreatureState,
  CreatureSizeChangeSpellInvocation,
  SpellAttackDamageComponent,
} from "../battle-state-execution.ts";
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import { attackDamage } from "./statblock-attacks.ts";

export type SpellCreatureSizeChangeEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "spellCreatureSizeChange" }
>;

export const CREATURE_SIZE_CHANGE_DAMAGE_DICE = 1;
export const CREATURE_SIZE_CHANGE_DAMAGE_DIE_SIZE = 4;
export const CREATURE_SIZE_CHANGE_MINIMUM_DAMAGE_TOTAL = 1;

const CREATURE_SIZE_CHANGE_PROCEDURE_BY_DIRECTION = {
  increase: "creatureSizeIncrease",
  decrease: "creatureSizeDecrease",
} as const satisfies Record<
  SpellCreatureSizeChangeEffect["direction"],
  CreatureSizeChangeSpellInvocation["procedure"]
>;

export function isSpellCreatureSizeChangeEffect(
  effect: BattleActiveEffect,
): effect is SpellCreatureSizeChangeEffect {
  return effect.kind === "spellCreatureSizeChange";
}

/**
 * The size change that applies to a creature: the most recent one, since they
 * are equally potent (spells.md, "Combining Spell Effects"). Effects are in
 * the order they began, and an earlier one applies again when a later one ends.
 */
export function activeCreatureSizeChangeEffect(
  combatant: BattleCreatureState | undefined,
): SpellCreatureSizeChangeEffect | null {
  return (
    combatant?.activeEffects.filter(isSpellCreatureSizeChangeEffect).at(-1) ??
    null
  );
}

/**
 * Adds a size change over the ones a creature has. It displaces a casting that
 * somebody concentrates on. One that lasts by itself, such as a potion's, stays
 * stored under it (ASSUMPTIONS A49).
 */
export function activeEffectsWithCreatureSizeChangeReplaced(
  activeEffects: readonly BattleActiveEffect[],
  nextEffect: SpellCreatureSizeChangeEffect,
): {
  readonly activeEffects: readonly BattleActiveEffect[];
  readonly displacedEffects: readonly SpellCreatureSizeChangeEffect[];
} {
  return {
    activeEffects: [
      ...activeEffects.filter((effect) => !isConcentrationSizeChange(effect)),
      nextEffect,
    ],
    displacedEffects: activeEffects.filter(isConcentrationSizeChange),
  };
}

function isConcentrationSizeChange(
  effect: BattleActiveEffect,
): effect is SpellCreatureSizeChangeEffect {
  return (
    isSpellCreatureSizeChangeEffect(effect) &&
    effect.expiresAt.kind === "concentration"
  );
}

export function creatureSizeChangeStrengthRollMode(
  effect: SpellCreatureSizeChangeEffect,
): "advantage" | "disadvantage" {
  return effect.direction === "increase" ? "advantage" : "disadvantage";
}

export function creatureSizeChangeProcedure(
  effect: Pick<SpellCreatureSizeChangeEffect, "direction">,
): CreatureSizeChangeSpellInvocation["procedure"] {
  return CREATURE_SIZE_CHANGE_PROCEDURE_BY_DIRECTION[effect.direction];
}

export function creatureSizeChangeAttackDamageComponent(
  effect: SpellCreatureSizeChangeEffect,
  attack: SupportedAttackActionOption,
): SpellAttackDamageComponent {
  const decrease = effect.direction === "decrease";
  return {
    sourceProcedureRef: effect.sourceProcedureRef,
    sourceCombatantId: effect.sourceCombatantId,
    // The spell changes the attack's own damage; it deals no damage itself.
    castOn: null,
    damage: {
      expr: {
        dice: CREATURE_SIZE_CHANGE_DAMAGE_DICE,
        dieSize: CREATURE_SIZE_CHANGE_DAMAGE_DIE_SIZE,
      },
      damageType: attackDamage(attack).damageType,
    },
    operation: decrease ? "subtract" : "add",
    ...(decrease
      ? { minimumDamageTotal: CREATURE_SIZE_CHANGE_MINIMUM_DAMAGE_TOTAL }
      : {}),
  };
}
