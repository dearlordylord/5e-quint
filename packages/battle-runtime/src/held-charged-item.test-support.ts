import { unitId } from "@dnd/shared/game-facts";
import { OwnedItemInstanceIdSchema, resourceCount } from "@dnd/shared/types";
import { HELD_ITEM_LAST_CHARGE_DESTRUCTION } from "@dnd/surface/surface/schema";
import {
  characterSeed,
  discoverBattleActs,
  savingThrowOutcomeFill,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import type { HeldItemActivationPool } from "./held-item-charge-pool.ts";
import type {
  BattleFill,
  BattleHole,
  BattleRuntimeSession,
  CombatantId,
  ObserverSightSpatialFacts,
} from "./index.ts";

type Mechanics = HeldItemActivationPool["mechanics"];
type CharacterSeedInput = Parameters<typeof characterSeed>[0];
type SavingThrowFill = Extract<
  BattleFill,
  { readonly kind: "savingThrowOutcome" }
>;

/** A character with a published charged item in hand, attuned to it. */
export function heldChargedItemSeed(
  itemId: string,
  charges: number,
  seed: CharacterSeedInput,
  change: (mechanics: Mechanics) => Mechanics = (mechanics) => mechanics,
) {
  const unit = unitLibrary.requireUnit(itemId);
  if (
    unit.kind !== "magic_item" ||
    !("mechanics" in unit) ||
    unit.mechanics.family !== "shared_charge_pool"
  )
    throw new Error(`Expected ${itemId} to have activations of its own.`);
  const character = characterSeed({
    ...seed,
    selectedLoadout: {
      ...seed.selectedLoadout,
      heldItem: {
        instanceId: OwnedItemInstanceIdSchema.make("charged-item:held"),
        hand: "left",
      },
    },
  });
  return {
    ...character,
    creatureInit: {
      ...character.creatureInit,
      heldItemChargePool: {
        definitionId: unitId(itemId),
        mechanics: change(unit.mechanics),
        lastChargeDestruction: HELD_ITEM_LAST_CHARGE_DESTRUCTION,
        remaining: resourceCount(charges),
      },
    },
  };
}

/** The held item's activations that make a creature save. */
export function chargedItemActs(session: BattleRuntimeSession) {
  return discoverBattleActs(session).flatMap(({ subject, initialHoles }) => {
    const [hole] = initialHoles;
    return subject.tag === "runtimeCommand" &&
      subject.command === "activateHeldItemCharge" &&
      isTargetedSave(hole)
      ? [{ subject, hole }]
      : [];
  });
}

export type ChargedItemSaveHole = Extract<
  BattleHole,
  { readonly targetSpatialFactRequest: object; readonly targetIds: object }
>;

export function isTargetedSave(
  hole: BattleHole | undefined,
): hole is ChargedItemSaveHole {
  return (
    hole?.kind === "savingThrowOutcome" &&
    "targetSpatialFactRequest" in hole &&
    hole.targetSpatialFactRequest !== undefined
  );
}

/** The creature saves, where the table puts it in range and sight. */
export function chargedItemSaveFill(
  hole: ChargedItemSaveHole,
  targetId: CombatantId,
  {
    succeeded,
    sightFacts,
  }: {
    readonly succeeded: boolean;
    readonly sightFacts?: ObserverSightSpatialFacts | undefined;
  },
): SavingThrowFill {
  const { kind, actorId, sourceProcedureRef, rangeFeet } =
    hole.targetSpatialFactRequest;
  if (kind !== "unitFeatureVisibleTargetWithinRange")
    throw new Error("Expected the item to target a creature its holder sees.");
  return {
    ...savingThrowOutcomeFill(hole, [
      { targetId, succeeded, withoutRoll: true },
    ]),
    spatialFacts: [
      {
        kind,
        actorId,
        targetId,
        sourceProcedureRef,
        rangeFeet,
        ...(sightFacts === undefined ? {} : { sightFacts }),
      },
    ],
  };
}
