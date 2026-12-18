import type {
  SpellAccess,
  SpellInvocationResource,
  CantripSpellAccess,
  CantripSpellInvocationResource,
  LeveledSpellAccess,
  LeveledSpellInvocationResource,
} from "./spell-invocation-vocabulary.ts";
import { Schema } from "effect";
import { SpellLevelSchema } from "@dnd/surface/surface/schema";
type LeveledDefinitionLevel = Exclude<typeof SpellLevelSchema.Type, 0>;
/** Initial casts carry source, access and resource as one admitted fact. */
export declare const SpellInvocationCastingFactsSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly spellRuleFacts: Schema.Struct<{
        readonly school: Schema.Literals<
          readonly [
            "abjuration",
            "conjuration",
            "divination",
            "enchantment",
            "evocation",
            "illusion",
            "necromancy",
            "transmutation",
          ]
        >;
        readonly range: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"self">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"touch">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"unlimited">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"point">;
              readonly feet: Schema.Union<
                readonly [
                  Schema.brand<Schema.Number, "DistanceFeet">,
                  Schema.Codec<
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "character";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"CharacterLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "class";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"ClassLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "proficiency_bonus";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: (2 | 3 | 4 | 5 | 6) &
                            import("effect/Brand").Brand<"ProficiencyBonus">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "slot";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "subclass";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"ClassLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      },
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "character";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "class";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "proficiency_bonus";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: 2 | 3 | 4 | 5 | 6;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "slot";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "subclass";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      },
                    never,
                    never
                  >,
                ]
              >;
            }>,
          ]
        >;
        readonly duration: Schema.Codec<
          | {
              readonly kind: "slot_tiered";
              readonly base:
                | {
                    readonly kind: "instantaneous";
                  }
                | {
                    readonly kind: "concentration";
                    readonly upTo: {
                      readonly unit: "day" | "hour" | "minute" | "round";
                      readonly amount: number;
                      readonly upcastTiers?: readonly [
                        {
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        },
                        ...{
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        }[],
                      ];
                    };
                    readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      | {
                          readonly kind: "target_makes_attack_roll";
                        }
                      | {
                          readonly kind: "target_deals_damage";
                        }
                      | {
                          readonly kind: "target_casts_spell";
                        }
                      | {
                          readonly kind: "target_dons_armor";
                        }
                      | {
                          readonly kind: "target_damaged_by_caster_or_ally";
                        }
                      | {
                          readonly kind: "target_takes_damage";
                        }
                      | {
                          readonly kind: "caster_recasts_spell";
                        }
                      | {
                          readonly kind: "caster_drops_to_0_hp";
                        }
                      | {
                          readonly kind: "attached_bond_exceeds_range";
                        }
                      | {
                          readonly kind: "spell_cast_again_on_connected_creature";
                        }
                      | {
                          readonly kind: "area_dispersed_by_strong_wind";
                        }
                      | {
                          readonly kind: "caster_lets_go_of_attached_weapon";
                        }
                    >;
                    readonly permanentIfMaintainedFull?: true;
                  }
                | {
                    readonly kind: "timed";
                    readonly value: {
                      readonly unit: "day" | "hour" | "minute" | "round";
                      readonly amount: number;
                      readonly upcastTiers?: readonly [
                        {
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        },
                        ...{
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        }[],
                      ];
                    };
                    readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      | {
                          readonly kind: "target_makes_attack_roll";
                        }
                      | {
                          readonly kind: "target_deals_damage";
                        }
                      | {
                          readonly kind: "target_casts_spell";
                        }
                      | {
                          readonly kind: "target_dons_armor";
                        }
                      | {
                          readonly kind: "target_damaged_by_caster_or_ally";
                        }
                      | {
                          readonly kind: "target_takes_damage";
                        }
                      | {
                          readonly kind: "caster_recasts_spell";
                        }
                      | {
                          readonly kind: "caster_drops_to_0_hp";
                        }
                      | {
                          readonly kind: "attached_bond_exceeds_range";
                        }
                      | {
                          readonly kind: "spell_cast_again_on_connected_creature";
                        }
                      | {
                          readonly kind: "area_dispersed_by_strong_wind";
                        }
                      | {
                          readonly kind: "caster_lets_go_of_attached_weapon";
                        }
                    >;
                    readonly permanentAfter?: {
                      readonly kind: "repeated_casts";
                      readonly cadence: "daily";
                      readonly count: number;
                      readonly target: "same_target";
                      readonly endsOn: readonly ["dispel", ..."dispel"[]];
                    };
                  }
                | {
                    readonly kind: "permanent";
                    readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      "dispel" | "damage"
                    >;
                  };
              readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                readonly atSlot: number &
                  import("effect/Brand").Brand<"SpellSlotLevel">;
                readonly duration:
                  | {
                      readonly kind: "instantaneous";
                    }
                  | {
                      readonly kind: "concentration";
                      readonly upTo: {
                        readonly unit: "day" | "hour" | "minute" | "round";
                        readonly amount: number;
                        readonly upcastTiers?: readonly [
                          {
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          },
                          ...{
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          }[],
                        ];
                      };
                      readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        | {
                            readonly kind: "target_makes_attack_roll";
                          }
                        | {
                            readonly kind: "target_deals_damage";
                          }
                        | {
                            readonly kind: "target_casts_spell";
                          }
                        | {
                            readonly kind: "target_dons_armor";
                          }
                        | {
                            readonly kind: "target_damaged_by_caster_or_ally";
                          }
                        | {
                            readonly kind: "target_takes_damage";
                          }
                        | {
                            readonly kind: "caster_recasts_spell";
                          }
                        | {
                            readonly kind: "caster_drops_to_0_hp";
                          }
                        | {
                            readonly kind: "attached_bond_exceeds_range";
                          }
                        | {
                            readonly kind: "spell_cast_again_on_connected_creature";
                          }
                        | {
                            readonly kind: "area_dispersed_by_strong_wind";
                          }
                        | {
                            readonly kind: "caster_lets_go_of_attached_weapon";
                          }
                      >;
                      readonly permanentIfMaintainedFull?: true;
                    }
                  | {
                      readonly kind: "timed";
                      readonly value: {
                        readonly unit: "day" | "hour" | "minute" | "round";
                        readonly amount: number;
                        readonly upcastTiers?: readonly [
                          {
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          },
                          ...{
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          }[],
                        ];
                      };
                      readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        | {
                            readonly kind: "target_makes_attack_roll";
                          }
                        | {
                            readonly kind: "target_deals_damage";
                          }
                        | {
                            readonly kind: "target_casts_spell";
                          }
                        | {
                            readonly kind: "target_dons_armor";
                          }
                        | {
                            readonly kind: "target_damaged_by_caster_or_ally";
                          }
                        | {
                            readonly kind: "target_takes_damage";
                          }
                        | {
                            readonly kind: "caster_recasts_spell";
                          }
                        | {
                            readonly kind: "caster_drops_to_0_hp";
                          }
                        | {
                            readonly kind: "attached_bond_exceeds_range";
                          }
                        | {
                            readonly kind: "spell_cast_again_on_connected_creature";
                          }
                        | {
                            readonly kind: "area_dispersed_by_strong_wind";
                          }
                        | {
                            readonly kind: "caster_lets_go_of_attached_weapon";
                          }
                      >;
                      readonly permanentAfter?: {
                        readonly kind: "repeated_casts";
                        readonly cadence: "daily";
                        readonly count: number;
                        readonly target: "same_target";
                        readonly endsOn: readonly ["dispel", ..."dispel"[]];
                      };
                    }
                  | {
                      readonly kind: "permanent";
                      readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        "dispel" | "damage"
                      >;
                    };
              }>;
            }
          | (
              | {
                  readonly kind: "instantaneous";
                }
              | {
                  readonly kind: "concentration";
                  readonly upTo: {
                    readonly unit: "day" | "hour" | "minute" | "round";
                    readonly amount: number;
                    readonly upcastTiers?: readonly [
                      {
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      },
                      ...{
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      }[],
                    ];
                  };
                  readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    | {
                        readonly kind: "target_makes_attack_roll";
                      }
                    | {
                        readonly kind: "target_deals_damage";
                      }
                    | {
                        readonly kind: "target_casts_spell";
                      }
                    | {
                        readonly kind: "target_dons_armor";
                      }
                    | {
                        readonly kind: "target_damaged_by_caster_or_ally";
                      }
                    | {
                        readonly kind: "target_takes_damage";
                      }
                    | {
                        readonly kind: "caster_recasts_spell";
                      }
                    | {
                        readonly kind: "caster_drops_to_0_hp";
                      }
                    | {
                        readonly kind: "attached_bond_exceeds_range";
                      }
                    | {
                        readonly kind: "spell_cast_again_on_connected_creature";
                      }
                    | {
                        readonly kind: "area_dispersed_by_strong_wind";
                      }
                    | {
                        readonly kind: "caster_lets_go_of_attached_weapon";
                      }
                  >;
                  readonly permanentIfMaintainedFull?: true;
                }
              | {
                  readonly kind: "timed";
                  readonly value: {
                    readonly unit: "day" | "hour" | "minute" | "round";
                    readonly amount: number;
                    readonly upcastTiers?: readonly [
                      {
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      },
                      ...{
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      }[],
                    ];
                  };
                  readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    | {
                        readonly kind: "target_makes_attack_roll";
                      }
                    | {
                        readonly kind: "target_deals_damage";
                      }
                    | {
                        readonly kind: "target_casts_spell";
                      }
                    | {
                        readonly kind: "target_dons_armor";
                      }
                    | {
                        readonly kind: "target_damaged_by_caster_or_ally";
                      }
                    | {
                        readonly kind: "target_takes_damage";
                      }
                    | {
                        readonly kind: "caster_recasts_spell";
                      }
                    | {
                        readonly kind: "caster_drops_to_0_hp";
                      }
                    | {
                        readonly kind: "attached_bond_exceeds_range";
                      }
                    | {
                        readonly kind: "spell_cast_again_on_connected_creature";
                      }
                    | {
                        readonly kind: "area_dispersed_by_strong_wind";
                      }
                    | {
                        readonly kind: "caster_lets_go_of_attached_weapon";
                      }
                  >;
                  readonly permanentAfter?: {
                    readonly kind: "repeated_casts";
                    readonly cadence: "daily";
                    readonly count: number;
                    readonly target: "same_target";
                    readonly endsOn: readonly ["dispel", ..."dispel"[]];
                  };
                }
              | {
                  readonly kind: "permanent";
                  readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    "dispel" | "damage"
                  >;
                }
            ),
          unknown,
          never,
          never
        >;
        readonly components: Schema.Struct<{
          readonly verbal: Schema.Boolean;
          readonly somatic: Schema.Boolean;
          readonly hasMaterial: Schema.Boolean;
          readonly hasPricedOrConsumedMaterial: Schema.Boolean;
        }>;
        readonly twinnedTargetCount: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly base: Schema.Finite;
              readonly baseLevel: Schema.Finite;
            }>,
            Schema.Null,
          ]
        >;
        readonly level: Schema.Literal<0>;
        readonly castingSource: Schema.Struct<{
          readonly tag: Schema.Literal<"classSpellcasting">;
          readonly className: Schema.Literals<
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
          readonly abilityModifier: Schema.brand<
            Schema.Number,
            "AbilityModifier"
          >;
        }>;
      }>;
      readonly access: Schema.Struct<{
        readonly tag: Schema.Literal<"classCantrip">;
      }>;
      readonly resource: Schema.Struct<{
        readonly tag: Schema.Literal<"none">;
      }>;
    }>,
    Schema.Struct<{
      readonly spellRuleFacts: Schema.Struct<{
        readonly school: Schema.Literals<
          readonly [
            "abjuration",
            "conjuration",
            "divination",
            "enchantment",
            "evocation",
            "illusion",
            "necromancy",
            "transmutation",
          ]
        >;
        readonly range: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"self">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"touch">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"unlimited">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"point">;
              readonly feet: Schema.Union<
                readonly [
                  Schema.brand<Schema.Number, "DistanceFeet">,
                  Schema.Codec<
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "character";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"CharacterLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "class";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"ClassLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "proficiency_bonus";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: (2 | 3 | 4 | 5 | 6) &
                            import("effect/Brand").Brand<"ProficiencyBonus">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "slot";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "subclass";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"ClassLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      },
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "character";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "class";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "proficiency_bonus";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: 2 | 3 | 4 | 5 | 6;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "slot";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "subclass";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      },
                    never,
                    never
                  >,
                ]
              >;
            }>,
          ]
        >;
        readonly duration: Schema.Codec<
          | {
              readonly kind: "slot_tiered";
              readonly base:
                | {
                    readonly kind: "instantaneous";
                  }
                | {
                    readonly kind: "concentration";
                    readonly upTo: {
                      readonly unit: "day" | "hour" | "minute" | "round";
                      readonly amount: number;
                      readonly upcastTiers?: readonly [
                        {
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        },
                        ...{
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        }[],
                      ];
                    };
                    readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      | {
                          readonly kind: "target_makes_attack_roll";
                        }
                      | {
                          readonly kind: "target_deals_damage";
                        }
                      | {
                          readonly kind: "target_casts_spell";
                        }
                      | {
                          readonly kind: "target_dons_armor";
                        }
                      | {
                          readonly kind: "target_damaged_by_caster_or_ally";
                        }
                      | {
                          readonly kind: "target_takes_damage";
                        }
                      | {
                          readonly kind: "caster_recasts_spell";
                        }
                      | {
                          readonly kind: "caster_drops_to_0_hp";
                        }
                      | {
                          readonly kind: "attached_bond_exceeds_range";
                        }
                      | {
                          readonly kind: "spell_cast_again_on_connected_creature";
                        }
                      | {
                          readonly kind: "area_dispersed_by_strong_wind";
                        }
                      | {
                          readonly kind: "caster_lets_go_of_attached_weapon";
                        }
                    >;
                    readonly permanentIfMaintainedFull?: true;
                  }
                | {
                    readonly kind: "timed";
                    readonly value: {
                      readonly unit: "day" | "hour" | "minute" | "round";
                      readonly amount: number;
                      readonly upcastTiers?: readonly [
                        {
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        },
                        ...{
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        }[],
                      ];
                    };
                    readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      | {
                          readonly kind: "target_makes_attack_roll";
                        }
                      | {
                          readonly kind: "target_deals_damage";
                        }
                      | {
                          readonly kind: "target_casts_spell";
                        }
                      | {
                          readonly kind: "target_dons_armor";
                        }
                      | {
                          readonly kind: "target_damaged_by_caster_or_ally";
                        }
                      | {
                          readonly kind: "target_takes_damage";
                        }
                      | {
                          readonly kind: "caster_recasts_spell";
                        }
                      | {
                          readonly kind: "caster_drops_to_0_hp";
                        }
                      | {
                          readonly kind: "attached_bond_exceeds_range";
                        }
                      | {
                          readonly kind: "spell_cast_again_on_connected_creature";
                        }
                      | {
                          readonly kind: "area_dispersed_by_strong_wind";
                        }
                      | {
                          readonly kind: "caster_lets_go_of_attached_weapon";
                        }
                    >;
                    readonly permanentAfter?: {
                      readonly kind: "repeated_casts";
                      readonly cadence: "daily";
                      readonly count: number;
                      readonly target: "same_target";
                      readonly endsOn: readonly ["dispel", ..."dispel"[]];
                    };
                  }
                | {
                    readonly kind: "permanent";
                    readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      "dispel" | "damage"
                    >;
                  };
              readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                readonly atSlot: number &
                  import("effect/Brand").Brand<"SpellSlotLevel">;
                readonly duration:
                  | {
                      readonly kind: "instantaneous";
                    }
                  | {
                      readonly kind: "concentration";
                      readonly upTo: {
                        readonly unit: "day" | "hour" | "minute" | "round";
                        readonly amount: number;
                        readonly upcastTiers?: readonly [
                          {
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          },
                          ...{
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          }[],
                        ];
                      };
                      readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        | {
                            readonly kind: "target_makes_attack_roll";
                          }
                        | {
                            readonly kind: "target_deals_damage";
                          }
                        | {
                            readonly kind: "target_casts_spell";
                          }
                        | {
                            readonly kind: "target_dons_armor";
                          }
                        | {
                            readonly kind: "target_damaged_by_caster_or_ally";
                          }
                        | {
                            readonly kind: "target_takes_damage";
                          }
                        | {
                            readonly kind: "caster_recasts_spell";
                          }
                        | {
                            readonly kind: "caster_drops_to_0_hp";
                          }
                        | {
                            readonly kind: "attached_bond_exceeds_range";
                          }
                        | {
                            readonly kind: "spell_cast_again_on_connected_creature";
                          }
                        | {
                            readonly kind: "area_dispersed_by_strong_wind";
                          }
                        | {
                            readonly kind: "caster_lets_go_of_attached_weapon";
                          }
                      >;
                      readonly permanentIfMaintainedFull?: true;
                    }
                  | {
                      readonly kind: "timed";
                      readonly value: {
                        readonly unit: "day" | "hour" | "minute" | "round";
                        readonly amount: number;
                        readonly upcastTiers?: readonly [
                          {
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          },
                          ...{
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          }[],
                        ];
                      };
                      readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        | {
                            readonly kind: "target_makes_attack_roll";
                          }
                        | {
                            readonly kind: "target_deals_damage";
                          }
                        | {
                            readonly kind: "target_casts_spell";
                          }
                        | {
                            readonly kind: "target_dons_armor";
                          }
                        | {
                            readonly kind: "target_damaged_by_caster_or_ally";
                          }
                        | {
                            readonly kind: "target_takes_damage";
                          }
                        | {
                            readonly kind: "caster_recasts_spell";
                          }
                        | {
                            readonly kind: "caster_drops_to_0_hp";
                          }
                        | {
                            readonly kind: "attached_bond_exceeds_range";
                          }
                        | {
                            readonly kind: "spell_cast_again_on_connected_creature";
                          }
                        | {
                            readonly kind: "area_dispersed_by_strong_wind";
                          }
                        | {
                            readonly kind: "caster_lets_go_of_attached_weapon";
                          }
                      >;
                      readonly permanentAfter?: {
                        readonly kind: "repeated_casts";
                        readonly cadence: "daily";
                        readonly count: number;
                        readonly target: "same_target";
                        readonly endsOn: readonly ["dispel", ..."dispel"[]];
                      };
                    }
                  | {
                      readonly kind: "permanent";
                      readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        "dispel" | "damage"
                      >;
                    };
              }>;
            }
          | (
              | {
                  readonly kind: "instantaneous";
                }
              | {
                  readonly kind: "concentration";
                  readonly upTo: {
                    readonly unit: "day" | "hour" | "minute" | "round";
                    readonly amount: number;
                    readonly upcastTiers?: readonly [
                      {
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      },
                      ...{
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      }[],
                    ];
                  };
                  readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    | {
                        readonly kind: "target_makes_attack_roll";
                      }
                    | {
                        readonly kind: "target_deals_damage";
                      }
                    | {
                        readonly kind: "target_casts_spell";
                      }
                    | {
                        readonly kind: "target_dons_armor";
                      }
                    | {
                        readonly kind: "target_damaged_by_caster_or_ally";
                      }
                    | {
                        readonly kind: "target_takes_damage";
                      }
                    | {
                        readonly kind: "caster_recasts_spell";
                      }
                    | {
                        readonly kind: "caster_drops_to_0_hp";
                      }
                    | {
                        readonly kind: "attached_bond_exceeds_range";
                      }
                    | {
                        readonly kind: "spell_cast_again_on_connected_creature";
                      }
                    | {
                        readonly kind: "area_dispersed_by_strong_wind";
                      }
                    | {
                        readonly kind: "caster_lets_go_of_attached_weapon";
                      }
                  >;
                  readonly permanentIfMaintainedFull?: true;
                }
              | {
                  readonly kind: "timed";
                  readonly value: {
                    readonly unit: "day" | "hour" | "minute" | "round";
                    readonly amount: number;
                    readonly upcastTiers?: readonly [
                      {
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      },
                      ...{
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      }[],
                    ];
                  };
                  readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    | {
                        readonly kind: "target_makes_attack_roll";
                      }
                    | {
                        readonly kind: "target_deals_damage";
                      }
                    | {
                        readonly kind: "target_casts_spell";
                      }
                    | {
                        readonly kind: "target_dons_armor";
                      }
                    | {
                        readonly kind: "target_damaged_by_caster_or_ally";
                      }
                    | {
                        readonly kind: "target_takes_damage";
                      }
                    | {
                        readonly kind: "caster_recasts_spell";
                      }
                    | {
                        readonly kind: "caster_drops_to_0_hp";
                      }
                    | {
                        readonly kind: "attached_bond_exceeds_range";
                      }
                    | {
                        readonly kind: "spell_cast_again_on_connected_creature";
                      }
                    | {
                        readonly kind: "area_dispersed_by_strong_wind";
                      }
                    | {
                        readonly kind: "caster_lets_go_of_attached_weapon";
                      }
                  >;
                  readonly permanentAfter?: {
                    readonly kind: "repeated_casts";
                    readonly cadence: "daily";
                    readonly count: number;
                    readonly target: "same_target";
                    readonly endsOn: readonly ["dispel", ..."dispel"[]];
                  };
                }
              | {
                  readonly kind: "permanent";
                  readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    "dispel" | "damage"
                  >;
                }
            ),
          unknown,
          never,
          never
        >;
        readonly components: Schema.Struct<{
          readonly verbal: Schema.Boolean;
          readonly somatic: Schema.Boolean;
          readonly hasMaterial: Schema.Boolean;
          readonly hasPricedOrConsumedMaterial: Schema.Boolean;
        }>;
        readonly twinnedTargetCount: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly base: Schema.Finite;
              readonly baseLevel: Schema.Finite;
            }>,
            Schema.Null,
          ]
        >;
        readonly level: Schema.Literal<0>;
        readonly castingSource: Schema.Struct<{
          readonly tag: Schema.Literal<"spellAccess">;
          readonly spellAccessRef: Schema.brand<
            Schema.Trimmed,
            "BattleSpellAccessExecutionRef"
          >;
          readonly abilityModifier: Schema.brand<
            Schema.Number,
            "AbilityModifier"
          >;
        }>;
      }>;
      readonly access: Schema.Struct<{
        readonly tag: Schema.Literal<"spellAccessCantrip">;
      }>;
      readonly resource: Schema.Struct<{
        readonly tag: Schema.Literal<"none">;
      }>;
    }>,
    Schema.Struct<{
      readonly spellRuleFacts: Schema.Struct<{
        readonly school: Schema.Literals<
          readonly [
            "abjuration",
            "conjuration",
            "divination",
            "enchantment",
            "evocation",
            "illusion",
            "necromancy",
            "transmutation",
          ]
        >;
        readonly range: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"self">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"touch">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"unlimited">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"point">;
              readonly feet: Schema.Union<
                readonly [
                  Schema.brand<Schema.Number, "DistanceFeet">,
                  Schema.Codec<
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "character";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"CharacterLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "class";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"ClassLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "proficiency_bonus";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: (2 | 3 | 4 | 5 | 6) &
                            import("effect/Brand").Brand<"ProficiencyBonus">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "slot";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "subclass";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"ClassLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      },
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "character";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "class";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "proficiency_bonus";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: 2 | 3 | 4 | 5 | 6;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "slot";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "subclass";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      },
                    never,
                    never
                  >,
                ]
              >;
            }>,
          ]
        >;
        readonly duration: Schema.Codec<
          | {
              readonly kind: "slot_tiered";
              readonly base:
                | {
                    readonly kind: "instantaneous";
                  }
                | {
                    readonly kind: "concentration";
                    readonly upTo: {
                      readonly unit: "day" | "hour" | "minute" | "round";
                      readonly amount: number;
                      readonly upcastTiers?: readonly [
                        {
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        },
                        ...{
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        }[],
                      ];
                    };
                    readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      | {
                          readonly kind: "target_makes_attack_roll";
                        }
                      | {
                          readonly kind: "target_deals_damage";
                        }
                      | {
                          readonly kind: "target_casts_spell";
                        }
                      | {
                          readonly kind: "target_dons_armor";
                        }
                      | {
                          readonly kind: "target_damaged_by_caster_or_ally";
                        }
                      | {
                          readonly kind: "target_takes_damage";
                        }
                      | {
                          readonly kind: "caster_recasts_spell";
                        }
                      | {
                          readonly kind: "caster_drops_to_0_hp";
                        }
                      | {
                          readonly kind: "attached_bond_exceeds_range";
                        }
                      | {
                          readonly kind: "spell_cast_again_on_connected_creature";
                        }
                      | {
                          readonly kind: "area_dispersed_by_strong_wind";
                        }
                      | {
                          readonly kind: "caster_lets_go_of_attached_weapon";
                        }
                    >;
                    readonly permanentIfMaintainedFull?: true;
                  }
                | {
                    readonly kind: "timed";
                    readonly value: {
                      readonly unit: "day" | "hour" | "minute" | "round";
                      readonly amount: number;
                      readonly upcastTiers?: readonly [
                        {
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        },
                        ...{
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        }[],
                      ];
                    };
                    readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      | {
                          readonly kind: "target_makes_attack_roll";
                        }
                      | {
                          readonly kind: "target_deals_damage";
                        }
                      | {
                          readonly kind: "target_casts_spell";
                        }
                      | {
                          readonly kind: "target_dons_armor";
                        }
                      | {
                          readonly kind: "target_damaged_by_caster_or_ally";
                        }
                      | {
                          readonly kind: "target_takes_damage";
                        }
                      | {
                          readonly kind: "caster_recasts_spell";
                        }
                      | {
                          readonly kind: "caster_drops_to_0_hp";
                        }
                      | {
                          readonly kind: "attached_bond_exceeds_range";
                        }
                      | {
                          readonly kind: "spell_cast_again_on_connected_creature";
                        }
                      | {
                          readonly kind: "area_dispersed_by_strong_wind";
                        }
                      | {
                          readonly kind: "caster_lets_go_of_attached_weapon";
                        }
                    >;
                    readonly permanentAfter?: {
                      readonly kind: "repeated_casts";
                      readonly cadence: "daily";
                      readonly count: number;
                      readonly target: "same_target";
                      readonly endsOn: readonly ["dispel", ..."dispel"[]];
                    };
                  }
                | {
                    readonly kind: "permanent";
                    readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      "dispel" | "damage"
                    >;
                  };
              readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                readonly atSlot: number &
                  import("effect/Brand").Brand<"SpellSlotLevel">;
                readonly duration:
                  | {
                      readonly kind: "instantaneous";
                    }
                  | {
                      readonly kind: "concentration";
                      readonly upTo: {
                        readonly unit: "day" | "hour" | "minute" | "round";
                        readonly amount: number;
                        readonly upcastTiers?: readonly [
                          {
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          },
                          ...{
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          }[],
                        ];
                      };
                      readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        | {
                            readonly kind: "target_makes_attack_roll";
                          }
                        | {
                            readonly kind: "target_deals_damage";
                          }
                        | {
                            readonly kind: "target_casts_spell";
                          }
                        | {
                            readonly kind: "target_dons_armor";
                          }
                        | {
                            readonly kind: "target_damaged_by_caster_or_ally";
                          }
                        | {
                            readonly kind: "target_takes_damage";
                          }
                        | {
                            readonly kind: "caster_recasts_spell";
                          }
                        | {
                            readonly kind: "caster_drops_to_0_hp";
                          }
                        | {
                            readonly kind: "attached_bond_exceeds_range";
                          }
                        | {
                            readonly kind: "spell_cast_again_on_connected_creature";
                          }
                        | {
                            readonly kind: "area_dispersed_by_strong_wind";
                          }
                        | {
                            readonly kind: "caster_lets_go_of_attached_weapon";
                          }
                      >;
                      readonly permanentIfMaintainedFull?: true;
                    }
                  | {
                      readonly kind: "timed";
                      readonly value: {
                        readonly unit: "day" | "hour" | "minute" | "round";
                        readonly amount: number;
                        readonly upcastTiers?: readonly [
                          {
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          },
                          ...{
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          }[],
                        ];
                      };
                      readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        | {
                            readonly kind: "target_makes_attack_roll";
                          }
                        | {
                            readonly kind: "target_deals_damage";
                          }
                        | {
                            readonly kind: "target_casts_spell";
                          }
                        | {
                            readonly kind: "target_dons_armor";
                          }
                        | {
                            readonly kind: "target_damaged_by_caster_or_ally";
                          }
                        | {
                            readonly kind: "target_takes_damage";
                          }
                        | {
                            readonly kind: "caster_recasts_spell";
                          }
                        | {
                            readonly kind: "caster_drops_to_0_hp";
                          }
                        | {
                            readonly kind: "attached_bond_exceeds_range";
                          }
                        | {
                            readonly kind: "spell_cast_again_on_connected_creature";
                          }
                        | {
                            readonly kind: "area_dispersed_by_strong_wind";
                          }
                        | {
                            readonly kind: "caster_lets_go_of_attached_weapon";
                          }
                      >;
                      readonly permanentAfter?: {
                        readonly kind: "repeated_casts";
                        readonly cadence: "daily";
                        readonly count: number;
                        readonly target: "same_target";
                        readonly endsOn: readonly ["dispel", ..."dispel"[]];
                      };
                    }
                  | {
                      readonly kind: "permanent";
                      readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        "dispel" | "damage"
                      >;
                    };
              }>;
            }
          | (
              | {
                  readonly kind: "instantaneous";
                }
              | {
                  readonly kind: "concentration";
                  readonly upTo: {
                    readonly unit: "day" | "hour" | "minute" | "round";
                    readonly amount: number;
                    readonly upcastTiers?: readonly [
                      {
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      },
                      ...{
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      }[],
                    ];
                  };
                  readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    | {
                        readonly kind: "target_makes_attack_roll";
                      }
                    | {
                        readonly kind: "target_deals_damage";
                      }
                    | {
                        readonly kind: "target_casts_spell";
                      }
                    | {
                        readonly kind: "target_dons_armor";
                      }
                    | {
                        readonly kind: "target_damaged_by_caster_or_ally";
                      }
                    | {
                        readonly kind: "target_takes_damage";
                      }
                    | {
                        readonly kind: "caster_recasts_spell";
                      }
                    | {
                        readonly kind: "caster_drops_to_0_hp";
                      }
                    | {
                        readonly kind: "attached_bond_exceeds_range";
                      }
                    | {
                        readonly kind: "spell_cast_again_on_connected_creature";
                      }
                    | {
                        readonly kind: "area_dispersed_by_strong_wind";
                      }
                    | {
                        readonly kind: "caster_lets_go_of_attached_weapon";
                      }
                  >;
                  readonly permanentIfMaintainedFull?: true;
                }
              | {
                  readonly kind: "timed";
                  readonly value: {
                    readonly unit: "day" | "hour" | "minute" | "round";
                    readonly amount: number;
                    readonly upcastTiers?: readonly [
                      {
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      },
                      ...{
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      }[],
                    ];
                  };
                  readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    | {
                        readonly kind: "target_makes_attack_roll";
                      }
                    | {
                        readonly kind: "target_deals_damage";
                      }
                    | {
                        readonly kind: "target_casts_spell";
                      }
                    | {
                        readonly kind: "target_dons_armor";
                      }
                    | {
                        readonly kind: "target_damaged_by_caster_or_ally";
                      }
                    | {
                        readonly kind: "target_takes_damage";
                      }
                    | {
                        readonly kind: "caster_recasts_spell";
                      }
                    | {
                        readonly kind: "caster_drops_to_0_hp";
                      }
                    | {
                        readonly kind: "attached_bond_exceeds_range";
                      }
                    | {
                        readonly kind: "spell_cast_again_on_connected_creature";
                      }
                    | {
                        readonly kind: "area_dispersed_by_strong_wind";
                      }
                    | {
                        readonly kind: "caster_lets_go_of_attached_weapon";
                      }
                  >;
                  readonly permanentAfter?: {
                    readonly kind: "repeated_casts";
                    readonly cadence: "daily";
                    readonly count: number;
                    readonly target: "same_target";
                    readonly endsOn: readonly ["dispel", ..."dispel"[]];
                  };
                }
              | {
                  readonly kind: "permanent";
                  readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    "dispel" | "damage"
                  >;
                }
            ),
          unknown,
          never,
          never
        >;
        readonly components: Schema.Struct<{
          readonly verbal: Schema.Boolean;
          readonly somatic: Schema.Boolean;
          readonly hasMaterial: Schema.Boolean;
          readonly hasPricedOrConsumedMaterial: Schema.Boolean;
        }>;
        readonly twinnedTargetCount: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly base: Schema.Finite;
              readonly baseLevel: Schema.Finite;
            }>,
            Schema.Null,
          ]
        >;
        readonly castingSource: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly tag: Schema.Literal<"classSpellcasting">;
              readonly className: Schema.Literals<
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
              readonly abilityModifier: Schema.brand<
                Schema.Number,
                "AbilityModifier"
              >;
            }>,
            Schema.Struct<{
              readonly tag: Schema.Literal<"spellAccess">;
              readonly spellAccessRef: Schema.brand<
                Schema.Trimmed,
                "BattleSpellAccessExecutionRef"
              >;
              readonly abilityModifier: Schema.brand<
                Schema.Number,
                "AbilityModifier"
              >;
            }>,
          ]
        >;
        readonly level: Schema.refine<
          LeveledDefinitionLevel,
          Schema.Literals<readonly [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]>
        >;
      }>;
      readonly access: Schema.Struct<{
        readonly tag: Schema.Literal<"prepared">;
      }>;
      readonly resource: Schema.Struct<{
        readonly tag: Schema.Literal<"spellSlot">;
        readonly slotLevel: Schema.brand<Schema.Number, "SpellSlotLevel">;
      }>;
    }>,
    Schema.Struct<{
      readonly spellRuleFacts: Schema.Struct<{
        readonly school: Schema.Literals<
          readonly [
            "abjuration",
            "conjuration",
            "divination",
            "enchantment",
            "evocation",
            "illusion",
            "necromancy",
            "transmutation",
          ]
        >;
        readonly range: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"self">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"touch">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"unlimited">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"point">;
              readonly feet: Schema.Union<
                readonly [
                  Schema.brand<Schema.Number, "DistanceFeet">,
                  Schema.Codec<
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "character";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"CharacterLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "class";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"ClassLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "proficiency_bonus";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: (2 | 3 | 4 | 5 | 6) &
                            import("effect/Brand").Brand<"ProficiencyBonus">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "slot";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "subclass";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"ClassLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      },
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "character";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "class";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "proficiency_bonus";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: 2 | 3 | 4 | 5 | 6;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "slot";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "subclass";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      },
                    never,
                    never
                  >,
                ]
              >;
            }>,
          ]
        >;
        readonly duration: Schema.Codec<
          | {
              readonly kind: "slot_tiered";
              readonly base:
                | {
                    readonly kind: "instantaneous";
                  }
                | {
                    readonly kind: "concentration";
                    readonly upTo: {
                      readonly unit: "day" | "hour" | "minute" | "round";
                      readonly amount: number;
                      readonly upcastTiers?: readonly [
                        {
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        },
                        ...{
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        }[],
                      ];
                    };
                    readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      | {
                          readonly kind: "target_makes_attack_roll";
                        }
                      | {
                          readonly kind: "target_deals_damage";
                        }
                      | {
                          readonly kind: "target_casts_spell";
                        }
                      | {
                          readonly kind: "target_dons_armor";
                        }
                      | {
                          readonly kind: "target_damaged_by_caster_or_ally";
                        }
                      | {
                          readonly kind: "target_takes_damage";
                        }
                      | {
                          readonly kind: "caster_recasts_spell";
                        }
                      | {
                          readonly kind: "caster_drops_to_0_hp";
                        }
                      | {
                          readonly kind: "attached_bond_exceeds_range";
                        }
                      | {
                          readonly kind: "spell_cast_again_on_connected_creature";
                        }
                      | {
                          readonly kind: "area_dispersed_by_strong_wind";
                        }
                      | {
                          readonly kind: "caster_lets_go_of_attached_weapon";
                        }
                    >;
                    readonly permanentIfMaintainedFull?: true;
                  }
                | {
                    readonly kind: "timed";
                    readonly value: {
                      readonly unit: "day" | "hour" | "minute" | "round";
                      readonly amount: number;
                      readonly upcastTiers?: readonly [
                        {
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        },
                        ...{
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        }[],
                      ];
                    };
                    readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      | {
                          readonly kind: "target_makes_attack_roll";
                        }
                      | {
                          readonly kind: "target_deals_damage";
                        }
                      | {
                          readonly kind: "target_casts_spell";
                        }
                      | {
                          readonly kind: "target_dons_armor";
                        }
                      | {
                          readonly kind: "target_damaged_by_caster_or_ally";
                        }
                      | {
                          readonly kind: "target_takes_damage";
                        }
                      | {
                          readonly kind: "caster_recasts_spell";
                        }
                      | {
                          readonly kind: "caster_drops_to_0_hp";
                        }
                      | {
                          readonly kind: "attached_bond_exceeds_range";
                        }
                      | {
                          readonly kind: "spell_cast_again_on_connected_creature";
                        }
                      | {
                          readonly kind: "area_dispersed_by_strong_wind";
                        }
                      | {
                          readonly kind: "caster_lets_go_of_attached_weapon";
                        }
                    >;
                    readonly permanentAfter?: {
                      readonly kind: "repeated_casts";
                      readonly cadence: "daily";
                      readonly count: number;
                      readonly target: "same_target";
                      readonly endsOn: readonly ["dispel", ..."dispel"[]];
                    };
                  }
                | {
                    readonly kind: "permanent";
                    readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      "dispel" | "damage"
                    >;
                  };
              readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                readonly atSlot: number &
                  import("effect/Brand").Brand<"SpellSlotLevel">;
                readonly duration:
                  | {
                      readonly kind: "instantaneous";
                    }
                  | {
                      readonly kind: "concentration";
                      readonly upTo: {
                        readonly unit: "day" | "hour" | "minute" | "round";
                        readonly amount: number;
                        readonly upcastTiers?: readonly [
                          {
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          },
                          ...{
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          }[],
                        ];
                      };
                      readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        | {
                            readonly kind: "target_makes_attack_roll";
                          }
                        | {
                            readonly kind: "target_deals_damage";
                          }
                        | {
                            readonly kind: "target_casts_spell";
                          }
                        | {
                            readonly kind: "target_dons_armor";
                          }
                        | {
                            readonly kind: "target_damaged_by_caster_or_ally";
                          }
                        | {
                            readonly kind: "target_takes_damage";
                          }
                        | {
                            readonly kind: "caster_recasts_spell";
                          }
                        | {
                            readonly kind: "caster_drops_to_0_hp";
                          }
                        | {
                            readonly kind: "attached_bond_exceeds_range";
                          }
                        | {
                            readonly kind: "spell_cast_again_on_connected_creature";
                          }
                        | {
                            readonly kind: "area_dispersed_by_strong_wind";
                          }
                        | {
                            readonly kind: "caster_lets_go_of_attached_weapon";
                          }
                      >;
                      readonly permanentIfMaintainedFull?: true;
                    }
                  | {
                      readonly kind: "timed";
                      readonly value: {
                        readonly unit: "day" | "hour" | "minute" | "round";
                        readonly amount: number;
                        readonly upcastTiers?: readonly [
                          {
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          },
                          ...{
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          }[],
                        ];
                      };
                      readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        | {
                            readonly kind: "target_makes_attack_roll";
                          }
                        | {
                            readonly kind: "target_deals_damage";
                          }
                        | {
                            readonly kind: "target_casts_spell";
                          }
                        | {
                            readonly kind: "target_dons_armor";
                          }
                        | {
                            readonly kind: "target_damaged_by_caster_or_ally";
                          }
                        | {
                            readonly kind: "target_takes_damage";
                          }
                        | {
                            readonly kind: "caster_recasts_spell";
                          }
                        | {
                            readonly kind: "caster_drops_to_0_hp";
                          }
                        | {
                            readonly kind: "attached_bond_exceeds_range";
                          }
                        | {
                            readonly kind: "spell_cast_again_on_connected_creature";
                          }
                        | {
                            readonly kind: "area_dispersed_by_strong_wind";
                          }
                        | {
                            readonly kind: "caster_lets_go_of_attached_weapon";
                          }
                      >;
                      readonly permanentAfter?: {
                        readonly kind: "repeated_casts";
                        readonly cadence: "daily";
                        readonly count: number;
                        readonly target: "same_target";
                        readonly endsOn: readonly ["dispel", ..."dispel"[]];
                      };
                    }
                  | {
                      readonly kind: "permanent";
                      readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        "dispel" | "damage"
                      >;
                    };
              }>;
            }
          | (
              | {
                  readonly kind: "instantaneous";
                }
              | {
                  readonly kind: "concentration";
                  readonly upTo: {
                    readonly unit: "day" | "hour" | "minute" | "round";
                    readonly amount: number;
                    readonly upcastTiers?: readonly [
                      {
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      },
                      ...{
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      }[],
                    ];
                  };
                  readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    | {
                        readonly kind: "target_makes_attack_roll";
                      }
                    | {
                        readonly kind: "target_deals_damage";
                      }
                    | {
                        readonly kind: "target_casts_spell";
                      }
                    | {
                        readonly kind: "target_dons_armor";
                      }
                    | {
                        readonly kind: "target_damaged_by_caster_or_ally";
                      }
                    | {
                        readonly kind: "target_takes_damage";
                      }
                    | {
                        readonly kind: "caster_recasts_spell";
                      }
                    | {
                        readonly kind: "caster_drops_to_0_hp";
                      }
                    | {
                        readonly kind: "attached_bond_exceeds_range";
                      }
                    | {
                        readonly kind: "spell_cast_again_on_connected_creature";
                      }
                    | {
                        readonly kind: "area_dispersed_by_strong_wind";
                      }
                    | {
                        readonly kind: "caster_lets_go_of_attached_weapon";
                      }
                  >;
                  readonly permanentIfMaintainedFull?: true;
                }
              | {
                  readonly kind: "timed";
                  readonly value: {
                    readonly unit: "day" | "hour" | "minute" | "round";
                    readonly amount: number;
                    readonly upcastTiers?: readonly [
                      {
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      },
                      ...{
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      }[],
                    ];
                  };
                  readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    | {
                        readonly kind: "target_makes_attack_roll";
                      }
                    | {
                        readonly kind: "target_deals_damage";
                      }
                    | {
                        readonly kind: "target_casts_spell";
                      }
                    | {
                        readonly kind: "target_dons_armor";
                      }
                    | {
                        readonly kind: "target_damaged_by_caster_or_ally";
                      }
                    | {
                        readonly kind: "target_takes_damage";
                      }
                    | {
                        readonly kind: "caster_recasts_spell";
                      }
                    | {
                        readonly kind: "caster_drops_to_0_hp";
                      }
                    | {
                        readonly kind: "attached_bond_exceeds_range";
                      }
                    | {
                        readonly kind: "spell_cast_again_on_connected_creature";
                      }
                    | {
                        readonly kind: "area_dispersed_by_strong_wind";
                      }
                    | {
                        readonly kind: "caster_lets_go_of_attached_weapon";
                      }
                  >;
                  readonly permanentAfter?: {
                    readonly kind: "repeated_casts";
                    readonly cadence: "daily";
                    readonly count: number;
                    readonly target: "same_target";
                    readonly endsOn: readonly ["dispel", ..."dispel"[]];
                  };
                }
              | {
                  readonly kind: "permanent";
                  readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    "dispel" | "damage"
                  >;
                }
            ),
          unknown,
          never,
          never
        >;
        readonly components: Schema.Struct<{
          readonly verbal: Schema.Boolean;
          readonly somatic: Schema.Boolean;
          readonly hasMaterial: Schema.Boolean;
          readonly hasPricedOrConsumedMaterial: Schema.Boolean;
        }>;
        readonly twinnedTargetCount: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly base: Schema.Finite;
              readonly baseLevel: Schema.Finite;
            }>,
            Schema.Null,
          ]
        >;
        readonly castingSource: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly tag: Schema.Literal<"classSpellcasting">;
              readonly className: Schema.Literals<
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
              readonly abilityModifier: Schema.brand<
                Schema.Number,
                "AbilityModifier"
              >;
            }>,
            Schema.Struct<{
              readonly tag: Schema.Literal<"spellAccess">;
              readonly spellAccessRef: Schema.brand<
                Schema.Trimmed,
                "BattleSpellAccessExecutionRef"
              >;
              readonly abilityModifier: Schema.brand<
                Schema.Number,
                "AbilityModifier"
              >;
            }>,
          ]
        >;
        readonly level: Schema.refine<
          LeveledDefinitionLevel,
          Schema.Literals<readonly [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]>
        >;
      }>;
      readonly access: Schema.Struct<{
        readonly tag: Schema.Literal<"prepared">;
      }>;
      readonly resource: Schema.Struct<{
        readonly tag: Schema.Literal<"spellAccessFreeCast">;
        readonly castLevel: Schema.brand<Schema.Number, "SpellSlotLevel">;
        readonly resourcePoolRef: Schema.brand<
          Schema.Trimmed,
          "BattleResourcePoolExecutionRef"
        >;
      }>;
    }>,
    Schema.Struct<{
      readonly spellRuleFacts: Schema.Struct<{
        readonly level: Schema.Literals<
          readonly [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
        >;
        readonly school: Schema.Literals<
          readonly [
            "abjuration",
            "conjuration",
            "divination",
            "enchantment",
            "evocation",
            "illusion",
            "necromancy",
            "transmutation",
          ]
        >;
        readonly range: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"self">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"touch">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"unlimited">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"point">;
              readonly feet: Schema.Union<
                readonly [
                  Schema.brand<Schema.Number, "DistanceFeet">,
                  Schema.Codec<
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "character";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"CharacterLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "class";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"ClassLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "proficiency_bonus";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: (2 | 3 | 4 | 5 | 6) &
                            import("effect/Brand").Brand<"ProficiencyBonus">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "slot";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "subclass";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"ClassLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      },
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "character";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "class";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "proficiency_bonus";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: 2 | 3 | 4 | 5 | 6;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "slot";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "subclass";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      },
                    never,
                    never
                  >,
                ]
              >;
            }>,
          ]
        >;
        readonly duration: Schema.Codec<
          | {
              readonly kind: "slot_tiered";
              readonly base:
                | {
                    readonly kind: "instantaneous";
                  }
                | {
                    readonly kind: "concentration";
                    readonly upTo: {
                      readonly unit: "day" | "hour" | "minute" | "round";
                      readonly amount: number;
                      readonly upcastTiers?: readonly [
                        {
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        },
                        ...{
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        }[],
                      ];
                    };
                    readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      | {
                          readonly kind: "target_makes_attack_roll";
                        }
                      | {
                          readonly kind: "target_deals_damage";
                        }
                      | {
                          readonly kind: "target_casts_spell";
                        }
                      | {
                          readonly kind: "target_dons_armor";
                        }
                      | {
                          readonly kind: "target_damaged_by_caster_or_ally";
                        }
                      | {
                          readonly kind: "target_takes_damage";
                        }
                      | {
                          readonly kind: "caster_recasts_spell";
                        }
                      | {
                          readonly kind: "caster_drops_to_0_hp";
                        }
                      | {
                          readonly kind: "attached_bond_exceeds_range";
                        }
                      | {
                          readonly kind: "spell_cast_again_on_connected_creature";
                        }
                      | {
                          readonly kind: "area_dispersed_by_strong_wind";
                        }
                      | {
                          readonly kind: "caster_lets_go_of_attached_weapon";
                        }
                    >;
                    readonly permanentIfMaintainedFull?: true;
                  }
                | {
                    readonly kind: "timed";
                    readonly value: {
                      readonly unit: "day" | "hour" | "minute" | "round";
                      readonly amount: number;
                      readonly upcastTiers?: readonly [
                        {
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        },
                        ...{
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        }[],
                      ];
                    };
                    readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      | {
                          readonly kind: "target_makes_attack_roll";
                        }
                      | {
                          readonly kind: "target_deals_damage";
                        }
                      | {
                          readonly kind: "target_casts_spell";
                        }
                      | {
                          readonly kind: "target_dons_armor";
                        }
                      | {
                          readonly kind: "target_damaged_by_caster_or_ally";
                        }
                      | {
                          readonly kind: "target_takes_damage";
                        }
                      | {
                          readonly kind: "caster_recasts_spell";
                        }
                      | {
                          readonly kind: "caster_drops_to_0_hp";
                        }
                      | {
                          readonly kind: "attached_bond_exceeds_range";
                        }
                      | {
                          readonly kind: "spell_cast_again_on_connected_creature";
                        }
                      | {
                          readonly kind: "area_dispersed_by_strong_wind";
                        }
                      | {
                          readonly kind: "caster_lets_go_of_attached_weapon";
                        }
                    >;
                    readonly permanentAfter?: {
                      readonly kind: "repeated_casts";
                      readonly cadence: "daily";
                      readonly count: number;
                      readonly target: "same_target";
                      readonly endsOn: readonly ["dispel", ..."dispel"[]];
                    };
                  }
                | {
                    readonly kind: "permanent";
                    readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      "dispel" | "damage"
                    >;
                  };
              readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                readonly atSlot: number &
                  import("effect/Brand").Brand<"SpellSlotLevel">;
                readonly duration:
                  | {
                      readonly kind: "instantaneous";
                    }
                  | {
                      readonly kind: "concentration";
                      readonly upTo: {
                        readonly unit: "day" | "hour" | "minute" | "round";
                        readonly amount: number;
                        readonly upcastTiers?: readonly [
                          {
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          },
                          ...{
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          }[],
                        ];
                      };
                      readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        | {
                            readonly kind: "target_makes_attack_roll";
                          }
                        | {
                            readonly kind: "target_deals_damage";
                          }
                        | {
                            readonly kind: "target_casts_spell";
                          }
                        | {
                            readonly kind: "target_dons_armor";
                          }
                        | {
                            readonly kind: "target_damaged_by_caster_or_ally";
                          }
                        | {
                            readonly kind: "target_takes_damage";
                          }
                        | {
                            readonly kind: "caster_recasts_spell";
                          }
                        | {
                            readonly kind: "caster_drops_to_0_hp";
                          }
                        | {
                            readonly kind: "attached_bond_exceeds_range";
                          }
                        | {
                            readonly kind: "spell_cast_again_on_connected_creature";
                          }
                        | {
                            readonly kind: "area_dispersed_by_strong_wind";
                          }
                        | {
                            readonly kind: "caster_lets_go_of_attached_weapon";
                          }
                      >;
                      readonly permanentIfMaintainedFull?: true;
                    }
                  | {
                      readonly kind: "timed";
                      readonly value: {
                        readonly unit: "day" | "hour" | "minute" | "round";
                        readonly amount: number;
                        readonly upcastTiers?: readonly [
                          {
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          },
                          ...{
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          }[],
                        ];
                      };
                      readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        | {
                            readonly kind: "target_makes_attack_roll";
                          }
                        | {
                            readonly kind: "target_deals_damage";
                          }
                        | {
                            readonly kind: "target_casts_spell";
                          }
                        | {
                            readonly kind: "target_dons_armor";
                          }
                        | {
                            readonly kind: "target_damaged_by_caster_or_ally";
                          }
                        | {
                            readonly kind: "target_takes_damage";
                          }
                        | {
                            readonly kind: "caster_recasts_spell";
                          }
                        | {
                            readonly kind: "caster_drops_to_0_hp";
                          }
                        | {
                            readonly kind: "attached_bond_exceeds_range";
                          }
                        | {
                            readonly kind: "spell_cast_again_on_connected_creature";
                          }
                        | {
                            readonly kind: "area_dispersed_by_strong_wind";
                          }
                        | {
                            readonly kind: "caster_lets_go_of_attached_weapon";
                          }
                      >;
                      readonly permanentAfter?: {
                        readonly kind: "repeated_casts";
                        readonly cadence: "daily";
                        readonly count: number;
                        readonly target: "same_target";
                        readonly endsOn: readonly ["dispel", ..."dispel"[]];
                      };
                    }
                  | {
                      readonly kind: "permanent";
                      readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        "dispel" | "damage"
                      >;
                    };
              }>;
            }
          | (
              | {
                  readonly kind: "instantaneous";
                }
              | {
                  readonly kind: "concentration";
                  readonly upTo: {
                    readonly unit: "day" | "hour" | "minute" | "round";
                    readonly amount: number;
                    readonly upcastTiers?: readonly [
                      {
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      },
                      ...{
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      }[],
                    ];
                  };
                  readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    | {
                        readonly kind: "target_makes_attack_roll";
                      }
                    | {
                        readonly kind: "target_deals_damage";
                      }
                    | {
                        readonly kind: "target_casts_spell";
                      }
                    | {
                        readonly kind: "target_dons_armor";
                      }
                    | {
                        readonly kind: "target_damaged_by_caster_or_ally";
                      }
                    | {
                        readonly kind: "target_takes_damage";
                      }
                    | {
                        readonly kind: "caster_recasts_spell";
                      }
                    | {
                        readonly kind: "caster_drops_to_0_hp";
                      }
                    | {
                        readonly kind: "attached_bond_exceeds_range";
                      }
                    | {
                        readonly kind: "spell_cast_again_on_connected_creature";
                      }
                    | {
                        readonly kind: "area_dispersed_by_strong_wind";
                      }
                    | {
                        readonly kind: "caster_lets_go_of_attached_weapon";
                      }
                  >;
                  readonly permanentIfMaintainedFull?: true;
                }
              | {
                  readonly kind: "timed";
                  readonly value: {
                    readonly unit: "day" | "hour" | "minute" | "round";
                    readonly amount: number;
                    readonly upcastTiers?: readonly [
                      {
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      },
                      ...{
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      }[],
                    ];
                  };
                  readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    | {
                        readonly kind: "target_makes_attack_roll";
                      }
                    | {
                        readonly kind: "target_deals_damage";
                      }
                    | {
                        readonly kind: "target_casts_spell";
                      }
                    | {
                        readonly kind: "target_dons_armor";
                      }
                    | {
                        readonly kind: "target_damaged_by_caster_or_ally";
                      }
                    | {
                        readonly kind: "target_takes_damage";
                      }
                    | {
                        readonly kind: "caster_recasts_spell";
                      }
                    | {
                        readonly kind: "caster_drops_to_0_hp";
                      }
                    | {
                        readonly kind: "attached_bond_exceeds_range";
                      }
                    | {
                        readonly kind: "spell_cast_again_on_connected_creature";
                      }
                    | {
                        readonly kind: "area_dispersed_by_strong_wind";
                      }
                    | {
                        readonly kind: "caster_lets_go_of_attached_weapon";
                      }
                  >;
                  readonly permanentAfter?: {
                    readonly kind: "repeated_casts";
                    readonly cadence: "daily";
                    readonly count: number;
                    readonly target: "same_target";
                    readonly endsOn: readonly ["dispel", ..."dispel"[]];
                  };
                }
              | {
                  readonly kind: "permanent";
                  readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    "dispel" | "damage"
                  >;
                }
            ),
          unknown,
          never,
          never
        >;
        readonly components: Schema.Struct<{
          readonly verbal: Schema.Boolean;
          readonly somatic: Schema.Boolean;
          readonly hasMaterial: Schema.Boolean;
          readonly hasPricedOrConsumedMaterial: Schema.Boolean;
        }>;
        readonly twinnedTargetCount: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly base: Schema.Finite;
              readonly baseLevel: Schema.Finite;
            }>,
            Schema.Null,
          ]
        >;
        readonly castingSource: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly tag: Schema.Literal<"classSpellcasting">;
              readonly className: Schema.Literals<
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
              readonly abilityModifier: Schema.brand<
                Schema.Number,
                "AbilityModifier"
              >;
            }>,
            Schema.Struct<{
              readonly tag: Schema.Literal<"spellAccess">;
              readonly spellAccessRef: Schema.brand<
                Schema.Trimmed,
                "BattleSpellAccessExecutionRef"
              >;
              readonly abilityModifier: Schema.brand<
                Schema.Number,
                "AbilityModifier"
              >;
            }>,
          ]
        >;
      }>;
      readonly access: Schema.Struct<{
        readonly tag: Schema.Literal<"armorOfShadows">;
      }>;
      readonly resource: Schema.Struct<{
        readonly tag: Schema.Literal<"none">;
      }>;
    }>,
    Schema.Struct<{
      readonly spellRuleFacts: Schema.Struct<{
        readonly school: Schema.Literals<
          readonly [
            "abjuration",
            "conjuration",
            "divination",
            "enchantment",
            "evocation",
            "illusion",
            "necromancy",
            "transmutation",
          ]
        >;
        readonly range: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"self">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"touch">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"unlimited">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"point">;
              readonly feet: Schema.Union<
                readonly [
                  Schema.brand<Schema.Number, "DistanceFeet">,
                  Schema.Codec<
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "character";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"CharacterLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "class";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"ClassLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "proficiency_bonus";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: (2 | 3 | 4 | 5 | 6) &
                            import("effect/Brand").Brand<"ProficiencyBonus">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "slot";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "subclass";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"ClassLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      },
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "character";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "class";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "proficiency_bonus";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: 2 | 3 | 4 | 5 | 6;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "slot";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "subclass";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      },
                    never,
                    never
                  >,
                ]
              >;
            }>,
          ]
        >;
        readonly duration: Schema.Codec<
          | {
              readonly kind: "slot_tiered";
              readonly base:
                | {
                    readonly kind: "instantaneous";
                  }
                | {
                    readonly kind: "concentration";
                    readonly upTo: {
                      readonly unit: "day" | "hour" | "minute" | "round";
                      readonly amount: number;
                      readonly upcastTiers?: readonly [
                        {
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        },
                        ...{
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        }[],
                      ];
                    };
                    readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      | {
                          readonly kind: "target_makes_attack_roll";
                        }
                      | {
                          readonly kind: "target_deals_damage";
                        }
                      | {
                          readonly kind: "target_casts_spell";
                        }
                      | {
                          readonly kind: "target_dons_armor";
                        }
                      | {
                          readonly kind: "target_damaged_by_caster_or_ally";
                        }
                      | {
                          readonly kind: "target_takes_damage";
                        }
                      | {
                          readonly kind: "caster_recasts_spell";
                        }
                      | {
                          readonly kind: "caster_drops_to_0_hp";
                        }
                      | {
                          readonly kind: "attached_bond_exceeds_range";
                        }
                      | {
                          readonly kind: "spell_cast_again_on_connected_creature";
                        }
                      | {
                          readonly kind: "area_dispersed_by_strong_wind";
                        }
                      | {
                          readonly kind: "caster_lets_go_of_attached_weapon";
                        }
                    >;
                    readonly permanentIfMaintainedFull?: true;
                  }
                | {
                    readonly kind: "timed";
                    readonly value: {
                      readonly unit: "day" | "hour" | "minute" | "round";
                      readonly amount: number;
                      readonly upcastTiers?: readonly [
                        {
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        },
                        ...{
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        }[],
                      ];
                    };
                    readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      | {
                          readonly kind: "target_makes_attack_roll";
                        }
                      | {
                          readonly kind: "target_deals_damage";
                        }
                      | {
                          readonly kind: "target_casts_spell";
                        }
                      | {
                          readonly kind: "target_dons_armor";
                        }
                      | {
                          readonly kind: "target_damaged_by_caster_or_ally";
                        }
                      | {
                          readonly kind: "target_takes_damage";
                        }
                      | {
                          readonly kind: "caster_recasts_spell";
                        }
                      | {
                          readonly kind: "caster_drops_to_0_hp";
                        }
                      | {
                          readonly kind: "attached_bond_exceeds_range";
                        }
                      | {
                          readonly kind: "spell_cast_again_on_connected_creature";
                        }
                      | {
                          readonly kind: "area_dispersed_by_strong_wind";
                        }
                      | {
                          readonly kind: "caster_lets_go_of_attached_weapon";
                        }
                    >;
                    readonly permanentAfter?: {
                      readonly kind: "repeated_casts";
                      readonly cadence: "daily";
                      readonly count: number;
                      readonly target: "same_target";
                      readonly endsOn: readonly ["dispel", ..."dispel"[]];
                    };
                  }
                | {
                    readonly kind: "permanent";
                    readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      "dispel" | "damage"
                    >;
                  };
              readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                readonly atSlot: number &
                  import("effect/Brand").Brand<"SpellSlotLevel">;
                readonly duration:
                  | {
                      readonly kind: "instantaneous";
                    }
                  | {
                      readonly kind: "concentration";
                      readonly upTo: {
                        readonly unit: "day" | "hour" | "minute" | "round";
                        readonly amount: number;
                        readonly upcastTiers?: readonly [
                          {
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          },
                          ...{
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          }[],
                        ];
                      };
                      readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        | {
                            readonly kind: "target_makes_attack_roll";
                          }
                        | {
                            readonly kind: "target_deals_damage";
                          }
                        | {
                            readonly kind: "target_casts_spell";
                          }
                        | {
                            readonly kind: "target_dons_armor";
                          }
                        | {
                            readonly kind: "target_damaged_by_caster_or_ally";
                          }
                        | {
                            readonly kind: "target_takes_damage";
                          }
                        | {
                            readonly kind: "caster_recasts_spell";
                          }
                        | {
                            readonly kind: "caster_drops_to_0_hp";
                          }
                        | {
                            readonly kind: "attached_bond_exceeds_range";
                          }
                        | {
                            readonly kind: "spell_cast_again_on_connected_creature";
                          }
                        | {
                            readonly kind: "area_dispersed_by_strong_wind";
                          }
                        | {
                            readonly kind: "caster_lets_go_of_attached_weapon";
                          }
                      >;
                      readonly permanentIfMaintainedFull?: true;
                    }
                  | {
                      readonly kind: "timed";
                      readonly value: {
                        readonly unit: "day" | "hour" | "minute" | "round";
                        readonly amount: number;
                        readonly upcastTiers?: readonly [
                          {
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          },
                          ...{
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          }[],
                        ];
                      };
                      readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        | {
                            readonly kind: "target_makes_attack_roll";
                          }
                        | {
                            readonly kind: "target_deals_damage";
                          }
                        | {
                            readonly kind: "target_casts_spell";
                          }
                        | {
                            readonly kind: "target_dons_armor";
                          }
                        | {
                            readonly kind: "target_damaged_by_caster_or_ally";
                          }
                        | {
                            readonly kind: "target_takes_damage";
                          }
                        | {
                            readonly kind: "caster_recasts_spell";
                          }
                        | {
                            readonly kind: "caster_drops_to_0_hp";
                          }
                        | {
                            readonly kind: "attached_bond_exceeds_range";
                          }
                        | {
                            readonly kind: "spell_cast_again_on_connected_creature";
                          }
                        | {
                            readonly kind: "area_dispersed_by_strong_wind";
                          }
                        | {
                            readonly kind: "caster_lets_go_of_attached_weapon";
                          }
                      >;
                      readonly permanentAfter?: {
                        readonly kind: "repeated_casts";
                        readonly cadence: "daily";
                        readonly count: number;
                        readonly target: "same_target";
                        readonly endsOn: readonly ["dispel", ..."dispel"[]];
                      };
                    }
                  | {
                      readonly kind: "permanent";
                      readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        "dispel" | "damage"
                      >;
                    };
              }>;
            }
          | (
              | {
                  readonly kind: "instantaneous";
                }
              | {
                  readonly kind: "concentration";
                  readonly upTo: {
                    readonly unit: "day" | "hour" | "minute" | "round";
                    readonly amount: number;
                    readonly upcastTiers?: readonly [
                      {
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      },
                      ...{
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      }[],
                    ];
                  };
                  readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    | {
                        readonly kind: "target_makes_attack_roll";
                      }
                    | {
                        readonly kind: "target_deals_damage";
                      }
                    | {
                        readonly kind: "target_casts_spell";
                      }
                    | {
                        readonly kind: "target_dons_armor";
                      }
                    | {
                        readonly kind: "target_damaged_by_caster_or_ally";
                      }
                    | {
                        readonly kind: "target_takes_damage";
                      }
                    | {
                        readonly kind: "caster_recasts_spell";
                      }
                    | {
                        readonly kind: "caster_drops_to_0_hp";
                      }
                    | {
                        readonly kind: "attached_bond_exceeds_range";
                      }
                    | {
                        readonly kind: "spell_cast_again_on_connected_creature";
                      }
                    | {
                        readonly kind: "area_dispersed_by_strong_wind";
                      }
                    | {
                        readonly kind: "caster_lets_go_of_attached_weapon";
                      }
                  >;
                  readonly permanentIfMaintainedFull?: true;
                }
              | {
                  readonly kind: "timed";
                  readonly value: {
                    readonly unit: "day" | "hour" | "minute" | "round";
                    readonly amount: number;
                    readonly upcastTiers?: readonly [
                      {
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      },
                      ...{
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      }[],
                    ];
                  };
                  readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    | {
                        readonly kind: "target_makes_attack_roll";
                      }
                    | {
                        readonly kind: "target_deals_damage";
                      }
                    | {
                        readonly kind: "target_casts_spell";
                      }
                    | {
                        readonly kind: "target_dons_armor";
                      }
                    | {
                        readonly kind: "target_damaged_by_caster_or_ally";
                      }
                    | {
                        readonly kind: "target_takes_damage";
                      }
                    | {
                        readonly kind: "caster_recasts_spell";
                      }
                    | {
                        readonly kind: "caster_drops_to_0_hp";
                      }
                    | {
                        readonly kind: "attached_bond_exceeds_range";
                      }
                    | {
                        readonly kind: "spell_cast_again_on_connected_creature";
                      }
                    | {
                        readonly kind: "area_dispersed_by_strong_wind";
                      }
                    | {
                        readonly kind: "caster_lets_go_of_attached_weapon";
                      }
                  >;
                  readonly permanentAfter?: {
                    readonly kind: "repeated_casts";
                    readonly cadence: "daily";
                    readonly count: number;
                    readonly target: "same_target";
                    readonly endsOn: readonly ["dispel", ..."dispel"[]];
                  };
                }
              | {
                  readonly kind: "permanent";
                  readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    "dispel" | "damage"
                  >;
                }
            ),
          unknown,
          never,
          never
        >;
        readonly components: Schema.Struct<{
          readonly verbal: Schema.Boolean;
          readonly somatic: Schema.Boolean;
          readonly hasMaterial: Schema.Boolean;
          readonly hasPricedOrConsumedMaterial: Schema.Boolean;
        }>;
        readonly twinnedTargetCount: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly base: Schema.Finite;
              readonly baseLevel: Schema.Finite;
            }>,
            Schema.Null,
          ]
        >;
        readonly castingSource: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly tag: Schema.Literal<"statBlock">;
              readonly invocationRef: Schema.Struct<{
                readonly procedureRef: Schema.brand<
                  Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
                  "BattleStatBlockProcedureExecutionRef"
                >;
                readonly groupOrdinal: Schema.brand<
                  Schema.Number,
                  "StatBlockSpellcastingGroupOrdinal"
                >;
                readonly invocationOrdinal: Schema.brand<
                  Schema.Number,
                  "StatBlockSpellcastingInvocationOrdinal"
                >;
              }>;
              readonly abilityModifier: Schema.brand<
                Schema.Number,
                "AbilityModifier"
              >;
              readonly spellSaveDc: Schema.OptionFromNullOr<
                Schema.brand<Schema.Number, "DifficultyClass">
              >;
              readonly spellAttackBonus: Schema.OptionFromNullOr<
                Schema.brand<Schema.Number, "AttackBonus">
              >;
              readonly castingTime: Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"action">;
                    readonly ritual: Schema.optionalKey<Schema.Literal<true>>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"bonus_action">;
                    readonly trigger: Schema.optionalKey<
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"attack_outcome">;
                        readonly on: Schema.Literal<"attack_hit">;
                        readonly filter: Schema.optionalKey<
                          typeof import("@dnd/surface/surface/schema-attack-outcome.ts").AttackOutcomeFilter
                        >;
                      }>
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"reaction">;
                    readonly trigger: Schema.Codec<
                      | {
                          readonly kind: typeof import("@dnd/surface/surface/surface-vocabulary.ts").SURFACE_REACTION_TRIGGER_ANY_OF;
                          readonly triggers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                            import("@dnd/surface/surface/surface-vocabulary.ts").SurfaceReactionTrigger<
                              string & import("effect/Brand").Brand<"UnitId">,
                              number
                            >
                          >;
                        }
                      | import("@dnd/surface/surface/surface-vocabulary.ts").SurfaceReactionTriggerMember<
                          string & import("effect/Brand").Brand<"UnitId">,
                          number
                        >,
                      unknown,
                      never,
                      never
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"minutes">;
                    readonly amount: Schema.Number;
                    readonly ritual: Schema.Boolean;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"hours">;
                    readonly amount: Schema.Number;
                    readonly ritual: Schema.Boolean;
                  }>,
                ]
              >;
              readonly actionCost: Schema.Literal<"magicAction">;
            }>,
            Schema.Struct<{
              readonly tag: Schema.Literal<"statBlock">;
              readonly invocationRef: Schema.Struct<{
                readonly procedureRef: Schema.brand<
                  Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
                  "BattleStatBlockProcedureExecutionRef"
                >;
                readonly groupOrdinal: Schema.brand<
                  Schema.Number,
                  "StatBlockSpellcastingGroupOrdinal"
                >;
                readonly invocationOrdinal: Schema.brand<
                  Schema.Number,
                  "StatBlockSpellcastingInvocationOrdinal"
                >;
              }>;
              readonly abilityModifier: Schema.brand<
                Schema.Number,
                "AbilityModifier"
              >;
              readonly spellSaveDc: Schema.OptionFromNullOr<
                Schema.brand<Schema.Number, "DifficultyClass">
              >;
              readonly spellAttackBonus: Schema.OptionFromNullOr<
                Schema.brand<Schema.Number, "AttackBonus">
              >;
              readonly castingTime: Schema.refine<
                | {
                    readonly kind: "action";
                    readonly ritual?: true;
                  }
                | {
                    readonly kind: "bonus_action";
                    readonly trigger?: {
                      readonly kind: "attack_outcome";
                      readonly on: "attack_hit";
                      readonly filter?: import("@dnd/surface/surface/schema-attack-outcome.ts").AttackOutcomeFilter;
                    };
                  }
                | {
                    readonly kind: "reaction";
                    readonly trigger:
                      | {
                          readonly kind: typeof import("@dnd/surface/surface/surface-vocabulary.ts").SURFACE_REACTION_TRIGGER_ANY_OF;
                          readonly triggers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                            import("@dnd/surface/surface/surface-vocabulary.ts").SurfaceReactionTrigger<
                              string & import("effect/Brand").Brand<"UnitId">,
                              number
                            >
                          >;
                        }
                      | import("@dnd/surface/surface/surface-vocabulary.ts").SurfaceReactionTriggerMember<
                          string & import("effect/Brand").Brand<"UnitId">,
                          number
                        >;
                  },
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"action">;
                      readonly ritual: Schema.optionalKey<Schema.Literal<true>>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"bonus_action">;
                      readonly trigger: Schema.optionalKey<
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"attack_outcome">;
                          readonly on: Schema.Literal<"attack_hit">;
                          readonly filter: Schema.optionalKey<
                            typeof import("@dnd/surface/surface/schema-attack-outcome.ts").AttackOutcomeFilter
                          >;
                        }>
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"reaction">;
                      readonly trigger: Schema.Codec<
                        | {
                            readonly kind: typeof import("@dnd/surface/surface/surface-vocabulary.ts").SURFACE_REACTION_TRIGGER_ANY_OF;
                            readonly triggers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                              import("@dnd/surface/surface/surface-vocabulary.ts").SurfaceReactionTrigger<
                                string & import("effect/Brand").Brand<"UnitId">,
                                number
                              >
                            >;
                          }
                        | import("@dnd/surface/surface/surface-vocabulary.ts").SurfaceReactionTriggerMember<
                            string & import("effect/Brand").Brand<"UnitId">,
                            number
                          >,
                        unknown,
                        never,
                        never
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"minutes">;
                      readonly amount: Schema.Number;
                      readonly ritual: Schema.Boolean;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"hours">;
                      readonly amount: Schema.Number;
                      readonly ritual: Schema.Boolean;
                    }>,
                  ]
                >
              >;
              readonly actionCost: Schema.Literal<"bonusAction">;
            }>,
          ]
        >;
        readonly level: Schema.Literal<0>;
      }>;
      readonly access: Schema.Struct<{
        readonly tag: Schema.Literal<"statBlockCantrip">;
        readonly invocationRef: Schema.Struct<{
          readonly procedureRef: Schema.brand<
            Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
            "BattleStatBlockProcedureExecutionRef"
          >;
          readonly groupOrdinal: Schema.brand<
            Schema.Number,
            "StatBlockSpellcastingGroupOrdinal"
          >;
          readonly invocationOrdinal: Schema.brand<
            Schema.Number,
            "StatBlockSpellcastingInvocationOrdinal"
          >;
        }>;
      }>;
      readonly resource: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly tag: Schema.Literal<"statBlockAtWill">;
            readonly castLevel: Schema.Literal<0>;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"statBlockLimited">;
            readonly castLevel: Schema.Literal<0>;
            readonly resourcePoolRef: Schema.brand<
              Schema.Trimmed,
              "BattleResourcePoolExecutionRef"
            >;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly spellRuleFacts: Schema.Struct<{
        readonly school: Schema.Literals<
          readonly [
            "abjuration",
            "conjuration",
            "divination",
            "enchantment",
            "evocation",
            "illusion",
            "necromancy",
            "transmutation",
          ]
        >;
        readonly range: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"self">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"touch">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"unlimited">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"point">;
              readonly feet: Schema.Union<
                readonly [
                  Schema.brand<Schema.Number, "DistanceFeet">,
                  Schema.Codec<
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "character";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"CharacterLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "class";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"ClassLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "proficiency_bonus";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: (2 | 3 | 4 | 5 | 6) &
                            import("effect/Brand").Brand<"ProficiencyBonus">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "slot";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "subclass";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"ClassLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      },
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "character";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "class";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "proficiency_bonus";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: 2 | 3 | 4 | 5 | 6;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "slot";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "subclass";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      },
                    never,
                    never
                  >,
                ]
              >;
            }>,
          ]
        >;
        readonly duration: Schema.Codec<
          | {
              readonly kind: "slot_tiered";
              readonly base:
                | {
                    readonly kind: "instantaneous";
                  }
                | {
                    readonly kind: "concentration";
                    readonly upTo: {
                      readonly unit: "day" | "hour" | "minute" | "round";
                      readonly amount: number;
                      readonly upcastTiers?: readonly [
                        {
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        },
                        ...{
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        }[],
                      ];
                    };
                    readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      | {
                          readonly kind: "target_makes_attack_roll";
                        }
                      | {
                          readonly kind: "target_deals_damage";
                        }
                      | {
                          readonly kind: "target_casts_spell";
                        }
                      | {
                          readonly kind: "target_dons_armor";
                        }
                      | {
                          readonly kind: "target_damaged_by_caster_or_ally";
                        }
                      | {
                          readonly kind: "target_takes_damage";
                        }
                      | {
                          readonly kind: "caster_recasts_spell";
                        }
                      | {
                          readonly kind: "caster_drops_to_0_hp";
                        }
                      | {
                          readonly kind: "attached_bond_exceeds_range";
                        }
                      | {
                          readonly kind: "spell_cast_again_on_connected_creature";
                        }
                      | {
                          readonly kind: "area_dispersed_by_strong_wind";
                        }
                      | {
                          readonly kind: "caster_lets_go_of_attached_weapon";
                        }
                    >;
                    readonly permanentIfMaintainedFull?: true;
                  }
                | {
                    readonly kind: "timed";
                    readonly value: {
                      readonly unit: "day" | "hour" | "minute" | "round";
                      readonly amount: number;
                      readonly upcastTiers?: readonly [
                        {
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        },
                        ...{
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        }[],
                      ];
                    };
                    readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      | {
                          readonly kind: "target_makes_attack_roll";
                        }
                      | {
                          readonly kind: "target_deals_damage";
                        }
                      | {
                          readonly kind: "target_casts_spell";
                        }
                      | {
                          readonly kind: "target_dons_armor";
                        }
                      | {
                          readonly kind: "target_damaged_by_caster_or_ally";
                        }
                      | {
                          readonly kind: "target_takes_damage";
                        }
                      | {
                          readonly kind: "caster_recasts_spell";
                        }
                      | {
                          readonly kind: "caster_drops_to_0_hp";
                        }
                      | {
                          readonly kind: "attached_bond_exceeds_range";
                        }
                      | {
                          readonly kind: "spell_cast_again_on_connected_creature";
                        }
                      | {
                          readonly kind: "area_dispersed_by_strong_wind";
                        }
                      | {
                          readonly kind: "caster_lets_go_of_attached_weapon";
                        }
                    >;
                    readonly permanentAfter?: {
                      readonly kind: "repeated_casts";
                      readonly cadence: "daily";
                      readonly count: number;
                      readonly target: "same_target";
                      readonly endsOn: readonly ["dispel", ..."dispel"[]];
                    };
                  }
                | {
                    readonly kind: "permanent";
                    readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      "dispel" | "damage"
                    >;
                  };
              readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                readonly atSlot: number &
                  import("effect/Brand").Brand<"SpellSlotLevel">;
                readonly duration:
                  | {
                      readonly kind: "instantaneous";
                    }
                  | {
                      readonly kind: "concentration";
                      readonly upTo: {
                        readonly unit: "day" | "hour" | "minute" | "round";
                        readonly amount: number;
                        readonly upcastTiers?: readonly [
                          {
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          },
                          ...{
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          }[],
                        ];
                      };
                      readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        | {
                            readonly kind: "target_makes_attack_roll";
                          }
                        | {
                            readonly kind: "target_deals_damage";
                          }
                        | {
                            readonly kind: "target_casts_spell";
                          }
                        | {
                            readonly kind: "target_dons_armor";
                          }
                        | {
                            readonly kind: "target_damaged_by_caster_or_ally";
                          }
                        | {
                            readonly kind: "target_takes_damage";
                          }
                        | {
                            readonly kind: "caster_recasts_spell";
                          }
                        | {
                            readonly kind: "caster_drops_to_0_hp";
                          }
                        | {
                            readonly kind: "attached_bond_exceeds_range";
                          }
                        | {
                            readonly kind: "spell_cast_again_on_connected_creature";
                          }
                        | {
                            readonly kind: "area_dispersed_by_strong_wind";
                          }
                        | {
                            readonly kind: "caster_lets_go_of_attached_weapon";
                          }
                      >;
                      readonly permanentIfMaintainedFull?: true;
                    }
                  | {
                      readonly kind: "timed";
                      readonly value: {
                        readonly unit: "day" | "hour" | "minute" | "round";
                        readonly amount: number;
                        readonly upcastTiers?: readonly [
                          {
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          },
                          ...{
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          }[],
                        ];
                      };
                      readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        | {
                            readonly kind: "target_makes_attack_roll";
                          }
                        | {
                            readonly kind: "target_deals_damage";
                          }
                        | {
                            readonly kind: "target_casts_spell";
                          }
                        | {
                            readonly kind: "target_dons_armor";
                          }
                        | {
                            readonly kind: "target_damaged_by_caster_or_ally";
                          }
                        | {
                            readonly kind: "target_takes_damage";
                          }
                        | {
                            readonly kind: "caster_recasts_spell";
                          }
                        | {
                            readonly kind: "caster_drops_to_0_hp";
                          }
                        | {
                            readonly kind: "attached_bond_exceeds_range";
                          }
                        | {
                            readonly kind: "spell_cast_again_on_connected_creature";
                          }
                        | {
                            readonly kind: "area_dispersed_by_strong_wind";
                          }
                        | {
                            readonly kind: "caster_lets_go_of_attached_weapon";
                          }
                      >;
                      readonly permanentAfter?: {
                        readonly kind: "repeated_casts";
                        readonly cadence: "daily";
                        readonly count: number;
                        readonly target: "same_target";
                        readonly endsOn: readonly ["dispel", ..."dispel"[]];
                      };
                    }
                  | {
                      readonly kind: "permanent";
                      readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        "dispel" | "damage"
                      >;
                    };
              }>;
            }
          | (
              | {
                  readonly kind: "instantaneous";
                }
              | {
                  readonly kind: "concentration";
                  readonly upTo: {
                    readonly unit: "day" | "hour" | "minute" | "round";
                    readonly amount: number;
                    readonly upcastTiers?: readonly [
                      {
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      },
                      ...{
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      }[],
                    ];
                  };
                  readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    | {
                        readonly kind: "target_makes_attack_roll";
                      }
                    | {
                        readonly kind: "target_deals_damage";
                      }
                    | {
                        readonly kind: "target_casts_spell";
                      }
                    | {
                        readonly kind: "target_dons_armor";
                      }
                    | {
                        readonly kind: "target_damaged_by_caster_or_ally";
                      }
                    | {
                        readonly kind: "target_takes_damage";
                      }
                    | {
                        readonly kind: "caster_recasts_spell";
                      }
                    | {
                        readonly kind: "caster_drops_to_0_hp";
                      }
                    | {
                        readonly kind: "attached_bond_exceeds_range";
                      }
                    | {
                        readonly kind: "spell_cast_again_on_connected_creature";
                      }
                    | {
                        readonly kind: "area_dispersed_by_strong_wind";
                      }
                    | {
                        readonly kind: "caster_lets_go_of_attached_weapon";
                      }
                  >;
                  readonly permanentIfMaintainedFull?: true;
                }
              | {
                  readonly kind: "timed";
                  readonly value: {
                    readonly unit: "day" | "hour" | "minute" | "round";
                    readonly amount: number;
                    readonly upcastTiers?: readonly [
                      {
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      },
                      ...{
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      }[],
                    ];
                  };
                  readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    | {
                        readonly kind: "target_makes_attack_roll";
                      }
                    | {
                        readonly kind: "target_deals_damage";
                      }
                    | {
                        readonly kind: "target_casts_spell";
                      }
                    | {
                        readonly kind: "target_dons_armor";
                      }
                    | {
                        readonly kind: "target_damaged_by_caster_or_ally";
                      }
                    | {
                        readonly kind: "target_takes_damage";
                      }
                    | {
                        readonly kind: "caster_recasts_spell";
                      }
                    | {
                        readonly kind: "caster_drops_to_0_hp";
                      }
                    | {
                        readonly kind: "attached_bond_exceeds_range";
                      }
                    | {
                        readonly kind: "spell_cast_again_on_connected_creature";
                      }
                    | {
                        readonly kind: "area_dispersed_by_strong_wind";
                      }
                    | {
                        readonly kind: "caster_lets_go_of_attached_weapon";
                      }
                  >;
                  readonly permanentAfter?: {
                    readonly kind: "repeated_casts";
                    readonly cadence: "daily";
                    readonly count: number;
                    readonly target: "same_target";
                    readonly endsOn: readonly ["dispel", ..."dispel"[]];
                  };
                }
              | {
                  readonly kind: "permanent";
                  readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    "dispel" | "damage"
                  >;
                }
            ),
          unknown,
          never,
          never
        >;
        readonly components: Schema.Struct<{
          readonly verbal: Schema.Boolean;
          readonly somatic: Schema.Boolean;
          readonly hasMaterial: Schema.Boolean;
          readonly hasPricedOrConsumedMaterial: Schema.Boolean;
        }>;
        readonly twinnedTargetCount: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly base: Schema.Finite;
              readonly baseLevel: Schema.Finite;
            }>,
            Schema.Null,
          ]
        >;
        readonly castingSource: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly tag: Schema.Literal<"statBlock">;
              readonly invocationRef: Schema.Struct<{
                readonly procedureRef: Schema.brand<
                  Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
                  "BattleStatBlockProcedureExecutionRef"
                >;
                readonly groupOrdinal: Schema.brand<
                  Schema.Number,
                  "StatBlockSpellcastingGroupOrdinal"
                >;
                readonly invocationOrdinal: Schema.brand<
                  Schema.Number,
                  "StatBlockSpellcastingInvocationOrdinal"
                >;
              }>;
              readonly abilityModifier: Schema.brand<
                Schema.Number,
                "AbilityModifier"
              >;
              readonly spellSaveDc: Schema.OptionFromNullOr<
                Schema.brand<Schema.Number, "DifficultyClass">
              >;
              readonly spellAttackBonus: Schema.OptionFromNullOr<
                Schema.brand<Schema.Number, "AttackBonus">
              >;
              readonly castingTime: Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"action">;
                    readonly ritual: Schema.optionalKey<Schema.Literal<true>>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"bonus_action">;
                    readonly trigger: Schema.optionalKey<
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"attack_outcome">;
                        readonly on: Schema.Literal<"attack_hit">;
                        readonly filter: Schema.optionalKey<
                          typeof import("@dnd/surface/surface/schema-attack-outcome.ts").AttackOutcomeFilter
                        >;
                      }>
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"reaction">;
                    readonly trigger: Schema.Codec<
                      | {
                          readonly kind: typeof import("@dnd/surface/surface/surface-vocabulary.ts").SURFACE_REACTION_TRIGGER_ANY_OF;
                          readonly triggers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                            import("@dnd/surface/surface/surface-vocabulary.ts").SurfaceReactionTrigger<
                              string & import("effect/Brand").Brand<"UnitId">,
                              number
                            >
                          >;
                        }
                      | import("@dnd/surface/surface/surface-vocabulary.ts").SurfaceReactionTriggerMember<
                          string & import("effect/Brand").Brand<"UnitId">,
                          number
                        >,
                      unknown,
                      never,
                      never
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"minutes">;
                    readonly amount: Schema.Number;
                    readonly ritual: Schema.Boolean;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"hours">;
                    readonly amount: Schema.Number;
                    readonly ritual: Schema.Boolean;
                  }>,
                ]
              >;
              readonly actionCost: Schema.Literal<"magicAction">;
            }>,
            Schema.Struct<{
              readonly tag: Schema.Literal<"statBlock">;
              readonly invocationRef: Schema.Struct<{
                readonly procedureRef: Schema.brand<
                  Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
                  "BattleStatBlockProcedureExecutionRef"
                >;
                readonly groupOrdinal: Schema.brand<
                  Schema.Number,
                  "StatBlockSpellcastingGroupOrdinal"
                >;
                readonly invocationOrdinal: Schema.brand<
                  Schema.Number,
                  "StatBlockSpellcastingInvocationOrdinal"
                >;
              }>;
              readonly abilityModifier: Schema.brand<
                Schema.Number,
                "AbilityModifier"
              >;
              readonly spellSaveDc: Schema.OptionFromNullOr<
                Schema.brand<Schema.Number, "DifficultyClass">
              >;
              readonly spellAttackBonus: Schema.OptionFromNullOr<
                Schema.brand<Schema.Number, "AttackBonus">
              >;
              readonly castingTime: Schema.refine<
                | {
                    readonly kind: "action";
                    readonly ritual?: true;
                  }
                | {
                    readonly kind: "bonus_action";
                    readonly trigger?: {
                      readonly kind: "attack_outcome";
                      readonly on: "attack_hit";
                      readonly filter?: import("@dnd/surface/surface/schema-attack-outcome.ts").AttackOutcomeFilter;
                    };
                  }
                | {
                    readonly kind: "reaction";
                    readonly trigger:
                      | {
                          readonly kind: typeof import("@dnd/surface/surface/surface-vocabulary.ts").SURFACE_REACTION_TRIGGER_ANY_OF;
                          readonly triggers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                            import("@dnd/surface/surface/surface-vocabulary.ts").SurfaceReactionTrigger<
                              string & import("effect/Brand").Brand<"UnitId">,
                              number
                            >
                          >;
                        }
                      | import("@dnd/surface/surface/surface-vocabulary.ts").SurfaceReactionTriggerMember<
                          string & import("effect/Brand").Brand<"UnitId">,
                          number
                        >;
                  },
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"action">;
                      readonly ritual: Schema.optionalKey<Schema.Literal<true>>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"bonus_action">;
                      readonly trigger: Schema.optionalKey<
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"attack_outcome">;
                          readonly on: Schema.Literal<"attack_hit">;
                          readonly filter: Schema.optionalKey<
                            typeof import("@dnd/surface/surface/schema-attack-outcome.ts").AttackOutcomeFilter
                          >;
                        }>
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"reaction">;
                      readonly trigger: Schema.Codec<
                        | {
                            readonly kind: typeof import("@dnd/surface/surface/surface-vocabulary.ts").SURFACE_REACTION_TRIGGER_ANY_OF;
                            readonly triggers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                              import("@dnd/surface/surface/surface-vocabulary.ts").SurfaceReactionTrigger<
                                string & import("effect/Brand").Brand<"UnitId">,
                                number
                              >
                            >;
                          }
                        | import("@dnd/surface/surface/surface-vocabulary.ts").SurfaceReactionTriggerMember<
                            string & import("effect/Brand").Brand<"UnitId">,
                            number
                          >,
                        unknown,
                        never,
                        never
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"minutes">;
                      readonly amount: Schema.Number;
                      readonly ritual: Schema.Boolean;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"hours">;
                      readonly amount: Schema.Number;
                      readonly ritual: Schema.Boolean;
                    }>,
                  ]
                >
              >;
              readonly actionCost: Schema.Literal<"bonusAction">;
            }>,
          ]
        >;
        readonly level: Schema.refine<
          LeveledDefinitionLevel,
          Schema.Literals<readonly [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]>
        >;
      }>;
      readonly access: Schema.Struct<{
        readonly tag: Schema.Literal<"statBlockLeveled">;
        readonly invocationRef: Schema.Struct<{
          readonly procedureRef: Schema.brand<
            Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
            "BattleStatBlockProcedureExecutionRef"
          >;
          readonly groupOrdinal: Schema.brand<
            Schema.Number,
            "StatBlockSpellcastingGroupOrdinal"
          >;
          readonly invocationOrdinal: Schema.brand<
            Schema.Number,
            "StatBlockSpellcastingInvocationOrdinal"
          >;
        }>;
      }>;
      readonly resource: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly tag: Schema.Literal<"statBlockAtWill">;
            readonly castLevel: Schema.brand<Schema.Number, "SpellSlotLevel">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"statBlockLimited">;
            readonly castLevel: Schema.brand<Schema.Number, "SpellSlotLevel">;
            readonly resourcePoolRef: Schema.brand<
              Schema.Trimmed,
              "BattleResourcePoolExecutionRef"
            >;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly spellRuleFacts: Schema.Struct<{
        readonly level: Schema.Literals<
          readonly [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
        >;
        readonly school: Schema.Literals<
          readonly [
            "abjuration",
            "conjuration",
            "divination",
            "enchantment",
            "evocation",
            "illusion",
            "necromancy",
            "transmutation",
          ]
        >;
        readonly range: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"self">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"touch">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"unlimited">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"point">;
              readonly feet: Schema.Union<
                readonly [
                  Schema.brand<Schema.Number, "DistanceFeet">,
                  Schema.Codec<
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "character";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"CharacterLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "class";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"ClassLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "proficiency_bonus";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: (2 | 3 | 4 | 5 | 6) &
                            import("effect/Brand").Brand<"ProficiencyBonus">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "slot";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "subclass";
                        readonly base: number &
                          import("effect/Brand").Brand<"DistanceFeet">;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number &
                            import("effect/Brand").Brand<"ClassLevel">;
                          readonly value: number &
                            import("effect/Brand").Brand<"DistanceFeet">;
                        }>;
                      },
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "character";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "class";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "proficiency_bonus";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: 2 | 3 | 4 | 5 | 6;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "slot";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      }
                    | {
                        readonly kind: "threshold_tiers";
                        readonly axis: "subclass";
                        readonly base: number;
                        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                          readonly atLevel: number;
                          readonly value: number;
                        }>;
                      },
                    never,
                    never
                  >,
                ]
              >;
            }>,
          ]
        >;
        readonly duration: Schema.Codec<
          | {
              readonly kind: "slot_tiered";
              readonly base:
                | {
                    readonly kind: "instantaneous";
                  }
                | {
                    readonly kind: "concentration";
                    readonly upTo: {
                      readonly unit: "day" | "hour" | "minute" | "round";
                      readonly amount: number;
                      readonly upcastTiers?: readonly [
                        {
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        },
                        ...{
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        }[],
                      ];
                    };
                    readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      | {
                          readonly kind: "target_makes_attack_roll";
                        }
                      | {
                          readonly kind: "target_deals_damage";
                        }
                      | {
                          readonly kind: "target_casts_spell";
                        }
                      | {
                          readonly kind: "target_dons_armor";
                        }
                      | {
                          readonly kind: "target_damaged_by_caster_or_ally";
                        }
                      | {
                          readonly kind: "target_takes_damage";
                        }
                      | {
                          readonly kind: "caster_recasts_spell";
                        }
                      | {
                          readonly kind: "caster_drops_to_0_hp";
                        }
                      | {
                          readonly kind: "attached_bond_exceeds_range";
                        }
                      | {
                          readonly kind: "spell_cast_again_on_connected_creature";
                        }
                      | {
                          readonly kind: "area_dispersed_by_strong_wind";
                        }
                      | {
                          readonly kind: "caster_lets_go_of_attached_weapon";
                        }
                    >;
                    readonly permanentIfMaintainedFull?: true;
                  }
                | {
                    readonly kind: "timed";
                    readonly value: {
                      readonly unit: "day" | "hour" | "minute" | "round";
                      readonly amount: number;
                      readonly upcastTiers?: readonly [
                        {
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        },
                        ...{
                          readonly atSlot: number &
                            import("effect/Brand").Brand<"SpellSlotLevel">;
                          readonly amount: number;
                        }[],
                      ];
                    };
                    readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      | {
                          readonly kind: "target_makes_attack_roll";
                        }
                      | {
                          readonly kind: "target_deals_damage";
                        }
                      | {
                          readonly kind: "target_casts_spell";
                        }
                      | {
                          readonly kind: "target_dons_armor";
                        }
                      | {
                          readonly kind: "target_damaged_by_caster_or_ally";
                        }
                      | {
                          readonly kind: "target_takes_damage";
                        }
                      | {
                          readonly kind: "caster_recasts_spell";
                        }
                      | {
                          readonly kind: "caster_drops_to_0_hp";
                        }
                      | {
                          readonly kind: "attached_bond_exceeds_range";
                        }
                      | {
                          readonly kind: "spell_cast_again_on_connected_creature";
                        }
                      | {
                          readonly kind: "area_dispersed_by_strong_wind";
                        }
                      | {
                          readonly kind: "caster_lets_go_of_attached_weapon";
                        }
                    >;
                    readonly permanentAfter?: {
                      readonly kind: "repeated_casts";
                      readonly cadence: "daily";
                      readonly count: number;
                      readonly target: "same_target";
                      readonly endsOn: readonly ["dispel", ..."dispel"[]];
                    };
                  }
                | {
                    readonly kind: "permanent";
                    readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      "dispel" | "damage"
                    >;
                  };
              readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                readonly atSlot: number &
                  import("effect/Brand").Brand<"SpellSlotLevel">;
                readonly duration:
                  | {
                      readonly kind: "instantaneous";
                    }
                  | {
                      readonly kind: "concentration";
                      readonly upTo: {
                        readonly unit: "day" | "hour" | "minute" | "round";
                        readonly amount: number;
                        readonly upcastTiers?: readonly [
                          {
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          },
                          ...{
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          }[],
                        ];
                      };
                      readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        | {
                            readonly kind: "target_makes_attack_roll";
                          }
                        | {
                            readonly kind: "target_deals_damage";
                          }
                        | {
                            readonly kind: "target_casts_spell";
                          }
                        | {
                            readonly kind: "target_dons_armor";
                          }
                        | {
                            readonly kind: "target_damaged_by_caster_or_ally";
                          }
                        | {
                            readonly kind: "target_takes_damage";
                          }
                        | {
                            readonly kind: "caster_recasts_spell";
                          }
                        | {
                            readonly kind: "caster_drops_to_0_hp";
                          }
                        | {
                            readonly kind: "attached_bond_exceeds_range";
                          }
                        | {
                            readonly kind: "spell_cast_again_on_connected_creature";
                          }
                        | {
                            readonly kind: "area_dispersed_by_strong_wind";
                          }
                        | {
                            readonly kind: "caster_lets_go_of_attached_weapon";
                          }
                      >;
                      readonly permanentIfMaintainedFull?: true;
                    }
                  | {
                      readonly kind: "timed";
                      readonly value: {
                        readonly unit: "day" | "hour" | "minute" | "round";
                        readonly amount: number;
                        readonly upcastTiers?: readonly [
                          {
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          },
                          ...{
                            readonly atSlot: number &
                              import("effect/Brand").Brand<"SpellSlotLevel">;
                            readonly amount: number;
                          }[],
                        ];
                      };
                      readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        | {
                            readonly kind: "target_makes_attack_roll";
                          }
                        | {
                            readonly kind: "target_deals_damage";
                          }
                        | {
                            readonly kind: "target_casts_spell";
                          }
                        | {
                            readonly kind: "target_dons_armor";
                          }
                        | {
                            readonly kind: "target_damaged_by_caster_or_ally";
                          }
                        | {
                            readonly kind: "target_takes_damage";
                          }
                        | {
                            readonly kind: "caster_recasts_spell";
                          }
                        | {
                            readonly kind: "caster_drops_to_0_hp";
                          }
                        | {
                            readonly kind: "attached_bond_exceeds_range";
                          }
                        | {
                            readonly kind: "spell_cast_again_on_connected_creature";
                          }
                        | {
                            readonly kind: "area_dispersed_by_strong_wind";
                          }
                        | {
                            readonly kind: "caster_lets_go_of_attached_weapon";
                          }
                      >;
                      readonly permanentAfter?: {
                        readonly kind: "repeated_casts";
                        readonly cadence: "daily";
                        readonly count: number;
                        readonly target: "same_target";
                        readonly endsOn: readonly ["dispel", ..."dispel"[]];
                      };
                    }
                  | {
                      readonly kind: "permanent";
                      readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        "dispel" | "damage"
                      >;
                    };
              }>;
            }
          | (
              | {
                  readonly kind: "instantaneous";
                }
              | {
                  readonly kind: "concentration";
                  readonly upTo: {
                    readonly unit: "day" | "hour" | "minute" | "round";
                    readonly amount: number;
                    readonly upcastTiers?: readonly [
                      {
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      },
                      ...{
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      }[],
                    ];
                  };
                  readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    | {
                        readonly kind: "target_makes_attack_roll";
                      }
                    | {
                        readonly kind: "target_deals_damage";
                      }
                    | {
                        readonly kind: "target_casts_spell";
                      }
                    | {
                        readonly kind: "target_dons_armor";
                      }
                    | {
                        readonly kind: "target_damaged_by_caster_or_ally";
                      }
                    | {
                        readonly kind: "target_takes_damage";
                      }
                    | {
                        readonly kind: "caster_recasts_spell";
                      }
                    | {
                        readonly kind: "caster_drops_to_0_hp";
                      }
                    | {
                        readonly kind: "attached_bond_exceeds_range";
                      }
                    | {
                        readonly kind: "spell_cast_again_on_connected_creature";
                      }
                    | {
                        readonly kind: "area_dispersed_by_strong_wind";
                      }
                    | {
                        readonly kind: "caster_lets_go_of_attached_weapon";
                      }
                  >;
                  readonly permanentIfMaintainedFull?: true;
                }
              | {
                  readonly kind: "timed";
                  readonly value: {
                    readonly unit: "day" | "hour" | "minute" | "round";
                    readonly amount: number;
                    readonly upcastTiers?: readonly [
                      {
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      },
                      ...{
                        readonly atSlot: number &
                          import("effect/Brand").Brand<"SpellSlotLevel">;
                        readonly amount: number;
                      }[],
                    ];
                  };
                  readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    | {
                        readonly kind: "target_makes_attack_roll";
                      }
                    | {
                        readonly kind: "target_deals_damage";
                      }
                    | {
                        readonly kind: "target_casts_spell";
                      }
                    | {
                        readonly kind: "target_dons_armor";
                      }
                    | {
                        readonly kind: "target_damaged_by_caster_or_ally";
                      }
                    | {
                        readonly kind: "target_takes_damage";
                      }
                    | {
                        readonly kind: "caster_recasts_spell";
                      }
                    | {
                        readonly kind: "caster_drops_to_0_hp";
                      }
                    | {
                        readonly kind: "attached_bond_exceeds_range";
                      }
                    | {
                        readonly kind: "spell_cast_again_on_connected_creature";
                      }
                    | {
                        readonly kind: "area_dispersed_by_strong_wind";
                      }
                    | {
                        readonly kind: "caster_lets_go_of_attached_weapon";
                      }
                  >;
                  readonly permanentAfter?: {
                    readonly kind: "repeated_casts";
                    readonly cadence: "daily";
                    readonly count: number;
                    readonly target: "same_target";
                    readonly endsOn: readonly ["dispel", ..."dispel"[]];
                  };
                }
              | {
                  readonly kind: "permanent";
                  readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    "dispel" | "damage"
                  >;
                }
            ),
          unknown,
          never,
          never
        >;
        readonly components: Schema.Struct<{
          readonly verbal: Schema.Boolean;
          readonly somatic: Schema.Boolean;
          readonly hasMaterial: Schema.Boolean;
          readonly hasPricedOrConsumedMaterial: Schema.Boolean;
        }>;
        readonly twinnedTargetCount: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly base: Schema.Finite;
              readonly baseLevel: Schema.Finite;
            }>,
            Schema.Null,
          ]
        >;
        readonly castingSource: Schema.Union<
          readonly [
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly tag: Schema.Literal<"statBlock">;
                  readonly invocationRef: Schema.Struct<{
                    readonly procedureRef: Schema.brand<
                      Schema.brand<
                        Schema.Trimmed,
                        "BattleProcedureExecutionRef"
                      >,
                      "BattleStatBlockProcedureExecutionRef"
                    >;
                    readonly groupOrdinal: Schema.brand<
                      Schema.Number,
                      "StatBlockSpellcastingGroupOrdinal"
                    >;
                    readonly invocationOrdinal: Schema.brand<
                      Schema.Number,
                      "StatBlockSpellcastingInvocationOrdinal"
                    >;
                  }>;
                  readonly abilityModifier: Schema.brand<
                    Schema.Number,
                    "AbilityModifier"
                  >;
                  readonly spellSaveDc: Schema.OptionFromNullOr<
                    Schema.brand<Schema.Number, "DifficultyClass">
                  >;
                  readonly spellAttackBonus: Schema.OptionFromNullOr<
                    Schema.brand<Schema.Number, "AttackBonus">
                  >;
                  readonly castingTime: Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"action">;
                        readonly ritual: Schema.optionalKey<
                          Schema.Literal<true>
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"bonus_action">;
                        readonly trigger: Schema.optionalKey<
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"attack_outcome">;
                            readonly on: Schema.Literal<"attack_hit">;
                            readonly filter: Schema.optionalKey<
                              typeof import("@dnd/surface/surface/schema-attack-outcome.ts").AttackOutcomeFilter
                            >;
                          }>
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"reaction">;
                        readonly trigger: Schema.Codec<
                          | {
                              readonly kind: typeof import("@dnd/surface/surface/surface-vocabulary.ts").SURFACE_REACTION_TRIGGER_ANY_OF;
                              readonly triggers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                                import("@dnd/surface/surface/surface-vocabulary.ts").SurfaceReactionTrigger<
                                  string &
                                    import("effect/Brand").Brand<"UnitId">,
                                  number
                                >
                              >;
                            }
                          | import("@dnd/surface/surface/surface-vocabulary.ts").SurfaceReactionTriggerMember<
                              string & import("effect/Brand").Brand<"UnitId">,
                              number
                            >,
                          unknown,
                          never,
                          never
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"minutes">;
                        readonly amount: Schema.Number;
                        readonly ritual: Schema.Boolean;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"hours">;
                        readonly amount: Schema.Number;
                        readonly ritual: Schema.Boolean;
                      }>,
                    ]
                  >;
                  readonly actionCost: Schema.Literal<"magicAction">;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"statBlock">;
                  readonly invocationRef: Schema.Struct<{
                    readonly procedureRef: Schema.brand<
                      Schema.brand<
                        Schema.Trimmed,
                        "BattleProcedureExecutionRef"
                      >,
                      "BattleStatBlockProcedureExecutionRef"
                    >;
                    readonly groupOrdinal: Schema.brand<
                      Schema.Number,
                      "StatBlockSpellcastingGroupOrdinal"
                    >;
                    readonly invocationOrdinal: Schema.brand<
                      Schema.Number,
                      "StatBlockSpellcastingInvocationOrdinal"
                    >;
                  }>;
                  readonly abilityModifier: Schema.brand<
                    Schema.Number,
                    "AbilityModifier"
                  >;
                  readonly spellSaveDc: Schema.OptionFromNullOr<
                    Schema.brand<Schema.Number, "DifficultyClass">
                  >;
                  readonly spellAttackBonus: Schema.OptionFromNullOr<
                    Schema.brand<Schema.Number, "AttackBonus">
                  >;
                  readonly castingTime: Schema.refine<
                    | {
                        readonly kind: "action";
                        readonly ritual?: true;
                      }
                    | {
                        readonly kind: "bonus_action";
                        readonly trigger?: {
                          readonly kind: "attack_outcome";
                          readonly on: "attack_hit";
                          readonly filter?: import("@dnd/surface/surface/schema-attack-outcome.ts").AttackOutcomeFilter;
                        };
                      }
                    | {
                        readonly kind: "reaction";
                        readonly trigger:
                          | {
                              readonly kind: typeof import("@dnd/surface/surface/surface-vocabulary.ts").SURFACE_REACTION_TRIGGER_ANY_OF;
                              readonly triggers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                                import("@dnd/surface/surface/surface-vocabulary.ts").SurfaceReactionTrigger<
                                  string &
                                    import("effect/Brand").Brand<"UnitId">,
                                  number
                                >
                              >;
                            }
                          | import("@dnd/surface/surface/surface-vocabulary.ts").SurfaceReactionTriggerMember<
                              string & import("effect/Brand").Brand<"UnitId">,
                              number
                            >;
                      },
                    Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"action">;
                          readonly ritual: Schema.optionalKey<
                            Schema.Literal<true>
                          >;
                        }>,
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"bonus_action">;
                          readonly trigger: Schema.optionalKey<
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"attack_outcome">;
                              readonly on: Schema.Literal<"attack_hit">;
                              readonly filter: Schema.optionalKey<
                                typeof import("@dnd/surface/surface/schema-attack-outcome.ts").AttackOutcomeFilter
                              >;
                            }>
                          >;
                        }>,
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"reaction">;
                          readonly trigger: Schema.Codec<
                            | {
                                readonly kind: typeof import("@dnd/surface/surface/surface-vocabulary.ts").SURFACE_REACTION_TRIGGER_ANY_OF;
                                readonly triggers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                                  import("@dnd/surface/surface/surface-vocabulary.ts").SurfaceReactionTrigger<
                                    string &
                                      import("effect/Brand").Brand<"UnitId">,
                                    number
                                  >
                                >;
                              }
                            | import("@dnd/surface/surface/surface-vocabulary.ts").SurfaceReactionTriggerMember<
                                string & import("effect/Brand").Brand<"UnitId">,
                                number
                              >,
                            unknown,
                            never,
                            never
                          >;
                        }>,
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"minutes">;
                          readonly amount: Schema.Number;
                          readonly ritual: Schema.Boolean;
                        }>,
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"hours">;
                          readonly amount: Schema.Number;
                          readonly ritual: Schema.Boolean;
                        }>,
                      ]
                    >
                  >;
                  readonly actionCost: Schema.Literal<"bonusAction">;
                }>,
              ]
            >,
            Schema.Struct<{
              readonly tag: Schema.Literal<"classSpellcasting">;
              readonly className: Schema.Literals<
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
              readonly abilityModifier: Schema.brand<
                Schema.Number,
                "AbilityModifier"
              >;
            }>,
            Schema.Struct<{
              readonly tag: Schema.Literal<"spellAccess">;
              readonly spellAccessRef: Schema.brand<
                Schema.Trimmed,
                "BattleSpellAccessExecutionRef"
              >;
              readonly abilityModifier: Schema.brand<
                Schema.Number,
                "AbilityModifier"
              >;
            }>,
          ]
        >;
      }>;
      readonly access: Schema.Struct<{
        readonly tag: Schema.Literal<"spellEffect">;
        readonly sourceCombatantId: Schema.brand<
          Schema.brand<Schema.Trimmed, "CreatureId">,
          "CombatantId"
        >;
      }>;
      readonly resource: Schema.Struct<{
        readonly tag: Schema.Literal<"none">;
      }>;
    }>,
  ]
>;
export type SpellInvocationCastingFacts =
  typeof SpellInvocationCastingFactsSchema.Type;
type AuthoredCastingFacts<
  Spell,
  Facts extends SpellInvocationCastingFacts,
> = Facts extends SpellInvocationCastingFacts
  ? {
      readonly spell: Spell & {
        readonly castingSource: Facts["spellRuleFacts"]["castingSource"];
        readonly spellDefinitionRuleFacts: {
          readonly level: Facts["spellRuleFacts"]["level"];
        };
      };
      readonly access: Facts["access"];
      readonly resource: Facts["resource"];
    }
  : never;
export type AuthoredSpellInvocationCastingFacts<Spell> = AuthoredCastingFacts<
  Spell,
  SpellInvocationCastingFacts
>;
/** Preserve the canonical invocation across nested source and access facts. */
export declare function isSpellInvocationCastingFacts(
  value: unknown,
): value is SpellInvocationCastingFacts;
/** Effect procedures without cast facts retain their separate owner contract. */
export type SpellProcedureCastingFacts =
  | SpellInvocationCastingFacts
  | {
      readonly spellRuleFacts?: never;
      readonly access?: never;
      readonly resource?: never;
    };
export declare function isSpellProcedureCastingFacts(
  value: unknown,
): value is SpellProcedureCastingFacts;
type AuthoredCastingSourceFacts = {
  readonly castingSource: import("./spell-rule-facts.ts").SpellCastingSource;
  readonly spellDefinitionRuleFacts: import("./spell-rule-facts.ts").SpellDefinitionRuleFacts;
};
export type AuthoredCantripCastingFacts<S> = Extract<
  AuthoredSpellInvocationCastingFacts<S>,
  {
    readonly access: {
      readonly tag: "classCantrip" | "spellAccessCantrip" | "statBlockCantrip";
    };
  }
>;
export declare function admittedSpellInvocationCastingFacts<
  S extends AuthoredCastingSourceFacts,
>(candidate: {
  readonly spell: S;
  readonly access: SpellAccess;
  readonly resource: SpellInvocationResource;
}): candidate is typeof candidate & AuthoredSpellInvocationCastingFacts<S>;
export declare function admittedCantripCastingFacts<
  S extends AuthoredCastingSourceFacts,
>(candidate: {
  readonly spell: S;
  readonly access: CantripSpellAccess;
  readonly resource: CantripSpellInvocationResource;
}): candidate is typeof candidate & AuthoredCantripCastingFacts<S>;
export declare function admittedLeveledCastingFacts<
  S extends AuthoredCastingSourceFacts,
>(candidate: {
  readonly spell: S;
  readonly access: LeveledSpellAccess;
  readonly resource: LeveledSpellInvocationResource;
}): candidate is typeof candidate & AuthoredLeveledCastingFacts<S>;
export type AuthoredLeveledCastingFacts<S> = Extract<
  AuthoredSpellInvocationCastingFacts<S>,
  {
    readonly access: {
      readonly tag: "prepared" | "statBlockLeveled";
    };
  }
>;
export type CantripSpellInvocationScalingFacts<S> =
  | (Extract<
      AuthoredCantripCastingFacts<S>,
      {
        readonly access: {
          readonly tag: "statBlockCantrip";
        };
      }
    > & {
      readonly cantripScaling: {
        readonly kind: "noCharacterLevel";
      };
    })
  | (Exclude<
      AuthoredCantripCastingFacts<S>,
      {
        readonly access: {
          readonly tag: "statBlockCantrip";
        };
      }
    > & {
      readonly cantripScaling: {
        readonly kind: "characterLevel";
        readonly level: import("@dnd/shared/types").CharacterLevel;
        /**
         * What the caster's features add to the damage this cantrip deals
         * (SRD 5.2.1 classes.md: Potent Spellcasting); 0 when none applies.
         */
        readonly classCantripDamageBonus: number;
      };
    });
export type SpellDamageCastingFacts<S> =
  | (CantripSpellInvocationScalingFacts<S> & {
      readonly slotLevel?: never;
    })
  | (AuthoredLeveledCastingFacts<S> & {
      readonly slotLevel: import("@dnd/shared/types").SpellSlotLevel;
      readonly cantripScaling?: never;
    });
export {};
