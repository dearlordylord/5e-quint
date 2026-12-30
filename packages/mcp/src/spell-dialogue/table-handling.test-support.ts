// How the table goes about each kind of question.
import type { CombatantId } from "@dnd/battle-runtime";
import { movementFeet } from "@dnd/shared/types";
import { Match } from "effect";
import { spellAreaChoice } from "./areas.test-support.ts";
import * as choices from "./choices.test-support.ts";
import { anything, NOT_ASKED_HERE, type Asked } from "./facts.test-support.ts";
import type { Handling } from "./handling.test-support.ts";
import { movableLightPlacement } from "./lights.test-support.ts";
import * as moves from "./movement.test-support.ts";
import { objectTargetChoice } from "./object-targets.test-support.ts";
import type { Question } from "./position.test-support.ts";
import * as rolls from "./rolls.test-support.ts";
import { savingThrowOutcome } from "./saves.test-support.ts";
import { targetSpatialFacts } from "./spatial-reports.test-support.ts";
import * as targets from "./spell-targets.test-support.ts";
import { targetChoice } from "./target-choice.test-support.ts";

/** A height of 0 feet is a true answer too. */
const controlledVerticalSuspensionInitialRise = ({
  holeId,
  maxDistanceFeet,
}: Asked<"controlledVerticalSuspensionInitialRise">): Handling =>
  anything(
    [movementFeet(0), maxDistanceFeet].map((distanceFeet) => ({
      kind: "controlledVerticalSuspensionInitialRise",
      holeId,
      value: { distanceFeet },
    })),
  );

const notAskedHere = (): Handling => NOT_ASKED_HERE;

export const tableHandling = (
  question: Question,
  named: readonly CombatantId[],
): Handling =>
  Match.value(question).pipe(
    Match.discriminatorsExhaustive("kind")({
      // Rolls.
      attackRoll: rolls.attackRoll,
      rolledDice: rolls.rolledDice,
      abilityCheck: rolls.abilityCheck,
      concentrationSavingThrow: rolls.concentrationSavingThrow,
      savingThrowOutcome: (save) => savingThrowOutcome(save, named),
      // Listed choices.
      damageTypeChoice: choices.damageTypeChoice,
      abilityChoice: choices.abilityChoice,
      conditionChoice: choices.conditionChoice,
      skillChoice: choices.skillChoice,
      compelledBehaviorOptionChoice: choices.compelledBehaviorOptionChoice,
      spellCurseChoice: choices.spellCurseChoice,
      spellShapeShiftFormChoice: choices.spellShapeShiftFormChoice,
      selfTransformationModeChoice: choices.selfTransformationModeChoice,
      targetAbilityChoices: choices.targetAbilityChoices,
      areaWindStrength: choices.areaWindStrength,
      // Reports.
      targetSpatialFacts,
      helpAbilityCheckDecision: choices.helpAbilityCheckDecision,
      temporaryAbilityCheckRollModeActiveEffectCount:
        choices.temporaryAbilityCheckRollModeActiveEffectCount,
      directionalPersistentAreaDirectionChoice:
        choices.directionalPersistentAreaDirectionChoice,
      directedMoveDirectionChoice: choices.directedMoveDirectionChoice,
      persistentAreaSourceTurnStrike: choices.persistentAreaSourceTurnStrike,
      persistentAreaSourceTurnTranslation:
        choices.persistentAreaSourceTurnTranslation,
      controlledVerticalSuspensionInitialRise,
      // Somebody or something has to be there.
      targetChoice,
      spellTargetList: targets.spellTargetList,
      spellTargetAllocation: targets.spellTargetAllocation,
      objectTargetChoice,
      objectContactTargets: targets.objectContactTargets,
      ongoingSpellTargetChoice: targets.ongoingSpellTargetChoice,
      weaponAttackDamageEnhancementTargetItem: targets.weaponItem,
      spellAreaChoice,
      teleportDestination: moves.teleportDestination,
      summonedCreaturePlacement: moves.summonedCreaturePlacement,
      accompaniedTeleportation: moves.accompaniedTeleportation,
      simultaneousDamageOrder: moves.simultaneousDamageOrder,
      movement: moves.movement,
      movableZoneRamMovement: moves.movableZoneRamMovement,
      movableZoneRepositionMovement: moves.movableZoneRepositionMovement,
      spatialMeleeSpellAttackProxyPosition:
        moves.spatialMeleeSpellAttackProxyPosition,
      movableLightPlacement,
      controlledVerticalSuspensionAltitudeChange:
        moves.controlledVerticalSuspensionAltitudeChange,
      // The sweep doesn't come upon these. A spell's round walks the acts that
      // the spell adds, and not what it changes in others: an attack on a
      // creature under Sanctuary, for example.
      // The creatures of a casting that takes ten turns, and their orders.
      reanimatedCreatures: notAskedHere,
      summonedCreatureOrders: notAskedHere,
      companionReappearanceInitiative: notAskedHere,
      companionReappearancePlacement: notAskedHere,
      compelledDropPosition: notAskedHere,
      consumableRecipient: notAskedHere,
      cunningStrikeEndTurnCoverFacts: notAskedHere,
      cunningStrikeOption: notAskedHere,
      damageRelationshipDecisions: notAskedHere,
      endTurnOccurrenceOrder: notAskedHere,
      fallDamageLanding: notAskedHere,
      grantedFlightEndDisposition: notAskedHere,
      grappleOutcome: notAskedHere,
      helpAttackAllyDecision: notAskedHere,
      helpAttackEnemyDecision: notAskedHere,
      heroicInspirationDamageDieDecision: notAskedHere,
      heroicInspirationDamageDieReplacement: notAskedHere,
      healingPoolTouch: notAskedHere,
      hitPointHealingDistribution: notAskedHere,
      objectDropResolution: notAskedHere,
      objectInteractionRuling: notAskedHere,
      readyDeclaration: notAskedHere,
      selfRestorationChoice: notAskedHere,
      shoveOutcome: notAskedHere,
      spawnedCompanionConnection: notAskedHere,
      spellcastingAbilityCheck: notAskedHere,
      startTurnOccurrenceOrder: notAskedHere,
      statBlockRechargeRoll: notAskedHere,
      targetingSaveInterdictionOutcome: notAskedHere,
      toolPossessionFacts: notAskedHere,
      turnConstraintSomaticSpellFailureOutcome: notAskedHere,
      turnStartHeroicInspirationChoice: notAskedHere,
      weaponDropPosition: notAskedHere,
      wildShapeEquipmentDisposition: notAskedHere,
      frightenedSourceSight: notAskedHere,
      heldObjectFacts: notAskedHere,
      cantripDamageTemporaryHitPointsRecipient: notAskedHere,
      simultaneousEffectOrder: notAskedHere,
      temporaryHitPointChoice: notAskedHere,
      attackDamageDisposition: notAskedHere,
      triggeredUseDecision: notAskedHere,
      unitFeatureDecision: notAskedHere,
      deathSavingThrow: notAskedHere,
    }),
  );
