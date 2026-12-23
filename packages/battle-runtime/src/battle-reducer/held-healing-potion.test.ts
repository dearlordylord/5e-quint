import { spendActivationResource } from "@dnd/shared-algebras/action-economy-algebra";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  DieRollResult,
  OwnedItemInstanceIdSchema,
  movementFeet,
} from "@dnd/shared/types";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result, Schema } from "effect";
import { expect, test } from "vitest";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./combatant-conditions.ts";
import { battleRuntimeSessionWithState } from "../battle-runtime-context.ts";
import { withMaximizedHealing } from "../beacon-of-hope.test-support.ts";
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
import type { BattleFill } from "../battle-state-execution.ts";
import { BattleFillSchema } from "./battle-codecs.ts";
import { battleStateWithGroundObjects } from "./battle-object-lifecycle.ts";
import { heldItemBattleObjectId } from "./character-effective-loadout.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import { battleTablePositionId } from "../identity.ts";

const units = buildUnitCatalog({ collections: [srdUnitCollection] });
if (units.tag !== "ok") throw new Error("Expected the published Unit catalog.");
const definition = units.catalog.requireUnit("potion_of_healing");
if (
  definition.kind !== "magic_item" ||
  !("mechanics" in definition) ||
  definition.mechanics.family !== "consumable_healing"
)
  throw new Error("Expected published Common Potion of Healing mechanics.");
const { id: definitionId, mechanics } = definition;
const ownedItemInstanceId = Schema.decodeUnknownSync(OwnedItemInstanceIdSchema);

function potionBattleFixture() {
  const actorId = combatantId("potion-holder");
  const recipientId = combatantId("potion-recipient");
  const instanceId = ownedItemInstanceId("potion:held");
  const character = characterSeed({
    combatantId: actorId,
    initiative: 20,
    currentHp: 4,
    maxHp: 20,
    selectedLoadout: { heldItem: { instanceId, hand: "left" } },
  });
  const session = startBattleSessionRight({
    battleId: battleId("battle:held-healing-potion"),
    combatants: [
      {
        ...character,
        creatureInit: {
          ...character.creatureInit,
          heldConsumableHealing: { definitionId, mechanics },
        },
      },
      characterSeed({
        combatantId: recipientId,
        initiative: 10,
        currentHp: 0,
        maxHp: 20,
      }),
    ],
  });
  const [subject] = discoverBattleActs(session).flatMap(({ subject }) =>
    subject.tag === "runtimeCommand" &&
    subject.command === "consumeHeldHealingPotion"
      ? [subject]
      : [],
  );
  if (subject === undefined) throw new Error("Expected a held potion offer.");
  return { session, subject, actorId, recipientId, instanceId };
}

function holeOfKind<K extends "consumableHealingRecipient" | "rolledDice">(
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

test("the held potion rejects foreign evidence and restores a living recipient at zero HP", () => {
  const { session, subject, actorId, recipientId } = potionBattleFixture();
  const openingRecipient = session.state.combatants.get(recipientId);
  if (openingRecipient === undefined)
    throw new Error("Expected the living recipient.");
  expect(
    hasCondition(
      combatantConditions(BATTLE_WITHOUT_AURAS, openingRecipient),
      "unconscious",
    ),
  ).toBe(true);
  const opening = holeOfKind(
    settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills: [] },
    }),
    "consumableHealingRecipient",
  );
  function supplyRecipient(id: typeof recipientId, distance: number) {
    const fill = {
      kind: "consumableHealingRecipient",
      holeId: opening.hole.holeId,
      value: {
        recipient: {
          kind: "administer",
          targetId: id,
          distanceFeet: movementFeet(distance),
        },
        swallowed: true,
      },
    } as const satisfies BattleFill;
    return settleBattleRuntimeTransaction({
      session: opening.resolution.resolution.session,
      transaction: opening.resolution.transaction,
      operation: { kind: "ordinarySubject", subject, fills: [fill] },
    });
  }
  const missingSwallowEvidence = Schema.decodeUnknownResult(BattleFillSchema)({
    kind: "consumableHealingRecipient",
    holeId: opening.hole.holeId,
    value: { recipient: { kind: "drink" }, swallowed: false },
  });
  expect(Result.isFailure(missingSwallowEvidence)).toBe(true);
  expect(supplyRecipient(actorId, 0).tag).toBe("invalid");
  expect(supplyRecipient(recipientId, 6).tag).toBe("invalid");
  expect(supplyRecipient(combatantId("missing"), 5).tag).toBe("invalid");
  const rolling = holeOfKind(supplyRecipient(recipientId, 5), "rolledDice");
  function supplyRoll(fills: readonly BattleFill[]) {
    return settleBattleRuntimeTransaction({
      session: rolling.resolution.resolution.session,
      transaction: rolling.resolution.transaction,
      operation: { kind: "ordinarySubject", subject, fills },
    });
  }
  const roll = {
    kind: "rolledDice",
    holeId: rolling.hole.holeId,
    value: [{ results: [DieRollResult(1), DieRollResult(2)] }],
  } as const satisfies BattleFill;
  expect(supplyRoll([{ ...roll, holeId: opening.hole.holeId }]).tag).toBe(
    "invalid",
  );
  expect(
    supplyRoll([
      { ...roll, value: [{ results: [DieRollResult(1), DieRollResult(5)] }] },
    ]).tag,
  ).toBe("invalid");
  const settled = supplyRoll([roll]);
  if (settled.tag !== "settled") throw new Error("Expected healing to settle.");
  const recipient = settled.session.state.combatants.get(recipientId);
  if (recipient === undefined) throw new Error("Expected the recipient.");
  expect(recipient.hp).toBe(5);
  expect(
    hasCondition(
      combatantConditions(BATTLE_WITHOUT_AURAS, recipient),
      "unconscious",
    ),
  ).toBe(false);
  const actor = settled.session.state.combatants.get(actorId);
  if (!isCharacterBattleCreatureState(actor))
    throw new Error("Expected the holder.");
  expect(actor.hp).toBe(4);
  expect(actor.origin.heldConsumableHealing?.disposition.kind).toBe("consumed");
});

test("a potion restores the most its dice can roll to a recipient whose healing is maximized", () => {
  const fixture = potionBattleFixture();
  const { subject, recipientId } = fixture;
  const session = battleRuntimeSessionWithState(
    fixture.session,
    withMaximizedHealing(fixture.session.state, recipientId),
  );
  const opening = holeOfKind(
    settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills: [] },
    }),
    "consumableHealingRecipient",
  );
  const rolling = holeOfKind(
    settleBattleRuntimeTransaction({
      session: opening.resolution.resolution.session,
      transaction: opening.resolution.transaction,
      operation: {
        kind: "ordinarySubject",
        subject,
        fills: [
          {
            kind: "consumableHealingRecipient",
            holeId: opening.hole.holeId,
            value: {
              recipient: {
                kind: "administer",
                targetId: recipientId,
                distanceFeet: movementFeet(5),
              },
              swallowed: true,
            },
          },
        ],
      },
    }),
    "rolledDice",
  );
  const settled = settleBattleRuntimeTransaction({
    session: rolling.resolution.resolution.session,
    transaction: rolling.resolution.transaction,
    operation: {
      kind: "ordinarySubject",
      subject,
      fills: [
        {
          kind: "rolledDice",
          holeId: rolling.hole.holeId,
          value: [{ results: [DieRollResult(1), DieRollResult(1)] }],
        },
      ],
    },
  });
  if (settled.tag !== "settled") throw new Error("Expected healing to settle.");
  expect(settled.session.state.combatants.get(recipientId)?.hp).toBe(8 + 2);
});

test("the held potion requires the exact carried vial and an available Bonus Action", () => {
  const { session, subject, actorId, instanceId } = potionBattleFixture();
  const sameCommand = ({
    subject,
  }: ReturnType<typeof discoverBattleActs>[number]) =>
    subject.tag === "runtimeCommand" &&
    subject.command === "consumeHeldHealingPotion";
  const foreignCopy = ownedItemInstanceId("potion:foreign");
  expect(
    settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: { ...subject, instanceId: foreignCopy },
        fills: [],
      },
    }).tag,
  ).toBe("invalid");

  const spent = spendActivationResource(session.state.currentTurnResources, {
    kind: "bonusAction",
  });
  if (Result.isFailure(spent))
    throw new Error("Expected an available Bonus Action.");
  expect(
    discoverBattleActs(
      battleRuntimeSessionWithState(session, {
        ...session.state,
        currentTurnResources: spent.success,
      }),
    ).some(sameCommand),
  ).toBe(false);

  const actor = session.state.combatants.get(actorId);
  if (!isCharacterBattleCreatureState(actor))
    throw new Error("Expected the holder.");
  const onGround = battleStateWithGroundObjects(session.state, [
    {
      actorId,
      objectId: heldItemBattleObjectId(
        actor.origin.execution.scopeRef,
        instanceId,
      ),
      positionId: battleTablePositionId("potion:dropped"),
      source: { kind: "attackWeaponChange" },
    },
  ]);
  if (onGround.tag !== "applied") throw new Error(onGround.message);
  expect(
    discoverBattleActs(
      battleRuntimeSessionWithState(session, onGround.state),
    ).some(sameCommand),
  ).toBe(false);
});
