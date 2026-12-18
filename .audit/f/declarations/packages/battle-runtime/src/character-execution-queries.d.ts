import type { ClassName } from "@dnd/shared/game-facts";
import type { BattleActiveEffect } from "./battle-state-execution.ts";
import {
  type BattleProcedureExecutionRef,
  type CombatantId,
} from "./identity.ts";
import type {
  BattleSpellProcedureExecution,
  BattleStoredSpellProcedureExecution,
  RepositionMovableLightManifestationSpellProcedureExecution,
  HeldLightHurlSpellProcedureExecution,
  MarkedDamageRiderTransferSpellProcedureExecution,
  ObjectContactDamageRepeatSpellProcedureExecution,
  SpellCreatedHeldObjectAttackSpellProcedureExecution,
  SpellCreatedHeldObjectReEvokeSpellProcedureExecution,
  SpellProcedureExecution,
  RepeatSpatialMeleeSpellAttackProxySpellProcedureExecution,
} from "./character-execution.ts";
import type { SpellExecutionFacts } from "./battle-reducer/spell-execution-facts.ts";
export type { BattleSpellProcedureExecution } from "./character-execution.ts";
import type {
  CharacterExecutionState,
  CharacterProcedureBinding,
  CharacterUnitProcedureExecution,
  UnitFeatureProcedureExecution,
  UnitSupportProcedureExecution,
} from "./character-execution-vocabulary.ts";
export type {
  CharacterExecutionState,
  CharacterUnitProcedureExecution,
  UnitFeatureProcedureExecution,
  UnitSupportProcedureExecution,
} from "./character-execution-vocabulary.ts";
type StringUnitSupportProfile = Extract<UnitSupportProcedureExecution, string>;
type StructuredUnitSupportProfile = Exclude<
  UnitSupportProcedureExecution,
  string
>;
export type UnitSupportProfileKind =
  | StringUnitSupportProfile
  | StructuredUnitSupportProfile["kind"];
export type CharacterUnitProcedureQuery =
  | {
      readonly kind: "unitFeatureOrSupportProfile";
    }
  | {
      readonly kind: "unitFeatureOrSupportProfileKinds";
      readonly featureKinds: ReadonlySet<UnitFeatureProcedureExecution["kind"]>;
      readonly supportKinds: ReadonlySet<UnitSupportProfileKind>;
    }
  | {
      readonly kind: "unitFeature";
      readonly featureKinds: ReadonlySet<UnitFeatureProcedureExecution["kind"]>;
    }
  | {
      readonly kind: "unitSupportProfile";
      readonly supportKinds: ReadonlySet<UnitSupportProfileKind>;
    };
export declare const CHARACTER_UNIT_FEATURE_PROCEDURE_QUERY: {
  readonly kind: "unitFeatureOrSupportProfile";
};
export declare const MONK_FOCUS_PROCEDURE_QUERY: {
  readonly kind: "unitFeatureOrSupportProfileKinds";
  readonly featureKinds: Set<
    | "acrobaticMovement"
    | "attackActionAreaSaveDamageReplacement"
    | "attackActionAttackCountScaling"
    | "attackDamageDieFloor"
    | "attackDamageRider"
    | "attackRollMissToHitReplacement"
    | "bardicInspirationGrant"
    | "bonusActionDashTemporaryHitPoints"
    | "bonusActionDelegatedStandardActions"
    | "classCantripDamageModifier"
    | "creatureSpaceMovementPermission"
    | "d20TestDieMinimum"
    | "d20TestFeatureDie"
    | "d20TestNaturalOneReroll"
    | "druidWildShapeKnownForm"
    | "enemyZeroHitPointTemporaryHitPoints"
    | "extraActionGrant"
    | "failedSavingThrowReroll"
    | "grappler"
    | "hideActionObscurementPermission"
    | "initiativeProficiencyAndSwap"
    | "lightExtraAttackDamageAbilityModifier"
    | "magicActionAreaSaveDamageHealing"
    | "magicActionHealingPool"
    | "magicActionSaveGatedCondition"
    | "martialArtsAttackProjection"
    | "monkFocusBattleOptions"
    | "ongoingFeature"
    | "openHandTechnique"
    | "paladinSacredWeapon"
    | "passiveAbilityCheckRollMode"
    | "passiveArmorClassBonus"
    | "passiveRangedAttackRollBonus"
    | "passiveSavingThrowRollMode"
    | "passiveSpeedBonus"
    | "passiveSpeedKindGrants"
    | "potentCantrip"
    | "reactionRollOrDamageReduction"
    | "remarkableAthlete"
    | "retaliationReactionAttack"
    | "rogueSteadyAim"
    | "saveDamageReplacement"
    | "selfBonusActionHealing"
    | "spellSlotHealingCasterRecovery"
    | "spellSlotHealingModifier"
    | "stunningStrike"
    | "weaponDamageDiceRollChoice"
    | "zeroHitPointReplacement"
  >;
  readonly supportKinds: Set<UnitSupportProfileKind>;
};
export declare const BONUS_ACTION_STANDARD_ACTION_PROCEDURE_QUERY: {
  readonly kind: "unitFeatureOrSupportProfileKinds";
  readonly featureKinds: Set<
    | "acrobaticMovement"
    | "attackActionAreaSaveDamageReplacement"
    | "attackActionAttackCountScaling"
    | "attackDamageDieFloor"
    | "attackDamageRider"
    | "attackRollMissToHitReplacement"
    | "bardicInspirationGrant"
    | "bonusActionDashTemporaryHitPoints"
    | "bonusActionDelegatedStandardActions"
    | "classCantripDamageModifier"
    | "creatureSpaceMovementPermission"
    | "d20TestDieMinimum"
    | "d20TestFeatureDie"
    | "d20TestNaturalOneReroll"
    | "druidWildShapeKnownForm"
    | "enemyZeroHitPointTemporaryHitPoints"
    | "extraActionGrant"
    | "failedSavingThrowReroll"
    | "grappler"
    | "hideActionObscurementPermission"
    | "initiativeProficiencyAndSwap"
    | "lightExtraAttackDamageAbilityModifier"
    | "magicActionAreaSaveDamageHealing"
    | "magicActionHealingPool"
    | "magicActionSaveGatedCondition"
    | "martialArtsAttackProjection"
    | "monkFocusBattleOptions"
    | "ongoingFeature"
    | "openHandTechnique"
    | "paladinSacredWeapon"
    | "passiveAbilityCheckRollMode"
    | "passiveArmorClassBonus"
    | "passiveRangedAttackRollBonus"
    | "passiveSavingThrowRollMode"
    | "passiveSpeedBonus"
    | "passiveSpeedKindGrants"
    | "potentCantrip"
    | "reactionRollOrDamageReduction"
    | "remarkableAthlete"
    | "retaliationReactionAttack"
    | "rogueSteadyAim"
    | "saveDamageReplacement"
    | "selfBonusActionHealing"
    | "spellSlotHealingCasterRecovery"
    | "spellSlotHealingModifier"
    | "stunningStrike"
    | "weaponDamageDiceRollChoice"
    | "zeroHitPointReplacement"
  >;
  readonly supportKinds: Set<UnitSupportProfileKind>;
};
export declare const DRUID_WILD_SHAPE_PROCEDURE_QUERY: {
  readonly kind: "unitFeature";
  readonly featureKinds: Set<
    | "acrobaticMovement"
    | "attackActionAreaSaveDamageReplacement"
    | "attackActionAttackCountScaling"
    | "attackDamageDieFloor"
    | "attackDamageRider"
    | "attackRollMissToHitReplacement"
    | "bardicInspirationGrant"
    | "bonusActionDashTemporaryHitPoints"
    | "bonusActionDelegatedStandardActions"
    | "classCantripDamageModifier"
    | "creatureSpaceMovementPermission"
    | "d20TestDieMinimum"
    | "d20TestFeatureDie"
    | "d20TestNaturalOneReroll"
    | "druidWildShapeKnownForm"
    | "enemyZeroHitPointTemporaryHitPoints"
    | "extraActionGrant"
    | "failedSavingThrowReroll"
    | "grappler"
    | "hideActionObscurementPermission"
    | "initiativeProficiencyAndSwap"
    | "lightExtraAttackDamageAbilityModifier"
    | "magicActionAreaSaveDamageHealing"
    | "magicActionHealingPool"
    | "magicActionSaveGatedCondition"
    | "martialArtsAttackProjection"
    | "monkFocusBattleOptions"
    | "ongoingFeature"
    | "openHandTechnique"
    | "paladinSacredWeapon"
    | "passiveAbilityCheckRollMode"
    | "passiveArmorClassBonus"
    | "passiveRangedAttackRollBonus"
    | "passiveSavingThrowRollMode"
    | "passiveSpeedBonus"
    | "passiveSpeedKindGrants"
    | "potentCantrip"
    | "reactionRollOrDamageReduction"
    | "remarkableAthlete"
    | "retaliationReactionAttack"
    | "rogueSteadyAim"
    | "saveDamageReplacement"
    | "selfBonusActionHealing"
    | "spellSlotHealingCasterRecovery"
    | "spellSlotHealingModifier"
    | "stunningStrike"
    | "weaponDamageDiceRollChoice"
    | "zeroHitPointReplacement"
  >;
};
export declare function characterProcedureBinding(
  execution: CharacterExecutionState,
  procedureRef: BattleProcedureExecutionRef,
): CharacterProcedureBinding | undefined;
export declare function bindStoredSpellProcedureExecutionFacts<
  I extends SpellProcedureExecution,
>(
  execution: I,
  procedureRef: BattleProcedureExecutionRef,
): I & {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
};
export declare function characterStoredExecutionProcedureRef(
  execution: CharacterExecutionState,
  storedProcedure: SpellProcedureExecution,
): BattleProcedureExecutionRef | undefined;
export declare function characterProcedureBindingSnapshots(
  execution: CharacterExecutionState,
  executionFactsFor: (
    invocation: BattleStoredSpellProcedureExecution,
  ) => SpellExecutionFacts,
): (
  | {
      procedureRef: string &
        import("effect/Brand").Brand<"BattleProcedureExecutionRef">;
      procedure: {
        kind: "unitFeature";
        source: import("./character-execution-vocabulary.ts").CharacterUnitProcedureSource;
        execution:
          | {
              readonly kind: "extraActionGrant";
              readonly restriction:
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
                            readonly action:
                              | "dash"
                              | "disengage"
                              | "hide"
                              | "utilize";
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
                            readonly action:
                              | "dash"
                              | "disengage"
                              | "hide"
                              | "utilize";
                          }
                      )[],
                    ];
                  };
            }
          | {
              readonly kind: "selfBonusActionHealing";
              readonly dice: number;
              readonly dieSize: number;
              readonly abilityHealing?: never;
              readonly flatBase: number;
              readonly flatPerLevel: number;
              readonly startingAtLevel: number;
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
              readonly classLevel: number &
                import("effect/Brand").Brand<"ClassLevel">;
            }
          | {
              readonly kind: "selfBonusActionHealing";
              readonly dice: 1;
              readonly dieSize: 6 | 8 | 10 | 12;
              readonly abilityHealing: {
                readonly ability: "wis";
                readonly minimum: 1;
              };
              readonly flatBase?: never;
              readonly flatPerLevel?: never;
              readonly startingAtLevel?: never;
              readonly className?: never;
              readonly classLevel?: never;
            }
          | {
              readonly kind: "ongoingFeature";
              readonly activationTrigger: "bonusAction" | "firstAttackRoll";
              readonly spendsUse: boolean;
              readonly lifecycle:
                | {
                    readonly kind: "turnBoundary";
                    readonly initialExpiration:
                      | "endOfNextTurn"
                      | "startOfNextTurn";
                    readonly earlyEndConditions: readonly (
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
                    )[];
                    readonly earlyEndArmorCategories:
                      | readonly []
                      | readonly ["heavy"];
                    readonly extensionTriggers: readonly [];
                  }
                | {
                    readonly kind: "roundExtended";
                    readonly initialExpiration: "endOfNextTurn";
                    readonly maximumDurationRounds: number;
                    readonly earlyEndConditions: readonly (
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
                    )[];
                    readonly earlyEndArmorCategories:
                      | readonly []
                      | readonly ["heavy"];
                    readonly extensionTriggers: readonly [
                      (
                        | "attackRollAgainstEnemy"
                        | "bonusAction"
                        | "enemySavingThrow"
                      ),
                      ...(
                        | "attackRollAgainstEnemy"
                        | "bonusAction"
                        | "enemySavingThrow"
                      )[],
                    ];
                  }
                | {
                    readonly kind: "fixedDuration";
                    readonly maximumDurationRounds: number;
                    readonly earlyEndConditions: readonly (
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
                    )[];
                    readonly earlyEndArmorCategories:
                      | readonly []
                      | readonly ["heavy"];
                    readonly extensionTriggers: readonly [];
                    readonly endsAtWill: boolean;
                  };
              readonly concentrationEffect?: "breakAndPrevent";
              readonly actionRestrictions: readonly "spellcasting"[];
              readonly rollModifiers: readonly {
                readonly mode: "advantage" | "disadvantage" | "normal";
                readonly affects: "rollsAgainstSelf" | "selfRoll";
                readonly on: "attackRoll";
                readonly abilityFilter?: readonly (
                  | "cha"
                  | "con"
                  | "dex"
                  | "int"
                  | "str"
                  | "wis"
                )[];
              }[];
              readonly spellModifiers: readonly {
                readonly sourceClassName:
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
                readonly saveDcBonus: number;
                readonly attackRollMode:
                  | "advantage"
                  | "disadvantage"
                  | "normal";
              }[];
              readonly damageModifiers: readonly {
                readonly amount: number;
                readonly abilityFilter?: readonly (
                  | "cha"
                  | "con"
                  | "dex"
                  | "int"
                  | "str"
                  | "wis"
                )[];
                readonly weaponUsageFilter?: "melee" | "ranged";
              }[];
              readonly resistances: readonly (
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
              readonly speedGrants: readonly {
                readonly speedKind: "fly";
                readonly speed: "equalToSpeed";
              }[];
              readonly sizeSetting?: {
                readonly size:
                  | "gargantuan"
                  | "huge"
                  | "large"
                  | "medium"
                  | "small"
                  | "tiny";
              };
              readonly abilityCheckRollModes: readonly {
                readonly mode: "advantage" | "disadvantage" | "normal";
                readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
              }[];
              readonly speedBonuses: readonly {
                readonly deltaFeet: number &
                  import("effect/Brand").Brand<"MovementDeltaFeet">;
              }[];
              readonly wildShapeRetention: "retained" | "setAside";
            }
          | {
              readonly kind: "attackDamageRider";
              readonly optional: true;
              readonly usageLimit: "oncePerTurn";
              readonly trigger: {
                readonly on:
                  | "attackDamageDealt"
                  | "attackHit"
                  | "attackMade"
                  | "attackMissed"
                  | "criticalHit";
                readonly filter: {
                  readonly anyOf: readonly [
                    (
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource?: "weapon";
                          readonly weaponMastery?: "none" | "usable";
                          readonly weaponCategory?: "martial" | "simple";
                          readonly weaponUsage?: "melee" | "ranged";
                          readonly weaponProperties?: readonly [
                            (
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            ),
                            ...(
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            )[],
                          ];
                        }
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource:
                            | "unarmedStrike"
                            | "wildShapeFormAttack";
                          readonly weaponMastery?: "none";
                          readonly weaponCategory?: never;
                          readonly weaponUsage?: never;
                          readonly weaponProperties?: never;
                        }
                    ),
                    ...(
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource?: "weapon";
                          readonly weaponMastery?: "none" | "usable";
                          readonly weaponCategory?: "martial" | "simple";
                          readonly weaponUsage?: "melee" | "ranged";
                          readonly weaponProperties?: readonly [
                            (
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            ),
                            ...(
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            )[],
                          ];
                        }
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource:
                            | "unarmedStrike"
                            | "wildShapeFormAttack";
                          readonly weaponMastery?: "none";
                          readonly weaponCategory?: never;
                          readonly weaponUsage?: never;
                          readonly weaponProperties?: never;
                        }
                    )[],
                  ];
                };
              };
              readonly eligibility:
                | "advantageOrNonIncapacitatedAllyWithin5ftOfTargetWithoutDisadvantage"
                | "anyMatchingHit";
              readonly classLevel: number &
                import("effect/Brand").Brand<"ClassLevel">;
              readonly dice: {
                readonly kind: "classLevelTable";
                readonly dieSize: number;
                readonly diceByLevel: readonly {
                  readonly atLevel: number;
                  readonly count: number;
                }[];
              };
              readonly damageType:
                | {
                    readonly kind: "sameAsAttack";
                  }
                | {
                    readonly kind: "chosenAtHit";
                    readonly options: readonly [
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
                      ...(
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
                      )[],
                    ];
                  };
            }
          | {
              readonly kind: "attackDamageRider";
              readonly optional: false;
              readonly usageLimit: "oncePerTurn";
              readonly trigger: {
                readonly on:
                  | "attackDamageDealt"
                  | "attackHit"
                  | "attackMade"
                  | "attackMissed"
                  | "criticalHit";
                readonly filter: {
                  readonly anyOf: readonly [
                    (
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource?: "weapon";
                          readonly weaponMastery?: "none" | "usable";
                          readonly weaponCategory?: "martial" | "simple";
                          readonly weaponUsage?: "melee" | "ranged";
                          readonly weaponProperties?: readonly [
                            (
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            ),
                            ...(
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            )[],
                          ];
                        }
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource:
                            | "unarmedStrike"
                            | "wildShapeFormAttack";
                          readonly weaponMastery?: "none";
                          readonly weaponCategory?: never;
                          readonly weaponUsage?: never;
                          readonly weaponProperties?: never;
                        }
                    ),
                    ...(
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource?: "weapon";
                          readonly weaponMastery?: "none" | "usable";
                          readonly weaponCategory?: "martial" | "simple";
                          readonly weaponUsage?: "melee" | "ranged";
                          readonly weaponProperties?: readonly [
                            (
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            ),
                            ...(
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            )[],
                          ];
                        }
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource:
                            | "unarmedStrike"
                            | "wildShapeFormAttack";
                          readonly weaponMastery?: "none";
                          readonly weaponCategory?: never;
                          readonly weaponUsage?: never;
                          readonly weaponProperties?: never;
                        }
                    )[],
                  ];
                };
              };
              readonly prerequisite: "rageActiveAndRecklessAttackUsedThisTurn";
              readonly hitLimit: "firstTargetHitThisTurn";
              readonly classLevel: number &
                import("effect/Brand").Brand<"ClassLevel">;
              readonly dice: {
                readonly kind: "rageDamageBonus";
                readonly dieSize: 6;
              };
            }
          | {
              readonly kind: "saveDamageReplacement";
              readonly ability: "dex";
              readonly requiredSuccessDamage: "half";
              readonly onSuccess: "none";
              readonly onFail: "half";
              readonly suppressedByCondition: "incapacitated";
            }
          | {
              readonly kind: "reactionRollOrDamageReduction";
              readonly classLevel: number &
                import("effect/Brand").Brand<"ClassLevel">;
              readonly modifiers: readonly (
                | {
                    readonly kind: "attackRollReduction";
                    readonly rangeFeet: number &
                      import("effect/Brand").Brand<"MovementFeet">;
                    readonly requiresVisibleCreature: true;
                    readonly reduction: {
                      readonly kind: "resourceDie";
                      readonly dice: 1;
                      readonly dieSize: 6 | 8 | 10 | 12;
                      readonly flatModifier: 0;
                      readonly spends: {
                        readonly resourcePoolRef: string &
                          import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
                        readonly amount: 1;
                        readonly resourceUnitId?: never;
                      };
                    };
                  }
                | {
                    readonly kind: "abilityCheckReduction";
                    readonly rangeFeet: number &
                      import("effect/Brand").Brand<"MovementFeet">;
                    readonly requiresVisibleCreature: true;
                    readonly reduction: {
                      readonly kind: "resourceDie";
                      readonly dice: 1;
                      readonly dieSize: 6 | 8 | 10 | 12;
                      readonly flatModifier: 0;
                      readonly spends: {
                        readonly resourcePoolRef: string &
                          import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
                        readonly amount: 1;
                        readonly resourceUnitId?: never;
                      };
                    };
                  }
                | {
                    readonly kind: "attackDamageRollReduction";
                    readonly rangeFeet: number &
                      import("effect/Brand").Brand<"MovementFeet">;
                    readonly requiresVisibleCreature: true;
                    readonly reduction: {
                      readonly kind: "resourceDie";
                      readonly dice: 1;
                      readonly dieSize: 6 | 8 | 10 | 12;
                      readonly flatModifier: 0;
                      readonly spends: {
                        readonly resourcePoolRef: string &
                          import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
                        readonly amount: 1;
                        readonly resourceUnitId?: never;
                      };
                    };
                  }
                | {
                    readonly kind: "attackDamageReduction";
                    readonly requiresVisibleAttacker?: true;
                    readonly damageFilter?: never;
                    readonly reduction:
                      | {
                          readonly kind: "halfDamage";
                        }
                      | {
                          readonly kind: "dicePlusAbilityModifierPlusClassLevel";
                          readonly dieSize: 10;
                          readonly ability: "dex";
                        };
                    readonly damageIncludes?: readonly (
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
                    readonly acceptsAnyDamageType?: never;
                    readonly zeroDamageRedirect?: never;
                  }
                | {
                    readonly kind: "attackDamageReduction";
                    readonly requiresVisibleAttacker?: true;
                    readonly damageFilter?: never;
                    readonly reduction:
                      | {
                          readonly kind: "halfDamage";
                        }
                      | {
                          readonly kind: "dicePlusAbilityModifierPlusClassLevel";
                          readonly dieSize: 10;
                          readonly ability: "dex";
                        };
                    readonly damageIncludes?: readonly (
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
                    readonly acceptsAnyDamageType?: never;
                    readonly zeroDamageRedirect: {
                      readonly spends: {
                        readonly resourcePoolRef: string &
                          import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
                        readonly amount: 1;
                        readonly resourceUnitId?: never;
                      };
                      readonly save: {
                        readonly ability: "dex";
                        readonly dc: {
                          readonly kind: "abilityPlusProficiency";
                          readonly base: 8;
                          readonly ability: "wis";
                        };
                      };
                      readonly damage: {
                        readonly dice: {
                          readonly dice: 2;
                          readonly dieSize: 4 | 6 | 8 | 10 | 12;
                        };
                        readonly ability: "dex";
                        readonly damageType: "sameTypeDealtByAttack";
                      };
                      readonly targetGate: {
                        readonly melee: "visibleWithin5Feet";
                        readonly ranged: "visibleWithin60FeetWithoutTotalCover";
                      };
                    };
                  }
                | {
                    readonly kind: "attackDamageReduction";
                    readonly requiresVisibleAttacker?: true;
                    readonly damageFilter?: never;
                    readonly reduction: {
                      readonly kind: "dicePlusAbilityModifierPlusClassLevel";
                      readonly dieSize: 10;
                      readonly ability: "dex";
                    };
                    readonly damageIncludes: readonly [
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
                      ...(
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
                      )[],
                    ];
                    readonly acceptsAnyDamageType: true;
                    readonly zeroDamageRedirect: {
                      readonly spends: {
                        readonly resourcePoolRef: string &
                          import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
                        readonly amount: 1;
                        readonly resourceUnitId?: never;
                      };
                      readonly save: {
                        readonly ability: "dex";
                        readonly dc: {
                          readonly kind: "abilityPlusProficiency";
                          readonly base: 8;
                          readonly ability: "wis";
                        };
                      };
                      readonly damage: {
                        readonly dice: {
                          readonly dice: 2;
                          readonly dieSize: 4 | 6 | 8 | 10 | 12;
                        };
                        readonly ability: "dex";
                        readonly damageType: "sameTypeDealtByAttack";
                      };
                      readonly targetGate: {
                        readonly melee: "visibleWithin5Feet";
                        readonly ranged: "visibleWithin60FeetWithoutTotalCover";
                      };
                    };
                  }
                | {
                    readonly kind: "fallDamageReduction";
                    readonly reduction: {
                      readonly kind: "classLevelMultiplier";
                      readonly multiplier: 5;
                    };
                  }
              )[];
            }
          | {
              readonly kind: "passiveArmorClassBonus";
              readonly armorClass: {
                readonly bonus: 1;
                readonly condition: {
                  readonly kind: "wearingArmor";
                  readonly categories: readonly ["light", "medium", "heavy"];
                };
              };
            }
          | {
              readonly kind: "passiveRangedAttackRollBonus";
              readonly attackRoll: {
                readonly bonus: 2;
                readonly weaponFilter: {
                  readonly kind: "weaponCategory";
                  readonly category: "ranged";
                };
              };
            }
          | {
              readonly kind: "initiativeProficiencyAndSwap";
              readonly initiative: {
                readonly initiativeRollBonus: {
                  readonly amount: {
                    readonly kind: "proficiencyBonus";
                  };
                };
                readonly swap: {
                  readonly timing: "immediatelyAfterInitiativeRoll";
                  readonly ally: "willingAllySameCombat";
                  readonly prohibitedByCondition: "incapacitated";
                };
              };
            }
          | {
              readonly kind: "attackRollMissToHitReplacement";
              readonly replacement: {
                readonly optional: true;
                readonly trigger: "missWithAttackRoll";
                readonly effect: "replaceMissWithHit";
                readonly resetCadence: "startOfNextTurn";
              };
            }
          | {
              readonly kind: "attackActionAreaSaveDamageReplacement";
              readonly breath: {
                readonly activationCost: {
                  readonly kind: "replaceAttack";
                };
                readonly resource: {
                  readonly cap: {
                    readonly kind: "proficiencyBonus";
                  };
                  readonly resetCadence: "longRest";
                };
                readonly area: {
                  readonly origin: {
                    readonly kind: "self";
                  };
                  readonly shapeChoice: readonly [
                    {
                      readonly kind: "cone";
                      readonly lengthFeet: number &
                        import("effect/Brand").Brand<"MovementFeet">;
                    },
                    {
                      readonly kind: "line";
                      readonly lengthFeet: number &
                        import("effect/Brand").Brand<"MovementFeet">;
                      readonly widthFeet: number &
                        import("effect/Brand").Brand<"MovementFeet">;
                    },
                  ];
                };
                readonly save: {
                  readonly ability: "dex";
                  readonly dc: {
                    readonly kind: "innate";
                    readonly base: 8;
                    readonly ability: "con";
                  };
                };
                readonly damage: {
                  readonly damageType: {
                    readonly kind: "draconicAncestry";
                    readonly holeId: "species_dragonborn_draconic_ancestry_damage_type";
                    readonly value:
                      | "acid"
                      | "cold"
                      | "fire"
                      | "lightning"
                      | "poison";
                  };
                  readonly amount: {
                    readonly kind: "characterLevelDice";
                    readonly base: {
                      readonly dice: 1;
                      readonly dieSize: 10;
                    };
                    readonly tiers: readonly [
                      {
                        readonly atLevel: 5;
                        readonly dice: 2;
                      },
                      {
                        readonly atLevel: 11;
                        readonly dice: 3;
                      },
                      {
                        readonly atLevel: 17;
                        readonly dice: 4;
                      },
                    ];
                  };
                  readonly onSuccess: "halfDamage";
                };
              };
            }
          | {
              readonly kind: "d20TestNaturalOneReroll";
              readonly reroll: {
                readonly optional: true;
                readonly trigger: {
                  readonly kind: "d20TestRollIs";
                  readonly dieFace: 1;
                };
                readonly reroll: {
                  readonly kind: "triggeringD20";
                  readonly use: "newRoll";
                };
              };
            }
          | {
              readonly kind: "passiveSavingThrowRollMode";
              readonly savingThrow:
                | {
                    readonly mode: "advantage";
                    readonly scope: {
                      readonly kind: "savingThrowAbilities";
                      readonly abilities: readonly [
                        "cha" | "con" | "dex" | "int" | "str" | "wis",
                        ...("cha" | "con" | "dex" | "int" | "str" | "wis")[],
                      ];
                    };
                  }
                | {
                    readonly mode: "advantage";
                    readonly scope: {
                      readonly kind: "savingThrowAbility";
                      readonly ability: "dex";
                      readonly suppressedByCondition: "incapacitated";
                    };
                  }
                | {
                    readonly mode: "advantage";
                    readonly scope: {
                      readonly kind: "condition";
                      readonly condition: "charmed" | "frightened" | "poisoned";
                    };
                  };
            }
          | {
              readonly kind: "passiveAbilityCheckRollMode";
              readonly abilityCheck: {
                readonly mode: "advantage";
                readonly scope: {
                  readonly kind: "endingCondition";
                  readonly condition: "grappled";
                };
              };
            }
          | {
              readonly kind: "passiveSpeedBonus";
              readonly speed: {
                readonly deltaFeet: number &
                  import("effect/Brand").Brand<"MovementDeltaFeet">;
                readonly condition:
                  | {
                      readonly kind: "notWearingArmor";
                      readonly categories: readonly ["heavy"];
                    }
                  | {
                      readonly kind: "unarmoredUnshielded";
                    };
              };
            }
          | {
              readonly kind: "passiveSpeedKindGrants";
              readonly speedKindGrants: {
                readonly speed?: {
                  readonly deltaFeet: number &
                    import("effect/Brand").Brand<"MovementDeltaFeet">;
                  readonly condition:
                    | {
                        readonly kind: "notWearingArmor";
                        readonly categories: readonly ["heavy"];
                      }
                    | {
                        readonly kind: "unarmoredUnshielded";
                      };
                };
                readonly grants: readonly [
                  {
                    readonly speedKind: "climb" | "swim";
                    readonly feet: {
                      readonly kind: "walkSpeed";
                    };
                  },
                  ...{
                    readonly speedKind: "climb" | "swim";
                    readonly feet: {
                      readonly kind: "walkSpeed";
                    };
                  }[],
                ];
              };
            }
          | {
              readonly kind: "acrobaticMovement";
              readonly acrobaticMovement: {
                readonly condition: {
                  readonly kind: "unarmoredUnshielded";
                };
                readonly timing: "onYourTurn";
                readonly paths: readonly [
                  {
                    readonly kind: "verticalSurface";
                    readonly path: "alongVerticalSurface";
                    readonly withoutFallingDuringMovement: true;
                  },
                  {
                    readonly kind: "liquid";
                    readonly path: "acrossLiquid";
                    readonly withoutFallingDuringMovement: true;
                  },
                ];
              };
            }
          | {
              readonly kind: "d20TestDieMinimum";
              readonly dieMinimum: {
                readonly appliesTo: "abilityCheckUsingOwnProficiency";
                readonly minimumDieFace: 10;
              };
            }
          | {
              readonly kind: "monkFocusBattleOptions";
              readonly effectSaveDc: {
                readonly kind: "classFeatureAbilitySaveDc";
                readonly base: 8;
                readonly ability: "wis";
                readonly includesProficiencyBonus: true;
              };
              readonly flurryOfBlows: {
                readonly focusPointCost: 1;
                readonly strikeCount: 2;
                readonly displayName?: never;
              };
              readonly patientDefense: {
                readonly freeAction: "disengage";
                readonly focusPointCost: 1;
                readonly focusActions: readonly ["disengage", "dodge"];
                readonly displayName?: never;
              };
              readonly stepOfTheWind: {
                readonly freeAction: "dash";
                readonly focusPointCost: 1;
                readonly focusActions: readonly ["disengage", "dash"];
                readonly jumpDistanceMultiplier: {
                  readonly multiplier: 2;
                  readonly expires: "endOfTurn";
                };
                readonly displayName?: never;
              };
            }
          | {
              readonly kind: "creatureSpaceMovementPermission";
              readonly permission: {
                readonly moveThrough: {
                  readonly kind: "occupiedCreatureSpace";
                  readonly creatureSizeRelationToSelf: "larger";
                };
                readonly canStopInOccupiedSpace: false;
              };
            }
          | {
              readonly kind: "hideActionObscurementPermission";
              readonly permission: {
                readonly allowedObscurement: {
                  readonly kind: "obscuredOnlyByCreature";
                  readonly creatureSizeRelationToSelf: "atLeastOneSizeLarger";
                };
              };
            }
          | {
              readonly kind: "weaponDamageDiceRollChoice";
              readonly damageDiceChoice: {
                readonly optional: true;
                readonly usageLimit: "oncePerTurn";
                readonly diceScope: "weaponDamageDice";
                readonly choose: "eitherRoll";
              };
            }
          | {
              readonly kind: "attackDamageDieFloor";
              readonly damageDieFloor: {
                readonly optional: true;
                readonly trigger: "attackDamageRoll";
                readonly attackWeapon: {
                  readonly kind: "meleeWeaponHeldWithTwoHands";
                  readonly propertyGate: "twoHandedOrVersatile";
                };
                readonly dieScope: "attackDamageDice";
                readonly minimumResult: 3;
              };
            }
          | {
              readonly kind: "lightExtraAttackDamageAbilityModifier";
              readonly damageAbilityModifier: {
                readonly optional: true;
                readonly trigger: "lightPropertyExtraAttackDamageRoll";
                readonly attackWeapon: {
                  readonly kind: "weaponWithLightProperty";
                };
                readonly modifierSource: "attackAbilityModifier";
                readonly appliesWhen: "notAlreadyAddingAbilityModifier";
              };
            }
          | {
              readonly kind: "martialArtsAttackProjection";
              readonly classLevel: number &
                import("effect/Brand").Brand<"ClassLevel">;
              readonly martialArts: {
                readonly condition: {
                  readonly kind: "unarmoredUnshieldedOnlyMonkWeapons";
                };
                readonly bonusActionAttack: {
                  readonly kind: "unarmedStrike";
                };
                readonly damageReplacement: {
                  readonly scope: "unarmedOrMonkWeapon";
                  readonly dice: 1;
                  readonly dieSize: 6 | 8 | 10 | 12;
                };
                readonly abilitySubstitution: {
                  readonly use: "dex";
                  readonly replaces: "str";
                  readonly on: readonly [
                    "attackRoll",
                    "damageRoll",
                    "unarmedStrikeSaveDc",
                  ];
                };
              };
            }
          | {
              readonly kind: "bardicInspirationGrant";
              readonly rangeFeet: number &
                import("effect/Brand").Brand<"MovementFeet">;
              readonly dieSize: 4 | 6 | 8 | 10 | 12;
              readonly durationTicks: number &
                import("effect/Brand").Brand<"ElapsedTimeTicks">;
              readonly spends: {
                readonly resourcePoolRef: string &
                  import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
                readonly amount: 1;
                readonly resourceUnitId?: never;
              };
            }
          | {
              readonly kind: "druidWildShapeKnownForm";
              readonly classLevel: number &
                import("effect/Brand").Brand<"ClassLevel">;
              readonly knownFormRoster: {
                readonly creatureType:
                  | "aberration"
                  | "beast"
                  | "celestial"
                  | "construct"
                  | "dragon"
                  | "elemental"
                  | "fey"
                  | "fiend"
                  | "giant"
                  | "humanoid"
                  | "monstrosity"
                  | "ooze"
                  | "plant"
                  | "undead";
                readonly count: number;
                readonly maxChallengeRating: number;
                readonly flySpeed: "allowed" | "forbidden";
              };
            }
          | {
              readonly kind: "attackActionAttackCountScaling";
              readonly additionalAttacks: 1 | 2 | 3;
            }
          | {
              readonly kind: "zeroHitPointReplacement";
              readonly optional: true;
              readonly trigger: "reducedToZeroHitPointsNotKilledOutright";
              readonly replacementHp: 1;
              readonly resetCadence: "longRest";
            }
          | {
              readonly kind: "bonusActionDashTemporaryHitPoints";
              readonly dashTemporaryHitPoints: {
                readonly activationCost: {
                  readonly kind: "bonusAction";
                  readonly action: "dash";
                };
                readonly temporaryHitPoints: {
                  readonly amount: {
                    readonly kind: "proficiencyBonus";
                  };
                };
                readonly resource: {
                  readonly cap: {
                    readonly kind: "proficiencyBonus";
                  };
                  readonly resetCadence: "shortOrLongRest";
                };
              };
            }
          | {
              readonly kind: "d20TestFeatureDie";
              readonly d20Test: {
                readonly offeredOn: "anyD20Test" | "failedD20Test";
                readonly tests: readonly [
                  "abilityCheck" | "savingThrow",
                  ...("abilityCheck" | "savingThrow")[],
                ];
                readonly bonus: {
                  readonly dice: 1;
                  readonly dieSize: 10;
                };
                readonly spends: {
                  readonly resourcePoolRef: string &
                    import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
                  readonly resourceUnitId?: never;
                };
                readonly refundSpendOnStillFailed: boolean;
              };
            }
          | {
              readonly kind: "failedSavingThrowReroll";
              readonly savingThrow: {
                readonly trigger: "failedSavingThrow";
                readonly reroll: {
                  readonly use: "newRoll";
                  readonly bonus: {
                    readonly kind: "classLevel";
                    readonly className: "fighter";
                    readonly level: number &
                      import("effect/Brand").Brand<"ClassLevel">;
                  };
                };
                readonly spends: {
                  readonly resourcePoolRef: string &
                    import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
                  readonly amount: 1;
                  readonly resourceUnitId?: never;
                };
              };
            }
          | {
              readonly kind: "spellSlotHealingModifier";
              readonly healingModifier: {
                readonly trigger: {
                  readonly kind: "casterSpellSlotRestoresHitPoints";
                  readonly timing: "turnSpellIsCast";
                };
                readonly appliesTo: "eachCreatureHealedBySpell";
                readonly bonus: {
                  readonly kind: "flatPlusSpellSlotLevel";
                  readonly flat: 2;
                };
              };
            }
          | {
              readonly kind: "spellSlotHealingCasterRecovery";
              readonly flatHealing: 2;
            }
          | {
              readonly kind: "magicActionHealingPool";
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
              readonly healingPool: {
                readonly activationCost: {
                  readonly kind: "standardAction";
                  readonly action: "magic";
                };
                readonly spends: {
                  readonly resourcePoolRef: string &
                    import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
                  readonly amount: 1;
                  readonly resourceUnitId?: never;
                };
                readonly rangeFeet: number &
                  import("effect/Brand").Brand<"MovementFeet">;
                readonly targetSelection: {
                  readonly mode: "anyNumber";
                  readonly targetKinds: readonly ["creature"];
                  readonly stateFilter: readonly ["bloodied"];
                  readonly includesSelf: true;
                };
                readonly pool: {
                  readonly kind: "classLevelMultiplier";
                  readonly multiplier: 5;
                };
                readonly perTargetCap: "halfHitPointMaximum";
              };
            }
          | {
              readonly kind: "magicActionAreaSaveDamageHealing";
              readonly damageHealing: {
                readonly activationCost: {
                  readonly kind: "standardAction";
                  readonly action: "magic";
                };
                readonly spends: {
                  readonly resourcePoolRef: string &
                    import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
                  readonly amount: 1;
                  readonly resourceUnitId?: never;
                };
                readonly area: {
                  readonly origin: {
                    readonly kind: "pointWithinRange";
                    readonly rangeFeet: number &
                      import("effect/Brand").Brand<"MovementFeet">;
                  };
                  readonly shape: {
                    readonly kind: "sphere";
                    readonly radiusFeet: number &
                      import("effect/Brand").Brand<"MovementFeet">;
                  };
                };
                readonly save: {
                  readonly ability: "con";
                  readonly dc: "classSpellcastingSpellSaveDc";
                };
                readonly damage: {
                  readonly targetSelection: "creaturesOfYourChoiceInArea";
                  readonly amount: {
                    readonly kind: "fixed";
                    readonly expr: {
                      readonly dice: 2 | 3 | 4;
                      readonly dieSize: 6;
                    };
                  };
                  readonly damageType: "necrotic";
                  readonly onSuccess: "halfDamage";
                };
                readonly healing: {
                  readonly targetSelection: "oneCreatureOfYourChoiceInArea";
                  readonly amount: {
                    readonly kind: "fixed";
                    readonly expr: {
                      readonly dice: 2 | 3 | 4;
                      readonly dieSize: 6;
                    };
                  };
                };
              };
            }
          | {
              readonly kind: "magicActionSaveGatedCondition";
              readonly condition: {
                readonly activationCost: {
                  readonly kind: "standardAction";
                  readonly action: "magic";
                };
                readonly spends: {
                  readonly resourcePoolRef: string &
                    import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
                  readonly amount: 1;
                  readonly resourceUnitId?: never;
                };
                readonly targetSelection:
                  | {
                      readonly kind: "visibleCreaturesWithinRange";
                      readonly rangeFeet: number &
                        import("effect/Brand").Brand<"MovementFeet">;
                      readonly count: {
                        readonly kind: "abilityModifier";
                        readonly ability: "cha";
                        readonly minimum: 1;
                      };
                    }
                  | {
                      readonly kind: "chosenCreaturesOfTypeWithinRange";
                      readonly rangeFeet: number &
                        import("effect/Brand").Brand<"MovementFeet">;
                      readonly creatureTypes: readonly [
                        (
                          | "aberration"
                          | "beast"
                          | "celestial"
                          | "construct"
                          | "dragon"
                          | "elemental"
                          | "fey"
                          | "fiend"
                          | "giant"
                          | "humanoid"
                          | "monstrosity"
                          | "ooze"
                          | "plant"
                          | "undead"
                        ),
                        ...(
                          | "aberration"
                          | "beast"
                          | "celestial"
                          | "construct"
                          | "dragon"
                          | "elemental"
                          | "fey"
                          | "fiend"
                          | "giant"
                          | "humanoid"
                          | "monstrosity"
                          | "ooze"
                          | "plant"
                          | "undead"
                        )[],
                      ];
                    };
                readonly save: {
                  readonly ability: "wis";
                  readonly dc: "classSpellcastingSpellSaveDc";
                };
                readonly onFail:
                  | {
                      readonly kind: "frightenedOneOfMoveActionOrBonusAction";
                      readonly durationTicks: number &
                        import("effect/Brand").Brand<"ElapsedTimeTicks">;
                      readonly conditions: readonly ["frightened"];
                    }
                  | {
                      readonly kind: "frightenedIncapacitatedMovingAway";
                      readonly durationTicks: number &
                        import("effect/Brand").Brand<"ElapsedTimeTicks">;
                      readonly conditions: readonly [
                        "frightened",
                        "incapacitated",
                      ];
                    };
              };
            }
          | {
              readonly kind: "enemyZeroHitPointTemporaryHitPoints";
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
              readonly temporaryHitPoints: {
                readonly trigger: {
                  readonly kind: "enemyReducedToZeroHitPoints";
                  readonly bySelf: true;
                  readonly byOtherWithinFeet: number &
                    import("effect/Brand").Brand<"MovementFeet">;
                };
                readonly amount: {
                  readonly kind: "abilityModifierPlusClassLevel";
                  readonly ability: "cha";
                  readonly minimum: 1;
                };
              };
            }
          | {
              readonly kind: "bonusActionDelegatedStandardActions";
              readonly actionEconomy: {
                readonly activationCost: {
                  readonly kind: "bonusAction";
                };
                readonly sleightOfHand: {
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
                readonly objectUse: {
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
                readonly kind: "bonusActionDelegatedStandardActions";
              };
            }
          | {
              readonly kind: "remarkableAthlete";
              readonly remarkableAthlete: {
                readonly abilityCheck: {
                  readonly kind: "rollAdvantage";
                  readonly ability: "str";
                  readonly skill: "athletics";
                };
                readonly criticalHitMovement: {
                  readonly trigger: "scoreCriticalHit";
                  readonly timing: "immediatelyAfterTrigger";
                  readonly distance: {
                    readonly kind: "halfSpeed";
                  };
                  readonly opportunityAttacks: "doesNotProvoke";
                };
              };
            }
          | {
              readonly kind: "openHandTechnique";
              readonly technique: {
                readonly trigger: {
                  readonly on:
                    | "attackDamageDealt"
                    | "attackHit"
                    | "attackMade"
                    | "attackMissed"
                    | "criticalHit";
                  readonly filter: {
                    readonly anyOf: readonly [
                      (
                        | {
                            readonly attackRange?: "melee" | "ranged";
                            readonly target?: "creature" | "object";
                            readonly attackAbility?:
                              | "cha"
                              | "con"
                              | "dex"
                              | "int"
                              | "str"
                              | "wis";
                            readonly turn?: "anotherTurn" | "attackersTurn";
                            readonly grantedBy?:
                              | "additionalWeaponAttack"
                              | "attackAction"
                              | "companionAttack"
                              | "flurryOfBlows"
                              | "lightWeaponExtraAttack"
                              | "martialArtsBonusUnarmedStrike"
                              | "opportunityAttack"
                              | "readiedAttack"
                              | "retaliationAttack"
                              | "spell";
                            readonly attackSource?: "weapon";
                            readonly weaponMastery?: "none" | "usable";
                            readonly weaponCategory?: "martial" | "simple";
                            readonly weaponUsage?: "melee" | "ranged";
                            readonly weaponProperties?: readonly [
                              (
                                | "ammunition"
                                | "finesse"
                                | "heavy"
                                | "light"
                                | "loading"
                                | "reach"
                                | "thrown"
                                | "twoHanded"
                                | "versatile"
                              ),
                              ...(
                                | "ammunition"
                                | "finesse"
                                | "heavy"
                                | "light"
                                | "loading"
                                | "reach"
                                | "thrown"
                                | "twoHanded"
                                | "versatile"
                              )[],
                            ];
                          }
                        | {
                            readonly attackRange?: "melee" | "ranged";
                            readonly target?: "creature" | "object";
                            readonly attackAbility?:
                              | "cha"
                              | "con"
                              | "dex"
                              | "int"
                              | "str"
                              | "wis";
                            readonly turn?: "anotherTurn" | "attackersTurn";
                            readonly grantedBy?:
                              | "additionalWeaponAttack"
                              | "attackAction"
                              | "companionAttack"
                              | "flurryOfBlows"
                              | "lightWeaponExtraAttack"
                              | "martialArtsBonusUnarmedStrike"
                              | "opportunityAttack"
                              | "readiedAttack"
                              | "retaliationAttack"
                              | "spell";
                            readonly attackSource:
                              | "unarmedStrike"
                              | "wildShapeFormAttack";
                            readonly weaponMastery?: "none";
                            readonly weaponCategory?: never;
                            readonly weaponUsage?: never;
                            readonly weaponProperties?: never;
                          }
                      ),
                      ...(
                        | {
                            readonly attackRange?: "melee" | "ranged";
                            readonly target?: "creature" | "object";
                            readonly attackAbility?:
                              | "cha"
                              | "con"
                              | "dex"
                              | "int"
                              | "str"
                              | "wis";
                            readonly turn?: "anotherTurn" | "attackersTurn";
                            readonly grantedBy?:
                              | "additionalWeaponAttack"
                              | "attackAction"
                              | "companionAttack"
                              | "flurryOfBlows"
                              | "lightWeaponExtraAttack"
                              | "martialArtsBonusUnarmedStrike"
                              | "opportunityAttack"
                              | "readiedAttack"
                              | "retaliationAttack"
                              | "spell";
                            readonly attackSource?: "weapon";
                            readonly weaponMastery?: "none" | "usable";
                            readonly weaponCategory?: "martial" | "simple";
                            readonly weaponUsage?: "melee" | "ranged";
                            readonly weaponProperties?: readonly [
                              (
                                | "ammunition"
                                | "finesse"
                                | "heavy"
                                | "light"
                                | "loading"
                                | "reach"
                                | "thrown"
                                | "twoHanded"
                                | "versatile"
                              ),
                              ...(
                                | "ammunition"
                                | "finesse"
                                | "heavy"
                                | "light"
                                | "loading"
                                | "reach"
                                | "thrown"
                                | "twoHanded"
                                | "versatile"
                              )[],
                            ];
                          }
                        | {
                            readonly attackRange?: "melee" | "ranged";
                            readonly target?: "creature" | "object";
                            readonly attackAbility?:
                              | "cha"
                              | "con"
                              | "dex"
                              | "int"
                              | "str"
                              | "wis";
                            readonly turn?: "anotherTurn" | "attackersTurn";
                            readonly grantedBy?:
                              | "additionalWeaponAttack"
                              | "attackAction"
                              | "companionAttack"
                              | "flurryOfBlows"
                              | "lightWeaponExtraAttack"
                              | "martialArtsBonusUnarmedStrike"
                              | "opportunityAttack"
                              | "readiedAttack"
                              | "retaliationAttack"
                              | "spell";
                            readonly attackSource:
                              | "unarmedStrike"
                              | "wildShapeFormAttack";
                            readonly weaponMastery?: "none";
                            readonly weaponCategory?: never;
                            readonly weaponUsage?: never;
                            readonly weaponProperties?: never;
                          }
                      )[],
                    ];
                  };
                };
                readonly optional: true;
                readonly effectSaveDc: {
                  readonly kind: "classFeatureAbilitySaveDc";
                  readonly base: 8;
                  readonly ability: "wis";
                };
                readonly effects: {
                  readonly denyOpportunityAttacks: {
                    readonly kind: "denyOpportunityAttacks";
                    readonly expires: "startOfTargetNextTurn";
                  };
                  readonly pushAwayOnFailedSave: {
                    readonly kind: "pushAwayOnFailedSave";
                    readonly save: {
                      readonly ability: "str";
                    };
                    readonly distanceFeet: number &
                      import("effect/Brand").Brand<"MovementFeet">;
                  };
                  readonly applyConditionOnFailedSave: {
                    readonly kind: "applyConditionOnFailedSave";
                    readonly save: {
                      readonly ability: "dex";
                    };
                    readonly condition: "prone";
                  };
                };
              };
            }
          | {
              readonly kind: "stunningStrike";
              readonly stunningStrike: {
                readonly trigger: {
                  readonly on:
                    | "attackDamageDealt"
                    | "attackHit"
                    | "attackMade"
                    | "attackMissed"
                    | "criticalHit";
                  readonly filter: {
                    readonly anyOf: readonly [
                      (
                        | {
                            readonly attackRange?: "melee" | "ranged";
                            readonly target?: "creature" | "object";
                            readonly attackAbility?:
                              | "cha"
                              | "con"
                              | "dex"
                              | "int"
                              | "str"
                              | "wis";
                            readonly turn?: "anotherTurn" | "attackersTurn";
                            readonly grantedBy?:
                              | "additionalWeaponAttack"
                              | "attackAction"
                              | "companionAttack"
                              | "flurryOfBlows"
                              | "lightWeaponExtraAttack"
                              | "martialArtsBonusUnarmedStrike"
                              | "opportunityAttack"
                              | "readiedAttack"
                              | "retaliationAttack"
                              | "spell";
                            readonly attackSource?: "weapon";
                            readonly weaponMastery?: "none" | "usable";
                            readonly weaponCategory?: "martial" | "simple";
                            readonly weaponUsage?: "melee" | "ranged";
                            readonly weaponProperties?: readonly [
                              (
                                | "ammunition"
                                | "finesse"
                                | "heavy"
                                | "light"
                                | "loading"
                                | "reach"
                                | "thrown"
                                | "twoHanded"
                                | "versatile"
                              ),
                              ...(
                                | "ammunition"
                                | "finesse"
                                | "heavy"
                                | "light"
                                | "loading"
                                | "reach"
                                | "thrown"
                                | "twoHanded"
                                | "versatile"
                              )[],
                            ];
                          }
                        | {
                            readonly attackRange?: "melee" | "ranged";
                            readonly target?: "creature" | "object";
                            readonly attackAbility?:
                              | "cha"
                              | "con"
                              | "dex"
                              | "int"
                              | "str"
                              | "wis";
                            readonly turn?: "anotherTurn" | "attackersTurn";
                            readonly grantedBy?:
                              | "additionalWeaponAttack"
                              | "attackAction"
                              | "companionAttack"
                              | "flurryOfBlows"
                              | "lightWeaponExtraAttack"
                              | "martialArtsBonusUnarmedStrike"
                              | "opportunityAttack"
                              | "readiedAttack"
                              | "retaliationAttack"
                              | "spell";
                            readonly attackSource:
                              | "unarmedStrike"
                              | "wildShapeFormAttack";
                            readonly weaponMastery?: "none";
                            readonly weaponCategory?: never;
                            readonly weaponUsage?: never;
                            readonly weaponProperties?: never;
                          }
                      ),
                      ...(
                        | {
                            readonly attackRange?: "melee" | "ranged";
                            readonly target?: "creature" | "object";
                            readonly attackAbility?:
                              | "cha"
                              | "con"
                              | "dex"
                              | "int"
                              | "str"
                              | "wis";
                            readonly turn?: "anotherTurn" | "attackersTurn";
                            readonly grantedBy?:
                              | "additionalWeaponAttack"
                              | "attackAction"
                              | "companionAttack"
                              | "flurryOfBlows"
                              | "lightWeaponExtraAttack"
                              | "martialArtsBonusUnarmedStrike"
                              | "opportunityAttack"
                              | "readiedAttack"
                              | "retaliationAttack"
                              | "spell";
                            readonly attackSource?: "weapon";
                            readonly weaponMastery?: "none" | "usable";
                            readonly weaponCategory?: "martial" | "simple";
                            readonly weaponUsage?: "melee" | "ranged";
                            readonly weaponProperties?: readonly [
                              (
                                | "ammunition"
                                | "finesse"
                                | "heavy"
                                | "light"
                                | "loading"
                                | "reach"
                                | "thrown"
                                | "twoHanded"
                                | "versatile"
                              ),
                              ...(
                                | "ammunition"
                                | "finesse"
                                | "heavy"
                                | "light"
                                | "loading"
                                | "reach"
                                | "thrown"
                                | "twoHanded"
                                | "versatile"
                              )[],
                            ];
                          }
                        | {
                            readonly attackRange?: "melee" | "ranged";
                            readonly target?: "creature" | "object";
                            readonly attackAbility?:
                              | "cha"
                              | "con"
                              | "dex"
                              | "int"
                              | "str"
                              | "wis";
                            readonly turn?: "anotherTurn" | "attackersTurn";
                            readonly grantedBy?:
                              | "additionalWeaponAttack"
                              | "attackAction"
                              | "companionAttack"
                              | "flurryOfBlows"
                              | "lightWeaponExtraAttack"
                              | "martialArtsBonusUnarmedStrike"
                              | "opportunityAttack"
                              | "readiedAttack"
                              | "retaliationAttack"
                              | "spell";
                            readonly attackSource:
                              | "unarmedStrike"
                              | "wildShapeFormAttack";
                            readonly weaponMastery?: "none";
                            readonly weaponCategory?: never;
                            readonly weaponUsage?: never;
                            readonly weaponProperties?: never;
                          }
                      )[],
                    ];
                  };
                };
                readonly usageLimit: "oncePerTurn";
                readonly optional: true;
                readonly spends: {
                  readonly resourcePoolRef: string &
                    import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
                  readonly amount: 1;
                  readonly resourceUnitId?: never;
                };
                readonly savingThrow: {
                  readonly ability: "con";
                };
                readonly onFail: {
                  readonly kind: "applyCondition";
                  readonly condition: "stunned";
                  readonly expires: "startOfSourceNextTurn";
                };
                readonly onSuccess: {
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
              readonly kind: "paladinSacredWeapon";
              readonly sacredWeapon: {
                readonly activationCost: {
                  readonly kind: "standardAction";
                  readonly action: "attack";
                };
                readonly spends: {
                  readonly resourcePoolRef: string &
                    import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
                  readonly amount: 1;
                  readonly resourceUnitId?: never;
                };
                readonly target: "heldMeleeWeapon";
                readonly duration: {
                  readonly amount: 10;
                  readonly unit: "minute";
                  readonly endsOn: readonly [
                    "useFeatureAgain",
                    "dismissNoAction",
                    "notCarryingWeapon",
                  ];
                };
                readonly attackRollBonus: {
                  readonly kind: "abilityModifier";
                  readonly ability: "cha";
                  readonly minimum: 1;
                  readonly appliesTo: "imbuedWeaponAttackRolls";
                };
                readonly hitDamageTypeChoice: readonly ["normal", "radiant"];
                readonly light: {
                  readonly brightRadiusFeet: number &
                    import("effect/Brand").Brand<"MovementFeet">;
                  readonly dimAdditionalFeet: number &
                    import("effect/Brand").Brand<"MovementFeet">;
                };
              };
            }
          | {
              readonly kind: "rogueSteadyAim";
              readonly steadyAim: {
                readonly activationCost: {
                  readonly kind: "bonusAction";
                };
                readonly precondition: "noMovementThisTurn";
                readonly attackRoll: {
                  readonly mode: "advantage";
                  readonly appliesTo: "nextAttackRollCurrentTurn";
                };
                readonly speed: {
                  readonly kind: "setToZero";
                  readonly until: "endOfCurrentTurn";
                };
              };
            }
          | {
              readonly kind: "potentCantrip";
              readonly potentCantrip: {
                readonly triggers: readonly [
                  {
                    readonly on: "attackMissed" | "savingThrowSucceeded";
                    readonly filter: {
                      readonly spellLevel?:
                        | 0
                        | 1
                        | 2
                        | 3
                        | 4
                        | 5
                        | 6
                        | 7
                        | 8
                        | 9;
                      readonly target?: "creature" | "object";
                    };
                  },
                  ...{
                    readonly on: "attackMissed" | "savingThrowSucceeded";
                    readonly filter: {
                      readonly spellLevel?:
                        | 0
                        | 1
                        | 2
                        | 3
                        | 4
                        | 5
                        | 6
                        | 7
                        | 8
                        | 9;
                      readonly target?: "creature" | "object";
                    };
                  }[],
                ];
                readonly damage: "halfSpellDamageIfAny";
                readonly additionalEffect: "none";
              };
            }
          | {
              readonly kind: "classCantripDamageModifier";
              readonly classCantripDamageModifier: {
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
                readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
                readonly improvement?:
                  | {
                      readonly kind: "rangeIncrease";
                      readonly atClassLevel: number &
                        import("effect/Brand").Brand<"CharacterClassLevel">;
                      readonly minimumRangeFeet: 10;
                      readonly rangeIncreaseFeet: 300;
                    }
                  | {
                      readonly kind: "damageTemporaryHitPoints";
                      readonly atClassLevel: number &
                        import("effect/Brand").Brand<"CharacterClassLevel">;
                      readonly recipientRangeFeet: 60;
                      readonly abilityModifierMultiplier: 2;
                    };
              };
            }
          | {
              readonly kind: "grappler";
              readonly grappler: {
                readonly punchAndGrab: {
                  readonly trigger: "attackActionUnarmedStrikeHitOnTurn";
                  readonly options: readonly ["damage", "grapple"];
                  readonly usageLimit: "oncePerTurn";
                };
                readonly attackAdvantage: {
                  readonly mode: "advantage";
                  readonly target: "creatureGrappledByYou";
                };
                readonly fastWrestler: {
                  readonly movementCost: "noExtraGrappleDragCost";
                  readonly targetSize: "yourSizeOrSmaller";
                };
              };
            }
          | {
              readonly kind: "retaliationReactionAttack";
              readonly retaliation: {
                readonly trigger: {
                  readonly kind: "takesDamageFromCreature";
                  readonly rangeFeet: number &
                    import("effect/Brand").Brand<"MovementFeet">;
                  readonly requiresVisibleSource: boolean;
                };
                readonly response: {
                  readonly kind: "oneMeleeWeaponOrUnarmedStrikeAgainstDamageSource";
                  readonly actionCost: "reaction";
                };
              };
            };
      };
    }
  | {
      procedureRef: string &
        import("effect/Brand").Brand<"BattleProcedureExecutionRef">;
      procedure: {
        kind: "unitSupportProfile";
        source: import("./character-execution-vocabulary.ts").CharacterUnitProcedureSource;
        execution:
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
              readonly kind: "passiveRangedAttackRollBonus";
              readonly attackRoll: {
                readonly bonus: 2;
                readonly weaponFilter: {
                  readonly kind: "weaponCategory";
                  readonly category: "ranged";
                };
              };
            }
          | {
              readonly kind: "initiativeProficiencyAndSwap";
              readonly initiative: {
                readonly initiativeRollBonus: {
                  readonly amount: {
                    readonly kind: "proficiencyBonus";
                  };
                };
                readonly swap: {
                  readonly timing: "immediatelyAfterInitiativeRoll";
                  readonly ally: "willingAllySameCombat";
                  readonly prohibitedByCondition: "incapacitated";
                };
              };
            }
          | {
              readonly kind: "attackRollMissToHitReplacement";
              readonly replacement: {
                readonly optional: true;
                readonly trigger: "missWithAttackRoll";
                readonly effect: "replaceMissWithHit";
                readonly resetCadence: "startOfNextTurn";
              };
            }
          | {
              readonly kind: "attackActionAreaSaveDamageReplacement";
              readonly breath: {
                readonly activationCost: {
                  readonly kind: "replaceAttack";
                };
                readonly resource: {
                  readonly cap: {
                    readonly kind: "proficiencyBonus";
                  };
                  readonly resetCadence: "longRest";
                };
                readonly area: {
                  readonly origin: {
                    readonly kind: "self";
                  };
                  readonly shapeChoice: readonly [
                    {
                      readonly kind: "cone";
                      readonly lengthFeet: number &
                        import("effect/Brand").Brand<"MovementFeet">;
                    },
                    {
                      readonly kind: "line";
                      readonly lengthFeet: number &
                        import("effect/Brand").Brand<"MovementFeet">;
                      readonly widthFeet: number &
                        import("effect/Brand").Brand<"MovementFeet">;
                    },
                  ];
                };
                readonly save: {
                  readonly ability: "dex";
                  readonly dc: {
                    readonly kind: "innate";
                    readonly base: 8;
                    readonly ability: "con";
                  };
                };
                readonly damage: {
                  readonly damageType: {
                    readonly kind: "draconicAncestry";
                    readonly holeId: "species_dragonborn_draconic_ancestry_damage_type";
                    readonly value:
                      | "acid"
                      | "cold"
                      | "fire"
                      | "lightning"
                      | "poison";
                  };
                  readonly amount: {
                    readonly kind: "characterLevelDice";
                    readonly base: {
                      readonly dice: 1;
                      readonly dieSize: 10;
                    };
                    readonly tiers: readonly [
                      {
                        readonly atLevel: 5;
                        readonly dice: 2;
                      },
                      {
                        readonly atLevel: 11;
                        readonly dice: 3;
                      },
                      {
                        readonly atLevel: 17;
                        readonly dice: 4;
                      },
                    ];
                  };
                  readonly onSuccess: "halfDamage";
                };
              };
            }
          | {
              readonly kind: "d20TestNaturalOneReroll";
              readonly reroll: {
                readonly optional: true;
                readonly trigger: {
                  readonly kind: "d20TestRollIs";
                  readonly dieFace: 1;
                };
                readonly reroll: {
                  readonly kind: "triggeringD20";
                  readonly use: "newRoll";
                };
              };
            }
          | {
              readonly kind: "passiveSavingThrowRollMode";
              readonly savingThrow:
                | {
                    readonly mode: "advantage";
                    readonly scope: {
                      readonly kind: "savingThrowAbilities";
                      readonly abilities: readonly [
                        "cha" | "con" | "dex" | "int" | "str" | "wis",
                        ...("cha" | "con" | "dex" | "int" | "str" | "wis")[],
                      ];
                    };
                  }
                | {
                    readonly mode: "advantage";
                    readonly scope: {
                      readonly kind: "savingThrowAbility";
                      readonly ability: "dex";
                      readonly suppressedByCondition: "incapacitated";
                    };
                  }
                | {
                    readonly mode: "advantage";
                    readonly scope: {
                      readonly kind: "condition";
                      readonly condition: "charmed" | "frightened" | "poisoned";
                    };
                  };
            }
          | {
              readonly kind: "passiveAbilityCheckRollMode";
              readonly abilityCheck: {
                readonly mode: "advantage";
                readonly scope: {
                  readonly kind: "endingCondition";
                  readonly condition: "grappled";
                };
              };
            }
          | {
              readonly kind: "acrobaticMovement";
              readonly acrobaticMovement: {
                readonly condition: {
                  readonly kind: "unarmoredUnshielded";
                };
                readonly timing: "onYourTurn";
                readonly paths: readonly [
                  {
                    readonly kind: "verticalSurface";
                    readonly path: "alongVerticalSurface";
                    readonly withoutFallingDuringMovement: true;
                  },
                  {
                    readonly kind: "liquid";
                    readonly path: "acrossLiquid";
                    readonly withoutFallingDuringMovement: true;
                  },
                ];
              };
            }
          | {
              readonly kind: "d20TestDieMinimum";
              readonly dieMinimum: {
                readonly appliesTo: "abilityCheckUsingOwnProficiency";
                readonly minimumDieFace: 10;
              };
            }
          | {
              readonly kind: "monkFocusBattleOptions";
              readonly effectSaveDc: {
                readonly kind: "classFeatureAbilitySaveDc";
                readonly base: 8;
                readonly ability: "wis";
                readonly includesProficiencyBonus: true;
              };
              readonly flurryOfBlows: {
                readonly focusPointCost: 1;
                readonly strikeCount: 2;
                readonly displayName?: never;
              };
              readonly patientDefense: {
                readonly freeAction: "disengage";
                readonly focusPointCost: 1;
                readonly focusActions: readonly ["disengage", "dodge"];
                readonly displayName?: never;
              };
              readonly stepOfTheWind: {
                readonly freeAction: "dash";
                readonly focusPointCost: 1;
                readonly focusActions: readonly ["disengage", "dash"];
                readonly jumpDistanceMultiplier: {
                  readonly multiplier: 2;
                  readonly expires: "endOfTurn";
                };
                readonly displayName?: never;
              };
            }
          | {
              readonly kind: "creatureSpaceMovementPermission";
              readonly permission: {
                readonly moveThrough: {
                  readonly kind: "occupiedCreatureSpace";
                  readonly creatureSizeRelationToSelf: "larger";
                };
                readonly canStopInOccupiedSpace: false;
              };
            }
          | {
              readonly kind: "hideActionObscurementPermission";
              readonly permission: {
                readonly allowedObscurement: {
                  readonly kind: "obscuredOnlyByCreature";
                  readonly creatureSizeRelationToSelf: "atLeastOneSizeLarger";
                };
              };
            }
          | {
              readonly kind: "lightExtraAttackDamageAbilityModifier";
              readonly damageAbilityModifier: {
                readonly optional: true;
                readonly trigger: "lightPropertyExtraAttackDamageRoll";
                readonly attackWeapon: {
                  readonly kind: "weaponWithLightProperty";
                };
                readonly modifierSource: "attackAbilityModifier";
                readonly appliesWhen: "notAlreadyAddingAbilityModifier";
              };
            }
          | {
              readonly kind: "druidWildShapeKnownForm";
              readonly classLevel: number &
                import("effect/Brand").Brand<"ClassLevel">;
              readonly knownFormRoster: {
                readonly creatureType:
                  | "aberration"
                  | "beast"
                  | "celestial"
                  | "construct"
                  | "dragon"
                  | "elemental"
                  | "fey"
                  | "fiend"
                  | "giant"
                  | "humanoid"
                  | "monstrosity"
                  | "ooze"
                  | "plant"
                  | "undead";
                readonly count: number;
                readonly maxChallengeRating: number;
                readonly flySpeed: "allowed" | "forbidden";
              };
            }
          | {
              readonly kind: "attackActionAttackCountScaling";
              readonly additionalAttacks: 1 | 2 | 3;
            }
          | {
              readonly kind: "bonusActionDashTemporaryHitPoints";
              readonly dashTemporaryHitPoints: {
                readonly activationCost: {
                  readonly kind: "bonusAction";
                  readonly action: "dash";
                };
                readonly temporaryHitPoints: {
                  readonly amount: {
                    readonly kind: "proficiencyBonus";
                  };
                };
                readonly resource: {
                  readonly cap: {
                    readonly kind: "proficiencyBonus";
                  };
                  readonly resetCadence: "shortOrLongRest";
                };
              };
            }
          | {
              readonly kind: "d20TestFeatureDie";
              readonly d20Test: {
                readonly offeredOn: "anyD20Test" | "failedD20Test";
                readonly tests: readonly [
                  "abilityCheck" | "savingThrow",
                  ...("abilityCheck" | "savingThrow")[],
                ];
                readonly bonus: {
                  readonly dice: 1;
                  readonly dieSize: 10;
                };
                readonly spends: {
                  readonly resourcePoolRef: string &
                    import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
                  readonly resourceUnitId?: never;
                };
                readonly refundSpendOnStillFailed: boolean;
              };
            }
          | {
              readonly kind: "failedSavingThrowReroll";
              readonly savingThrow: {
                readonly trigger: "failedSavingThrow";
                readonly reroll: {
                  readonly use: "newRoll";
                  readonly bonus: {
                    readonly kind: "classLevel";
                    readonly className: "fighter";
                    readonly level: number &
                      import("effect/Brand").Brand<"ClassLevel">;
                  };
                };
                readonly spends: {
                  readonly resourcePoolRef: string &
                    import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
                  readonly amount: 1;
                  readonly resourceUnitId?: never;
                };
              };
            }
          | {
              readonly kind: "spellSlotHealingModifier";
              readonly healingModifier: {
                readonly trigger: {
                  readonly kind: "casterSpellSlotRestoresHitPoints";
                  readonly timing: "turnSpellIsCast";
                };
                readonly appliesTo: "eachCreatureHealedBySpell";
                readonly bonus: {
                  readonly kind: "flatPlusSpellSlotLevel";
                  readonly flat: 2;
                };
              };
            }
          | {
              readonly kind: "spellSlotHealingCasterRecovery";
              readonly flatHealing: 2;
            }
          | {
              readonly kind: "magicActionHealingPool";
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
              readonly healingPool: {
                readonly activationCost: {
                  readonly kind: "standardAction";
                  readonly action: "magic";
                };
                readonly spends: {
                  readonly resourcePoolRef: string &
                    import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
                  readonly amount: 1;
                  readonly resourceUnitId?: never;
                };
                readonly rangeFeet: number &
                  import("effect/Brand").Brand<"MovementFeet">;
                readonly targetSelection: {
                  readonly mode: "anyNumber";
                  readonly targetKinds: readonly ["creature"];
                  readonly stateFilter: readonly ["bloodied"];
                  readonly includesSelf: true;
                };
                readonly pool: {
                  readonly kind: "classLevelMultiplier";
                  readonly multiplier: 5;
                };
                readonly perTargetCap: "halfHitPointMaximum";
              };
            }
          | {
              readonly kind: "magicActionAreaSaveDamageHealing";
              readonly damageHealing: {
                readonly activationCost: {
                  readonly kind: "standardAction";
                  readonly action: "magic";
                };
                readonly spends: {
                  readonly resourcePoolRef: string &
                    import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
                  readonly amount: 1;
                  readonly resourceUnitId?: never;
                };
                readonly area: {
                  readonly origin: {
                    readonly kind: "pointWithinRange";
                    readonly rangeFeet: number &
                      import("effect/Brand").Brand<"MovementFeet">;
                  };
                  readonly shape: {
                    readonly kind: "sphere";
                    readonly radiusFeet: number &
                      import("effect/Brand").Brand<"MovementFeet">;
                  };
                };
                readonly save: {
                  readonly ability: "con";
                  readonly dc: "classSpellcastingSpellSaveDc";
                };
                readonly damage: {
                  readonly targetSelection: "creaturesOfYourChoiceInArea";
                  readonly amount: {
                    readonly kind: "fixed";
                    readonly expr: {
                      readonly dice: 2 | 3 | 4;
                      readonly dieSize: 6;
                    };
                  };
                  readonly damageType: "necrotic";
                  readonly onSuccess: "halfDamage";
                };
                readonly healing: {
                  readonly targetSelection: "oneCreatureOfYourChoiceInArea";
                  readonly amount: {
                    readonly kind: "fixed";
                    readonly expr: {
                      readonly dice: 2 | 3 | 4;
                      readonly dieSize: 6;
                    };
                  };
                };
              };
            }
          | {
              readonly kind: "magicActionSaveGatedCondition";
              readonly condition: {
                readonly activationCost: {
                  readonly kind: "standardAction";
                  readonly action: "magic";
                };
                readonly spends: {
                  readonly resourcePoolRef: string &
                    import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
                  readonly amount: 1;
                  readonly resourceUnitId?: never;
                };
                readonly targetSelection:
                  | {
                      readonly kind: "visibleCreaturesWithinRange";
                      readonly rangeFeet: number &
                        import("effect/Brand").Brand<"MovementFeet">;
                      readonly count: {
                        readonly kind: "abilityModifier";
                        readonly ability: "cha";
                        readonly minimum: 1;
                      };
                    }
                  | {
                      readonly kind: "chosenCreaturesOfTypeWithinRange";
                      readonly rangeFeet: number &
                        import("effect/Brand").Brand<"MovementFeet">;
                      readonly creatureTypes: readonly [
                        (
                          | "aberration"
                          | "beast"
                          | "celestial"
                          | "construct"
                          | "dragon"
                          | "elemental"
                          | "fey"
                          | "fiend"
                          | "giant"
                          | "humanoid"
                          | "monstrosity"
                          | "ooze"
                          | "plant"
                          | "undead"
                        ),
                        ...(
                          | "aberration"
                          | "beast"
                          | "celestial"
                          | "construct"
                          | "dragon"
                          | "elemental"
                          | "fey"
                          | "fiend"
                          | "giant"
                          | "humanoid"
                          | "monstrosity"
                          | "ooze"
                          | "plant"
                          | "undead"
                        )[],
                      ];
                    };
                readonly save: {
                  readonly ability: "wis";
                  readonly dc: "classSpellcastingSpellSaveDc";
                };
                readonly onFail:
                  | {
                      readonly kind: "frightenedOneOfMoveActionOrBonusAction";
                      readonly durationTicks: number &
                        import("effect/Brand").Brand<"ElapsedTimeTicks">;
                      readonly conditions: readonly ["frightened"];
                    }
                  | {
                      readonly kind: "frightenedIncapacitatedMovingAway";
                      readonly durationTicks: number &
                        import("effect/Brand").Brand<"ElapsedTimeTicks">;
                      readonly conditions: readonly [
                        "frightened",
                        "incapacitated",
                      ];
                    };
              };
            }
          | {
              readonly kind: "enemyZeroHitPointTemporaryHitPoints";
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
              readonly temporaryHitPoints: {
                readonly trigger: {
                  readonly kind: "enemyReducedToZeroHitPoints";
                  readonly bySelf: true;
                  readonly byOtherWithinFeet: number &
                    import("effect/Brand").Brand<"MovementFeet">;
                };
                readonly amount: {
                  readonly kind: "abilityModifierPlusClassLevel";
                  readonly ability: "cha";
                  readonly minimum: 1;
                };
              };
            }
          | {
              readonly kind: "remarkableAthlete";
              readonly remarkableAthlete: {
                readonly abilityCheck: {
                  readonly kind: "rollAdvantage";
                  readonly ability: "str";
                  readonly skill: "athletics";
                };
                readonly criticalHitMovement: {
                  readonly trigger: "scoreCriticalHit";
                  readonly timing: "immediatelyAfterTrigger";
                  readonly distance: {
                    readonly kind: "halfSpeed";
                  };
                  readonly opportunityAttacks: "doesNotProvoke";
                };
              };
            }
          | {
              readonly kind: "openHandTechnique";
              readonly technique: {
                readonly trigger: {
                  readonly on:
                    | "attackDamageDealt"
                    | "attackHit"
                    | "attackMade"
                    | "attackMissed"
                    | "criticalHit";
                  readonly filter: {
                    readonly anyOf: readonly [
                      (
                        | {
                            readonly attackRange?: "melee" | "ranged";
                            readonly target?: "creature" | "object";
                            readonly attackAbility?:
                              | "cha"
                              | "con"
                              | "dex"
                              | "int"
                              | "str"
                              | "wis";
                            readonly turn?: "anotherTurn" | "attackersTurn";
                            readonly grantedBy?:
                              | "additionalWeaponAttack"
                              | "attackAction"
                              | "companionAttack"
                              | "flurryOfBlows"
                              | "lightWeaponExtraAttack"
                              | "martialArtsBonusUnarmedStrike"
                              | "opportunityAttack"
                              | "readiedAttack"
                              | "retaliationAttack"
                              | "spell";
                            readonly attackSource?: "weapon";
                            readonly weaponMastery?: "none" | "usable";
                            readonly weaponCategory?: "martial" | "simple";
                            readonly weaponUsage?: "melee" | "ranged";
                            readonly weaponProperties?: readonly [
                              (
                                | "ammunition"
                                | "finesse"
                                | "heavy"
                                | "light"
                                | "loading"
                                | "reach"
                                | "thrown"
                                | "twoHanded"
                                | "versatile"
                              ),
                              ...(
                                | "ammunition"
                                | "finesse"
                                | "heavy"
                                | "light"
                                | "loading"
                                | "reach"
                                | "thrown"
                                | "twoHanded"
                                | "versatile"
                              )[],
                            ];
                          }
                        | {
                            readonly attackRange?: "melee" | "ranged";
                            readonly target?: "creature" | "object";
                            readonly attackAbility?:
                              | "cha"
                              | "con"
                              | "dex"
                              | "int"
                              | "str"
                              | "wis";
                            readonly turn?: "anotherTurn" | "attackersTurn";
                            readonly grantedBy?:
                              | "additionalWeaponAttack"
                              | "attackAction"
                              | "companionAttack"
                              | "flurryOfBlows"
                              | "lightWeaponExtraAttack"
                              | "martialArtsBonusUnarmedStrike"
                              | "opportunityAttack"
                              | "readiedAttack"
                              | "retaliationAttack"
                              | "spell";
                            readonly attackSource:
                              | "unarmedStrike"
                              | "wildShapeFormAttack";
                            readonly weaponMastery?: "none";
                            readonly weaponCategory?: never;
                            readonly weaponUsage?: never;
                            readonly weaponProperties?: never;
                          }
                      ),
                      ...(
                        | {
                            readonly attackRange?: "melee" | "ranged";
                            readonly target?: "creature" | "object";
                            readonly attackAbility?:
                              | "cha"
                              | "con"
                              | "dex"
                              | "int"
                              | "str"
                              | "wis";
                            readonly turn?: "anotherTurn" | "attackersTurn";
                            readonly grantedBy?:
                              | "additionalWeaponAttack"
                              | "attackAction"
                              | "companionAttack"
                              | "flurryOfBlows"
                              | "lightWeaponExtraAttack"
                              | "martialArtsBonusUnarmedStrike"
                              | "opportunityAttack"
                              | "readiedAttack"
                              | "retaliationAttack"
                              | "spell";
                            readonly attackSource?: "weapon";
                            readonly weaponMastery?: "none" | "usable";
                            readonly weaponCategory?: "martial" | "simple";
                            readonly weaponUsage?: "melee" | "ranged";
                            readonly weaponProperties?: readonly [
                              (
                                | "ammunition"
                                | "finesse"
                                | "heavy"
                                | "light"
                                | "loading"
                                | "reach"
                                | "thrown"
                                | "twoHanded"
                                | "versatile"
                              ),
                              ...(
                                | "ammunition"
                                | "finesse"
                                | "heavy"
                                | "light"
                                | "loading"
                                | "reach"
                                | "thrown"
                                | "twoHanded"
                                | "versatile"
                              )[],
                            ];
                          }
                        | {
                            readonly attackRange?: "melee" | "ranged";
                            readonly target?: "creature" | "object";
                            readonly attackAbility?:
                              | "cha"
                              | "con"
                              | "dex"
                              | "int"
                              | "str"
                              | "wis";
                            readonly turn?: "anotherTurn" | "attackersTurn";
                            readonly grantedBy?:
                              | "additionalWeaponAttack"
                              | "attackAction"
                              | "companionAttack"
                              | "flurryOfBlows"
                              | "lightWeaponExtraAttack"
                              | "martialArtsBonusUnarmedStrike"
                              | "opportunityAttack"
                              | "readiedAttack"
                              | "retaliationAttack"
                              | "spell";
                            readonly attackSource:
                              | "unarmedStrike"
                              | "wildShapeFormAttack";
                            readonly weaponMastery?: "none";
                            readonly weaponCategory?: never;
                            readonly weaponUsage?: never;
                            readonly weaponProperties?: never;
                          }
                      )[],
                    ];
                  };
                };
                readonly optional: true;
                readonly effectSaveDc: {
                  readonly kind: "classFeatureAbilitySaveDc";
                  readonly base: 8;
                  readonly ability: "wis";
                };
                readonly effects: {
                  readonly denyOpportunityAttacks: {
                    readonly kind: "denyOpportunityAttacks";
                    readonly expires: "startOfTargetNextTurn";
                  };
                  readonly pushAwayOnFailedSave: {
                    readonly kind: "pushAwayOnFailedSave";
                    readonly save: {
                      readonly ability: "str";
                    };
                    readonly distanceFeet: number &
                      import("effect/Brand").Brand<"MovementFeet">;
                  };
                  readonly applyConditionOnFailedSave: {
                    readonly kind: "applyConditionOnFailedSave";
                    readonly save: {
                      readonly ability: "dex";
                    };
                    readonly condition: "prone";
                  };
                };
              };
            }
          | {
              readonly kind: "stunningStrike";
              readonly stunningStrike: {
                readonly trigger: {
                  readonly on:
                    | "attackDamageDealt"
                    | "attackHit"
                    | "attackMade"
                    | "attackMissed"
                    | "criticalHit";
                  readonly filter: {
                    readonly anyOf: readonly [
                      (
                        | {
                            readonly attackRange?: "melee" | "ranged";
                            readonly target?: "creature" | "object";
                            readonly attackAbility?:
                              | "cha"
                              | "con"
                              | "dex"
                              | "int"
                              | "str"
                              | "wis";
                            readonly turn?: "anotherTurn" | "attackersTurn";
                            readonly grantedBy?:
                              | "additionalWeaponAttack"
                              | "attackAction"
                              | "companionAttack"
                              | "flurryOfBlows"
                              | "lightWeaponExtraAttack"
                              | "martialArtsBonusUnarmedStrike"
                              | "opportunityAttack"
                              | "readiedAttack"
                              | "retaliationAttack"
                              | "spell";
                            readonly attackSource?: "weapon";
                            readonly weaponMastery?: "none" | "usable";
                            readonly weaponCategory?: "martial" | "simple";
                            readonly weaponUsage?: "melee" | "ranged";
                            readonly weaponProperties?: readonly [
                              (
                                | "ammunition"
                                | "finesse"
                                | "heavy"
                                | "light"
                                | "loading"
                                | "reach"
                                | "thrown"
                                | "twoHanded"
                                | "versatile"
                              ),
                              ...(
                                | "ammunition"
                                | "finesse"
                                | "heavy"
                                | "light"
                                | "loading"
                                | "reach"
                                | "thrown"
                                | "twoHanded"
                                | "versatile"
                              )[],
                            ];
                          }
                        | {
                            readonly attackRange?: "melee" | "ranged";
                            readonly target?: "creature" | "object";
                            readonly attackAbility?:
                              | "cha"
                              | "con"
                              | "dex"
                              | "int"
                              | "str"
                              | "wis";
                            readonly turn?: "anotherTurn" | "attackersTurn";
                            readonly grantedBy?:
                              | "additionalWeaponAttack"
                              | "attackAction"
                              | "companionAttack"
                              | "flurryOfBlows"
                              | "lightWeaponExtraAttack"
                              | "martialArtsBonusUnarmedStrike"
                              | "opportunityAttack"
                              | "readiedAttack"
                              | "retaliationAttack"
                              | "spell";
                            readonly attackSource:
                              | "unarmedStrike"
                              | "wildShapeFormAttack";
                            readonly weaponMastery?: "none";
                            readonly weaponCategory?: never;
                            readonly weaponUsage?: never;
                            readonly weaponProperties?: never;
                          }
                      ),
                      ...(
                        | {
                            readonly attackRange?: "melee" | "ranged";
                            readonly target?: "creature" | "object";
                            readonly attackAbility?:
                              | "cha"
                              | "con"
                              | "dex"
                              | "int"
                              | "str"
                              | "wis";
                            readonly turn?: "anotherTurn" | "attackersTurn";
                            readonly grantedBy?:
                              | "additionalWeaponAttack"
                              | "attackAction"
                              | "companionAttack"
                              | "flurryOfBlows"
                              | "lightWeaponExtraAttack"
                              | "martialArtsBonusUnarmedStrike"
                              | "opportunityAttack"
                              | "readiedAttack"
                              | "retaliationAttack"
                              | "spell";
                            readonly attackSource?: "weapon";
                            readonly weaponMastery?: "none" | "usable";
                            readonly weaponCategory?: "martial" | "simple";
                            readonly weaponUsage?: "melee" | "ranged";
                            readonly weaponProperties?: readonly [
                              (
                                | "ammunition"
                                | "finesse"
                                | "heavy"
                                | "light"
                                | "loading"
                                | "reach"
                                | "thrown"
                                | "twoHanded"
                                | "versatile"
                              ),
                              ...(
                                | "ammunition"
                                | "finesse"
                                | "heavy"
                                | "light"
                                | "loading"
                                | "reach"
                                | "thrown"
                                | "twoHanded"
                                | "versatile"
                              )[],
                            ];
                          }
                        | {
                            readonly attackRange?: "melee" | "ranged";
                            readonly target?: "creature" | "object";
                            readonly attackAbility?:
                              | "cha"
                              | "con"
                              | "dex"
                              | "int"
                              | "str"
                              | "wis";
                            readonly turn?: "anotherTurn" | "attackersTurn";
                            readonly grantedBy?:
                              | "additionalWeaponAttack"
                              | "attackAction"
                              | "companionAttack"
                              | "flurryOfBlows"
                              | "lightWeaponExtraAttack"
                              | "martialArtsBonusUnarmedStrike"
                              | "opportunityAttack"
                              | "readiedAttack"
                              | "retaliationAttack"
                              | "spell";
                            readonly attackSource:
                              | "unarmedStrike"
                              | "wildShapeFormAttack";
                            readonly weaponMastery?: "none";
                            readonly weaponCategory?: never;
                            readonly weaponUsage?: never;
                            readonly weaponProperties?: never;
                          }
                      )[],
                    ];
                  };
                };
                readonly usageLimit: "oncePerTurn";
                readonly optional: true;
                readonly spends: {
                  readonly resourcePoolRef: string &
                    import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
                  readonly amount: 1;
                  readonly resourceUnitId?: never;
                };
                readonly savingThrow: {
                  readonly ability: "con";
                };
                readonly onFail: {
                  readonly kind: "applyCondition";
                  readonly condition: "stunned";
                  readonly expires: "startOfSourceNextTurn";
                };
                readonly onSuccess: {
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
              readonly kind: "paladinSacredWeapon";
              readonly sacredWeapon: {
                readonly activationCost: {
                  readonly kind: "standardAction";
                  readonly action: "attack";
                };
                readonly spends: {
                  readonly resourcePoolRef: string &
                    import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
                  readonly amount: 1;
                  readonly resourceUnitId?: never;
                };
                readonly target: "heldMeleeWeapon";
                readonly duration: {
                  readonly amount: 10;
                  readonly unit: "minute";
                  readonly endsOn: readonly [
                    "useFeatureAgain",
                    "dismissNoAction",
                    "notCarryingWeapon",
                  ];
                };
                readonly attackRollBonus: {
                  readonly kind: "abilityModifier";
                  readonly ability: "cha";
                  readonly minimum: 1;
                  readonly appliesTo: "imbuedWeaponAttackRolls";
                };
                readonly hitDamageTypeChoice: readonly ["normal", "radiant"];
                readonly light: {
                  readonly brightRadiusFeet: number &
                    import("effect/Brand").Brand<"MovementFeet">;
                  readonly dimAdditionalFeet: number &
                    import("effect/Brand").Brand<"MovementFeet">;
                };
              };
            }
          | {
              readonly kind: "rogueSteadyAim";
              readonly steadyAim: {
                readonly activationCost: {
                  readonly kind: "bonusAction";
                };
                readonly precondition: "noMovementThisTurn";
                readonly attackRoll: {
                  readonly mode: "advantage";
                  readonly appliesTo: "nextAttackRollCurrentTurn";
                };
                readonly speed: {
                  readonly kind: "setToZero";
                  readonly until: "endOfCurrentTurn";
                };
              };
            }
          | {
              readonly kind: "potentCantrip";
              readonly potentCantrip: {
                readonly triggers: readonly [
                  {
                    readonly on: "attackMissed" | "savingThrowSucceeded";
                    readonly filter: {
                      readonly spellLevel?:
                        | 0
                        | 1
                        | 2
                        | 3
                        | 4
                        | 5
                        | 6
                        | 7
                        | 8
                        | 9;
                      readonly target?: "creature" | "object";
                    };
                  },
                  ...{
                    readonly on: "attackMissed" | "savingThrowSucceeded";
                    readonly filter: {
                      readonly spellLevel?:
                        | 0
                        | 1
                        | 2
                        | 3
                        | 4
                        | 5
                        | 6
                        | 7
                        | 8
                        | 9;
                      readonly target?: "creature" | "object";
                    };
                  }[],
                ];
                readonly damage: "halfSpellDamageIfAny";
                readonly additionalEffect: "none";
              };
            }
          | {
              readonly kind: "classCantripDamageModifier";
              readonly classCantripDamageModifier: {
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
                readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
                readonly improvement?:
                  | {
                      readonly kind: "rangeIncrease";
                      readonly atClassLevel: number &
                        import("effect/Brand").Brand<"CharacterClassLevel">;
                      readonly minimumRangeFeet: 10;
                      readonly rangeIncreaseFeet: 300;
                    }
                  | {
                      readonly kind: "damageTemporaryHitPoints";
                      readonly atClassLevel: number &
                        import("effect/Brand").Brand<"CharacterClassLevel">;
                      readonly recipientRangeFeet: 60;
                      readonly abilityModifierMultiplier: 2;
                    };
              };
            }
          | {
              readonly kind: "grappler";
              readonly grappler: {
                readonly punchAndGrab: {
                  readonly trigger: "attackActionUnarmedStrikeHitOnTurn";
                  readonly options: readonly ["damage", "grapple"];
                  readonly usageLimit: "oncePerTurn";
                };
                readonly attackAdvantage: {
                  readonly mode: "advantage";
                  readonly target: "creatureGrappledByYou";
                };
                readonly fastWrestler: {
                  readonly movementCost: "noExtraGrappleDragCost";
                  readonly targetSize: "yourSizeOrSmaller";
                };
              };
            }
          | {
              readonly kind: "retaliationReactionAttack";
              readonly retaliation: {
                readonly trigger: {
                  readonly kind: "takesDamageFromCreature";
                  readonly rangeFeet: number &
                    import("effect/Brand").Brand<"MovementFeet">;
                  readonly requiresVisibleSource: boolean;
                };
                readonly response: {
                  readonly kind: "oneMeleeWeaponOrUnarmedStrikeAgainstDamageSource";
                  readonly actionCost: "reaction";
                };
              };
            }
          | {
              readonly kind: "spellConcentrationDamageProtection";
              readonly spellProcedureRefs: readonly [
                string &
                  import("effect/Brand").Brand<"BattleProcedureExecutionRef">,
                ...(string &
                  import("effect/Brand").Brand<"BattleProcedureExecutionRef">)[],
              ];
            }
          | {
              readonly kind: "markedDamageSecondaryTarget";
              readonly markSpellProcedureRefs: readonly [
                string &
                  import("effect/Brand").Brand<"BattleProcedureExecutionRef">,
                ...(string &
                  import("effect/Brand").Brand<"BattleProcedureExecutionRef">)[],
              ];
              readonly secondaryRangeFeet: 30;
            }
          | {
              readonly kind: "passiveInitiativeRollMode";
              readonly initiative: {
                readonly kind: "rollAdvantage";
                readonly roll: "initiative";
              };
            }
          | {
              readonly kind: "ongoingFeatureAugment";
              readonly ongoingFeatureRef: string &
                import("effect/Brand").Brand<"BattleProcedureExecutionRef">;
              readonly additions: readonly [
                (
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
                ),
                ...(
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
                )[],
              ];
            }
          | {
              readonly kind: "emanationAura";
              readonly aura: {
                readonly radiusFeet: number &
                  import("effect/Brand").Brand<"MovementFeet">;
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
              readonly kind: "emanationAuraRadius";
              readonly auraRef: string &
                import("effect/Brand").Brand<"BattleProcedureExecutionRef">;
              readonly radiusFeet: number &
                import("effect/Brand").Brand<"MovementFeet">;
            }
          | {
              readonly kind: "emanationAuraMemberGrant";
              readonly auraRef: string &
                import("effect/Brand").Brand<"BattleProcedureExecutionRef">;
              readonly grant:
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
                  };
            }
          | {
              readonly kind: "featureFailedSaveDamageRoll";
              readonly featureRef: string &
                import("effect/Brand").Brand<"BattleProcedureExecutionRef">;
              readonly roll: {
                readonly dice: {
                  readonly count: {
                    readonly ability:
                      | "cha"
                      | "con"
                      | "dex"
                      | "int"
                      | "str"
                      | "wis";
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
              readonly kind: "ongoingFeatureActivationMovementRider";
              readonly activatesWith: {
                readonly resourcePoolRef: string &
                  import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
              };
              readonly movement: {
                readonly optional: true;
                readonly maximum: "halfCurrentSpeed";
                readonly opportunityAttacks: "ordinary";
              };
            }
          | {
              readonly kind: "bonusActionHealingMovementRider";
              readonly activatesWith: {
                readonly resourcePoolRef: string &
                  import("effect/Brand").Brand<"BattleResourcePoolExecutionRef">;
              };
              readonly movement: {
                readonly optional: true;
                readonly maximum: "halfCurrentSpeed";
                readonly opportunityAttacks: "doesNotProvoke";
              };
            }
          | {
              readonly kind: "alternateActionCost";
              readonly from: {
                readonly kind: "standardAction";
                readonly actions: readonly [
                  "dash" | "disengage" | "hide",
                  ...("dash" | "disengage" | "hide")[],
                ];
              };
              readonly to: {
                readonly kind: "bonusAction";
              };
            }
          | {
              readonly kind: "sleepless";
            }
          | {
              readonly kind: "tacticalMasterReplacement";
              readonly trigger: {
                readonly on:
                  | "attackDamageDealt"
                  | "attackHit"
                  | "attackMade"
                  | "attackMissed"
                  | "criticalHit";
                readonly filter: {
                  readonly anyOf: readonly [
                    (
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource?: "weapon";
                          readonly weaponMastery?: "none" | "usable";
                          readonly weaponCategory?: "martial" | "simple";
                          readonly weaponUsage?: "melee" | "ranged";
                          readonly weaponProperties?: readonly [
                            (
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            ),
                            ...(
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            )[],
                          ];
                        }
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource:
                            | "unarmedStrike"
                            | "wildShapeFormAttack";
                          readonly weaponMastery?: "none";
                          readonly weaponCategory?: never;
                          readonly weaponUsage?: never;
                          readonly weaponProperties?: never;
                        }
                    ),
                    ...(
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource?: "weapon";
                          readonly weaponMastery?: "none" | "usable";
                          readonly weaponCategory?: "martial" | "simple";
                          readonly weaponUsage?: "melee" | "ranged";
                          readonly weaponProperties?: readonly [
                            (
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            ),
                            ...(
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            )[],
                          ];
                        }
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource:
                            | "unarmedStrike"
                            | "wildShapeFormAttack";
                          readonly weaponMastery?: "none";
                          readonly weaponCategory?: never;
                          readonly weaponUsage?: never;
                          readonly weaponProperties?: never;
                        }
                    )[],
                  ];
                };
              };
              readonly replacementProperties: readonly ["push", "sap", "slow"];
            }
          | {
              readonly kind: "passiveDamageResistance";
              readonly resistance: {
                readonly damageType:
                  | {
                      readonly kind: "draconicAncestry";
                      readonly holeId: "species_dragonborn_draconic_ancestry_damage_type";
                      readonly value:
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
                    }
                  | {
                      readonly kind: "fixed";
                      readonly value:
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
              };
            }
          | {
              readonly kind: "spellDamageRollAbilityModifier";
              readonly spellDamageRollAbilityModifier: {
                readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
                readonly spellFilter:
                  | {
                      readonly kind: "dealsDamageType";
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
                    }
                  | {
                      readonly kind: "classSpellSchool";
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
                      readonly school:
                        | "abjuration"
                        | "conjuration"
                        | "divination"
                        | "enchantment"
                        | "evocation"
                        | "illusion"
                        | "necromancy"
                        | "transmutation";
                    };
              };
            }
          | {
              readonly deltaFeet: number &
                import("effect/Brand").Brand<"MovementDeltaFeet">;
              readonly condition:
                | {
                    readonly kind: "notWearingArmor";
                    readonly categories: readonly ["heavy"];
                  }
                | {
                    readonly kind: "unarmoredUnshielded";
                  };
              readonly kind: "passiveSpeedBonus";
            }
          | {
              readonly speed?: {
                readonly deltaFeet: number &
                  import("effect/Brand").Brand<"MovementDeltaFeet">;
                readonly condition:
                  | {
                      readonly kind: "notWearingArmor";
                      readonly categories: readonly ["heavy"];
                    }
                  | {
                      readonly kind: "unarmoredUnshielded";
                    };
              };
              readonly grants: readonly [
                {
                  readonly speedKind: "climb" | "swim";
                  readonly feet: {
                    readonly kind: "walkSpeed";
                  };
                },
                ...{
                  readonly speedKind: "climb" | "swim";
                  readonly feet: {
                    readonly kind: "walkSpeed";
                  };
                }[],
              ];
              readonly kind: "passiveSpeedKindGrants";
            }
          | {
              readonly activationCost: {
                readonly kind: "bonusAction";
              };
              readonly sleightOfHand: {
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
              readonly objectUse: {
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
              readonly kind: "bonusActionDelegatedStandardActions";
            }
          | {
              readonly kind: "huntersPrey";
              readonly huntersPrey:
                | {
                    readonly kind: "woundedTargetWeaponDamage";
                    readonly trigger: {
                      readonly on:
                        | "attackDamageDealt"
                        | "attackHit"
                        | "attackMade"
                        | "attackMissed"
                        | "criticalHit";
                      readonly filter: {
                        readonly anyOf: readonly [
                          (
                            | {
                                readonly attackRange?: "melee" | "ranged";
                                readonly target?: "creature" | "object";
                                readonly attackAbility?:
                                  | "cha"
                                  | "con"
                                  | "dex"
                                  | "int"
                                  | "str"
                                  | "wis";
                                readonly turn?: "anotherTurn" | "attackersTurn";
                                readonly grantedBy?:
                                  | "additionalWeaponAttack"
                                  | "attackAction"
                                  | "companionAttack"
                                  | "flurryOfBlows"
                                  | "lightWeaponExtraAttack"
                                  | "martialArtsBonusUnarmedStrike"
                                  | "opportunityAttack"
                                  | "readiedAttack"
                                  | "retaliationAttack"
                                  | "spell";
                                readonly attackSource?: "weapon";
                                readonly weaponMastery?: "none" | "usable";
                                readonly weaponCategory?: "martial" | "simple";
                                readonly weaponUsage?: "melee" | "ranged";
                                readonly weaponProperties?: readonly [
                                  (
                                    | "ammunition"
                                    | "finesse"
                                    | "heavy"
                                    | "light"
                                    | "loading"
                                    | "reach"
                                    | "thrown"
                                    | "twoHanded"
                                    | "versatile"
                                  ),
                                  ...(
                                    | "ammunition"
                                    | "finesse"
                                    | "heavy"
                                    | "light"
                                    | "loading"
                                    | "reach"
                                    | "thrown"
                                    | "twoHanded"
                                    | "versatile"
                                  )[],
                                ];
                              }
                            | {
                                readonly attackRange?: "melee" | "ranged";
                                readonly target?: "creature" | "object";
                                readonly attackAbility?:
                                  | "cha"
                                  | "con"
                                  | "dex"
                                  | "int"
                                  | "str"
                                  | "wis";
                                readonly turn?: "anotherTurn" | "attackersTurn";
                                readonly grantedBy?:
                                  | "additionalWeaponAttack"
                                  | "attackAction"
                                  | "companionAttack"
                                  | "flurryOfBlows"
                                  | "lightWeaponExtraAttack"
                                  | "martialArtsBonusUnarmedStrike"
                                  | "opportunityAttack"
                                  | "readiedAttack"
                                  | "retaliationAttack"
                                  | "spell";
                                readonly attackSource:
                                  | "unarmedStrike"
                                  | "wildShapeFormAttack";
                                readonly weaponMastery?: "none";
                                readonly weaponCategory?: never;
                                readonly weaponUsage?: never;
                                readonly weaponProperties?: never;
                              }
                          ),
                          ...(
                            | {
                                readonly attackRange?: "melee" | "ranged";
                                readonly target?: "creature" | "object";
                                readonly attackAbility?:
                                  | "cha"
                                  | "con"
                                  | "dex"
                                  | "int"
                                  | "str"
                                  | "wis";
                                readonly turn?: "anotherTurn" | "attackersTurn";
                                readonly grantedBy?:
                                  | "additionalWeaponAttack"
                                  | "attackAction"
                                  | "companionAttack"
                                  | "flurryOfBlows"
                                  | "lightWeaponExtraAttack"
                                  | "martialArtsBonusUnarmedStrike"
                                  | "opportunityAttack"
                                  | "readiedAttack"
                                  | "retaliationAttack"
                                  | "spell";
                                readonly attackSource?: "weapon";
                                readonly weaponMastery?: "none" | "usable";
                                readonly weaponCategory?: "martial" | "simple";
                                readonly weaponUsage?: "melee" | "ranged";
                                readonly weaponProperties?: readonly [
                                  (
                                    | "ammunition"
                                    | "finesse"
                                    | "heavy"
                                    | "light"
                                    | "loading"
                                    | "reach"
                                    | "thrown"
                                    | "twoHanded"
                                    | "versatile"
                                  ),
                                  ...(
                                    | "ammunition"
                                    | "finesse"
                                    | "heavy"
                                    | "light"
                                    | "loading"
                                    | "reach"
                                    | "thrown"
                                    | "twoHanded"
                                    | "versatile"
                                  )[],
                                ];
                              }
                            | {
                                readonly attackRange?: "melee" | "ranged";
                                readonly target?: "creature" | "object";
                                readonly attackAbility?:
                                  | "cha"
                                  | "con"
                                  | "dex"
                                  | "int"
                                  | "str"
                                  | "wis";
                                readonly turn?: "anotherTurn" | "attackersTurn";
                                readonly grantedBy?:
                                  | "additionalWeaponAttack"
                                  | "attackAction"
                                  | "companionAttack"
                                  | "flurryOfBlows"
                                  | "lightWeaponExtraAttack"
                                  | "martialArtsBonusUnarmedStrike"
                                  | "opportunityAttack"
                                  | "readiedAttack"
                                  | "retaliationAttack"
                                  | "spell";
                                readonly attackSource:
                                  | "unarmedStrike"
                                  | "wildShapeFormAttack";
                                readonly weaponMastery?: "none";
                                readonly weaponCategory?: never;
                                readonly weaponUsage?: never;
                                readonly weaponProperties?: never;
                              }
                          )[],
                        ];
                      };
                    };
                    readonly targetPredicate: "missingAnyHitPoints";
                    readonly usageLimit: "oncePerTurn";
                    readonly damage: {
                      readonly kind: "addAttackDamageDice";
                      readonly dice: {
                        readonly dice: 1;
                        readonly dieSize: 8;
                      };
                      readonly damageType: "sameAsAttack";
                    };
                  }
                | {
                    readonly kind: "nearbyDifferentTargetSameWeaponAttack";
                    readonly trigger: {
                      readonly on:
                        | "attackDamageDealt"
                        | "attackHit"
                        | "attackMade"
                        | "attackMissed"
                        | "criticalHit";
                      readonly filter: {
                        readonly anyOf: readonly [
                          (
                            | {
                                readonly attackRange?: "melee" | "ranged";
                                readonly target?: "creature" | "object";
                                readonly attackAbility?:
                                  | "cha"
                                  | "con"
                                  | "dex"
                                  | "int"
                                  | "str"
                                  | "wis";
                                readonly turn?: "anotherTurn" | "attackersTurn";
                                readonly grantedBy?:
                                  | "additionalWeaponAttack"
                                  | "attackAction"
                                  | "companionAttack"
                                  | "flurryOfBlows"
                                  | "lightWeaponExtraAttack"
                                  | "martialArtsBonusUnarmedStrike"
                                  | "opportunityAttack"
                                  | "readiedAttack"
                                  | "retaliationAttack"
                                  | "spell";
                                readonly attackSource?: "weapon";
                                readonly weaponMastery?: "none" | "usable";
                                readonly weaponCategory?: "martial" | "simple";
                                readonly weaponUsage?: "melee" | "ranged";
                                readonly weaponProperties?: readonly [
                                  (
                                    | "ammunition"
                                    | "finesse"
                                    | "heavy"
                                    | "light"
                                    | "loading"
                                    | "reach"
                                    | "thrown"
                                    | "twoHanded"
                                    | "versatile"
                                  ),
                                  ...(
                                    | "ammunition"
                                    | "finesse"
                                    | "heavy"
                                    | "light"
                                    | "loading"
                                    | "reach"
                                    | "thrown"
                                    | "twoHanded"
                                    | "versatile"
                                  )[],
                                ];
                              }
                            | {
                                readonly attackRange?: "melee" | "ranged";
                                readonly target?: "creature" | "object";
                                readonly attackAbility?:
                                  | "cha"
                                  | "con"
                                  | "dex"
                                  | "int"
                                  | "str"
                                  | "wis";
                                readonly turn?: "anotherTurn" | "attackersTurn";
                                readonly grantedBy?:
                                  | "additionalWeaponAttack"
                                  | "attackAction"
                                  | "companionAttack"
                                  | "flurryOfBlows"
                                  | "lightWeaponExtraAttack"
                                  | "martialArtsBonusUnarmedStrike"
                                  | "opportunityAttack"
                                  | "readiedAttack"
                                  | "retaliationAttack"
                                  | "spell";
                                readonly attackSource:
                                  | "unarmedStrike"
                                  | "wildShapeFormAttack";
                                readonly weaponMastery?: "none";
                                readonly weaponCategory?: never;
                                readonly weaponUsage?: never;
                                readonly weaponProperties?: never;
                              }
                          ),
                          ...(
                            | {
                                readonly attackRange?: "melee" | "ranged";
                                readonly target?: "creature" | "object";
                                readonly attackAbility?:
                                  | "cha"
                                  | "con"
                                  | "dex"
                                  | "int"
                                  | "str"
                                  | "wis";
                                readonly turn?: "anotherTurn" | "attackersTurn";
                                readonly grantedBy?:
                                  | "additionalWeaponAttack"
                                  | "attackAction"
                                  | "companionAttack"
                                  | "flurryOfBlows"
                                  | "lightWeaponExtraAttack"
                                  | "martialArtsBonusUnarmedStrike"
                                  | "opportunityAttack"
                                  | "readiedAttack"
                                  | "retaliationAttack"
                                  | "spell";
                                readonly attackSource?: "weapon";
                                readonly weaponMastery?: "none" | "usable";
                                readonly weaponCategory?: "martial" | "simple";
                                readonly weaponUsage?: "melee" | "ranged";
                                readonly weaponProperties?: readonly [
                                  (
                                    | "ammunition"
                                    | "finesse"
                                    | "heavy"
                                    | "light"
                                    | "loading"
                                    | "reach"
                                    | "thrown"
                                    | "twoHanded"
                                    | "versatile"
                                  ),
                                  ...(
                                    | "ammunition"
                                    | "finesse"
                                    | "heavy"
                                    | "light"
                                    | "loading"
                                    | "reach"
                                    | "thrown"
                                    | "twoHanded"
                                    | "versatile"
                                  )[],
                                ];
                              }
                            | {
                                readonly attackRange?: "melee" | "ranged";
                                readonly target?: "creature" | "object";
                                readonly attackAbility?:
                                  | "cha"
                                  | "con"
                                  | "dex"
                                  | "int"
                                  | "str"
                                  | "wis";
                                readonly turn?: "anotherTurn" | "attackersTurn";
                                readonly grantedBy?:
                                  | "additionalWeaponAttack"
                                  | "attackAction"
                                  | "companionAttack"
                                  | "flurryOfBlows"
                                  | "lightWeaponExtraAttack"
                                  | "martialArtsBonusUnarmedStrike"
                                  | "opportunityAttack"
                                  | "readiedAttack"
                                  | "retaliationAttack"
                                  | "spell";
                                readonly attackSource:
                                  | "unarmedStrike"
                                  | "wildShapeFormAttack";
                                readonly weaponMastery?: "none";
                                readonly weaponCategory?: never;
                                readonly weaponUsage?: never;
                                readonly weaponProperties?: never;
                              }
                          )[],
                        ];
                      };
                    };
                    readonly usageLimit: "oncePerTurn";
                    readonly followUpAttack: {
                      readonly weapon: "sameWeapon";
                      readonly attackRange: "any" | "melee";
                      readonly target: {
                        readonly kind: "differentCreatureNearFirstTarget";
                        readonly withinFeetOfFirstTarget: number &
                          import("effect/Brand").Brand<"MovementFeet">;
                        readonly alsoWithin: "weaponRange" | "yourReach";
                        readonly notAttackedThisTurn: boolean;
                      };
                      readonly damageAbilityModifier: "added" | "negativeOnly";
                    };
                  };
            }
          | {
              readonly kind: "attackRollDefense";
              readonly selection:
                | "opportunityAttackDisadvantage"
                | "repeatAttackerAfterHitDisadvantage";
            }
          | {
              readonly kind: "brutalStrike";
              readonly brutalStrike: {
                readonly trigger: {
                  readonly on:
                    | "attackDamageDealt"
                    | "attackHit"
                    | "attackMade"
                    | "attackMissed"
                    | "criticalHit";
                  readonly filter: {
                    readonly anyOf: readonly [
                      (
                        | {
                            readonly attackRange?: "melee" | "ranged";
                            readonly target?: "creature" | "object";
                            readonly attackAbility?:
                              | "cha"
                              | "con"
                              | "dex"
                              | "int"
                              | "str"
                              | "wis";
                            readonly turn?: "anotherTurn" | "attackersTurn";
                            readonly grantedBy?:
                              | "additionalWeaponAttack"
                              | "attackAction"
                              | "companionAttack"
                              | "flurryOfBlows"
                              | "lightWeaponExtraAttack"
                              | "martialArtsBonusUnarmedStrike"
                              | "opportunityAttack"
                              | "readiedAttack"
                              | "retaliationAttack"
                              | "spell";
                            readonly attackSource?: "weapon";
                            readonly weaponMastery?: "none" | "usable";
                            readonly weaponCategory?: "martial" | "simple";
                            readonly weaponUsage?: "melee" | "ranged";
                            readonly weaponProperties?: readonly [
                              (
                                | "ammunition"
                                | "finesse"
                                | "heavy"
                                | "light"
                                | "loading"
                                | "reach"
                                | "thrown"
                                | "twoHanded"
                                | "versatile"
                              ),
                              ...(
                                | "ammunition"
                                | "finesse"
                                | "heavy"
                                | "light"
                                | "loading"
                                | "reach"
                                | "thrown"
                                | "twoHanded"
                                | "versatile"
                              )[],
                            ];
                          }
                        | {
                            readonly attackRange?: "melee" | "ranged";
                            readonly target?: "creature" | "object";
                            readonly attackAbility?:
                              | "cha"
                              | "con"
                              | "dex"
                              | "int"
                              | "str"
                              | "wis";
                            readonly turn?: "anotherTurn" | "attackersTurn";
                            readonly grantedBy?:
                              | "additionalWeaponAttack"
                              | "attackAction"
                              | "companionAttack"
                              | "flurryOfBlows"
                              | "lightWeaponExtraAttack"
                              | "martialArtsBonusUnarmedStrike"
                              | "opportunityAttack"
                              | "readiedAttack"
                              | "retaliationAttack"
                              | "spell";
                            readonly attackSource:
                              | "unarmedStrike"
                              | "wildShapeFormAttack";
                            readonly weaponMastery?: "none";
                            readonly weaponCategory?: never;
                            readonly weaponUsage?: never;
                            readonly weaponProperties?: never;
                          }
                      ),
                      ...(
                        | {
                            readonly attackRange?: "melee" | "ranged";
                            readonly target?: "creature" | "object";
                            readonly attackAbility?:
                              | "cha"
                              | "con"
                              | "dex"
                              | "int"
                              | "str"
                              | "wis";
                            readonly turn?: "anotherTurn" | "attackersTurn";
                            readonly grantedBy?:
                              | "additionalWeaponAttack"
                              | "attackAction"
                              | "companionAttack"
                              | "flurryOfBlows"
                              | "lightWeaponExtraAttack"
                              | "martialArtsBonusUnarmedStrike"
                              | "opportunityAttack"
                              | "readiedAttack"
                              | "retaliationAttack"
                              | "spell";
                            readonly attackSource?: "weapon";
                            readonly weaponMastery?: "none" | "usable";
                            readonly weaponCategory?: "martial" | "simple";
                            readonly weaponUsage?: "melee" | "ranged";
                            readonly weaponProperties?: readonly [
                              (
                                | "ammunition"
                                | "finesse"
                                | "heavy"
                                | "light"
                                | "loading"
                                | "reach"
                                | "thrown"
                                | "twoHanded"
                                | "versatile"
                              ),
                              ...(
                                | "ammunition"
                                | "finesse"
                                | "heavy"
                                | "light"
                                | "loading"
                                | "reach"
                                | "thrown"
                                | "twoHanded"
                                | "versatile"
                              )[],
                            ];
                          }
                        | {
                            readonly attackRange?: "melee" | "ranged";
                            readonly target?: "creature" | "object";
                            readonly attackAbility?:
                              | "cha"
                              | "con"
                              | "dex"
                              | "int"
                              | "str"
                              | "wis";
                            readonly turn?: "anotherTurn" | "attackersTurn";
                            readonly grantedBy?:
                              | "additionalWeaponAttack"
                              | "attackAction"
                              | "companionAttack"
                              | "flurryOfBlows"
                              | "lightWeaponExtraAttack"
                              | "martialArtsBonusUnarmedStrike"
                              | "opportunityAttack"
                              | "readiedAttack"
                              | "retaliationAttack"
                              | "spell";
                            readonly attackSource:
                              | "unarmedStrike"
                              | "wildShapeFormAttack";
                            readonly weaponMastery?: "none";
                            readonly weaponCategory?: never;
                            readonly weaponUsage?: never;
                            readonly weaponProperties?: never;
                          }
                      )[],
                    ];
                  };
                };
                readonly chosenAttackRoll: {
                  readonly advantageForgone: true;
                  readonly attackMustNotHaveDisadvantage: true;
                };
                readonly damage: {
                  readonly dice: 1;
                  readonly dieSize: 10;
                  readonly damageType: "sameAsAttack";
                };
                readonly options: readonly [
                  {
                    readonly selectionId: "forceful_blow";
                    readonly effect: {
                      readonly kind: "forcefulBlow";
                      readonly pushFeet: number &
                        import("effect/Brand").Brand<"MovementFeet">;
                      readonly selfMovement: {
                        readonly kind: "moveTowardTargetWithoutOpportunityAttacks";
                        readonly distance: "halfSpeed";
                      };
                    };
                  },
                  {
                    readonly selectionId: "hamstring_blow";
                    readonly effect: {
                      readonly kind: "hamstringBlow";
                      readonly deltaFeet: number &
                        import("effect/Brand").Brand<"MovementDeltaFeet">;
                      readonly stacking: "mostRecentOnly";
                      readonly expires: "startOfYourNextTurn";
                    };
                  },
                ];
              };
            }
          | {
              readonly kind: "cunningStrike";
              readonly cunningStrike: {
                readonly trigger: {
                  readonly kind: "dealSneakAttackDamage";
                  readonly damageRiderProcedureRef: string &
                    import("effect/Brand").Brand<"BattleProcedureExecutionRef">;
                  readonly sourceUnitId?: never;
                };
                readonly choice: {
                  readonly kind: "chooseOne";
                  readonly maxOptions: 1;
                };
                readonly effectSaveDc: {
                  readonly kind: "classFeatureAbilitySaveDc";
                  readonly base: 8;
                  readonly ability: "dex";
                };
                readonly options: readonly {
                  readonly selectionId:
                    | "poison"
                    | "stealth_attack"
                    | "trip"
                    | "withdraw";
                  readonly cost: {
                    readonly kind: "sneakAttackDamageDice";
                    readonly dice: 1;
                    readonly dieSize: 6;
                  };
                  readonly effect:
                    | {
                        readonly kind: "equipmentGatedConditionSave";
                        readonly requires: {
                          readonly kind: "equipmentOnPerson";
                          readonly equipment: {
                            readonly kind: "tool";
                            readonly toolId: "poisoners_kit";
                          };
                        };
                        readonly save: {
                          readonly ability: "con";
                        };
                        readonly onFail: {
                          readonly kind: "applyCondition";
                          readonly condition: "poisoned";
                          readonly durationTicks: number &
                            import("effect/Brand").Brand<"ElapsedTimeTicks">;
                          readonly repeatSave: {
                            readonly cadence: "endOfTargetTurn";
                            readonly onSuccess: "endCondition";
                          };
                        };
                      }
                    | {
                        readonly kind: "sizeGatedConditionSave";
                        readonly target: {
                          readonly maxSize: "large";
                        };
                        readonly save: {
                          readonly ability: "dex";
                        };
                        readonly onFail: {
                          readonly kind: "applyCondition";
                          readonly condition: "prone";
                        };
                      }
                    | {
                        readonly kind: "postDamageMovement";
                        readonly movement: {
                          readonly timing: "immediatelyAfterAttack";
                          readonly distance: {
                            readonly kind: "halfSpeed";
                          };
                          readonly opportunityAttacks: "doesNotProvoke";
                        };
                      }
                    | {
                        readonly kind: "hideInvisibleEndSuppression";
                        readonly prerequisite: {
                          readonly kind: "hideActionInvisibleCondition";
                        };
                        readonly conditionSource: "hideAction";
                        readonly ifTurnEndsBehindCover: readonly [
                          "threeQuarters" | "total",
                          "threeQuarters" | "total",
                        ];
                      };
                }[];
              };
            }
          | {
              readonly kind: "cunningStrikeOptionGrant";
              readonly optionGrant: {
                readonly sourceProcedureRef: string &
                  import("effect/Brand").Brand<"BattleProcedureExecutionRef">;
                readonly sourceUnitId?: never;
                readonly option: {
                  readonly selectionId:
                    | "poison"
                    | "stealth_attack"
                    | "trip"
                    | "withdraw";
                  readonly cost: {
                    readonly kind: "sneakAttackDamageDice";
                    readonly dice: 1;
                    readonly dieSize: 6;
                  };
                  readonly effect:
                    | {
                        readonly kind: "equipmentGatedConditionSave";
                        readonly requires: {
                          readonly kind: "equipmentOnPerson";
                          readonly equipment: {
                            readonly kind: "tool";
                            readonly toolId: "poisoners_kit";
                          };
                        };
                        readonly save: {
                          readonly ability: "con";
                        };
                        readonly onFail: {
                          readonly kind: "applyCondition";
                          readonly condition: "poisoned";
                          readonly durationTicks: number &
                            import("effect/Brand").Brand<"ElapsedTimeTicks">;
                          readonly repeatSave: {
                            readonly cadence: "endOfTargetTurn";
                            readonly onSuccess: "endCondition";
                          };
                        };
                      }
                    | {
                        readonly kind: "sizeGatedConditionSave";
                        readonly target: {
                          readonly maxSize: "large";
                        };
                        readonly save: {
                          readonly ability: "dex";
                        };
                        readonly onFail: {
                          readonly kind: "applyCondition";
                          readonly condition: "prone";
                        };
                      }
                    | {
                        readonly kind: "postDamageMovement";
                        readonly movement: {
                          readonly timing: "immediatelyAfterAttack";
                          readonly distance: {
                            readonly kind: "halfSpeed";
                          };
                          readonly opportunityAttacks: "doesNotProvoke";
                        };
                      }
                    | {
                        readonly kind: "hideInvisibleEndSuppression";
                        readonly prerequisite: {
                          readonly kind: "hideActionInvisibleCondition";
                        };
                        readonly conditionSource: "hideAction";
                        readonly ifTurnEndsBehindCover: readonly [
                          "threeQuarters" | "total",
                          "threeQuarters" | "total",
                        ];
                      };
                };
              };
            }
          | {
              readonly kind:
                | "weaponMasteryGraze"
                | "weaponMasteryPush"
                | "weaponMasterySap"
                | "weaponMasterySlow"
                | "weaponMasteryTopple"
                | "weaponMasteryVex";
              readonly trigger: {
                readonly on:
                  | "attackDamageDealt"
                  | "attackHit"
                  | "attackMade"
                  | "attackMissed"
                  | "criticalHit";
                readonly filter: {
                  readonly anyOf: readonly [
                    (
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource?: "weapon";
                          readonly weaponMastery?: "none" | "usable";
                          readonly weaponCategory?: "martial" | "simple";
                          readonly weaponUsage?: "melee" | "ranged";
                          readonly weaponProperties?: readonly [
                            (
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            ),
                            ...(
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            )[],
                          ];
                        }
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource:
                            | "unarmedStrike"
                            | "wildShapeFormAttack";
                          readonly weaponMastery?: "none";
                          readonly weaponCategory?: never;
                          readonly weaponUsage?: never;
                          readonly weaponProperties?: never;
                        }
                    ),
                    ...(
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource?: "weapon";
                          readonly weaponMastery?: "none" | "usable";
                          readonly weaponCategory?: "martial" | "simple";
                          readonly weaponUsage?: "melee" | "ranged";
                          readonly weaponProperties?: readonly [
                            (
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            ),
                            ...(
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            )[],
                          ];
                        }
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource:
                            | "unarmedStrike"
                            | "wildShapeFormAttack";
                          readonly weaponMastery?: "none";
                          readonly weaponCategory?: never;
                          readonly weaponUsage?: never;
                          readonly weaponProperties?: never;
                        }
                    )[],
                  ];
                };
              };
            }
          | {
              readonly kind: "weaponMasteryCleave";
              readonly trigger: {
                readonly on:
                  | "attackDamageDealt"
                  | "attackHit"
                  | "attackMade"
                  | "attackMissed"
                  | "criticalHit";
                readonly filter: {
                  readonly anyOf: readonly [
                    (
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource?: "weapon";
                          readonly weaponMastery?: "none" | "usable";
                          readonly weaponCategory?: "martial" | "simple";
                          readonly weaponUsage?: "melee" | "ranged";
                          readonly weaponProperties?: readonly [
                            (
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            ),
                            ...(
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            )[],
                          ];
                        }
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource:
                            | "unarmedStrike"
                            | "wildShapeFormAttack";
                          readonly weaponMastery?: "none";
                          readonly weaponCategory?: never;
                          readonly weaponUsage?: never;
                          readonly weaponProperties?: never;
                        }
                    ),
                    ...(
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource?: "weapon";
                          readonly weaponMastery?: "none" | "usable";
                          readonly weaponCategory?: "martial" | "simple";
                          readonly weaponUsage?: "melee" | "ranged";
                          readonly weaponProperties?: readonly [
                            (
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            ),
                            ...(
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            )[],
                          ];
                        }
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource:
                            | "unarmedStrike"
                            | "wildShapeFormAttack";
                          readonly weaponMastery?: "none";
                          readonly weaponCategory?: never;
                          readonly weaponUsage?: never;
                          readonly weaponProperties?: never;
                        }
                    )[],
                  ];
                };
              };
              readonly followUpAttack: {
                readonly weapon: "sameWeapon";
                readonly attackRange: "any" | "melee";
                readonly target: {
                  readonly kind: "differentCreatureNearFirstTarget";
                  readonly withinFeetOfFirstTarget: number &
                    import("effect/Brand").Brand<"MovementFeet">;
                  readonly alsoWithin: "weaponRange" | "yourReach";
                  readonly notAttackedThisTurn: boolean;
                };
                readonly damageAbilityModifier: "added" | "negativeOnly";
              };
            }
          | {
              readonly kind: "weaponDamageDiceRollChoice";
              readonly trigger: {
                readonly on:
                  | "attackDamageDealt"
                  | "attackHit"
                  | "attackMade"
                  | "attackMissed"
                  | "criticalHit";
                readonly filter: {
                  readonly anyOf: readonly [
                    (
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource?: "weapon";
                          readonly weaponMastery?: "none" | "usable";
                          readonly weaponCategory?: "martial" | "simple";
                          readonly weaponUsage?: "melee" | "ranged";
                          readonly weaponProperties?: readonly [
                            (
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            ),
                            ...(
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            )[],
                          ];
                        }
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource:
                            | "unarmedStrike"
                            | "wildShapeFormAttack";
                          readonly weaponMastery?: "none";
                          readonly weaponCategory?: never;
                          readonly weaponUsage?: never;
                          readonly weaponProperties?: never;
                        }
                    ),
                    ...(
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource?: "weapon";
                          readonly weaponMastery?: "none" | "usable";
                          readonly weaponCategory?: "martial" | "simple";
                          readonly weaponUsage?: "melee" | "ranged";
                          readonly weaponProperties?: readonly [
                            (
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            ),
                            ...(
                              | "ammunition"
                              | "finesse"
                              | "heavy"
                              | "light"
                              | "loading"
                              | "reach"
                              | "thrown"
                              | "twoHanded"
                              | "versatile"
                            )[],
                          ];
                        }
                      | {
                          readonly attackRange?: "melee" | "ranged";
                          readonly target?: "creature" | "object";
                          readonly attackAbility?:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly turn?: "anotherTurn" | "attackersTurn";
                          readonly grantedBy?:
                            | "additionalWeaponAttack"
                            | "attackAction"
                            | "companionAttack"
                            | "flurryOfBlows"
                            | "lightWeaponExtraAttack"
                            | "martialArtsBonusUnarmedStrike"
                            | "opportunityAttack"
                            | "readiedAttack"
                            | "retaliationAttack"
                            | "spell";
                          readonly attackSource:
                            | "unarmedStrike"
                            | "wildShapeFormAttack";
                          readonly weaponMastery?: "none";
                          readonly weaponCategory?: never;
                          readonly weaponUsage?: never;
                          readonly weaponProperties?: never;
                        }
                    )[],
                  ];
                };
              };
            };
      };
    }
  | {
      procedureRef: string &
        import("effect/Brand").Brand<"BattleProcedureExecutionRef">;
      procedure: {
        kind: "spellInvocation";
        executionFacts:
          | {
              readonly kind: "actionSpell";
              readonly familiarTouchDelivery: boolean;
              readonly readiedSpellCompatible: boolean;
            }
          | {
              readonly kind: "bonusActionSpell";
              readonly familiarTouchDelivery: boolean;
            }
          | {
              readonly kind: "bonusActionDashSpell";
            }
          | {
              readonly kind: "triggeredReactionSpell";
            }
          | {
              readonly kind: "attackHitBonusActionSpell";
            };
      };
    }
  | {
      procedureRef: string &
        import("effect/Brand").Brand<"BattleProcedureExecutionRef">;
      procedure: {
        kind: "unavailableSpellInvocation";
      };
    }
  | {
      procedureRef: string &
        import("effect/Brand").Brand<"BattleProcedureExecutionRef">;
      procedure: {
        readonly effectRef: import("./identity.ts").BattleEffectExecutionRef;
        readonly effectKind: import("./effect-occurrence-source-vocabulary.ts").EffectOccurrenceSourceKind;
        kind: "effectOccurrenceSource";
      };
    }
)[];
export declare function unitSupportProfileKind(
  profile: UnitSupportProcedureExecution,
): UnitSupportProfileKind;
export declare function characterUnitProcedureBindings(
  execution: CharacterExecutionState,
): readonly {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly procedure: CharacterUnitProcedureExecution;
}[];
export type ClassCantripModifier = Extract<
  UnitFeatureProcedureExecution,
  {
    readonly kind: "classCantripDamageModifier";
  }
>["classCantripDamageModifier"];
/**
 * The caster's class cantrip modifiers for cantrips of the class, each with
 * the feature procedure it belongs to (SRD 5.2.1 classes.md: Potent
 * Spellcasting).
 */
export declare function classCantripModifierBindings(
  execution: CharacterExecutionState,
  className: ClassName,
): readonly {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly modifier: ClassCantripModifier;
}[];
export type SpellDamageRollAbilityModifier = Extract<
  UnitSupportProcedureExecution,
  {
    readonly kind: "spellDamageRollAbilityModifier";
  }
>["spellDamageRollAbilityModifier"];
/**
 * The caster's optional ability modifiers for one damage roll of a spell its
 * filter admits (a spell that deals a damage type, or a spell of a school cast
 * through a class's Spellcasting feature), each with the feature procedure it
 * belongs to (SRD 5.2.1 classes.md: Elemental Affinity, Empowered Evocation).
 */
export declare function spellDamageRollAbilityModifierBindings(
  execution: CharacterExecutionState,
): readonly {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly modifier: SpellDamageRollAbilityModifier;
}[];
/** A Unit procedure execution that carries its own kind. */
type CharacterUnitProcedureKindedExecution = Extract<
  UnitFeatureProcedureExecution | UnitSupportProcedureExecution,
  {
    readonly kind: string;
  }
>;
/**
 * An execution kind that both binding forms carry. Restricting the query to
 * these kinds makes a kind renamed on one side a compile error rather than a
 * binding the query silently stops reading.
 */
type CharacterUnitProcedureSharedKind = Extract<
  UnitFeatureProcedureExecution,
  {
    readonly kind: string;
  }
>["kind"] &
  Extract<
    UnitSupportProcedureExecution,
    {
      readonly kind: string;
    }
  >["kind"];
/**
 * The character's Unit procedure executions of one kind, whether bound as a
 * Unit feature or as a support profile. A character built from a sheet binds
 * its species traits as support profiles, so a rule that reads a trait reads
 * both bindings.
 */
export declare function characterUnitProcedureExecutionsOfKind<
  Kind extends CharacterUnitProcedureSharedKind,
>(
  execution: CharacterExecutionState,
  kind: Kind,
): readonly Extract<
  CharacterUnitProcedureKindedExecution,
  {
    readonly kind: Kind;
  }
>[];
export declare function characterUnitProcedure(
  execution: CharacterExecutionState,
  procedureRef: BattleProcedureExecutionRef,
  query: CharacterUnitProcedureQuery,
): CharacterUnitProcedureExecution | undefined;
export declare function characterExecutionWithSpatialMeleeSpellAttackProxyRepeatAttack(
  execution: CharacterExecutionState,
  repeatExecution: RepeatSpatialMeleeSpellAttackProxySpellProcedureExecution,
): CharacterExecutionState;
export declare function characterExecutionWithObjectContactDamageRepeat(
  execution: CharacterExecutionState,
  repeatExecution: ObjectContactDamageRepeatSpellProcedureExecution,
): CharacterExecutionState;
export declare function characterExecutionWithMovableLightReposition(
  execution: CharacterExecutionState,
  repositionExecution: RepositionMovableLightManifestationSpellProcedureExecution,
): CharacterExecutionState;
export declare function characterExecutionWithHeldLightHurl(
  execution: CharacterExecutionState,
  hurlExecution: HeldLightHurlSpellProcedureExecution,
): CharacterExecutionState;
export declare function characterExecutionWithMarkedDamageRiderTransfer(
  execution: CharacterExecutionState,
  transferExecution: MarkedDamageRiderTransferSpellProcedureExecution,
): CharacterExecutionState;
export declare function characterExecutionWithSpellCreatedHeldObjectProcedures(
  execution: CharacterExecutionState,
  procedures: readonly [
    SpellCreatedHeldObjectAttackSpellProcedureExecution,
    SpellCreatedHeldObjectReEvokeSpellProcedureExecution,
  ],
): CharacterExecutionState;
export declare function characterSpellProcedure(
  execution: CharacterExecutionState,
  procedureRef: BattleProcedureExecutionRef,
  liveActor?: {
    readonly combatantId: CombatantId;
    readonly activeEffects: readonly BattleActiveEffect[];
  },
): BattleSpellProcedureExecution | undefined;
export declare function characterSpellProcedureExecution(
  execution: CharacterExecutionState,
  procedureRef: BattleProcedureExecutionRef,
): SpellProcedureExecution | undefined;
export declare function characterRetainedSpellProcedureExecution(
  execution: CharacterExecutionState,
  procedureRef: BattleProcedureExecutionRef,
): SpellProcedureExecution | undefined;
