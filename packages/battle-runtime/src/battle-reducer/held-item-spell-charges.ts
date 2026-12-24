// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.HELD_CHARGE_SPELLCASTING
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.held-charge-spellcasting

// Spells cast from a held item for its charges (SRD 5.2.1 magic-items.md,
// "Spells Cast from Items"). Any number of spell resolvers pay for a casting,
// and some of them replay it around a Reaction, so paying the last charge only
// records that the item's destruction roll is owed. The holder makes it as a
// step of its own (held-item-spell-destruction.ts), before its turn ends.
import { resourceCount, type ResourceCount } from "@dnd/shared/types";

import type {
  BattleCreatureState,
  BattleState,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import {
  isHeldItemSpellcastingPool,
  type HeldItemSpellcastingPool,
} from "../held-item-charge-pool.ts";
import type { CombatantId } from "../identity.ts";
import { effectiveHeldOwnedItem } from "./character-effective-loadout.ts";
import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";

type LiveSpellcastingPool = Extract<
  HeldItemSpellcastingPool,
  { readonly disposition: { readonly kind: "live" } }
>;
/** The item in hand, if its holder can expend this many charges to cast. */
export function heldItemSpellcastingPool(
  state: CombatantConditionsBattle,
  actor: BattleCreatureState,
  chargeCost: ResourceCount,
): LiveSpellcastingPool | undefined {
  if (
    !isCharacterBattleCreatureState(actor) ||
    effectiveHeldOwnedItem(state, actor) === undefined
  )
    return undefined;
  const pool = actor.origin.heldItemChargePool;
  return pool !== undefined &&
    isHeldItemSpellcastingPool(pool) &&
    isLivePool(pool) &&
    pool.unattuned === undefined &&
    pool.disposition.remaining >= chargeCost
    ? pool
    : undefined;
}

function isLivePool(
  pool: HeldItemSpellcastingPool,
): pool is LiveSpellcastingPool {
  return pool.disposition.kind === "live";
}

export function stateAfterHeldItemSpellCharges(
  state: BattleState,
  actorId: CombatantId,
  chargeCost: ResourceCount,
): BattleState | undefined {
  const actor = state.combatants.get(actorId);
  if (!isCharacterBattleCreatureState(actor)) return undefined;
  const pool = heldItemSpellcastingPool(state, actor, chargeCost);
  return pool === undefined
    ? undefined
    : stateWithHeldItemPool(state, actor, poolAfterCharges(pool, chargeCost));
}

function poolAfterCharges(
  pool: LiveSpellcastingPool,
  chargeCost: ResourceCount,
): HeldItemSpellcastingPool {
  const { lastChargeDestruction } = pool;
  const remaining = resourceCount(pool.disposition.remaining - chargeCost);
  return remaining === 0 && lastChargeDestruction !== undefined
    ? {
        ...pool,
        lastChargeDestruction,
        disposition: { kind: "lastChargeSpent" },
      }
    : { ...pool, disposition: { kind: "live", remaining } };
}

/** The battle with this pool in the item the creature holds. */
export function stateWithHeldItemPool(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  pool: HeldItemSpellcastingPool,
): BattleState {
  return {
    ...state,
    combatants: new Map(state.combatants).set(actor.combatantId, {
      ...actor,
      origin: { ...actor.origin, heldItemChargePool: pool },
    }),
  };
}
