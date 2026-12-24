// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.HELD_LAST_CHARGE_DESTRUCTION
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.held-last-charge-destruction

// The roll some items make once a spell takes their last charge
// (held-item-spell-charges.ts).
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { resourceCount, type HeldOwnedItem } from "@dnd/shared/types";
import { Result } from "effect";

import type {
  BattleActDiscoveryCandidate,
  BattleFill,
  BattleResolutionResult,
  BattleState,
  BattleUnitFeatureRollHole,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import {
  isHeldItemSpellcastingPool,
  type HeldItemSpellcastingPool,
} from "../held-item-charge-pool.ts";
import type { BattleId, CombatantId } from "../identity.ts";
import { battleStateWithObjectCustody } from "./battle-object-lifecycle.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { isCompelledBehaviorFollowUpSubject } from "./compelled-behavior-procedures.ts";
import { heldItemBattleObjectId } from "./character-effective-loadout.ts";
import { battleSubjectActorId } from "./creature-state-execution.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import { subjectAnswersDashAwayCondition } from "./dash-away-condition.ts";
import { lastChargeRollDestroysItem } from "./held-item-roll.ts";
import { stateWithHeldItemPool } from "./held-item-spell-charges.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import { subjectEndsTurn } from "./turn-ending-subject.ts";

export type BattleHeldItemDestructionRollSubject = Extract<
  BattleSubject,
  { readonly command: "rollHeldItemDestruction" }
>;

export function isHeldItemDestructionRollSubject(
  subject: BattleSubject,
): subject is BattleHeldItemDestructionRollSubject {
  return (
    subject.tag === "runtimeCommand" &&
    subject.command === "rollHeldItemDestruction"
  );
}

type LastChargeSpentPool = Extract<
  HeldItemSpellcastingPool,
  { readonly disposition: { readonly kind: "lastChargeSpent" } }
>;

function isLastChargeSpentPool(
  pool: HeldItemSpellcastingPool,
): pool is LastChargeSpentPool {
  return pool.disposition.kind === "lastChargeSpent";
}

type OwedDestructionRoll = {
  readonly actor: CharacterBattleCreatureState;
  readonly item: HeldOwnedItem;
  readonly pool: LastChargeSpentPool;
};

function owedDestructionRoll(
  state: BattleState,
  actorId: CombatantId,
): OwedDestructionRoll | undefined {
  const actor = state.combatants.get(actorId);
  if (!isCharacterBattleCreatureState(actor)) return undefined;
  const { heldItemChargePool: pool, selectedLoadout } = actor.origin;
  const item = selectedLoadout.heldItem;
  return item !== undefined &&
    pool !== undefined &&
    isHeldItemSpellcastingPool(pool) &&
    isLastChargeSpentPool(pool)
    ? { actor, item, pool }
    : undefined;
}

// An item is rolled for at most once in a battle, since nothing recharges it
// there.
function destructionRollKey(
  battleId: BattleId,
  origin: CharacterBattleCreatureState["origin"],
  { instanceId }: HeldOwnedItem,
): string {
  const occurrence = JSON.stringify([
    battleId,
    origin.execution.scopeRef,
    instanceId,
  ]);
  return `battle:held-item-spellcasting:${occurrence}:destruction`;
}

/** Whether a saved destruction names the roll this item would have made. */
export function heldItemSpellDestructionOccurrenceMatches(
  battleId: BattleId,
  origin: CharacterBattleCreatureState["origin"],
  item: HeldOwnedItem,
  { disposition }: HeldItemSpellcastingPool,
): boolean {
  return (
    disposition.kind !== "destroyed" ||
    disposition.holeId === destructionRollKey(battleId, origin, item)
  );
}

function destructionRollHole(
  { battleId }: BattleState,
  { actor, item, pool }: OwedDestructionRoll,
): BattleUnitFeatureRollHole {
  const key = destructionRollKey(battleId, actor.origin, item);
  return {
    kind: "rolledDice",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `Held item last-charge destruction (1d${pool.lastChargeDestruction.die})`,
  };
}

/**
 * The destruction rolls that are owed, whoever's turn it is: a holder can
 * spend the last charge on another creature's turn, or die of its own spell.
 */
export function destructionRollActs(
  state: BattleState,
): readonly BattleActDiscoveryCandidate[] {
  return [...state.combatants.keys()].flatMap((actorId) => {
    const owed = owedDestructionRoll(state, actorId);
    return owed === undefined
      ? []
      : [
          {
            subject: {
              tag: "runtimeCommand" as const,
              actorId,
              command: "rollHeldItemDestruction" as const,
              instanceId: owed.item.instanceId,
            },
            initialHoles: [destructionRollHole(state, owed)],
          },
        ];
  });
}

/**
 * Whether resolving this subject can end its creature's turn, as obeying a
 * compelled behavior does. Only Fear's flight always leaves the turn going.
 */
function subjectCanEndTurn(state: BattleState, subject: BattleSubject) {
  return isCompelledBehaviorFollowUpSubject(subject)
    ? subject.command !== "executeCompelledFlee" ||
        !subjectAnswersDashAwayCondition(state, subject)
    : subjectEndsTurn(subject, battleSubjectActorId(subject));
}

/** A subject that has begun, or a Reaction to it, goes on before any roll. */
function subjectIsInProgress(state: BattleState): boolean {
  return (
    state.interruptStack.length > 0 ||
    state.subjectResolutionPhase.kind === "subjectContinuation"
  );
}

/** The turn's options, whose end waits for any destruction roll that is owed. */
export function actsWithOwedDestructionRolls(
  state: BattleState,
  acts: readonly BattleActDiscoveryCandidate[],
): readonly BattleActDiscoveryCandidate[] {
  const rolls = subjectIsInProgress(state) ? [] : destructionRollActs(state);
  return rolls.length === 0
    ? acts
    : [
        ...acts.filter(({ subject }) => !subjectCanEndTurn(state, subject)),
        ...rolls,
      ];
}

/** Why this subject must wait for a destruction roll, or null if it needn't. */
export function owedDestructionRollIssue(
  state: BattleState,
  subject: BattleSubject,
): string | null {
  return !subjectIsInProgress(state) &&
    subjectCanEndTurn(state, subject) &&
    destructionRollActs(state).length > 0
    ? "A held item's last-charge destruction roll must be made before the turn ends."
    : null;
}

export function resolveHeldItemDestructionRoll(input: {
  readonly state: BattleState;
  readonly subject: BattleHeldItemDestructionRollSubject;
  readonly fills: readonly BattleFill[];
}): BattleResolutionResult {
  const { state, subject, fills } = input;
  const owed = owedDestructionRoll(state, subject.actorId);
  if (owed === undefined || owed.item.instanceId !== subject.instanceId)
    return invalidResult(
      state,
      "staleSubject",
      "The held item owes no destruction roll.",
    );
  const hole = destructionRollHole(state, owed);
  const [fill, ...extraFills] = fills;
  if (fill === undefined) return needsHolesResult(state, subject, [hole]);
  if (extraFills.length !== 0)
    return invalidResult(
      state,
      "invalidFill",
      "Answer only the held item's destruction roll.",
    );
  const destroys = lastChargeRollDestroysItem(
    fill,
    hole,
    owed.pool.lastChargeDestruction,
  );
  if (Result.isFailure(destroys))
    return invalidResult(state, "invalidFill", destroys.failure);
  const next = destroys.success
    ? stateWithDestroyedItem(state, owed, hole)
    : stateWithHeldItemPool(state, owed.actor, {
        ...owed.pool,
        disposition: { kind: "live", remaining: resourceCount(0) },
      });
  return { tag: "resolved", state: next, snapshot: snapshotBattle(next) };
}

/** The battle without the item, which may lie on the ground by now. */
function stateWithDestroyedItem(
  state: BattleState,
  { actor, item, pool }: OwedDestructionRoll,
  { holeId }: BattleUnitFeatureRollHole,
): BattleState {
  const { unattuned: _unattuned, ...destroyedFacts } = pool;
  const objectId = heldItemBattleObjectId(
    actor.origin.execution.scopeRef,
    item.instanceId,
  );
  return stateWithHeldItemPool(
    battleStateWithObjectCustody(state, actor.combatantId, objectId, null),
    actor,
    {
      ...destroyedFacts,
      disposition: {
        kind: "destroyed",
        round: state.initiative.round,
        result: pool.lastChargeDestruction.destroyOn,
        holeId,
      },
    },
  );
}
