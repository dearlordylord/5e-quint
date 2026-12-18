import type { SpellCasterRequirements } from "./spell-caster-requirements.ts";
import { damageReductionProfile } from "./damage-reduction.ts";
import { afterHitDamageAndIlluminationProfile } from "./after-hit-damage-and-illumination.ts";
import { afterHitDamageProfile } from "./after-hit-damage.ts";
import { afterHitSaveGatedConditionProfile } from "./after-hit-save-gated-condition.ts";
import { afterHitTimedDamageAndSaveProfile } from "./after-hit-timed-damage-and-save.ts";
import { magicSuppressionEmanationProfile } from "./magic-suppression-emanation.ts";
import { attackBurstSaveDamageProfile } from "./attack-burst-save-damage.ts";
import { perceptionGatedAttackRollDefenseProfile } from "./perception-gated-attack-roll-defense.ts";
import { compelledNextTurnBehaviorProfile } from "./compelled-next-turn-behavior.ts";
import { chainedSpellAttackDamageProfile } from "./chained-spell-attack-damage.ts";
import { chosenDamageResistanceProfile } from "./chosen-damage-resistance.ts";
import { spellEmanationAuraProfile } from "./spell-emanation-aura.ts";
import { conditionImmunityAndTurnStartTemporaryHitPointsProfile } from "./condition-immunity-turn-start-temporary-hit-points.ts";
import { spellDamageZeroHitPointProtectionProfile } from "./damage-zero-hit-point-protection.ts";
import { conditionRemovalProtectionProfile } from "./condition-removal-protection.ts";
import { spellCastInterruptionReactionProfile } from "./spell-cast-interruption-reaction.ts";
import {
  creatureSizeChangeProfile,
  creatureSizeDecreaseProfile,
} from "./creature-size-change.ts";
import { creatureTypeProtectionProfile } from "./creature-type-protection.ts";
import { directConditionProfile } from "./direct-condition.ts";
import { directConditionRemovalProfile } from "./direct-condition-removal.ts";
import { directHitPointRestorationProfile } from "./direct-hit-point-restoration.ts";
import { grantedAreaSaveDamageActionProfile } from "./granted-area-save-damage.ts";
import { movableLightManifestationProfile } from "./movable-illumination-manifestation.ts";
import { grantedAlternateActionCostProfile } from "./bonus-action-dash.ts";
import { fallingCreatureMitigationReactionProfile } from "./falling-creature-mitigation-reaction.ts";
import { persistentAreaTraitProfile } from "./persistent-area-obscurement.ts";
import { persistentAreaSaveConditionProfile } from "./persistent-area-save-condition.ts";
import { directionalPersistentAreaProfile } from "./directional-persistent-area.ts";
import { heldLightHurlProfile } from "./held-light-hurl.ts";
import { heldLightProfile } from "./held-light.ts";
import { compositeTargetBuffWithAftermathProfile } from "./composite-target-buff.ts";
import { saveGatedConditionWithRepeatProfile } from "./staged-save-condition.ts";
import { saveGatedAreaControlProfile } from "./area-control-condition.ts";
import { fixedCostMovementReplacementProfile } from "./fixed-cost-movement-replacement.ts";
import { controlledVerticalSuspensionProfile } from "./levitated-creature.ts";
import { makeStableProfile } from "./make-stable.ts";
import { weaponAttackDamageEnhancementProfile } from "./weapon-attack-enhancement.ts";
import { magicalDarknessPointOriginProfile } from "./magical-darkness-point-origin.ts";
import { markedDamageRiderProfile } from "./marked-damage-rider.ts";
import { duplicateHitInterceptionProfile } from "./duplicate-hit-interception.ts";
import { persistentAreaSaveDamageProfile } from "./persistent-area-save-damage.ts";
import {
  objectContactDamageProfile,
  objectContactDamageRepeatProfile,
} from "./object-contact-damage.ts";
import { objectLightProfile } from "./object-light.ts";
import { ongoingSpellEndProfile } from "./ongoing-spell-end.ts";
import { persistentArmorEffectProfile } from "./persistent-armor-effect.ts";
import { repeatedDamageAllocationProfile } from "./repeated-damage-allocation.ts";
import { rollModifierProfile } from "./roll-modifier.ts";
import { targetingSaveInterdictionProfile } from "./targeting-save-interdiction.ts";
import { saveGatedAttackRollAdvantageProfile } from "./save-gated-attack-roll-advantage.ts";
import { saveGatedConditionImmunityProfile } from "./save-gated-condition-immunity.ts";
import { saveGatedConditionProfile } from "./save-gated-condition.ts";
import { saveGatedDamageProfile } from "./save-gated-damage.ts";
import { scalarBuffProfile } from "./scalar-buff.ts";
import { seeInvisibleObserverSightProfile } from "./see-invisible-observer-sight.ts";
import { selfTransformationModeProfile } from "./self-transformation-mode.ts";
import { selfTeleportProfile } from "./self-teleport.ts";
import { triggeredArmorDefenseProfile } from "./triggered-armor-defense.ts";
import { stagedSaveConditionProfile } from "./hit-point-budget-condition-admission.ts";
import { persistentAreaSaveCompositeProfile } from "./persistent-area-save-composite.ts";
import { saveGatedTurnConstraintBundleProfile } from "./save-gated-turn-constraint-bundle.ts";
import { areaMovementDistanceDamageProfile } from "./area-movement-distance-damage.ts";
import { persistentAreaSaveConditionEscapeProfile } from "./persistent-area-save-condition-escape.ts";
import { spellAttackDamageProfile } from "./spell-attack-damage.ts";
import { spellAttackSequenceProfile } from "./spell-attack-sequence.ts";
import {
  spellCreatedHeldObjectAttackProfile,
  spellCreatedHeldObjectProfile,
  spellCreatedHeldObjectReEvokeProfile,
} from "./spell-created-held-object.ts";
import { spellHostedWeaponAttackProfile } from "./spell-hosted-weapon-attack.ts";
import { spatialMeleeSpellAttackProxyProfile } from "./spatial-melee-spell-attack-proxy.ts";
import { temporaryAbilityCheckRollModeProfile } from "./temporary-ability-check-roll-mode.ts";
import { linkedDefenseResistanceDamageShareProfile } from "./linked-defense-damage-share-profile.ts";
import { weaponAttackOverrideProfile } from "./weapon-attack-override.ts";
import { weaponDamageRiderProfile } from "./weapon-damage-rider.ts";
import type { BattleSpellProcedureKey } from "../../character-execution.ts";
import type { SpellProcedureExecutionRegistry } from "./execution-registry.ts";
import type { SpellProcedureExecutionDeclaration } from "./execution-profile.ts";
import type {
  SpellProcedureMechanicsInspection,
  SpellMechanicsAdmissionSource,
  SpellMechanicsInspectionView,
  SpellProcedureAdmissionIssue,
} from "./spell-mechanics-admission.ts";
import type {
  StaticSpellMechanicsAdmissionDeclaration,
  StaticSpellMechanicsOwnerKey,
} from "./spell-mechanics-admission.ts";
type SpellProcedureRegistrationSource = {
  readonly procedure: BattleSpellProcedureKey;
} & (
  | {
      readonly admitMechanics: (
        source: SpellMechanicsAdmissionSource,
      ) => SpellMechanicsInspectionView;
    }
  | {
      readonly admission: "synthesized";
    }
);
type RegisteredProfileDeclaration<
  Profile extends SpellProcedureRegistrationSource,
> = {
  readonly procedure: Profile["procedure"];
  readonly execution: SpellProcedureExecutionDeclaration<Profile["procedure"]>;
} & (Profile extends {
  readonly admitMechanics: infer Admission extends (
    source: SpellMechanicsAdmissionSource,
  ) => SpellMechanicsInspectionView;
}
  ? {
      readonly admission: {
        readonly kind: "authored";
        readonly admitMechanics: (source: SpellMechanicsAdmissionSource) =>
          | Exclude<
              ReturnType<Admission>,
              {
                readonly tag: "supported";
              }
            >
          | (Extract<
              ReturnType<Admission>,
              {
                readonly tag: "supported";
              }
            > & {
              readonly admitted: {
                readonly casterRequirements: SpellCasterRequirements;
              };
            });
      };
    }
  : {
      readonly admission: {
        readonly kind: "synthesized";
      };
    });
type RegisteredStaticSpellMechanicsDeclaration<
  P extends StaticSpellMechanicsOwnerKey,
  Facts extends object,
  Issue extends SpellProcedureAdmissionIssue<P>,
> = {
  readonly procedure: P;
  readonly admission: {
    readonly kind: "authored";
    readonly admitMechanics: StaticSpellMechanicsAdmissionDeclaration<
      P,
      Facts,
      Issue
    >["admitMechanics"];
  };
};
declare const REGISTERED_STATIC_SPELL_MECHANICS_DECLARATIONS: {
  spawnedCompanionLifecycle: RegisteredStaticSpellMechanicsDeclaration<
    "spawnedCompanionLifecycle",
    import("./spawned-companion-lifecycle-admission.ts").SpawnedCompanionLifecycleMechanicsFacts,
    import("./spawned-companion-lifecycle-admission.ts").SpawnedCompanionLifecycleIssue
  >;
  glyphDurableOccurrence: RegisteredStaticSpellMechanicsDeclaration<
    "glyphDurableOccurrence",
    import("../glyph-durable-occurrence.ts").GlyphDurableOccurrenceMechanicsFacts,
    import("../glyph-durable-occurrence.ts").GlyphDurableOccurrenceAdmissionIssue
  >;
};
export type RegisteredStaticSpellMechanicsDeclarations =
  typeof REGISTERED_STATIC_SPELL_MECHANICS_DECLARATIONS;
export declare function registeredStaticSpellMechanicsDeclarations(): RegisteredStaticSpellMechanicsDeclarations;
type DamageReductionRegistration = RegisteredProfileDeclaration<
  typeof damageReductionProfile
>;
type RollModifierRegistration = RegisteredProfileDeclaration<
  typeof rollModifierProfile
>;
type MakeStableRegistration = RegisteredProfileDeclaration<
  typeof makeStableProfile
>;
type HeldLightRegistration = RegisteredProfileDeclaration<
  typeof heldLightProfile
>;
type HeldLightHurlRegistration = RegisteredProfileDeclaration<
  typeof heldLightHurlProfile
>;
type ObjectLightRegistration = RegisteredProfileDeclaration<
  typeof objectLightProfile
>;
type TemporaryAbilityCheckRollModeRegistration = RegisteredProfileDeclaration<
  typeof temporaryAbilityCheckRollModeProfile
>;
type PerceptionGatedAttackRollDefenseRegistration =
  RegisteredProfileDeclaration<typeof perceptionGatedAttackRollDefenseProfile>;
type SeeInvisibleObserverSightRegistration = RegisteredProfileDeclaration<
  typeof seeInvisibleObserverSightProfile
>;
type DuplicateHitInterceptionRegistration = RegisteredProfileDeclaration<
  typeof duplicateHitInterceptionProfile
>;
type PersistentArmorEffectRegistration = RegisteredProfileDeclaration<
  typeof persistentArmorEffectProfile
>;
type WeaponAttackDamageEnhancementRegistration = RegisteredProfileDeclaration<
  typeof weaponAttackDamageEnhancementProfile
>;
type LinkedDefenseResistanceDamageShareRegistration =
  RegisteredProfileDeclaration<
    typeof linkedDefenseResistanceDamageShareProfile
  >;
type CreatureTypeProtectionRegistration = RegisteredProfileDeclaration<
  typeof creatureTypeProtectionProfile
>;
type ConditionRemovalProtectionRegistration = RegisteredProfileDeclaration<
  typeof conditionRemovalProtectionProfile
>;
type SpellDamageZeroHitPointProtectionRegistration =
  RegisteredProfileDeclaration<typeof spellDamageZeroHitPointProtectionProfile>;
type ChosenDamageResistanceRegistration = RegisteredProfileDeclaration<
  typeof chosenDamageResistanceProfile
>;
type SpellEmanationAuraRegistration = RegisteredProfileDeclaration<
  typeof spellEmanationAuraProfile
>;
type CompositeTargetBuffWithAftermathRegistration =
  RegisteredProfileDeclaration<typeof compositeTargetBuffWithAftermathProfile>;
type DirectConditionRegistration = RegisteredProfileDeclaration<
  typeof directConditionProfile
>;
type DirectConditionRemovalRegistration = RegisteredProfileDeclaration<
  typeof directConditionRemovalProfile
>;
type ConditionImmunityAndTurnStartTemporaryHitPointsRegistration =
  RegisteredProfileDeclaration<
    typeof conditionImmunityAndTurnStartTemporaryHitPointsProfile
  >;
type CreatureSizeIncreaseRegistration = RegisteredProfileDeclaration<
  typeof creatureSizeChangeProfile
>;
type CreatureSizeDecreaseRegistration = RegisteredProfileDeclaration<
  typeof creatureSizeDecreaseProfile
>;
type ControlledVerticalSuspensionRegistration = RegisteredProfileDeclaration<
  typeof controlledVerticalSuspensionProfile
>;
type ScalarBuffRegistration = RegisteredProfileDeclaration<
  typeof scalarBuffProfile
>;
type DirectHitPointRestorationRegistration = RegisteredProfileDeclaration<
  typeof directHitPointRestorationProfile
>;
type GrantedAlternateActionCostRegistration = RegisteredProfileDeclaration<
  typeof grantedAlternateActionCostProfile
>;
type FixedCostMovementReplacementRegistration = RegisteredProfileDeclaration<
  typeof fixedCostMovementReplacementProfile
>;
type FallingCreatureMitigationReactionRegistration =
  RegisteredProfileDeclaration<typeof fallingCreatureMitigationReactionProfile>;
type SelfTeleportRegistration = RegisteredProfileDeclaration<
  typeof selfTeleportProfile
>;
type SelfTransformationModeRegistration = RegisteredProfileDeclaration<
  typeof selfTransformationModeProfile
>;
type GrantedAreaSaveDamageActionRegistration = RegisteredProfileDeclaration<
  typeof grantedAreaSaveDamageActionProfile
>;
type TargetingSaveInterdictionRegistration = RegisteredProfileDeclaration<
  typeof targetingSaveInterdictionProfile
>;
type MarkedDamageRiderRegistration = RegisteredProfileDeclaration<
  typeof markedDamageRiderProfile
>;
type WeaponDamageRiderRegistration = RegisteredProfileDeclaration<
  typeof weaponDamageRiderProfile
>;
type AfterHitDamageRegistration = RegisteredProfileDeclaration<
  typeof afterHitDamageProfile
>;
type AfterHitSaveGatedConditionRegistration = RegisteredProfileDeclaration<
  typeof afterHitSaveGatedConditionProfile
>;
type AfterHitTimedDamageAndSaveRegistration = RegisteredProfileDeclaration<
  typeof afterHitTimedDamageAndSaveProfile
>;
type AfterHitDamageAndIlluminationRegistration = RegisteredProfileDeclaration<
  typeof afterHitDamageAndIlluminationProfile
>;
type WeaponAttackOverrideRegistration = RegisteredProfileDeclaration<
  typeof weaponAttackOverrideProfile
>;
type SpellHostedWeaponAttackRegistration = RegisteredProfileDeclaration<
  typeof spellHostedWeaponAttackProfile
>;
type SaveGatedDamageRegistration = RegisteredProfileDeclaration<
  typeof saveGatedDamageProfile
>;
type SaveGatedConditionRegistration = RegisteredProfileDeclaration<
  typeof saveGatedConditionProfile
>;
type SaveGatedConditionImmunityRegistration = RegisteredProfileDeclaration<
  typeof saveGatedConditionImmunityProfile
>;
type SaveGatedAttackRollAdvantageRegistration = RegisteredProfileDeclaration<
  typeof saveGatedAttackRollAdvantageProfile
>;
type StagedSaveConditionRegistration = RegisteredProfileDeclaration<
  typeof stagedSaveConditionProfile
>;
type SaveGatedConditionWithRepeatRegistration = RegisteredProfileDeclaration<
  typeof saveGatedConditionWithRepeatProfile
>;
type SaveGatedAreaControlRegistration = RegisteredProfileDeclaration<
  typeof saveGatedAreaControlProfile
>;
type SaveGatedTurnConstraintBundleRegistration = RegisteredProfileDeclaration<
  typeof saveGatedTurnConstraintBundleProfile
>;
type PersistentAreaSaveConditionRegistration = RegisteredProfileDeclaration<
  typeof persistentAreaSaveConditionProfile
>;
type DirectionalPersistentAreaRegistration = RegisteredProfileDeclaration<
  typeof directionalPersistentAreaProfile
>;
type PersistentAreaSaveDamageRegistration = RegisteredProfileDeclaration<
  typeof persistentAreaSaveDamageProfile
>;
type PersistentAreaTraitRegistration = RegisteredProfileDeclaration<
  typeof persistentAreaTraitProfile
>;
type AreaMovementDistanceDamageRegistration = RegisteredProfileDeclaration<
  typeof areaMovementDistanceDamageProfile
>;
type PersistentAreaSaveConditionEscapeRegistration =
  RegisteredProfileDeclaration<typeof persistentAreaSaveConditionEscapeProfile>;
type PersistentAreaSaveCompositeRegistration = RegisteredProfileDeclaration<
  typeof persistentAreaSaveCompositeProfile
>;
type MagicalDarknessPointOriginRegistration = RegisteredProfileDeclaration<
  typeof magicalDarknessPointOriginProfile
>;
type MagicSuppressionEmanationRegistration = RegisteredProfileDeclaration<
  typeof magicSuppressionEmanationProfile
>;
type CompelledNextTurnBehaviorRegistration = RegisteredProfileDeclaration<
  typeof compelledNextTurnBehaviorProfile
>;
type SpellCastInterruptionReactionRegistration = RegisteredProfileDeclaration<
  typeof spellCastInterruptionReactionProfile
>;
type TriggeredArmorDefenseRegistration = RegisteredProfileDeclaration<
  typeof triggeredArmorDefenseProfile
>;
type SpellAttackDamageRegistration = RegisteredProfileDeclaration<
  typeof spellAttackDamageProfile
>;
type SpellAttackSequenceRegistration = RegisteredProfileDeclaration<
  typeof spellAttackSequenceProfile
>;
type SpellCreatedHeldObjectRegistration = RegisteredProfileDeclaration<
  typeof spellCreatedHeldObjectProfile
>;
type SpellCreatedHeldObjectAttackRegistration = RegisteredProfileDeclaration<
  typeof spellCreatedHeldObjectAttackProfile
>;
type SpellCreatedHeldObjectReEvokeRegistration = RegisteredProfileDeclaration<
  typeof spellCreatedHeldObjectReEvokeProfile
>;
type SpatialMeleeSpellAttackProxyRegistration = RegisteredProfileDeclaration<
  typeof spatialMeleeSpellAttackProxyProfile
>;
type ObjectContactDamageRegistration = RegisteredProfileDeclaration<
  typeof objectContactDamageProfile
>;
type ObjectContactDamageRepeatRegistration = RegisteredProfileDeclaration<
  typeof objectContactDamageRepeatProfile
>;
type OngoingSpellEndRegistration = RegisteredProfileDeclaration<
  typeof ongoingSpellEndProfile
>;
type ChainedSpellAttackDamageRegistration = RegisteredProfileDeclaration<
  typeof chainedSpellAttackDamageProfile
>;
type AttackBurstSaveDamageRegistration = RegisteredProfileDeclaration<
  typeof attackBurstSaveDamageProfile
>;
type RepeatedDamageAllocationRegistration = RegisteredProfileDeclaration<
  typeof repeatedDamageAllocationProfile
>;
type MovableLightManifestationRegistration = RegisteredProfileDeclaration<
  typeof movableLightManifestationProfile
>;
declare const REGISTERED_INVOCATION_SPELL_PROCEDURE_DECLARATIONS: {
  damageReduction: DamageReductionRegistration;
  rollModifier: RollModifierRegistration;
  makeStable: MakeStableRegistration;
  heldLight: HeldLightRegistration;
  heldLightHurl: HeldLightHurlRegistration;
  objectLight: ObjectLightRegistration;
  temporaryAbilityCheckRollMode: TemporaryAbilityCheckRollModeRegistration;
  perceptionGatedAttackRollDefense: PerceptionGatedAttackRollDefenseRegistration;
  seeInvisibleObserverSight: SeeInvisibleObserverSightRegistration;
  duplicateHitInterception: DuplicateHitInterceptionRegistration;
  persistentArmorEffect: PersistentArmorEffectRegistration;
  weaponAttackDamageEnhancement: WeaponAttackDamageEnhancementRegistration;
  linkedDefenseResistanceDamageShare: LinkedDefenseResistanceDamageShareRegistration;
  creatureTypeProtection: CreatureTypeProtectionRegistration;
  conditionRemovalProtection: ConditionRemovalProtectionRegistration;
  spellDamageZeroHitPointProtection: SpellDamageZeroHitPointProtectionRegistration;
  chosenDamageResistance: ChosenDamageResistanceRegistration;
  spellEmanationAura: SpellEmanationAuraRegistration;
  compositeTargetBuffWithAftermath: CompositeTargetBuffWithAftermathRegistration;
  directCondition: DirectConditionRegistration;
  directConditionRemoval: DirectConditionRemovalRegistration;
  conditionImmunityAndTurnStartTemporaryHitPoints: ConditionImmunityAndTurnStartTemporaryHitPointsRegistration;
  creatureSizeIncrease: CreatureSizeIncreaseRegistration;
  creatureSizeDecrease: CreatureSizeDecreaseRegistration;
  controlledVerticalSuspension: ControlledVerticalSuspensionRegistration;
  scalarBuff: ScalarBuffRegistration;
  directHitPointRestoration: DirectHitPointRestorationRegistration;
  grantedAlternateActionCost: GrantedAlternateActionCostRegistration;
  fixedCostMovementReplacement: FixedCostMovementReplacementRegistration;
  fallingCreatureMitigationReaction: FallingCreatureMitigationReactionRegistration;
  selfTeleport: SelfTeleportRegistration;
  selfTransformationMode: SelfTransformationModeRegistration;
  grantedAreaSaveDamageAction: GrantedAreaSaveDamageActionRegistration;
  targetingSaveInterdiction: TargetingSaveInterdictionRegistration;
  markedDamageRider: MarkedDamageRiderRegistration;
  weaponDamageRider: WeaponDamageRiderRegistration;
  afterHitDamage: AfterHitDamageRegistration;
  afterHitSaveGatedCondition: AfterHitSaveGatedConditionRegistration;
  afterHitTimedDamageAndSave: AfterHitTimedDamageAndSaveRegistration;
  afterHitDamageAndIllumination: AfterHitDamageAndIlluminationRegistration;
  weaponAttackOverride: WeaponAttackOverrideRegistration;
  spellHostedWeaponAttack: SpellHostedWeaponAttackRegistration;
  saveGatedDamage: SaveGatedDamageRegistration;
  saveGatedCondition: SaveGatedConditionRegistration;
  saveGatedConditionImmunity: SaveGatedConditionImmunityRegistration;
  saveGatedAttackRollAdvantage: SaveGatedAttackRollAdvantageRegistration;
  abilityD20TestRollModeSaveGate: RegisteredProfileDeclaration<{
    procedure: "abilityD20TestRollModeSaveGate";
    executionSchema: import("./execution-profile.ts").SpellProcedureExecutionSchema<{
      readonly access: import("effect/Schema").Union<
        readonly [
          import("effect/Schema").Struct<{
            readonly tag: import("effect/Schema").Literal<"prepared">;
          }>,
          import("effect/Schema").Struct<{
            readonly tag: import("effect/Schema").Literal<"statBlockLeveled">;
            readonly invocationRef: import("effect/Schema").Struct<{
              readonly procedureRef: import("effect/Schema").brand<
                import("effect/Schema").brand<
                  import("effect/Schema").Trimmed,
                  "BattleProcedureExecutionRef"
                >,
                "BattleStatBlockProcedureExecutionRef"
              >;
              readonly groupOrdinal: import("effect/Schema").brand<
                import("effect/Schema").Number,
                "StatBlockSpellcastingGroupOrdinal"
              >;
              readonly invocationOrdinal: import("effect/Schema").brand<
                import("effect/Schema").Number,
                "StatBlockSpellcastingInvocationOrdinal"
              >;
            }>;
          }>,
        ]
      >;
      readonly resource: import("effect/Schema").Union<
        readonly [
          import("effect/Schema").Union<
            readonly [
              import("effect/Schema").Struct<{
                readonly tag: import("effect/Schema").Literal<"statBlockAtWill">;
                readonly castLevel: import("effect/Schema").brand<
                  import("effect/Schema").Number,
                  "SpellSlotLevel"
                >;
              }>,
              import("effect/Schema").Struct<{
                readonly tag: import("effect/Schema").Literal<"statBlockLimited">;
                readonly castLevel: import("effect/Schema").brand<
                  import("effect/Schema").Number,
                  "SpellSlotLevel"
                >;
                readonly resourcePoolRef: import("effect/Schema").brand<
                  import("effect/Schema").Trimmed,
                  "BattleResourcePoolExecutionRef"
                >;
              }>,
            ]
          >,
          import("effect/Schema").Struct<{
            readonly tag: import("effect/Schema").Literal<"spellSlot">;
            readonly slotLevel: import("effect/Schema").brand<
              import("effect/Schema").Number,
              "SpellSlotLevel"
            >;
          }>,
          import("effect/Schema").Struct<{
            readonly tag: import("effect/Schema").Literal<"spellAccessFreeCast">;
            readonly castLevel: import("effect/Schema").brand<
              import("effect/Schema").Number,
              "SpellSlotLevel"
            >;
            readonly resourcePoolRef: import("effect/Schema").brand<
              import("effect/Schema").Trimmed,
              "BattleResourcePoolExecutionRef"
            >;
          }>,
        ]
      >;
      readonly procedure: import("effect/Schema").Literal<"abilityD20TestRollModeSaveGate">;
      readonly spellRuleFacts: import("effect/Schema").Struct<{
        readonly level: import("effect/Schema").Literals<
          readonly [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
        >;
        readonly school: import("effect/Schema").Literals<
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
        readonly range: import("effect/Schema").Union<
          readonly [
            import("effect/Schema").Struct<{
              readonly kind: import("effect/Schema").Literal<"self">;
            }>,
            import("effect/Schema").Struct<{
              readonly kind: import("effect/Schema").Literal<"touch">;
            }>,
            import("effect/Schema").Struct<{
              readonly kind: import("effect/Schema").Literal<"unlimited">;
            }>,
            import("effect/Schema").Struct<{
              readonly kind: import("effect/Schema").Literal<"point">;
              readonly feet: import("effect/Schema").Union<
                readonly [
                  import("effect/Schema").brand<
                    import("effect/Schema").Number,
                    "DistanceFeet"
                  >,
                  import("effect/Schema").Codec<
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
        readonly duration: import("effect/Schema").Codec<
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
        readonly components: import("effect/Schema").Struct<{
          readonly verbal: import("effect/Schema").Boolean;
          readonly somatic: import("effect/Schema").Boolean;
          readonly hasMaterial: import("effect/Schema").Boolean;
          readonly hasPricedOrConsumedMaterial: import("effect/Schema").Boolean;
        }>;
        readonly twinnedTargetCount: import("effect/Schema").Union<
          readonly [
            import("effect/Schema").Struct<{
              readonly base: import("effect/Schema").Finite;
              readonly baseLevel: import("effect/Schema").Finite;
            }>,
            import("effect/Schema").Null,
          ]
        >;
        readonly castingSource: import("effect/Schema").Union<
          readonly [
            import("effect/Schema").Union<
              readonly [
                import("effect/Schema").Struct<{
                  readonly tag: import("effect/Schema").Literal<"statBlock">;
                  readonly invocationRef: import("effect/Schema").Struct<{
                    readonly procedureRef: import("effect/Schema").brand<
                      import("effect/Schema").brand<
                        import("effect/Schema").Trimmed,
                        "BattleProcedureExecutionRef"
                      >,
                      "BattleStatBlockProcedureExecutionRef"
                    >;
                    readonly groupOrdinal: import("effect/Schema").brand<
                      import("effect/Schema").Number,
                      "StatBlockSpellcastingGroupOrdinal"
                    >;
                    readonly invocationOrdinal: import("effect/Schema").brand<
                      import("effect/Schema").Number,
                      "StatBlockSpellcastingInvocationOrdinal"
                    >;
                  }>;
                  readonly abilityModifier: import("effect/Schema").brand<
                    import("effect/Schema").Number,
                    "AbilityModifier"
                  >;
                  readonly spellSaveDc: import("effect/Schema").OptionFromNullOr<
                    import("effect/Schema").brand<
                      import("effect/Schema").Number,
                      "DifficultyClass"
                    >
                  >;
                  readonly spellAttackBonus: import("effect/Schema").OptionFromNullOr<
                    import("effect/Schema").brand<
                      import("effect/Schema").Number,
                      "AttackBonus"
                    >
                  >;
                  readonly castingTime: import("effect/Schema").Union<
                    readonly [
                      import("effect/Schema").Struct<{
                        readonly kind: import("effect/Schema").Literal<"action">;
                        readonly ritual: import("effect/Schema").optionalKey<
                          import("effect/Schema").Literal<true>
                        >;
                      }>,
                      import("effect/Schema").Struct<{
                        readonly kind: import("effect/Schema").Literal<"bonus_action">;
                        readonly trigger: import("effect/Schema").optionalKey<
                          import("effect/Schema").Struct<{
                            readonly kind: import("effect/Schema").Literal<"attack_outcome">;
                            readonly on: import("effect/Schema").Literal<"attack_hit">;
                            readonly filter: import("effect/Schema").optionalKey<
                              typeof import("@dnd/surface/surface/schema-attack-outcome.ts").AttackOutcomeFilter
                            >;
                          }>
                        >;
                      }>,
                      import("effect/Schema").Struct<{
                        readonly kind: import("effect/Schema").Literal<"reaction">;
                        readonly trigger: import("effect/Schema").Codec<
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
                      import("effect/Schema").Struct<{
                        readonly kind: import("effect/Schema").Literal<"minutes">;
                        readonly amount: import("effect/Schema").Number;
                        readonly ritual: import("effect/Schema").Boolean;
                      }>,
                      import("effect/Schema").Struct<{
                        readonly kind: import("effect/Schema").Literal<"hours">;
                        readonly amount: import("effect/Schema").Number;
                        readonly ritual: import("effect/Schema").Boolean;
                      }>,
                    ]
                  >;
                  readonly actionCost: import("effect/Schema").Literal<"magicAction">;
                }>,
                import("effect/Schema").Struct<{
                  readonly tag: import("effect/Schema").Literal<"statBlock">;
                  readonly invocationRef: import("effect/Schema").Struct<{
                    readonly procedureRef: import("effect/Schema").brand<
                      import("effect/Schema").brand<
                        import("effect/Schema").Trimmed,
                        "BattleProcedureExecutionRef"
                      >,
                      "BattleStatBlockProcedureExecutionRef"
                    >;
                    readonly groupOrdinal: import("effect/Schema").brand<
                      import("effect/Schema").Number,
                      "StatBlockSpellcastingGroupOrdinal"
                    >;
                    readonly invocationOrdinal: import("effect/Schema").brand<
                      import("effect/Schema").Number,
                      "StatBlockSpellcastingInvocationOrdinal"
                    >;
                  }>;
                  readonly abilityModifier: import("effect/Schema").brand<
                    import("effect/Schema").Number,
                    "AbilityModifier"
                  >;
                  readonly spellSaveDc: import("effect/Schema").OptionFromNullOr<
                    import("effect/Schema").brand<
                      import("effect/Schema").Number,
                      "DifficultyClass"
                    >
                  >;
                  readonly spellAttackBonus: import("effect/Schema").OptionFromNullOr<
                    import("effect/Schema").brand<
                      import("effect/Schema").Number,
                      "AttackBonus"
                    >
                  >;
                  readonly castingTime: import("effect/Schema").refine<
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
                    import("effect/Schema").Union<
                      readonly [
                        import("effect/Schema").Struct<{
                          readonly kind: import("effect/Schema").Literal<"action">;
                          readonly ritual: import("effect/Schema").optionalKey<
                            import("effect/Schema").Literal<true>
                          >;
                        }>,
                        import("effect/Schema").Struct<{
                          readonly kind: import("effect/Schema").Literal<"bonus_action">;
                          readonly trigger: import("effect/Schema").optionalKey<
                            import("effect/Schema").Struct<{
                              readonly kind: import("effect/Schema").Literal<"attack_outcome">;
                              readonly on: import("effect/Schema").Literal<"attack_hit">;
                              readonly filter: import("effect/Schema").optionalKey<
                                typeof import("@dnd/surface/surface/schema-attack-outcome.ts").AttackOutcomeFilter
                              >;
                            }>
                          >;
                        }>,
                        import("effect/Schema").Struct<{
                          readonly kind: import("effect/Schema").Literal<"reaction">;
                          readonly trigger: import("effect/Schema").Codec<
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
                        import("effect/Schema").Struct<{
                          readonly kind: import("effect/Schema").Literal<"minutes">;
                          readonly amount: import("effect/Schema").Number;
                          readonly ritual: import("effect/Schema").Boolean;
                        }>,
                        import("effect/Schema").Struct<{
                          readonly kind: import("effect/Schema").Literal<"hours">;
                          readonly amount: import("effect/Schema").Number;
                          readonly ritual: import("effect/Schema").Boolean;
                        }>,
                      ]
                    >
                  >;
                  readonly actionCost: import("effect/Schema").Literal<"bonusAction">;
                }>,
              ]
            >,
            import("effect/Schema").Struct<{
              readonly tag: import("effect/Schema").Literal<"classSpellcasting">;
              readonly className: import("effect/Schema").Literals<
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
              readonly abilityModifier: import("effect/Schema").brand<
                import("effect/Schema").Number,
                "AbilityModifier"
              >;
            }>,
            import("effect/Schema").Struct<{
              readonly tag: import("effect/Schema").Literal<"spellAccess">;
              readonly spellAccessRef: import("effect/Schema").brand<
                import("effect/Schema").Trimmed,
                "BattleSpellAccessExecutionRef"
              >;
              readonly abilityModifier: import("effect/Schema").brand<
                import("effect/Schema").Number,
                "AbilityModifier"
              >;
            }>,
          ]
        >;
      }>;
      readonly actionCost: import("effect/Schema").Literal<"magicAction">;
      readonly ability: import("effect/Schema").Literal<"con">;
      readonly dc: import("effect/Schema").Union<
        readonly [
          import("effect/Schema").Struct<{
            readonly kind: import("effect/Schema").Literal<"caster_spell_save_dc">;
          }>,
          import("effect/Schema").Struct<{
            readonly kind: import("effect/Schema").Literal<"fixed">;
            readonly dc: import("effect/Schema").Finite;
          }>,
          import("effect/Schema").Struct<{
            readonly kind: import("effect/Schema").Literal<"weapon_attack_dc">;
            readonly base: import("effect/Schema").Finite;
          }>,
          import("effect/Schema").Struct<{
            readonly kind: import("effect/Schema").Literal<"innate_dc">;
            readonly base: import("effect/Schema").Finite;
            readonly ability: import("effect/Schema").Literals<
              readonly ["str", "dex", "con", "int", "wis", "cha"]
            >;
          }>,
        ]
      >;
      readonly targeting: import("effect/Schema").Struct<{
        readonly kind: import("effect/Schema").Literal<"targetList">;
        readonly minTargets: import("effect/Schema").Literal<1>;
        readonly maxTargets: import("effect/Schema").Literal<1>;
      }>;
      readonly rangeFeet: import("effect/Schema").brand<
        import("effect/Schema").Number,
        "MovementFeet"
      >;
      readonly successEffect: import("effect/Schema").Struct<{
        readonly effectRef: import("effect/Schema").optionalKey<
          import("effect/Schema").Never
        >;
        readonly kind: import("effect/Schema").Literal<"nextAttackRollBySelf">;
        readonly sourceCombatantId: import("effect/Schema").brand<
          import("effect/Schema").brand<
            import("effect/Schema").Trimmed,
            "CreatureId"
          >,
          "CombatantId"
        >;
        readonly mode: import("effect/Schema").Literal<"disadvantage">;
        readonly expiresAt: import("effect/Schema").Struct<{
          readonly kind: import("effect/Schema").Literal<"startOfTurn">;
          readonly combatantId: import("effect/Schema").brand<
            import("effect/Schema").brand<
              import("effect/Schema").Trimmed,
              "CreatureId"
            >,
            "CombatantId"
          >;
        }>;
      }>;
      readonly failedSaveEffect: import("effect/Schema").Struct<{
        readonly effectRef: import("effect/Schema").optionalKey<
          import("effect/Schema").Never
        >;
        readonly kind: import("effect/Schema").Literal<"abilityD20TestRollModeEndTurnSave">;
        readonly sourceCombatantId: import("effect/Schema").brand<
          import("effect/Schema").brand<
            import("effect/Schema").Trimmed,
            "CreatureId"
          >,
          "CombatantId"
        >;
        readonly ability: import("effect/Schema").Literal<"str">;
        readonly mode: import("effect/Schema").Literal<"disadvantage">;
        readonly save: import("effect/Schema").Struct<{
          readonly ability: import("effect/Schema").Literal<"con">;
          readonly dc: import("effect/Schema").Struct<{
            readonly kind: import("effect/Schema").Literal<"caster_spell_save_dc">;
          }>;
        }>;
        readonly expiresAt: import("effect/Schema").Struct<{
          readonly kind: import("effect/Schema").Literal<"concentration">;
          readonly combatantId: import("effect/Schema").brand<
            import("effect/Schema").brand<
              import("effect/Schema").Trimmed,
              "CreatureId"
            >,
            "CombatantId"
          >;
          readonly durationTicks: import("effect/Schema").brand<
            import("effect/Schema").Number,
            "ElapsedTimeTicks"
          >;
        }>;
      }>;
      readonly failedSaveDamagePenaltyEffect: import("effect/Schema").Struct<{
        readonly effectRef: import("effect/Schema").optionalKey<
          import("effect/Schema").Never
        >;
        readonly kind: import("effect/Schema").Literal<"sourceDamageRollPenalty">;
        readonly sourceCombatantId: import("effect/Schema").brand<
          import("effect/Schema").brand<
            import("effect/Schema").Trimmed,
            "CreatureId"
          >,
          "CombatantId"
        >;
        readonly amount: import("effect/Schema").Struct<{
          readonly dice: import("effect/Schema").Literal<1>;
          readonly dieSize: import("effect/Schema").Literal<8>;
        }>;
        readonly expiresAt: import("effect/Schema").Struct<{
          readonly kind: import("effect/Schema").Literal<"concentration">;
          readonly combatantId: import("effect/Schema").brand<
            import("effect/Schema").brand<
              import("effect/Schema").Trimmed,
              "CreatureId"
            >,
            "CombatantId"
          >;
          readonly durationTicks: import("effect/Schema").brand<
            import("effect/Schema").Number,
            "ElapsedTimeTicks"
          >;
        }>;
      }>;
    }>;
    casterRequirements: (
      facts: import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts &
        import("./_save-gate-helpers.ts").AbilityD20TestRollModeSaveGateMechanicsFacts & {},
    ) => {
      spellAttackBonus: "unused";
      spellSaveDc: "required" | "unused";
    };
    admitMechanics: (
      source: SpellMechanicsAdmissionSource,
    ) => SpellProcedureMechanicsInspection<
      "abilityD20TestRollModeSaveGate",
      import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts &
        import("./_save-gate-helpers.ts").AbilityD20TestRollModeSaveGateMechanicsFacts & {},
      | (Omit<
          Omit<
            {
              readonly access: import("../../battle-state-execution.ts").LeveledSpellAccess;
              readonly resource: import("../../battle-state-execution.ts").LeveledSpellInvocationResource;
              readonly procedure: "abilityD20TestRollModeSaveGate";
              readonly spell: import("../../battle-state-execution.ts").BattleSpellAdmissionSource;
              readonly actionCost: "magicAction";
              readonly ability: Extract<
                import("@dnd/surface/surface/types.ts").Ability,
                "con"
              >;
              readonly dc: import("@dnd/surface/surface/types.ts").DcSource;
              readonly targeting: Extract<
                import("../../battle-state-execution.ts").SpellTargeting,
                {
                  readonly kind: "targetList";
                }
              >;
              readonly rangeFeet: import("@dnd/shared/types.ts").MovementFeet;
              readonly successEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                Extract<
                  Extract<
                    import("../../battle-state-execution.ts").BattleActiveEffect,
                    import("../../active-effect/types.ts").BattleSpellEffectBase
                  >,
                  {
                    readonly kind: "nextAttackRollBySelf";
                  }
                >
              >;
              readonly failedSaveEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                Extract<
                  import("../../battle-state-execution.ts").BattleActiveEffect,
                  {
                    readonly kind: "abilityD20TestRollModeEndTurnSave";
                  }
                >
              >;
              readonly failedSaveDamagePenaltyEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                Extract<
                  import("../../battle-state-execution.ts").BattleActiveEffect,
                  {
                    readonly kind: "sourceDamageRollPenalty";
                  }
                >
              >;
            },
            "access" | "actionCost" | "resource" | "spell"
          > & {
            readonly spell: import("../../procedure-execution/spell-combining-key.ts").SpellAdmissionIdentity & {
              readonly mechanics: import("@dnd/surface/surface/types.ts").SpellMechanics;
              readonly spellDefinitionRuleFacts: import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts;
              readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").SpellCastingSource;
              readonly spellAccessFreeCastResourcePoolRefs: readonly import("../../identity.ts").BattleResourcePoolExecutionRef[];
            } & {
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
              readonly spellDefinitionRuleFacts: {
                readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
              };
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
            readonly actionCost: "magicAction";
          },
          "procedure" | "spell"
        > & {
          readonly procedure: "abilityD20TestRollModeSaveGate";
          readonly spell: Pick<
            import("../../procedure-execution/spell-combining-key.ts").SpellAdmissionIdentity & {
              readonly mechanics: import("@dnd/surface/surface/types.ts").SpellMechanics;
              readonly spellDefinitionRuleFacts: import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts;
              readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").SpellCastingSource;
              readonly spellAccessFreeCastResourcePoolRefs: readonly import("../../identity.ts").BattleResourcePoolExecutionRef[];
            } & {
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
              readonly spellDefinitionRuleFacts: {
                readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
              };
            },
            | "castingSource"
            | "id"
            | "name"
            | "spellAccessFreeCastResourcePoolRefs"
            | "spellCombiningKey"
            | "spellDefinitionRuleFacts"
          >;
        })
      | (Omit<
          Omit<
            {
              readonly access: import("../../battle-state-execution.ts").LeveledSpellAccess;
              readonly resource: import("../../battle-state-execution.ts").LeveledSpellInvocationResource;
              readonly procedure: "abilityD20TestRollModeSaveGate";
              readonly spell: import("../../battle-state-execution.ts").BattleSpellAdmissionSource;
              readonly actionCost: "magicAction";
              readonly ability: Extract<
                import("@dnd/surface/surface/types.ts").Ability,
                "con"
              >;
              readonly dc: import("@dnd/surface/surface/types.ts").DcSource;
              readonly targeting: Extract<
                import("../../battle-state-execution.ts").SpellTargeting,
                {
                  readonly kind: "targetList";
                }
              >;
              readonly rangeFeet: import("@dnd/shared/types.ts").MovementFeet;
              readonly successEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                Extract<
                  Extract<
                    import("../../battle-state-execution.ts").BattleActiveEffect,
                    import("../../active-effect/types.ts").BattleSpellEffectBase
                  >,
                  {
                    readonly kind: "nextAttackRollBySelf";
                  }
                >
              >;
              readonly failedSaveEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                Extract<
                  import("../../battle-state-execution.ts").BattleActiveEffect,
                  {
                    readonly kind: "abilityD20TestRollModeEndTurnSave";
                  }
                >
              >;
              readonly failedSaveDamagePenaltyEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                Extract<
                  import("../../battle-state-execution.ts").BattleActiveEffect,
                  {
                    readonly kind: "sourceDamageRollPenalty";
                  }
                >
              >;
            },
            "access" | "actionCost" | "resource" | "spell"
          > & {
            readonly spell: import("../../procedure-execution/spell-combining-key.ts").SpellAdmissionIdentity & {
              readonly mechanics: import("@dnd/surface/surface/types.ts").SpellMechanics;
              readonly spellDefinitionRuleFacts: import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts;
              readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").SpellCastingSource;
              readonly spellAccessFreeCastResourcePoolRefs: readonly import("../../identity.ts").BattleResourcePoolExecutionRef[];
            } & {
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
              readonly spellDefinitionRuleFacts: {
                readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
              };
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
            readonly actionCost: "magicAction";
          },
          "procedure" | "spell"
        > & {
          readonly procedure: "abilityD20TestRollModeSaveGate";
          readonly spell: Pick<
            import("../../procedure-execution/spell-combining-key.ts").SpellAdmissionIdentity & {
              readonly mechanics: import("@dnd/surface/surface/types.ts").SpellMechanics;
              readonly spellDefinitionRuleFacts: import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts;
              readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").SpellCastingSource;
              readonly spellAccessFreeCastResourcePoolRefs: readonly import("../../identity.ts").BattleResourcePoolExecutionRef[];
            } & {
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
              readonly spellDefinitionRuleFacts: {
                readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
              };
            },
            | "castingSource"
            | "id"
            | "name"
            | "spellAccessFreeCastResourcePoolRefs"
            | "spellCombiningKey"
            | "spellDefinitionRuleFacts"
          >;
        })
      | (Omit<
          Omit<
            {
              readonly access: import("../../battle-state-execution.ts").LeveledSpellAccess;
              readonly resource: import("../../battle-state-execution.ts").LeveledSpellInvocationResource;
              readonly procedure: "abilityD20TestRollModeSaveGate";
              readonly spell: import("../../battle-state-execution.ts").BattleSpellAdmissionSource;
              readonly actionCost: "magicAction";
              readonly ability: Extract<
                import("@dnd/surface/surface/types.ts").Ability,
                "con"
              >;
              readonly dc: import("@dnd/surface/surface/types.ts").DcSource;
              readonly targeting: Extract<
                import("../../battle-state-execution.ts").SpellTargeting,
                {
                  readonly kind: "targetList";
                }
              >;
              readonly rangeFeet: import("@dnd/shared/types.ts").MovementFeet;
              readonly successEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                Extract<
                  Extract<
                    import("../../battle-state-execution.ts").BattleActiveEffect,
                    import("../../active-effect/types.ts").BattleSpellEffectBase
                  >,
                  {
                    readonly kind: "nextAttackRollBySelf";
                  }
                >
              >;
              readonly failedSaveEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                Extract<
                  import("../../battle-state-execution.ts").BattleActiveEffect,
                  {
                    readonly kind: "abilityD20TestRollModeEndTurnSave";
                  }
                >
              >;
              readonly failedSaveDamagePenaltyEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                Extract<
                  import("../../battle-state-execution.ts").BattleActiveEffect,
                  {
                    readonly kind: "sourceDamageRollPenalty";
                  }
                >
              >;
            },
            "access" | "actionCost" | "resource" | "spell"
          > & {
            readonly spell: import("../../procedure-execution/spell-combining-key.ts").SpellAdmissionIdentity & {
              readonly mechanics: import("@dnd/surface/surface/types.ts").SpellMechanics;
              readonly spellDefinitionRuleFacts: import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts;
              readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").SpellCastingSource;
              readonly spellAccessFreeCastResourcePoolRefs: readonly import("../../identity.ts").BattleResourcePoolExecutionRef[];
            } & {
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
                        };
                    readonly actionCost: "bonusAction";
                  };
              readonly spellDefinitionRuleFacts: {
                readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
              };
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
          },
          "procedure" | "spell"
        > & {
          readonly procedure: "abilityD20TestRollModeSaveGate";
          readonly spell: Pick<
            import("../../procedure-execution/spell-combining-key.ts").SpellAdmissionIdentity & {
              readonly mechanics: import("@dnd/surface/surface/types.ts").SpellMechanics;
              readonly spellDefinitionRuleFacts: import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts;
              readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").SpellCastingSource;
              readonly spellAccessFreeCastResourcePoolRefs: readonly import("../../identity.ts").BattleResourcePoolExecutionRef[];
            } & {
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
                        };
                    readonly actionCost: "bonusAction";
                  };
              readonly spellDefinitionRuleFacts: {
                readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
              };
            },
            | "castingSource"
            | "id"
            | "name"
            | "spellAccessFreeCastResourcePoolRefs"
            | "spellCombiningKey"
            | "spellDefinitionRuleFacts"
          >;
        })
    >;
    discoverCastAct: (
      state: import("../../battle-state-execution.ts").BattleState,
      actorId: import("../../identity.ts").CombatantId,
      invocation: import("../../battle-state-execution.ts").BattleExecutableSpellInvocation<
        | (Omit<
            Omit<
              {
                readonly access: import("../../battle-state-execution.ts").LeveledSpellAccess;
                readonly resource: import("../../battle-state-execution.ts").LeveledSpellInvocationResource;
                readonly procedure: "abilityD20TestRollModeSaveGate";
                readonly spell: import("../../battle-state-execution.ts").BattleSpellAdmissionSource;
                readonly actionCost: "magicAction";
                readonly ability: Extract<
                  import("@dnd/surface/surface/types.ts").Ability,
                  "con"
                >;
                readonly dc: import("@dnd/surface/surface/types.ts").DcSource;
                readonly targeting: Extract<
                  import("../../battle-state-execution.ts").SpellTargeting,
                  {
                    readonly kind: "targetList";
                  }
                >;
                readonly rangeFeet: import("@dnd/shared/types.ts").MovementFeet;
                readonly successEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                  Extract<
                    Extract<
                      import("../../battle-state-execution.ts").BattleActiveEffect,
                      import("../../active-effect/types.ts").BattleSpellEffectBase
                    >,
                    {
                      readonly kind: "nextAttackRollBySelf";
                    }
                  >
                >;
                readonly failedSaveEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                  Extract<
                    import("../../battle-state-execution.ts").BattleActiveEffect,
                    {
                      readonly kind: "abilityD20TestRollModeEndTurnSave";
                    }
                  >
                >;
                readonly failedSaveDamagePenaltyEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                  Extract<
                    import("../../battle-state-execution.ts").BattleActiveEffect,
                    {
                      readonly kind: "sourceDamageRollPenalty";
                    }
                  >
                >;
              },
              "access" | "actionCost" | "resource" | "spell"
            > & {
              readonly spell: import("../../procedure-execution/spell-combining-key.ts").SpellAdmissionIdentity & {
                readonly mechanics: import("@dnd/surface/surface/types.ts").SpellMechanics;
                readonly spellDefinitionRuleFacts: import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts;
                readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").SpellCastingSource;
                readonly spellAccessFreeCastResourcePoolRefs: readonly import("../../identity.ts").BattleResourcePoolExecutionRef[];
              } & {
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
                readonly spellDefinitionRuleFacts: {
                  readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
                };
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
              readonly actionCost: "magicAction";
            },
            "procedure" | "spell"
          > & {
            readonly procedure: "abilityD20TestRollModeSaveGate";
            readonly spell: Pick<
              import("../../procedure-execution/spell-combining-key.ts").SpellAdmissionIdentity & {
                readonly mechanics: import("@dnd/surface/surface/types.ts").SpellMechanics;
                readonly spellDefinitionRuleFacts: import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts;
                readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").SpellCastingSource;
                readonly spellAccessFreeCastResourcePoolRefs: readonly import("../../identity.ts").BattleResourcePoolExecutionRef[];
              } & {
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
                readonly spellDefinitionRuleFacts: {
                  readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
                };
              },
              | "castingSource"
              | "id"
              | "name"
              | "spellAccessFreeCastResourcePoolRefs"
              | "spellCombiningKey"
              | "spellDefinitionRuleFacts"
            >;
          })
        | (Omit<
            Omit<
              {
                readonly access: import("../../battle-state-execution.ts").LeveledSpellAccess;
                readonly resource: import("../../battle-state-execution.ts").LeveledSpellInvocationResource;
                readonly procedure: "abilityD20TestRollModeSaveGate";
                readonly spell: import("../../battle-state-execution.ts").BattleSpellAdmissionSource;
                readonly actionCost: "magicAction";
                readonly ability: Extract<
                  import("@dnd/surface/surface/types.ts").Ability,
                  "con"
                >;
                readonly dc: import("@dnd/surface/surface/types.ts").DcSource;
                readonly targeting: Extract<
                  import("../../battle-state-execution.ts").SpellTargeting,
                  {
                    readonly kind: "targetList";
                  }
                >;
                readonly rangeFeet: import("@dnd/shared/types.ts").MovementFeet;
                readonly successEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                  Extract<
                    Extract<
                      import("../../battle-state-execution.ts").BattleActiveEffect,
                      import("../../active-effect/types.ts").BattleSpellEffectBase
                    >,
                    {
                      readonly kind: "nextAttackRollBySelf";
                    }
                  >
                >;
                readonly failedSaveEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                  Extract<
                    import("../../battle-state-execution.ts").BattleActiveEffect,
                    {
                      readonly kind: "abilityD20TestRollModeEndTurnSave";
                    }
                  >
                >;
                readonly failedSaveDamagePenaltyEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                  Extract<
                    import("../../battle-state-execution.ts").BattleActiveEffect,
                    {
                      readonly kind: "sourceDamageRollPenalty";
                    }
                  >
                >;
              },
              "access" | "actionCost" | "resource" | "spell"
            > & {
              readonly spell: import("../../procedure-execution/spell-combining-key.ts").SpellAdmissionIdentity & {
                readonly mechanics: import("@dnd/surface/surface/types.ts").SpellMechanics;
                readonly spellDefinitionRuleFacts: import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts;
                readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").SpellCastingSource;
                readonly spellAccessFreeCastResourcePoolRefs: readonly import("../../identity.ts").BattleResourcePoolExecutionRef[];
              } & {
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
                readonly spellDefinitionRuleFacts: {
                  readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
                };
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
              readonly actionCost: "magicAction";
            },
            "procedure" | "spell"
          > & {
            readonly procedure: "abilityD20TestRollModeSaveGate";
            readonly spell: Pick<
              import("../../procedure-execution/spell-combining-key.ts").SpellAdmissionIdentity & {
                readonly mechanics: import("@dnd/surface/surface/types.ts").SpellMechanics;
                readonly spellDefinitionRuleFacts: import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts;
                readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").SpellCastingSource;
                readonly spellAccessFreeCastResourcePoolRefs: readonly import("../../identity.ts").BattleResourcePoolExecutionRef[];
              } & {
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
                readonly spellDefinitionRuleFacts: {
                  readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
                };
              },
              | "castingSource"
              | "id"
              | "name"
              | "spellAccessFreeCastResourcePoolRefs"
              | "spellCombiningKey"
              | "spellDefinitionRuleFacts"
            >;
          })
        | (Omit<
            Omit<
              {
                readonly access: import("../../battle-state-execution.ts").LeveledSpellAccess;
                readonly resource: import("../../battle-state-execution.ts").LeveledSpellInvocationResource;
                readonly procedure: "abilityD20TestRollModeSaveGate";
                readonly spell: import("../../battle-state-execution.ts").BattleSpellAdmissionSource;
                readonly actionCost: "magicAction";
                readonly ability: Extract<
                  import("@dnd/surface/surface/types.ts").Ability,
                  "con"
                >;
                readonly dc: import("@dnd/surface/surface/types.ts").DcSource;
                readonly targeting: Extract<
                  import("../../battle-state-execution.ts").SpellTargeting,
                  {
                    readonly kind: "targetList";
                  }
                >;
                readonly rangeFeet: import("@dnd/shared/types.ts").MovementFeet;
                readonly successEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                  Extract<
                    Extract<
                      import("../../battle-state-execution.ts").BattleActiveEffect,
                      import("../../active-effect/types.ts").BattleSpellEffectBase
                    >,
                    {
                      readonly kind: "nextAttackRollBySelf";
                    }
                  >
                >;
                readonly failedSaveEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                  Extract<
                    import("../../battle-state-execution.ts").BattleActiveEffect,
                    {
                      readonly kind: "abilityD20TestRollModeEndTurnSave";
                    }
                  >
                >;
                readonly failedSaveDamagePenaltyEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                  Extract<
                    import("../../battle-state-execution.ts").BattleActiveEffect,
                    {
                      readonly kind: "sourceDamageRollPenalty";
                    }
                  >
                >;
              },
              "access" | "actionCost" | "resource" | "spell"
            > & {
              readonly spell: import("../../procedure-execution/spell-combining-key.ts").SpellAdmissionIdentity & {
                readonly mechanics: import("@dnd/surface/surface/types.ts").SpellMechanics;
                readonly spellDefinitionRuleFacts: import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts;
                readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").SpellCastingSource;
                readonly spellAccessFreeCastResourcePoolRefs: readonly import("../../identity.ts").BattleResourcePoolExecutionRef[];
              } & {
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
                                >;
                          };
                      readonly actionCost: "bonusAction";
                    };
                readonly spellDefinitionRuleFacts: {
                  readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
                };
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
            },
            "procedure" | "spell"
          > & {
            readonly procedure: "abilityD20TestRollModeSaveGate";
            readonly spell: Pick<
              import("../../procedure-execution/spell-combining-key.ts").SpellAdmissionIdentity & {
                readonly mechanics: import("@dnd/surface/surface/types.ts").SpellMechanics;
                readonly spellDefinitionRuleFacts: import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts;
                readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").SpellCastingSource;
                readonly spellAccessFreeCastResourcePoolRefs: readonly import("../../identity.ts").BattleResourcePoolExecutionRef[];
              } & {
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
                                >;
                          };
                      readonly actionCost: "bonusAction";
                    };
                readonly spellDefinitionRuleFacts: {
                  readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
                };
              },
              | "castingSource"
              | "id"
              | "name"
              | "spellAccessFreeCastResourcePoolRefs"
              | "spellCombiningKey"
              | "spellDefinitionRuleFacts"
            >;
          })
      >,
    ) => readonly import("../../battle-state-execution.ts").BattleActDiscoveryCandidate[];
    resolve: (
      input: Omit<
        {
          readonly actionCostOverride?: never;
        } & {
          readonly metamagicApplications?: never;
        } & {
          readonly input:
            | import("../../battle-state-execution.ts").ActionSpellBattleResolutionInput
            | import("../../battle-state-execution.ts").BonusActionSpellBattleResolutionInput;
          readonly actorId: import("../../identity.ts").CombatantId;
          readonly invocation: import("../../character-execution-queries.ts").BattleSpellProcedureExecution<
            import("../../character-execution.ts").AbilityD20TestRollModeSaveGateSpellProcedureExecution
          >;
          readonly fillSet: {
            readonly tag: "ok";
            readonly targetId:
              | import("../../identity.ts").CombatantId
              | undefined;
            readonly objectTarget:
              | {
                  readonly objectId: import("@dnd/shared/types.ts").BattleObjectId;
                  readonly spatialFacts: readonly (
                    | {
                        readonly kind: "rangedAttackEnemyProximity";
                        readonly attackerId: import("../../identity.ts").CombatantId;
                        readonly procedureRef: import("../../identity.ts").BattleProcedureExecutionRef;
                        readonly enemies: readonly {
                          readonly enemyId: import("../../identity.ts").CombatantId;
                          readonly distanceFeet: import("@dnd/shared/types.ts").MovementFeet;
                          readonly enemyCanSeeAttacker: boolean;
                        }[];
                      }
                    | {
                        readonly kind: "spellObjectTarget";
                        readonly casterId: import("../../identity.ts").CombatantId;
                        readonly objectId: import("@dnd/shared/types.ts").BattleObjectId;
                        readonly sourceProcedureRef: import("../../identity.ts").BattleProcedureExecutionRef;
                        readonly rangeFeet: import("@dnd/shared/types.ts").MovementFeet;
                        readonly distanceFeet: import("@dnd/shared/types.ts").MovementFeet;
                        readonly cover?: import("@dnd/shared/types.ts").RuledCoverType;
                        readonly armorClass: import("@dnd/shared-algebras/armor-class-values.ts").ArmorClass;
                        readonly damageDisposition: import("../../battle-state-execution.ts").BattleObjectDamageDisposition;
                      }
                    | {
                        readonly kind: "spellObjectIgnition";
                        readonly casterId: import("../../identity.ts").CombatantId;
                        readonly objectId: import("@dnd/shared/types.ts").BattleObjectId;
                        readonly sourceProcedureRef: import("../../identity.ts").BattleProcedureExecutionRef;
                        readonly disposition: import("../../battle-state-execution.ts").BattleObjectIgnitionDisposition;
                      }
                    | {
                        readonly kind: "spellObjectTargetSight";
                        readonly casterId: import("../../identity.ts").CombatantId;
                        readonly objectId: import("@dnd/shared/types.ts").BattleObjectId;
                        readonly sourceProcedureRef: import("../../identity.ts").BattleProcedureExecutionRef;
                        readonly attackerCanSeeObject: boolean;
                      }
                    | {
                        readonly kind: "spellObjectLightTarget";
                        readonly casterId: import("../../identity.ts").CombatantId;
                        readonly objectId: import("@dnd/shared/types.ts").BattleObjectId;
                        readonly sourceProcedureRef: import("../../identity.ts").BattleProcedureExecutionRef;
                        readonly size: import("@dnd/surface/surface/types.ts").Size;
                        readonly wornOrCarried:
                          | {
                              readonly kind: "nobody";
                            }
                          | {
                              readonly kind: "caster";
                            }
                          | {
                              readonly kind: "someoneElse";
                              readonly relation: "worn" | "carried";
                            };
                      }
                    | {
                        readonly kind: "spellDistantObjectLightTarget";
                        readonly casterId: import("../../identity.ts").CombatantId;
                        readonly objectId: import("@dnd/shared/types.ts").BattleObjectId;
                        readonly sourceProcedureRef: import("../../identity.ts").BattleProcedureExecutionRef;
                        readonly rangeFeet: import("@dnd/shared/types.ts").MovementFeet;
                        readonly size: import("@dnd/surface/surface/types.ts").Size;
                        readonly wornOrCarried:
                          | {
                              readonly kind: "nobody";
                            }
                          | {
                              readonly kind: "caster";
                            }
                          | {
                              readonly kind: "someoneElse";
                              readonly relation: "worn" | "carried";
                            };
                      }
                    | {
                        readonly kind: "spellTouchedObjectTarget";
                        readonly casterId: import("../../identity.ts").CombatantId;
                        readonly objectId: import("@dnd/shared/types.ts").BattleObjectId;
                        readonly sourceProcedureRef: import("../../identity.ts").BattleProcedureExecutionRef;
                      }
                    | {
                        readonly kind: "spellDistantTouchedObjectTarget";
                        readonly casterId: import("../../identity.ts").CombatantId;
                        readonly objectId: import("@dnd/shared/types.ts").BattleObjectId;
                        readonly sourceProcedureRef: import("../../identity.ts").BattleProcedureExecutionRef;
                        readonly rangeFeet: import("@dnd/shared/types.ts").MovementFeet;
                      }
                    | {
                        readonly kind: "spellManufacturedMetalObjectTarget";
                        readonly casterId: import("../../identity.ts").CombatantId;
                        readonly objectId: import("@dnd/shared/types.ts").BattleObjectId;
                        readonly sourceProcedureRef: import("../../identity.ts").BattleProcedureExecutionRef;
                        readonly rangeFeet: import("@dnd/shared/types.ts").MovementFeet;
                        readonly casterCanSeeObject: true;
                      }
                  )[];
                }
              | undefined;
            readonly objectContactTargets:
              | {
                  readonly holeId: import("../../battle-state-execution.ts").BattleHoleId;
                  readonly targetIds: readonly import("../../identity.ts").CombatantId[];
                  readonly spatialFacts: readonly import("../../battle-state-execution.ts").BattleObjectContactTargetSpatialFact[];
                }
              | undefined;
            readonly objectContactSavingThrowOutcome:
              | Extract<
                  import("../../battle-state-execution.ts").BattleFill,
                  {
                    readonly kind: "savingThrowOutcome";
                  }
                >
              | undefined;
            readonly objectDropResolution:
              | Extract<
                  import("../../battle-state-execution.ts").BattleFill,
                  {
                    readonly kind: "objectDropResolution";
                  }
                >
              | undefined;
            readonly weaponAttackDamageEnhancementTargetItem:
              | {
                  readonly holeId: import("../../battle-state-execution.ts").BattleHoleId;
                  readonly value: import("../../battle-state-execution.ts").BattleWeaponEnhancementTargetItemFact;
                }
              | undefined;
            readonly ongoingSpellTarget:
              | {
                  readonly holeId: import("../../battle-state-execution.ts").BattleHoleId;
                  readonly target: Extract<
                    import("../../battle-state-execution.ts").BattleFill,
                    {
                      readonly kind: "ongoingSpellTargetChoice";
                    }
                  >["value"];
                  readonly spatialFacts: readonly import("../../battle-state-execution.ts").BattleOngoingSpellTargetWithinRangeFact[];
                }
              | undefined;
            readonly ongoingSpellAbilityChecks: readonly Extract<
              import("../../battle-state-execution.ts").BattleFill,
              {
                readonly kind: "abilityCheck";
              }
            >[];
            readonly targetEnemyProximity:
              | import("../ranged-attack-close-combat.ts").RangedAttackEnemyProximityEvidence
              | null;
            readonly targetSpatialFacts: readonly import("../../battle-state-execution.ts").BattleTargetSpatialFact[];
            readonly damageRelationshipDecisions: import("../damage-relationship-decisions.ts").DamageRelationshipDecisionsByHole;
            readonly targetRelationshipFacts: readonly import("../../battle-state-execution.ts").BattleAttackRollRelationshipFact[];
            readonly reactionSpellTargetFacts: readonly import("../spells-resolve-fill-set.ts").SpellCastReactionFact[];
            readonly targetAllocation:
              | {
                  readonly allocations: readonly import("../../battle-state-execution.ts").BattleSpellTargetAllocation[];
                  readonly spatialFacts: readonly import("../../battle-state-execution.ts").BattleSpellTargetAllocationSpatialFact[];
                }
              | undefined;
            readonly targetList:
              | {
                  readonly targetIds: readonly import("../../identity.ts").CombatantId[];
                  readonly spatialFacts: readonly import("../../battle-state-execution.ts").BattleSpellTargetListSpatialFact[];
                  readonly relationshipFacts: readonly import("../../battle-state-execution.ts").BattleSpellTargetListRelationshipFact[];
                }
              | undefined;
            readonly attackSequencePartFills: readonly import("../spells-resolve-fill-set.ts").SpellAttackSequencePartFillSet[];
            readonly attackRoll:
              | import("../../battle-state-execution.ts").BattleAttackRollResult
              | undefined;
            readonly triggeredUseFills: import("../../battle-state-execution.ts").TriggeredUseFills;
            readonly savingThrowOutcomes:
              | import("../../battle-state-execution.ts").BattleSpellSavingThrowOutcomeValue
              | undefined;
            readonly savingThrowRelationshipFacts: readonly import("../../battle-state-execution.ts").BattleSavingThrowRelationshipFact[];
            readonly skillChoice:
              | import("@dnd/surface/surface/types.ts").Skill
              | undefined;
            readonly abilityChoice:
              | import("@dnd/surface/surface/types.ts").Ability
              | undefined;
            readonly targetAbilityChoices:
              | Extract<
                  import("../../battle-state-execution.ts").BattleFill,
                  {
                    readonly kind: "targetAbilityChoices";
                  }
                >
              | undefined;
            readonly temporaryAbilityCheckRollModeActiveEffectCount:
              | Extract<
                  import("../../battle-state-execution.ts").BattleFill,
                  {
                    readonly kind: "temporaryAbilityCheckRollModeActiveEffectCount";
                  }
                >
              | undefined;
            readonly compelledBehaviorOptionChoice:
              | import("../../battle-state-execution.ts").BattleCompelledBehaviorOption
              | undefined;
            readonly selfTransformationModeChoice:
              | import("../domain-constants.ts").SelfTransformationModeKind
              | undefined;
            readonly conditionChoice:
              | import("@dnd/shared/game-facts.ts").Condition
              | undefined;
            readonly controlledVerticalSuspensionInitialRiseFeet:
              | import("@dnd/shared/types.ts").MovementFeet
              | undefined;
            readonly areaChoice:
              | import("../../battle-state-execution.ts").BattleSpellAreaIdentityChoice
              | undefined;
            readonly teleportDestination:
              | Extract<
                  import("../../battle-state-execution.ts").BattleFill,
                  {
                    readonly kind: "teleportDestination";
                  }
                >
              | undefined;
            readonly spatialMeleeSpellAttackProxyPosition:
              | import("../../battle-state-execution.ts").BattleSpatialMeleeSpellAttackProxyPosition
              | undefined;
            readonly movableLightPlacement:
              | Extract<
                  import("../../battle-state-execution.ts").BattleFill,
                  {
                    readonly kind: "movableLightPlacement";
                  }
                >
              | undefined;
            readonly damageTypeChoice:
              | Extract<
                  import("../../battle-state-execution.ts").BattleFill,
                  {
                    readonly kind: "damageTypeChoice";
                  }
                >
              | undefined;
            readonly concentrationSavingThrows: readonly Extract<
              import("../../battle-state-execution.ts").BattleFill,
              {
                readonly kind: "concentrationSavingThrow";
              }
            >[];
            readonly saveGatedConditionWithRepeatDamageRepeatSaves: readonly Extract<
              import("../../battle-state-execution.ts").BattleFill,
              {
                readonly kind: "savingThrowOutcome";
              }
            >[];
            readonly damageDispositions: readonly Extract<
              import("../../battle-state-execution.ts").BattleFill,
              {
                readonly kind: "attackDamageDisposition";
              }
            >[];
            readonly damageRoll:
              | Extract<
                  import("../../battle-state-execution.ts").BattleFill,
                  {
                    readonly kind: "rolledDice";
                  }
                >
              | undefined;
            readonly duplicateHitInterceptionRoll:
              | Extract<
                  import("../../battle-state-execution.ts").BattleFill,
                  {
                    readonly kind: "rolledDice";
                  }
                >
              | undefined;
            readonly movement:
              | Extract<
                  import("../../battle-state-execution.ts").BattleFill,
                  {
                    readonly kind: "movement";
                  }
                >
              | undefined;
            readonly spellDamageReductionRolls: readonly Extract<
              import("../../battle-state-execution.ts").BattleFill,
              {
                readonly kind: "rolledDice";
              }
            >[];
            readonly sourceDamageRollPenaltyRolls: readonly Extract<
              import("../../battle-state-execution.ts").BattleFill,
              {
                readonly kind: "rolledDice";
              }
            >[];
            readonly attackBurstDamageRoll:
              | Extract<
                  import("../../battle-state-execution.ts").BattleFill,
                  {
                    readonly kind: "rolledDice";
                  }
                >
              | undefined;
            readonly temporaryHitPointChoices: readonly Extract<
              import("../../battle-state-execution.ts").BattleFill,
              {
                readonly kind: "temporaryHitPointChoice";
              }
            >[];
            readonly cantripDamageTemporaryHitPoints: import("../cantrip-damage-temporary-hit-points.ts").CantripDamageTemporaryHitPointsFills;
            readonly healingRoll:
              | Extract<
                  import("../../battle-state-execution.ts").BattleFill,
                  {
                    readonly kind: "rolledDice";
                  }
                >
              | undefined;
          };
        },
        "invocation"
      > & {
        readonly invocation: import("../../character-execution-queries.ts").BattleSpellProcedureExecution<
          | (Omit<
              Omit<
                {
                  readonly access: import("../../battle-state-execution.ts").LeveledSpellAccess;
                  readonly resource: import("../../battle-state-execution.ts").LeveledSpellInvocationResource;
                  readonly procedure: "abilityD20TestRollModeSaveGate";
                  readonly spell: import("../../battle-state-execution.ts").BattleSpellAdmissionSource;
                  readonly actionCost: "magicAction";
                  readonly ability: Extract<
                    import("@dnd/surface/surface/types.ts").Ability,
                    "con"
                  >;
                  readonly dc: import("@dnd/surface/surface/types.ts").DcSource;
                  readonly targeting: Extract<
                    import("../../battle-state-execution.ts").SpellTargeting,
                    {
                      readonly kind: "targetList";
                    }
                  >;
                  readonly rangeFeet: import("@dnd/shared/types.ts").MovementFeet;
                  readonly successEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                    Extract<
                      Extract<
                        import("../../battle-state-execution.ts").BattleActiveEffect,
                        import("../../active-effect/types.ts").BattleSpellEffectBase
                      >,
                      {
                        readonly kind: "nextAttackRollBySelf";
                      }
                    >
                  >;
                  readonly failedSaveEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                    Extract<
                      import("../../battle-state-execution.ts").BattleActiveEffect,
                      {
                        readonly kind: "abilityD20TestRollModeEndTurnSave";
                      }
                    >
                  >;
                  readonly failedSaveDamagePenaltyEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                    Extract<
                      import("../../battle-state-execution.ts").BattleActiveEffect,
                      {
                        readonly kind: "sourceDamageRollPenalty";
                      }
                    >
                  >;
                },
                "access" | "actionCost" | "resource" | "spell"
              > & {
                readonly spell: import("../../procedure-execution/spell-combining-key.ts").SpellAdmissionIdentity & {
                  readonly mechanics: import("@dnd/surface/surface/types.ts").SpellMechanics;
                  readonly spellDefinitionRuleFacts: import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts;
                  readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").SpellCastingSource;
                  readonly spellAccessFreeCastResourcePoolRefs: readonly import("../../identity.ts").BattleResourcePoolExecutionRef[];
                } & {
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
                  readonly spellDefinitionRuleFacts: {
                    readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
                  };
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
                readonly actionCost: "magicAction";
              },
              "procedure" | "spell"
            > & {
              readonly procedure: "abilityD20TestRollModeSaveGate";
              readonly spell: Pick<
                import("../../procedure-execution/spell-combining-key.ts").SpellAdmissionIdentity & {
                  readonly mechanics: import("@dnd/surface/surface/types.ts").SpellMechanics;
                  readonly spellDefinitionRuleFacts: import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts;
                  readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").SpellCastingSource;
                  readonly spellAccessFreeCastResourcePoolRefs: readonly import("../../identity.ts").BattleResourcePoolExecutionRef[];
                } & {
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
                  readonly spellDefinitionRuleFacts: {
                    readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
                  };
                },
                | "castingSource"
                | "id"
                | "name"
                | "spellAccessFreeCastResourcePoolRefs"
                | "spellCombiningKey"
                | "spellDefinitionRuleFacts"
              >;
            })
          | (Omit<
              Omit<
                {
                  readonly access: import("../../battle-state-execution.ts").LeveledSpellAccess;
                  readonly resource: import("../../battle-state-execution.ts").LeveledSpellInvocationResource;
                  readonly procedure: "abilityD20TestRollModeSaveGate";
                  readonly spell: import("../../battle-state-execution.ts").BattleSpellAdmissionSource;
                  readonly actionCost: "magicAction";
                  readonly ability: Extract<
                    import("@dnd/surface/surface/types.ts").Ability,
                    "con"
                  >;
                  readonly dc: import("@dnd/surface/surface/types.ts").DcSource;
                  readonly targeting: Extract<
                    import("../../battle-state-execution.ts").SpellTargeting,
                    {
                      readonly kind: "targetList";
                    }
                  >;
                  readonly rangeFeet: import("@dnd/shared/types.ts").MovementFeet;
                  readonly successEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                    Extract<
                      Extract<
                        import("../../battle-state-execution.ts").BattleActiveEffect,
                        import("../../active-effect/types.ts").BattleSpellEffectBase
                      >,
                      {
                        readonly kind: "nextAttackRollBySelf";
                      }
                    >
                  >;
                  readonly failedSaveEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                    Extract<
                      import("../../battle-state-execution.ts").BattleActiveEffect,
                      {
                        readonly kind: "abilityD20TestRollModeEndTurnSave";
                      }
                    >
                  >;
                  readonly failedSaveDamagePenaltyEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                    Extract<
                      import("../../battle-state-execution.ts").BattleActiveEffect,
                      {
                        readonly kind: "sourceDamageRollPenalty";
                      }
                    >
                  >;
                },
                "access" | "actionCost" | "resource" | "spell"
              > & {
                readonly spell: import("../../procedure-execution/spell-combining-key.ts").SpellAdmissionIdentity & {
                  readonly mechanics: import("@dnd/surface/surface/types.ts").SpellMechanics;
                  readonly spellDefinitionRuleFacts: import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts;
                  readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").SpellCastingSource;
                  readonly spellAccessFreeCastResourcePoolRefs: readonly import("../../identity.ts").BattleResourcePoolExecutionRef[];
                } & {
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
                  readonly spellDefinitionRuleFacts: {
                    readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
                  };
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
                readonly actionCost: "magicAction";
              },
              "procedure" | "spell"
            > & {
              readonly procedure: "abilityD20TestRollModeSaveGate";
              readonly spell: Pick<
                import("../../procedure-execution/spell-combining-key.ts").SpellAdmissionIdentity & {
                  readonly mechanics: import("@dnd/surface/surface/types.ts").SpellMechanics;
                  readonly spellDefinitionRuleFacts: import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts;
                  readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").SpellCastingSource;
                  readonly spellAccessFreeCastResourcePoolRefs: readonly import("../../identity.ts").BattleResourcePoolExecutionRef[];
                } & {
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
                  readonly spellDefinitionRuleFacts: {
                    readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
                  };
                },
                | "castingSource"
                | "id"
                | "name"
                | "spellAccessFreeCastResourcePoolRefs"
                | "spellCombiningKey"
                | "spellDefinitionRuleFacts"
              >;
            })
          | (Omit<
              Omit<
                {
                  readonly access: import("../../battle-state-execution.ts").LeveledSpellAccess;
                  readonly resource: import("../../battle-state-execution.ts").LeveledSpellInvocationResource;
                  readonly procedure: "abilityD20TestRollModeSaveGate";
                  readonly spell: import("../../battle-state-execution.ts").BattleSpellAdmissionSource;
                  readonly actionCost: "magicAction";
                  readonly ability: Extract<
                    import("@dnd/surface/surface/types.ts").Ability,
                    "con"
                  >;
                  readonly dc: import("@dnd/surface/surface/types.ts").DcSource;
                  readonly targeting: Extract<
                    import("../../battle-state-execution.ts").SpellTargeting,
                    {
                      readonly kind: "targetList";
                    }
                  >;
                  readonly rangeFeet: import("@dnd/shared/types.ts").MovementFeet;
                  readonly successEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                    Extract<
                      Extract<
                        import("../../battle-state-execution.ts").BattleActiveEffect,
                        import("../../active-effect/types.ts").BattleSpellEffectBase
                      >,
                      {
                        readonly kind: "nextAttackRollBySelf";
                      }
                    >
                  >;
                  readonly failedSaveEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                    Extract<
                      import("../../battle-state-execution.ts").BattleActiveEffect,
                      {
                        readonly kind: "abilityD20TestRollModeEndTurnSave";
                      }
                    >
                  >;
                  readonly failedSaveDamagePenaltyEffect: import("../../active-effect/types.ts").BattleSpellActiveEffectTemplate<
                    Extract<
                      import("../../battle-state-execution.ts").BattleActiveEffect,
                      {
                        readonly kind: "sourceDamageRollPenalty";
                      }
                    >
                  >;
                },
                "access" | "actionCost" | "resource" | "spell"
              > & {
                readonly spell: import("../../procedure-execution/spell-combining-key.ts").SpellAdmissionIdentity & {
                  readonly mechanics: import("@dnd/surface/surface/types.ts").SpellMechanics;
                  readonly spellDefinitionRuleFacts: import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts;
                  readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").SpellCastingSource;
                  readonly spellAccessFreeCastResourcePoolRefs: readonly import("../../identity.ts").BattleResourcePoolExecutionRef[];
                } & {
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
                          number &
                            import("effect/Brand").Brand<"DifficultyClass">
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
                          number &
                            import("effect/Brand").Brand<"DifficultyClass">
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
                                  >;
                            };
                        readonly actionCost: "bonusAction";
                      };
                  readonly spellDefinitionRuleFacts: {
                    readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
                  };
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
              },
              "procedure" | "spell"
            > & {
              readonly procedure: "abilityD20TestRollModeSaveGate";
              readonly spell: Pick<
                import("../../procedure-execution/spell-combining-key.ts").SpellAdmissionIdentity & {
                  readonly mechanics: import("@dnd/surface/surface/types.ts").SpellMechanics;
                  readonly spellDefinitionRuleFacts: import("../../procedure-execution/spell-rule-facts.ts").SpellDefinitionRuleFacts;
                  readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").SpellCastingSource;
                  readonly spellAccessFreeCastResourcePoolRefs: readonly import("../../identity.ts").BattleResourcePoolExecutionRef[];
                } & {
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
                          number &
                            import("effect/Brand").Brand<"DifficultyClass">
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
                          number &
                            import("effect/Brand").Brand<"DifficultyClass">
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
                                  >;
                            };
                        readonly actionCost: "bonusAction";
                      };
                  readonly spellDefinitionRuleFacts: {
                    readonly level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
                  };
                },
                | "castingSource"
                | "id"
                | "name"
                | "spellAccessFreeCastResourcePoolRefs"
                | "spellCombiningKey"
                | "spellDefinitionRuleFacts"
              >;
            })
        >;
      },
    ) => import("../../battle-state-execution.ts").BattleResolutionResult;
  }>;
  stagedSaveCondition: StagedSaveConditionRegistration;
  saveGatedConditionWithRepeat: SaveGatedConditionWithRepeatRegistration;
  saveGatedAreaControl: SaveGatedAreaControlRegistration;
  saveGatedTurnConstraintBundle: SaveGatedTurnConstraintBundleRegistration;
  persistentAreaSaveCondition: PersistentAreaSaveConditionRegistration;
  directionalPersistentArea: DirectionalPersistentAreaRegistration;
  persistentAreaSaveDamage: PersistentAreaSaveDamageRegistration;
  persistentAreaTrait: PersistentAreaTraitRegistration;
  areaMovementDistanceDamage: AreaMovementDistanceDamageRegistration;
  persistentAreaSaveConditionEscape: PersistentAreaSaveConditionEscapeRegistration;
  persistentAreaSaveComposite: PersistentAreaSaveCompositeRegistration;
  magicalDarknessPointOrigin: MagicalDarknessPointOriginRegistration;
  magicSuppressionEmanation: MagicSuppressionEmanationRegistration;
  compelledNextTurnBehavior: CompelledNextTurnBehaviorRegistration;
  spellCastInterruptionReaction: SpellCastInterruptionReactionRegistration;
  triggeredArmorDefense: TriggeredArmorDefenseRegistration;
  spellAttackDamage: SpellAttackDamageRegistration;
  spellAttackSequence: SpellAttackSequenceRegistration;
  spellCreatedHeldObject: SpellCreatedHeldObjectRegistration;
  spellCreatedHeldObjectAttack: SpellCreatedHeldObjectAttackRegistration;
  spellCreatedHeldObjectReEvoke: SpellCreatedHeldObjectReEvokeRegistration;
  spatialMeleeSpellAttackProxy: SpatialMeleeSpellAttackProxyRegistration;
  objectContactDamage: ObjectContactDamageRegistration;
  objectContactDamageRepeat: ObjectContactDamageRepeatRegistration;
  ongoingSpellEnd: OngoingSpellEndRegistration;
  chainedSpellAttackDamage: ChainedSpellAttackDamageRegistration;
  attackBurstSaveDamage: AttackBurstSaveDamageRegistration;
  repeatedDamageAllocation: RepeatedDamageAllocationRegistration;
  movableLightManifestation: MovableLightManifestationRegistration;
};
type RegisteredSpellProcedureDeclarationMap =
  typeof REGISTERED_INVOCATION_SPELL_PROCEDURE_DECLARATIONS &
    typeof REGISTERED_STATIC_SPELL_MECHANICS_DECLARATIONS;
export type RegisteredSpellProcedureDeclarations = {
  readonly [P in keyof RegisteredSpellProcedureDeclarationMap]: P extends BattleSpellProcedureKey
    ? Omit<RegisteredSpellProcedureDeclarationMap[P], "execution"> & {
        readonly execution: SpellProcedureExecutionDeclaration<P>;
      }
    : RegisteredSpellProcedureDeclarationMap[P];
};
export declare function registeredSpellProcedureDeclarations(): RegisteredSpellProcedureDeclarations;
type RegisteredSpellMechanicsInspection =
  RegisteredSpellProcedureDeclarations[keyof RegisteredSpellProcedureDeclarations]["admission"] extends infer Admission
    ? Admission extends {
        readonly kind: "authored";
        readonly admitMechanics: (
          source: SpellMechanicsAdmissionSource,
        ) => infer Inspection;
      }
      ? Inspection
      : never
    : never;
export type RegisteredSpellProcedureAdmissionIssue = Extract<
  RegisteredSpellMechanicsInspection,
  {
    readonly tag: "unsupported";
  }
>["issues"][number];
export type RegisteredAdmittedSpellMechanics = Extract<
  RegisteredSpellMechanicsInspection,
  {
    readonly tag: "supported";
  }
>["admitted"];
export type RegisteredAdmittedStaticSpellMechanics = Extract<
  RegisteredAdmittedSpellMechanics,
  {
    readonly binding: "static";
  }
>;
type RegisteredStaticSpellMechanicsInspection =
  RegisteredStaticSpellMechanicsDeclarations[keyof RegisteredStaticSpellMechanicsDeclarations]["admission"]["admitMechanics"] extends (
    source: SpellMechanicsAdmissionSource,
  ) => infer Inspection
    ? Inspection
    : never;
export type RegisteredStaticSpellMechanicsAdmissionIssue = Extract<
  RegisteredStaticSpellMechanicsInspection,
  {
    readonly tag: "unsupported";
  }
>["issues"][number];
export type RegisteredSpellProcedureMechanicsAdmission = {
  readonly admitMechanics: (
    source: SpellMechanicsAdmissionSource,
  ) => SpellMechanicsInspectionView<
    RegisteredAdmittedSpellMechanics,
    RegisteredSpellProcedureAdmissionIssue
  >;
};
type RegisteredDeclarationProcedureMismatch = {
  [Procedure in keyof RegisteredSpellProcedureDeclarations]:
    | Exclude<
        RegisteredSpellProcedureDeclarations[Procedure]["procedure"],
        Procedure
      >
    | Exclude<
        Procedure,
        RegisteredSpellProcedureDeclarations[Procedure]["procedure"]
      >;
}[keyof RegisteredSpellProcedureDeclarations];
export type RegisteredSpellProcedure = BattleSpellProcedureKey;
export declare function registeredSpellProcedureExecutions(): SpellProcedureExecutionRegistry;
type AssertNoMissingSpellProcedure<T extends never> = T;
export type RegisteredSpellProcedureCompletenessCheck =
  AssertNoMissingSpellProcedure<
    | Exclude<BattleSpellProcedureKey, RegisteredSpellProcedure>
    | Exclude<RegisteredSpellProcedure, BattleSpellProcedureKey>
    | RegisteredDeclarationProcedureMismatch
  >;
export {};
