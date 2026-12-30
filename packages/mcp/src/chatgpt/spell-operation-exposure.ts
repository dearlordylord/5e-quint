import {
  refineOperations,
  type ChatGptExposureAccounting,
} from "./operation-exposure.ts";

export const SPELL_PROCEDURE_EXPOSURE = {
  abilityD20TestRollModeSaveGate: refineOperations(
    "spellOperations",
    "abilityD20TestRollModeSaveGate",
  ),
  afterHitDamage: refineOperations("spellOperations", "afterHitDamage"),
  afterHitDamageAndIllumination: refineOperations(
    "spellOperations",
    "afterHitDamageAndIllumination",
  ),
  afterHitSaveGatedCondition: refineOperations(
    "spellOperations",
    "afterHitSaveGatedCondition",
  ),
  afterHitTimedDamageAndSave: refineOperations(
    "spellOperations",
    "afterHitTimedDamageAndSave",
  ),
  areaMovementDistanceDamage: refineOperations(
    "spellOperations",
    "areaMovementDistanceDamage",
  ),
  attackBurstSaveDamage: refineOperations(
    "spellOperations",
    "attackBurstSaveDamage",
  ),
  chainedSpellAttackDamage: refineOperations(
    "spellOperations",
    "chainedSpellAttackDamage",
  ),
  meleeHitRetaliatoryDamage: refineOperations(
    "spellOperations",
    "meleeHitRetaliatoryDamage",
  ),
  turnEndEtherealPhase: refineOperations(
    "spellOperations",
    "turnEndEtherealPhase",
  ),
  chosenDamageResistance: refineOperations(
    "spellOperations",
    "chosenDamageResistance",
  ),
  saveGatedCurse: refineOperations("spellOperations", "saveGatedCurse"),
  saveGatedPhantasm: refineOperations("spellOperations", "saveGatedPhantasm"),
  saveGatedShapeShift: refineOperations(
    "spellOperations",
    "saveGatedShapeShift",
  ),
  compelledNextTurnBehavior: refineOperations(
    "spellOperations",
    "compelledNextTurnBehavior",
  ),
  compositeTargetBuffWithAftermath: refineOperations(
    "spellOperations",
    "compositeTargetBuffWithAftermath",
  ),
  conditionImmunityAndTurnStartTemporaryHitPoints: refineOperations(
    "spellOperations",
    "conditionImmunityAndTurnStartTemporaryHitPoints",
  ),
  conditionRemovalProtection: refineOperations(
    "spellOperations",
    "conditionRemovalProtection",
  ),
  unhinderedMovement: refineOperations("spellOperations", "unhinderedMovement"),
  mistCloudForm: refineOperations("spellOperations", "mistCloudForm"),
  spellDamageZeroHitPointProtection: refineOperations(
    "spellOperations",
    "spellDamageZeroHitPointProtection",
  ),
  savingThrowAdvantageAndMaximizedHealing: refineOperations(
    "spellOperations",
    "savingThrowAdvantageAndMaximizedHealing",
  ),
  controlledVerticalSuspension: refineOperations(
    "spellOperations",
    "controlledVerticalSuspension",
  ),
  enclosingBarrier: refineOperations("spellOperations", "enclosingBarrier"),
  creatureSizeDecrease: refineOperations(
    "spellOperations",
    "creatureSizeDecrease",
  ),
  creatureSizeIncrease: refineOperations(
    "spellOperations",
    "creatureSizeIncrease",
  ),
  creatureTypeProtection: refineOperations(
    "spellOperations",
    "creatureTypeProtection",
  ),
  creatureTypeWardedArea: refineOperations(
    "spellOperations",
    "creatureTypeWardedArea",
  ),
  soundlessArea: refineOperations("spellOperations", "soundlessArea"),
  movementCostArea: refineOperations("spellOperations", "movementCostArea"),
  illusoryImage: refineOperations("spellOperations", "illusoryImage"),
  damageReduction: refineOperations("spellOperations", "damageReduction"),
  directCondition: refineOperations("spellOperations", "directCondition"),
  directConditionRemoval: refineOperations(
    "spellOperations",
    "directConditionRemoval",
  ),
  directHitPointRestoration: refineOperations(
    "spellOperations",
    "directHitPointRestoration",
  ),
  directionalPersistentArea: refineOperations(
    "spellOperations",
    "directionalPersistentArea",
  ),
  duplicateHitInterception: refineOperations(
    "spellOperations",
    "duplicateHitInterception",
  ),
  fallingCreatureMitigationReaction: refineOperations(
    "spellOperations",
    "fallingCreatureMitigationReaction",
  ),
  fixedCostMovementReplacement: refineOperations(
    "spellOperations",
    "fixedCostMovementReplacement",
  ),
  grantedAlternateActionCost: refineOperations(
    "spellOperations",
    "grantedAlternateActionCost",
  ),
  grantedAreaSaveDamageAction: refineOperations(
    "spellOperations",
    "grantedAreaSaveDamageAction",
  ),
  repeatableAreaSaveDamage: refineOperations(
    "spellOperations",
    "repeatableAreaSaveDamage",
  ),
  heldLight: refineOperations("spellOperations", "heldLight"),
  heldLightHurl: refineOperations("spellOperations", "heldLightHurl"),
  linkedDefenseResistanceDamageShare: refineOperations(
    "spellOperations",
    "linkedDefenseResistanceDamageShare",
  ),
  magicSuppressionEmanation: refineOperations(
    "spellOperations",
    "magicSuppressionEmanation",
  ),
  magicalDarknessPointOrigin: refineOperations(
    "spellOperations",
    "magicalDarknessPointOrigin",
  ),
  makeStable: refineOperations("spellOperations", "makeStable"),
  reviveDeadCreature: refineOperations("spellOperations", "reviveDeadCreature"),
  curseRemoval: refineOperations("spellOperations", "curseRemoval"),
  markedDamageRider: refineOperations(
    "spellOperations",
    "markedDamageRider.cast",
    "markedDamageRider.transfer",
  ),
  movableLightManifestation: refineOperations(
    "spellOperations",
    "movableLightManifestation.create",
    "movableLightManifestation.reposition",
  ),
  objectContactDamage: refineOperations(
    "spellOperations",
    "objectContactDamage",
  ),
  objectContactDamageRepeat: refineOperations(
    "spellOperations",
    "objectContactDamageRepeat",
  ),
  objectLight: refineOperations("spellOperations", "objectLight"),
  ongoingSpellEnd: refineOperations("spellOperations", "ongoingSpellEnd"),
  perceptionGatedAttackRollDefense: refineOperations(
    "spellOperations",
    "perceptionGatedAttackRollDefense",
  ),
  persistentAreaSaveComposite: refineOperations(
    "spellOperations",
    "persistentAreaSaveComposite",
  ),
  persistentAreaSaveCondition: refineOperations(
    "spellOperations",
    "persistentAreaSaveCondition",
  ),
  persistentAreaSaveConditionEscape: refineOperations(
    "spellOperations",
    "persistentAreaSaveConditionEscape",
  ),
  persistentAreaSaveDamage: refineOperations(
    "spellOperations",
    "persistentAreaSaveDamage",
  ),
  persistentAreaTrait: refineOperations(
    "spellOperations",
    "persistentAreaTrait",
  ),
  persistentArmorEffect: refineOperations(
    "spellOperations",
    "persistentArmorEffect",
  ),
  repeatedDamageAllocation: refineOperations(
    "spellOperations",
    "repeatedDamageAllocation",
  ),
  rollModifier: refineOperations("spellOperations", "rollModifier"),
  saveGatedAreaControl: refineOperations(
    "spellOperations",
    "saveGatedAreaControl",
  ),
  saveGatedAttackRollAdvantage: refineOperations(
    "spellOperations",
    "saveGatedAttackRollAdvantage",
  ),
  saveGatedCondition: refineOperations("spellOperations", "saveGatedCondition"),
  saveGatedConditionImmunity: refineOperations(
    "spellOperations",
    "saveGatedConditionImmunity",
  ),
  saveGatedConditionWithRepeat: refineOperations(
    "spellOperations",
    "saveGatedConditionWithRepeat",
  ),
  saveGatedDamage: refineOperations(
    "spellOperations",
    "saveGatedDamage.action",
    "saveGatedDamage.reaction",
  ),
  saveGatedRolledTurnBehavior: refineOperations(
    "spellOperations",
    "saveGatedRolledTurnBehavior",
  ),
  saveGatedTurnConstraintBundle: refineOperations(
    "spellOperations",
    "saveGatedTurnConstraintBundle",
  ),
  scalarBuff: refineOperations("spellOperations", "scalarBuff"),
  seeInvisibleObserverSight: refineOperations(
    "spellOperations",
    "seeInvisibleObserverSight",
  ),
  creatureSummoning: refineOperations("spellOperations", "creatureSummoning"),
  creatureReanimation: refineOperations(
    "spellOperations",
    "creatureReanimation",
  ),
  accompaniedTeleportation: refineOperations(
    "spellOperations",
    "accompaniedTeleportation",
  ),
  selfTeleport: refineOperations("spellOperations", "selfTeleport"),
  selfTransformationMode: refineOperations(
    "spellOperations",
    "selfTransformationMode",
  ),
  spatialMeleeSpellAttackProxy: refineOperations(
    "spellOperations",
    "spatialMeleeSpellAttackProxy.createAndAttack",
    "spatialMeleeSpellAttackProxy.repositionAndAttack",
  ),
  spellAttackDamage: refineOperations("spellOperations", "spellAttackDamage"),
  spellAttackSequence: refineOperations(
    "spellOperations",
    "spellAttackSequence",
  ),
  spellCastInterruptionReaction: refineOperations(
    "spellOperations",
    "spellCastInterruptionReaction",
  ),
  spellCreatedHeldObject: refineOperations(
    "spellOperations",
    "spellCreatedHeldObject",
  ),
  spellCreatedHeldObjectAttack: refineOperations(
    "spellOperations",
    "spellCreatedHeldObjectAttack",
  ),
  spellCreatedHeldObjectReEvoke: refineOperations(
    "spellOperations",
    "spellCreatedHeldObjectReEvoke",
  ),
  spellEmanationAura: refineOperations("spellOperations", "spellEmanationAura"),
  spellHostedWeaponAttack: refineOperations(
    "spellOperations",
    "spellHostedWeaponAttack",
  ),
  stagedSaveCondition: refineOperations(
    "spellOperations",
    "stagedSaveCondition",
  ),
  sunlightEmission: refineOperations("spellOperations", "sunlightEmission"),
  targetingSaveInterdiction: refineOperations(
    "spellOperations",
    "targetingSaveInterdiction",
  ),
  temporaryAbilityCheckRollMode: refineOperations(
    "spellOperations",
    "temporaryAbilityCheckRollMode",
  ),
  triggeredArmorDefense: refineOperations(
    "spellOperations",
    "triggeredArmorDefense",
  ),
  weaponAttackDamageEnhancement: refineOperations(
    "spellOperations",
    "weaponAttackDamageEnhancement",
  ),
  weaponAttackOverride: refineOperations(
    "spellOperations",
    "weaponAttackOverride",
  ),
  weaponDamageRider: refineOperations("spellOperations", "weaponDamageRider"),
} as const satisfies ChatGptExposureAccounting["spellProcedures"];
