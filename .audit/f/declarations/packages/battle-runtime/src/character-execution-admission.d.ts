export { spellProcedureExecution } from "./spell-procedure-execution-admission.ts";
export {
  BONUS_ACTION_STANDARD_ACTION_PROCEDURE_QUERY,
  CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY,
  DRUID_WILD_SHAPE_PROCEDURE_QUERY,
  MONK_FOCUS_PROCEDURE_QUERY,
  bindStoredSpellProcedureExecutionFacts,
  characterExecutionWithMovableLightReposition,
  characterExecutionWithSpatialMeleeSpellAttackProxyRepeatAttack,
  characterExecutionWithHeldLightHurl,
  characterExecutionWithMarkedDamageRiderTransfer,
  characterExecutionWithObjectContactDamageRepeat,
  characterExecutionWithSpellCreatedHeldObjectProcedures,
  characterProcedureBinding,
  characterProcedureBindingSnapshots,
  characterSpellProcedure,
  characterSpellProcedureExecution,
  characterRetainedSpellProcedureExecution,
  characterUnitProcedure,
  characterUnitProcedureBindings,
  unitSupportProfileKind,
  type CharacterUnitProcedureQuery,
} from "./character-execution-queries.ts";
import { Result } from "effect";
import type { CharacterBattleClassLevels } from "./character-class-level.ts";
import { type ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { AuthoredUnitSource } from "@dnd/surface/surface/types";
import type {
  BattleProcedureExecutionRef,
  BattleResourcePoolExecutionRef,
  BattleId,
  CombatantId,
  BattleExecutionScopeOrdinal,
} from "./identity.ts";
import {
  type BattleUnitSupportProfile,
  type BattleUnitSupportProfileIssue,
  type BattleUnitSupportSource,
  type SupportedUnitFeatureFacts,
  type SupportedUnitFeatureProfile,
} from "./unit-feature-support.ts";
import type {
  BattleSelectedSpellInvocation,
  SelectableSpellProcedureExecution,
  SupportedSpellInvocation,
} from "./battle-state-execution.ts";
import type {
  CharacterExecutionState,
  CharacterUnitProcedureExecution,
} from "./character-execution-vocabulary.ts";
import { type CharacterBattleResourceProcedureAdmission } from "./character-battle-resources.ts";
export type {
  CharacterExecutionState,
  CharacterProcedureBinding,
  CharacterProcedureBindingSnapshot,
  CharacterUnitProcedureExecution,
  CharacterUnitProcedureSource,
  UnitFeatureProcedureExecution,
  UnitSupportProcedureExecution,
} from "./character-execution-vocabulary.ts";
/** Authored spell admission retained only until execution projection. */
export type AuthoredSupportedSpellInvocation = SupportedSpellInvocation;
export type AuthoredSelectedSpellInvocation<
  I extends AuthoredSupportedSpellInvocation = AuthoredSupportedSpellInvocation,
> = I & {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
};
import { Brand } from "effect";
import type { SpellProcedureExecution } from "./procedure-execution/spell-procedure-execution.ts";
export type { SpellRuleExecutionFacts } from "./procedure-execution/spell-rule-facts.ts";
export type { WeaponAttackOverrideSpellProcedureExecution } from "./procedure-execution/weapon-attack-override.ts";
export type * from "./procedure-execution/spell-procedure-execution.ts";
type RefreshableSpellInvocation =
  AuthoredSupportedSpellInvocation extends infer Invocation
    ? Invocation extends AuthoredSupportedSpellInvocation
      ?
          | (Invocation & {
              readonly sourceProcedureRef?: never;
            })
          | AuthoredSelectedSpellInvocation<Invocation>
      : never
    : never;
export type CharacterUnitProcedureBinding = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly procedure: CharacterUnitProcedureExecution;
};
export type CharacterUnitProcedureOwnership = {
  readonly unitId: AuthoredUnitSource["id"];
  readonly procedureRef: BattleProcedureExecutionRef;
};
export type BoundUnitFeatureProcedureFacts<
  Facts extends SupportedUnitFeatureFacts = SupportedUnitFeatureFacts,
> = {
  readonly sourceUnitId: AuthoredUnitSource["id"];
  readonly facts: Facts;
};
export declare function boundUnitFeatureProcedureFactsFromProfile(
  profile: SupportedUnitFeatureProfile,
): BoundUnitFeatureProcedureFacts;
export type UnitSupportProcedureExecutionContext = {
  readonly resourcePoolRefsByUnitId: ReadonlyMap<
    AuthoredUnitSource["id"],
    BattleResourcePoolExecutionRef
  >;
  readonly unitFeatureProcedureRefsByUnitId: ReadonlyMap<
    AuthoredUnitSource["id"],
    BattleProcedureExecutionRef
  >;
  readonly supportProcedureRefsByUnitId: ReadonlyMap<
    AuthoredUnitSource["id"],
    BattleProcedureExecutionRef
  >;
};
export type UnitFeatureProcedureExecutionContext = Pick<
  UnitSupportProcedureExecutionContext,
  "resourcePoolRefsByUnitId"
>;
declare const CharacterExecutionState: Brand.Constructor<CharacterExecutionState>;
export type CharacterExecutionAdmission = {
  readonly execution: CharacterExecutionState;
  readonly unitProcedureOwnership: readonly CharacterUnitProcedureOwnership[];
};
export declare function characterExecutionFromUnits(input: {
  readonly battleId: BattleId;
  readonly combatantId: CombatantId;
  readonly scopeOrdinal: BattleExecutionScopeOrdinal;
  readonly unitFeatureProcedures: readonly BoundUnitFeatureProcedureFacts[];
  readonly resourceAdmissions: readonly CharacterBattleResourceProcedureAdmission[];
  readonly unitRefs: readonly {
    readonly unit: BattleUnitSupportSource;
    readonly supportProfiles: readonly BattleUnitSupportProfile[];
  }[];
  readonly classLevels: CharacterBattleClassLevels;
}): Result.Result<
  CharacterExecutionAdmission,
  ReadonlyNonEmptyArray<BattleUnitSupportProfileIssue>
>;
export declare function characterExecutionWithSpellInvocations(
  execution: CharacterExecutionState,
  invocations: readonly RefreshableSpellInvocation[],
): CharacterExecutionState;
export declare function admitCharacterSpellInvocationBindings(
  execution: CharacterExecutionState,
  invocations: readonly RefreshableSpellInvocation[],
): {
  execution: CharacterExecutionState;
  spellPresentationSources: {
    procedureRef: string & Brand.Brand<"BattleProcedureExecutionRef">;
    invocation: AuthoredSelectedSpellInvocation<SupportedSpellInvocation>;
  }[];
};
type SpellScopedClassFeatureSources = {
  readonly unitRefs: import("./battle-runtime-context.ts").CharacterBattleRuntimeContext["unitPresentationSources"];
  readonly classLevels: CharacterBattleClassLevels;
  readonly spells: readonly import("./battle-runtime-context.ts").SpellPresentationSource[];
};
export declare function bindSpellScopedClassFeatures(
  input: SpellScopedClassFeatureSources & {
    readonly execution: CharacterExecutionState;
  },
): Result.Result<CharacterExecutionAdmission, BattleUnitSupportProfileIssue>;
export declare function validateRetainedSpellScopedClassFeatures(
  execution: CharacterExecutionState,
  classLevels: CharacterBattleClassLevels,
  context:
    | import("./battle-runtime-context.ts").CharacterBattleRuntimeContext
    | undefined,
): Result.Result<void, string>;
export declare function unitFeatureProcedureExecution(
  profile: SupportedUnitFeatureFacts,
  context: UnitFeatureProcedureExecutionContext,
):
  | {
      kind: "extraActionGrant";
      restriction:
        | {
            readonly kind: "none";
          }
        | {
            readonly kind: "exclude";
            readonly actions: readonly [
              (
                | "attack"
                | "dash"
                | "disengage"
                | "dodge"
                | "help"
                | "hide"
                | "influence"
                | "magic"
                | "ready"
                | "search"
                | "study"
                | "utilize"
              ),
              ...(
                | "attack"
                | "dash"
                | "disengage"
                | "dodge"
                | "help"
                | "hide"
                | "influence"
                | "magic"
                | "ready"
                | "search"
                | "study"
                | "utilize"
              )[],
            ];
          }
        | {
            readonly kind: "allow_only";
            readonly actions: readonly [
              (
                | {
                    readonly action: "attack";
                    readonly attackLimit: {
                      readonly kind: "attack_count";
                      readonly count: 1;
                    };
                  }
                | {
                    readonly action: "dash" | "disengage" | "hide" | "utilize";
                  }
              ),
              ...(
                | {
                    readonly action: "attack";
                    readonly attackLimit: {
                      readonly kind: "attack_count";
                      readonly count: 1;
                    };
                  }
                | {
                    readonly action: "dash" | "disengage" | "hide" | "utilize";
                  }
              )[],
            ];
          };
    }
  | {
      kind: "selfBonusActionHealing";
      dice: number;
      dieSize: number;
      flatBase: number;
      flatPerLevel: number;
      startingAtLevel: number;
      className:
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
      classLevel: number & Brand.Brand<"ClassLevel">;
      abilityHealing?: never;
    }
  | {
      startingAtLevel?: never;
      className?: never;
      flatBase?: never;
      flatPerLevel?: never;
      classLevel?: never;
      kind: "selfBonusActionHealing";
      dice: 1;
      dieSize: import("./unit-feature-execution-constants.ts").MartialArtsDieSize;
      abilityHealing: {
        readonly ability: "wis";
        readonly minimum: 1;
      };
    }
  | {
      kind: "ongoingFeature";
      activationTrigger: "bonusAction" | "firstAttackRoll";
      spendsUse: boolean;
      lifecycle: import("./unit-feature-execution-constants.ts").OngoingFeatureLifecycleProfile;
      actionRestrictions: readonly "spellcasting"[];
      rollModifiers: readonly import("./unit-feature-execution-constants.ts").OngoingFeatureRollModifier[];
      spellModifiers: readonly import("./unit-feature-support.ts").OngoingFeatureSpellModifier[];
      damageModifiers: readonly import("./unit-feature-execution-constants.ts").OngoingFeatureDamageModifier[];
      resistances: readonly (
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
      )[];
      speedGrants: readonly import("./unit-feature-execution-constants.ts").OngoingFeatureSpeedGrant[];
      abilityCheckRollModes: readonly import("./unit-feature-execution-constants.ts").OngoingFeatureAbilityCheckRollMode[];
      speedBonuses: readonly import("./unit-feature-execution-constants.ts").OngoingFeatureSpeedBonus[];
      wildShapeRetention: "retained" | "setAside";
      concentrationEffect?: "breakAndPrevent";
      sizeSetting?: import("./unit-feature-execution-constants.ts").OngoingFeatureSizeSetting;
    }
  | {
      kind: "attackDamageRider";
      optional: true;
      usageLimit: "oncePerTurn";
      trigger: import("@dnd/shared-algebras/attack-outcome-trigger-algebra.ts").AttackOutcomeTrigger;
      eligibility:
        | "advantageOrNonIncapacitatedAllyWithin5ftOfTargetWithoutDisadvantage"
        | "anyMatchingHit";
      classLevel: number & Brand.Brand<"ClassLevel">;
      dice: {
        readonly kind: "classLevelTable";
        readonly dieSize: number;
        readonly diceByLevel: readonly {
          readonly atLevel: number;
          readonly count: number;
        }[];
      };
      damageType: import("./unit-feature-execution-constants.ts").AttackDamageRiderDamageType;
    }
  | {
      kind: "attackDamageRider";
      optional: false;
      usageLimit: "oncePerTurn";
      trigger: import("@dnd/shared-algebras/attack-outcome-trigger-algebra.ts").AttackOutcomeTrigger;
      prerequisite: "rageActiveAndRecklessAttackUsedThisTurn";
      hitLimit: "firstTargetHitThisTurn";
      classLevel: number & Brand.Brand<"ClassLevel">;
      dice: {
        readonly kind: "rageDamageBonus";
        readonly dieSize: 6;
      };
    }
  | {
      kind: "saveDamageReplacement";
      ability: "dex";
      requiredSuccessDamage: "half";
      onSuccess: "none";
      onFail: "half";
      suppressedByCondition: "incapacitated";
    }
  | {
      kind: "reactionRollOrDamageReduction";
      classLevel: number & Brand.Brand<"ClassLevel">;
      modifiers: (
        | {
            kind: "attackRollReduction";
            rangeFeet: number & Brand.Brand<"MovementFeet">;
            requiresVisibleCreature: true;
            reduction: {
              kind: "resourceDie";
              dice: 1;
              dieSize: 6 | 8 | 10 | 12;
              flatModifier: 0;
              spends: {
                resourcePoolRef: string &
                  Brand.Brand<"BattleResourcePoolExecutionRef">;
                amount: 1;
              };
            };
          }
        | {
            kind: "abilityCheckReduction";
            rangeFeet: number & Brand.Brand<"MovementFeet">;
            requiresVisibleCreature: true;
            reduction: {
              kind: "resourceDie";
              dice: 1;
              dieSize: 6 | 8 | 10 | 12;
              flatModifier: 0;
              spends: {
                resourcePoolRef: string &
                  Brand.Brand<"BattleResourcePoolExecutionRef">;
                amount: 1;
              };
            };
          }
        | {
            kind: "attackDamageRollReduction";
            rangeFeet: number & Brand.Brand<"MovementFeet">;
            requiresVisibleCreature: true;
            reduction: {
              kind: "resourceDie";
              dice: 1;
              dieSize: 6 | 8 | 10 | 12;
              flatModifier: 0;
              spends: {
                resourcePoolRef: string &
                  Brand.Brand<"BattleResourcePoolExecutionRef">;
                amount: 1;
              };
            };
          }
        | {
            kind: "attackDamageReduction";
            requiresVisibleAttacker?: true;
            damageIncludes?: readonly import("@dnd/shared/types").DamageType[];
            reduction:
              | {
                  readonly kind: "halfDamage";
                }
              | {
                  readonly kind: "dicePlusAbilityModifierPlusClassLevel";
                  readonly dieSize: 10;
                  readonly ability: "dex";
                };
          }
        | {
            kind: "attackDamageReduction";
            requiresVisibleAttacker?: true;
            damageIncludes?: readonly import("@dnd/shared/types").DamageType[];
            acceptsAnyDamageType?: never;
            reduction:
              | {
                  readonly kind: "halfDamage";
                }
              | {
                  readonly kind: "dicePlusAbilityModifierPlusClassLevel";
                  readonly dieSize: 10;
                  readonly ability: "dex";
                };
            zeroDamageRedirect: {
              spends: {
                resourcePoolRef: string &
                  Brand.Brand<"BattleResourcePoolExecutionRef">;
                amount: 1;
              };
              save: {
                readonly ability: "dex";
                readonly dc: {
                  readonly kind: "abilityPlusProficiency";
                  readonly base: 8;
                  readonly ability: "wis";
                };
              };
              damage: {
                readonly dice: {
                  readonly dice: 2;
                  readonly dieSize: import("@dnd/shared/types").DamageDieSize;
                };
                readonly ability: "dex";
                readonly damageType: "sameTypeDealtByAttack";
              };
              targetGate: {
                readonly melee: "visibleWithin5Feet";
                readonly ranged: "visibleWithin60FeetWithoutTotalCover";
              };
            };
          }
        | {
            kind: "attackDamageReduction";
            requiresVisibleAttacker?: true;
            damageIncludes: ReadonlyNonEmptyArray<
              import("@dnd/shared/types").DamageType
            >;
            acceptsAnyDamageType: true;
            reduction: {
              readonly kind: "dicePlusAbilityModifierPlusClassLevel";
              readonly dieSize: 10;
              readonly ability: "dex";
            };
            zeroDamageRedirect: {
              spends: {
                resourcePoolRef: string &
                  Brand.Brand<"BattleResourcePoolExecutionRef">;
                amount: 1;
              };
              save: {
                readonly ability: "dex";
                readonly dc: {
                  readonly kind: "abilityPlusProficiency";
                  readonly base: 8;
                  readonly ability: "wis";
                };
              };
              damage: {
                readonly dice: {
                  readonly dice: 2;
                  readonly dieSize: import("@dnd/shared/types").DamageDieSize;
                };
                readonly ability: "dex";
                readonly damageType: "sameTypeDealtByAttack";
              };
              targetGate: {
                readonly melee: "visibleWithin5Feet";
                readonly ranged: "visibleWithin60FeetWithoutTotalCover";
              };
            };
          }
        | {
            kind: "fallDamageReduction";
            reduction: {
              readonly kind: "classLevelMultiplier";
              readonly multiplier: 5;
            };
          }
      )[];
    }
  | {
      kind: "passiveArmorClassBonus";
      armorClass: import("./unit-feature-support.ts").PassiveArmorClassBonusProfile;
    }
  | {
      kind: "passiveRangedAttackRollBonus";
      attackRoll: import("./unit-feature-support.ts").PassiveRangedAttackRollBonusProfile;
    }
  | {
      kind: "initiativeProficiencyAndSwap";
      initiative: import("./unit-feature-support.ts").InitiativeProficiencyAndSwapProfile;
    }
  | {
      kind: "attackRollMissToHitReplacement";
      replacement: import("./unit-feature-support.ts").AttackRollMissToHitReplacementProfile;
    }
  | {
      kind: "attackActionAreaSaveDamageReplacement";
      breath: import("./unit-feature-support.ts").AttackActionAreaSaveDamageReplacementProfile;
    }
  | {
      kind: "d20TestNaturalOneReroll";
      reroll: import("./unit-feature-support.ts").D20TestNaturalOneRerollProfile;
    }
  | {
      kind: "passiveSavingThrowRollMode";
      savingThrow: import("./unit-feature-execution-constants.ts").PassiveSavingThrowRollModeProfile;
    }
  | {
      kind: "passiveAbilityCheckRollMode";
      abilityCheck: import("./unit-feature-support.ts").PassiveAbilityCheckRollModeProfile;
    }
  | {
      kind: "passiveSpeedBonus";
      speed: import("./unit-feature-execution-constants.ts").PassiveSpeedBonusProfile;
    }
  | {
      kind: "passiveSpeedKindGrants";
      speedKindGrants: import("./unit-feature-support.ts").PassiveSpeedKindGrantsProfile;
    }
  | {
      kind: "acrobaticMovement";
      acrobaticMovement: import("./unit-feature-support.ts").AcrobaticMovementProfile;
    }
  | {
      kind: "d20TestDieMinimum";
      dieMinimum: {
        readonly appliesTo: "abilityCheckUsingOwnProficiency";
        readonly minimumDieFace: 10;
      };
    }
  | {
      kind: "creatureSpaceMovementPermission";
      permission: import("./unit-feature-support.ts").CreatureSpaceMovementPermissionProfile;
    }
  | {
      kind: "hideActionObscurementPermission";
      permission: import("./unit-feature-execution-constants.ts").HideActionObscurementPermissionProfile;
    }
  | {
      kind: "weaponDamageDiceRollChoice";
      damageDiceChoice: import("./unit-feature-support.ts").WeaponDamageDiceRollChoiceProfile;
    }
  | {
      kind: "attackDamageDieFloor";
      damageDieFloor: import("./unit-feature-support.ts").AttackDamageDieFloorProfile;
    }
  | {
      kind: "lightExtraAttackDamageAbilityModifier";
      damageAbilityModifier: import("./unit-feature-support.ts").LightExtraAttackDamageAbilityModifierProfile;
    }
  | {
      kind: "martialArtsAttackProjection";
      classLevel: number & Brand.Brand<"ClassLevel">;
      martialArts: import("./unit-feature-support.ts").MartialArtsAttackProjectionProfile;
    }
  | {
      kind: "bardicInspirationGrant";
      rangeFeet: number & Brand.Brand<"MovementFeet">;
      dieSize: 4 | 6 | 8 | 10 | 12;
      durationTicks: import("@dnd/shared/elapsed-time.ts").ElapsedTimeTicks;
      spends: {
        resourcePoolRef: string & Brand.Brand<"BattleResourcePoolExecutionRef">;
        amount: 1;
      };
    }
  | {
      kind: "druidWildShapeKnownForm";
      classLevel: number & Brand.Brand<"ClassLevel">;
      knownFormRoster: {
        readonly creatureType: import("@dnd/shared/game-facts.ts").CreatureType;
        readonly count: number;
        readonly maxChallengeRating: number;
        readonly flySpeed: "allowed" | "forbidden";
      };
    }
  | {
      kind: "attackActionAttackCountScaling";
      additionalAttacks: 1 | 2 | 3;
    }
  | {
      kind: "zeroHitPointReplacement";
      optional: true;
      trigger: "reducedToZeroHitPointsNotKilledOutright";
      replacementHp: 1;
      resetCadence: "longRest";
    }
  | {
      kind: "bonusActionDashTemporaryHitPoints";
      dashTemporaryHitPoints: import("./unit-feature-support.ts").BonusActionDashTemporaryHitPointsProfile;
    }
  | {
      kind: "d20TestFeatureDie";
      d20Test: {
        offeredOn: "anyD20Test" | "failedD20Test";
        tests: ReadonlyNonEmptyArray<"abilityCheck" | "savingThrow">;
        bonus: {
          readonly dice: 1;
          readonly dieSize: 10;
        };
        spends: {
          resourcePoolRef: string &
            Brand.Brand<"BattleResourcePoolExecutionRef">;
        };
        refundSpendOnStillFailed: boolean;
      };
    }
  | {
      kind: "spellSlotHealingModifier";
      healingModifier: import("./unit-feature-support.ts").SpellSlotHealingModifierProfile;
    }
  | {
      kind: "spellSlotHealingCasterRecovery";
      flatHealing: 2;
    }
  | {
      kind: "magicActionHealingPool";
      className:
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
      healingPool: {
        activationCost: {
          readonly kind: "standardAction";
          readonly action: "magic";
        };
        spends: {
          resourcePoolRef: string &
            Brand.Brand<"BattleResourcePoolExecutionRef">;
          amount: 1;
        };
        rangeFeet: number & Brand.Brand<"MovementFeet">;
        targetSelection: {
          readonly mode: "anyNumber";
          readonly targetKinds: readonly ["creature"];
          readonly stateFilter: readonly ["bloodied"];
          readonly includesSelf: true;
        };
        pool: {
          readonly kind: "classLevelMultiplier";
          readonly multiplier: 5;
        };
        perTargetCap: "halfHitPointMaximum";
      };
    }
  | {
      kind: "magicActionAreaSaveDamageHealing";
      damageHealing: {
        activationCost: {
          readonly kind: "standardAction";
          readonly action: "magic";
        };
        spends: {
          resourcePoolRef: string &
            Brand.Brand<"BattleResourcePoolExecutionRef">;
          amount: 1;
        };
        area: {
          readonly origin: {
            readonly kind: "pointWithinRange";
            readonly rangeFeet: import("@dnd/shared/types").MovementFeet;
          };
          readonly shape: {
            readonly kind: "sphere";
            readonly radiusFeet: import("@dnd/shared/types").MovementFeet;
          };
        };
        save: {
          readonly ability: "con";
          readonly dc: "classSpellcastingSpellSaveDc";
        };
        damage: {
          readonly targetSelection: "creaturesOfYourChoiceInArea";
          readonly amount: import("./unit-feature-support.ts").FixedD6AmountProfile;
          readonly damageType: "necrotic";
          readonly onSuccess: "halfDamage";
        };
        healing: {
          readonly targetSelection: "oneCreatureOfYourChoiceInArea";
          readonly amount: import("./unit-feature-support.ts").FixedD6AmountProfile;
        };
      };
    }
  | {
      kind: "magicActionSaveGatedCondition";
      condition: {
        activationCost: {
          readonly kind: "standardAction";
          readonly action: "magic";
        };
        spends: {
          resourcePoolRef: string &
            Brand.Brand<"BattleResourcePoolExecutionRef">;
          amount: 1;
        };
        targetSelection: import("./unit-feature-support.ts").MagicActionSaveGatedConditionTargetSelection;
        save: {
          readonly ability: "wis";
          readonly dc: "classSpellcastingSpellSaveDc";
        };
        onFail: import("./unit-feature-support.ts").MagicActionSaveGatedConditionFailure;
      };
    }
  | {
      kind: "enemyZeroHitPointTemporaryHitPoints";
      className:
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
      temporaryHitPoints: import("./unit-feature-support.ts").EnemyZeroHitPointTemporaryHitPointsProfile;
    }
  | {
      kind: "bonusActionDelegatedStandardActions";
      actionEconomy: import("./unit-feature-support.ts").BattleBonusActionDelegatedStandardActionsSupportProfile;
    }
  | {
      kind: "monkFocusBattleOptions";
      effectSaveDc: import("./procedure-admission/monk-focus.ts").MonkFocusSaveDcFacts;
      flurryOfBlows: {
        focusPointCost: 1;
        strikeCount: 2;
      };
      patientDefense: {
        freeAction: "disengage";
        focusPointCost: 1;
        focusActions: readonly ["disengage", "dodge"];
      };
      stepOfTheWind: {
        freeAction: "dash";
        focusPointCost: 1;
        focusActions: readonly ["disengage", "dash"];
        jumpDistanceMultiplier: {
          readonly multiplier: 2;
          readonly expires: "endOfTurn";
        };
      };
    }
  | {
      kind: "remarkableAthlete";
      remarkableAthlete: import("./unit-feature-support.ts").RemarkableAthleteProfile;
    }
  | {
      kind: "openHandTechnique";
      technique: import("./unit-feature-support.ts").OpenHandTechniqueProfile;
    }
  | {
      kind: "stunningStrike";
      stunningStrike: {
        trigger: import("@dnd/shared-algebras/attack-outcome-trigger-algebra.ts").AttackOutcomeTrigger;
        usageLimit: "oncePerTurn";
        optional: true;
        spends: {
          resourcePoolRef: string &
            Brand.Brand<"BattleResourcePoolExecutionRef">;
          amount: 1;
        };
        savingThrow: {
          readonly ability: "con";
        };
        onFail: {
          readonly kind: "applyCondition";
          readonly condition: "stunned";
          readonly expires: "startOfSourceNextTurn";
        };
        onSuccess: {
          readonly speed: {
            readonly kind: "halve";
            readonly expires: "startOfSourceNextTurn";
          };
          readonly attackRoll: {
            readonly mode: "advantage";
            readonly appliesTo: "nextAttackRollAgainstTargetBeforeExpiration";
          };
        };
      };
    }
  | {
      kind: "paladinSacredWeapon";
      sacredWeapon: {
        activationCost: {
          readonly kind: "standardAction";
          readonly action: "attack";
        };
        spends: {
          resourcePoolRef: string &
            Brand.Brand<"BattleResourcePoolExecutionRef">;
          amount: 1;
        };
        target: "heldMeleeWeapon";
        duration: {
          readonly amount: 10;
          readonly unit: "minute";
          readonly endsOn: readonly [
            "useFeatureAgain",
            "dismissNoAction",
            "notCarryingWeapon",
          ];
        };
        attackRollBonus: {
          readonly kind: "abilityModifier";
          readonly ability: "cha";
          readonly minimum: 1;
          readonly appliesTo: "imbuedWeaponAttackRolls";
        };
        hitDamageTypeChoice: readonly ["normal", "radiant"];
        light: {
          readonly brightRadiusFeet: import("@dnd/shared/types").MovementFeet;
          readonly dimAdditionalFeet: import("@dnd/shared/types").MovementFeet;
        };
      };
    }
  | {
      kind: "rogueSteadyAim";
      steadyAim: import("./unit-feature-support.ts").RogueSteadyAimProfile;
    }
  | {
      kind: "potentCantrip";
      potentCantrip: import("./unit-feature-support.ts").PotentCantripProfile;
    }
  | {
      kind: "classCantripDamageModifier";
      classCantripDamageModifier: import("./unit-feature-support.ts").ClassCantripDamageModifierProfile;
    }
  | {
      kind: "grappler";
      grappler: import("./unit-feature-support.ts").GrapplerProfile;
    }
  | {
      kind: "retaliationReactionAttack";
      retaliation: import("./unit-feature-support.ts").RetaliationReactionAttackProfile;
    }
  | undefined;
export declare function unitSupportProcedureExecution(
  profile: BattleUnitSupportProfile,
  context: UnitSupportProcedureExecutionContext,
):
  | "attackDamageDieFloor"
  | "attackDamageReductionZeroDamageRedirect"
  | "attackDamageRider"
  | "bardicInspirationGrant"
  | "combatTurnStartHeroicInspiration"
  | "druidWildCompanionSpellCast"
  | "markedCreatureDefensesDisclosure"
  | "passiveArmorClassBonus"
  | "reactionRollOrDamageReduction"
  | "saveDamageReplacement"
  | "selfRestorationAtTurnEnd"
  | "weaponOrUnarmedCriticalRange19"
  | "zeroHitPointReplacement"
  | {
      kind: "alternateActionCost";
      from: {
        readonly kind: "standardAction";
        readonly actions: ReadonlyNonEmptyArray<
          import("./unit-feature-execution-constants.ts").AlternateActionCostAction
        >;
      };
      to: {
        readonly kind: "bonusAction";
      };
    }
  | {
      kind: "bonusActionDelegatedStandardActions";
      activationCost: {
        readonly kind: "bonusAction";
      };
      sleightOfHand: {
        readonly abilityCheck: {
          readonly ability: "dex";
          readonly skill: "sleight_of_hand";
        };
        readonly operations: readonly [
          "pick_lock_with_thieves_tools",
          "disarm_trap_with_thieves_tools",
          "pick_pocket",
        ];
      };
      objectUse: {
        readonly actions: readonly [
          {
            readonly action: "utilize";
          },
          {
            readonly action: "magic";
            readonly restrictedTo: "magicItemRequiresMagicAction";
          },
        ];
      };
    }
  | {
      kind: "passiveRangedAttackRollBonus";
      attackRoll: import("./unit-feature-support.ts").PassiveRangedAttackRollBonusProfile;
    }
  | {
      kind: "initiativeProficiencyAndSwap";
      initiative: import("./unit-feature-support.ts").InitiativeProficiencyAndSwapProfile;
    }
  | {
      kind: "attackRollMissToHitReplacement";
      replacement: import("./unit-feature-support.ts").AttackRollMissToHitReplacementProfile;
    }
  | {
      kind: "attackActionAreaSaveDamageReplacement";
      breath: import("./unit-feature-support.ts").AttackActionAreaSaveDamageReplacementProfile;
    }
  | {
      kind: "d20TestNaturalOneReroll";
      reroll: import("./unit-feature-support.ts").D20TestNaturalOneRerollProfile;
    }
  | {
      kind: "passiveSavingThrowRollMode";
      savingThrow: import("./unit-feature-execution-constants.ts").PassiveSavingThrowRollModeProfile;
    }
  | {
      kind: "passiveAbilityCheckRollMode";
      abilityCheck: import("./unit-feature-support.ts").PassiveAbilityCheckRollModeProfile;
    }
  | {
      kind: "passiveDamageResistance";
      resistance: import("./unit-feature-support.ts").PassiveDamageResistanceProfile;
    }
  | {
      kind: "spellDamageRollAbilityModifier";
      spellDamageRollAbilityModifier: import("./unit-feature-support.ts").SpellDamageRollAbilityModifierProfile;
    }
  | {
      kind: "passiveSpeedBonus";
      deltaFeet: number & Brand.Brand<"MovementDeltaFeet">;
      condition: import("./unit-feature-execution-constants.ts").PassiveSpeedBonusCondition;
    }
  | {
      kind: "passiveSpeedKindGrants";
      grants: readonly [
        import("./unit-feature-execution-constants.ts").PassiveSpeedKindGrantProfile,
        ...import("./unit-feature-execution-constants.ts").PassiveSpeedKindGrantProfile[],
      ];
      speed?: import("./unit-feature-execution-constants.ts").PassiveSpeedBonusProfile;
    }
  | {
      kind: "acrobaticMovement";
      acrobaticMovement: import("./unit-feature-support.ts").AcrobaticMovementProfile;
    }
  | {
      kind: "d20TestDieMinimum";
      dieMinimum: {
        readonly appliesTo: "abilityCheckUsingOwnProficiency";
        readonly minimumDieFace: 10;
      };
    }
  | {
      kind: "creatureSpaceMovementPermission";
      permission: import("./unit-feature-support.ts").CreatureSpaceMovementPermissionProfile;
    }
  | {
      kind: "hideActionObscurementPermission";
      permission: import("./unit-feature-execution-constants.ts").HideActionObscurementPermissionProfile;
    }
  | {
      kind: "sleepless";
    }
  | {
      kind: "attackActionAttackCountScaling";
      additionalAttacks: 1 | 2 | 3;
    }
  | {
      kind: "bonusActionDashTemporaryHitPoints";
      dashTemporaryHitPoints: import("./unit-feature-support.ts").BonusActionDashTemporaryHitPointsProfile;
    }
  | {
      kind: "spellSlotHealingModifier";
      healingModifier: import("./unit-feature-support.ts").SpellSlotHealingModifierProfile;
    }
  | {
      kind: "spellSlotHealingCasterRecovery";
      flatHealing: 2;
    }
  | {
      kind: "enemyZeroHitPointTemporaryHitPoints";
      className:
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
      temporaryHitPoints: import("./unit-feature-support.ts").EnemyZeroHitPointTemporaryHitPointsProfile;
    }
  | {
      kind: "druidWildShapeKnownForm";
      classLevel: number & Brand.Brand<"ClassLevel">;
      knownFormRoster: {
        readonly creatureType: import("@dnd/shared/game-facts.ts").CreatureType;
        readonly count: number;
        readonly maxChallengeRating: number;
        readonly flySpeed: "allowed" | "forbidden";
      };
    }
  | {
      kind: "remarkableAthlete";
      remarkableAthlete: import("./unit-feature-support.ts").RemarkableAthleteProfile;
    }
  | {
      kind: "attackRollDefense";
      selection:
        | "opportunityAttackDisadvantage"
        | "repeatAttackerAfterHitDisadvantage";
    }
  | {
      kind: "huntersPrey";
      huntersPrey: import("./unit-feature-support.ts").HuntersPreyProfile;
    }
  | {
      kind: "rogueSteadyAim";
      steadyAim: import("./unit-feature-support.ts").RogueSteadyAimProfile;
    }
  | {
      kind: "potentCantrip";
      potentCantrip: import("./unit-feature-support.ts").PotentCantripProfile;
    }
  | {
      kind: "classCantripDamageModifier";
      classCantripDamageModifier: import("./unit-feature-support.ts").ClassCantripDamageModifierProfile;
    }
  | {
      kind: "grappler";
      grappler: import("./unit-feature-support.ts").GrapplerProfile;
    }
  | {
      kind: "brutalStrike";
      brutalStrike: import("./unit-feature-support.ts").BrutalStrikeProfile;
    }
  | {
      kind: "retaliationReactionAttack";
      retaliation: import("./unit-feature-support.ts").RetaliationReactionAttackProfile;
    }
  | {
      kind: "tacticalMasterReplacement";
      trigger: import("@dnd/shared-algebras/attack-outcome-trigger-algebra.ts").AttackOutcomeTrigger;
      replacementProperties: readonly ["push", "sap", "slow"];
    }
  | {
      kind: "weaponMasterySap";
      trigger: import("@dnd/shared-algebras/attack-outcome-trigger-algebra.ts").AttackOutcomeTrigger;
    }
  | {
      kind: "weaponMasteryTopple";
      trigger: import("@dnd/shared-algebras/attack-outcome-trigger-algebra.ts").AttackOutcomeTrigger;
    }
  | {
      kind: "weaponMasteryCleave";
      trigger: import("@dnd/shared-algebras/attack-outcome-trigger-algebra.ts").AttackOutcomeTrigger;
      followUpAttack: import("./unit-feature-execution-constants.ts").BattleFollowUpAttack;
    }
  | {
      kind: "weaponMasteryPush";
      trigger: import("@dnd/shared-algebras/attack-outcome-trigger-algebra.ts").AttackOutcomeTrigger;
    }
  | {
      kind: "weaponMasterySlow";
      trigger: import("@dnd/shared-algebras/attack-outcome-trigger-algebra.ts").AttackOutcomeTrigger;
    }
  | {
      kind: "weaponMasteryVex";
      trigger: import("@dnd/shared-algebras/attack-outcome-trigger-algebra.ts").AttackOutcomeTrigger;
    }
  | {
      kind: "weaponMasteryGraze";
      trigger: import("@dnd/shared-algebras/attack-outcome-trigger-algebra.ts").AttackOutcomeTrigger;
    }
  | {
      kind: "weaponDamageDiceRollChoice";
      trigger: import("@dnd/shared-algebras/attack-outcome-trigger-algebra.ts").AttackOutcomeTrigger;
    }
  | {
      kind: "lightExtraAttackDamageAbilityModifier";
      damageAbilityModifier: import("./unit-feature-support.ts").LightExtraAttackDamageAbilityModifierProfile;
    }
  | {
      kind: "monkFocusBattleOptions";
      effectSaveDc: import("./procedure-admission/monk-focus.ts").MonkFocusSaveDcFacts;
      flurryOfBlows: {
        focusPointCost: 1;
        strikeCount: 2;
      };
      patientDefense: {
        freeAction: "disengage";
        focusPointCost: 1;
        focusActions: readonly ["disengage", "dodge"];
      };
      stepOfTheWind: {
        freeAction: "dash";
        focusPointCost: 1;
        focusActions: readonly ["disengage", "dash"];
        jumpDistanceMultiplier: {
          readonly multiplier: 2;
          readonly expires: "endOfTurn";
        };
      };
    }
  | {
      kind: "d20TestFeatureDie";
      d20Test: {
        offeredOn: "anyD20Test" | "failedD20Test";
        tests: ReadonlyNonEmptyArray<"abilityCheck" | "savingThrow">;
        bonus: {
          readonly dice: 1;
          readonly dieSize: 10;
        };
        spends: {
          resourcePoolRef: string &
            Brand.Brand<"BattleResourcePoolExecutionRef">;
        };
        refundSpendOnStillFailed: boolean;
      };
    }
  | {
      kind: "ongoingFeatureAugment";
      ongoingFeatureRef: string & Brand.Brand<"BattleProcedureExecutionRef">;
      additions: ReadonlyNonEmptyArray<
        | {
            readonly kind: "conditionImmunityWhileActive";
            readonly conditions: readonly [
              (
                | "blinded"
                | "charmed"
                | "deafened"
                | "frightened"
                | "grappled"
                | "incapacitated"
                | "invisible"
                | "paralyzed"
                | "petrified"
                | "poisoned"
                | "prone"
                | "restrained"
                | "stunned"
                | "unconscious"
              ),
              ...(
                | "blinded"
                | "charmed"
                | "deafened"
                | "frightened"
                | "grappled"
                | "incapacitated"
                | "invisible"
                | "paralyzed"
                | "petrified"
                | "poisoned"
                | "prone"
                | "restrained"
                | "stunned"
                | "unconscious"
              )[],
            ];
          }
        | {
            readonly kind: "conditionsEndOnActivation";
            readonly conditions: readonly [
              (
                | "blinded"
                | "charmed"
                | "deafened"
                | "frightened"
                | "grappled"
                | "incapacitated"
                | "invisible"
                | "paralyzed"
                | "petrified"
                | "poisoned"
                | "prone"
                | "restrained"
                | "stunned"
                | "unconscious"
              ),
              ...(
                | "blinded"
                | "charmed"
                | "deafened"
                | "frightened"
                | "grappled"
                | "incapacitated"
                | "invisible"
                | "paralyzed"
                | "petrified"
                | "poisoned"
                | "prone"
                | "restrained"
                | "stunned"
                | "unconscious"
              )[],
            ];
          }
        | {
            readonly kind: "metamagicOptionsPerSpellWhileActive";
            readonly count: number;
          }
      >;
    }
  | {
      kind: "featureFailedSaveDamageRoll";
      featureRef: string & Brand.Brand<"BattleProcedureExecutionRef">;
      roll: {
        readonly dice: {
          readonly count: {
            readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
            readonly minimum: number;
          };
          readonly dieSize: 4 | 6 | 8 | 10 | 12;
        };
        readonly damageType:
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
          | "thunder";
      };
    }
  | {
      kind: "ongoingFeatureActivationMovementRider";
      activatesWith: {
        resourcePoolRef: string & Brand.Brand<"BattleResourcePoolExecutionRef">;
      };
      movement: {
        readonly optional: true;
        readonly maximum: "halfCurrentSpeed";
        readonly opportunityAttacks: "ordinary";
      };
    }
  | {
      kind: "passiveInitiativeRollMode";
      initiative: {
        readonly kind: "rollAdvantage";
        readonly roll: "initiative";
      };
    }
  | {
      kind: "bonusActionHealingMovementRider";
      activatesWith: {
        resourcePoolRef: string & Brand.Brand<"BattleResourcePoolExecutionRef">;
      };
      movement: {
        readonly optional: true;
        readonly maximum: "halfCurrentSpeed";
        readonly opportunityAttacks: "doesNotProvoke";
      };
    }
  | {
      kind: "magicActionHealingPool";
      className:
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
      healingPool: {
        activationCost: {
          readonly kind: "standardAction";
          readonly action: "magic";
        };
        spends: {
          resourcePoolRef: string &
            Brand.Brand<"BattleResourcePoolExecutionRef">;
          amount: 1;
        };
        rangeFeet: number & Brand.Brand<"MovementFeet">;
        targetSelection: {
          readonly mode: "anyNumber";
          readonly targetKinds: readonly ["creature"];
          readonly stateFilter: readonly ["bloodied"];
          readonly includesSelf: true;
        };
        pool: {
          readonly kind: "classLevelMultiplier";
          readonly multiplier: 5;
        };
        perTargetCap: "halfHitPointMaximum";
      };
    }
  | {
      kind: "magicActionAreaSaveDamageHealing";
      damageHealing: {
        activationCost: {
          readonly kind: "standardAction";
          readonly action: "magic";
        };
        spends: {
          resourcePoolRef: string &
            Brand.Brand<"BattleResourcePoolExecutionRef">;
          amount: 1;
        };
        area: {
          readonly origin: {
            readonly kind: "pointWithinRange";
            readonly rangeFeet: import("@dnd/shared/types").MovementFeet;
          };
          readonly shape: {
            readonly kind: "sphere";
            readonly radiusFeet: import("@dnd/shared/types").MovementFeet;
          };
        };
        save: {
          readonly ability: "con";
          readonly dc: "classSpellcastingSpellSaveDc";
        };
        damage: {
          readonly targetSelection: "creaturesOfYourChoiceInArea";
          readonly amount: import("./unit-feature-support.ts").FixedD6AmountProfile;
          readonly damageType: "necrotic";
          readonly onSuccess: "halfDamage";
        };
        healing: {
          readonly targetSelection: "oneCreatureOfYourChoiceInArea";
          readonly amount: import("./unit-feature-support.ts").FixedD6AmountProfile;
        };
      };
    }
  | {
      kind: "magicActionSaveGatedCondition";
      condition: {
        activationCost: {
          readonly kind: "standardAction";
          readonly action: "magic";
        };
        spends: {
          resourcePoolRef: string &
            Brand.Brand<"BattleResourcePoolExecutionRef">;
          amount: 1;
        };
        targetSelection: import("./unit-feature-support.ts").MagicActionSaveGatedConditionTargetSelection;
        save: {
          readonly ability: "wis";
          readonly dc: "classSpellcastingSpellSaveDc";
        };
        onFail: import("./unit-feature-support.ts").MagicActionSaveGatedConditionFailure;
      };
    }
  | {
      kind: "openHandTechnique";
      technique: import("./unit-feature-support.ts").OpenHandTechniqueProfile;
    }
  | {
      kind: "stunningStrike";
      stunningStrike: {
        trigger: import("@dnd/shared-algebras/attack-outcome-trigger-algebra.ts").AttackOutcomeTrigger;
        usageLimit: "oncePerTurn";
        optional: true;
        spends: {
          resourcePoolRef: string &
            Brand.Brand<"BattleResourcePoolExecutionRef">;
          amount: 1;
        };
        savingThrow: {
          readonly ability: "con";
        };
        onFail: {
          readonly kind: "applyCondition";
          readonly condition: "stunned";
          readonly expires: "startOfSourceNextTurn";
        };
        onSuccess: {
          readonly speed: {
            readonly kind: "halve";
            readonly expires: "startOfSourceNextTurn";
          };
          readonly attackRoll: {
            readonly mode: "advantage";
            readonly appliesTo: "nextAttackRollAgainstTargetBeforeExpiration";
          };
        };
      };
    }
  | {
      kind: "cunningStrike";
      cunningStrike: {
        trigger: {
          kind: "dealSneakAttackDamage";
          damageRiderProcedureRef: string &
            Brand.Brand<"BattleProcedureExecutionRef">;
        };
        choice: {
          readonly kind: "chooseOne";
          readonly maxOptions: 1;
        };
        effectSaveDc: {
          readonly kind: "classFeatureAbilitySaveDc";
          readonly base: 8;
          readonly ability: "dex";
        };
        options: readonly import("./unit-feature-execution-constants.ts").CunningStrikeOption[];
      };
    }
  | {
      kind: "emanationAura";
      aura: {
        readonly radiusFeet: number & Brand.Brand<"MovementFeet">;
        readonly members: "selfAndAllies";
        readonly inactiveWhileOriginHas: "incapacitated";
        readonly overlap: "oneAuraOfThisFeature";
        readonly memberGrants: readonly [
          (
            | {
                readonly kind: "savingThrowBonus";
                readonly amount: {
                  readonly kind: "originAbilityModifier";
                  readonly ability:
                    | "cha"
                    | "con"
                    | "dex"
                    | "int"
                    | "str"
                    | "wis";
                  readonly minimum: number;
                };
              }
            | {
                readonly kind: "conditionImmunity";
                readonly conditions: readonly [
                  (
                    | "blinded"
                    | "charmed"
                    | "deafened"
                    | "frightened"
                    | "grappled"
                    | "incapacitated"
                    | "invisible"
                    | "paralyzed"
                    | "petrified"
                    | "poisoned"
                    | "prone"
                    | "restrained"
                    | "stunned"
                    | "unconscious"
                  ),
                  ...(
                    | "blinded"
                    | "charmed"
                    | "deafened"
                    | "frightened"
                    | "grappled"
                    | "incapacitated"
                    | "invisible"
                    | "paralyzed"
                    | "petrified"
                    | "poisoned"
                    | "prone"
                    | "restrained"
                    | "stunned"
                    | "unconscious"
                  )[],
                ];
              }
          ),
          ...(
            | {
                readonly kind: "savingThrowBonus";
                readonly amount: {
                  readonly kind: "originAbilityModifier";
                  readonly ability:
                    | "cha"
                    | "con"
                    | "dex"
                    | "int"
                    | "str"
                    | "wis";
                  readonly minimum: number;
                };
              }
            | {
                readonly kind: "conditionImmunity";
                readonly conditions: readonly [
                  (
                    | "blinded"
                    | "charmed"
                    | "deafened"
                    | "frightened"
                    | "grappled"
                    | "incapacitated"
                    | "invisible"
                    | "paralyzed"
                    | "petrified"
                    | "poisoned"
                    | "prone"
                    | "restrained"
                    | "stunned"
                    | "unconscious"
                  ),
                  ...(
                    | "blinded"
                    | "charmed"
                    | "deafened"
                    | "frightened"
                    | "grappled"
                    | "incapacitated"
                    | "invisible"
                    | "paralyzed"
                    | "petrified"
                    | "poisoned"
                    | "prone"
                    | "restrained"
                    | "stunned"
                    | "unconscious"
                  )[],
                ];
              }
          )[],
        ];
      };
    }
  | {
      kind: "emanationAuraRadius";
      auraRef: string & Brand.Brand<"BattleProcedureExecutionRef">;
      radiusFeet: number & Brand.Brand<"MovementFeet">;
    }
  | {
      kind: "emanationAuraMemberGrant";
      auraRef: string & Brand.Brand<"BattleProcedureExecutionRef">;
      grant:
        | {
            readonly kind: "savingThrowBonus";
            readonly amount: {
              readonly kind: "originAbilityModifier";
              readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
              readonly minimum: number;
            };
          }
        | {
            readonly kind: "conditionImmunity";
            readonly conditions: readonly [
              (
                | "blinded"
                | "charmed"
                | "deafened"
                | "frightened"
                | "grappled"
                | "incapacitated"
                | "invisible"
                | "paralyzed"
                | "petrified"
                | "poisoned"
                | "prone"
                | "restrained"
                | "stunned"
                | "unconscious"
              ),
              ...(
                | "blinded"
                | "charmed"
                | "deafened"
                | "frightened"
                | "grappled"
                | "incapacitated"
                | "invisible"
                | "paralyzed"
                | "petrified"
                | "poisoned"
                | "prone"
                | "restrained"
                | "stunned"
                | "unconscious"
              )[],
            ];
          };
    }
  | {
      kind: "cunningStrikeOptionGrant";
      optionGrant: {
        sourceProcedureRef: string & Brand.Brand<"BattleProcedureExecutionRef">;
        option: import("./unit-feature-execution-constants.ts").CunningStrikeOption;
      };
    }
  | {
      kind: "paladinSacredWeapon";
      sacredWeapon: {
        activationCost: {
          readonly kind: "standardAction";
          readonly action: "attack";
        };
        spends: {
          resourcePoolRef: string &
            Brand.Brand<"BattleResourcePoolExecutionRef">;
          amount: 1;
        };
        target: "heldMeleeWeapon";
        duration: {
          readonly amount: 10;
          readonly unit: "minute";
          readonly endsOn: readonly [
            "useFeatureAgain",
            "dismissNoAction",
            "notCarryingWeapon",
          ];
        };
        attackRollBonus: {
          readonly kind: "abilityModifier";
          readonly ability: "cha";
          readonly minimum: 1;
          readonly appliesTo: "imbuedWeaponAttackRolls";
        };
        hitDamageTypeChoice: readonly ["normal", "radiant"];
        light: {
          readonly brightRadiusFeet: import("@dnd/shared/types").MovementFeet;
          readonly dimAdditionalFeet: import("@dnd/shared/types").MovementFeet;
        };
      };
    }
  | undefined;
export declare function characterSpellProcedureRef(
  execution: CharacterExecutionState,
  invocation: SupportedSpellInvocation | SpellProcedureExecution,
): BattleProcedureExecutionRef | undefined;
export declare function characterSpellProcedureRefs(
  execution: CharacterExecutionState,
  invocations: readonly SupportedSpellInvocation[],
): readonly (BattleProcedureExecutionRef | undefined)[];
export declare function characterStoredSpellProcedureRef(
  execution: CharacterExecutionState,
  invocation: SupportedSpellInvocation | SpellProcedureExecution,
): BattleProcedureExecutionRef | undefined;
export declare function spellInvocationMatchesExecution(
  invocation: SupportedSpellInvocation | SpellProcedureExecution,
  execution: SpellProcedureExecution,
): boolean;
export declare function bindSelectedSpellInvocation(
  execution: SelectableSpellProcedureExecution,
  procedureRef: BattleProcedureExecutionRef,
): BattleSelectedSpellInvocation;
export declare function bindAuthoredSelectedSpellInvocation<
  I extends AuthoredSupportedSpellInvocation,
>(
  invocation: I,
  procedureRef: BattleProcedureExecutionRef,
): AuthoredSelectedSpellInvocation<I>;
