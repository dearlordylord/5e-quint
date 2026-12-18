export declare const TRANSMUTED_METAMAGIC_EFFECT_KIND =
  "damage_type_substitution";
export declare const TRANSMUTED_SPELL_DAMAGE_TYPES: readonly [
  "acid",
  "cold",
  "fire",
  "lightning",
  "poison",
  "thunder",
];
export type TransmutedSpellDamageType =
  (typeof TRANSMUTED_SPELL_DAMAGE_TYPES)[number];
