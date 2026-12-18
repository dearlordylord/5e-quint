import { type ElapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { CombatantId } from "../../identity.ts";
import {
  MovementFeet,
  PositiveInteger,
  type DamageDieSize,
  type DamageType,
} from "@dnd/shared/types";
import type { DiceAmount } from "@dnd/surface/surface/types";
import { Schema } from "effect";
import {
  type BattleActDiscoveryCandidate,
  type BattleExecutableSpellInvocation,
  type BattleResolutionResult,
  type BattleState,
  type SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import {
  GRANTED_AREA_SAVE_DAMAGE_AUTHORED_FACTS,
  GRANTED_AREA_SAVE_DAMAGE_DIE_SIZE,
  GRANTED_AREA_SAVE_DAMAGE_EXECUTION_FACTS,
} from "../domain-constants.ts";
import type { SpellProcedureProfileResolveInput } from "./profile.ts";
import type { SpellDefinitionRuleFacts } from "../../procedure-execution/spell-rule-facts.ts";
import {
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
type GrantedAreaSaveDamageActionInvocation = Extract<
  SupportedSpellInvocation,
  {
    readonly procedure: "grantedAreaSaveDamageAction";
  }
>;
type GrantedAreaSaveDamageActionResolveInput =
  SpellProcedureProfileResolveInput<GrantedAreaSaveDamageActionInvocation>;
type GrantedAreaSaveDamageAmount = Extract<
  DiceAmount,
  {
    readonly kind: typeof GRANTED_AREA_SAVE_DAMAGE_AUTHORED_FACTS.damage.kind;
  }
> & {
  readonly axis: typeof GRANTED_AREA_SAVE_DAMAGE_AUTHORED_FACTS.damage.axis;
  readonly base: {
    readonly dice: PositiveInteger &
      (typeof GRANTED_AREA_SAVE_DAMAGE_AUTHORED_FACTS.damage)["baseDice"];
    readonly dieSize: DamageDieSize & typeof GRANTED_AREA_SAVE_DAMAGE_DIE_SIZE;
  };
  readonly perLevel: {
    readonly dice: PositiveInteger &
      (typeof GRANTED_AREA_SAVE_DAMAGE_AUTHORED_FACTS.damage)["perSlotDice"];
    readonly dieSize?: DamageDieSize & typeof GRANTED_AREA_SAVE_DAMAGE_DIE_SIZE;
  };
  readonly startingAtLevel: PositiveInteger &
    (typeof GRANTED_AREA_SAVE_DAMAGE_AUTHORED_FACTS.damage)["startingAtLevel"];
};
type GrantedAreaSaveDamageActionMechanicsFacts = SpellDefinitionRuleFacts & {
  readonly ability: typeof GRANTED_AREA_SAVE_DAMAGE_EXECUTION_FACTS.ability;
  readonly dc: GrantedAreaSaveDamageActionInvocation["dc"];
  readonly rangeFeet: MovementFeet;
  readonly durationTicks: ElapsedTimeTicks;
  readonly coneLengthFeet: GrantedAreaSaveDamageActionInvocation["coneLengthFeet"];
  readonly damageTypeChoices: readonly [DamageType, ...DamageType[]];
  readonly damage: {
    readonly baseDice: GrantedAreaSaveDamageAmount["base"]["dice"];
    readonly dieSize: GrantedAreaSaveDamageAmount["base"]["dieSize"];
    readonly perSlotDice: GrantedAreaSaveDamageAmount["perLevel"]["dice"];
    readonly startingAtLevel: GrantedAreaSaveDamageAmount["startingAtLevel"];
  };
};
type GrantedAreaSaveDamageActionFailedFact =
  | "level"
  | "castingTime"
  | "range"
  | "duration"
  | "durationValue"
  | "durationExtension"
  | "durationEnding"
  | "rootShape"
  | "attachment"
  | "phase"
  | "operationCount"
  | "operation"
  | "trigger"
  | "effect"
  | "saveAbility"
  | "saveDc"
  | "saveAttachment"
  | "cone"
  | "successOutcome"
  | "damageEffect"
  | "damageAmount"
  | "damageType"
  | "damageTypeChoices"
  | "extraOperation"
  | "authoredConditionalMechanics"
  | "requiredFacts";
type GrantedAreaSaveDamageActionMechanicsIssue = SpellProcedureAdmissionIssue<
  "grantedAreaSaveDamageAction",
  GrantedAreaSaveDamageActionFailedFact,
  UnitMechanicsPath
>;
declare function admitGrantedAreaSaveDamageActionMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "grantedAreaSaveDamageAction",
  GrantedAreaSaveDamageActionMechanicsFacts,
  GrantedAreaSaveDamageActionInvocation,
  GrantedAreaSaveDamageActionMechanicsIssue
>;
declare function discoverGrantedAreaSaveDamageActionCastAct(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<GrantedAreaSaveDamageActionInvocation>,
): readonly BattleActDiscoveryCandidate[];
declare function resolveGrantedAreaSaveDamageAction(
  input: GrantedAreaSaveDamageActionResolveInput,
): BattleResolutionResult;
export declare const GrantedAreaSaveDamageActionInvocationSchema: import("./execution-profile.ts").SpellProcedureExecutionSchema<{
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
  readonly procedure: Schema.Literal<"grantedAreaSaveDamageAction">;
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
  readonly ability: Schema.Literal<"dex">;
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
  readonly targeting: Schema.Struct<{
    readonly kind: Schema.Literal<"targetList">;
    readonly minTargets: Schema.Literal<1>;
    readonly maxTargets: Schema.Literal<1>;
  }>;
  readonly activeEffect: Schema.Struct<{
    readonly effectRef: Schema.optionalKey<Schema.Never>;
    readonly kind: Schema.Literal<"grantedAreaSaveDamageAction">;
    readonly sourceCombatantId: Schema.brand<
      Schema.brand<Schema.Trimmed, "CreatureId">,
      "CombatantId"
    >;
    readonly expiresAt: Schema.Struct<{
      readonly kind: Schema.Literal<"concentration">;
      readonly combatantId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly durationTicks: Schema.brand<Schema.Number, "ElapsedTimeTicks">;
    }>;
  }>;
  readonly damageTypeChoices: Schema.NonEmptyArray<
    Schema.Literals<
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
    >
  >;
  readonly coneLengthFeet: Schema.brand<Schema.Literal<15>, "MovementFeet">;
  readonly damageDice: Schema.brand<
    Schema.brand<Schema.Number, "Integer">,
    "PositiveInteger"
  >;
  readonly damageDieSize: Schema.refine<
    6,
    Schema.Literals<readonly [4, 6, 8, 10, 12]>
  >;
  readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
}>;
export declare const grantedAreaSaveDamageActionProfile: {
  procedure: "grantedAreaSaveDamageAction";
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
    readonly procedure: Schema.Literal<"grantedAreaSaveDamageAction">;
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
    readonly ability: Schema.Literal<"dex">;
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
    readonly targeting: Schema.Struct<{
      readonly kind: Schema.Literal<"targetList">;
      readonly minTargets: Schema.Literal<1>;
      readonly maxTargets: Schema.Literal<1>;
    }>;
    readonly activeEffect: Schema.Struct<{
      readonly effectRef: Schema.optionalKey<Schema.Never>;
      readonly kind: Schema.Literal<"grantedAreaSaveDamageAction">;
      readonly sourceCombatantId: Schema.brand<
        Schema.brand<Schema.Trimmed, "CreatureId">,
        "CombatantId"
      >;
      readonly expiresAt: Schema.Struct<{
        readonly kind: Schema.Literal<"concentration">;
        readonly combatantId: Schema.brand<
          Schema.brand<Schema.Trimmed, "CreatureId">,
          "CombatantId"
        >;
        readonly durationTicks: Schema.brand<Schema.Number, "ElapsedTimeTicks">;
      }>;
    }>;
    readonly damageTypeChoices: Schema.NonEmptyArray<
      Schema.Literals<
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
      >
    >;
    readonly coneLengthFeet: Schema.brand<Schema.Literal<15>, "MovementFeet">;
    readonly damageDice: Schema.brand<
      Schema.brand<Schema.Number, "Integer">,
      "PositiveInteger"
    >;
    readonly damageDieSize: Schema.refine<
      6,
      Schema.Literals<readonly [4, 6, 8, 10, 12]>
    >;
    readonly rangeFeet: Schema.brand<Schema.Number, "MovementFeet">;
  }>;
  casterRequirements: (facts: GrantedAreaSaveDamageActionMechanicsFacts) => {
    spellAttackBonus: "unused";
    spellSaveDc: "required" | "unused";
  };
  admitMechanics: typeof admitGrantedAreaSaveDamageActionMechanics;
  discoverCastAct: typeof discoverGrantedAreaSaveDamageActionCastAct;
  resolve: typeof resolveGrantedAreaSaveDamageAction;
};
export {};
