import { Schema } from "effect";
import * as AST from "effect/SchemaAST";
import {
  AmmunitionKindSchema,
  type UnitId as UnitIdType,
} from "@dnd/shared/game-facts";
import { type SurfaceWeaponFilter } from "./surface-vocabulary.ts";
export declare const SURFACE_SCHEMA_ROLE_ANNOTATION: "dnd.surface.schema-role";
export declare const SURFACE_IDENTITY_KINDS: readonly [
  "catalog-reference",
  "displayName",
  "id",
  "label",
  "name",
  "reference",
];
export declare const SURFACE_PROTOCOL_KINDS: readonly [
  "choiceKey",
  "holeId",
  "itemChargeActivationId",
  "itemChargePoolId",
  "limitGroup",
  "optionId",
];
export declare const SURFACE_PROSE_EVIDENCE_POLICIES: readonly [
  "exact",
  "summary",
];
export declare const SURFACE_PROJECTION_KINDS: readonly [
  "derived-label",
  "derived-reference",
];
export declare const SURFACE_UNIT_REFERENCE_RELATIONS: readonly [
  "excluded-armor-reference",
  "item-reference",
  "mastery-reference",
  "spell-reference",
  "subclass-choice",
  "unit-reference",
  "spell-list",
  "weapon-reference",
];
export declare const SURFACE_UNIT_DEPENDENCY_RELATIONS: readonly [
  "item-reference",
  "linked-spell-reference",
  "origin-feat-reference",
  "resource-link",
  "spell-reference",
  "unit-reference",
];
export declare const SURFACE_STAT_BLOCK_REFERENCE_RELATIONS: readonly [
  "recommended-stat-block-reference",
];
export declare const SURFACE_STAT_BLOCK_DEPENDENCY_RELATIONS: readonly [
  "monster-reference",
  "stat-block-reference",
];
/**
 * A generic relation is not enough to determine the owning mechanics branch.
 * These source roles are attached at the schema field that establishes the
 * relation, then carried by the authored-link collector.
 */
export declare const SURFACE_LINK_SOURCE_ROLES: readonly [
  "generic",
  "class-feature-grant",
  "class-subclass-choice",
];
export type SurfaceUnitReferenceRelation =
  (typeof SURFACE_UNIT_REFERENCE_RELATIONS)[number];
export type SurfaceUnitDependencyRelation =
  (typeof SURFACE_UNIT_DEPENDENCY_RELATIONS)[number];
export type SurfaceStatBlockReferenceRelation =
  (typeof SURFACE_STAT_BLOCK_REFERENCE_RELATIONS)[number];
export type SurfaceStatBlockDependencyRelation =
  (typeof SURFACE_STAT_BLOCK_DEPENDENCY_RELATIONS)[number];
export type SurfaceIdentityKind = (typeof SURFACE_IDENTITY_KINDS)[number];
export type SurfaceProtocolKind = (typeof SURFACE_PROTOCOL_KINDS)[number];
export type SurfaceProseEvidencePolicy =
  (typeof SURFACE_PROSE_EVIDENCE_POLICIES)[number];
export type SurfaceProjectionKind = (typeof SURFACE_PROJECTION_KINDS)[number];
export type SurfaceLinkSourceRole = (typeof SURFACE_LINK_SOURCE_ROLES)[number];
export type SurfaceSpecializedLinkSourceRole = Exclude<
  SurfaceLinkSourceRole,
  "generic"
>;
export type SurfaceSchemaFieldRole =
  | {
      readonly category: "identity";
      readonly kind: SurfaceIdentityKind;
    }
  | {
      readonly category: "prose";
      readonly evidence: SurfaceProseEvidencePolicy;
    }
  | {
      readonly category: "protocol";
      readonly kind: SurfaceProtocolKind;
    }
  | {
      readonly category: "vocabulary";
      readonly kind: "literal";
    }
  | {
      readonly category: "provenance";
    }
  | {
      readonly category: "reference";
      readonly relation: SurfaceUnitReferenceRelation;
      readonly targetKind: "unit";
      /** Absence is the single spelling of the generic source role. */
      readonly sourceRole?: SurfaceSpecializedLinkSourceRole;
    }
  | {
      readonly category: "reference";
      readonly relation: SurfaceStatBlockReferenceRelation;
      readonly targetKind: "statBlock";
    }
  | {
      readonly category: "dependency";
      readonly relation: SurfaceUnitDependencyRelation;
      readonly targetKind: "unit";
      /** Absence is the single spelling of the generic source role. */
      readonly sourceRole?: SurfaceSpecializedLinkSourceRole;
    }
  | {
      readonly category: "dependency";
      readonly relation: SurfaceStatBlockDependencyRelation;
      readonly targetKind: "statBlock";
    }
  | {
      readonly category: "projection";
      readonly kind: SurfaceProjectionKind;
    };
export type SurfaceLinkSchemaRole = Extract<
  SurfaceSchemaFieldRole,
  {
    readonly category: "reference" | "dependency";
  }
>;
export type SurfaceLinkSourceRoleFor<Role extends SurfaceLinkSchemaRole> =
  Role extends {
    readonly targetKind: "unit";
  }
    ? SurfaceLinkSourceRole
    : "generic";
export declare function surfaceLinkSourceRole<
  Role extends SurfaceLinkSchemaRole,
>(role: Role): SurfaceLinkSourceRoleFor<Role>;
export declare function isSurfaceSchemaRole(
  value: unknown,
): value is SurfaceSchemaFieldRole;
export declare function surfaceSchemaRolesEqual(
  left: unknown,
  right: unknown,
): boolean;
export declare function readSurfaceSchemaRole(
  ast: AST.AST,
): SurfaceSchemaFieldRole | undefined;
export declare function surfaceSchemaRole<A extends string, I, RD, RE>(
  schema: Schema.Codec<A, I, RD, RE>,
  role: SurfaceSchemaFieldRole,
): Schema.Codec<A, I, RD, RE>;
export { STANDARD_ACTION_KINDS } from "@dnd/shared/game-facts";
export declare const RollKindSchema: Schema.Literals<
  readonly [
    "attack_roll",
    "spell_attack_roll",
    "saving_throw",
    "ability_check",
    "initiative",
    "death_saving_throw",
  ]
>;
export declare const WeaponPropertySchema: Schema.Literals<
  readonly [
    "ammunition",
    "finesse",
    "heavy",
    "light",
    "loading",
    "reach",
    "thrown",
    "two_handed",
    "versatile",
  ]
>;
export declare const WeaponFilterSchema: Schema.Codec<
  SurfaceWeaponFilter<UnitIdType>,
  SurfaceWeaponFilter<string>,
  never,
  never
>;
export declare const MagicalitySchema: Schema.Literals<
  readonly ["magical", "nonmagical"]
>;
export declare const ResistanceSourceFilterSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"attack">;
  readonly weaponFilter: Schema.optionalKey<
    Schema.Codec<
      SurfaceWeaponFilter<string & import("effect/Brand").Brand<"UnitId">>,
      SurfaceWeaponFilter<string>,
      never,
      never
    >
  >;
  readonly magicality: Schema.optionalKey<
    Schema.Literals<readonly ["magical", "nonmagical"]>
  >;
}>;
export declare const SavingThrowSourceFilterSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"spell_or_other_magical_effect">;
}>;
export declare const AbilitySchema: Schema.Literals<
  readonly ["str", "dex", "con", "int", "wis", "cha"]
>;
export declare const DamageTypeSchema: Schema.Literals<
  readonly [
    "bludgeoning",
    "piercing",
    "slashing",
    "acid",
    "cold",
    "fire",
    "force",
    "lightning",
    "necrotic",
    "poison",
    "psychic",
    "radiant",
    "thunder",
  ]
>;
export declare const AttackKindSchema: Schema.Literals<
  readonly ["ranged_spell_attack", "melee_spell_attack"]
>;
export declare const ExileDestinationSchema: Schema.Literals<
  readonly [
    "demiplane",
    "astral_plane",
    "ethereal_plane",
    "plane_of_origin",
    "different_plane",
  ]
>;
export declare const ContainerStorageProfileSchema: Schema.Struct<{
  readonly maxWeightPounds: Schema.Finite;
  readonly maxVolumeCubicFeet: Schema.Finite;
  readonly weightOverridePounds: Schema.optionalKey<Schema.Finite>;
  readonly airSupply: Schema.optionalKey<
    Schema.Struct<{
      readonly sharedMinutes: Schema.Finite;
    }>
  >;
  readonly extradimensional: Schema.optionalKey<Schema.Literal<true>>;
}>;
export { StandardActionKindSchema } from "@dnd/shared/game-facts";
export declare const AlternateActionCostSchema: Schema.Struct<{
  readonly from: Schema.Struct<{
    readonly kind: Schema.Literal<"standard_action">;
    readonly actions: Schema.NonEmptyArray<
      Schema.Literals<
        readonly [
          "attack",
          "dash",
          "disengage",
          "dodge",
          "help",
          "hide",
          "influence",
          "magic",
          "ready",
          "search",
          "study",
          "utilize",
        ]
      >
    >;
  }>;
  readonly to: Schema.Struct<{
    readonly kind: Schema.Literal<"bonus_action">;
  }>;
}>;
export declare const CLASS_NAMES: readonly [
  "barbarian",
  "bard",
  "cleric",
  "druid",
  "fighter",
  "monk",
  "paladin",
  "ranger",
  "rogue",
  "sorcerer",
  "warlock",
  "wizard",
];
export declare const LIST_PREPARED_SPELLCASTING_CLASS_NAMES: readonly [
  "bard",
  "cleric",
  "druid",
  "paladin",
  "ranger",
  "sorcerer",
];
export declare const PACT_MAGIC_CLASS_NAMES: readonly ["warlock"];
export declare const CLASS_SPELLCASTING_CLASS_NAMES: readonly [
  "bard",
  "cleric",
  "druid",
  "paladin",
  "ranger",
  "sorcerer",
  "warlock",
  "wizard",
];
export declare const NON_SPELLCASTING_CLASS_NAMES: readonly [
  "barbarian",
  "fighter",
  "monk",
  "rogue",
];
export declare const NON_FIGHTER_NON_WIZARD_CLASS_NAMES: readonly [
  "barbarian",
  ...(
    | "barbarian"
    | "bard"
    | "cleric"
    | "druid"
    | "monk"
    | "paladin"
    | "ranger"
    | "rogue"
    | "sorcerer"
    | "warlock"
  )[],
];
export declare const NON_WIZARD_CLASS_NAMES: readonly [
  "barbarian",
  ...(
    | "barbarian"
    | "bard"
    | "cleric"
    | "druid"
    | "fighter"
    | "monk"
    | "paladin"
    | "ranger"
    | "rogue"
    | "sorcerer"
    | "warlock"
  )[],
];
export declare const ClassNameSchema: Schema.Literals<
  readonly [
    "barbarian",
    "bard",
    "cleric",
    "druid",
    "fighter",
    "monk",
    "paladin",
    "ranger",
    "rogue",
    "sorcerer",
    "warlock",
    "wizard",
  ]
>;
export declare const ClassRecordKindSchema: Schema.Literal<"class">;
export declare const SubclassRecordKindSchema: Schema.Literal<"subclass">;
export declare const BackgroundRecordKindSchema: Schema.Literal<"background">;
export declare const SpeciesRecordKindSchema: Schema.Literal<"species">;
export declare const RestKindSchema: Schema.Literals<
  readonly ["short", "long"]
>;
/**
 * When a feature fires as its owner finishes a rest: the rest that fires it.
 * Tireless names a Short Rest ("Whenever you finish a Short Rest"), Resourceful
 * a Long Rest ("whenever you finish a Long Rest").
 */
export declare const RestFinishedTriggerSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"finish_rest">;
  readonly rest: Schema.Literals<readonly ["short", "long"]>;
}>;
export declare const FeatCategorySchema: Schema.Literals<
  readonly ["general", "fighting_style", "epic_boon", "origin"]
>;
export declare const MagicItemRaritySchema: Schema.Literals<
  readonly ["common", "uncommon", "rare", "very_rare", "legendary", "artifact"]
>;
export declare const LevelAxisSchema: Schema.Literals<
  readonly ["proficiency_bonus", "character", "class", "slot", "subclass"]
>;
export declare const DiceDeltaSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"fixed_number">;
      readonly amount: Schema.Finite;
      readonly sign: Schema.Literals<readonly ["+", "-"]>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"fixed_dice">;
      readonly dice: Schema.Finite;
      readonly dieSize: Schema.Finite;
      readonly sign: Schema.Literals<readonly ["+", "-"]>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"proficiency_bonus">;
      readonly sign: Schema.Literals<readonly ["+", "-"]>;
      readonly scale: Schema.optionalKey<Schema.Literal<"half">>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"ability_modifier">;
      readonly ability: Schema.Literals<
        readonly ["str", "dex", "con", "int", "wis", "cha"]
      >;
      readonly sign: Schema.Literals<readonly ["+", "-"]>;
      readonly minimum: Schema.optionalKey<Schema.Finite>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"threshold_tiers">;
      readonly axis: Schema.Literals<
        readonly ["proficiency_bonus", "character", "class", "slot", "subclass"]
      >;
      readonly base: Schema.Finite;
      readonly tiers: Schema.NonEmptyArray<
        Schema.Struct<{
          readonly atLevel: Schema.Finite;
          readonly value: Schema.Finite;
        }>
      >;
      readonly sign: Schema.Literals<readonly ["+", "-"]>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"magic_item_rarity_bonus">;
      readonly sign: Schema.Literals<readonly ["+", "-"]>;
      readonly byRarity: Schema.Struct<{
        readonly common: Schema.Finite;
        readonly uncommon: Schema.Finite;
        readonly rare: Schema.Finite;
        readonly very_rare: Schema.Finite;
        readonly legendary: Schema.Finite;
        readonly artifact: Schema.Finite;
      }>;
    }>,
  ]
>;
export declare const DurationUpcastTierSchema: Schema.Struct<{
  readonly atSlot: Schema.brand<Schema.Number, "SpellSlotLevel">;
  readonly amount: Schema.Number;
}>;
export declare const ReadonlyNonEmptyArrayDurationUpcastTierSchema: Schema.NonEmptyArray<
  Schema.Struct<{
    readonly atSlot: Schema.brand<Schema.Number, "SpellSlotLevel">;
    readonly amount: Schema.Number;
  }>
>;
export declare const TimeSpanDurationValueSchema: Schema.Struct<{
  readonly unit: Schema.Literals<readonly ["round", "minute", "hour", "day"]>;
  readonly amount: Schema.Number;
  readonly upcastTiers: Schema.optionalKey<
    Schema.NonEmptyArray<
      Schema.Struct<{
        readonly atSlot: Schema.brand<Schema.Number, "SpellSlotLevel">;
        readonly amount: Schema.Number;
      }>
    >
  >;
}>;
export declare const HalfClassLevelRoundedDownHoursDurationValueSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"half_class_level_rounded_down_hours">;
}>;
export declare const DurationValueSchema: Schema.Struct<{
  readonly unit: Schema.Literals<readonly ["round", "minute", "hour", "day"]>;
  readonly amount: Schema.Number;
  readonly upcastTiers: Schema.optionalKey<
    Schema.NonEmptyArray<
      Schema.Struct<{
        readonly atSlot: Schema.brand<Schema.Number, "SpellSlotLevel">;
        readonly amount: Schema.Number;
      }>
    >
  >;
}>;
export declare const SkillSchema: Schema.Literals<
  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
    import("@dnd/shared/game-facts").SurfaceSkill
  >
>;
export declare const ReadonlyNonEmptyArraySkillSchema: Schema.NonEmptyArray<
  Schema.Literals<
    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
      import("@dnd/shared/game-facts").SurfaceSkill
    >
  >
>;
export declare const SkillFilterSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"fixed">;
      readonly skills: Schema.NonEmptyArray<
        Schema.Literals<
          import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
            import("@dnd/shared/game-facts").SurfaceSkill
          >
        >
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"choice">;
      readonly options: Schema.NonEmptyArray<
        Schema.Literals<
          import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
            import("@dnd/shared/game-facts").SurfaceSkill
          >
        >
      >;
    }>,
  ]
>;
export declare const WEAPON_PROFICIENCY_CATEGORIES: readonly [
  "simple",
  "martial",
];
export declare const WeaponProficiencyCategorySchema: Schema.Literals<
  readonly ["simple", "martial"]
>;
export declare const TOOL_PROFICIENCY_CATEGORIES: readonly [
  "artisan_tool",
  "gaming_set",
  "musical_instrument",
];
export declare const ToolProficiencyCategorySchema: Schema.Literals<
  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
>;
export declare const ARMOR_TRAINING_CATEGORIES: readonly [
  "light",
  "medium",
  "heavy",
  "shield",
];
export declare const ArmorTrainingCategorySchema: Schema.Literals<
  readonly ["light", "medium", "heavy", "shield"]
>;
export declare const ArmorCategorySchema: Schema.Literals<
  readonly ["light", "medium", "heavy"]
>;
export declare const LightArmorAcFormulaSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"light_dex">;
  readonly base: Schema.Finite;
}>;
export declare const MediumArmorAcFormulaSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"medium_dex_max_2">;
  readonly base: Schema.Finite;
}>;
export declare const HeavyArmorAcFormulaSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"heavy_fixed">;
  readonly ac: Schema.Finite;
}>;
export declare const ArmorAcFormulaSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"light_dex">;
      readonly base: Schema.Finite;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"medium_dex_max_2">;
      readonly base: Schema.Finite;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"heavy_fixed">;
      readonly ac: Schema.Finite;
    }>,
  ]
>;
export declare const WeaponCategorySchema: Schema.Literals<
  readonly ["simple", "martial"]
>;
export declare const WeaponProficiencySchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"weapon_category">;
      readonly category: Schema.Literals<readonly ["simple", "martial"]>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"weapon_category_with_properties">;
      readonly category: Schema.Literals<readonly ["simple", "martial"]>;
      readonly anyOfProperties: Schema.NonEmptyArray<
        Schema.Literals<
          readonly [
            "ammunition",
            "finesse",
            "heavy",
            "light",
            "loading",
            "reach",
            "thrown",
            "two_handed",
            "versatile",
          ]
        >
      >;
    }>,
  ]
>;
export declare const WeaponUsageSchema: Schema.Literals<
  readonly ["melee", "ranged"]
>;
export declare const DiceWeaponDamageSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"dice">;
  readonly dice: Schema.Finite;
  readonly dieSize: Schema.Finite;
  readonly damageType: Schema.Literals<
    readonly [
      "bludgeoning",
      "piercing",
      "slashing",
      "acid",
      "cold",
      "fire",
      "force",
      "lightning",
      "necrotic",
      "poison",
      "psychic",
      "radiant",
      "thunder",
    ]
  >;
}>;
export declare const WeaponDamageSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"dice">;
      readonly dice: Schema.Finite;
      readonly dieSize: Schema.Finite;
      readonly damageType: Schema.Literals<
        readonly [
          "bludgeoning",
          "piercing",
          "slashing",
          "acid",
          "cold",
          "fire",
          "force",
          "lightning",
          "necrotic",
          "poison",
          "psychic",
          "radiant",
          "thunder",
        ]
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"flat">;
      readonly amount: Schema.Finite;
      readonly damageType: Schema.Literals<
        readonly [
          "bludgeoning",
          "piercing",
          "slashing",
          "acid",
          "cold",
          "fire",
          "force",
          "lightning",
          "necrotic",
          "poison",
          "psychic",
          "radiant",
          "thunder",
        ]
      >;
    }>,
  ]
>;
export declare const WeaponRangeSchema: Schema.Struct<{
  readonly normal: Schema.Finite;
  readonly long: Schema.Finite;
}>;
export { AmmunitionKindSchema };
export declare const VersatileWeaponPropertyDetailSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"versatile">;
  readonly damage: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"dice">;
        readonly dice: Schema.Finite;
        readonly dieSize: Schema.Finite;
        readonly damageType: Schema.Literals<
          readonly [
            "bludgeoning",
            "piercing",
            "slashing",
            "acid",
            "cold",
            "fire",
            "force",
            "lightning",
            "necrotic",
            "poison",
            "psychic",
            "radiant",
            "thunder",
          ]
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"flat">;
        readonly amount: Schema.Finite;
        readonly damageType: Schema.Literals<
          readonly [
            "bludgeoning",
            "piercing",
            "slashing",
            "acid",
            "cold",
            "fire",
            "force",
            "lightning",
            "necrotic",
            "poison",
            "psychic",
            "radiant",
            "thunder",
          ]
        >;
      }>,
    ]
  >;
}>;
export declare const WeaponPropertyDetailSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"ammunition">;
      readonly range: Schema.Struct<{
        readonly normal: Schema.Finite;
        readonly long: Schema.Finite;
      }>;
      readonly ammunition: Schema.Literals<
        readonly ["arrow", "bolt", "bullet", "needle", "sling_bullet"]
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"finesse">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"heavy">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"light">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"loading">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"reach">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"thrown">;
      readonly range: Schema.Struct<{
        readonly normal: Schema.Finite;
        readonly long: Schema.Finite;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"two_handed">;
      readonly unless: Schema.optionalKey<Schema.Literal<"mounted">>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"versatile">;
      readonly damage: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"dice">;
            readonly dice: Schema.Finite;
            readonly dieSize: Schema.Finite;
            readonly damageType: Schema.Literals<
              readonly [
                "bludgeoning",
                "piercing",
                "slashing",
                "acid",
                "cold",
                "fire",
                "force",
                "lightning",
                "necrotic",
                "poison",
                "psychic",
                "radiant",
                "thunder",
              ]
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"flat">;
            readonly amount: Schema.Finite;
            readonly damageType: Schema.Literals<
              readonly [
                "bludgeoning",
                "piercing",
                "slashing",
                "acid",
                "cold",
                "fire",
                "force",
                "lightning",
                "necrotic",
                "poison",
                "psychic",
                "radiant",
                "thunder",
              ]
            >;
          }>,
        ]
      >;
    }>,
  ]
>;
export declare const WeaponMasteryNameSchema: Schema.Literals<
  readonly ["cleave", "graze", "nick", "push", "sap", "slow", "topple", "vex"]
>;
export declare const ProficiencyGrantSubjectSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"skill">;
      readonly skill: Schema.Literals<
        import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
          import("@dnd/shared/game-facts").SurfaceSkill
        >
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"weapon_category">;
      readonly category: Schema.Literals<readonly ["simple", "martial"]>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"armor_category">;
      readonly category: Schema.Literals<
        readonly ["light", "medium", "heavy", "shield"]
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"tool">;
      readonly toolId: Schema.Codec<string, string, never, never>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"tool_category">;
      readonly category: Schema.Literals<
        readonly ["artisan_tool", "gaming_set", "musical_instrument"]
      >;
    }>,
  ]
>;
export declare const ToolProficiencyGrantSubjectSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"tool">;
      readonly toolId: Schema.Codec<string, string, never, never>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"tool_category">;
      readonly category: Schema.Literals<
        readonly ["artisan_tool", "gaming_set", "musical_instrument"]
      >;
    }>,
  ]
>;
export declare const ReadonlyNonEmptyArrayProficiencyGrantSubjectSchema: Schema.NonEmptyArray<
  Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"skill">;
        readonly skill: Schema.Literals<
          import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
            import("@dnd/shared/game-facts").SurfaceSkill
          >
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"weapon_category">;
        readonly category: Schema.Literals<readonly ["simple", "martial"]>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"armor_category">;
        readonly category: Schema.Literals<
          readonly ["light", "medium", "heavy", "shield"]
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"tool">;
        readonly toolId: Schema.Codec<string, string, never, never>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"tool_category">;
        readonly category: Schema.Literals<
          readonly ["artisan_tool", "gaming_set", "musical_instrument"]
        >;
      }>,
    ]
  >
>;
export declare const ReadonlyNonEmptyArrayToolProficiencyGrantSubjectSchema: Schema.NonEmptyArray<
  Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"tool">;
        readonly toolId: Schema.Codec<string, string, never, never>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"tool_category">;
        readonly category: Schema.Literals<
          readonly ["artisan_tool", "gaming_set", "musical_instrument"]
        >;
      }>,
    ]
  >
>;
export declare const ClassLevelChoiceCountSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"class_level_additional_choices">;
      readonly initial: Schema.Number;
      readonly increases: Schema.NonEmptyArray<
        Schema.Struct<{
          readonly atLevel: Schema.Number;
          readonly choose: Schema.Number;
        }>
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"class_level_total_choices">;
      readonly levels: Schema.NonEmptyArray<
        Schema.Struct<{
          readonly atLevel: Schema.Number;
          readonly total: Schema.Number;
        }>
      >;
    }>,
  ]
>;
export declare const ProficiencyGrantSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"none">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"fixed">;
      readonly proficiencies: Schema.NonEmptyArray<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"skill">;
              readonly skill: Schema.Literals<
                import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                  import("@dnd/shared/game-facts").SurfaceSkill
                >
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"weapon_category">;
              readonly category: Schema.Literals<
                readonly ["simple", "martial"]
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"armor_category">;
              readonly category: Schema.Literals<
                readonly ["light", "medium", "heavy", "shield"]
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"tool">;
              readonly toolId: Schema.Codec<string, string, never, never>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"tool_category">;
              readonly category: Schema.Literals<
                readonly ["artisan_tool", "gaming_set", "musical_instrument"]
              >;
            }>,
          ]
        >
      >;
    }>,
    Schema.Struct<{
      readonly count: Schema.Number;
      readonly options: Schema.NonEmptyArray<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"skill">;
              readonly skill: Schema.Literals<
                import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                  import("@dnd/shared/game-facts").SurfaceSkill
                >
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"weapon_category">;
              readonly category: Schema.Literals<
                readonly ["simple", "martial"]
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"armor_category">;
              readonly category: Schema.Literals<
                readonly ["light", "medium", "heavy", "shield"]
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"tool">;
              readonly toolId: Schema.Codec<string, string, never, never>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"tool_category">;
              readonly category: Schema.Literals<
                readonly ["artisan_tool", "gaming_set", "musical_instrument"]
              >;
            }>,
          ]
        >
      >;
      readonly kind: Schema.Literal<"choice">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"mixed">;
      readonly fixed: Schema.NonEmptyArray<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"skill">;
              readonly skill: Schema.Literals<
                import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                  import("@dnd/shared/game-facts").SurfaceSkill
                >
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"weapon_category">;
              readonly category: Schema.Literals<
                readonly ["simple", "martial"]
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"armor_category">;
              readonly category: Schema.Literals<
                readonly ["light", "medium", "heavy", "shield"]
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"tool">;
              readonly toolId: Schema.Codec<string, string, never, never>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"tool_category">;
              readonly category: Schema.Literals<
                readonly ["artisan_tool", "gaming_set", "musical_instrument"]
              >;
            }>,
          ]
        >
      >;
      readonly choice: Schema.Struct<{
        readonly count: Schema.Number;
        readonly options: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"skill">;
                readonly skill: Schema.Literals<
                  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    import("@dnd/shared/game-facts").SurfaceSkill
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_category">;
                readonly category: Schema.Literals<
                  readonly ["simple", "martial"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"armor_category">;
                readonly category: Schema.Literals<
                  readonly ["light", "medium", "heavy", "shield"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
        readonly choiceKey: Schema.Codec<string, string, never, never>;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"mixed_choices">;
      readonly fixed: Schema.NonEmptyArray<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"skill">;
              readonly skill: Schema.Literals<
                import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                  import("@dnd/shared/game-facts").SurfaceSkill
                >
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"weapon_category">;
              readonly category: Schema.Literals<
                readonly ["simple", "martial"]
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"armor_category">;
              readonly category: Schema.Literals<
                readonly ["light", "medium", "heavy", "shield"]
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"tool">;
              readonly toolId: Schema.Codec<string, string, never, never>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"tool_category">;
              readonly category: Schema.Literals<
                readonly ["artisan_tool", "gaming_set", "musical_instrument"]
              >;
            }>,
          ]
        >
      >;
      readonly choices: Schema.NonEmptyArray<
        Schema.Struct<{
          readonly count: Schema.Number;
          readonly options: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly choiceKey: Schema.Codec<string, string, never, never>;
        }>
      >;
    }>,
  ]
>;
export declare const ToolProficiencyGrantSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"none">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"fixed">;
      readonly proficiencies: Schema.NonEmptyArray<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"tool">;
              readonly toolId: Schema.Codec<string, string, never, never>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"tool_category">;
              readonly category: Schema.Literals<
                readonly ["artisan_tool", "gaming_set", "musical_instrument"]
              >;
            }>,
          ]
        >
      >;
    }>,
    Schema.Struct<{
      readonly count: Schema.Number;
      readonly options: Schema.NonEmptyArray<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"tool">;
              readonly toolId: Schema.Codec<string, string, never, never>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"tool_category">;
              readonly category: Schema.Literals<
                readonly ["artisan_tool", "gaming_set", "musical_instrument"]
              >;
            }>,
          ]
        >
      >;
      readonly kind: Schema.Literal<"choice">;
    }>,
  ]
>;
export declare const ConditionSchema: Schema.Literals<
  readonly [
    "blinded",
    "charmed",
    "deafened",
    "exhaustion",
    "frightened",
    "grappled",
    "incapacitated",
    "invisible",
    "paralyzed",
    "petrified",
    "poisoned",
    "prone",
    "restrained",
    "stunned",
    "unconscious",
  ]
>;
export declare const ReadonlyNonEmptyArrayConditionSchema: Schema.NonEmptyArray<
  Schema.Literals<
    readonly [
      "blinded",
      "charmed",
      "deafened",
      "exhaustion",
      "frightened",
      "grappled",
      "incapacitated",
      "invisible",
      "paralyzed",
      "petrified",
      "poisoned",
      "prone",
      "restrained",
      "stunned",
      "unconscious",
    ]
  >
>;
export declare const AreaShapeSchema: Schema.Literals<
  readonly ["sphere", "cone", "cube", "cylinder", "emanation", "line"]
>;
export declare const SenseKindSchema: Schema.Literals<
  readonly ["darkvision", "blindsight", "tremorsense", "truesight"]
>;
export declare const CreatureTypeSchema: Schema.Literals<
  readonly [
    "aberration",
    "beast",
    "celestial",
    "construct",
    "dragon",
    "elemental",
    "fey",
    "fiend",
    "giant",
    "humanoid",
    "monstrosity",
    "ooze",
    "plant",
    "undead",
  ]
>;
export declare const ReadonlyNonEmptyArrayCreatureTypeSchema: Schema.NonEmptyArray<
  Schema.Literals<
    readonly [
      "aberration",
      "beast",
      "celestial",
      "construct",
      "dragon",
      "elemental",
      "fey",
      "fiend",
      "giant",
      "humanoid",
      "monstrosity",
      "ooze",
      "plant",
      "undead",
    ]
  >
>;
export declare const DiceExprSchema: Schema.Struct<{
  readonly dice: Schema.Finite;
  readonly dieSize: Schema.Finite;
  readonly flat: Schema.optionalKey<Schema.Finite>;
  readonly spellcastingMod: Schema.optionalKey<Schema.Literal<true>>;
  readonly abilityModifier: Schema.optionalKey<
    Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
  >;
}>;
export declare const DiceExprDeltaSchema: Schema.Struct<{
  readonly dice: Schema.optionalKey<Schema.Finite>;
  readonly dieSize: Schema.optionalKey<Schema.Finite>;
  readonly flat: Schema.optionalKey<Schema.Finite>;
}>;
export declare const LinkedSpeedSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"walk_speed">;
}>;
export declare const LinkedDamageSchema: Schema.Struct<{
  readonly kind: Schema.Literals<readonly ["damage_taken", "damage_dealt"]>;
  readonly scale: Schema.Literals<readonly ["full", "half"]>;
}>;
export declare const DiceAmountSchema: Schema.suspend<
  Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"fixed">;
        readonly expr: Schema.Struct<{
          readonly dice: Schema.Finite;
          readonly dieSize: Schema.Finite;
          readonly flat: Schema.optionalKey<Schema.Finite>;
          readonly spellcastingMod: Schema.optionalKey<Schema.Literal<true>>;
          readonly abilityModifier: Schema.optionalKey<
            Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
          >;
        }>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"threshold_tiers">;
        readonly axis: Schema.Literals<
          readonly [
            "proficiency_bonus",
            "character",
            "class",
            "slot",
            "subclass",
          ]
        >;
        readonly base: Schema.Struct<{
          readonly dice: Schema.Finite;
          readonly dieSize: Schema.Finite;
          readonly flat: Schema.optionalKey<Schema.Finite>;
          readonly spellcastingMod: Schema.optionalKey<Schema.Literal<true>>;
          readonly abilityModifier: Schema.optionalKey<
            Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
          >;
        }>;
        readonly tiers: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly atLevel: Schema.Finite;
            readonly override: Schema.Struct<{
              readonly dice: Schema.optionalKey<Schema.Finite>;
              readonly dieSize: Schema.optionalKey<Schema.Finite>;
              readonly flat: Schema.optionalKey<Schema.Finite>;
            }>;
          }>
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"linear_per_level">;
        readonly axis: Schema.Literals<
          readonly [
            "proficiency_bonus",
            "character",
            "class",
            "slot",
            "subclass",
          ]
        >;
        readonly base: Schema.Struct<{
          readonly dice: Schema.Finite;
          readonly dieSize: Schema.Finite;
          readonly flat: Schema.optionalKey<Schema.Finite>;
          readonly spellcastingMod: Schema.optionalKey<Schema.Literal<true>>;
          readonly abilityModifier: Schema.optionalKey<
            Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
          >;
        }>;
        readonly perLevel: Schema.Struct<{
          readonly dice: Schema.optionalKey<Schema.Finite>;
          readonly dieSize: Schema.optionalKey<Schema.Finite>;
          readonly flat: Schema.optionalKey<Schema.Finite>;
        }>;
        readonly startingAtLevel: Schema.Finite;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"threshold_tiers_exploding_max_die">;
        readonly axis: Schema.Literals<
          readonly [
            "proficiency_bonus",
            "character",
            "class",
            "slot",
            "subclass",
          ]
        >;
        readonly baseDice: Schema.Finite;
        readonly dieSize: Schema.Finite;
        readonly tiers: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly atLevel: Schema.Finite;
            readonly dice: Schema.Finite;
          }>
        >;
        readonly maxAdditionalDice: Schema.Literal<"spellcasting_ability_modifier">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"resource_spent">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"proficiency_bonus">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"resource_spent_linear">;
        readonly base: Schema.Struct<{
          readonly dice: Schema.Finite;
          readonly dieSize: Schema.Finite;
          readonly flat: Schema.optionalKey<Schema.Finite>;
          readonly spellcastingMod: Schema.optionalKey<Schema.Literal<true>>;
          readonly abilityModifier: Schema.optionalKey<
            Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
          >;
        }>;
        readonly perResource: Schema.Struct<{
          readonly dice: Schema.optionalKey<Schema.Finite>;
          readonly dieSize: Schema.optionalKey<Schema.Finite>;
          readonly flat: Schema.optionalKey<Schema.Finite>;
        }>;
        readonly maximum: Schema.optionalKey<
          Schema.Struct<{
            readonly dice: Schema.Finite;
            readonly dieSize: Schema.Finite;
            readonly flat: Schema.optionalKey<Schema.Finite>;
            readonly spellcastingMod: Schema.optionalKey<Schema.Literal<true>>;
            readonly abilityModifier: Schema.optionalKey<
              Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >
            >;
          }>
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"linked">;
        readonly link: Schema.Struct<{
          readonly kind: Schema.Literals<
            readonly ["damage_taken", "damage_dealt"]
          >;
          readonly scale: Schema.Literals<readonly ["full", "half"]>;
        }>;
      }>,
    ]
  >
>;
export declare const SpellAccessModeSchema: Schema.Union<
  readonly [
    Schema.Literals<
      readonly [
        "at_will",
        "once_per_long_rest",
        "prepared",
        "prepared_once_per_long_rest",
        "known",
        "known_once_per_long_rest",
      ]
    >,
    Schema.Struct<{
      readonly kind: Schema.Literal<"charge_cast">;
      readonly baseCharges: Schema.Finite;
      readonly perLevelCharges: Schema.Finite;
      readonly minLevel: Schema.Finite;
      readonly maxLevel: Schema.Finite;
    }>,
  ]
>;
export declare const GrantedSpellTargetRestrictionSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"self_only">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"visible_target_within_feet">;
      readonly feet: Schema.Finite;
      readonly origin: Schema.Literals<readonly ["caster", "spell_sensor"]>;
    }>,
  ]
>;
export declare const GrantedSpellDurationOverrideSchema: Schema.Struct<{
  readonly removeConcentration: Schema.optionalKey<Schema.Literal<true>>;
  readonly endsWhenGrantedSpellEnds: Schema.optionalKey<
    Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >
  >;
}>;
export declare const ProvenanceSchema: Schema.Struct<{
  readonly kind: Schema.Literals<
    readonly ["srd-5.2.1", "xphb", "synthetic-test"]
  >;
  readonly section: Schema.Codec<string, string, never, never>;
}>;
export declare const UsageLimitSchema: Schema.Struct<{
  readonly kind: Schema.Literals<readonly ["once_per_turn", "once_per_round"]>;
  readonly limitGroup: Schema.optionalKey<
    Schema.Codec<string, string, never, never>
  >;
}>;
