// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.remarkable-athlete
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE

import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import type {
  BattleAttackOutcomePoint,
  BattleCreatureState,
  BattleFill,
  BattleMovementHole,
  BattleState,
  TriggeredUseFills,
} from "../battle-state-execution.ts";
import type { CharacterProcedureBinding } from "../character-execution-vocabulary.ts";
import { unprovokingMovementTableFacts } from "./movement-fact-requests.ts";
import { isCharacterBattleCreatureState } from "./creature-state-execution.ts";
import { halfCurrentSpeedMovementBudget } from "./movement-speed.ts";
import { applyBattleMovement } from "./battle-movement.ts";
import { parseBattleMovement } from "./movement-procedures.ts";
import {
  offeredTriggeredUse,
  triggeredUseEntry,
  triggeredUseFollowUp,
  triggeredUseFollowUpFill,
  type TriggeredUseBodyResult,
  type TriggeredUseBodyEntry,
  type TriggeredUseFollowUp,
} from "./triggered-use-stage.ts";

const REMARKABLE_ATHLETE_MOVE_STEP = "criticalHitMove";

/**
 * SRD 5.2.1 classes.md, Champion, Level 3: Remarkable Athlete: "immediately
 * after you score a Critical Hit, you can move up to half your Speed without
 * provoking Opportunity Attacks." A Triggered Use at the hit point of any
 * attack roll that scores a Critical Hit, weapon or spell: offered while the
 * attacker has Speed to move, and a chosen use asks for its move.
 */
export function remarkableAthleteHitUseEntry(
  input: {
    readonly state: BattleState;
    readonly actorId: CombatantId;
    readonly criticalHit: boolean;
    readonly fills: TriggeredUseFills;
  },
  point: BattleAttackOutcomePoint,
): TriggeredUseBodyEntry | null {
  if (!input.criticalHit) return null;
  const useRef = remarkableAthleteCriticalHitMovementRef(
    input.state.combatants.get(input.actorId),
  );
  if (
    useRef === null ||
    Number(
      halfCurrentSpeedMovementBudget(input.state, input.actorId)
        .movementBudgetFeet,
    ) <= 0
  ) {
    return null;
  }
  const move = triggeredUseFollowUp(
    point,
    useRef,
    REMARKABLE_ATHLETE_MOVE_STEP,
    "movement",
  );
  return triggeredUseEntry(
    offeredTriggeredUse({
      useRef,
      actorId: input.actorId,
      actsOn: [],
      label: "Remarkable Athlete",
    }),
    () => ({
      followUps: [move],
      run: (state) =>
        resolveRemarkableAthleteMove(
          state,
          input.actorId,
          move,
          triggeredUseFollowUpFill(input.fills, move),
        ),
    }),
  );
}

function resolveRemarkableAthleteMove(
  state: BattleState,
  actorId: CombatantId,
  move: TriggeredUseFollowUp<"movement">,
  movementFill: Extract<BattleFill, { readonly kind: "movement" }> | undefined,
): TriggeredUseBodyResult {
  const movementBudget = halfCurrentSpeedMovementBudget(state, actorId);
  if (movementFill === undefined) {
    return {
      tag: "needsHoles",
      holes: [
        remarkableAthleteMovementHole(state, move, actorId, movementBudget),
      ],
    };
  }
  const speedKindBudget = movementBudget.speedKinds.find(
    (candidate) => candidate.kind === movementFill.value.speedKind,
  );
  if (speedKindBudget === undefined) {
    return {
      tag: "invalid",
      message:
        "Remarkable Athlete movement speed kind is not represented by this combatant.",
    };
  }
  if (movementFill.value.provokedOpportunityAttacks.length > 0) {
    return {
      tag: "invalid",
      message:
        "Remarkable Athlete movement does not provoke Opportunity Attacks.",
    };
  }
  const movement = parseBattleMovement(state, actorId, movementFill, {
    kind: "budgetedMovement",
    movementBudgetFeet: speedKindBudget.movementBudgetFeet,
    spendsTurnMovement: false,
  });
  if (movement.tag === "invalid") {
    return { tag: "invalid", message: movement.message };
  }
  return {
    tag: "ok",
    state: applyBattleMovement(state, movement.movement),
    shovePushes: [],
    movedCreatureIds: [actorId],
  };
}

function remarkableAthleteCriticalHitMovementRef(
  actor: BattleCreatureState | undefined,
): BattleProcedureExecutionRef | null {
  if (!isCharacterBattleCreatureState(actor)) {
    return null;
  }
  const binding = actor.origin.execution.procedureBindings.find((candidate) =>
    isRemarkableAthleteCriticalHitMovement(candidate.procedure),
  );
  return binding === undefined ? null : binding.procedureRef;
}

/**
 * Whether a procedure is Remarkable Athlete's move: half Speed, immediately
 * after its owner scores a Critical Hit, provoking no Opportunity Attacks.
 */
function isRemarkableAthleteCriticalHitMovement(
  procedure: CharacterProcedureBinding["procedure"],
): boolean {
  if (
    procedure.kind !== "unitFeature" ||
    procedure.execution.kind !== "remarkableAthlete"
  ) {
    return false;
  }
  const movement = procedure.execution.remarkableAthlete.criticalHitMovement;
  return (
    movement.trigger === "scoreCriticalHit" &&
    movement.timing === "immediatelyAfterTrigger" &&
    movement.distance.kind === "halfSpeed" &&
    movement.opportunityAttacks === "doesNotProvoke"
  );
}

function remarkableAthleteMovementHole(
  state: BattleState,
  move: TriggeredUseFollowUp<"movement">,
  actorId: CombatantId,
  movementBudget: ReturnType<typeof halfCurrentSpeedMovementBudget>,
): BattleMovementHole {
  return {
    kind: "movement",
    holeId: move.holeId,
    holeInstanceKey: move.holeInstanceKey,
    label: "Remarkable Athlete movement",
    actorId,
    movementBudgetFeet: movementBudget.movementBudgetFeet,
    speedKinds: movementBudget.speedKinds,
    ...unprovokingMovementTableFacts(state, actorId),
  };
}
