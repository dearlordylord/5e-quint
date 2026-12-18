import type { CorrelatedSpellExecution } from "./spell-procedure-execution.ts";
import { Schema } from "effect";
import { type HeldWeaponLoadoutSlot } from "../character-creature-execution-facts.ts";
import {
  BattleObjectId,
  BattleProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import type {
  SpellWeaponAttackOverrideTemplate,
  WeaponAttackOverrideProcedureFacts,
} from "../procedure-facts/weapon-attack-override.ts";
import { type SpellRuleExecutionFacts } from "./spell-rule-facts.ts";
/** Authored-identity-free facts consumed by weapon-attack-override execution. */
type WeaponAttackOverrideSpellProcedureExecutionShape =
  WeaponAttackOverrideProcedureFacts & {
    readonly spellRuleFacts: SpellRuleExecutionFacts;
  };
export type WeaponAttackOverrideSpellProcedureExecution =
  CorrelatedSpellExecution<WeaponAttackOverrideSpellProcedureExecutionShape>;
export type SourcedSpellWeaponAttackOverrideTemplate =
  SpellWeaponAttackOverrideTemplate & {
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly effectRef?: never;
  };
type WeaponAttackOverrideActor<SelectedLoadout> = {
  readonly combatantId: CombatantId;
  readonly origin:
    | {
        readonly kind: "character";
        readonly selectedLoadout: SelectedLoadout;
      }
    | {
        readonly kind: "statBlock";
      };
};
type WeaponAttackOverrideBattleState<Actor> = {
  readonly combatants: ReadonlyMap<CombatantId, Actor>;
};
type WeaponAttackOverrideExecutableInvocation =
  WeaponAttackOverrideSpellProcedureExecution & {
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
  };
type WeaponAttackOverrideFillInput<ReactionFact> = {
  readonly reactionSpellTargetFacts: readonly ReactionFact[];
};
type WeaponAttackOverrideSubject = {
  readonly tag: "bonusActionSpell";
  readonly actorId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly mode: {
    readonly tag: "cast";
  };
};
type WeaponAttackOverrideDiscoveryCandidate = {
  readonly subject: WeaponAttackOverrideSubject;
  readonly initialHoles: readonly [];
};
type WeaponAttackOverrideInvalidResult<Snapshot> = {
  readonly tag: "invalid";
  readonly reason: "unsupportedSubject" | "missingCombatant";
  readonly message: string;
  readonly snapshot: Snapshot;
};
type WeaponAttackOverrideResourceSpendResult<State, InvalidResult> =
  | {
      readonly tag: "resolved";
      readonly state: State;
    }
  | InvalidResult;
type WeaponAttackOverrideSharedInvalidResult<Snapshot> = {
  readonly tag: "invalid";
  readonly reason: string;
  readonly message: string;
  readonly snapshot: Snapshot;
};
type WeaponAttackOverrideOpenedInterruptResult<State, Snapshot> = {
  readonly tag: "needsHoles";
  readonly state: State;
  readonly snapshot: Snapshot;
};
type WeaponAttackOverrideInterruptProgress<InvalidResult, OpenedResult> =
  | {
      readonly tag: "checkpointPreparationFailed";
      readonly result: InvalidResult;
    }
  | {
      readonly tag: "interruptionsCleared";
    }
  | {
      readonly tag: "windowOpened";
      readonly result: OpenedResult;
    };
type WeaponAttackOverrideUsabilityRuntime<
  Actor,
  SelectedLoadout,
  ActiveDruidWildShape,
  State,
> = {
  readonly activeDruidWildShapeEffect: (
    state: State,
    actor: Actor,
  ) => ActiveDruidWildShape;
  readonly loadoutWeaponIsHeld: (
    state: State,
    actorId: CombatantId,
    objectId: BattleObjectId,
  ) => boolean;
  readonly loadoutHeldWeaponSlotIsUsable: (input: {
    readonly loadout: SelectedLoadout;
    readonly activeWildShape: ActiveDruidWildShape;
    readonly objectKind: HeldWeaponLoadoutSlot;
    readonly itemId: BattleObjectId;
  }) => boolean;
};
export declare function discoverWeaponAttackOverrideCastAct<
  SelectedLoadout,
  Actor extends WeaponAttackOverrideActor<SelectedLoadout>,
  State extends WeaponAttackOverrideBattleState<Actor>,
  Invocation extends WeaponAttackOverrideExecutableInvocation,
  ActiveDruidWildShape,
>(
  state: State & WeaponAttackOverrideBattleState<Actor>,
  actorId: CombatantId,
  invocation: Invocation,
  runtime: WeaponAttackOverrideUsabilityRuntime<
    Actor,
    SelectedLoadout,
    ActiveDruidWildShape,
    State
  >,
): readonly WeaponAttackOverrideDiscoveryCandidate[];
export declare function weaponAttackOverrideExecutor<
  InterruptResult,
  ResourceInvalidResult,
>(): <
  SelectedLoadout,
  Actor extends WeaponAttackOverrideActor<SelectedLoadout>,
  State extends WeaponAttackOverrideBattleState<Actor>,
  Invocation extends WeaponAttackOverrideExecutableInvocation,
  ReactionFact,
  FillInput extends WeaponAttackOverrideFillInput<ReactionFact>,
  Continuation,
  HandledInterruptTrigger,
  InterruptFrame,
  Snapshot,
  ActiveDruidWildShape,
>(
  input: {
    readonly input: {
      readonly state: State & WeaponAttackOverrideBattleState<Actor>;
      readonly subject: WeaponAttackOverrideSubject;
      readonly handledInterruptTrigger?: HandledInterruptTrigger | undefined;
    };
    readonly invocation: Invocation;
    readonly fillInput: FillInput;
    readonly continuation: Continuation;
  },
  runtime: {
    readonly snapshot: (state: State) => Snapshot;
    readonly activeDruidWildShapeEffect: (
      state: State,
      actor: Actor,
    ) => ActiveDruidWildShape;
    readonly loadoutWeaponIsHeld: (
      state: State,
      actorId: CombatantId,
      objectId: BattleObjectId,
    ) => boolean;
    readonly loadoutHeldWeaponSlotIsUsable: (input: {
      readonly loadout: SelectedLoadout;
      readonly activeWildShape: ActiveDruidWildShape;
      readonly objectKind: HeldWeaponLoadoutSlot;
      readonly itemId: BattleObjectId;
    }) => boolean;
    readonly spellCastInterruptFrame: (input: {
      readonly casterId: CombatantId;
      readonly invocation: Invocation;
      readonly targetIds: readonly CombatantId[];
      readonly reactionSpellTargetFacts: readonly ReactionFact[];
      readonly castingResource: {
        readonly kind: "bonusAction";
      };
      readonly continuation: Continuation;
    }) => InterruptFrame;
    readonly interruptWindowProgress: (
      state: State,
      frame: InterruptFrame,
      handledInterruptTrigger: HandledInterruptTrigger | undefined,
    ) => WeaponAttackOverrideInterruptProgress<
      ResourceInvalidResult & WeaponAttackOverrideSharedInvalidResult<Snapshot>,
      InterruptResult &
        WeaponAttackOverrideOpenedInterruptResult<State, Snapshot>
    >;
    readonly commitWeaponAttackOverrideEffect: (plan: {
      readonly authorization: {
        readonly tag: "interruptionsCleared";
        readonly execution: {
          readonly state: State;
          readonly subject: WeaponAttackOverrideSubject;
          readonly caster: Actor;
          readonly invocation: Invocation;
          readonly continuation: Continuation;
        };
      };
      readonly effect: SourcedSpellWeaponAttackOverrideTemplate;
    }) => State;
    readonly spendSpellCastResources: (input: {
      readonly state: State;
      readonly execution: {
        readonly subject: WeaponAttackOverrideSubject;
        readonly caster: Actor;
        readonly invocation: Invocation;
      };
      readonly errorState: State;
    }) => WeaponAttackOverrideResourceSpendResult<
      State,
      ResourceInvalidResult & WeaponAttackOverrideSharedInvalidResult<Snapshot>
    >;
  },
) =>
  | WeaponAttackOverrideInvalidResult<Snapshot>
  | ResourceInvalidResult
  | InterruptResult
  | {
      readonly tag: "resolved";
      readonly state: State;
      readonly snapshot: Snapshot;
    };
export declare const SpellWeaponAttackOverrideTemplateSchema: Schema.Codec<
  {
    readonly effectRef?: never;
    readonly sourceCombatantId: string &
      import("effect/Brand").Brand<"CreatureId"> &
      import("effect/Brand").Brand<"CombatantId">;
    readonly kind: "spellWeaponAttackOverride";
    readonly weaponItemId: string &
      import("effect/Brand").Brand<"BattleObjectId">;
    readonly spellcastingAbilityModifier: number &
      import("effect/Brand").Brand<"AbilityModifier">;
    readonly attackBonus: number & import("effect/Brand").Brand<"AttackBonus">;
    readonly damage: {
      readonly expr: {
        readonly dice: number;
        readonly dieSize: number;
        readonly flat?: number;
        readonly spellcastingMod?: true;
        readonly abilityModifier?:
          | "cha"
          | "con"
          | "dex"
          | "int"
          | "str"
          | "wis";
      };
    };
    readonly damageTypeChoices: readonly [
      (
        | "acid"
        | "bludgeoning"
        | "cold"
        | "fire"
        | "force"
        | "lightning"
        | "necrotic"
        | "piercing"
        | "poison"
        | "psychic"
        | "radiant"
        | "slashing"
        | "thunder"
      ),
      (
        | "acid"
        | "bludgeoning"
        | "cold"
        | "fire"
        | "force"
        | "lightning"
        | "necrotic"
        | "piercing"
        | "poison"
        | "psychic"
        | "radiant"
        | "slashing"
        | "thunder"
      ),
    ];
    readonly expiresAt: {
      readonly kind: "duration";
      readonly durationTicks: number &
        import("effect/Brand").Brand<"ElapsedTimeTicks">;
    };
  },
  {
    readonly effectRef?: never;
    readonly sourceCombatantId: string;
    readonly kind: "spellWeaponAttackOverride";
    readonly weaponItemId: string;
    readonly spellcastingAbilityModifier: number;
    readonly attackBonus: number;
    readonly damage: {
      readonly expr: {
        readonly dice: number;
        readonly dieSize: number;
        readonly flat?: number;
        readonly spellcastingMod?: true;
        readonly abilityModifier?:
          | "cha"
          | "con"
          | "dex"
          | "int"
          | "str"
          | "wis";
      };
    };
    readonly damageTypeChoices: readonly [
      (
        | "acid"
        | "bludgeoning"
        | "cold"
        | "fire"
        | "force"
        | "lightning"
        | "necrotic"
        | "piercing"
        | "poison"
        | "psychic"
        | "radiant"
        | "slashing"
        | "thunder"
      ),
      (
        | "acid"
        | "bludgeoning"
        | "cold"
        | "fire"
        | "force"
        | "lightning"
        | "necrotic"
        | "piercing"
        | "poison"
        | "psychic"
        | "radiant"
        | "slashing"
        | "thunder"
      ),
    ];
    readonly expiresAt: {
      readonly kind: "duration";
      readonly durationTicks: number;
    };
  },
  never,
  never
>;
export declare const WeaponAttackOverrideExecutionSchema: import("../battle-reducer/spell-procedure-profiles/execution-profile.ts").SpellProcedureExecutionSchema<{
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
  readonly procedure: Schema.Literal<"weaponAttackOverride">;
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
  readonly activeEffect: Schema.Codec<
    {
      readonly effectRef?: never;
      readonly sourceCombatantId: string &
        import("effect/Brand").Brand<"CreatureId"> &
        import("effect/Brand").Brand<"CombatantId">;
      readonly kind: "spellWeaponAttackOverride";
      readonly weaponItemId: string &
        import("effect/Brand").Brand<"BattleObjectId">;
      readonly spellcastingAbilityModifier: number &
        import("effect/Brand").Brand<"AbilityModifier">;
      readonly attackBonus: number &
        import("effect/Brand").Brand<"AttackBonus">;
      readonly damage: {
        readonly expr: {
          readonly dice: number;
          readonly dieSize: number;
          readonly flat?: number;
          readonly spellcastingMod?: true;
          readonly abilityModifier?:
            | "cha"
            | "con"
            | "dex"
            | "int"
            | "str"
            | "wis";
        };
      };
      readonly damageTypeChoices: readonly [
        (
          | "acid"
          | "bludgeoning"
          | "cold"
          | "fire"
          | "force"
          | "lightning"
          | "necrotic"
          | "piercing"
          | "poison"
          | "psychic"
          | "radiant"
          | "slashing"
          | "thunder"
        ),
        (
          | "acid"
          | "bludgeoning"
          | "cold"
          | "fire"
          | "force"
          | "lightning"
          | "necrotic"
          | "piercing"
          | "poison"
          | "psychic"
          | "radiant"
          | "slashing"
          | "thunder"
        ),
      ];
      readonly expiresAt: {
        readonly kind: "duration";
        readonly durationTicks: number &
          import("effect/Brand").Brand<"ElapsedTimeTicks">;
      };
    },
    {
      readonly effectRef?: never;
      readonly sourceCombatantId: string;
      readonly kind: "spellWeaponAttackOverride";
      readonly weaponItemId: string;
      readonly spellcastingAbilityModifier: number;
      readonly attackBonus: number;
      readonly damage: {
        readonly expr: {
          readonly dice: number;
          readonly dieSize: number;
          readonly flat?: number;
          readonly spellcastingMod?: true;
          readonly abilityModifier?:
            | "cha"
            | "con"
            | "dex"
            | "int"
            | "str"
            | "wis";
        };
      };
      readonly damageTypeChoices: readonly [
        (
          | "acid"
          | "bludgeoning"
          | "cold"
          | "fire"
          | "force"
          | "lightning"
          | "necrotic"
          | "piercing"
          | "poison"
          | "psychic"
          | "radiant"
          | "slashing"
          | "thunder"
        ),
        (
          | "acid"
          | "bludgeoning"
          | "cold"
          | "fire"
          | "force"
          | "lightning"
          | "necrotic"
          | "piercing"
          | "poison"
          | "psychic"
          | "radiant"
          | "slashing"
          | "thunder"
        ),
      ];
      readonly expiresAt: {
        readonly kind: "duration";
        readonly durationTicks: number;
      };
    },
    never,
    never
  >;
  readonly attachedWeaponSlot: Schema.Literals<
    readonly ["mainWeapon", "offHandWeapon"]
  >;
}>;
export {};
