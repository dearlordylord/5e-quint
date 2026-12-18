import type {
  AvailableBattleAct,
  BattleHole,
  BattleInvalidReasonCode,
  BattleResolutionResult,
} from "./battle-state-execution.ts";
export declare const BATTLE_TRACE_HOLE_KINDS: readonly [
  "readyDeclaration",
  "helpAttackAllyDecision",
  "helpAttackEnemyDecision",
  "helpAbilityCheckDecision",
  "areaWindStrength",
  "targetChoice",
  "targetSpatialFacts",
  "hitPointHealingDistribution",
  "objectTargetChoice",
  "ongoingSpellTargetChoice",
  "objectContactTargets",
  "objectDropResolution",
  "heldObjectFacts",
  "objectInteractionRuling",
  "compelledDropPosition",
  "weaponDropPosition",
  "consumableHealingRecipient",
  "cantripDamageTemporaryHitPointsRecipient",
  "spawnedCompanionConnection",
  "companionReappearancePlacement",
  "companionReappearanceInitiative",
  "weaponAttackDamageEnhancementTargetItem",
  "damageTypeChoice",
  "spellTargetAllocation",
  "spellTargetList",
  "attackRoll",
  "rolledDice",
  "skillChoice",
  "abilityChoice",
  "targetAbilityChoices",
  "conditionChoice",
  "compelledBehaviorOptionChoice",
  "selfTransformationModeChoice",
  "fallDamageLanding",
  "grantedFlightEndDisposition",
  "wildShapeEquipmentDisposition",
  "temporaryAbilityCheckRollModeActiveEffectCount",
  "movableLightPlacement",
  "spellAreaChoice",
  "directionalPersistentAreaDirectionChoice",
  "teleportDestination",
  "spatialMeleeSpellAttackProxyPosition",
  "movableZoneRamMovement",
  "movableZoneRepositionMovement",
  "endTurnOccurrenceOrder",
  "selfRestorationChoice",
  "startTurnOccurrenceOrder",
  "temporaryHitPointChoice",
  "turnStartHeroicInspirationChoice",
  "triggeredUseDecision",
  "simultaneousEffectOrder",
  "cunningStrikeOption",
  "persistentAreaSourceTurnTranslation",
  "savingThrowOutcome",
  "turnConstraintSomaticSpellFailureOutcome",
  "deathSavingThrow",
  "statBlockRechargeRoll",
  "concentrationSavingThrow",
  "interruptDecision",
  "unitFeatureDecision",
  "heroicInspirationDamageDieDecision",
  "heroicInspirationDamageDieReplacement",
  "toolPossessionFacts",
  "movement",
  "controlledVerticalSuspensionAltitudeChange",
  "controlledVerticalSuspensionInitialRise",
  "abilityCheck",
  "spellcastingAbilityCheck",
  "grappleOutcome",
  "shoveOutcome",
  "targetingSaveInterdictionOutcome",
  "attackDamageDisposition",
  "damageRelationshipDecisions",
  "cunningStrikeEndTurnCoverFacts",
];
export type BattleTraceHoleKind = (typeof BATTLE_TRACE_HOLE_KINDS)[number];
export type BattleTraceCheckpoint =
  | {
      readonly tag: "actAvailable";
      readonly holeKinds: readonly BattleTraceHoleKind[];
    }
  | {
      readonly tag: "needsHoles";
      readonly holeKinds: readonly BattleTraceHoleKind[];
    }
  | {
      readonly tag: "resolved";
    }
  | {
      readonly tag: "invalid";
      readonly reason: BattleInvalidReasonCode;
    };
export declare function battleActTraceCheckpoint(
  act: Pick<AvailableBattleAct, "initialHoles">,
): BattleTraceCheckpoint;
export declare function battleResolutionTraceCheckpoint(
  result: BattleResolutionResult,
): BattleTraceCheckpoint;
export declare function battleTraceHoleKinds(
  holes: readonly Pick<BattleHole, "kind">[],
): readonly BattleTraceHoleKind[];
