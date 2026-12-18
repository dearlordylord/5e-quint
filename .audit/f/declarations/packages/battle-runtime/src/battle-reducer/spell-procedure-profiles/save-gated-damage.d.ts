import { type CombatantId } from "../../identity.ts";
import { type SaveGatedDamageMechanicsFacts } from "./_save-gate-helpers.ts";
import type { SpellProcedureProfileResolveInput } from "./profile.ts";
import type { SpellMechanicsAdmissionSource } from "./spell-mechanics-admission.ts";
import { Schema } from "effect";
import {
  type BattleActDiscoveryCandidate,
  type BattleExecutableSpellInvocation,
  type BattleResolutionResult,
  type BattleState,
  type SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
type SaveGatedDamageSpellInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "saveGatedDamage";
  }
>;
type SaveGatedDamageResolveInput =
  SpellProcedureProfileResolveInput<SaveGatedDamageSpellInvocation>;
declare function admitSaveGatedDamageMechanics(
  source: SpellMechanicsAdmissionSource,
): import("./spell-mechanics-admission.ts").SpellProcedureMechanicsInspection<
  "saveGatedDamage",
  import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts &
    SaveGatedDamageMechanicsFacts & {},
  SaveGatedDamageSpellInvocation
>;
declare function discoverSaveGatedDamageCastAct(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<SaveGatedDamageSpellInvocation>,
): readonly BattleActDiscoveryCandidate[];
declare function resolveSaveGatedDamage(
  input: SaveGatedDamageResolveInput,
): BattleResolutionResult;
export declare const SaveGatedDamageInvocationSchema: Schema.Union<
  readonly [
    import("./execution-profile.ts").SpellProcedureExecutionSchema<{
      readonly procedure: Schema.Literal<"saveGatedDamage">;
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
      readonly ability: Schema.Literals<
        readonly ["str", "dex", "con", "int", "wis", "cha"]
      >;
      readonly dc: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"caster_spell_save_dc">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"fixed">;
            readonly dc: Schema.Finite;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"weapon_attack_dc">;
            readonly base: Schema.Finite;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"innate_dc">;
            readonly base: Schema.Finite;
            readonly ability: Schema.Literals<
              readonly ["str", "dex", "con", "int", "wis", "cha"]
            >;
          }>,
        ]
      >;
      readonly targeting: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"singleCombatant">;
          }>,
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"pointOriginSphere">;
                readonly radiusFeet: Schema.brand<
                  Schema.Number,
                  "MovementFeet"
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"pointOriginCubeExcludingCaster">;
                readonly sideFeet: Schema.brand<Schema.Number, "MovementFeet">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"pointOriginCube">;
                readonly sideFeet: Schema.brand<Schema.Number, "MovementFeet">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"selfOriginCone">;
                readonly lengthFeet: Schema.brand<
                  Schema.Number,
                  "MovementFeet"
                >;
              }>,
            ]
          >,
          Schema.Struct<{
            readonly kind: Schema.Literal<"pointOriginCylinder">;
            readonly radiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
            readonly heightFeet: Schema.brand<Schema.Number, "MovementFeet">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"selfOriginCube">;
            readonly sideFeet: Schema.brand<Schema.Number, "MovementFeet">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"selfOriginLine">;
            readonly lengthFeet: Schema.brand<Schema.Number, "MovementFeet">;
            readonly widthFeet: Schema.brand<Schema.Number, "MovementFeet">;
          }>,
        ]
      >;
      readonly damage: Schema.Struct<{
        readonly expr: Schema.Struct<{
          readonly dice: Schema.Finite;
          readonly dieSize: Schema.Finite;
          readonly flat: Schema.optionalKey<Schema.Finite>;
          readonly spellcastingMod: Schema.optionalKey<Schema.Literal<true>>;
          readonly abilityModifier: Schema.optionalKey<
            Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
          >;
        }>;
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
      readonly additionalDamageComponents: Schema.$Array<
        Schema.Struct<{
          readonly expr: Schema.Struct<{
            readonly dice: Schema.Finite;
            readonly dieSize: Schema.Finite;
            readonly flat: Schema.optionalKey<Schema.Finite>;
            readonly spellcastingMod: Schema.optionalKey<Schema.Literal<true>>;
            readonly abilityModifier: Schema.optionalKey<
              Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >
            >;
          }>;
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
        }>
      >;
      readonly successDamage: Schema.Literals<readonly ["none", "half"]>;
      readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
      readonly failedSavePostDamageRiders: Schema.$Array<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"nextAttackRollByTarget">;
              readonly mode: Schema.Literal<"disadvantage">;
              readonly expiresAt: Schema.Literal<"endOfTargetNextTurn">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"forcedReactionMovement">;
              readonly direction: Schema.Literal<"awayFromCaster">;
              readonly route: Schema.Literal<"safest">;
              readonly distance: Schema.Literal<"asFarAsPossible">;
              readonly cost: Schema.Literal<"targetReactionIfAvailable">;
            }>,
          ]
        >
      >;
      readonly failedSaveConditionEffects: Schema.$Array<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly expiresAt: Schema.Union<
                readonly [
                  Schema.Literals<
                    readonly ["endOfCasterNextTurn", "concentration"]
                  >,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"concentration">;
                    readonly durationTicks: Schema.brand<
                      Schema.Number,
                      "ElapsedTimeTicks"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"duration">;
                    readonly durationTicks: Schema.brand<
                      Schema.Number,
                      "ElapsedTimeTicks"
                    >;
                  }>,
                ]
              >;
              readonly escape: Schema.NullOr<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"abilityCheck">;
                      readonly ability: Schema.Literal<"str">;
                      readonly skill: Schema.Literal<"athletics">;
                      readonly allowedActor: Schema.Literals<
                        readonly ["target", "targetOrCreatureWithinReach"]
                      >;
                      readonly successEnds: Schema.Literals<
                        readonly ["condition", "spell"]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"targetDamagedByCasterOrAlly">;
                    }>,
                  ]
                >
              >;
              readonly turnStartDamage: Schema.NullOr<
                Schema.Struct<{
                  readonly expr: Schema.Struct<{
                    readonly dice: Schema.Finite;
                    readonly dieSize: Schema.Finite;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                    readonly spellcastingMod: Schema.optionalKey<
                      Schema.Literal<true>
                    >;
                    readonly abilityModifier: Schema.optionalKey<
                      Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >
                    >;
                  }>;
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
                }>
              >;
              readonly repeatSave: Schema.Null;
              readonly kind: Schema.Literal<"fixed">;
              readonly condition: Schema.Literals<
                readonly [
                  "blinded",
                  "charmed",
                  "deafened",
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
            }>,
            Schema.Struct<{
              readonly expiresAt: Schema.Union<
                readonly [
                  Schema.Literals<
                    readonly ["endOfCasterNextTurn", "concentration"]
                  >,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"concentration">;
                    readonly durationTicks: Schema.brand<
                      Schema.Number,
                      "ElapsedTimeTicks"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"duration">;
                    readonly durationTicks: Schema.brand<
                      Schema.Number,
                      "ElapsedTimeTicks"
                    >;
                  }>,
                ]
              >;
              readonly escape: Schema.Null;
              readonly turnStartDamage: Schema.Null;
              readonly repeatSave: Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly ability: Schema.Literals<
                      readonly ["str", "dex", "con", "int", "wis", "cha"]
                    >;
                    readonly dc: Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"caster_spell_save_dc">;
                        }>,
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"fixed">;
                          readonly dc: Schema.Finite;
                        }>,
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"weapon_attack_dc">;
                          readonly base: Schema.Finite;
                        }>,
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"innate_dc">;
                          readonly base: Schema.Finite;
                          readonly ability: Schema.Literals<
                            readonly ["str", "dex", "con", "int", "wis", "cha"]
                          >;
                        }>,
                      ]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"counted">;
                    readonly save: Schema.Struct<{
                      readonly ability: Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >;
                      readonly dc: Schema.Union<
                        readonly [
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"caster_spell_save_dc">;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"fixed">;
                            readonly dc: Schema.Finite;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"weapon_attack_dc">;
                            readonly base: Schema.Finite;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"innate_dc">;
                            readonly base: Schema.Finite;
                            readonly ability: Schema.Literals<
                              readonly [
                                "str",
                                "dex",
                                "con",
                                "int",
                                "wis",
                                "cha",
                              ]
                            >;
                          }>,
                        ]
                      >;
                    }>;
                    readonly successThreshold: Schema.Finite;
                    readonly failureThreshold: Schema.Finite;
                    readonly savingThrowDisadvantageAbilities: Schema.NonEmptyArray<
                      Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >
                    >;
                  }>,
                ]
              >;
              readonly kind: Schema.Literal<"fixed">;
              readonly condition: Schema.Literals<
                readonly [
                  "blinded",
                  "charmed",
                  "deafened",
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
            }>,
            Schema.Struct<{
              readonly expiresAt: Schema.Union<
                readonly [
                  Schema.Literals<
                    readonly ["endOfCasterNextTurn", "concentration"]
                  >,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"concentration">;
                    readonly durationTicks: Schema.brand<
                      Schema.Number,
                      "ElapsedTimeTicks"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"duration">;
                    readonly durationTicks: Schema.brand<
                      Schema.Number,
                      "ElapsedTimeTicks"
                    >;
                  }>,
                ]
              >;
              readonly escape: Schema.NullOr<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"abilityCheck">;
                      readonly ability: Schema.Literal<"str">;
                      readonly skill: Schema.Literal<"athletics">;
                      readonly allowedActor: Schema.Literals<
                        readonly ["target", "targetOrCreatureWithinReach"]
                      >;
                      readonly successEnds: Schema.Literals<
                        readonly ["condition", "spell"]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"targetDamagedByCasterOrAlly">;
                    }>,
                  ]
                >
              >;
              readonly turnStartDamage: Schema.NullOr<
                Schema.Struct<{
                  readonly expr: Schema.Struct<{
                    readonly dice: Schema.Finite;
                    readonly dieSize: Schema.Finite;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                    readonly spellcastingMod: Schema.optionalKey<
                      Schema.Literal<true>
                    >;
                    readonly abilityModifier: Schema.optionalKey<
                      Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >
                    >;
                  }>;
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
                }>
              >;
              readonly repeatSave: Schema.Null;
              readonly kind: Schema.Literal<"choice">;
              readonly choices: Schema.NonEmptyArray<
                Schema.Literals<
                  readonly [
                    "blinded",
                    "charmed",
                    "deafened",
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
            }>,
            Schema.Struct<{
              readonly expiresAt: Schema.Union<
                readonly [
                  Schema.Literals<
                    readonly ["endOfCasterNextTurn", "concentration"]
                  >,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"concentration">;
                    readonly durationTicks: Schema.brand<
                      Schema.Number,
                      "ElapsedTimeTicks"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"duration">;
                    readonly durationTicks: Schema.brand<
                      Schema.Number,
                      "ElapsedTimeTicks"
                    >;
                  }>,
                ]
              >;
              readonly escape: Schema.Null;
              readonly turnStartDamage: Schema.Null;
              readonly repeatSave: Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly ability: Schema.Literals<
                      readonly ["str", "dex", "con", "int", "wis", "cha"]
                    >;
                    readonly dc: Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"caster_spell_save_dc">;
                        }>,
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"fixed">;
                          readonly dc: Schema.Finite;
                        }>,
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"weapon_attack_dc">;
                          readonly base: Schema.Finite;
                        }>,
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"innate_dc">;
                          readonly base: Schema.Finite;
                          readonly ability: Schema.Literals<
                            readonly ["str", "dex", "con", "int", "wis", "cha"]
                          >;
                        }>,
                      ]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"counted">;
                    readonly save: Schema.Struct<{
                      readonly ability: Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >;
                      readonly dc: Schema.Union<
                        readonly [
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"caster_spell_save_dc">;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"fixed">;
                            readonly dc: Schema.Finite;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"weapon_attack_dc">;
                            readonly base: Schema.Finite;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"innate_dc">;
                            readonly base: Schema.Finite;
                            readonly ability: Schema.Literals<
                              readonly [
                                "str",
                                "dex",
                                "con",
                                "int",
                                "wis",
                                "cha",
                              ]
                            >;
                          }>,
                        ]
                      >;
                    }>;
                    readonly successThreshold: Schema.Finite;
                    readonly failureThreshold: Schema.Finite;
                    readonly savingThrowDisadvantageAbilities: Schema.NonEmptyArray<
                      Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >
                    >;
                  }>,
                ]
              >;
              readonly kind: Schema.Literal<"choice">;
              readonly choices: Schema.NonEmptyArray<
                Schema.Literals<
                  readonly [
                    "blinded",
                    "charmed",
                    "deafened",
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
            }>,
          ]
        >
      >;
      readonly failedSaveAbilityChoices: Schema.NullOr<
        Schema.$Array<
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
        >
      >;
      readonly saveRollModeRule: Schema.NullOr<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"hostileTarget">;
              readonly mode: Schema.Literal<"advantage">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"creatureType">;
              readonly creatureType: Schema.Literals<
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
              readonly mode: Schema.Literal<"disadvantage">;
            }>,
          ]
        >
      >;
      readonly saveCoverBenefit: Schema.Literals<
        readonly ["available", "denied"]
      >;
      readonly postSaveAreaEffect: Schema.optionalKey<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"areaObjectIgnition">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"areaObjectDamage">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"selfOriginCubePush">;
              readonly creaturePush: Schema.Struct<{
                readonly distanceFeet: Schema.brand<
                  Schema.Number,
                  "MovementFeet"
                >;
                readonly originDirection: Schema.Literal<"away_from_caster">;
              }>;
              readonly unsecuredObjectPush: Schema.Struct<{
                readonly distanceFeet: Schema.brand<
                  Schema.Number,
                  "MovementFeet"
                >;
                readonly originDirection: Schema.Literal<"away_from_caster">;
                readonly objectLocation: Schema.Literal<"entirely_within_area">;
              }>;
              readonly audibleBoom: Schema.Struct<{
                readonly sound: Schema.Literal<"thunderous boom">;
                readonly audibleRadiusFeet: Schema.brand<
                  Schema.Number,
                  "MovementFeet"
                >;
              }>;
            }>,
          ]
        >
      >;
      readonly access: Schema.Union<
        readonly [
          Schema.Struct<{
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
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"classCantrip">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"spellAccessCantrip">;
          }>,
        ]
      >;
      readonly resource: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly tag: Schema.Literal<"none">;
          }>,
          Schema.Union<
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
          >,
        ]
      >;
      readonly castingTime: Schema.Struct<{
        readonly kind: Schema.Literal<"action">;
      }>;
    }>,
    import("./execution-profile.ts").SpellProcedureExecutionSchema<{
      readonly procedure: Schema.Literal<"saveGatedDamage">;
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
      readonly ability: Schema.Literals<
        readonly ["str", "dex", "con", "int", "wis", "cha"]
      >;
      readonly dc: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"caster_spell_save_dc">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"fixed">;
            readonly dc: Schema.Finite;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"weapon_attack_dc">;
            readonly base: Schema.Finite;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"innate_dc">;
            readonly base: Schema.Finite;
            readonly ability: Schema.Literals<
              readonly ["str", "dex", "con", "int", "wis", "cha"]
            >;
          }>,
        ]
      >;
      readonly targeting: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"singleCombatant">;
          }>,
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"pointOriginSphere">;
                readonly radiusFeet: Schema.brand<
                  Schema.Number,
                  "MovementFeet"
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"pointOriginCubeExcludingCaster">;
                readonly sideFeet: Schema.brand<Schema.Number, "MovementFeet">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"pointOriginCube">;
                readonly sideFeet: Schema.brand<Schema.Number, "MovementFeet">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"selfOriginCone">;
                readonly lengthFeet: Schema.brand<
                  Schema.Number,
                  "MovementFeet"
                >;
              }>,
            ]
          >,
          Schema.Struct<{
            readonly kind: Schema.Literal<"pointOriginCylinder">;
            readonly radiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
            readonly heightFeet: Schema.brand<Schema.Number, "MovementFeet">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"selfOriginCube">;
            readonly sideFeet: Schema.brand<Schema.Number, "MovementFeet">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"selfOriginLine">;
            readonly lengthFeet: Schema.brand<Schema.Number, "MovementFeet">;
            readonly widthFeet: Schema.brand<Schema.Number, "MovementFeet">;
          }>,
        ]
      >;
      readonly damage: Schema.Struct<{
        readonly expr: Schema.Struct<{
          readonly dice: Schema.Finite;
          readonly dieSize: Schema.Finite;
          readonly flat: Schema.optionalKey<Schema.Finite>;
          readonly spellcastingMod: Schema.optionalKey<Schema.Literal<true>>;
          readonly abilityModifier: Schema.optionalKey<
            Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
          >;
        }>;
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
      readonly additionalDamageComponents: Schema.$Array<
        Schema.Struct<{
          readonly expr: Schema.Struct<{
            readonly dice: Schema.Finite;
            readonly dieSize: Schema.Finite;
            readonly flat: Schema.optionalKey<Schema.Finite>;
            readonly spellcastingMod: Schema.optionalKey<Schema.Literal<true>>;
            readonly abilityModifier: Schema.optionalKey<
              Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >
            >;
          }>;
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
        }>
      >;
      readonly successDamage: Schema.Literals<readonly ["none", "half"]>;
      readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
      readonly failedSavePostDamageRiders: Schema.$Array<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"nextAttackRollByTarget">;
              readonly mode: Schema.Literal<"disadvantage">;
              readonly expiresAt: Schema.Literal<"endOfTargetNextTurn">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"forcedReactionMovement">;
              readonly direction: Schema.Literal<"awayFromCaster">;
              readonly route: Schema.Literal<"safest">;
              readonly distance: Schema.Literal<"asFarAsPossible">;
              readonly cost: Schema.Literal<"targetReactionIfAvailable">;
            }>,
          ]
        >
      >;
      readonly failedSaveConditionEffects: Schema.$Array<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly expiresAt: Schema.Union<
                readonly [
                  Schema.Literals<
                    readonly ["endOfCasterNextTurn", "concentration"]
                  >,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"concentration">;
                    readonly durationTicks: Schema.brand<
                      Schema.Number,
                      "ElapsedTimeTicks"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"duration">;
                    readonly durationTicks: Schema.brand<
                      Schema.Number,
                      "ElapsedTimeTicks"
                    >;
                  }>,
                ]
              >;
              readonly escape: Schema.NullOr<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"abilityCheck">;
                      readonly ability: Schema.Literal<"str">;
                      readonly skill: Schema.Literal<"athletics">;
                      readonly allowedActor: Schema.Literals<
                        readonly ["target", "targetOrCreatureWithinReach"]
                      >;
                      readonly successEnds: Schema.Literals<
                        readonly ["condition", "spell"]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"targetDamagedByCasterOrAlly">;
                    }>,
                  ]
                >
              >;
              readonly turnStartDamage: Schema.NullOr<
                Schema.Struct<{
                  readonly expr: Schema.Struct<{
                    readonly dice: Schema.Finite;
                    readonly dieSize: Schema.Finite;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                    readonly spellcastingMod: Schema.optionalKey<
                      Schema.Literal<true>
                    >;
                    readonly abilityModifier: Schema.optionalKey<
                      Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >
                    >;
                  }>;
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
                }>
              >;
              readonly repeatSave: Schema.Null;
              readonly kind: Schema.Literal<"fixed">;
              readonly condition: Schema.Literals<
                readonly [
                  "blinded",
                  "charmed",
                  "deafened",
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
            }>,
            Schema.Struct<{
              readonly expiresAt: Schema.Union<
                readonly [
                  Schema.Literals<
                    readonly ["endOfCasterNextTurn", "concentration"]
                  >,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"concentration">;
                    readonly durationTicks: Schema.brand<
                      Schema.Number,
                      "ElapsedTimeTicks"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"duration">;
                    readonly durationTicks: Schema.brand<
                      Schema.Number,
                      "ElapsedTimeTicks"
                    >;
                  }>,
                ]
              >;
              readonly escape: Schema.Null;
              readonly turnStartDamage: Schema.Null;
              readonly repeatSave: Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly ability: Schema.Literals<
                      readonly ["str", "dex", "con", "int", "wis", "cha"]
                    >;
                    readonly dc: Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"caster_spell_save_dc">;
                        }>,
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"fixed">;
                          readonly dc: Schema.Finite;
                        }>,
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"weapon_attack_dc">;
                          readonly base: Schema.Finite;
                        }>,
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"innate_dc">;
                          readonly base: Schema.Finite;
                          readonly ability: Schema.Literals<
                            readonly ["str", "dex", "con", "int", "wis", "cha"]
                          >;
                        }>,
                      ]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"counted">;
                    readonly save: Schema.Struct<{
                      readonly ability: Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >;
                      readonly dc: Schema.Union<
                        readonly [
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"caster_spell_save_dc">;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"fixed">;
                            readonly dc: Schema.Finite;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"weapon_attack_dc">;
                            readonly base: Schema.Finite;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"innate_dc">;
                            readonly base: Schema.Finite;
                            readonly ability: Schema.Literals<
                              readonly [
                                "str",
                                "dex",
                                "con",
                                "int",
                                "wis",
                                "cha",
                              ]
                            >;
                          }>,
                        ]
                      >;
                    }>;
                    readonly successThreshold: Schema.Finite;
                    readonly failureThreshold: Schema.Finite;
                    readonly savingThrowDisadvantageAbilities: Schema.NonEmptyArray<
                      Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >
                    >;
                  }>,
                ]
              >;
              readonly kind: Schema.Literal<"fixed">;
              readonly condition: Schema.Literals<
                readonly [
                  "blinded",
                  "charmed",
                  "deafened",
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
            }>,
            Schema.Struct<{
              readonly expiresAt: Schema.Union<
                readonly [
                  Schema.Literals<
                    readonly ["endOfCasterNextTurn", "concentration"]
                  >,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"concentration">;
                    readonly durationTicks: Schema.brand<
                      Schema.Number,
                      "ElapsedTimeTicks"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"duration">;
                    readonly durationTicks: Schema.brand<
                      Schema.Number,
                      "ElapsedTimeTicks"
                    >;
                  }>,
                ]
              >;
              readonly escape: Schema.NullOr<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"abilityCheck">;
                      readonly ability: Schema.Literal<"str">;
                      readonly skill: Schema.Literal<"athletics">;
                      readonly allowedActor: Schema.Literals<
                        readonly ["target", "targetOrCreatureWithinReach"]
                      >;
                      readonly successEnds: Schema.Literals<
                        readonly ["condition", "spell"]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"targetDamagedByCasterOrAlly">;
                    }>,
                  ]
                >
              >;
              readonly turnStartDamage: Schema.NullOr<
                Schema.Struct<{
                  readonly expr: Schema.Struct<{
                    readonly dice: Schema.Finite;
                    readonly dieSize: Schema.Finite;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                    readonly spellcastingMod: Schema.optionalKey<
                      Schema.Literal<true>
                    >;
                    readonly abilityModifier: Schema.optionalKey<
                      Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >
                    >;
                  }>;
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
                }>
              >;
              readonly repeatSave: Schema.Null;
              readonly kind: Schema.Literal<"choice">;
              readonly choices: Schema.NonEmptyArray<
                Schema.Literals<
                  readonly [
                    "blinded",
                    "charmed",
                    "deafened",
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
            }>,
            Schema.Struct<{
              readonly expiresAt: Schema.Union<
                readonly [
                  Schema.Literals<
                    readonly ["endOfCasterNextTurn", "concentration"]
                  >,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"concentration">;
                    readonly durationTicks: Schema.brand<
                      Schema.Number,
                      "ElapsedTimeTicks"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"duration">;
                    readonly durationTicks: Schema.brand<
                      Schema.Number,
                      "ElapsedTimeTicks"
                    >;
                  }>,
                ]
              >;
              readonly escape: Schema.Null;
              readonly turnStartDamage: Schema.Null;
              readonly repeatSave: Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly ability: Schema.Literals<
                      readonly ["str", "dex", "con", "int", "wis", "cha"]
                    >;
                    readonly dc: Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"caster_spell_save_dc">;
                        }>,
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"fixed">;
                          readonly dc: Schema.Finite;
                        }>,
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"weapon_attack_dc">;
                          readonly base: Schema.Finite;
                        }>,
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"innate_dc">;
                          readonly base: Schema.Finite;
                          readonly ability: Schema.Literals<
                            readonly ["str", "dex", "con", "int", "wis", "cha"]
                          >;
                        }>,
                      ]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"counted">;
                    readonly save: Schema.Struct<{
                      readonly ability: Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >;
                      readonly dc: Schema.Union<
                        readonly [
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"caster_spell_save_dc">;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"fixed">;
                            readonly dc: Schema.Finite;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"weapon_attack_dc">;
                            readonly base: Schema.Finite;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"innate_dc">;
                            readonly base: Schema.Finite;
                            readonly ability: Schema.Literals<
                              readonly [
                                "str",
                                "dex",
                                "con",
                                "int",
                                "wis",
                                "cha",
                              ]
                            >;
                          }>,
                        ]
                      >;
                    }>;
                    readonly successThreshold: Schema.Finite;
                    readonly failureThreshold: Schema.Finite;
                    readonly savingThrowDisadvantageAbilities: Schema.NonEmptyArray<
                      Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >
                    >;
                  }>,
                ]
              >;
              readonly kind: Schema.Literal<"choice">;
              readonly choices: Schema.NonEmptyArray<
                Schema.Literals<
                  readonly [
                    "blinded",
                    "charmed",
                    "deafened",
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
            }>,
          ]
        >
      >;
      readonly failedSaveAbilityChoices: Schema.NullOr<
        Schema.$Array<
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
        >
      >;
      readonly saveRollModeRule: Schema.NullOr<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"hostileTarget">;
              readonly mode: Schema.Literal<"advantage">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"creatureType">;
              readonly creatureType: Schema.Literals<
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
              readonly mode: Schema.Literal<"disadvantage">;
            }>,
          ]
        >
      >;
      readonly saveCoverBenefit: Schema.Literals<
        readonly ["available", "denied"]
      >;
      readonly postSaveAreaEffect: Schema.optionalKey<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"areaObjectIgnition">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"areaObjectDamage">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"selfOriginCubePush">;
              readonly creaturePush: Schema.Struct<{
                readonly distanceFeet: Schema.brand<
                  Schema.Number,
                  "MovementFeet"
                >;
                readonly originDirection: Schema.Literal<"away_from_caster">;
              }>;
              readonly unsecuredObjectPush: Schema.Struct<{
                readonly distanceFeet: Schema.brand<
                  Schema.Number,
                  "MovementFeet"
                >;
                readonly originDirection: Schema.Literal<"away_from_caster">;
                readonly objectLocation: Schema.Literal<"entirely_within_area">;
              }>;
              readonly audibleBoom: Schema.Struct<{
                readonly sound: Schema.Literal<"thunderous boom">;
                readonly audibleRadiusFeet: Schema.brand<
                  Schema.Number,
                  "MovementFeet"
                >;
              }>;
            }>,
          ]
        >
      >;
      readonly access: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly tag: Schema.Literal<"prepared">;
          }>,
          Schema.Struct<{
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
          }>,
        ]
      >;
      readonly resource: Schema.Union<
        readonly [
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly tag: Schema.Literal<"statBlockAtWill">;
                readonly castLevel: Schema.brand<
                  Schema.Number,
                  "SpellSlotLevel"
                >;
              }>,
              Schema.Struct<{
                readonly tag: Schema.Literal<"statBlockLimited">;
                readonly castLevel: Schema.brand<
                  Schema.Number,
                  "SpellSlotLevel"
                >;
                readonly resourcePoolRef: Schema.brand<
                  Schema.Trimmed,
                  "BattleResourcePoolExecutionRef"
                >;
              }>,
            ]
          >,
          Schema.Struct<{
            readonly tag: Schema.Literal<"spellSlot">;
            readonly slotLevel: Schema.brand<Schema.Number, "SpellSlotLevel">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"spellAccessFreeCast">;
            readonly castLevel: Schema.brand<Schema.Number, "SpellSlotLevel">;
            readonly resourcePoolRef: Schema.brand<
              Schema.Trimmed,
              "BattleResourcePoolExecutionRef"
            >;
          }>,
        ]
      >;
      readonly castingTime: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"action">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"reaction">;
            readonly trigger: Schema.Struct<{
              readonly kind: Schema.Literal<"takesDamageFromCreature">;
              readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
              readonly requiresVisibleSource: Schema.Boolean;
            }>;
          }>,
        ]
      >;
    }>,
  ]
>;
export declare const saveGatedDamageProfile: {
  procedure: "saveGatedDamage";
  executionSchema: Schema.Union<
    readonly [
      import("./execution-profile.ts").SpellProcedureExecutionSchema<{
        readonly procedure: Schema.Literal<"saveGatedDamage">;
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
                                  string &
                                    import("effect/Brand").Brand<"UnitId">,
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
        readonly ability: Schema.Literals<
          readonly ["str", "dex", "con", "int", "wis", "cha"]
        >;
        readonly dc: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"caster_spell_save_dc">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"fixed">;
              readonly dc: Schema.Finite;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"weapon_attack_dc">;
              readonly base: Schema.Finite;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"innate_dc">;
              readonly base: Schema.Finite;
              readonly ability: Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >;
            }>,
          ]
        >;
        readonly targeting: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"singleCombatant">;
            }>,
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"pointOriginSphere">;
                  readonly radiusFeet: Schema.brand<
                    Schema.Number,
                    "MovementFeet"
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"pointOriginCubeExcludingCaster">;
                  readonly sideFeet: Schema.brand<
                    Schema.Number,
                    "MovementFeet"
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"pointOriginCube">;
                  readonly sideFeet: Schema.brand<
                    Schema.Number,
                    "MovementFeet"
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"selfOriginCone">;
                  readonly lengthFeet: Schema.brand<
                    Schema.Number,
                    "MovementFeet"
                  >;
                }>,
              ]
            >,
            Schema.Struct<{
              readonly kind: Schema.Literal<"pointOriginCylinder">;
              readonly radiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
              readonly heightFeet: Schema.brand<Schema.Number, "MovementFeet">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"selfOriginCube">;
              readonly sideFeet: Schema.brand<Schema.Number, "MovementFeet">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"selfOriginLine">;
              readonly lengthFeet: Schema.brand<Schema.Number, "MovementFeet">;
              readonly widthFeet: Schema.brand<Schema.Number, "MovementFeet">;
            }>,
          ]
        >;
        readonly damage: Schema.Struct<{
          readonly expr: Schema.Struct<{
            readonly dice: Schema.Finite;
            readonly dieSize: Schema.Finite;
            readonly flat: Schema.optionalKey<Schema.Finite>;
            readonly spellcastingMod: Schema.optionalKey<Schema.Literal<true>>;
            readonly abilityModifier: Schema.optionalKey<
              Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >
            >;
          }>;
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
        readonly additionalDamageComponents: Schema.$Array<
          Schema.Struct<{
            readonly expr: Schema.Struct<{
              readonly dice: Schema.Finite;
              readonly dieSize: Schema.Finite;
              readonly flat: Schema.optionalKey<Schema.Finite>;
              readonly spellcastingMod: Schema.optionalKey<
                Schema.Literal<true>
              >;
              readonly abilityModifier: Schema.optionalKey<
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >
              >;
            }>;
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
          }>
        >;
        readonly successDamage: Schema.Literals<readonly ["none", "half"]>;
        readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
        readonly failedSavePostDamageRiders: Schema.$Array<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"nextAttackRollByTarget">;
                readonly mode: Schema.Literal<"disadvantage">;
                readonly expiresAt: Schema.Literal<"endOfTargetNextTurn">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"forcedReactionMovement">;
                readonly direction: Schema.Literal<"awayFromCaster">;
                readonly route: Schema.Literal<"safest">;
                readonly distance: Schema.Literal<"asFarAsPossible">;
                readonly cost: Schema.Literal<"targetReactionIfAvailable">;
              }>,
            ]
          >
        >;
        readonly failedSaveConditionEffects: Schema.$Array<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly expiresAt: Schema.Union<
                  readonly [
                    Schema.Literals<
                      readonly ["endOfCasterNextTurn", "concentration"]
                    >,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"concentration">;
                      readonly durationTicks: Schema.brand<
                        Schema.Number,
                        "ElapsedTimeTicks"
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"duration">;
                      readonly durationTicks: Schema.brand<
                        Schema.Number,
                        "ElapsedTimeTicks"
                      >;
                    }>,
                  ]
                >;
                readonly escape: Schema.NullOr<
                  Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"abilityCheck">;
                        readonly ability: Schema.Literal<"str">;
                        readonly skill: Schema.Literal<"athletics">;
                        readonly allowedActor: Schema.Literals<
                          readonly ["target", "targetOrCreatureWithinReach"]
                        >;
                        readonly successEnds: Schema.Literals<
                          readonly ["condition", "spell"]
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"targetDamagedByCasterOrAlly">;
                      }>,
                    ]
                  >
                >;
                readonly turnStartDamage: Schema.NullOr<
                  Schema.Struct<{
                    readonly expr: Schema.Struct<{
                      readonly dice: Schema.Finite;
                      readonly dieSize: Schema.Finite;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                      readonly spellcastingMod: Schema.optionalKey<
                        Schema.Literal<true>
                      >;
                      readonly abilityModifier: Schema.optionalKey<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>;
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
                  }>
                >;
                readonly repeatSave: Schema.Null;
                readonly kind: Schema.Literal<"fixed">;
                readonly condition: Schema.Literals<
                  readonly [
                    "blinded",
                    "charmed",
                    "deafened",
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
              }>,
              Schema.Struct<{
                readonly expiresAt: Schema.Union<
                  readonly [
                    Schema.Literals<
                      readonly ["endOfCasterNextTurn", "concentration"]
                    >,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"concentration">;
                      readonly durationTicks: Schema.brand<
                        Schema.Number,
                        "ElapsedTimeTicks"
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"duration">;
                      readonly durationTicks: Schema.brand<
                        Schema.Number,
                        "ElapsedTimeTicks"
                      >;
                    }>,
                  ]
                >;
                readonly escape: Schema.Null;
                readonly turnStartDamage: Schema.Null;
                readonly repeatSave: Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly ability: Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >;
                      readonly dc: Schema.Union<
                        readonly [
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"caster_spell_save_dc">;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"fixed">;
                            readonly dc: Schema.Finite;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"weapon_attack_dc">;
                            readonly base: Schema.Finite;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"innate_dc">;
                            readonly base: Schema.Finite;
                            readonly ability: Schema.Literals<
                              readonly [
                                "str",
                                "dex",
                                "con",
                                "int",
                                "wis",
                                "cha",
                              ]
                            >;
                          }>,
                        ]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"counted">;
                      readonly save: Schema.Struct<{
                        readonly ability: Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >;
                        readonly dc: Schema.Union<
                          readonly [
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"caster_spell_save_dc">;
                            }>,
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"fixed">;
                              readonly dc: Schema.Finite;
                            }>,
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"weapon_attack_dc">;
                              readonly base: Schema.Finite;
                            }>,
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"innate_dc">;
                              readonly base: Schema.Finite;
                              readonly ability: Schema.Literals<
                                readonly [
                                  "str",
                                  "dex",
                                  "con",
                                  "int",
                                  "wis",
                                  "cha",
                                ]
                              >;
                            }>,
                          ]
                        >;
                      }>;
                      readonly successThreshold: Schema.Finite;
                      readonly failureThreshold: Schema.Finite;
                      readonly savingThrowDisadvantageAbilities: Schema.NonEmptyArray<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>,
                  ]
                >;
                readonly kind: Schema.Literal<"fixed">;
                readonly condition: Schema.Literals<
                  readonly [
                    "blinded",
                    "charmed",
                    "deafened",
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
              }>,
              Schema.Struct<{
                readonly expiresAt: Schema.Union<
                  readonly [
                    Schema.Literals<
                      readonly ["endOfCasterNextTurn", "concentration"]
                    >,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"concentration">;
                      readonly durationTicks: Schema.brand<
                        Schema.Number,
                        "ElapsedTimeTicks"
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"duration">;
                      readonly durationTicks: Schema.brand<
                        Schema.Number,
                        "ElapsedTimeTicks"
                      >;
                    }>,
                  ]
                >;
                readonly escape: Schema.NullOr<
                  Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"abilityCheck">;
                        readonly ability: Schema.Literal<"str">;
                        readonly skill: Schema.Literal<"athletics">;
                        readonly allowedActor: Schema.Literals<
                          readonly ["target", "targetOrCreatureWithinReach"]
                        >;
                        readonly successEnds: Schema.Literals<
                          readonly ["condition", "spell"]
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"targetDamagedByCasterOrAlly">;
                      }>,
                    ]
                  >
                >;
                readonly turnStartDamage: Schema.NullOr<
                  Schema.Struct<{
                    readonly expr: Schema.Struct<{
                      readonly dice: Schema.Finite;
                      readonly dieSize: Schema.Finite;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                      readonly spellcastingMod: Schema.optionalKey<
                        Schema.Literal<true>
                      >;
                      readonly abilityModifier: Schema.optionalKey<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>;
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
                  }>
                >;
                readonly repeatSave: Schema.Null;
                readonly kind: Schema.Literal<"choice">;
                readonly choices: Schema.NonEmptyArray<
                  Schema.Literals<
                    readonly [
                      "blinded",
                      "charmed",
                      "deafened",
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
              }>,
              Schema.Struct<{
                readonly expiresAt: Schema.Union<
                  readonly [
                    Schema.Literals<
                      readonly ["endOfCasterNextTurn", "concentration"]
                    >,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"concentration">;
                      readonly durationTicks: Schema.brand<
                        Schema.Number,
                        "ElapsedTimeTicks"
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"duration">;
                      readonly durationTicks: Schema.brand<
                        Schema.Number,
                        "ElapsedTimeTicks"
                      >;
                    }>,
                  ]
                >;
                readonly escape: Schema.Null;
                readonly turnStartDamage: Schema.Null;
                readonly repeatSave: Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly ability: Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >;
                      readonly dc: Schema.Union<
                        readonly [
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"caster_spell_save_dc">;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"fixed">;
                            readonly dc: Schema.Finite;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"weapon_attack_dc">;
                            readonly base: Schema.Finite;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"innate_dc">;
                            readonly base: Schema.Finite;
                            readonly ability: Schema.Literals<
                              readonly [
                                "str",
                                "dex",
                                "con",
                                "int",
                                "wis",
                                "cha",
                              ]
                            >;
                          }>,
                        ]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"counted">;
                      readonly save: Schema.Struct<{
                        readonly ability: Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >;
                        readonly dc: Schema.Union<
                          readonly [
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"caster_spell_save_dc">;
                            }>,
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"fixed">;
                              readonly dc: Schema.Finite;
                            }>,
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"weapon_attack_dc">;
                              readonly base: Schema.Finite;
                            }>,
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"innate_dc">;
                              readonly base: Schema.Finite;
                              readonly ability: Schema.Literals<
                                readonly [
                                  "str",
                                  "dex",
                                  "con",
                                  "int",
                                  "wis",
                                  "cha",
                                ]
                              >;
                            }>,
                          ]
                        >;
                      }>;
                      readonly successThreshold: Schema.Finite;
                      readonly failureThreshold: Schema.Finite;
                      readonly savingThrowDisadvantageAbilities: Schema.NonEmptyArray<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>,
                  ]
                >;
                readonly kind: Schema.Literal<"choice">;
                readonly choices: Schema.NonEmptyArray<
                  Schema.Literals<
                    readonly [
                      "blinded",
                      "charmed",
                      "deafened",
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
              }>,
            ]
          >
        >;
        readonly failedSaveAbilityChoices: Schema.NullOr<
          Schema.$Array<
            Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
          >
        >;
        readonly saveRollModeRule: Schema.NullOr<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"hostileTarget">;
                readonly mode: Schema.Literal<"advantage">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"creatureType">;
                readonly creatureType: Schema.Literals<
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
                readonly mode: Schema.Literal<"disadvantage">;
              }>,
            ]
          >
        >;
        readonly saveCoverBenefit: Schema.Literals<
          readonly ["available", "denied"]
        >;
        readonly postSaveAreaEffect: Schema.optionalKey<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"areaObjectIgnition">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"areaObjectDamage">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"selfOriginCubePush">;
                readonly creaturePush: Schema.Struct<{
                  readonly distanceFeet: Schema.brand<
                    Schema.Number,
                    "MovementFeet"
                  >;
                  readonly originDirection: Schema.Literal<"away_from_caster">;
                }>;
                readonly unsecuredObjectPush: Schema.Struct<{
                  readonly distanceFeet: Schema.brand<
                    Schema.Number,
                    "MovementFeet"
                  >;
                  readonly originDirection: Schema.Literal<"away_from_caster">;
                  readonly objectLocation: Schema.Literal<"entirely_within_area">;
                }>;
                readonly audibleBoom: Schema.Struct<{
                  readonly sound: Schema.Literal<"thunderous boom">;
                  readonly audibleRadiusFeet: Schema.brand<
                    Schema.Number,
                    "MovementFeet"
                  >;
                }>;
              }>,
            ]
          >
        >;
        readonly access: Schema.Union<
          readonly [
            Schema.Struct<{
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
            }>,
            Schema.Struct<{
              readonly tag: Schema.Literal<"classCantrip">;
            }>,
            Schema.Struct<{
              readonly tag: Schema.Literal<"spellAccessCantrip">;
            }>,
          ]
        >;
        readonly resource: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly tag: Schema.Literal<"none">;
            }>,
            Schema.Union<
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
            >,
          ]
        >;
        readonly castingTime: Schema.Struct<{
          readonly kind: Schema.Literal<"action">;
        }>;
      }>,
      import("./execution-profile.ts").SpellProcedureExecutionSchema<{
        readonly procedure: Schema.Literal<"saveGatedDamage">;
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
                                  string &
                                    import("effect/Brand").Brand<"UnitId">,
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
        readonly ability: Schema.Literals<
          readonly ["str", "dex", "con", "int", "wis", "cha"]
        >;
        readonly dc: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"caster_spell_save_dc">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"fixed">;
              readonly dc: Schema.Finite;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"weapon_attack_dc">;
              readonly base: Schema.Finite;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"innate_dc">;
              readonly base: Schema.Finite;
              readonly ability: Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >;
            }>,
          ]
        >;
        readonly targeting: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"singleCombatant">;
            }>,
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"pointOriginSphere">;
                  readonly radiusFeet: Schema.brand<
                    Schema.Number,
                    "MovementFeet"
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"pointOriginCubeExcludingCaster">;
                  readonly sideFeet: Schema.brand<
                    Schema.Number,
                    "MovementFeet"
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"pointOriginCube">;
                  readonly sideFeet: Schema.brand<
                    Schema.Number,
                    "MovementFeet"
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"selfOriginCone">;
                  readonly lengthFeet: Schema.brand<
                    Schema.Number,
                    "MovementFeet"
                  >;
                }>,
              ]
            >,
            Schema.Struct<{
              readonly kind: Schema.Literal<"pointOriginCylinder">;
              readonly radiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
              readonly heightFeet: Schema.brand<Schema.Number, "MovementFeet">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"selfOriginCube">;
              readonly sideFeet: Schema.brand<Schema.Number, "MovementFeet">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"selfOriginLine">;
              readonly lengthFeet: Schema.brand<Schema.Number, "MovementFeet">;
              readonly widthFeet: Schema.brand<Schema.Number, "MovementFeet">;
            }>,
          ]
        >;
        readonly damage: Schema.Struct<{
          readonly expr: Schema.Struct<{
            readonly dice: Schema.Finite;
            readonly dieSize: Schema.Finite;
            readonly flat: Schema.optionalKey<Schema.Finite>;
            readonly spellcastingMod: Schema.optionalKey<Schema.Literal<true>>;
            readonly abilityModifier: Schema.optionalKey<
              Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >
            >;
          }>;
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
        readonly additionalDamageComponents: Schema.$Array<
          Schema.Struct<{
            readonly expr: Schema.Struct<{
              readonly dice: Schema.Finite;
              readonly dieSize: Schema.Finite;
              readonly flat: Schema.optionalKey<Schema.Finite>;
              readonly spellcastingMod: Schema.optionalKey<
                Schema.Literal<true>
              >;
              readonly abilityModifier: Schema.optionalKey<
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >
              >;
            }>;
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
          }>
        >;
        readonly successDamage: Schema.Literals<readonly ["none", "half"]>;
        readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
        readonly failedSavePostDamageRiders: Schema.$Array<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"nextAttackRollByTarget">;
                readonly mode: Schema.Literal<"disadvantage">;
                readonly expiresAt: Schema.Literal<"endOfTargetNextTurn">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"forcedReactionMovement">;
                readonly direction: Schema.Literal<"awayFromCaster">;
                readonly route: Schema.Literal<"safest">;
                readonly distance: Schema.Literal<"asFarAsPossible">;
                readonly cost: Schema.Literal<"targetReactionIfAvailable">;
              }>,
            ]
          >
        >;
        readonly failedSaveConditionEffects: Schema.$Array<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly expiresAt: Schema.Union<
                  readonly [
                    Schema.Literals<
                      readonly ["endOfCasterNextTurn", "concentration"]
                    >,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"concentration">;
                      readonly durationTicks: Schema.brand<
                        Schema.Number,
                        "ElapsedTimeTicks"
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"duration">;
                      readonly durationTicks: Schema.brand<
                        Schema.Number,
                        "ElapsedTimeTicks"
                      >;
                    }>,
                  ]
                >;
                readonly escape: Schema.NullOr<
                  Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"abilityCheck">;
                        readonly ability: Schema.Literal<"str">;
                        readonly skill: Schema.Literal<"athletics">;
                        readonly allowedActor: Schema.Literals<
                          readonly ["target", "targetOrCreatureWithinReach"]
                        >;
                        readonly successEnds: Schema.Literals<
                          readonly ["condition", "spell"]
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"targetDamagedByCasterOrAlly">;
                      }>,
                    ]
                  >
                >;
                readonly turnStartDamage: Schema.NullOr<
                  Schema.Struct<{
                    readonly expr: Schema.Struct<{
                      readonly dice: Schema.Finite;
                      readonly dieSize: Schema.Finite;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                      readonly spellcastingMod: Schema.optionalKey<
                        Schema.Literal<true>
                      >;
                      readonly abilityModifier: Schema.optionalKey<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>;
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
                  }>
                >;
                readonly repeatSave: Schema.Null;
                readonly kind: Schema.Literal<"fixed">;
                readonly condition: Schema.Literals<
                  readonly [
                    "blinded",
                    "charmed",
                    "deafened",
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
              }>,
              Schema.Struct<{
                readonly expiresAt: Schema.Union<
                  readonly [
                    Schema.Literals<
                      readonly ["endOfCasterNextTurn", "concentration"]
                    >,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"concentration">;
                      readonly durationTicks: Schema.brand<
                        Schema.Number,
                        "ElapsedTimeTicks"
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"duration">;
                      readonly durationTicks: Schema.brand<
                        Schema.Number,
                        "ElapsedTimeTicks"
                      >;
                    }>,
                  ]
                >;
                readonly escape: Schema.Null;
                readonly turnStartDamage: Schema.Null;
                readonly repeatSave: Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly ability: Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >;
                      readonly dc: Schema.Union<
                        readonly [
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"caster_spell_save_dc">;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"fixed">;
                            readonly dc: Schema.Finite;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"weapon_attack_dc">;
                            readonly base: Schema.Finite;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"innate_dc">;
                            readonly base: Schema.Finite;
                            readonly ability: Schema.Literals<
                              readonly [
                                "str",
                                "dex",
                                "con",
                                "int",
                                "wis",
                                "cha",
                              ]
                            >;
                          }>,
                        ]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"counted">;
                      readonly save: Schema.Struct<{
                        readonly ability: Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >;
                        readonly dc: Schema.Union<
                          readonly [
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"caster_spell_save_dc">;
                            }>,
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"fixed">;
                              readonly dc: Schema.Finite;
                            }>,
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"weapon_attack_dc">;
                              readonly base: Schema.Finite;
                            }>,
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"innate_dc">;
                              readonly base: Schema.Finite;
                              readonly ability: Schema.Literals<
                                readonly [
                                  "str",
                                  "dex",
                                  "con",
                                  "int",
                                  "wis",
                                  "cha",
                                ]
                              >;
                            }>,
                          ]
                        >;
                      }>;
                      readonly successThreshold: Schema.Finite;
                      readonly failureThreshold: Schema.Finite;
                      readonly savingThrowDisadvantageAbilities: Schema.NonEmptyArray<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>,
                  ]
                >;
                readonly kind: Schema.Literal<"fixed">;
                readonly condition: Schema.Literals<
                  readonly [
                    "blinded",
                    "charmed",
                    "deafened",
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
              }>,
              Schema.Struct<{
                readonly expiresAt: Schema.Union<
                  readonly [
                    Schema.Literals<
                      readonly ["endOfCasterNextTurn", "concentration"]
                    >,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"concentration">;
                      readonly durationTicks: Schema.brand<
                        Schema.Number,
                        "ElapsedTimeTicks"
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"duration">;
                      readonly durationTicks: Schema.brand<
                        Schema.Number,
                        "ElapsedTimeTicks"
                      >;
                    }>,
                  ]
                >;
                readonly escape: Schema.NullOr<
                  Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"abilityCheck">;
                        readonly ability: Schema.Literal<"str">;
                        readonly skill: Schema.Literal<"athletics">;
                        readonly allowedActor: Schema.Literals<
                          readonly ["target", "targetOrCreatureWithinReach"]
                        >;
                        readonly successEnds: Schema.Literals<
                          readonly ["condition", "spell"]
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"targetDamagedByCasterOrAlly">;
                      }>,
                    ]
                  >
                >;
                readonly turnStartDamage: Schema.NullOr<
                  Schema.Struct<{
                    readonly expr: Schema.Struct<{
                      readonly dice: Schema.Finite;
                      readonly dieSize: Schema.Finite;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                      readonly spellcastingMod: Schema.optionalKey<
                        Schema.Literal<true>
                      >;
                      readonly abilityModifier: Schema.optionalKey<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>;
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
                  }>
                >;
                readonly repeatSave: Schema.Null;
                readonly kind: Schema.Literal<"choice">;
                readonly choices: Schema.NonEmptyArray<
                  Schema.Literals<
                    readonly [
                      "blinded",
                      "charmed",
                      "deafened",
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
              }>,
              Schema.Struct<{
                readonly expiresAt: Schema.Union<
                  readonly [
                    Schema.Literals<
                      readonly ["endOfCasterNextTurn", "concentration"]
                    >,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"concentration">;
                      readonly durationTicks: Schema.brand<
                        Schema.Number,
                        "ElapsedTimeTicks"
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"duration">;
                      readonly durationTicks: Schema.brand<
                        Schema.Number,
                        "ElapsedTimeTicks"
                      >;
                    }>,
                  ]
                >;
                readonly escape: Schema.Null;
                readonly turnStartDamage: Schema.Null;
                readonly repeatSave: Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly ability: Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >;
                      readonly dc: Schema.Union<
                        readonly [
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"caster_spell_save_dc">;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"fixed">;
                            readonly dc: Schema.Finite;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"weapon_attack_dc">;
                            readonly base: Schema.Finite;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"innate_dc">;
                            readonly base: Schema.Finite;
                            readonly ability: Schema.Literals<
                              readonly [
                                "str",
                                "dex",
                                "con",
                                "int",
                                "wis",
                                "cha",
                              ]
                            >;
                          }>,
                        ]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"counted">;
                      readonly save: Schema.Struct<{
                        readonly ability: Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >;
                        readonly dc: Schema.Union<
                          readonly [
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"caster_spell_save_dc">;
                            }>,
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"fixed">;
                              readonly dc: Schema.Finite;
                            }>,
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"weapon_attack_dc">;
                              readonly base: Schema.Finite;
                            }>,
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"innate_dc">;
                              readonly base: Schema.Finite;
                              readonly ability: Schema.Literals<
                                readonly [
                                  "str",
                                  "dex",
                                  "con",
                                  "int",
                                  "wis",
                                  "cha",
                                ]
                              >;
                            }>,
                          ]
                        >;
                      }>;
                      readonly successThreshold: Schema.Finite;
                      readonly failureThreshold: Schema.Finite;
                      readonly savingThrowDisadvantageAbilities: Schema.NonEmptyArray<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>,
                  ]
                >;
                readonly kind: Schema.Literal<"choice">;
                readonly choices: Schema.NonEmptyArray<
                  Schema.Literals<
                    readonly [
                      "blinded",
                      "charmed",
                      "deafened",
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
              }>,
            ]
          >
        >;
        readonly failedSaveAbilityChoices: Schema.NullOr<
          Schema.$Array<
            Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
          >
        >;
        readonly saveRollModeRule: Schema.NullOr<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"hostileTarget">;
                readonly mode: Schema.Literal<"advantage">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"creatureType">;
                readonly creatureType: Schema.Literals<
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
                readonly mode: Schema.Literal<"disadvantage">;
              }>,
            ]
          >
        >;
        readonly saveCoverBenefit: Schema.Literals<
          readonly ["available", "denied"]
        >;
        readonly postSaveAreaEffect: Schema.optionalKey<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"areaObjectIgnition">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"areaObjectDamage">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"selfOriginCubePush">;
                readonly creaturePush: Schema.Struct<{
                  readonly distanceFeet: Schema.brand<
                    Schema.Number,
                    "MovementFeet"
                  >;
                  readonly originDirection: Schema.Literal<"away_from_caster">;
                }>;
                readonly unsecuredObjectPush: Schema.Struct<{
                  readonly distanceFeet: Schema.brand<
                    Schema.Number,
                    "MovementFeet"
                  >;
                  readonly originDirection: Schema.Literal<"away_from_caster">;
                  readonly objectLocation: Schema.Literal<"entirely_within_area">;
                }>;
                readonly audibleBoom: Schema.Struct<{
                  readonly sound: Schema.Literal<"thunderous boom">;
                  readonly audibleRadiusFeet: Schema.brand<
                    Schema.Number,
                    "MovementFeet"
                  >;
                }>;
              }>,
            ]
          >
        >;
        readonly access: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly tag: Schema.Literal<"prepared">;
            }>,
            Schema.Struct<{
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
            }>,
          ]
        >;
        readonly resource: Schema.Union<
          readonly [
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly tag: Schema.Literal<"statBlockAtWill">;
                  readonly castLevel: Schema.brand<
                    Schema.Number,
                    "SpellSlotLevel"
                  >;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"statBlockLimited">;
                  readonly castLevel: Schema.brand<
                    Schema.Number,
                    "SpellSlotLevel"
                  >;
                  readonly resourcePoolRef: Schema.brand<
                    Schema.Trimmed,
                    "BattleResourcePoolExecutionRef"
                  >;
                }>,
              ]
            >,
            Schema.Struct<{
              readonly tag: Schema.Literal<"spellSlot">;
              readonly slotLevel: Schema.brand<Schema.Number, "SpellSlotLevel">;
            }>,
            Schema.Struct<{
              readonly tag: Schema.Literal<"spellAccessFreeCast">;
              readonly castLevel: Schema.brand<Schema.Number, "SpellSlotLevel">;
              readonly resourcePoolRef: Schema.brand<
                Schema.Trimmed,
                "BattleResourcePoolExecutionRef"
              >;
            }>,
          ]
        >;
        readonly castingTime: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"action">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"reaction">;
              readonly trigger: Schema.Struct<{
                readonly kind: Schema.Literal<"takesDamageFromCreature">;
                readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
                readonly requiresVisibleSource: Schema.Boolean;
              }>;
            }>,
          ]
        >;
      }>,
    ]
  >;
  casterRequirements: (
    facts: import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts &
      SaveGatedDamageMechanicsFacts & {},
  ) => {
    spellAttackBonus: "unused";
    spellSaveDc: "required" | "unused";
  };
  admitMechanics: typeof admitSaveGatedDamageMechanics;
  discoverCastAct: typeof discoverSaveGatedDamageCastAct;
  resolve: typeof resolveSaveGatedDamage;
};
export {};
