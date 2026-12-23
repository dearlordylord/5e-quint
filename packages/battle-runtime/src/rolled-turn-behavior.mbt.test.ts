// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-confusion
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.ROLLED_TURN_BEHAVIOR
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay SPELLS-L4-CONFUSION confusion
// UNIT-IDENTITY-REPLAY: SPELLS-L4-CONFUSION confusion doMovesInDirection doNeitherMovesNorActs doMakesOneMeleeAttack doChoosesItsBehavior

import { canSpendBonusAction } from "@dnd/shared-algebras/action-economy-algebra";

import { mbtSpecPath } from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { requireResolved } from "./battle-runtime.test-support.ts";
import { combatantCanTakeReactions } from "./battle-reducer/creature-state.ts";
import {
  attackNames,
  canMove,
  clubbedTarget,
  confusedTargetTurn,
  confusionUnitId,
  endTurnWithSave,
  missWithAttack,
  targetActs,
  withState,
} from "./confusion.test-support.ts";
import type { BattleRuntimeSession } from "./index.ts";
import type { RolledTurnDirection } from "./procedure-execution/rolled-turn-behavior.ts";
import { defineSelectedIdentityReplayAndQntReplay } from "./selected-identity-witness.test-support.ts";
import {
  extraAttackBattleUnitRef,
  requireCombatant,
  snapshotBattle,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

const DIRECTION_FACE = {
  north: 1,
  east: 2,
  south: 3,
  west: 4,
} as const satisfies Record<RolledTurnDirection, number>;

function directionFace({ state }: BattleRuntimeSession): number {
  const behavior = snapshotBattle(state).turn.rolledTurnBehavior?.behavior;
  return behavior?.kind === "moveInRolledDirection"
    ? DIRECTION_FACE[behavior.direction]
    : 0;
}

function observeTurn(
  index: number,
  faces: readonly number[],
  saveSucceeds: boolean,
) {
  const session = confusedTargetTurn(
    { ...clubbedTarget, targetUnitRefs: [extraAttackBattleUnitRef()] },
    faces,
  );
  const { state } = session;
  const mayAttack = attackNames(session).includes("Club");
  const saved = requireResolved(
    endTurnWithSave(state, spellTargetId, saveSucceeds),
  ).state;
  return {
    index,
    direction: directionFace(session),
    mayMove: canMove(state, spellTargetId),
    mayDodge: targetActs(session).includes("action:dodge"),
    mayAttack,
    mayAttackAgain:
      mayAttack &&
      attackNames(
        withState(
          session,
          requireResolved(missWithAttack(session, "Club")).state,
        ),
      ).includes("Club"),
    mayTakeBonusAction: canSpendBonusAction(state.currentTurnResources),
    mayTakeReactionAfterSave: combatantCanTakeReactions(
      saved,
      requireCombatant(saved, spellTargetId),
    ),
  };
}

defineSelectedIdentityReplayAndQntReplay({
  describeLabel: "Confusion's turns agree with the Quint core",
  taskId: "SPELLS-L4-CONFUSION",
  specFile: mbtSpecPath(import.meta.dirname, "rolled-turn-behavior.mbt.qnt"),
  qntStepActions: [
    {
      stepAction: "replayMovesInDirection",
      observedAction: "doMovesInDirection",
    },
    {
      stepAction: "replayNeitherMovesNorActs",
      observedAction: "doNeitherMovesNorActs",
    },
    {
      stepAction: "replayMakesOneMeleeAttack",
      observedAction: "doMakesOneMeleeAttack",
    },
    {
      stepAction: "replayChoosesItsBehavior",
      observedAction: "doChoosesItsBehavior",
    },
  ],
  quintStateFieldPrefix: "q",
  projectionSchema: {
    index: "int",
    direction: "int",
    mayMove: "bool",
    mayDodge: "bool",
    mayAttack: "bool",
    mayAttackAgain: "bool",
    mayTakeBonusAction: "bool",
    mayTakeReactionAfterSave: "bool",
  },
  initialProjection: {
    index: 0,
    direction: 0,
    mayMove: false,
    mayDodge: false,
    mayAttack: false,
    mayAttackAgain: false,
    mayTakeBonusAction: false,
    mayTakeReactionAfterSave: false,
  },
  units: [
    {
      unitId: confusionUnitId,
      procedures: [
        {
          actionName: "doMovesInDirection",
          discover: () => observeTurn(1, [1, 3], false),
        },
        {
          actionName: "doNeitherMovesNorActs",
          discover: () => observeTurn(2, [6], false),
        },
        {
          actionName: "doMakesOneMeleeAttack",
          discover: () => observeTurn(3, [7], false),
        },
        {
          actionName: "doChoosesItsBehavior",
          discover: () => observeTurn(4, [9], true),
        },
      ],
    },
  ],
});
