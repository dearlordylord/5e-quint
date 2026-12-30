// KERNEL-COVERAGE: runtime-owner BATTLE.PROTOCOL.HOLE_FRONTIER_ORDERING

import { Match } from "effect";

import type {
  AvailableBattleAct,
  BattleHole,
  BattleInvalidReasonCode,
  BattleResolutionResult,
} from "./battle-state-execution.ts";

export const BATTLE_TRACE_HOLE_KINDS = [
  "readyDeclaration",
  "helpAttackAllyDecision",
  "helpAttackEnemyDecision",
  "helpAbilityCheckDecision",
  "areaWindStrength",
  "targetChoice",
  "targetSpatialFacts",
  "hitPointHealingDistribution",
  "healingPoolTouch",
  "objectTargetChoice",
  "ongoingSpellTargetChoice",
  "objectContactTargets",
  "objectDropResolution",
  "heldObjectFacts",
  "frightenedSourceSight",
  "objectInteractionRuling",
  "compelledDropPosition",
  "weaponDropPosition",
  "consumableRecipient",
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
  "spellCurseChoice",
  "spellShapeShiftFormChoice",
  "selfTransformationModeChoice",
  "fallDamageLanding",
  "grantedFlightEndDisposition",
  "wildShapeEquipmentDisposition",
  "temporaryAbilityCheckRollModeActiveEffectCount",
  "movableLightPlacement",
  "spellAreaChoice",
  "directionalPersistentAreaDirectionChoice",
  "directedMoveDirectionChoice",
  "teleportDestination",
  "summonedCreaturePlacement",
  "reanimatedCreatures",
  "summonedCreatureOrders",
  "accompaniedTeleportation",
  "spatialMeleeSpellAttackProxyPosition",
  "movableZoneRamMovement",
  "movableZoneRepositionMovement",
  "endTurnOccurrenceOrder",
  "simultaneousDamageOrder",
  "selfRestorationChoice",
  "startTurnOccurrenceOrder",
  "temporaryHitPointChoice",
  "turnStartHeroicInspirationChoice",
  "triggeredUseDecision",
  "simultaneousEffectOrder",
  "cunningStrikeOption",
  "persistentAreaSourceTurnTranslation",
  "persistentAreaSourceTurnStrike",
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
] as const satisfies ReadonlyArray<BattleHole["kind"]>;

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

export function battleActTraceCheckpoint(
  act: Pick<AvailableBattleAct, "initialHoles">,
): BattleTraceCheckpoint {
  return {
    tag: "actAvailable",
    holeKinds: battleTraceHoleKinds(act.initialHoles),
  };
}

export function battleResolutionTraceCheckpoint(
  result: BattleResolutionResult,
): BattleTraceCheckpoint {
  return Match.value(result).pipe(
    Match.when({ tag: "resolved" }, () => ({ tag: "resolved" as const })),
    Match.when({ tag: "needsHoles" }, (needsHoles) => ({
      tag: "needsHoles" as const,
      holeKinds: Match.value(needsHoles.frontier).pipe(
        Match.when({ kind: "holes" }, ({ holes }) =>
          battleTraceHoleKinds(holes),
        ),
        Match.when({ kind: "interruptDecision" }, ({ decisionHole }) =>
          battleTraceHoleKinds([decisionHole]),
        ),
        Match.exhaustive,
      ),
    })),
    Match.when({ tag: "invalid" }, (invalid) => ({
      tag: "invalid" as const,
      reason: invalid.reason,
    })),
    Match.exhaustive,
  );
}

export function battleTraceHoleKinds(
  holes: readonly Pick<BattleHole, "kind">[],
): readonly BattleTraceHoleKind[] {
  return holes.map((hole) => hole.kind);
}
