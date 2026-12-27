// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.owned-consumable-effects
//
// A character's attacks are worked out from its ability scores when the battle
// begins. This module works them out again from the scores in effect now: a
// Wild Shape form's, or a Strength that a Potion of Giant Strength raises.
import { abilityModifier } from "@dnd/shared-algebras/armor-class-algebra";
import {
  attackBonus,
  type AbilityModifier,
  type AttackBonus,
} from "@dnd/shared/types";
import type {
  BoundCharacterUnarmedStrikeActionOption,
  BoundCharacterWeaponAttackActionOption,
  CharacterWeaponAttackAbilityChoice,
  UnarmedStrikeDamageProfile,
} from "../battle-action-options.ts";
import type { CharacterBattleCreatureState } from "../battle-state-execution.ts";
import { mapReadonlyNonEmptyArray } from "../readonly-non-empty-array.ts";
import { creatureHasAbilityScoreFloor } from "./active-ability-score-floor.ts";
import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import { combatantD20AbilityModifier } from "./druid-wild-shape.ts";

type MartialArtsDie = Pick<
  Extract<
    UnarmedStrikeDamageProfile,
    { readonly kind: "mechanicalReplacement" }
  >,
  "dice" | "dieSize"
>;

/** The attack with the ability modifiers its attacker has now. */
export function weaponAttackWithAbilityScoresInEffect(
  state: CombatantConditionsBattle,
  actor: CharacterBattleCreatureState,
  attack: BoundCharacterWeaponAttackActionOption,
): BoundCharacterWeaponAttackActionOption {
  const modifier = abilityModifierInEffect(state, actor, attack.ability);
  return {
    ...attack,
    abilityModifier: modifier,
    ...(attack.attackBonus === undefined
      ? {}
      : {
          attackBonus: attackBonusWithModifier(
            attack.attackBonus,
            attack.abilityModifier,
            modifier,
          ),
        }),
    ...(attack.damageAbilityModifier === undefined
      ? {}
      : { damageAbilityModifier: modifier }),
    ...(attack.alternateAbilityChoices === undefined
      ? {}
      : {
          alternateAbilityChoices: mapReadonlyNonEmptyArray(
            attack.alternateAbilityChoices,
            (choice) => abilityChoiceInEffect(state, actor, choice),
          ),
        }),
  };
}

function abilityChoiceInEffect(
  state: CombatantConditionsBattle,
  actor: CharacterBattleCreatureState,
  choice: CharacterWeaponAttackAbilityChoice,
): CharacterWeaponAttackAbilityChoice {
  const modifier = abilityModifierInEffect(state, actor, choice.ability);
  return {
    ...choice,
    abilityModifier: modifier,
    attackBonus: attackBonusWithModifier(
      choice.attackBonus,
      choice.abilityModifier,
      modifier,
    ),
    damageAbilityModifier: modifier,
  };
}

/**
 * The attack while an effect may raise its attacker's Strength. An attack that
 * was worked out with Dexterity, because that was better, can then use
 * Strength too where its weapon allows that.
 */
export function weaponAttackWithRaisedStrength(
  state: CombatantConditionsBattle,
  actor: CharacterBattleCreatureState,
  attack: BoundCharacterWeaponAttackActionOption,
): BoundCharacterWeaponAttackActionOption {
  if (!creatureHasAbilityScoreFloor(actor, "str")) return attack;
  const current = weaponAttackWithAbilityScoresInEffect(state, actor, attack);
  const strength = abilityModifierInEffect(state, actor, "str");
  const choices = current.alternateAbilityChoices ?? [];
  if (
    !weaponCanUseStrength(current) ||
    [current, ...choices].some(({ ability }) => ability === "str") ||
    strength < current.abilityModifier
  )
    return current;
  return {
    ...current,
    alternateAbilityChoices: [
      {
        ability: "str",
        abilityModifier: strength,
        attackBonus: attackBonusWithModifier(
          current.attackBonus ?? attackBonus(Number(current.abilityModifier)),
          current.abilityModifier,
          strength,
        ),
        damageAbilityModifier: strength,
      },
      ...choices,
    ],
  };
}

/**
 * A Monk weapon's attack in a Wild Shape form (ASSUMPTIONS.md A198). Like the
 * Monk's strike it uses the better of the form's Strength and Dexterity,
 * whichever of the two the character's own scores and gear gave it.
 */
export function monkWeaponAttackOfForm(
  state: CombatantConditionsBattle,
  actor: CharacterBattleCreatureState,
  attack: BoundCharacterWeaponAttackActionOption,
): BoundCharacterWeaponAttackActionOption {
  const inForm = weaponAttackWithAbilityScoresInEffect(state, actor, attack);
  const { ability, modifier } = betterOfStrengthAndDexterity(state, actor);
  return modifier > inForm.abilityModifier
    ? weaponAttackWithAbilityScoresInEffect(state, actor, {
        ...attack,
        ability,
      })
    : inForm;
}

/** Dexterity where it is higher, and Strength on a tie. */
function betterOfStrengthAndDexterity(
  state: CombatantConditionsBattle,
  actor: CharacterBattleCreatureState,
): { readonly ability: "str" | "dex"; readonly modifier: AbilityModifier } {
  const strength = abilityModifierInEffect(state, actor, "str");
  const dexterity = abilityModifierInEffect(state, actor, "dex");
  return dexterity > strength
    ? { ability: "dex", modifier: dexterity }
    : { ability: "str", modifier: strength };
}

/**
 * The character's Unarmed Strike while an effect may raise its Strength. A
 * Monk's strike uses Dexterity until Strength is the better one.
 */
export function unarmedStrikeWithRaisedStrength(
  state: CombatantConditionsBattle,
  actor: CharacterBattleCreatureState,
): BoundCharacterUnarmedStrikeActionOption {
  const { unarmedStrike } = actor.origin;
  if (!creatureHasAbilityScoreFloor(actor, "str")) return unarmedStrike;
  const strength = abilityModifierInEffect(state, actor, "str");
  return strength <= unarmedStrike.attackAbilityModifier
    ? unarmedStrike
    : {
        ...unarmedStrike,
        attackAbility: "str",
        attackAbilityModifier: strength,
        attackBonus: attackBonusWithModifier(
          unarmedStrike.attackBonus,
          unarmedStrike.attackAbilityModifier,
          strength,
        ),
        damageAbilityModifier: strength,
      };
}

/**
 * A Monk's Unarmed Strike in a Wild Shape form (ASSUMPTIONS.md A198). The form
 * replaces Strength and Dexterity, and its Proficiency Bonus is the one its own
 * attacks use. With the Martial Arts die the strike uses the better of the two
 * scores (classes.md:5143). Without it, because of what the form wears or
 * wields, it is an ordinary Unarmed Strike. The damage type stays.
 */
export function unarmedStrikeOfForm(
  state: CombatantConditionsBattle,
  actor: CharacterBattleCreatureState,
  strike: BoundCharacterUnarmedStrikeActionOption,
  {
    proficiencyBonus,
    martialArtsDie,
  }: {
    readonly proficiencyBonus: number;
    readonly martialArtsDie: MartialArtsDie | undefined;
  },
): BoundCharacterUnarmedStrikeActionOption {
  // A spell's natural weapons attack with the spellcasting ability, which the
  // form doesn't replace.
  if (strike.attackAbility === "spellcasting") return strike;
  const { ability, modifier } =
    martialArtsDie === undefined
      ? {
          ability: "str" as const,
          modifier: abilityModifierInEffect(state, actor, "str"),
        }
      : betterOfStrengthAndDexterity(state, actor);
  return {
    ...strike,
    effect: {
      kind: "damage",
      damage: unarmedStrikeDamageWithDie(strike.effect.damage, martialArtsDie),
    },
    attackAbility: ability,
    attackAbilityModifier: modifier,
    attackBonus: attackBonus(Number(modifier) + proficiencyBonus),
    damageAbilityModifier: modifier,
  };
}

/**
 * The strike's damage with the Martial Arts die, or the ordinary 1 without it.
 * The character's strike was worked out from its gear when the battle began,
 * and the form may have merged that gear or may wield another weapon.
 */
function unarmedStrikeDamageWithDie(
  damage: UnarmedStrikeDamageProfile,
  martialArtsDie: MartialArtsDie | undefined,
): UnarmedStrikeDamageProfile {
  if (martialArtsDie === undefined) {
    return {
      kind: "base",
      damageType: damage.damageType === "force" ? "force" : "bludgeoning",
      flat: 1,
    };
  }
  return damage.kind === "base"
    ? {
        kind: "mechanicalReplacement",
        dice: martialArtsDie.dice,
        dieSize: martialArtsDie.dieSize,
        damageType: damage.damageType,
      }
    : damage;
}

// SRD 5.2.1 playing-the-game.md, "Attack Roll Abilities": Strength for a "Melee
// attack with a weapon"; equipment.md, "Finesse": "use your choice of your Strength or
// Dexterity modifier".
function weaponCanUseStrength({
  weapon,
}: BoundCharacterWeaponAttackActionOption): boolean {
  return (
    weapon.usage === "melee" ||
    weapon.properties.some(({ kind }) => kind === "finesse")
  );
}

function abilityModifierInEffect(
  state: CombatantConditionsBattle,
  actor: CharacterBattleCreatureState,
  ability: CharacterWeaponAttackAbilityChoice["ability"],
): AbilityModifier {
  return abilityModifier(combatantD20AbilityModifier(state, actor, ability));
}

function attackBonusWithModifier(
  bonus: AttackBonus,
  ownModifier: AbilityModifier,
  modifier: AbilityModifier,
): AttackBonus {
  return attackBonus(Number(bonus) - Number(ownModifier) + Number(modifier));
}
