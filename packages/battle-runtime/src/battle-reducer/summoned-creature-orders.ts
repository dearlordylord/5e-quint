// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_REANIMATION
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-reanimation
//
// The orders a caster gives the creatures its spell made, and what a creature
// does without any.
// RAW: .references/srd-5.2.1/spells.md, "Animate Dead" ("On each of your turns,
// you can take a Bonus Action to mentally command any creature you made with
// this spell if the creature is within 60 feet of you ... You decide what
// action the creature will take and where it will move on its next turn, or you
// can issue a general command, such as to guard a chamber or corridor. If you
// issue no commands, the creature takes the Dodge action and moves only to
// avoid harm. Once given an order, the creature continues to follow it until
// its task is complete."). ASSUMPTIONS.md A216.

import {
  canSpendBonusAction,
  spendActivationResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { Result } from "effect";

import type {
  BattleActDiscoveryCandidate,
  BattleCreatureState,
  BattleFill,
  BattleResolutionResult,
  BattleState,
  BattleSummonedCreatureOrders,
  BattleSummonedCreatureOrdersHole,
  SummonedCreatureOrdersStatus,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import {
  compelledNextTurnBehaviorEffectsForActor,
  moveAwayConditionEffectsForActor,
} from "./compelled-behavior-discovery.ts";
import { battleSubjectActorId } from "./creature-state-execution.ts";
import {
  combatantCanTakeActions,
  currentActorId,
} from "./creature-state-leaves.ts";
import { battleStateAfterDodgeAction } from "./dodge-action.ts";
import { combatantsReachableBy } from "./enclosing-barrier.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { hasRepeats } from "./reanimated-creatures.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";
import {
  subjectIsBeingContinued,
  turnPart,
} from "./rolled-turn-behavior-suppression.ts";
import { currentRolledTurnBehavior } from "./rolled-turn-behavior.ts";

type OrdersSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "orderSummonedCreatures";
  }
>;

/** What the summoner's question asks, or null when it has nobody to order. */
function summonedCreatureOrdersHole(
  state: BattleState,
  summonerId: CombatantId,
): BattleSummonedCreatureOrdersHole | null {
  const [firstChoice, ...otherChoices] = combatantsReachableBy(
    state,
    summonerId,
  ).flatMap((creature) =>
    creature.summoning?.command === undefined ||
    creature.summoning.summonerId !== summonerId ||
    zeroHpLifecycleIsTerminal(creature)
      ? []
      : [
          {
            combatantId: creature.combatantId,
            ...creature.summoning.command,
          },
        ],
  );
  if (firstChoice === undefined) return null;
  const key = `battle:summoned-creatures:orders:${JSON.stringify([
    summonerId,
    state.initiative.round,
  ])}`;
  return {
    kind: "summonedCreatureOrders",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "Which creatures get the orders, and how long the orders last",
    summonerId,
    creatureChoices: [firstChoice, ...otherChoices],
    requiresTableSpatialFact: true,
  };
}

/** One Bonus Action orders any number of the summoner's creatures. */
export function orderSummonedCreaturesActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const hole = availableOrdersHole(state, actorId);
  return hole === null
    ? []
    : [
        {
          subject: {
            tag: "runtimeCommand",
            actorId,
            command: "orderSummonedCreatures",
          },
          initialHoles: [hole],
        },
      ];
}

function availableOrdersHole(
  state: BattleState,
  actorId: CombatantId,
): BattleSummonedCreatureOrdersHole | null {
  return actorId === currentActorId(state) &&
    canSpendBonusAction(state.currentTurnResources) &&
    combatantCanTakeActions(state, state.combatants.get(actorId))
    ? summonedCreatureOrdersHole(state, actorId)
    : null;
}

export function resolveOrderSummonedCreatures({
  state,
  subject,
  fills,
}: {
  readonly state: BattleState;
  readonly subject: OrdersSubject;
  readonly fills: readonly BattleFill[];
}): BattleResolutionResult {
  const hole = availableOrdersHole(state, subject.actorId);
  const spent = spendActivationResource(state.currentTurnResources, {
    kind: "bonusAction",
  });
  if (hole === null || Result.isFailure(spent))
    return invalidResult(
      state,
      "staleSubject",
      "The creature has no creatures it can give orders with a Bonus Action.",
    );
  const [fill, ...others] = fills;
  if (fill === undefined) return needsHolesResult(state, subject, [hole]);
  if (
    fill.kind !== "summonedCreatureOrders" ||
    fill.holeId !== hole.holeId ||
    others.length > 0
  )
    return invalidResult(
      state,
      "invalidFill",
      "Giving orders asks only which creatures get them.",
    );
  const issue = ordersIssue(hole, fill.value);
  return issue === null
    ? resolvedResult({
        ...state,
        currentTurnResources: spent.success,
        combatants: combatantsWithOrders(
          state.combatants,
          fill.value.creatures.map(({ combatantId }) => combatantId),
          fill.value.orders,
        ),
      })
    : invalidResult(state, "invalidFill", issue);
}

/** Why the summoner can't give these creatures orders, or null. */
function ordersIssue(
  { creatureChoices }: BattleSummonedCreatureOrdersHole,
  { creatures }: BattleSummonedCreatureOrders,
): string | null {
  if (hasRepeats(creatures.map(({ combatantId }) => combatantId)))
    return "Name each creature that gets the orders once.";
  return creatures.every(({ combatantId, distanceFeet }) =>
    creatureChoices.some(
      (choice) =>
        choice.combatantId === combatantId && distanceFeet <= choice.withinFeet,
    ),
  )
    ? null
    : "Each creature that gets orders must be one of the hole's choices, within its distance of the summoner.";
}

function combatantsWithOrders(
  combatants: BattleState["combatants"],
  creatureIds: readonly CombatantId[],
  orders: SummonedCreatureOrdersStatus,
): BattleState["combatants"] {
  return new Map(
    [...combatants].map(([id, creature]) => [
      id,
      creatureIds.includes(id)
        ? creatureWithOrders(creature, orders)
        : creature,
    ]),
  );
}

function creatureWithOrders(
  creature: BattleCreatureState,
  orders: SummonedCreatureOrdersStatus,
): BattleCreatureState {
  const { summoning } = creature;
  return summoning?.command === undefined
    ? creature
    : {
        ...creature,
        summoning: {
          ...summoning,
          command: { ...summoning.command, orders },
        },
      };
}

/** An order for the creature's next turn ends with that turn. */
export function combatantsAfterOrdersForTurn(
  combatants: BattleState["combatants"],
  actorId: CombatantId,
): BattleState["combatants"] {
  return combatants.get(actorId)?.summoning?.command?.orders === "nextTurn"
    ? combatantsWithOrders(combatants, [actorId], "none")
    : combatants;
}

/**
 * The creature whose turn it is, when it waits for orders and nothing else
 * decides its turn: a spell that compels it, or a roll for what it does.
 */
function currentCreatureWithoutOrders(
  state: BattleState,
): BattleCreatureState | null {
  const actorId = currentActorId(state);
  const actor = state.combatants.get(actorId);
  return actor?.summoning?.command?.orders === "none" &&
    !rolledBehaviorDecidesTurn(state) &&
    compelledNextTurnBehaviorEffectsForActor(state, actorId).length === 0 &&
    moveAwayConditionEffectsForActor(state, actorId).length === 0
    ? actor
    : null;
}

/** Whether a roll decides the turn, and doesn't leave the creature its choice. */
function rolledBehaviorDecidesTurn(state: BattleState): boolean {
  const rolled = currentRolledTurnBehavior(state);
  return rolled !== null && rolled.kind !== "creatureChooses";
}

/** The battle after a creature without orders takes the Dodge action, if it can. */
export function battleAfterDodgeWithoutOrders(state: BattleState): BattleState {
  const creature = currentCreatureWithoutOrders(state);
  return creature !== null && combatantCanTakeActions(state, creature)
    ? Result.getOrElse(
        battleStateAfterDodgeAction(state, creature),
        () => state,
      )
    : state;
}

/**
 * Why a creature without orders doesn't do this on its turn, or null: it
 * Dodges, and only moves.
 */
export function creatureWithoutOrdersSubjectIssue(
  state: BattleState,
  subject: BattleSubject,
): string | null {
  const creature = currentCreatureWithoutOrders(state);
  if (
    creature === null ||
    battleSubjectActorId(subject) !== creature.combatantId ||
    subjectIsBeingContinued(state, subject)
  )
    return null;
  const part = turnPart(state, subject);
  return part === "neither" || part === "move"
    ? null
    : "Without orders the creature Dodges, and moves only to avoid harm.";
}
