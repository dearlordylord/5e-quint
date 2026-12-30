import { Match } from "effect";
import type {
  BattleFill,
  BattleSpellCastReactionFact,
} from "../battle-state-execution.ts";
import type { BattleFillAfterTurnConstraintSomaticSpellFailureOutcome } from "./save-gated-turn-constraint-runtime.ts";
import { parseSpellCastReactionFactsFill } from "./spell-cast-reaction-facts-fill.ts";

export type WeaponAttackOverrideFillInput = {
  readonly reactionSpellTargetFacts: readonly BattleSpellCastReactionFact[];
};

export type WeaponAttackOverrideFillInputParseResult =
  | {
      readonly tag: "parsed";
      readonly input: WeaponAttackOverrideFillInput;
    }
  | { readonly tag: "invalid"; readonly message: string };

type WeaponAttackOverrideFillClassification =
  | {
      readonly tag: "reactionFacts";
      readonly facts: readonly BattleSpellCastReactionFact[];
    }
  | { readonly tag: "invalid"; readonly message: string };

const ORDINARY_FILL_MESSAGE =
  "Weapon attack override spells do not use target, roll, damage, or save fills.";

function ordinaryFillIsInvalid(): WeaponAttackOverrideFillClassification {
  return { tag: "invalid", message: ORDINARY_FILL_MESSAGE };
}

function classifyTargetSpatialFactsFill(
  fill: Extract<BattleFill, { readonly kind: "targetSpatialFacts" }>,
): WeaponAttackOverrideFillClassification {
  const parsed = parseSpellCastReactionFactsFill(fill);
  return parsed.tag === "ok"
    ? { tag: "reactionFacts", facts: parsed.facts }
    : {
        tag: "invalid",
        message:
          parsed.tag === "invalid" ? parsed.message : ORDINARY_FILL_MESSAGE,
      };
}

function classifyWeaponAttackOverrideFill(
  fill: BattleFillAfterTurnConstraintSomaticSpellFailureOutcome,
): WeaponAttackOverrideFillClassification {
  return Match.value(fill).pipe(
    Match.discriminatorsExhaustive("kind")({
      readyDeclaration: ordinaryFillIsInvalid,
      helpAttackAllyDecision: ordinaryFillIsInvalid,
      helpAttackEnemyDecision: ordinaryFillIsInvalid,
      helpAbilityCheckDecision: ordinaryFillIsInvalid,
      areaWindStrength: ordinaryFillIsInvalid,
      attackRoll: ordinaryFillIsInvalid,
      rolledDice: ordinaryFillIsInvalid,
      damageTypeChoice: ordinaryFillIsInvalid,
      savingThrowOutcome: ordinaryFillIsInvalid,
      conditionChoice: ordinaryFillIsInvalid,
      skillChoice: ordinaryFillIsInvalid,
      abilityChoice: ordinaryFillIsInvalid,
      targetAbilityChoices: ordinaryFillIsInvalid,
      temporaryAbilityCheckRollModeActiveEffectCount: ordinaryFillIsInvalid,
      compelledBehaviorOptionChoice: ordinaryFillIsInvalid,
      spellCurseChoice: ordinaryFillIsInvalid,
      spellShapeShiftFormChoice: ordinaryFillIsInvalid,
      selfTransformationModeChoice: ordinaryFillIsInvalid,
      fallDamageLanding: ordinaryFillIsInvalid,
      grantedFlightEndDisposition: ordinaryFillIsInvalid,
      wildShapeEquipmentDisposition: ordinaryFillIsInvalid,
      movableLightPlacement: ordinaryFillIsInvalid,
      heroicInspirationDamageDieDecision: ordinaryFillIsInvalid,
      heroicInspirationDamageDieReplacement: ordinaryFillIsInvalid,
      unitFeatureDecision: ordinaryFillIsInvalid,
      hitPointHealingDistribution: ordinaryFillIsInvalid,
      healingPoolTouch: ordinaryFillIsInvalid,
      compelledDropPosition: ordinaryFillIsInvalid,
      notTaken: ordinaryFillIsInvalid,
      heldObjectFacts: ordinaryFillIsInvalid,
      frightenedSourceSight: ordinaryFillIsInvalid,
      toolPossessionFacts: ordinaryFillIsInvalid,
      objectInteractionRuling: ordinaryFillIsInvalid,
      consumableRecipient: ordinaryFillIsInvalid,
      cantripDamageTemporaryHitPointsRecipient: ordinaryFillIsInvalid,
      weaponDropPosition: ordinaryFillIsInvalid,
      cunningStrikeEndTurnCoverFacts: ordinaryFillIsInvalid,
      spawnedCompanionConnection: ordinaryFillIsInvalid,
      companionReappearancePlacement: ordinaryFillIsInvalid,
      companionReappearanceInitiative: ordinaryFillIsInvalid,
      weaponAttackDamageEnhancementTargetItem: ordinaryFillIsInvalid,
      targetChoice: ordinaryFillIsInvalid,
      damageRelationshipDecisions: ordinaryFillIsInvalid,
      targetSpatialFacts: classifyTargetSpatialFactsFill,
      objectTargetChoice: ordinaryFillIsInvalid,
      ongoingSpellTargetChoice: ordinaryFillIsInvalid,
      objectContactTargets: ordinaryFillIsInvalid,
      objectDropResolution: ordinaryFillIsInvalid,
      spellAreaChoice: ordinaryFillIsInvalid,
      directionalPersistentAreaDirectionChoice: ordinaryFillIsInvalid,
      directedMoveDirectionChoice: ordinaryFillIsInvalid,
      movableZoneRamMovement: ordinaryFillIsInvalid,
      movableZoneRepositionMovement: ordinaryFillIsInvalid,
      persistentAreaSourceTurnTranslation: ordinaryFillIsInvalid,
      persistentAreaSourceTurnStrike: ordinaryFillIsInvalid,
      endTurnOccurrenceOrder: ordinaryFillIsInvalid,
      selfRestorationChoice: ordinaryFillIsInvalid,
      startTurnOccurrenceOrder: ordinaryFillIsInvalid,
      temporaryHitPointChoice: ordinaryFillIsInvalid,
      turnStartHeroicInspirationChoice: ordinaryFillIsInvalid,
      triggeredUseDecision: ordinaryFillIsInvalid,
      simultaneousDamageOrder: ordinaryFillIsInvalid,
      simultaneousEffectOrder: ordinaryFillIsInvalid,
      cunningStrikeOption: ordinaryFillIsInvalid,
      teleportDestination: ordinaryFillIsInvalid,
      summonedCreaturePlacement: ordinaryFillIsInvalid,
      reanimatedCreatures: ordinaryFillIsInvalid,
      summonedCreatureOrders: ordinaryFillIsInvalid,
      accompaniedTeleportation: ordinaryFillIsInvalid,
      spatialMeleeSpellAttackProxyPosition: ordinaryFillIsInvalid,
      spellTargetAllocation: ordinaryFillIsInvalid,
      spellTargetList: ordinaryFillIsInvalid,
      deathSavingThrow: ordinaryFillIsInvalid,
      statBlockRechargeRoll: ordinaryFillIsInvalid,
      concentrationSavingThrow: ordinaryFillIsInvalid,
      attackDamageDisposition: ordinaryFillIsInvalid,
      targetingSaveInterdictionOutcome: ordinaryFillIsInvalid,
      interruptDecision: ordinaryFillIsInvalid,
      movement: ordinaryFillIsInvalid,
      controlledVerticalSuspensionAltitudeChange: ordinaryFillIsInvalid,
      controlledVerticalSuspensionInitialRise: ordinaryFillIsInvalid,
      abilityCheck: ordinaryFillIsInvalid,
      grappleOutcome: ordinaryFillIsInvalid,
      shoveOutcome: ordinaryFillIsInvalid,
    }),
  );
}

export function parseWeaponAttackOverrideFillInput(
  fills: readonly BattleFillAfterTurnConstraintSomaticSpellFailureOutcome[],
): WeaponAttackOverrideFillInputParseResult {
  let reactionSpellTargetFacts: readonly BattleSpellCastReactionFact[] = [];
  let reactionFactsWereSupplied = false;
  for (const fill of fills) {
    const classification = classifyWeaponAttackOverrideFill(fill);
    if (classification.tag === "invalid") {
      return classification;
    }
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (reactionFactsWereSupplied) {
      return {
        tag: "invalid",
        message: "Spell-cast Reaction trigger facts were filled twice.",
      };
    }
    /* v8 ignore stop -- @preserve */
    reactionSpellTargetFacts = classification.facts;
    reactionFactsWereSupplied = true;
  }
  return { tag: "parsed", input: { reactionSpellTargetFacts } };
}
