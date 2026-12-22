// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-bestow-curse
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CURSE_EFFECTS
//
// The damage rolls a lasting spell makes after its casting: an area's damage
// to a creature inside it, damage at the start or end of a creature's turn.
// The spell's own dice take the modifiers its caster can add, and the caster's
// curses on the creatures it damages add their own dice after them.
import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";
import type { RolledDiceGroup } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { DamageType } from "@dnd/shared/types";
import type { DiceExpr } from "@dnd/surface/surface/types";

import type { SpellCurseDamageRider } from "../active-effect/types.ts";
import type {
  BattleCreatureState,
  BattleRolledDiceFill,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  addDamageAmountForType,
  damageAmountByTypeAfterTargetAdjustments,
  damageByTypeWithCurseDamage,
} from "./damage-helpers.ts";
import {
  type SpellCurseDamage,
  spellCurseDamageFromGroups,
  spellCurseDamageGroupsIssue,
  spellCurseDamageRidersForTargets,
  withSpellCurseDamageRiders,
} from "./spell-curse-damage.ts";
import { withSpellDamageRollAbilityModifierOptions } from "./spell-damage-roll-ability-modifier.ts";
import {
  laterSpellDamageRollAbilityModifierAmount,
  laterSpellDamageRollAbilityModifierOptions,
  type LaterSpellDamageRollSource,
  stateWithLaterSpellDamageRollAbilityModifierUses,
  validateLaterSpellDamageRollFill,
} from "./spell-damage-roll-ability-modifier-uses.ts";

/** A lasting spell's later damage roll, and the creatures it damages. */
export type LaterSpellDamageRoll = {
  readonly source: LaterSpellDamageRollSource;
  readonly damage: { readonly expr: DiceExpr; readonly damageType: DamageType };
  readonly targetIds: readonly CombatantId[];
};

function laterSpellCurseDamageRiders(
  state: BattleState,
  { source, targetIds }: LaterSpellDamageRoll,
): readonly SpellCurseDamageRider[] {
  return spellCurseDamageRidersForTargets(
    state,
    source.sourceCombatantId,
    targetIds,
  );
}

/**
 * The roll groups that hold the spell's own dice, and the ones after them. The
 * spell's dice are counted rather than the curses, so a curse that ended since
 * the dice were rolled takes no damage off the spell's own.
 */
function laterSpellDamageRollGroups(
  damageRoll: LaterSpellDamageRoll,
  fill: BattleRolledDiceFill,
): {
  readonly own: BattleRolledDiceFill["value"];
  readonly curses: readonly RolledDiceGroup[];
} {
  const [firstGroup, ...otherGroups] = fill.value;
  let ownDice = firstGroup.results.length;
  let ownOtherGroups = 0;
  for (const group of otherGroups) {
    if (ownDice >= damageRoll.damage.expr.dice) break;
    ownDice += group.results.length;
    ownOtherGroups += 1;
  }
  return {
    own: [firstGroup, ...otherGroups.slice(0, ownOtherGroups)],
    curses: otherGroups.slice(ownOtherGroups),
  };
}

/** The damage roll's hole, with the modifiers and curse dice it takes. */
export function laterSpellDamageRollHole<
  Hole extends Parameters<typeof withSpellDamageRollAbilityModifierOptions>[0] &
    Parameters<typeof withSpellCurseDamageRiders>[0],
>(state: BattleState, damageRoll: LaterSpellDamageRoll, hole: Hole): Hole {
  return withSpellCurseDamageRiders(
    withSpellDamageRollAbilityModifierOptions(
      hole,
      laterSpellDamageRollAbilityModifierOptions(
        state,
        damageRoll.source,
        damageRoll.damage.damageType,
      ),
    ),
    laterSpellCurseDamageRiders(state, damageRoll),
  );
}

/** Why a later damage roll's fill doesn't match its hole. */
export function laterSpellDamageRollIssue(
  state: BattleState,
  damageRoll: LaterSpellDamageRoll,
  fill: BattleRolledDiceFill,
): string | null {
  const groups = laterSpellDamageRollGroups(damageRoll, fill);
  return (
    validateLaterSpellDamageRollFill(
      state,
      damageRoll.source,
      damageRoll.damage,
      { ...fill, value: groups.own },
    ) ??
    spellCurseDamageGroupsIssue(
      groups.curses,
      laterSpellCurseDamageRiders(state, damageRoll),
    )
  );
}

/**
 * Why one of a turn's later damage rolls doesn't match its hole, checked in
 * order with each earlier roll's modifiers recorded for its casting, so two
 * rolls of one casting can't both take a feature's modifier.
 */
export function laterSpellDamageRollsIssue(
  state: BattleState,
  rolls: readonly {
    readonly damageRoll: LaterSpellDamageRoll;
    readonly fill: BattleRolledDiceFill;
  }[],
): string | null {
  let checked = state;
  for (const { damageRoll, fill } of rolls) {
    const issue = laterSpellDamageRollIssue(checked, damageRoll, fill);
    if (issue !== null) return issue;
    checked = stateWithLaterSpellDamageRollAbilityModifierUses(
      checked,
      damageRoll.source,
      fill,
    );
  }
  return null;
}

/**
 * What a later damage roll comes to before any save: the spell's own damage,
 * and each curse's extra damage to its creature.
 */
export function laterSpellRolledDamage(
  state: BattleState,
  damageRoll: LaterSpellDamageRoll,
  fill: BattleRolledDiceFill,
): {
  readonly rolledDamage: number;
  readonly curseDamage: readonly SpellCurseDamage[];
} {
  const { source, damage } = damageRoll;
  const groups = laterSpellDamageRollGroups(damageRoll, fill);
  return {
    rolledDamage:
      rolledDiceTotal(groups.own) +
      (damage.expr.flat ?? 0) +
      laterSpellDamageRollAbilityModifierAmount(
        state,
        source,
        damage.damageType,
        fill,
      ),
    curseDamage: spellCurseDamageFromGroups(
      groups.curses,
      laterSpellCurseDamageRiders(state, damageRoll),
    ),
  };
}

/**
 * The damage a later damage roll deals to the one creature it damages. Its
 * save changes the spell's own damage and leaves the curses' alone.
 */
export function laterSpellDamageAmount(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly damageRoll: LaterSpellDamageRoll;
  readonly fill: BattleRolledDiceFill;
  readonly afterSave?: (rolledDamage: number) => number;
}): number {
  const { state, target, damageRoll, afterSave } = input;
  const { rolledDamage, curseDamage } = laterSpellRolledDamage(
    state,
    damageRoll,
    input.fill,
  );
  return damageAmountByTypeAfterTargetAdjustments(
    state,
    target,
    damageByTypeWithCurseDamage(
      state,
      addDamageAmountForType(
        new Map(),
        damageRoll.damage.damageType,
        afterSave === undefined ? rolledDamage : afterSave(rolledDamage),
      ),
      curseDamage,
    ),
  );
}
