// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
//
// A spell's own damage added to an attack's damage roll (a smite's, Divine
// Favor's, Hex's, Conjure Minor Elementals' extra damage) is a damage roll of
// that spell: "you can add your Charisma modifier to one damage roll of that
// spell" (SRD 5.2.1 classes.md: Elemental Affinity; Empowered Evocation for
// Intelligence) can go on it, once per casting (ASSUMPTIONS.md A95). The
// attack's damage roll hole offers each such roll group its casting's unused
// modifiers; two castings' rolls in one attack may each take one.
import { Index } from "@dnd/shared/types";
import { isReadonlyArrayNonEmpty } from "effect/Array";

import type {
  BattleRolledDiceFill,
  BattleState,
} from "../battle-state-execution.ts";
import {
  laterSpellDamageRollAbilityModifierAmount,
  laterSpellDamageRollAbilityModifierOptions,
  type LaterSpellDamageRollSource,
  stateWithLaterSpellDamageRollAbilityModifierUses,
} from "./spell-damage-roll-ability-modifier-uses.ts";
import {
  selectedSpellDamageRollAbilityModifierAdditions,
  spellDamageRollAbilityModifierUnsupportedIssue,
  type SpellDamageRollAbilityModifierAddition,
  type SpellDamageRollAbilityModifierOptions,
} from "./spell-damage-roll-ability-modifier.ts";
import type { AttackDamageComponent } from "./statblock-attacks.ts";

/**
 * Whether an attack's damage roll offers the modifiers, reading the casters'
 * features and their castings' uses in `state`. A damage roll owner that
 * doesn't rejects them: an attack on an object, which battle admits only
 * when no spell damage rider applies to it
 * (`ordinaryObjectAttackOptionIsSupported`), so its roll has no spell roll.
 */
export type AttackSpellDamageRollAbilityModifierOffer =
  | { readonly tag: "offered"; readonly state: BattleState }
  | { readonly tag: "unoffered" };

export const ATTACK_SPELL_DAMAGE_ROLL_ABILITY_MODIFIERS_UNOFFERED: AttackSpellDamageRollAbilityModifierOffer =
  { tag: "unoffered" };

/** One of the attack's roll groups that is a spell's own damage roll. */
type AttackSpellDamageRoll = {
  readonly groupIndex: Index;
  readonly source: LaterSpellDamageRollSource;
  readonly damageType: AttackDamageComponent["damageType"];
};

type AttackDamageRollModifiers = Pick<
  BattleRolledDiceFill,
  "spellDamageRollAbilityModifiers"
>;

function attackSpellDamageRolls(
  components: readonly AttackDamageComponent[],
): readonly AttackSpellDamageRoll[] {
  return components.flatMap((component, groupIndex) =>
    component.spellDamageRoll === undefined
      ? []
      : [
          {
            groupIndex: Index(groupIndex),
            source: component.spellDamageRoll,
            damageType: component.damageType,
          },
        ],
  );
}

/** The modifiers the fill adds to one spell roll, as that roll's own. */
function spellRollModifiers(
  fill: AttackDamageRollModifiers,
  roll: AttackSpellDamageRoll,
): AttackDamageRollModifiers {
  const modifiers = (fill.spellDamageRollAbilityModifiers ?? [])
    .filter((modifier) => modifier.groupIndex === roll.groupIndex)
    .map((modifier) => ({ ...modifier, groupIndex: Index(0) }));
  return isReadonlyArrayNonEmpty(modifiers)
    ? { spellDamageRollAbilityModifiers: modifiers }
    : {};
}

/** The attack's damage roll fill as one spell roll's own fill. */
function spellRollFill(
  fill: BattleRolledDiceFill,
  roll: AttackSpellDamageRoll,
): BattleRolledDiceFill {
  const { spellDamageRollAbilityModifiers: _modifiers, ...rolledDice } = fill;
  return { ...rolledDice, ...spellRollModifiers(fill, roll) };
}

/**
 * The modifiers the attack's damage roll offers: on each spell roll among its
 * groups, those its casting hasn't used yet.
 */
export function attackSpellDamageRollAbilityModifierOptions(
  offer: AttackSpellDamageRollAbilityModifierOffer,
  components: readonly AttackDamageComponent[],
): SpellDamageRollAbilityModifierOptions {
  if (offer.tag === "unoffered") return null;
  const { state } = offer;
  const options = attackSpellDamageRolls(components).flatMap((roll) =>
    (
      laterSpellDamageRollAbilityModifierOptions(
        state,
        roll.source,
        roll.damageType,
      ) ?? []
    ).map((option) => ({ ...option, groupIndex: roll.groupIndex })),
  );
  return isReadonlyArrayNonEmpty(options) ? options : null;
}

/**
 * Why the modifiers the attack's damage roll fill names don't match what the
 * roll offers: a modifier on a group that isn't a spell's roll, or one its
 * casting can't take. The rolls are checked in order with each one's uses
 * recorded, so one casting can't take a feature's modifier twice.
 */
export function attackSpellDamageRollAbilityModifiersIssue(
  offer: AttackSpellDamageRollAbilityModifierOffer,
  components: readonly AttackDamageComponent[],
  fill: BattleRolledDiceFill,
): string | null {
  if (offer.tag === "unoffered") {
    return spellDamageRollAbilityModifierUnsupportedIssue(fill);
  }
  const rolls = attackSpellDamageRolls(components);
  const unoffered = (fill.spellDamageRollAbilityModifiers ?? []).some(
    (modifier) =>
      !rolls.some((roll) => roll.groupIndex === modifier.groupIndex),
  );
  if (unoffered) {
    return "The attack's damage roll doesn't offer that spell damage roll ability modifier.";
  }
  let checked = offer.state;
  for (const roll of rolls) {
    const rollFill = spellRollFill(fill, roll);
    const additions = selectedSpellDamageRollAbilityModifierAdditions(
      laterSpellDamageRollAbilityModifierOptions(
        checked,
        roll.source,
        roll.damageType,
      ) ?? [],
      rollFill,
    );
    if (additions.tag === "invalid") return additions.message;
    checked = stateWithLaterSpellDamageRollAbilityModifierUses(
      checked,
      roll.source,
      rollFill,
    );
  }
  return null;
}

/**
 * The amounts the fill's modifiers add to the attack's spell rolls. Its
 * validation ({@link attackSpellDamageRollAbilityModifiersIssue}) checks them
 * against the offer; the amounts read each feature's modifier alone, so they
 * stay the same once the uses are recorded.
 */
export function attackSpellDamageRollAbilityModifierAdditions(
  state: BattleState,
  components: readonly AttackDamageComponent[],
  fill: AttackDamageRollModifiers,
): readonly SpellDamageRollAbilityModifierAddition[] {
  if (fill.spellDamageRollAbilityModifiers === undefined) return [];
  return attackSpellDamageRolls(components).map((roll) => ({
    groupIndex: roll.groupIndex,
    amount: laterSpellDamageRollAbilityModifierAmount(
      state,
      roll.source,
      roll.damageType,
      spellRollModifiers(fill, roll),
    ),
  }));
}

/** The state with the modifiers the attack's spell rolls took recorded. */
export function stateWithAttackSpellDamageRollAbilityModifierUses(
  state: BattleState,
  components: readonly AttackDamageComponent[],
  fill: BattleRolledDiceFill,
): BattleState {
  if (fill.spellDamageRollAbilityModifiers === undefined) return state;
  return attackSpellDamageRolls(components).reduce(
    (recorded, roll) =>
      stateWithLaterSpellDamageRollAbilityModifierUses(
        recorded,
        roll.source,
        spellRollFill(fill, roll),
      ),
    state,
  );
}
