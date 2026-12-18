import type { ElapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import {
  type BattleActDiscoveryCandidate,
  type BattleResolutionResult,
  type BattleState,
  type SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import type { SpellDefinitionRuleFacts } from "../../procedure-execution/spell-rule-facts.ts";
import { CombatantId } from "../../identity.ts";
import type { SpellProcedureProfileResolveInput } from "./profile.ts";
import {
  type SpellCanonicalDurationValue,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
import { type SpellMechanicsBranchPath } from "@dnd/surface/surface/spell-mechanics-path";
import { Schema } from "effect";
type GrantedAlternateActionCostInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "grantedAlternateActionCost";
  }
>;
type GrantedAlternateActionCostResolveInput =
  SpellProcedureProfileResolveInput<GrantedAlternateActionCostInvocation>;
type GrantedAlternateActionCostMechanicsFacts = Omit<
  SpellDefinitionRuleFacts,
  "range" | "duration"
> & {
  readonly range: Extract<
    SpellDefinitionRuleFacts["range"],
    {
      readonly kind: "self";
    }
  >;
  readonly duration: Extract<
    SpellDefinitionRuleFacts["duration"],
    {
      readonly kind: "concentration";
    }
  > & {
    readonly upTo: SpellCanonicalDurationValue;
  };
  readonly durationTicks: ElapsedTimeTicks;
};
export declare const GRANTED_ALTERNATE_ACTION_COST_FAILED_FACTS: readonly [
  "level",
  "castingTime",
  "range",
  "duration",
  "durationExtension",
  "durationEnding",
  "attachment",
  "initialPhase",
  "initialEffect",
  "operationCount",
  "operation",
  "operationEffect",
];
type GrantedAlternateActionCostFailedFact =
  (typeof GRANTED_ALTERNATE_ACTION_COST_FAILED_FACTS)[number];
type GrantedAlternateActionCostIssue = {
  readonly failedFact: GrantedAlternateActionCostFailedFact;
  readonly mechanicsPath: SpellMechanicsBranchPath;
};
type GrantedAlternateActionCostInspection = SpellProcedureMechanicsInspection<
  "grantedAlternateActionCost",
  GrantedAlternateActionCostMechanicsFacts,
  GrantedAlternateActionCostInvocation,
  ReturnType<typeof grantedAlternateActionCostIssueResult>
>;
declare function grantedAlternateActionCostIssueResult(
  issue: GrantedAlternateActionCostIssue,
): {
  tag: "spellProcedureAdmissionIssue";
  procedure: "grantedAlternateActionCost";
  failedFact:
    | "attachment"
    | "castingTime"
    | "duration"
    | "durationEnding"
    | "durationExtension"
    | "initialEffect"
    | "initialPhase"
    | "level"
    | "operation"
    | "operationCount"
    | "operationEffect"
    | "range";
  mechanicsPath: SpellMechanicsBranchPath;
  message: string;
};
declare function admitGrantedAlternateActionCostMechanics(
  source: SpellMechanicsAdmissionSource,
): GrantedAlternateActionCostInspection;
declare function discoverGrantedAlternateActionCostCastAct(
  state: BattleState,
  actorId: CombatantId,
  invocation: import("../../battle-state-execution.ts").BattleExecutableSpellInvocation<GrantedAlternateActionCostInvocation>,
): readonly BattleActDiscoveryCandidate[];
declare function resolveGrantedAlternateActionCost(
  input: GrantedAlternateActionCostResolveInput,
): BattleResolutionResult;
export declare const grantedAlternateActionCostProfile: {
  procedure: "grantedAlternateActionCost";
  executionSchema: import("./execution-profile.ts").SpellProcedureExecutionSchema<{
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
    readonly procedure: Schema.Literal<"grantedAlternateActionCost">;
    readonly spellRuleFacts: Schema.Struct<{
      readonly level: Schema.Literals<readonly [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]>;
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
    readonly actionCost: Schema.Literal<"bonusAction">;
    readonly activeEffect: Schema.Struct<{
      readonly effectRef: Schema.optionalKey<Schema.Never>;
      readonly kind: Schema.Literal<"spellBonusActionStandardAction">;
      readonly action: Schema.Literal<"dash">;
      readonly sourceCombatantId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly expiresAt: Schema.Codec<
        {
          readonly kind: "concentration";
          readonly combatantId: string &
            import("effect/Brand").Brand<"CreatureId"> &
            import("effect/Brand").Brand<"CombatantId">;
          readonly durationTicks?: number &
            import("effect/Brand").Brand<"ElapsedTimeTicks">;
        },
        {
          readonly kind: "concentration";
          readonly combatantId: string;
          readonly durationTicks?: number;
        },
        never,
        never
      >;
    }>;
  }>;
  casterRequirements: () => {
    spellAttackBonus: "unused";
    spellSaveDc: "unused";
  };
  admitMechanics: typeof admitGrantedAlternateActionCostMechanics;
  discoverCastAct: typeof discoverGrantedAlternateActionCostCastAct;
  resolve: typeof resolveGrantedAlternateActionCost;
};
export {};
