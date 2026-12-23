import {
  OwnedItemInstanceIdSchema,
  movementFeet,
  type DamageType,
} from "@dnd/shared/types";
import { isConsumableMagicItemMechanics } from "@dnd/surface/surface/schema";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result, Schema } from "effect";
import {
  battleId,
  characterSeed,
  combatantId,
  discoverBattleActs,
  startBattleSessionRight,
} from "../battle-runtime.test-support.ts";
import {
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "../battle-runtime-transaction.ts";
import {
  admitHeldConsumable,
  heldConsumableAdmissionIssueMessage,
} from "../procedure-admission/held-consumable.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";

const units = buildUnitCatalog({ collections: [srdUnitCollection] });
if (units.tag !== "ok") throw new Error("Expected the published Unit catalog.");
export const { catalog } = units;

export function heldPotion(id: string, damageType?: DamageType) {
  const definition = catalog.requireUnit(id);
  if (
    definition.kind !== "magic_item" ||
    !("mechanics" in definition) ||
    !isConsumableMagicItemMechanics(definition.mechanics)
  )
    throw new Error(`Expected ${id} to be used up.`);
  const admitted = admitHeldConsumable(
    {
      definitionId: definition.id,
      mechanics: definition.mechanics,
      damageType,
    },
    catalog,
  );
  if (Result.isFailure(admitted))
    throw new Error(heldConsumableAdmissionIssueMessage(admitted.failure));
  return admitted.success;
}

type CharacterSeedInput = Parameters<typeof characterSeed>[0];

export const ownedItemInstanceId = Schema.decodeUnknownSync(
  OwnedItemInstanceIdSchema,
);

export function potionBattleFixture(
  heldConsumable = heldPotion("potion_of_healing"),
  holder: Omit<Partial<CharacterSeedInput>, "combatantId"> = {},
  recipient: Omit<Partial<CharacterSeedInput>, "combatantId"> = {},
  others: Parameters<typeof startBattleSessionRight>[0]["combatants"] = [],
) {
  const actorId = combatantId("potion-holder");
  const recipientId = combatantId("potion-recipient");
  const instanceId = ownedItemInstanceId("potion:held");
  const character = characterSeed({
    combatantId: actorId,
    initiative: 20,
    currentHp: 4,
    maxHp: 20,
    ...holder,
    selectedLoadout: {
      ...holder.selectedLoadout,
      heldItem: { instanceId, hand: "left" },
    },
  });
  const session = startBattleSessionRight({
    battleId: battleId("battle:held-potion"),
    combatants: [
      {
        ...character,
        creatureInit: {
          ...character.creatureInit,
          heldConsumable,
        },
      },
      characterSeed({
        combatantId: recipientId,
        initiative: 10,
        currentHp: 0,
        maxHp: 20,
        ...recipient,
      }),
      ...others,
    ],
  });
  const [subject] = discoverBattleActs(session).flatMap(({ subject }) =>
    subject.tag === "runtimeCommand" && subject.command === "consumeHeldPotion"
      ? [subject]
      : [],
  );
  if (subject === undefined) throw new Error("Expected a held potion offer.");
  return { session, subject, actorId, recipientId, instanceId };
}

export function holeOfKind<K extends "consumableRecipient" | "rolledDice">(
  resolution: BattleRuntimeTransactionResult,
  kind: K,
) {
  if (
    resolution.tag !== "needsHoles" ||
    resolution.resolution.envelope.frontier.kind !== "holes"
  )
    throw new Error(`Expected a pending ${kind} hole.`);
  const [hole] = resolution.resolution.envelope.frontier.holes;
  if (hole.kind !== kind) throw new Error(`Expected a ${kind} hole.`);
  return { resolution, hole };
}

type PotionFixture = ReturnType<typeof potionBattleFixture>;

/** The battle after the holder drinks the potion, or administers it. */
export function afterPotion(
  { session, subject, actorId, recipientId }: PotionFixture,
  method: "drink" | "administer" = "drink",
) {
  const opening = holeOfKind(
    settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills: [] },
    }),
    "consumableRecipient",
  );
  const settled = settleBattleRuntimeTransaction({
    session: opening.resolution.resolution.session,
    transaction: opening.resolution.transaction,
    operation: {
      kind: "ordinarySubject",
      subject,
      fills: [
        {
          kind: "consumableRecipient",
          holeId: opening.hole.holeId,
          value: {
            recipient:
              method === "drink"
                ? { kind: "drink" }
                : {
                    kind: "administer",
                    targetId: recipientId,
                    distanceFeet: movementFeet(5),
                  },
            swallowed: true,
          },
        },
      ],
    },
  });
  if (settled.tag !== "settled")
    throw new Error("Expected the potion to settle without a roll.");
  const { state } = settled.session;
  const creature = state.combatants.get(
    method === "drink" ? actorId : recipientId,
  );
  const holder = state.combatants.get(actorId);
  if (creature === undefined || !isCharacterBattleCreatureState(holder))
    throw new Error("Expected the potion's holder and recipient.");
  return { state, creature, holder, session: settled.session };
}
