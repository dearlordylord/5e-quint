// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.druid-wild-shape-known-form unit-feature.grappler unit-feature.martial-arts-attack-projection unit-feature.stunning-strike
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-slow-active-penalties
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.druid-wild-shape-known-form unit-feature.grappler unit-feature.martial-arts-attack-projection spell.invocation-haste-positive
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.WILD_SHAPE_FORM_LIFECYCLE
// Reads creature-state-leaves.ts to avoid cycling back into G.
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SCALAR_BUFF_ACTIVE_EFFECTS
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SELF_TRANSFORMATION_MODE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLOW_ACTIVE_PENALTIES_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.HASTE_POSITIVE_EFFECTS
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.HASTE_LETHARGY_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.MOVEMENT.FRONTIER_AND_RESOURCE_SPEND
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.PRONE_TARGET_ROLL_MODE
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.UNPROVOKING_MOVEMENT

import { attackerHoldsLetAttackTarget } from "./attacker-holds.ts";
import { attachmentsLetAttackTarget, attachmentsOf } from "./attachments.ts";
import {
  barrierSeparates,
  creatureIsEnclosed,
  isEnclosingBarrierEffect,
} from "./enclosing-barrier.ts";
import {
  combatantConditions,
  type CombatantConditionsBattle,
} from "./combatant-conditions.ts";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { unarmedStrikeWithRaisedStrength } from "./character-attack-ability-scores.ts";
import {
  difficultyClass,
  movementFeet,
  type DifficultyClass,
  type MovementFeet,
} from "@dnd/shared/types";
import type { Size } from "@dnd/surface/surface/types";
import type { CombatantId } from "../identity.ts";
import {
  type BattleInterruptAttackExecutionSelection,
  type BattleMovementSpeedKind,
} from "../battle-subjects.ts";
import {
  attackExecutionSelectionForOption,
  attackExecutionSelectionIdentitiesEqual,
  boundAttackExecutionSelectionMatchesOption,
  type BoundSupportedAttackActionOption,
  type SupportedAttackActionOption,
} from "../battle-action-options.ts";
import {
  type BattleAttackKindForRedirect,
  type BattleCreatureState,
  type BattleGrappleHoldRejection,
  type BattleGrappleLink,
  type BattleHandGrappleLink,
  type BattleMovementHole,
  type BattleOpportunityAttackThreat,
  type BattleOpportunityAttackSelection,
  type BattleResolvedMovement,
  type BattleState,
  type BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import { zeroHpLifecycleIsTerminal } from "./creature-state-leaves.ts";
import { attackTargetConstraint } from "./statblock-attacks.ts";
import { attackActionOptionsForActor } from "./attack-damage-apply.ts";
import { combatantHasGrapplerSupportProfile } from "./grappler-support-profile.ts";
import {
  combatantCanTakeOpportunityAttackReaction,
  currentActorId,
  firstFreeHand,
} from "./creature-state-leaves.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import {
  opportunityAttackReactorMaySee,
  opportunityAttackReactorSight,
} from "./opportunity-attack-sight.ts";
import { GRAPPLE_TARGET_REACH_FEET } from "./domain-constants.ts";
import { grappleTargetRejection } from "./stat-block-grapple.ts";
import {
  activeDruidWildShapeForm,
  combatantD20AbilityModifier,
  combatantD20ProficiencyBonus,
  combatantEffectiveSize,
  combatantStatBlockUnprovokingMovements,
} from "./druid-wild-shape.ts";

export {
  opportunityAttackThreatEqual,
  opportunityAttackThreatIdentityEqual,
} from "./opportunity-attack-equality.ts";

export {
  baseWalkSpeed,
  battleCreatureSpeedFacts,
  battleSpecialSpeedCandidates,
  effectiveMovementSpeed,
  effectiveWalkSpeed,
  isBattleLiteralSpecialSpeed,
  passiveSpeedKindGrantKinds,
  representedMovementSpeedKinds,
} from "./movement-speed-facts.ts";
export {
  attackExecutionSelectionMatchesOption,
  attackTargetDistanceFeet,
  attackTargetRangeBand,
} from "./attack-spatial.ts";
import {
  effectiveMovementSpeed,
  effectiveWalkSpeed,
  representedMovementSpeedKinds,
} from "./movement-speed-facts.ts";
import { rolledTurnBehaviorForbidsMovement } from "./rolled-turn-behavior.ts";

/** Half a Speed, by the Rules Glossary's "Round Down". */
export function halfSpeedRoundedDown(speed: MovementFeet): MovementFeet {
  return movementFeet(Math.floor(Number(speed) / 2));
}

/**
 * What it costs a creature to mount or dismount: "an amount of movement equal to
 * half your Speed (round down)". Null when it can do neither, because it is
 * Prone, whose only movement options are to crawl and to stand (Rules Glossary,
 * "Prone"), or has no Speed to pay with (ASSUMPTIONS A213).
 */
export function mountOrDismountCostFeet(
  state: BattleState,
  creature: BattleCreatureState,
): MovementFeet | null {
  const speed = effectiveWalkSpeed(state, creature);
  return Number(speed) === 0 ||
    hasCondition(combatantConditions(state, creature), "prone")
    ? null
    : halfSpeedRoundedDown(speed);
}

/**
 * How far a rider can still move by itself outside its own move, such as with a
 * Readied movement: it has to dismount first, out of that movement.
 */
export function movementAfterDismounting(
  state: BattleState,
  creature: BattleCreatureState,
  budgetFeet: MovementFeet,
): MovementFeet {
  if (creature.riding === undefined) return budgetFeet;
  const costFeet = mountOrDismountCostFeet(state, creature);
  return costFeet === null
    ? movementFeet(0)
    : movementFeet(Math.max(0, Number(budgetFeet) - Number(costFeet)));
}

/** Half a creature's Speed, given to it outside its own move. */
export function halfCurrentSpeedMovementBudget(
  state: BattleState,
  actorId: CombatantId,
): {
  readonly movementBudgetFeet: MovementFeet;
  readonly speedKinds: readonly {
    readonly kind: BattleMovementSpeedKind;
    readonly movementBudgetFeet: MovementFeet;
  }[];
} {
  const actor = state.combatants.get(actorId);
  if (actor === undefined || creatureIsEnclosed(actor)) {
    return { movementBudgetFeet: movementFeet(0), speedKinds: [] };
  }
  const speedKinds = representedMovementSpeedKinds(state, actor).map(
    (kind) => ({
      kind,
      movementBudgetFeet: movementAfterDismounting(
        state,
        actor,
        halfSpeedRoundedDown(effectiveMovementSpeed(state, actor, kind)),
      ),
    }),
  );
  return {
    movementBudgetFeet: movementFeet(
      Math.max(0, ...speedKinds.map((kind) => Number(kind.movementBudgetFeet))),
    ),
    speedKinds,
  };
}

/**
 * The movement left with one speed. A creature's Speed is "the distance in feet
 * the creature can cover when it moves on its turn" (SRD 5.2.1 Rules Glossary,
 * "Speed"), so at Speed 0 the extra movement from a Dash earlier in the turn
 * doesn't let it move.
 */
function remainingMovementFeet(
  combatant: BattleCreatureState,
  speedFeet: MovementFeet,
  movementBonusFeet: MovementFeet,
): MovementFeet {
  return movementFeet(
    Number(speedFeet) === 0
      ? 0
      : Math.max(
          0,
          Number(speedFeet) +
            Number(movementBonusFeet) -
            Number(combatant.movementSpentFeet),
        ),
  );
}

export function battleMovementBudget(
  state: BattleState,
  combatant: BattleCreatureState | undefined,
  movementBonusFeet: MovementFeet = movementFeet(0),
  speedKind: BattleMovementSpeedKind = "walk",
): {
  readonly speedFeet: MovementFeet;
  readonly spentFeet: MovementFeet;
  readonly remainingFeet: MovementFeet;
  readonly speedKinds: readonly {
    readonly kind: BattleMovementSpeedKind;
    readonly speedFeet: MovementFeet;
    readonly remainingFeet: MovementFeet;
  }[];
} {
  if (combatant === undefined) {
    return {
      speedFeet: movementFeet(0),
      spentFeet: movementFeet(0),
      remainingFeet: movementFeet(0),
      speedKinds: [],
    };
  }
  const speedFeet = effectiveMovementSpeed(state, combatant, speedKind);
  // An attached monster moves only once it has detached (ASSUMPTIONS A154), and
  // a creature in a barrier of its own size has no room to move (A175).
  const isHeldInPlace =
    attachmentsOf(state, combatant.combatantId).length > 0 ||
    creatureIsEnclosed(combatant);
  const remainingFeetAtSpeed = (speed: MovementFeet) =>
    isHeldInPlace
      ? movementFeet(0)
      : remainingMovementFeet(combatant, speed, movementBonusFeet);
  const speedKinds = representedMovementSpeedKinds(state, combatant).map(
    (kind) => {
      const kindSpeedFeet = effectiveMovementSpeed(state, combatant, kind);
      return {
        kind,
        speedFeet: kindSpeedFeet,
        remainingFeet: remainingFeetAtSpeed(kindSpeedFeet),
      };
    },
  );
  return {
    speedFeet,
    spentFeet: combatant.movementSpentFeet,
    remainingFeet: remainingFeetAtSpeed(speedFeet),
    speedKinds,
  };
}

export function battleMovementBudgetForActor(
  state: BattleState,
  actorId: CombatantId,
  speedKind: BattleMovementSpeedKind = "walk",
): ReturnType<typeof battleMovementBudget> {
  return battleMovementBudget(
    state,
    state.combatants.get(actorId),
    dashMovementBonusFor(state, actorId),
    speedKind,
  );
}

function dashMovementBonusFor(
  state: BattleState,
  actorId: CombatantId,
): MovementFeet {
  return actorId === currentActorId(state)
    ? state.currentTurnResources.dashMovementBonusFeet
    : (state.combatants.get(actorId)?.turnAsMount?.dashMovementBonusFeet ??
        movementFeet(0));
}

/**
 * The movement the creature has left to get up with. A barrier around it leaves
 * no room to move, but room to stand (ASSUMPTIONS A175).
 */
export function movementLeftToStandUp(
  state: BattleState,
  creature: BattleCreatureState,
): MovementFeet {
  return battleMovementBudget(
    state,
    {
      ...creature,
      activeEffects: creature.activeEffects.filter(
        (effect) => !isEnclosingBarrierEffect(effect),
      ),
    },
    dashMovementBonusFor(state, creature.combatantId),
  ).remainingFeet;
}

export function movementHoleHasRemainingBudget(
  hole: BattleMovementHole,
): boolean {
  return hole.speedKinds.some(
    (speedKind) => Number(speedKind.movementBudgetFeet) > 0,
  );
}

export function combatantCanMoveInState(
  state: BattleState,
  combatantId: CombatantId,
): boolean {
  return (
    !rolledTurnBehaviorForbidsMovement(state, combatantId) &&
    battleMovementBudgetForActor(state, combatantId).speedKinds.some(
      (speedKind) =>
        combatantCanMoveWithBudget(state, combatantId, speedKind.remainingFeet),
    )
  );
}

export function combatantCanMoveWithBudget(
  state: BattleState,
  combatantId: CombatantId,
  movementBudgetFeet: MovementFeet,
): boolean {
  const combatant = state.combatants.get(combatantId);
  return (
    combatant !== undefined &&
    !zeroHpLifecycleIsTerminal(combatant) &&
    Number(movementBudgetFeet) > 0
  );
}

export type OpportunityAttackThreatsForMovement =
  | {
      readonly tag: "ok";
      readonly threats: readonly BattleOpportunityAttackThreat[];
    }
  | { readonly tag: "invalid"; readonly message: string };

/**
 * Whether a movement of the mover's own can provoke Opportunity Attacks: not
 * after Disengage, nor where a trait of its own or its Wild Shape form's Stat
 * Block says so (SRD 5.2.1 animals.md, "Deer", Agile: "when it moves out of an
 * enemy's reach"; "Giant Owl", Flyby: "when it flies out of an enemy's
 * reach"). Without a `speedKind`, whether some movement of its can.
 */
function movementMayProvokeOpportunityAttacks(
  state: BattleState,
  moverId: CombatantId,
  speedKind: BattleMovementSpeedKind | undefined,
): boolean {
  const mover = state.combatants.get(moverId);
  const disengaged =
    moverId === currentActorId(state)
      ? state.currentTurnResources.disengaged
      : mover?.turnAsMount?.disengaged === true;
  if (disengaged) return false;
  return (
    mover === undefined ||
    !combatantStatBlockUnprovokingMovements(state, mover).some(
      (movement) => movement === "any" || movement === speedKind,
    )
  );
}

/**
 * The table's threats that open an Opportunity Attack: the reactor can take
 * the Reaction with that attack, and sees the mover (SRD 5.2.1
 * playing-the-game.md, "Opportunity Attacks": "a creature that you can see").
 */
export function opportunityAttackThreatsForMovement(
  state: BattleState,
  movement: BattleResolvedMovement,
  battleObserverSenses: BattleObserverSenses | undefined,
): OpportunityAttackThreatsForMovement {
  if (
    !movementMayProvokeOpportunityAttacks(
      state,
      movement.moverId,
      movement.speedKind,
    )
  ) {
    return { tag: "ok", threats: [] };
  }
  const threats: BattleOpportunityAttackThreat[] = [];
  for (const threat of movement.provokedOpportunityAttacks) {
    if (
      !combatantCanTakeOpportunityAttackReaction(
        state,
        state.combatants.get(threat.reactorId),
      ) ||
      barrierSeparates(state, threat.reactorId, movement.moverId) ||
      opportunityAttackOptionForReactor(
        state,
        threat.reactorId,
        movement.moverId,
        threat,
      ) === undefined
    ) {
      continue;
    }
    const sight = opportunityAttackReactorSight({
      state,
      moverId: movement.moverId,
      threat,
      battleObserverSenses,
    });
    if (sight.tag === "needsSpatialFacts") {
      return {
        tag: "invalid",
        message:
          "Whether an Opportunity Attack's reactor sees the mover depends on its Truesight's line: supply the threat's moverSightFacts.",
      };
    }
    if (sight.tag === "sees") threats.push(threat);
  }
  return { tag: "ok", threats };
}

/** A melee attack that a reactor could make its Opportunity Attack with. */
export type OpportunityAttackOption = {
  readonly attack: BoundSupportedAttackActionOption;
  readonly selection: BattleOpportunityAttackSelection;
  readonly reachFeet: MovementFeet;
};

/**
 * The reactor's melee attacks that could make its Opportunity Attack against
 * the target.
 */
export function opportunityAttackOptionsForReactor(
  state: BattleState,
  reactorId: CombatantId,
  targetId: CombatantId,
): readonly OpportunityAttackOption[] {
  if (
    !state.combatants.has(targetId) ||
    state.combatants
      .get(reactorId)
      ?.activeEffects.some(({ kind }) => kind === "opportunityAttackDenied")
  ) {
    return [];
  }
  return attackActionOptionsForActor(state, reactorId).flatMap((attack) => {
    const constraint = attackTargetConstraint(attack);
    return constraint.kind === "meleeReach" &&
      attackerHoldsLetAttackTarget({
        state,
        attackerId: reactorId,
        targetId,
        attack,
      })
      ? [
          {
            attack,
            selection: attackExecutionSelectionForOption(attack),
            reachFeet: constraint.reachFeet,
          },
        ]
      : [];
  });
}

export function opportunityAttackOptionForReactor(
  state: BattleState,
  reactorId: CombatantId,
  targetId: CombatantId,
  selection: BattleOpportunityAttackSelection,
): BoundSupportedAttackActionOption | undefined {
  return opportunityAttackOptionsForReactor(state, reactorId, targetId).find(
    ({ attack }) =>
      interruptAttackExecutionSelectionMatchesOption(selection, attack),
  )?.attack;
}

export function opportunityAttackSelectionForReactor(
  state: BattleState,
  reactorId: CombatantId,
  targetId: CombatantId,
  selection: BattleOpportunityAttackSelection,
): BattleInterruptAttackExecutionSelection | undefined {
  const attack = opportunityAttackOptionForReactor(
    state,
    reactorId,
    targetId,
    selection,
  );
  return attack === undefined
    ? undefined
    : attackExecutionSelectionForOption(attack);
}

export function interruptAttackExecutionSelectionMatchesOption(
  selection: BattleInterruptAttackExecutionSelection,
  attack: BoundSupportedAttackActionOption,
): boolean {
  return boundAttackExecutionSelectionMatchesOption(selection, attack);
}

export function interruptAttackExecutionSelectionsEqual(
  left: BattleInterruptAttackExecutionSelection,
  right: BattleInterruptAttackExecutionSelection,
): boolean {
  return attackExecutionSelectionIdentitiesEqual(left, right);
}

export function meleeWeaponOrUnarmedStrikeOptionForReactor(
  state: BattleState,
  reactorId: CombatantId,
  targetId: CombatantId,
  selection: BattleInterruptAttackExecutionSelection,
): BoundSupportedAttackActionOption | undefined {
  return attackActionOptionsForActor(state, reactorId).find((attack) => {
    const constraint = attackTargetConstraint(attack);
    return (
      (attack.kind === "weapon" || attack.kind === "unarmedStrike") &&
      interruptAttackExecutionSelectionMatchesOption(selection, attack) &&
      constraint.kind === "meleeReach" &&
      state.combatants.has(targetId)
    );
  });
}

/**
 * The melee attacks a reactor can make against the target. Given how far away it
 * now is, those that don't reach it are left out.
 */
export function meleeWeaponOrUnarmedStrikeSelectionsForReactor(
  state: BattleState,
  reactorId: CombatantId,
  targetId: CombatantId,
  targetDistanceFeet?: MovementFeet,
): readonly BattleInterruptAttackExecutionSelection[] {
  return attackActionOptionsForActor(state, reactorId).flatMap((attack) => {
    if (attack.kind !== "weapon" && attack.kind !== "unarmedStrike") return [];
    const selection = attackExecutionSelectionForOption(attack);
    return meleeAttackReaches(attack, targetDistanceFeet) &&
      meleeWeaponOrUnarmedStrikeOptionForReactor(
        state,
        reactorId,
        targetId,
        selection,
      ) !== undefined
      ? [selection]
      : [];
  });
}

function meleeAttackReaches(
  attack: BoundSupportedAttackActionOption,
  distanceFeet: MovementFeet | undefined,
): boolean {
  const constraint = attackTargetConstraint(attack);
  return (
    constraint.kind === "meleeReach" &&
    (distanceFeet === undefined || distanceFeet <= constraint.reachFeet)
  );
}

export type BattleOpportunityAttackExecutionCandidate = Readonly<{
  readonly reactorId: CombatantId;
  readonly selection: BattleOpportunityAttackSelection;
  readonly reachFeet: MovementFeet;
}>;

export function opportunityAttackLeavesReach(input: {
  readonly beforeDistanceFeet: MovementFeet;
  readonly afterDistanceFeet: MovementFeet;
  readonly reachFeet: MovementFeet;
}): boolean {
  return (
    Number(input.beforeDistanceFeet) <= Number(input.reachFeet) &&
    Number(input.afterDistanceFeet) > Number(input.reachFeet)
  );
}

/**
 * The attacks a reactor could make an Opportunity Attack with, before the table
 * places the mover. A reactor that only a special sense could show the mover is
 * listed; the threat's spatial facts settle that when the mover moves. A
 * character's class and species senses need the session's
 * `battleObserverSenses` (`battleObserverSensesForContext`). Give the mover's
 * `speedKind` when it is known: a creature with Flyby provokes nothing while it
 * flies, but does when it walks.
 */
export function opportunityAttackExecutionCandidates(
  state: BattleState,
  reactorId: CombatantId,
  moverId: CombatantId,
  battleObserverSenses?: BattleObserverSenses,
  speedKind?: BattleMovementSpeedKind,
): readonly BattleOpportunityAttackExecutionCandidate[] {
  if (
    reactorId === moverId ||
    barrierSeparates(state, reactorId, moverId) ||
    !movementMayProvokeOpportunityAttacks(state, moverId, speedKind) ||
    !combatantCanTakeOpportunityAttackReaction(
      state,
      state.combatants.get(reactorId),
    ) ||
    !opportunityAttackReactorMaySee(
      state,
      reactorId,
      moverId,
      battleObserverSenses,
    )
  ) {
    return [];
  }
  return opportunityAttackOptionsForReactor(state, reactorId, moverId).map(
    ({ selection, reachFeet }) => ({ reactorId, selection, reachFeet }),
  );
}

export function attackKindForDeflectRedirect(
  attack: SupportedAttackActionOption,
): BattleAttackKindForRedirect {
  return attackTargetConstraint(attack).kind === "meleeReach"
    ? "melee"
    : "ranged";
}

/** Whether the table's facts put the target within the grappler's reach. */
export function hasGrappleReachFact(
  facts: readonly BattleTargetSpatialFact[],
  grapplerId: CombatantId,
  targetId: CombatantId,
): boolean {
  return facts.some(
    (fact) =>
      fact.kind === "grappleTargetWithinReach" &&
      fact.grapplerId === grapplerId &&
      fact.targetId === targetId,
  );
}

export function grappleLinkForTarget(
  state: BattleState,
  grapplerId: CombatantId,
  targetId: CombatantId,
  facts: readonly BattleTargetSpatialFact[],
):
  | { readonly tag: "ok"; readonly link: BattleGrappleLink }
  | { readonly tag: "invalid"; readonly message: string } {
  const hold = grappleHoldForTarget(state, grapplerId, targetId);
  if (hold.tag === "rejected") {
    return { tag: "invalid", message: hold.message };
  }
  if (
    !attachmentsLetAttackTarget({
      state,
      attackerId: grapplerId,
      targetId,
      procedureRef: undefined,
    })
  ) {
    return {
      tag: "invalid",
      message:
        "An attached grappler that can attack only its target can grapple no other.",
    };
  }
  // SRD 5.2.1 Unarmed Strike, Grapple: "This grapple is possible only if the
  // target is no more than one size larger than you".
  if (
    !targetIsNoMoreThanOneSizeLarger(
      combatantEffectiveSize(state, hold.grappler),
      combatantEffectiveSize(state, hold.target),
    )
  ) {
    return {
      tag: "invalid",
      message: "Grapple target cannot be more than one size larger.",
    };
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!hasGrappleReachFact(facts, grapplerId, targetId)) {
    return {
      tag: "invalid",
      message: "Grapple target must be within reach by table-supplied fact.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return { tag: "ok", link: hold.link };
}

const GRAPPLE_TARGET_REJECTION_MESSAGES = {
  targetAlreadyGrappled: "Grapple target is already Grappled.",
  targetImmune: "Grapple target is immune to the Grappled condition.",
} as const;

/**
 * The grapple `grapplerId` would hold `targetId` in with its first free hand
 * (SRD 5.2.1 Grappling, "One Grapple per Hand"), however that grapple began:
 * the target is another combatant that a grapple can take hold of. How the
 * grapple began sets its other limits, such as the Unarmed Strike's size
 * limit, and its reach, which each caller supplies as a table fact.
 */
export function grappleHoldForTarget(
  state: BattleState,
  grapplerId: CombatantId,
  targetId: CombatantId,
):
  | {
      readonly tag: "ok";
      readonly link: BattleHandGrappleLink;
      readonly grappler: BattleCreatureState;
      readonly target: BattleCreatureState;
    }
  | {
      readonly tag: "rejected";
      readonly rejection: BattleGrappleHoldRejection;
      readonly message: string;
    } {
  const grappler = state.combatants.get(grapplerId);
  if (grappler === undefined) {
    return {
      tag: "rejected",
      rejection: "unknownGrappler",
      message: "Grappler must be a combatant in this battle.",
    };
  }
  const target = state.combatants.get(targetId);
  if (target === undefined) {
    return {
      tag: "rejected",
      rejection: "unknownTarget",
      message: "Grapple target must be a combatant in this battle.",
    };
  }
  if (grapplerId === targetId) {
    return {
      tag: "rejected",
      rejection: "selfGrapple",
      message: "Grapple target must be a creature other than the grappler.",
    };
  }
  const targetRejection = grappleTargetRejection(state, target);
  if (targetRejection !== null) {
    return {
      tag: "rejected",
      rejection: targetRejection,
      message: GRAPPLE_TARGET_REJECTION_MESSAGES[targetRejection],
    };
  }
  if (
    grappler.trueForm !== undefined ||
    activeDruidWildShapeForm(state, grappler) !== null
  ) {
    return {
      tag: "rejected",
      rejection: "grapplerInBeastForm",
      message:
        "Grapple while using a Beast form requires unsupported form anatomy and free-hand projection.",
    };
  }
  const hand = firstFreeHand(state, grappler, state.grapples);
  if (hand === undefined) {
    return {
      tag: "rejected",
      rejection: "noFreeHand",
      message: "Grapple requires a free hand.",
    };
  }
  return {
    tag: "ok",
    link: {
      grapplerId,
      targetId,
      escapeDc: unarmedStrikeSaveDc(state, grappler),
      reachFeet: GRAPPLE_TARGET_REACH_FEET,
      hand,
    },
    grappler,
    target,
  };
}

export function shoveForTarget(
  state: BattleState,
  shoverId: CombatantId,
  targetId: CombatantId,
  facts: readonly BattleTargetSpatialFact[],
):
  | { readonly tag: "ok"; readonly dc: DifficultyClass }
  | { readonly tag: "invalid"; readonly message: string } {
  const shover = state.combatants.get(shoverId);
  const target = state.combatants.get(targetId);
  if (
    !attachmentsLetAttackTarget({
      state,
      attackerId: shoverId,
      targetId,
      procedureRef: undefined,
    })
  ) {
    return {
      tag: "invalid",
      message:
        "An attached shover that can attack only its target can shove no other.",
    };
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (shover === undefined || target === undefined || shoverId === targetId) {
    return {
      tag: "invalid",
      message: "Shove target must be another combatant in this battle.",
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    !targetIsNoMoreThanOneSizeLarger(
      combatantEffectiveSize(state, shover),
      combatantEffectiveSize(state, target),
    )
  ) {
    return {
      tag: "invalid",
      message: "Shove target cannot be more than one size larger.",
    };
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    !facts.some(
      (fact) =>
        fact.kind === "shoveTargetWithinReach" &&
        fact.shoverId === shoverId &&
        fact.targetId === targetId,
    )
  ) {
    return {
      tag: "invalid",
      message: "Shove target must be within reach by table-supplied fact.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return { tag: "ok", dc: unarmedStrikeSaveDc(state, shover) };
}

export function grappleEscapeDc(
  state: CombatantConditionsBattle,
  grappler: BattleCreatureState,
): DifficultyClass {
  return unarmedStrikeSaveDc(state, grappler);
}

export function unarmedStrikeSaveDc(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): DifficultyClass {
  return difficultyClass(
    8 +
      unarmedStrikeSaveDcAbilityModifier(state, combatant) +
      combatantD20ProficiencyBonus(combatant),
  );
}

export function unarmedStrikeSaveDcAbilityModifier(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): number {
  if (activeDruidWildShapeForm(state, combatant) !== null) {
    return combatantD20AbilityModifier(state, combatant, "str");
  }
  if (!isCharacterBattleCreatureState(combatant)) {
    return combatantD20AbilityModifier(state, combatant, "str");
  }
  return Number(
    unarmedStrikeWithRaisedStrength(state, combatant).attackAbilityModifier,
  );
}

export function combatantProficiencyBonus(
  combatant: BattleCreatureState,
): number {
  return combatantD20ProficiencyBonus(combatant);
}

const SIZE_RANKS: Readonly<Record<Size, number>> = {
  tiny: 0,
  small: 1,
  medium: 2,
  large: 3,
  huge: 4,
  gargantuan: 5,
};

export function targetIsNoMoreThanOneSizeLarger(
  grappler: Size,
  target: Size,
): boolean {
  return SIZE_RANKS[target] - SIZE_RANKS[grappler] <= 1;
}

export function creatureSizeIsLargerThanSelf(self: Size, other: Size): boolean {
  return SIZE_RANKS[other] > SIZE_RANKS[self];
}

export function grappleDragCostExempt(grappler: Size, target: Size): boolean {
  return target === "tiny" || SIZE_RANKS[grappler] - SIZE_RANKS[target] >= 2;
}

export function grapplerFastWrestlerDragCostExempt(
  grappler: Size,
  target: Size,
): boolean {
  return SIZE_RANKS[target] <= SIZE_RANKS[grappler];
}

export function grappleTargetExemptFromDragCost(
  state: BattleState,
  grappler: BattleCreatureState,
  target: BattleCreatureState,
): boolean {
  const grapplerSize = combatantEffectiveSize(state, grappler);
  const targetSize = combatantEffectiveSize(state, target);
  return (
    grappleDragCostExempt(grapplerSize, targetSize) ||
    (combatantHasGrapplerSupportProfile(grappler) &&
      grapplerFastWrestlerDragCostExempt(grapplerSize, targetSize))
  );
}
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.passive-speed-kind-grants
