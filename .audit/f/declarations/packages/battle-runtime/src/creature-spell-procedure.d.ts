import type { ElapsedTimeTicks } from "@dnd/shared/elapsed-time";
import type {
  RepeatSpatialMeleeSpellAttackProxyLiveSpellProcedureExecution,
  SpellSiphoningAttackLiveProcedureExecution,
} from "./procedure-execution/spell-procedure-execution.ts";
import type { CreateSpatialMeleeSpellAttackProxySpellProcedureExecution } from "./procedure-execution/spell-procedure-execution.ts";
import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleExecutableSpellInvocation,
} from "./battle-state-execution.ts";
import type { BattleProcedureExecutionRef } from "./identity.ts";
export declare function creatureSpellProcedure(
  actor: BattleCreatureState,
  procedureRef: BattleProcedureExecutionRef,
): BattleExecutableSpellInvocation | undefined;
/** Retained initial facts remain available to effects after casting resources expire. */
export declare function creatureRetainedSpellProcedureExecution(
  actor: BattleCreatureState,
  procedureRef: BattleProcedureExecutionRef,
):
  | BattleExecutableSpellInvocation
  | import("./character-execution.ts").SpellProcedureExecution
  | undefined;
/** Initial casting facts remain in the canonical execution owner after payment. */
export declare function creatureSpatialMeleeSpellAttackProxySource(
  actor: BattleCreatureState,
  procedureRef: BattleProcedureExecutionRef,
): CreateSpatialMeleeSpellAttackProxySpellProcedureExecution | undefined;
/** Live Stat Block repeats derive from their effect and retained initial cast. */
export declare function creatureSpellEffectProcedures(
  actor: BattleCreatureState,
): readonly (RepeatSpatialMeleeSpellAttackProxyLiveSpellProcedureExecution & {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
})[];
/** Repeat attacks derive the originally selected dice from the paid casting procedure. */
export declare function creatureSiphoningSpellAttacks(
  actor: BattleCreatureState,
): readonly (SpellSiphoningAttackLiveProcedureExecution & {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
})[];
export declare function creatureSiphoningSpellAttackSource(
  actor: BattleCreatureState,
  effect: Extract<
    BattleActiveEffect,
    {
      readonly kind: "spellSiphoningAttack";
    }
  >,
):
  | (Omit<
      import("./character-execution.ts").SpellAttackDamageClassCantripSpellProcedureExecution,
      "access" | "resource" | "spellRuleFacts"
    > & {
      readonly spellRuleFacts: {
        readonly school:
          | "abjuration"
          | "conjuration"
          | "divination"
          | "enchantment"
          | "evocation"
          | "illusion"
          | "necromancy"
          | "transmutation";
        readonly range:
          | {
              readonly kind: "self";
            }
          | {
              readonly kind: "touch";
            }
          | {
              readonly kind: "unlimited";
            }
          | {
              readonly kind: "point";
              readonly feet:
                | (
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
                      }
                  )
                | (number & import("effect/Brand").Brand<"DistanceFeet">);
            };
        readonly duration:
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
            );
        readonly components: {
          readonly verbal: boolean;
          readonly somatic: boolean;
          readonly hasMaterial: boolean;
          readonly hasPricedOrConsumedMaterial: boolean;
        };
        readonly twinnedTargetCount: {
          readonly base: number;
          readonly baseLevel: number;
        } | null;
        readonly level: 0;
        readonly castingSource: {
          readonly tag: "classSpellcasting";
          readonly className:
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
            | "wizard";
          readonly abilityModifier: number &
            import("effect/Brand").Brand<"AbilityModifier">;
        };
      };
      readonly access: {
        readonly tag: "classCantrip";
      };
      readonly resource: {
        readonly tag: "none";
      };
    } & {
      readonly procedure: "spellAttackDamage";
      readonly attackKind: "melee_spell_attack";
      readonly repeatSiphonDurationTicks: ElapsedTimeTicks;
    })
  | (Omit<
      import("./character-execution.ts").SpellAttackDamageClassCantripSpellProcedureExecution,
      "access" | "resource" | "spellRuleFacts"
    > & {
      readonly spellRuleFacts: {
        readonly school:
          | "abjuration"
          | "conjuration"
          | "divination"
          | "enchantment"
          | "evocation"
          | "illusion"
          | "necromancy"
          | "transmutation";
        readonly range:
          | {
              readonly kind: "self";
            }
          | {
              readonly kind: "touch";
            }
          | {
              readonly kind: "unlimited";
            }
          | {
              readonly kind: "point";
              readonly feet:
                | (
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
                      }
                  )
                | (number & import("effect/Brand").Brand<"DistanceFeet">);
            };
        readonly duration:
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
            );
        readonly components: {
          readonly verbal: boolean;
          readonly somatic: boolean;
          readonly hasMaterial: boolean;
          readonly hasPricedOrConsumedMaterial: boolean;
        };
        readonly twinnedTargetCount: {
          readonly base: number;
          readonly baseLevel: number;
        } | null;
        readonly level: 0;
        readonly castingSource: {
          readonly tag: "spellAccess";
          readonly spellAccessRef: string &
            import("effect/Brand").Brand<"BattleSpellAccessExecutionRef">;
          readonly abilityModifier: number &
            import("effect/Brand").Brand<"AbilityModifier">;
        };
      };
      readonly access: {
        readonly tag: "spellAccessCantrip";
      };
      readonly resource: {
        readonly tag: "none";
      };
    } & {
      readonly procedure: "spellAttackDamage";
      readonly attackKind: "melee_spell_attack";
      readonly repeatSiphonDurationTicks: ElapsedTimeTicks;
    })
  | (Omit<
      import("./character-execution.ts").SpellAttackDamagePreparedSpellProcedureExecution,
      "access" | "resource" | "spellRuleFacts"
    > & {
      readonly spellRuleFacts: {
        readonly school:
          | "abjuration"
          | "conjuration"
          | "divination"
          | "enchantment"
          | "evocation"
          | "illusion"
          | "necromancy"
          | "transmutation";
        readonly range:
          | {
              readonly kind: "self";
            }
          | {
              readonly kind: "touch";
            }
          | {
              readonly kind: "unlimited";
            }
          | {
              readonly kind: "point";
              readonly feet:
                | (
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
                      }
                  )
                | (number & import("effect/Brand").Brand<"DistanceFeet">);
            };
        readonly duration:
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
            );
        readonly components: {
          readonly verbal: boolean;
          readonly somatic: boolean;
          readonly hasMaterial: boolean;
          readonly hasPricedOrConsumedMaterial: boolean;
        };
        readonly twinnedTargetCount: {
          readonly base: number;
          readonly baseLevel: number;
        } | null;
        readonly castingSource:
          | {
              readonly tag: "classSpellcasting";
              readonly className:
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
                | "wizard";
              readonly abilityModifier: number &
                import("effect/Brand").Brand<"AbilityModifier">;
            }
          | {
              readonly tag: "spellAccess";
              readonly spellAccessRef: string &
                import("effect/Brand").Brand<"BattleSpellAccessExecutionRef">;
              readonly abilityModifier: number &
                import("effect/Brand").Brand<"AbilityModifier">;
            };
        readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
      };
      readonly access: {
        readonly tag: "prepared";
      };
      readonly resource: {
        readonly tag: "spellSlot";
        readonly slotLevel: number &
          import("effect/Brand").Brand<"SpellSlotLevel">;
      };
    } & {
      readonly procedure: "spellAttackDamage";
      readonly attackKind: "melee_spell_attack";
      readonly repeatSiphonDurationTicks: ElapsedTimeTicks;
    })
  | (Omit<
      import("./character-execution.ts").SpellAttackDamagePreparedSpellProcedureExecution,
      "access" | "resource" | "spellRuleFacts"
    > & {
      readonly spellRuleFacts: {
        readonly school:
          | "abjuration"
          | "conjuration"
          | "divination"
          | "enchantment"
          | "evocation"
          | "illusion"
          | "necromancy"
          | "transmutation";
        readonly range:
          | {
              readonly kind: "self";
            }
          | {
              readonly kind: "touch";
            }
          | {
              readonly kind: "unlimited";
            }
          | {
              readonly kind: "point";
              readonly feet:
                | (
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
                      }
                  )
                | (number & import("effect/Brand").Brand<"DistanceFeet">);
            };
        readonly duration:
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
            );
        readonly components: {
          readonly verbal: boolean;
          readonly somatic: boolean;
          readonly hasMaterial: boolean;
          readonly hasPricedOrConsumedMaterial: boolean;
        };
        readonly twinnedTargetCount: {
          readonly base: number;
          readonly baseLevel: number;
        } | null;
        readonly castingSource:
          | {
              readonly tag: "classSpellcasting";
              readonly className:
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
                | "wizard";
              readonly abilityModifier: number &
                import("effect/Brand").Brand<"AbilityModifier">;
            }
          | {
              readonly tag: "spellAccess";
              readonly spellAccessRef: string &
                import("effect/Brand").Brand<"BattleSpellAccessExecutionRef">;
              readonly abilityModifier: number &
                import("effect/Brand").Brand<"AbilityModifier">;
            };
        readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
      };
      readonly access: {
        readonly tag: "prepared";
      };
      readonly resource: {
        readonly tag: "spellAccessFreeCast";
        readonly castLevel: number &
          import("effect/Brand").Brand<"SpellSlotLevel">;
        readonly resourcePoolRef: string &
          import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
      };
    } & {
      readonly procedure: "spellAttackDamage";
      readonly attackKind: "melee_spell_attack";
      readonly repeatSiphonDurationTicks: ElapsedTimeTicks;
    })
  | (Omit<
      import("./character-execution.ts").SpellAttackDamagePreparedSpellProcedureExecution,
      "access" | "attackKind" | "repeatSiphonDurationTicks" | "resource"
    > & {
      readonly access: import("./procedure-execution/spell-invocation-vocabulary.ts").SpellEffectSpellAccess;
      readonly resource: import("./procedure-execution/spell-invocation-vocabulary.ts").NoSpellInvocationResource;
      readonly attackKind: "melee_spell_attack";
      readonly repeatSiphonDurationTicks: ElapsedTimeTicks;
    } & {
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
    })
  | (Omit<
      import("./character-execution.ts").SpellAttackDamageClassCantripSpellProcedureExecution,
      "access" | "actionCost" | "resource" | "spellRuleFacts"
    > & {
      readonly spellRuleFacts: {
        readonly school:
          | "abjuration"
          | "conjuration"
          | "divination"
          | "enchantment"
          | "evocation"
          | "illusion"
          | "necromancy"
          | "transmutation";
        readonly range:
          | {
              readonly kind: "self";
            }
          | {
              readonly kind: "touch";
            }
          | {
              readonly kind: "unlimited";
            }
          | {
              readonly kind: "point";
              readonly feet:
                | (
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
                      }
                  )
                | (number & import("effect/Brand").Brand<"DistanceFeet">);
            };
        readonly duration:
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
            );
        readonly components: {
          readonly verbal: boolean;
          readonly somatic: boolean;
          readonly hasMaterial: boolean;
          readonly hasPricedOrConsumedMaterial: boolean;
        };
        readonly twinnedTargetCount: {
          readonly base: number;
          readonly baseLevel: number;
        } | null;
        readonly castingSource:
          | {
              readonly tag: "statBlock";
              readonly invocationRef: {
                readonly procedureRef: string &
                  import("effect/Brand").Brand<"BattleProcedureExecutionRef"> &
                  import("effect/Brand").Brand<"BattleStatBlockProcedureExecutionRef">;
                readonly groupOrdinal: number &
                  import("effect/Brand").Brand<"StatBlockSpellcastingGroupOrdinal">;
                readonly invocationOrdinal: number &
                  import("effect/Brand").Brand<"StatBlockSpellcastingInvocationOrdinal">;
              };
              readonly abilityModifier: number &
                import("effect/Brand").Brand<"AbilityModifier">;
              readonly spellSaveDc: import("effect/Option").Option<
                number & import("effect/Brand").Brand<"DifficultyClass">
              >;
              readonly spellAttackBonus: import("effect/Option").Option<
                number & import("effect/Brand").Brand<"AttackBonus">
              >;
              readonly castingTime:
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
                  }
                | {
                    readonly kind: "minutes";
                    readonly amount: number;
                    readonly ritual: boolean;
                  }
                | {
                    readonly kind: "hours";
                    readonly amount: number;
                    readonly ritual: boolean;
                  };
              readonly actionCost: "magicAction";
            }
          | {
              readonly tag: "statBlock";
              readonly invocationRef: {
                readonly procedureRef: string &
                  import("effect/Brand").Brand<"BattleProcedureExecutionRef"> &
                  import("effect/Brand").Brand<"BattleStatBlockProcedureExecutionRef">;
                readonly groupOrdinal: number &
                  import("effect/Brand").Brand<"StatBlockSpellcastingGroupOrdinal">;
                readonly invocationOrdinal: number &
                  import("effect/Brand").Brand<"StatBlockSpellcastingInvocationOrdinal">;
              };
              readonly abilityModifier: number &
                import("effect/Brand").Brand<"AbilityModifier">;
              readonly spellSaveDc: import("effect/Option").Option<
                number & import("effect/Brand").Brand<"DifficultyClass">
              >;
              readonly spellAttackBonus: import("effect/Option").Option<
                number & import("effect/Brand").Brand<"AttackBonus">
              >;
              readonly castingTime:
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
                  };
              readonly actionCost: "bonusAction";
            };
        readonly level: 0;
      };
      readonly access: {
        readonly tag: "statBlockCantrip";
        readonly invocationRef: {
          readonly procedureRef: string &
            import("effect/Brand").Brand<"BattleProcedureExecutionRef"> &
            import("effect/Brand").Brand<"BattleStatBlockProcedureExecutionRef">;
          readonly groupOrdinal: number &
            import("effect/Brand").Brand<"StatBlockSpellcastingGroupOrdinal">;
          readonly invocationOrdinal: number &
            import("effect/Brand").Brand<"StatBlockSpellcastingInvocationOrdinal">;
        };
      };
      readonly resource:
        | {
            readonly tag: "statBlockAtWill";
            readonly castLevel: 0;
          }
        | {
            readonly tag: "statBlockLimited";
            readonly castLevel: 0;
            readonly resourcePoolRef: string &
              import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
          };
    } & {
      readonly actionCost: "magicAction" | "bonusAction";
    } & {
      readonly procedure: "spellAttackDamage";
      readonly attackKind: "melee_spell_attack";
      readonly repeatSiphonDurationTicks: ElapsedTimeTicks;
    })
  | (Omit<
      import("./character-execution.ts").SpellAttackDamagePreparedSpellProcedureExecution,
      "access" | "actionCost" | "resource" | "spellRuleFacts"
    > & {
      readonly spellRuleFacts: {
        readonly school:
          | "abjuration"
          | "conjuration"
          | "divination"
          | "enchantment"
          | "evocation"
          | "illusion"
          | "necromancy"
          | "transmutation";
        readonly range:
          | {
              readonly kind: "self";
            }
          | {
              readonly kind: "touch";
            }
          | {
              readonly kind: "unlimited";
            }
          | {
              readonly kind: "point";
              readonly feet:
                | (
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
                      }
                  )
                | (number & import("effect/Brand").Brand<"DistanceFeet">);
            };
        readonly duration:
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
            );
        readonly components: {
          readonly verbal: boolean;
          readonly somatic: boolean;
          readonly hasMaterial: boolean;
          readonly hasPricedOrConsumedMaterial: boolean;
        };
        readonly twinnedTargetCount: {
          readonly base: number;
          readonly baseLevel: number;
        } | null;
        readonly castingSource:
          | {
              readonly tag: "statBlock";
              readonly invocationRef: {
                readonly procedureRef: string &
                  import("effect/Brand").Brand<"BattleProcedureExecutionRef"> &
                  import("effect/Brand").Brand<"BattleStatBlockProcedureExecutionRef">;
                readonly groupOrdinal: number &
                  import("effect/Brand").Brand<"StatBlockSpellcastingGroupOrdinal">;
                readonly invocationOrdinal: number &
                  import("effect/Brand").Brand<"StatBlockSpellcastingInvocationOrdinal">;
              };
              readonly abilityModifier: number &
                import("effect/Brand").Brand<"AbilityModifier">;
              readonly spellSaveDc: import("effect/Option").Option<
                number & import("effect/Brand").Brand<"DifficultyClass">
              >;
              readonly spellAttackBonus: import("effect/Option").Option<
                number & import("effect/Brand").Brand<"AttackBonus">
              >;
              readonly castingTime:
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
                  }
                | {
                    readonly kind: "minutes";
                    readonly amount: number;
                    readonly ritual: boolean;
                  }
                | {
                    readonly kind: "hours";
                    readonly amount: number;
                    readonly ritual: boolean;
                  };
              readonly actionCost: "magicAction";
            }
          | {
              readonly tag: "statBlock";
              readonly invocationRef: {
                readonly procedureRef: string &
                  import("effect/Brand").Brand<"BattleProcedureExecutionRef"> &
                  import("effect/Brand").Brand<"BattleStatBlockProcedureExecutionRef">;
                readonly groupOrdinal: number &
                  import("effect/Brand").Brand<"StatBlockSpellcastingGroupOrdinal">;
                readonly invocationOrdinal: number &
                  import("effect/Brand").Brand<"StatBlockSpellcastingInvocationOrdinal">;
              };
              readonly abilityModifier: number &
                import("effect/Brand").Brand<"AbilityModifier">;
              readonly spellSaveDc: import("effect/Option").Option<
                number & import("effect/Brand").Brand<"DifficultyClass">
              >;
              readonly spellAttackBonus: import("effect/Option").Option<
                number & import("effect/Brand").Brand<"AttackBonus">
              >;
              readonly castingTime:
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
                  };
              readonly actionCost: "bonusAction";
            };
        readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
      };
      readonly access: {
        readonly tag: "statBlockLeveled";
        readonly invocationRef: {
          readonly procedureRef: string &
            import("effect/Brand").Brand<"BattleProcedureExecutionRef"> &
            import("effect/Brand").Brand<"BattleStatBlockProcedureExecutionRef">;
          readonly groupOrdinal: number &
            import("effect/Brand").Brand<"StatBlockSpellcastingGroupOrdinal">;
          readonly invocationOrdinal: number &
            import("effect/Brand").Brand<"StatBlockSpellcastingInvocationOrdinal">;
        };
      };
      readonly resource:
        | {
            readonly tag: "statBlockAtWill";
            readonly castLevel: number &
              import("effect/Brand").Brand<"SpellSlotLevel">;
          }
        | {
            readonly tag: "statBlockLimited";
            readonly castLevel: number &
              import("effect/Brand").Brand<"SpellSlotLevel">;
            readonly resourcePoolRef: string &
              import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
          };
    } & {
      readonly actionCost: "magicAction" | "bonusAction";
    } & {
      readonly procedure: "spellAttackDamage";
      readonly attackKind: "melee_spell_attack";
      readonly repeatSiphonDurationTicks: ElapsedTimeTicks;
    })
  | undefined;
export declare function spellAttackHasSiphoningRepeat<
  Invocation extends object,
>(
  invocation: Invocation,
): invocation is Invocation & {
  readonly procedure: "spellAttackDamage";
  readonly attackKind: "melee_spell_attack";
  readonly repeatSiphonDurationTicks: ElapsedTimeTicks;
};
