// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-directed-movement
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DIRECTED_MOVEMENT

// Movement a caster directs with a Bonus Action (SRD 5.2.1 Spells,
// Compulsion): what the caster can designate, and the move a Charmed creature
// still owes on its turn.

import {
  canSpendBonusAction,
  canSpendMovement,
} from "@dnd/shared-algebras/action-economy-algebra";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";

import { isConditionActiveEffectEndingBy } from "../active-effect/condition-ledger.ts";
import type {
  ConditionActiveEffectEndingBy,
  DesignatedDirectedMove,
} from "../active-effect/types.ts";
import type {
  BattleActDiscoveryCandidate,
  BattleActiveEffect,
  BattleConditionDirectedMoveSavingThrowOutcomeHole,
  BattleDirectedMoveDirectionChoiceHole,
  BattleState,
} from "../battle-state-execution.ts";
import type {
  BattleRuntimeCommand,
  BattleSubject,
} from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import { currentInterruptCheckpoint } from "./battle-snapshot.ts";
import { combatantConditions } from "./combatant-conditions.ts";
import { conditionSaveHoleFields } from "./condition-save-hole.ts";
import { battleSubjectActorId } from "./creature-state-execution.ts";
import { combatantCanTakeActions } from "./creature-state-leaves.ts";
import { directedMovementHole } from "./movement-holes.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { combatantCanMoveInState } from "./movement-speed.ts";
import { subjectEndsTurn } from "./turn-ending-subject.ts";

export type DirectedMoveSaveEffect = BattleActiveEffect &
  ConditionActiveEffectEndingBy<"directedMoveSave">;

/** A directed-movement condition whose creature has a move to make. */
export type DesignatedDirectedMoveEffect = {
  readonly effect: DirectedMoveSaveEffect;
  readonly designatedMove: DesignatedDirectedMove;
};

type DirectedMoveTarget = {
  readonly targetId: CombatantId;
  readonly effect: DirectedMoveSaveEffect;
};

/** The creatures whose movement this caster's spell lets it direct. */
export function directedMoveTargetsOf(
  state: BattleState,
  casterId: CombatantId,
): readonly DirectedMoveTarget[] {
  return [...state.combatants].flatMap(([targetId, target]) =>
    target.activeEffects.flatMap((effect) =>
      isConditionActiveEffectEndingBy(effect, "directedMoveSave") &&
      effect.sourceCombatantId === casterId
        ? [{ targetId, effect }]
        : [],
    ),
  );
}

/** The Bonus Action that directs every creature the spell still Charms. */
export function designateDirectedMoveHole(
  state: BattleState,
  casterId: CombatantId,
): BattleDirectedMoveDirectionChoiceHole | null {
  const [first, ...rest] = directedMoveTargetsOf(state, casterId);
  if (
    first === undefined ||
    !canSpendBonusAction(state.currentTurnResources) ||
    !combatantCanTakeActions(state, state.combatants.get(casterId))
  ) {
    return null;
  }
  const { sourceProcedureRef } = first.effect;
  const key = `battle:directed-move-direction:${casterId}:${sourceProcedureRef}`;
  return {
    kind: "directedMoveDirectionChoice",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "Direction the Charmed targets move in",
    sourceCombatantId: casterId,
    sourceProcedureRef,
    targetIds: [first.targetId, ...rest.map(({ targetId }) => targetId)],
    requiresTableSpatialFact: true,
  };
}

export function designateDirectedMoveActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const hole = designateDirectedMoveHole(state, actorId);
  return hole === null
    ? []
    : [
        {
          subject: {
            tag: "runtimeCommand",
            actorId,
            command: "designateDirectedMove",
          },
          initialHoles: [hole],
        },
      ];
}

/**
 * The directed moves this creature was given for its current turn and hasn't
 * made, while it is still Charmed.
 */
export function designatedDirectedMovesThisTurn(
  state: BattleState,
  actorId: CombatantId,
): readonly DesignatedDirectedMoveEffect[] {
  const actor = state.combatants.get(actorId);
  if (
    actor === undefined ||
    !hasCondition(combatantConditions(state, actor), "charmed")
  ) {
    return [];
  }
  return actor.activeEffects.flatMap((effect) => {
    if (!isConditionActiveEffectEndingBy(effect, "directedMoveSave")) return [];
    const { designatedMove } = effect.end;
    return designatedMove !== null &&
      designatedMove.onTurn.combatantId === actorId &&
      designatedMove.onTurn.round === state.initiative.round
      ? [{ effect, designatedMove }]
      : [];
  });
}

/** The directed moves that bind now: the creature has movement to make them. */
function pendingDirectedMoves(
  state: BattleState,
  actorId: CombatantId,
): readonly DesignatedDirectedMoveEffect[] {
  return combatantCanMoveInState(state, actorId) &&
    canSpendMovement(state.currentTurnResources)
    ? designatedDirectedMovesThisTurn(state, actorId)
    : [];
}

/**
 * The turn's options once its creature owes a directed move: the move joins
 * them, with a route or as the table's ruling that there is nowhere to go, and
 * any other way to spend its movement or end its turn waits for it.
 */
export function actsWithPendingDirectedMove(
  state: BattleState,
  actorId: CombatantId,
  acts: readonly BattleActDiscoveryCandidate[],
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly BattleActDiscoveryCandidate[] {
  const pending = pendingDirectedMoves(state, actorId);
  return pending.length === 0
    ? acts
    : [
        ...acts.filter(
          ({ subject }) => !waitsForDirectedMove(subject, actorId),
        ),
        ...pending.flatMap(({ effect, designatedMove }) => {
          const subject = {
            tag: "runtimeCommand" as const,
            actorId,
            command: "executeDirectedMove" as const,
            effectRef: effect.effectRef,
            directionId: designatedMove.directionId,
          };
          return [
            {
              subject: { ...subject, route: "safestRoute" as const },
              initialHoles: [
                directedMovementHole(
                  state,
                  actorId,
                  designatedMove.directionId,
                  battleObserverSenses,
                ),
              ],
            },
            {
              subject: { ...subject, route: "nowhereToGo" as const },
              initialHoles: [],
            },
          ];
        }),
      ];
}

/** Why this subject must wait for a directed move, or null if it needn't. */
export function pendingDirectedMoveObligationIssue(
  state: BattleState,
  subject: BattleSubject,
): string | null {
  const actorId = battleSubjectActorId(subject);
  return state.currentTurnStart === "started" &&
    currentInterruptCheckpoint(state) === null &&
    waitsForDirectedMove(subject, actorId) &&
    pendingDirectedMoves(state, actorId).length > 0
    ? "A creature directed to move must make that move before it moves in another way or ends its turn."
    : null;
}

// The commands that spend the creature's movement in another way or end its
// turn.
const HELD_BACK_BY_DIRECTED_MOVE = {
  startTurn: false,
  endTurn: true,
  endConcentration: false,
  endOngoingFeature: false,
  startSpellCasting: false,
  continueSpellCasting: false,
  move: true,
  escapeGrappleWithMovement: false,
  standFromProne: false,
  dropProne: false,
  mountCreature: false,
  dismount: false,
  moveMount: false,
  directMount: false,
  standMountFromProne: false,
  saveToStayMounted: false,
  takeStatBlockBonusAction: false,
  shareRegainedHitPoints: false,
  interactWithObject: false,
  pickUpHeldWeapon: false,
  pickUpWeaponToCarry: false,
  changeWeaponAfterAttack: false,
  consumeHeldPotion: false,
  endMistCloudFormWithBonusAction: false,
  activateHeldItemCharge: false,
  throwWornItemCharges: false,
  throwWeaponAsBolt: false,
  rollHeldItemDestruction: false,
  changeWeaponGrip: false,
  exchangeSpellSlotForFeatureUse: false,
  releaseReadiedSpell: false,
  releaseReadiedMovement: false,
  reportReadyTrigger: false,
  reportEmanationAuraMembers: false,
  reportLightExposure: false,
  reportCreatureTypeWardedAreaOccupants: false,
  reportSoundlessAreaOccupants: false,
  reportIllusoryImageDiscerners: false,
  releaseReadiedAction: false,
  releaseReadiedAttack: false,
  castTriggeredReactionSpell: false,
  releaseGrapple: false,
  detachFromCreature: false,
  endAttachment: false,
  opportunityAttack: false,
  retaliationAttack: false,
  retaliationDamage: false,
  persistentAreaSaveConditionSave: false,
  persistentAreaSaveConditionEscapeSave: false,
  persistentAreaSaveCompositeSave: false,
  persistentAreaSaveDamageSave: false,
  endPersistentAreaSaveDamageForEnvironment: false,
  endBurningForEnvironment: false,
  endPersistentAreaSaveConditionEscapeForDeparture: false,
  endPersistentAreaSaveConditionEscapeForAreaRemoval: false,
  directionalPersistentAreaSave: false,
  directionalPersistentAreaDirectionChange: false,
  movableZoneSave: false,
  persistentAreaSaveDamageExit: false,
  movableZoneReposition: false,
  movableZoneRam: false,
  releaseSpellCreatedHeldObject: false,
  protectionRelevantEffectSave: false,
  creatureTypeWardedAreaCrossingSave: false,
  creatureTypeProtectionConditionAttempt: false,
  creatureTypeProtectionPossessionAttempt: false,
  endPersistentAreaTraitForEnvironment: false,
  linkedDefenseResistanceDamageShareSeparation: false,
  completeSuggestedActivity: false,
  fixedCostMovementReplacement: true,
  grantedAreaSaveDamageAction: false,
  dealPhantasmDamage: false,
  orderSummonedCreatures: false,
  moveIllusoryImage: false,
  replaceSelfTransformationMode: false,
  executeCompelledGrovel: false,
  executeCompelledDrop: false,
  executeCompelledApproach: false,
  executeCompelledFlee: false,
  designateDirectedMove: false,
  executeDirectedMove: false,
  controlledVerticalSuspensionAltitudeControl: false,
  resolveFallDamageLanding: false,
  resolveGrantedFlightEnd: false,
  resolveMeleeHitRetaliatoryDamage: false,
  creatureFalls: false,
} as const satisfies Record<BattleRuntimeCommand, boolean>;

function waitsForDirectedMove(
  subject: BattleSubject,
  actorId: CombatantId,
): boolean {
  return (
    subjectEndsTurn(subject, actorId) ||
    (subject.tag === "runtimeCommand" &&
      subject.actorId === actorId &&
      HELD_BACK_BY_DIRECTED_MOVE[subject.command])
  );
}

/** The save a creature makes after moving the way it was directed. */
export function conditionDirectedMoveSavingThrowOutcomeHole(
  state: BattleState,
  targetId: CombatantId,
  effect: DirectedMoveSaveEffect,
): BattleConditionDirectedMoveSavingThrowOutcomeHole {
  return {
    ...conditionSaveHoleFields({
      state,
      targetId,
      effect,
      keyPrefix: "battle:condition-directed-move-save",
      occasion: "save after directed movement",
    }),
    conditionDirectedMoveSave: {
      targetId,
      effectRef: effect.effectRef,
      sourceProcedureRef: effect.sourceProcedureRef,
      sourceCombatantId: effect.sourceCombatantId,
      conditions: effect.conditions,
      save: effect.end.save,
    },
  };
}
