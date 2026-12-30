import { trueFormOrigin } from "../active-effect/assumed-form.ts";
import { reactionCommandsForResponder } from "./reaction-command.ts";
import { optionalProperty } from "../optional-property.ts";
import { initiativeOrder } from "@dnd/shared-algebras/initiative-algebra";
import { isReadonlyArrayNonEmpty } from "effect/Array";
import { Match } from "effect";
import { type BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import {
  sameBattleSubject,
  type BattleReadyResponse,
  type BattleReadyResponseSnapshot,
  type BattleSubject,
} from "../battle-subjects.ts";
import type { BattleCompanionSnapshot } from "../companion-state.ts";
import { battleCompanionEntries } from "../spawned-companion-state.ts";
import { CombatantId, battleReplayStackDepth } from "../identity.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { soundlessAreas } from "./soundless-area.ts";
import { illusoryImages } from "./illusory-image.ts";
import {
  creaturesSeenInsideWard,
  creatureTypeWardedAreas,
} from "./creature-type-warded-area.ts";
import {
  combatantSnapshot,
  normalizeEarlyEndedOngoingFeatures,
} from "./creature-state-execution.ts";
import {
  battleLightEmitters,
  battleObscurementZones,
} from "./spells-holes-fills.ts";
import {
  battleEmanationAuras,
  emanationAuraIsActive,
  reportedEmanationAuraMemberIds,
} from "./emanation-aura-membership.ts";
import {
  INTERRUPT_DECISION_HOLE_ID,
  INTERRUPT_DECISION_HOLE_INSTANCE,
} from "./battle-runtime-protocol.ts";
import type {
  BattleInterruptFrame,
  BattleInterruptDecisionHole,
  BattleInterruptCheckpoint,
  BattleInterruptDecisionFrontier,
  BattleSnapshot,
  BattleState,
  BattleTurnSnapshot,
} from "../battle-state-execution.ts";
import { currentRolledTurnBehavior } from "./rolled-turn-behavior.ts";

export function battleSnapshotProjection(state: BattleState): {
  readonly snapshot: BattleSnapshot;
} {
  return battleSnapshotProjectionFromCommittedState(state);
}

function battleSnapshotProjectionFromCommittedState(state: BattleState): {
  readonly snapshot: BattleSnapshot;
} {
  const normalizedState = normalizeEarlyEndedOngoingFeatures(state);
  if (normalizedState !== state) {
    return battleSnapshotProjectionFromCommittedState(normalizedState);
  }
  const turnOrder = [...initiativeOrder(state.initiative)];

  const snapshot: BattleSnapshot = {
    battleId: state.battleId,
    round: state.initiative.round,
    currentActorId: currentActorId(state),
    turnOrder,
    combatants: turnOrder.flatMap((id) => {
      const combatant = state.combatants.get(id);
      return combatant == null ? [] : [combatantSnapshot(state, combatant)];
    }),
    companions: battleCompanionEntries(state).flatMap(
      (entry): readonly BattleCompanionSnapshot[] => {
        if (entry.companion.status === "dismissedForever") {
          // The dismissedForever tombstone exists only for settlement; it is not
          // a live companion, so it is not part of the read-model snapshot.
          return [];
        }
        if (entry.companion.status !== "present") {
          return [entry.companion];
        }
        const { combatantId, ...snapshotCompanion } = entry.companion;
        const combatant = presentFamiliarSnapshotFacts(state, combatantId);
        return [
          {
            ...snapshotCompanion,
            companionId: combatantId,
            resolvedStatBlockId: combatant.resolvedStatBlockId,
            initiative: combatant.initiative,
          },
        ];
      },
    ),
    storedLightEmitters: state.lightEmitters,
    lightEmitters: battleLightEmitters(state),
    obscurementZones: battleObscurementZones(state),
    turn: battleTurnSnapshot(state),
    readiedResponses: {
      spells: [...state.readiedSpells].map(([casterId, readiedSpell]) => ({
        casterId,
        ...readiedSpell,
      })),
      actionsOrMovements: [...state.readiedResponses].map(
        ([actorId, readiedResponse]) => ({
          actorId,
          trigger: readiedResponse.trigger,
          response: readyResponseSnapshot(readiedResponse.response),
          expiresAt: readiedResponse.expiresAt,
        }),
      ),
    },
    helpAttackMarkers: state.helpAttacks,
    helpAbilityCheckMarkers: state.helpAbilityChecks,
    emanationAuras: battleEmanationAuras(state).map((aura) => ({
      originId: aura.originId,
      auraRef: aura.auraRef,
      radiusFeet: aura.radiusFeet,
      ...optionalProperty("aroundAreaId", aura.aroundAreaId),
      active: emanationAuraIsActive(state, aura),
      memberIds: reportedEmanationAuraMemberIds(state, aura),
    })),
    creatureTypeWardedAreas: creatureTypeWardedAreas(state).map((ward) => ({
      sourceCombatantId: ward.sourceCombatantId,
      effectRef: ward.effectRef,
      areaId: ward.areaId,
      creatureTypes: ward.creatureTypes,
      direction: ward.direction,
      insideIds: creaturesSeenInsideWard(state, ward),
    })),
    movementCostAreas: state.movementCostAreas,
    soundlessAreas: soundlessAreas(state).map((area) => ({
      sourceCombatantId: area.sourceCombatantId,
      effectRef: area.effectRef,
      areaId: area.areaId,
      insideIds: area.insideIds,
    })),
    illusoryImages: illusoryImages(state).map((image) => ({
      sourceCombatantId: image.sourceCombatantId,
      effectRef: image.effectRef,
      areaId: image.areaId,
      discernedByIds: image.discernedByIds,
    })),
  };
  return { snapshot };
}

function readyResponseSnapshot(
  response: BattleReadyResponse,
): BattleReadyResponseSnapshot {
  return Match.value(response).pipe(
    Match.discriminatorsExhaustive("kind")({
      movement: () => ({ kind: "movement" as const }),
      attack: ({ selection }) => ({
        kind: "attack" as const,
        procedureRef: selection.procedureRef,
      }),
      action: ({ subject }) => ({ kind: "action" as const, subject }),
    }),
  );
}

export function snapshotBattle(state: BattleState): BattleSnapshot {
  return battleSnapshotProjection(state).snapshot;
}

export function battleTurnSnapshot(state: BattleState): BattleTurnSnapshot {
  const resources = state.currentTurnResources;
  return {
    actionResources: resources.actionResources,
    actionTakenThisTurn: resources.actionTakenThisTurn,
    bonusActionQuotaAvailable: resources.currentHasBonusAction,
    rolledTurnBehavior: currentRolledTurnBehavior(state),
    objectInteraction: resources.objectInteraction,
    jumpDistanceMultiplier: resources.jumpDistanceMultiplier,
    heightenedStepOfTheWindCarriedCreatures:
      resources.heightenedStepOfTheWindCarriedCreatures,
    spellSlotUsesThisTurn: resources.spellSlotUsesThisTurn,
    levelOnePlusSpellCastsThisTurn: resources.levelOnePlusSpellCastsThisTurn,
    quickenedLevelOnePlusSpellCastsThisTurn:
      resources.quickenedLevelOnePlusSpellCastsThisTurn,
    attackRollMadeThisTurn: resources.attackRollMadeThisTurn,
    weaponChangeAfterAttack: resources.weaponChangeAfterAttack,
    brutalStrikeChosenThisTurn: resources.brutalStrike.kind !== "available",
    ...optionalProperty(
      "selfAltitudeMovementSpentFeet",
      resources.selfAltitudeMovementSpentFeet,
    ),
    ...optionalProperty(
      "markedDamageSecondaryTargetUses",
      resources.markedDamageSecondaryTargetUses,
    ),
    attackDamageRidersUsedThisTurn: resources.attackDamageRidersUsedThisTurn,
    stunningStrikesUsedThisTurn: resources.stunningStrikesUsedThisTurn,
    recklessAttackWhileRagingUsedThisTurn:
      resources.recklessAttackWhileRagingUsedThisTurn,
    weaponDamageDiceRollChoicesUsedThisTurn:
      resources.weaponDamageDiceRollChoicesUsedThisTurn,
    weaponMasteryCleaveAttackersUsedThisTurn:
      resources.weaponMasteryCleaveAttackersUsedThisTurn,
    attackRollDefensesTriggeredThisTurn:
      resources.attackRollDefensesTriggeredThisTurn,
    huntersPreyHordeBreakerUsedThisTurn:
      resources.huntersPreyHordeBreakerUsedThisTurn,
    grapplerPunchAndGrabUsedThisTurn:
      resources.grapplerPunchAndGrabUsedThisTurn,
    ...optionalProperty(
      "lightWeaponAttackMade",
      resources.lightWeaponAttackMade,
    ),
    dashMovementBonusFeet: resources.dashMovementBonusFeet,
    disengaged: resources.disengaged,
  };
}

function presentFamiliarSnapshotFacts(
  state: BattleState,
  familiarId: CombatantId,
) {
  const combatant = state.combatants.get(familiarId);
  const origin =
    combatant === undefined ? undefined : trueFormOrigin(combatant);
  if (combatant === undefined || origin?.kind !== "statBlock") {
    throw new Error(
      "Present spawned-companion snapshot requires a Stat Block combatant.",
    );
  }
  return {
    initiative: combatant.initiative,
    resolvedStatBlockId: origin.statBlockId,
  };
}

export function interruptDecisionFrontier(
  state: BattleState,
): BattleInterruptDecisionFrontier | null {
  const frame = currentInterruptCheckpoint(state);
  return frame === null ||
    frame.activeInterrupt !== undefined ||
    !isReadonlyArrayNonEmpty(frame.choices)
    ? null
    : {
        kind: "interruptDecision",
        trigger: frame.trigger,
        decisionHole: interruptDecisionHole(frame, state),
        choices: frame.choices,
        stackDepth: battleReplayStackDepth(state.interruptStack.length),
      };
}

export function currentInterruptFrame(
  state: BattleState,
): BattleInterruptFrame | null {
  return state.interruptStack[state.interruptStack.length - 1] ?? null;
}

export function currentInterruptCheckpoint(
  state: BattleState,
): BattleInterruptCheckpoint | null {
  const frame = currentInterruptFrame(state);
  return frame?.kind === "interruptCheckpoint" ? frame.frame : null;
}

/** Whether the subject is the Reaction being taken in the open window. */
export function isActiveInterruptSubject(
  state: BattleState,
  subject: BattleSubject,
): boolean {
  const activeInterruptSubject =
    currentInterruptCheckpoint(state)?.activeInterrupt?.subject;
  return (
    activeInterruptSubject !== undefined &&
    sameBattleSubject(subject, activeInterruptSubject)
  );
}

export function interruptDecisionHole(
  frame: BattleInterruptCheckpoint,
  state?: BattleState,
): BattleInterruptDecisionHole {
  const reactionCommands =
    state === undefined
      ? []
      : unofferedEligibleResponders(frame).flatMap((responderId) =>
          reactionCommandsForResponder(state, responderId).map((command) => ({
            ...command,
            responderId,
          })),
        );
  return {
    holeInstanceKey: INTERRUPT_DECISION_HOLE_INSTANCE,
    holeId: INTERRUPT_DECISION_HOLE_ID,
    kind: "interruptDecision",
    label: `${interruptTriggerLabel(frame.trigger)} interrupt decision`,
    trigger: frame.trigger,
    eligibleResponders: unofferedEligibleResponders(frame),
    ...(reactionCommands.length === 0 ? {} : { reactionCommands }),
  };
}

export function interruptTriggerLabel(trigger: BattleInterruptTrigger): string {
  return Match.value(trigger).pipe(
    Match.when("attackHit", () => "Attack hit"),
    Match.when("attackDamage", () => "Attack damage"),
    Match.when("abilityCheckSucceeded", () => "Ability check succeeds"),
    Match.when("spellCast", () => "Spell cast"),
    Match.when("saveFailed", () => "Failed save"),
    Match.when("afterDamage", () => "After damage"),
    Match.when("creatureFalls", () => "Creature falls"),
    Match.when("opportunityAttack", () => "Opportunity Attack"),
    Match.when("reportedReadyTrigger", () => "Reported Ready trigger"),
    Match.exhaustive,
  );
}

export function unofferedEligibleResponders(
  frame: BattleInterruptCheckpoint,
): readonly CombatantId[] {
  const offered = new Set(frame.offeredResponders);
  return frame.eligibleResponders.filter(
    (reactorId) => !offered.has(reactorId),
  );
}
