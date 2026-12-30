// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.HOLE_FAMILY_VOCABULARY

import { Match } from "effect";
import type { BattleSubject } from "./battle-subjects.ts";
import type { BattleFill } from "./battle-state-execution.ts";

const byBattleFillKind = Match.discriminator("kind");
const byBattleSubjectTag = Match.discriminator("tag");
const byAction = Match.discriminator("action");
const byCommand = Match.discriminator("command");
const byOption = Match.discriminator("option");

export type BattleFillKind = BattleFill["kind"];

export function battleFillKind(fill: BattleFill): BattleFillKind {
  return Match.value(fill)
    .pipe(
      byBattleFillKind("abilityCheck", () => "abilityCheck" as const),
      byBattleFillKind("abilityChoice", () => "abilityChoice" as const),
      byBattleFillKind("areaWindStrength", () => "areaWindStrength" as const),
      byBattleFillKind(
        "attackDamageDisposition",
        () => "attackDamageDisposition" as const,
      ),
      byBattleFillKind(
        "heroicInspirationDamageDieDecision",
        () => "heroicInspirationDamageDieDecision" as const,
      ),
      byBattleFillKind(
        "heroicInspirationDamageDieReplacement",
        () => "heroicInspirationDamageDieReplacement" as const,
      ),
      byBattleFillKind("attackRoll", () => "attackRoll" as const),
      byBattleFillKind(
        "compelledBehaviorOptionChoice",
        () => "compelledBehaviorOptionChoice" as const,
      ),
      byBattleFillKind(
        "companionReappearanceInitiative",
        () => "companionReappearanceInitiative" as const,
      ),
      byBattleFillKind(
        "companionReappearancePlacement",
        () => "companionReappearancePlacement" as const,
      ),
      byBattleFillKind(
        "concentrationSavingThrow",
        () => "concentrationSavingThrow" as const,
      ),
      byBattleFillKind("conditionChoice", () => "conditionChoice" as const),
      byBattleFillKind(
        "cunningStrikeEndTurnCoverFacts",
        () => "cunningStrikeEndTurnCoverFacts" as const,
      ),
      byBattleFillKind("damageTypeChoice", () => "damageTypeChoice" as const),
      byBattleFillKind(
        "movableLightPlacement",
        () => "movableLightPlacement" as const,
      ),
      byBattleFillKind("deathSavingThrow", () => "deathSavingThrow" as const),
      byBattleFillKind(
        "spawnedCompanionConnection",
        () => "spawnedCompanionConnection" as const,
      ),
      byBattleFillKind("grappleOutcome", () => "grappleOutcome" as const),
      byBattleFillKind(
        "directionalPersistentAreaDirectionChoice",
        () => "directionalPersistentAreaDirectionChoice" as const,
      ),
      byBattleFillKind(
        "compelledDropPosition",
        () => "compelledDropPosition" as const,
      ),
    )
    .pipe(
      byBattleFillKind(
        "directedMoveDirectionChoice",
        () => "directedMoveDirectionChoice" as const,
      ),
      byBattleFillKind("notTaken", () => "notTaken" as const),
      byBattleFillKind("heldObjectFacts", () => "heldObjectFacts" as const),
      byBattleFillKind(
        "frightenedSourceSight",
        () => "frightenedSourceSight" as const,
      ),
      byBattleFillKind(
        "helpAttackAllyDecision",
        () => "helpAttackAllyDecision" as const,
      ),
      byBattleFillKind(
        "helpAttackEnemyDecision",
        () => "helpAttackEnemyDecision" as const,
      ),
    )
    .pipe(
      byBattleFillKind(
        "hitPointHealingDistribution",
        () => "hitPointHealingDistribution" as const,
      ),
      byBattleFillKind("interruptDecision", () => "interruptDecision" as const),
      byBattleFillKind(
        "controlledVerticalSuspensionAltitudeChange",
        () => "controlledVerticalSuspensionAltitudeChange" as const,
      ),
      byBattleFillKind(
        "controlledVerticalSuspensionInitialRise",
        () => "controlledVerticalSuspensionInitialRise" as const,
      ),
      byBattleFillKind(
        "weaponAttackDamageEnhancementTargetItem",
        () => "weaponAttackDamageEnhancementTargetItem" as const,
      ),
      byBattleFillKind(
        "movableZoneRamMovement",
        () => "movableZoneRamMovement" as const,
      ),
      byBattleFillKind(
        "movableZoneRepositionMovement",
        () => "movableZoneRepositionMovement" as const,
      ),
      byBattleFillKind(
        "persistentAreaSourceTurnTranslation",
        () => "persistentAreaSourceTurnTranslation" as const,
      ),
      byBattleFillKind(
        "endTurnOccurrenceOrder",
        () => "endTurnOccurrenceOrder" as const,
      ),
      byBattleFillKind(
        "selfRestorationChoice",
        () => "selfRestorationChoice" as const,
      ),
      byBattleFillKind(
        "startTurnOccurrenceOrder",
        () => "startTurnOccurrenceOrder" as const,
      ),
      byBattleFillKind("readyDeclaration", () => "readyDeclaration" as const),
      byBattleFillKind("movement", () => "movement" as const),
      byBattleFillKind(
        "objectContactTargets",
        () => "objectContactTargets" as const,
      ),
      byBattleFillKind(
        "objectDropResolution",
        () => "objectDropResolution" as const,
      ),
      byBattleFillKind(
        "objectTargetChoice",
        () => "objectTargetChoice" as const,
      ),
      byBattleFillKind(
        "ongoingSpellTargetChoice",
        () => "ongoingSpellTargetChoice" as const,
      ),
      byBattleFillKind("rolledDice", () => "rolledDice" as const),
      byBattleFillKind(
        "targetingSaveInterdictionOutcome",
        () => "targetingSaveInterdictionOutcome" as const,
      ),
      byBattleFillKind(
        "savingThrowOutcome",
        () => "savingThrowOutcome" as const,
      ),
    )
    .pipe(
      byBattleFillKind(
        "persistentAreaSourceTurnStrike",
        () => "persistentAreaSourceTurnStrike" as const,
      ),
      byBattleFillKind(
        "selfTransformationModeChoice",
        () => "selfTransformationModeChoice" as const,
      ),
      byBattleFillKind(
        "turnConstraintSomaticSpellFailureOutcome",
        () => "turnConstraintSomaticSpellFailureOutcome" as const,
      ),
      byBattleFillKind("healingPoolTouch", () => "healingPoolTouch" as const),
    )
    .pipe(
      byBattleFillKind(
        "helpAbilityCheckDecision",
        () => "helpAbilityCheckDecision" as const,
      ),
      byBattleFillKind("shoveOutcome", () => "shoveOutcome" as const),
      byBattleFillKind("skillChoice", () => "skillChoice" as const),
      byBattleFillKind("spellAreaChoice", () => "spellAreaChoice" as const),
      byBattleFillKind(
        "spellTargetAllocation",
        () => "spellTargetAllocation" as const,
      ),
      byBattleFillKind("spellTargetList", () => "spellTargetList" as const),
      byBattleFillKind("spellCurseChoice", () => "spellCurseChoice" as const),
      byBattleFillKind(
        "spellShapeShiftFormChoice",
        () => "spellShapeShiftFormChoice" as const,
      ),
      byBattleFillKind(
        "spatialMeleeSpellAttackProxyPosition",
        () => "spatialMeleeSpellAttackProxyPosition" as const,
      ),
      byBattleFillKind(
        "statBlockRechargeRoll",
        () => "statBlockRechargeRoll" as const,
      ),
      byBattleFillKind(
        "targetAbilityChoices",
        () => "targetAbilityChoices" as const,
      ),
      byBattleFillKind("targetChoice", () => "targetChoice" as const),
      byBattleFillKind(
        "damageRelationshipDecisions",
        () => "damageRelationshipDecisions" as const,
      ),
      byBattleFillKind(
        "targetSpatialFacts",
        () => "targetSpatialFacts" as const,
      ),
      byBattleFillKind(
        "teleportDestination",
        () => "teleportDestination" as const,
      ),
      byBattleFillKind(
        "summonedCreaturePlacement",
        () => "summonedCreaturePlacement" as const,
      ),
      byBattleFillKind(
        "accompaniedTeleportation",
        () => "accompaniedTeleportation" as const,
      ),
      byBattleFillKind(
        "temporaryAbilityCheckRollModeActiveEffectCount",
        () => "temporaryAbilityCheckRollModeActiveEffectCount" as const,
      ),
      byBattleFillKind(
        "toolPossessionFacts",
        () => "toolPossessionFacts" as const,
      ),
      byBattleFillKind(
        "objectInteractionRuling",
        () => "objectInteractionRuling" as const,
      ),
    )
    .pipe(
      byBattleFillKind(
        "weaponDropPosition",
        () => "weaponDropPosition" as const,
      ),
      byBattleFillKind(
        "consumableRecipient",
        () => "consumableRecipient" as const,
      ),
      byBattleFillKind(
        "cantripDamageTemporaryHitPointsRecipient",
        () => "cantripDamageTemporaryHitPointsRecipient" as const,
      ),
      byBattleFillKind(
        "temporaryHitPointChoice",
        () => "temporaryHitPointChoice" as const,
      ),
    )
    .pipe(
      byBattleFillKind(
        "turnStartHeroicInspirationChoice",
        () => "turnStartHeroicInspirationChoice" as const,
      ),
      byBattleFillKind(
        "triggeredUseDecision",
        () => "triggeredUseDecision" as const,
      ),
      byBattleFillKind(
        "simultaneousDamageOrder",
        () => "simultaneousDamageOrder" as const,
      ),
      byBattleFillKind(
        "simultaneousEffectOrder",
        () => "simultaneousEffectOrder" as const,
      ),
      byBattleFillKind(
        "cunningStrikeOption",
        () => "cunningStrikeOption" as const,
      ),
      byBattleFillKind(
        "unitFeatureDecision",
        () => "unitFeatureDecision" as const,
      ),
      byBattleFillKind("fallDamageLanding", () => "fallDamageLanding" as const),
      byBattleFillKind(
        "grantedFlightEndDisposition",
        () => "grantedFlightEndDisposition" as const,
      ),
      byBattleFillKind(
        "wildShapeEquipmentDisposition",
        () => "wildShapeEquipmentDisposition" as const,
      ),
      byBattleFillKind(
        "reanimatedCreatures",
        () => "reanimatedCreatures" as const,
      ),
      byBattleFillKind(
        "summonedCreatureOrders",
        () => "summonedCreatureOrders" as const,
      ),
      Match.exhaustive,
    );
}

export function battleSubjectKind(subject: BattleSubject) {
  return Match.value(subject)
    .pipe(
      byBattleSubjectTag("action", actionSubjectKind),
      byBattleSubjectTag("companionAttack", () => "companionAttack" as const),
      byBattleSubjectTag("bonusAction", bonusActionSubjectKind),
      byBattleSubjectTag(
        "bonusActionStandardAction",
        bonusActionStandardActionSubjectKind,
      ),
      byBattleSubjectTag("monkFocusOption", monkFocusOptionSubjectKind),
      byBattleSubjectTag(
        "monkFocusFlurryOfBlowsStrike",
        () => "featureAttack" as const,
      ),
      byBattleSubjectTag(
        "attackActionOffHandAttack",
        () => "featureAttack" as const,
      ),
      byBattleSubjectTag("actionSpell", () => "actionMagic" as const),
      byBattleSubjectTag("bonusActionSpell", () => "bonusActionMagic" as const),
      byBattleSubjectTag(
        "bonusActionDashSpell",
        () => "spellGrantedMovement" as const,
      ),
      byBattleSubjectTag("unitFeature", () => "featureActivation" as const),
      byBattleSubjectTag(
        "unitFeatureHeldWeaponActivation",
        () => "featureWeaponActivation" as const,
      ),
      byBattleSubjectTag("druidWildShape", druidWildShapeSubjectKind),
      byBattleSubjectTag("companionLifecycle", companionLifecycleSubjectKind),
      byBattleSubjectTag(
        "spawnedCompanionSharedSenses",
        () => "companionSenses" as const,
      ),
      byBattleSubjectTag(
        "spawnedCompanionTouchSpellProxy",
        spawnedCompanionTouchSpellProxySubjectKind,
      ),
    )
    .pipe(
      byBattleSubjectTag("runtimeCommand", runtimeCommandSubjectKind),
      Match.exhaustive,
    );
}
export type BattleSubjectKind = ReturnType<typeof battleSubjectKind>;

function actionSubjectKind(
  subject: Extract<BattleSubject, { readonly tag: "action" }>,
) {
  return Match.value(subject).pipe(
    byAction("attack", () => "actionAttack" as const),
    byAction("dash", () => "actionMovement" as const),
    byAction("disengage", () => "actionAvoidance" as const),
    byAction("dodge", () => "actionAvoidance" as const),
    byAction("helpAttack", () => "actionSupport" as const),
    byAction("helpAbilityCheck", () => "actionSupport" as const),
    byAction("hide", () => "actionExploration" as const),
    byAction("multiattack", () => "actionAttack" as const),
    byAction("search", () => "actionExploration" as const),
    byAction("ready", () => "actionReady" as const),
    byAction("grapple", () => "actionContest" as const),
    byAction("shove", () => "actionContest" as const),
    byAction("escapeGrapple", () => "actionContest" as const),
    byAction("escapeSpellRestraint", () => "actionContest" as const),
    Match.whenOr(
      { action: "shakeAwakeFromStagedCondition" },
      { action: "shakeAwakeFromAreaControl" },
      { action: "stanchWound" },
      { action: "studyPhantasm" },
      { action: "studyIllusoryImage" },
      { action: "detachCreature" },
      { action: "extinguishFire" },
      { action: "endMistCloudForm" },
      { action: "rollEnclosingBarrier" },
      () => "actionConditionIntervention" as const,
    ),
    Match.exhaustive,
  );
}

function bonusActionSubjectKind(
  subject: Extract<BattleSubject, { readonly tag: "bonusAction" }>,
) {
  return Match.value(subject).pipe(
    byAction("offHandAttack", () => "bonusActionAttack" as const),
    byAction("martialArtsUnarmedStrike", () => "bonusActionAttack" as const),
    byAction("statBlockActionOption", () => "bonusActionAttack" as const),
    Match.exhaustive,
  );
}

function bonusActionStandardActionSubjectKind(
  subject: Extract<
    BattleSubject,
    { readonly tag: "bonusActionStandardAction" }
  >,
) {
  return Match.value(subject.action).pipe(
    Match.when("dash", () => "bonusActionGrantedStandardAction" as const),
    Match.when("disengage", () => "bonusActionGrantedStandardAction" as const),
    Match.when("hide", () => "bonusActionGrantedStandardAction" as const),
    Match.exhaustive,
  );
}

function monkFocusOptionSubjectKind(
  subject: Extract<BattleSubject, { readonly tag: "monkFocusOption" }>,
) {
  return Match.value(subject).pipe(
    byOption("flurryOfBlows", () => "featureOption" as const),
    byOption("patientDefense", () => "featureOption" as const),
    byOption("stepOfTheWind", () => "featureOption" as const),
    Match.exhaustive,
  );
}

function druidWildShapeSubjectKind(
  subject: Extract<BattleSubject, { readonly tag: "druidWildShape" }>,
) {
  return Match.value(subject).pipe(
    byAction("assumeForm", () => "formTransformation" as const),
    byAction("dismiss", () => "formTransformation" as const),
    Match.exhaustive,
  );
}

function companionLifecycleSubjectKind(
  subject: Extract<BattleSubject, { readonly tag: "companionLifecycle" }>,
) {
  return Match.value(subject.action).pipe(
    Match.when("temporarilyDismiss", () => "companionLifecycle" as const),
    Match.when("reappear", () => "companionLifecycle" as const),
    Match.when("permanentlyDismiss", () => "companionLifecycle" as const),
    Match.exhaustive,
  );
}

function spawnedCompanionTouchSpellProxySubjectKind(
  subject: Extract<
    BattleSubject,
    { readonly tag: "spawnedCompanionTouchSpellProxy" }
  >,
) {
  return Match.value(subject.spellAction).pipe(
    Match.when("action", () => "companionDeliveredMagic" as const),
    Match.when("bonusAction", () => "companionDeliveredMagic" as const),
    Match.exhaustive,
  );
}

function runtimeCommandSubjectKind(
  subject: Extract<BattleSubject, { readonly tag: "runtimeCommand" }>,
) {
  return Match.value(subject)
    .pipe(
      byCommand("endTurn", () => "runtimeTurnBoundary" as const),
      byCommand(
        "startSpellCasting",
        () => "runtimeSpellCastingProgress" as const,
      ),
      byCommand(
        "continueSpellCasting",
        () => "runtimeSpellCastingProgress" as const,
      ),
      byCommand("move", () => "runtimeMovement" as const),
      byCommand("standFromProne", () => "runtimeMovement" as const),
      byCommand("releaseReadiedSpell", () => "runtimeReadiedResponse" as const),
      byCommand(
        "releaseReadiedMovement",
        () => "runtimeReadiedResponse" as const,
      ),
      byCommand("castTriggeredReactionSpell", () => "runtimeReaction" as const),
      byCommand("releaseGrapple", () => "runtimeLinkRelease" as const),
      byCommand(
        "opportunityAttack",
        "retaliationDamage",
        () => "runtimeReaction" as const,
      ),
      byCommand(
        "retaliationAttack",
        () => "runtimeCommandRetaliationAttack" as const,
      ),
      byCommand(
        "persistentAreaSaveConditionSave",
        () => "runtimeSavingThrow" as const,
      ),
      byCommand(
        "persistentAreaSaveConditionEscapeSave",
        () => "runtimeSavingThrow" as const,
      ),
      byCommand(
        "persistentAreaSaveCompositeSave",
        () => "runtimeSavingThrow" as const,
      ),
      byCommand(
        "persistentAreaSaveDamageSave",
        () => "runtimeSavingThrow" as const,
      ),
      byCommand(
        "endPersistentAreaSaveConditionEscapeForDeparture",
        () => "runtimeEffectCleanup" as const,
      ),
      byCommand(
        "endPersistentAreaSaveConditionEscapeForAreaRemoval",
        () => "runtimeEffectCleanup" as const,
      ),
      byCommand(
        "directionalPersistentAreaSave",
        () => "runtimeSavingThrow" as const,
      ),
      byCommand(
        "directionalPersistentAreaDirectionChange",
        () => "runtimeEffectControl" as const,
      ),
      byCommand("designateDirectedMove", () => "runtimeEffectControl" as const),
    )
    .pipe(
      byCommand("startTurn", () => "runtimeTurnBoundary" as const),
      byCommand("movableZoneSave", () => "runtimeSavingThrow" as const),
      byCommand(
        "creatureTypeWardedAreaCrossingSave",
        () => "runtimeSavingThrow" as const,
      ),
      byCommand(
        "persistentAreaSaveDamageExit",
        () => "runtimeSavingThrow" as const,
      ),
      byCommand("movableZoneReposition", () => "runtimeEffectControl" as const),
      byCommand("movableZoneRam", () => "runtimeEffectControl" as const),
      byCommand(
        "releaseSpellCreatedHeldObject",
        () => "runtimeHeldObjectRelease" as const,
      ),
      byCommand(
        "protectionRelevantEffectSave",
        () => "runtimeProtectionSave" as const,
      ),
      byCommand(
        "creatureTypeProtectionConditionAttempt",
        () => "runtimeProtectionPrevention" as const,
      ),
      byCommand(
        "creatureTypeProtectionPossessionAttempt",
        () => "runtimeProtectionPrevention" as const,
      ),
      byCommand(
        "endPersistentAreaTraitForEnvironment",
        () => "runtimeEffectCleanup" as const,
      ),
      byCommand(
        "endBurningForEnvironment",
        () => "runtimeEffectCleanup" as const,
      ),
      byCommand(
        "endPersistentAreaSaveDamageForEnvironment",
        () => "runtimeEffectCleanup" as const,
      ),
      byCommand(
        "linkedDefenseResistanceDamageShareSeparation",
        () => "runtimeEffectCleanup" as const,
      ),
      byCommand(
        "completeSuggestedActivity",
        () => "runtimeEffectCleanup" as const,
      ),
      byCommand(
        "fixedCostMovementReplacement",
        () => "runtimeMovement" as const,
      ),
      byCommand("dealPhantasmDamage", () => "runtimeEffectControl" as const),
      byCommand("moveIllusoryImage", () => "runtimeEffectControl" as const),
      byCommand(
        "orderSummonedCreatures",
        () => "runtimeEffectControl" as const,
      ),
      byCommand(
        "grantedAreaSaveDamageAction",
        () => "runtimeAreaEffect" as const,
      ),
    )
    .pipe(
      byCommand(
        "replaceSelfTransformationMode",
        () => "runtimeTransformationMode" as const,
      ),
      byCommand(
        "executeCompelledGrovel",
        () => "runtimeCompelledAction" as const,
      ),
      byCommand(
        "executeCompelledDrop",
        () => "runtimeCompelledAction" as const,
      ),
      byCommand(
        "executeCompelledApproach",
        () => "runtimeCompelledAction" as const,
      ),
      byCommand(
        "executeCompelledFlee",
        () => "runtimeCompelledAction" as const,
      ),
      byCommand("executeDirectedMove", () => "runtimeCompelledAction" as const),
    )
    .pipe(
      byCommand("endConcentration", () => "runtimeEffectCleanup" as const),
      byCommand("endOngoingFeature", () => "runtimeEffectCleanup" as const),
      byCommand(
        "endMistCloudFormWithBonusAction",
        () => "runtimeEffectCleanup" as const,
      ),
      byCommand("reportReadyTrigger", () => "runtimeTableDecision" as const),
      byCommand(
        "reportEmanationAuraMembers",
        () => "runtimeTableDecision" as const,
      ),
      byCommand("reportLightExposure", () => "runtimeTableDecision" as const),
      byCommand(
        "reportCreatureTypeWardedAreaOccupants",
        () => "runtimeTableDecision" as const,
      ),
      byCommand(
        "reportSoundlessAreaOccupants",
        () => "runtimeTableDecision" as const,
      ),
      byCommand(
        "reportIllusoryImageDiscerners",
        () => "runtimeTableDecision" as const,
      ),
      byCommand("releaseReadiedAction", () => "runtimeReaction" as const),
      byCommand("releaseReadiedAttack", () => "runtimeReaction" as const),
      byCommand(
        "controlledVerticalSuspensionAltitudeControl",
        () => "runtimeAltitudeControl" as const,
      ),
      byCommand(
        "resolveGrantedFlightEnd",
        () => "runtimeTableDecision" as const,
      ),
      byCommand(
        "resolveFallDamageLanding",
        () => "runtimeTableDecision" as const,
      ),
      byCommand(
        "resolveMeleeHitRetaliatoryDamage",
        () => "runtimeTableDecision" as const,
      ),
    )
    .pipe(
      byCommand("creatureFalls", () => "runtimeMovement" as const),
      byCommand("mountCreature", () => "runtimeMovement" as const),
      byCommand("dismount", () => "runtimeMovement" as const),
      byCommand("moveMount", () => "runtimeMovement" as const),
      byCommand("directMount", () => "runtimeMovement" as const),
      byCommand("standMountFromProne", () => "runtimeMovement" as const),
      byCommand("saveToStayMounted", () => "runtimeSavingThrow" as const),
      byCommand(
        "takeStatBlockBonusAction",
        () => "runtimeStatBlockBonusAction" as const,
      ),
      byCommand(
        "shareRegainedHitPoints",
        () => "runtimeTableDecision" as const,
      ),
    )
    .pipe(
      byCommand("detachFromCreature", () => "runtimeMovement" as const),
      byCommand("endAttachment", () => "runtimeEffectCleanup" as const),
      byCommand("dropProne", () => "runtimeMovement" as const),
      byCommand("escapeGrappleWithMovement", () => "runtimeMovement" as const),
      byCommand(
        "interactWithObject",
        () => "runtimeObjectInteraction" as const,
      ),
      byCommand("pickUpHeldWeapon", () => "runtimeObjectInteraction" as const),
      byCommand(
        "pickUpWeaponToCarry",
        () => "runtimeObjectInteraction" as const,
      ),
      byCommand(
        "changeWeaponAfterAttack",
        () => "runtimeAttackWeaponChange" as const,
      ),
      byCommand("changeWeaponGrip", () => "runtimeWeaponGrip" as const),
      byCommand(
        "exchangeSpellSlotForFeatureUse",
        () => "runtimeSpellSlotForFeatureUseExchange" as const,
      ),
      byCommand(
        "consumeHeldPotion",
        () => "runtimeCommandConsumeHeldPotion" as const,
      ),
      byCommand(
        "activateHeldItemCharge",
        () => "runtimeHeldItemChargeActivation" as const,
      ),
      byCommand(
        "throwWornItemCharges",
        () => "runtimeWornItemChargeThrow" as const,
      ),
      byCommand("throwWeaponAsBolt", () => "runtimeWeaponBoltThrow" as const),
      byCommand(
        "rollHeldItemDestruction",
        () => "runtimeHeldItemDestructionRoll" as const,
      ),
      Match.exhaustive,
    );
}
