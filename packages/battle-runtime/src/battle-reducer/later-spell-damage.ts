// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-bestow-curse
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CURSE_EFFECTS
//
// The damage rolls a lasting spell makes after its casting: an area's damage
// to a creature inside it, damage at the start or end of a creature's turn.
// The spell's own dice take the modifiers its caster can add, and the caster's
// curses on the creatures it damages add their own dice after them.
import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";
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
  spellCurseDamageRiders,
  spellCurseDamageRidersForTargets,
  splitSpellDamageRoll,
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
 * The roll's own groups, and its curses' groups after them. One turn's rolls
 * apply one after another, so an earlier one can end a curse a later one was
 * rolled with. So this counts the spell's own dice rather than the curses, and
 * the curse that ended takes no damage off the spell's own.
 */
function splitLaterSpellDamageRoll(
  damageRoll: LaterSpellDamageRoll,
  fill: BattleRolledDiceFill,
): ReturnType<typeof splitSpellDamageRoll> {
  let ownDice = 0;
  let ownGroups = 0;
  for (const group of fill.value) {
    if (ownDice >= damageRoll.damage.expr.dice) break;
    ownDice += group.results.length;
    ownGroups += 1;
  }
  return splitSpellDamageRoll(fill, ownGroups);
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

/**
 * Damage a lasting spell deals later in an amount it fixes (Guardian of
 * Faith's 20). No damage roll means no modifier to a roll, so the caster's
 * curses on the creature are the only dice.
 */
export type LaterFixedSpellDamage = {
  readonly sourceCombatantId: CombatantId;
  readonly targetId: CombatantId;
  readonly damage: { readonly amount: number; readonly damageType: DamageType };
};

/** The curses whose dice a lasting spell's fixed damage takes. */
export function laterFixedSpellDamageCurseRiders(
  state: BattleState,
  { sourceCombatantId, targetId }: LaterFixedSpellDamage,
): readonly SpellCurseDamageRider[] {
  return spellCurseDamageRiders(state, sourceCombatantId, targetId);
}

/** Why a fill doesn't match the curse dice a lasting spell's fixed damage takes. */
export function laterFixedSpellDamageIssue(
  state: BattleState,
  fixedDamage: LaterFixedSpellDamage,
  fill: BattleRolledDiceFill,
): string | null {
  return spellCurseDamageGroupsIssue(
    fill.value,
    laterFixedSpellDamageCurseRiders(state, fixedDamage),
  );
}

/**
 * What a lasting spell's fixed damage comes to on the creature after its save
 * and its defences: all the damage, and the spell's own part without the
 * curses'.
 */
export function laterFixedSpellDamageAmounts(input: {
  readonly state: BattleState;
  readonly target: BattleCreatureState;
  readonly fixedDamage: LaterFixedSpellDamage;
  readonly curseFill: BattleRolledDiceFill | null;
  readonly afterSave: (damage: number) => number;
}): { readonly total: number; readonly own: number } {
  const { state, target, fixedDamage, curseFill } = input;
  const own = addDamageAmountForType(
    new Map(),
    fixedDamage.damage.damageType,
    input.afterSave(fixedDamage.damage.amount),
  );
  const curseDamage =
    curseFill === null
      ? []
      : spellCurseDamageFromGroups(
          curseFill.value,
          laterFixedSpellDamageCurseRiders(state, fixedDamage),
        );
  return {
    total: damageAmountByTypeAfterTargetAdjustments(
      state,
      target,
      damageByTypeWithCurseDamage(state, own, curseDamage),
    ),
    own: damageAmountByTypeAfterTargetAdjustments(state, target, own),
  };
}

/** Why a later damage roll's fill doesn't match its hole. */
export function laterSpellDamageRollIssue(
  state: BattleState,
  damageRoll: LaterSpellDamageRoll,
  fill: BattleRolledDiceFill,
): string | null {
  const { ownRoll, curseGroups } = splitLaterSpellDamageRoll(damageRoll, fill);
  return (
    validateLaterSpellDamageRollFill(
      state,
      damageRoll.source,
      damageRoll.damage,
      ownRoll,
    ) ??
    spellCurseDamageGroupsIssue(
      curseGroups,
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
  const { ownRoll, curseGroups } = splitLaterSpellDamageRoll(damageRoll, fill);
  return {
    rolledDamage:
      rolledDiceTotal(ownRoll.value) +
      (damage.expr.flat ?? 0) +
      laterSpellDamageRollAbilityModifierAmount(
        state,
        source,
        damage.damageType,
        fill,
      ),
    curseDamage: spellCurseDamageFromGroups(
      curseGroups,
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
