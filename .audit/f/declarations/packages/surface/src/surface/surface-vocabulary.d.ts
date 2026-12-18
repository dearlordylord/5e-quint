import type { ReadonlyNonEmptyArray, SpellSchool } from "@dnd/shared/types";
export declare const SURFACE_WEAPON_FILTER_SOURCE_ITEM: "source_item";
export declare const SURFACE_WEAPON_FILTER_WEAPON_CATEGORY: "weapon_category";
export declare const SURFACE_WEAPON_FILTER_WEAPON_PROPERTY: "weapon_property";
export declare const SURFACE_WEAPON_FILTER_SPECIFIC_ITEM: "specific_item";
export declare const SURFACE_WEAPON_FILTER_CATEGORIES: readonly [
  "melee",
  "ranged",
];
export declare const SURFACE_WEAPON_PROPERTY_AMMUNITION: "ammunition";
export declare const SURFACE_WEAPON_PROPERTY_FINESSE: "finesse";
export declare const SURFACE_WEAPON_PROPERTY_HEAVY: "heavy";
export declare const SURFACE_WEAPON_PROPERTY_LIGHT: "light";
export declare const SURFACE_WEAPON_PROPERTY_LOADING: "loading";
export declare const SURFACE_WEAPON_PROPERTY_REACH: "reach";
export declare const SURFACE_WEAPON_PROPERTY_THROWN: "thrown";
export declare const SURFACE_WEAPON_PROPERTY_TWO_HANDED: "two_handed";
export declare const SURFACE_WEAPON_PROPERTY_VERSATILE: "versatile";
export declare const SURFACE_WEAPON_PROPERTIES: readonly [
  "ammunition",
  "finesse",
  "heavy",
  "light",
  "loading",
  "reach",
  "thrown",
  "two_handed",
  "versatile",
];
/** The attack is made, before its attack roll. */
export declare const SURFACE_ATTACK_MADE = "attack_made";
/** The attack hits. */
export declare const SURFACE_ATTACK_HIT = "attack_hit";
/** The attack roll scores a Critical Hit. */
export declare const SURFACE_CRITICAL_HIT = "critical_hit";
/** The attack roll misses. */
export declare const SURFACE_ATTACK_MISSED = "attack_missed";
/** The attack hits and deals damage. */
export declare const SURFACE_ATTACK_DAMAGE_DEALT = "attack_damage_dealt";
/** The target succeeds on its saving throw against a spell. */
export declare const SURFACE_SAVING_THROW_SUCCEEDED = "saving_throw_succeeded";
/**
 * The outcomes of a spell on one target that a feature's trigger can name: the
 * spell's attack roll misses, or the target succeeds on its saving throw.
 */
export declare const SURFACE_SPELL_OUTCOME_EVENTS: readonly [
  "attack_missed",
  "saving_throw_succeeded",
];
/**
 * What an attack made with no weapon is made with, as an attack outcome filter
 * names it: an Unarmed Strike, or the attack of a Beast form assumed with Wild
 * Shape. Neither has weapon facts.
 */
export declare const SURFACE_NON_WEAPON_ATTACK_SOURCES: readonly [
  "unarmed_strike",
  "wild_shape_form_attack",
];
/** What an attack is made with, as an attack outcome filter names it. */
export declare const SURFACE_ATTACK_SOURCES: readonly [
  "weapon",
  "unarmed_strike",
  "wild_shape_form_attack",
];
/** Whether an attack roll is a melee or a ranged attack roll. */
export declare const SURFACE_ATTACK_RANGES: readonly ["melee", "ranged"];
/** What an attack is made against. */
export declare const SURFACE_ATTACK_TARGET_KINDS: readonly [
  "creature",
  "object",
];
/** Whether the attack is made on the attacker's own turn. */
export declare const SURFACE_ATTACK_TURNS: readonly [
  "your_turn",
  "another_turn",
];
/**
 * Whether the attack is made with a weapon whose mastery property the attacker
 * can use.
 */
export declare const SURFACE_ATTACK_WEAPON_MASTERIES: readonly [
  "usable",
  "none",
];
/**
 * The act that granted an attack: the Attack action, the Light property's
 * extra attack, Martial Arts' Bonus Unarmed Strike, Flurry of Blows, an
 * Opportunity Attack, a readied attack, a spell, a Reaction attack against a
 * creature that damaged the attacker, another attack with the same weapon that
 * an earlier attack grants, or a companion's attack.
 */
export declare const SURFACE_ATTACK_GRANTS: readonly [
  "attack_action",
  "light_weapon_extra_attack",
  "martial_arts_bonus_unarmed_strike",
  "flurry_of_blows",
  "opportunity_attack",
  "readied_attack",
  "spell",
  "retaliation_attack",
  "additional_weapon_attack",
  "companion_attack",
];
export type SurfaceWeaponFilter<ItemReference> =
  | {
      readonly kind: typeof SURFACE_WEAPON_FILTER_SOURCE_ITEM;
    }
  | {
      readonly kind: typeof SURFACE_WEAPON_FILTER_WEAPON_CATEGORY;
      readonly category: (typeof SURFACE_WEAPON_FILTER_CATEGORIES)[number];
    }
  | {
      readonly kind: typeof SURFACE_WEAPON_FILTER_WEAPON_PROPERTY;
      readonly property: (typeof SURFACE_WEAPON_PROPERTIES)[number];
    }
  | {
      readonly kind: typeof SURFACE_WEAPON_FILTER_SPECIFIC_ITEM;
      readonly itemId: ItemReference;
    };
export declare const SURFACE_SPELL_LEVELS: readonly [
  0,
  1,
  2,
  3,
  4,
  5,
  6,
  7,
  8,
  9,
];
export type SurfaceSpellLevel = (typeof SURFACE_SPELL_LEVELS)[number];
export type SurfaceSpellSchool = SpellSchool;
export declare const SURFACE_REACTION_SPELL_COMPONENTS: readonly [
  "V",
  "S",
  "M",
];
export declare const SURFACE_REACTION_SPELL_SAVE_OUTCOMES: readonly [
  "success",
  "failure",
];
export declare const SURFACE_REACTION_TRIGGER_HIT_BY_ATTACK_ROLL: "hit_by_attack_roll";
export declare const SURFACE_REACTION_TRIGGER_TAKES_DAMAGE_FROM_CREATURE: "takes_damage_from_creature";
export declare const SURFACE_REACTION_TRIGGER_SELF_OR_VISIBLE_CREATURE_FALLS: "self_or_visible_creature_falls";
export declare const SURFACE_REACTION_TRIGGER_TARGETED_BY_NAMED_SPELL: "targeted_by_named_spell";
export declare const SURFACE_REACTION_TRIGGER_CREATURE_CASTS_SPELL: "creature_casts_spell";
export declare const SURFACE_REACTION_TRIGGER_SPELL_SAVE_OUTCOME: "spell_save_outcome";
export declare const SURFACE_REACTION_TRIGGER_ANY_OF: "any_of";
export declare const SURFACE_REACTION_FALL_RANGE_FEET: 60;
export declare const SURFACE_REACTION_TRIGGER_KINDS: readonly [
  "hit_by_attack_roll",
  "takes_damage_from_creature",
  "self_or_visible_creature_falls",
  "targeted_by_named_spell",
  "creature_casts_spell",
  "spell_save_outcome",
  "any_of",
];
export type SurfaceReactionTriggerKind =
  (typeof SURFACE_REACTION_TRIGGER_KINDS)[number];
export type SurfaceReactionTriggerMember<Reference, RangeFeet = number> =
  | {
      readonly kind: typeof SURFACE_REACTION_TRIGGER_HIT_BY_ATTACK_ROLL;
      readonly weaponFilter?: SurfaceWeaponFilter<Reference>;
    }
  | {
      readonly kind: typeof SURFACE_REACTION_TRIGGER_TAKES_DAMAGE_FROM_CREATURE;
      readonly requiresVisibleCreature?: true;
      readonly rangeFeet?: RangeFeet;
    }
  | {
      readonly kind: typeof SURFACE_REACTION_TRIGGER_SELF_OR_VISIBLE_CREATURE_FALLS;
      readonly rangeFeet: typeof SURFACE_REACTION_FALL_RANGE_FEET;
    }
  | {
      readonly kind: typeof SURFACE_REACTION_TRIGGER_TARGETED_BY_NAMED_SPELL;
      readonly spellId: Reference;
    }
  | {
      readonly kind: typeof SURFACE_REACTION_TRIGGER_CREATURE_CASTS_SPELL;
      readonly components: ReadonlyNonEmptyArray<
        (typeof SURFACE_REACTION_SPELL_COMPONENTS)[number]
      >;
      readonly spellLevelAtMost?: SurfaceSpellLevel;
      readonly requiresVisibleCaster?: true;
    }
  | {
      readonly kind: typeof SURFACE_REACTION_TRIGGER_SPELL_SAVE_OUTCOME;
      readonly outcome: (typeof SURFACE_REACTION_SPELL_SAVE_OUTCOMES)[number];
      readonly spellLevelAtMost?: SurfaceSpellLevel;
      readonly spellSchool?: SurfaceSpellSchool;
      readonly spellTargetsOnlySelf?: true;
      readonly spellHasNoAreaOfEffect?: true;
    };
export type SurfaceReactionTrigger<Reference, RangeFeet = number> =
  | SurfaceReactionTriggerMember<Reference, RangeFeet>
  | {
      readonly kind: typeof SURFACE_REACTION_TRIGGER_ANY_OF;
      readonly triggers: ReadonlyNonEmptyArray<
        SurfaceReactionTrigger<Reference, RangeFeet>
      >;
    };
