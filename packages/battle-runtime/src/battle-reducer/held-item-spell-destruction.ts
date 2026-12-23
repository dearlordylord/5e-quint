// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.HELD_LAST_CHARGE_DESTRUCTION
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.held-last-charge-destruction

// The roll some items make once a spell takes their last charge
// (held-item-spell-charges.ts).
import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { resourceCount, type HeldOwnedItem } from "@dnd/shared/types";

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
import { snapshotBattle } from "./battle-snapshot.ts";
import { battleSubjectActorId } from "./creature-state-execution.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import { heldItemRollIssue } from "./held-item-roll.ts";
import { stateWithHeldItemPool } from "./held-item-spell-charges.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import { subjectEndsTurn } from "./turn-ending-subject.ts";

export type BattleHeldItemDestructionRollSubject = Extract<
  BattleSubject,
  { readonly command: "rollHeldItemDestruction" }
>;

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

function destructionRollActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const owed = owedDestructionRoll(state, actorId);
  return owed === undefined
    ? []
    : [
        {
          subject: {
            tag: "runtimeCommand",
            actorId,
            command: "rollHeldItemDestruction",
            instanceId: owed.item.instanceId,
          },
          initialHoles: [destructionRollHole(state, owed)],
        },
      ];
}

/** The turn's options, whose end waits for a destruction roll that is owed. */
export function actsWithOwedDestructionRoll(
  state: BattleState,
  actorId: CombatantId,
  acts: readonly BattleActDiscoveryCandidate[],
): readonly BattleActDiscoveryCandidate[] {
  const rolls = destructionRollActs(state, actorId);
  return rolls.length === 0
    ? acts
    : [
        ...acts.filter(({ subject }) => !subjectEndsTurn(subject, actorId)),
        ...rolls,
      ];
}

/** Why this subject must wait for a destruction roll, or null if it needn't. */
export function owedDestructionRollIssue(
  state: BattleState,
  subject: BattleSubject,
): string | null {
  const actorId = battleSubjectActorId(subject);
  return subjectEndsTurn(subject, actorId) &&
    owedDestructionRoll(state, actorId) !== undefined
    ? "The held item's last-charge destruction roll must be made before the turn ends."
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
  if (fills.length === 0) return needsHolesResult(state, subject, [hole]);
  const fill = answerToRoll(fills, hole);
  if (fill === undefined)
    return invalidResult(
      state,
      "invalidFill",
      "The roll does not answer this last-charge destruction check.",
    );
  const { die, destroyOn } = owed.pool.lastChargeDestruction;
  const issue = heldItemRollIssue(fill, { dice: 1, dieSize: die });
  if (issue !== null) return invalidResult(state, "invalidFill", issue);
  const next =
    rolledDiceTotal(fill.value) === destroyOn
      ? stateWithDestroyedItem(state, owed, hole)
      : stateWithHeldItemPool(state, owed.actor, {
          ...owed.pool,
          disposition: { kind: "live", remaining: resourceCount(0) },
        });
  return { tag: "resolved", state: next, snapshot: snapshotBattle(next) };
}

function answerToRoll(
  fills: readonly BattleFill[],
  hole: BattleUnitFeatureRollHole,
): Extract<BattleFill, { readonly kind: "rolledDice" }> | undefined {
  const [fill, ...extraFills] = fills;
  return extraFills.length === 0 &&
    fill?.kind === "rolledDice" &&
    fill.holeId === hole.holeId
    ? fill
    : undefined;
}

function stateWithDestroyedItem(
  state: BattleState,
  { actor, pool }: OwedDestructionRoll,
  { holeId }: BattleUnitFeatureRollHole,
): BattleState {
  const { unattuned: _unattuned, ...destroyedFacts } = pool;
  return stateWithHeldItemPool(state, actor, {
    ...destroyedFacts,
    disposition: {
      kind: "destroyed",
      round: state.initiative.round,
      result: pool.lastChargeDestruction.destroyOn,
      holeId,
    },
  });
}
