import { OwnedItemInstanceIdSchema, resourceCount } from "@dnd/shared/types";
import { decodeMagicItemRecordSync } from "@dnd/surface/surface/schema";
import { Result, Schema } from "effect";
import {
  battleId,
  characterSeed,
  combatantId,
  discoverBattleActs,
  startBattleSessionRight,
} from "../battle-runtime.test-support.ts";
import {
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
} from "../battle-runtime-transaction.ts";
import type { BattleRuntimeSession } from "../battle-runtime-context.ts";
import type { BattleRolledDiceFill } from "../battle-state-execution.ts";
import type { HeldItemLastChargeDestruction } from "../held-item-charge-pool.ts";
import type { BattleHeldItemChargeActivationSubject } from "./held-item-charge-activation.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";

export function fixture(
  remaining: number,
  maxHp = 20,
  lastChargeDestruction?: HeldItemLastChargeDestruction,
  unattuned?: true,
) {
  const definition = decodeMagicItemRecordSync({
    kind: "magic_item",
    id: "synthetic_held_restorative_coil",
    name: "Synthetic Held Restorative Coil",
    rarity: "uncommon",
    requiresAttunement: false,
    destruction: lastChargeDestruction ?? { kind: "none" },
    provenance: { kind: "synthetic-test", section: "Held charge activation" },
    mechanics: {
      family: "shared_charge_pool",
      pool: {
        kind: "charge_pool",
        poolId: "healing",
        cap: { kind: "fixed", uses: 4 },
      },
      activations: [restoration("small", 1), restoration("large", 3)],
    },
  });
  if (
    !("mechanics" in definition) ||
    definition.mechanics.family !== "shared_charge_pool"
  )
    throw new Error("Expected a parsed charge Pool.");
  const actorId = combatantId("holder");
  const instanceId = Schema.decodeUnknownSync(OwnedItemInstanceIdSchema)(
    "copy:held",
  );
  const seed = characterSeed({
    combatantId: actorId,
    initiative: 20,
    currentHp: 1,
    maxHp,
    selectedLoadout: { heldItem: { instanceId, hand: "left" } },
  });
  const session = startBattleSessionRight({
    battleId: battleId("battle:held-charge-activation"),
    combatants: [
      {
        ...seed,
        creatureInit: {
          ...seed.creatureInit,
          heldItemChargePool: {
            definitionId: definition.id,
            mechanics: definition.mechanics,
            remaining: resourceCount(remaining),
            ...(lastChargeDestruction === undefined
              ? {}
              : { lastChargeDestruction }),
            ...(unattuned === undefined ? {} : { unattuned }),
          },
        },
      },
    ],
  });
  return { session, actorId, instanceId };
}

export function activations(session: BattleRuntimeSession) {
  return discoverBattleActs(session).flatMap(({ subject }) =>
    subject.tag === "runtimeCommand" &&
    subject.command === "activateHeldItemCharge"
      ? [subject]
      : [],
  );
}

export function livePool(
  session: BattleRuntimeSession,
  actorId: ReturnType<typeof combatantId>,
) {
  const disposition = actorState(session, actorId).origin.heldItemChargePool
    ?.disposition;
  if (disposition?.kind !== "live")
    throw new Error("Expected a live charge Pool.");
  return disposition;
}

export function actorState(
  session: BattleRuntimeSession,
  actorId: ReturnType<typeof combatantId>,
) {
  const actor = session.state.combatants.get(actorId);
  if (!isCharacterBattleCreatureState(actor))
    throw new Error("Expected the character holding the charge Pool.");
  return actor;
}

export function startActivation(
  session: BattleRuntimeSession,
  subject: BattleHeldItemChargeActivationSubject,
) {
  const pending = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: [] },
  });
  if (
    pending.tag !== "needsHoles" ||
    pending.resolution.envelope.frontier.kind !== "holes"
  )
    throw new Error("Expected a scoped healing roll.");
  const [hole] = pending.resolution.envelope.frontier.holes;
  if (hole?.kind !== "rolledDice") throw new Error("Expected a healing die.");
  return { pending, hole };
}

export function recovery(
  pending: ReturnType<typeof startActivation>["pending"],
) {
  const saved = retainBattleRuntimeContinuation(
    pending.resolution.session,
    pending.transaction,
  );
  if (Result.isFailure(saved)) throw new Error(saved.failure);
  const restored = restoreBattleRuntimeContinuation(
    structuredClone(saved.success),
  );
  if (Result.isFailure(restored)) throw new Error(restored.failure);
  if (restored.success.transaction === null)
    throw new Error("Expected pending activation to restore.");
  return { ...restored.success, transaction: restored.success.transaction };
}

export function fillActivation(
  pending: ReturnType<typeof recovery>,
  subject: BattleHeldItemChargeActivationSubject,
  fill: BattleRolledDiceFill,
) {
  return settleBattleRuntimeTransaction({
    ...pending,
    operation: { kind: "ordinarySubject", subject, fills: [fill] },
  });
}

function restoration(activationId: string, chargeCost: number) {
  return {
    activationId,
    poolId: "healing",
    chargeCost,
    activationCost: { kind: "standard_action", action: "magic" },
    condition: { kind: "holding_item" },
    phase: {
      kind: "direct",
      attachment: { kind: "self" },
      effects: [
        {
          kind: "heal_hp",
          amount: { kind: "fixed", expr: { dice: 1, dieSize: 4 } },
          target: "self",
        },
      ],
    },
  };
}
