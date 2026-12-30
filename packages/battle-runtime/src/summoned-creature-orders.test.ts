// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-creature-reanimation
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CREATURE_REANIMATION
//
// RAW: .references/srd-5.2.1/spells.md, "Animate Dead": "On each of your turns,
// you can take a Bonus Action to mentally command any creature you made with
// this spell if the creature is within 60 feet of you ... If you issue no
// commands, the creature takes the Dodge action and moves only to avoid harm.
// Once given an order, the creature continues to follow it until its task is
// complete." Rulings: ASSUMPTIONS.md A216.

import { describe, expect, test } from "vitest";
import {
  actingIn,
  atNextTurnOf,
  humanoidId,
  isOrdersAct,
  offered,
  oneSkeleton,
  ordering,
  reanimationBattle,
  skeletonId,
  withReanimated,
  zombieId,
  FORMS,
} from "./animate-dead.test-support.ts";
import {
  damageRollFillWithGroups,
  transactionHoleForTest,
} from "./battle-runtime.test-support.ts";
import { confusionUnitId } from "./confusion.test-support.ts";
import {
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  actOf,
  answered,
  attacked,
  settled,
  snapshotOf,
  turnEnded,
} from "./find-steed.test-support.ts";
import { discoverBattleActs } from "./index.ts";
import { withEnclosingBarrier } from "./resilient-sphere.test-support.ts";
import { withKilledCreature, withState } from "./revivify.test-support.ts";
import {
  commandUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const alone = withReanimated(oneSkeleton);
const both = withReanimated(
  [...oneSkeleton, { combatantId: zombieId, formOrdinal: FORMS.zombie }],
  reanimationBattle(),
  4,
);
const ordersAsked = (session: typeof alone) =>
  requireHole(
    actOf(session, isOrdersAct).initialHoles,
    "summonedCreatureOrders",
  );
const isOrdered = (session: typeof alone, id = skeletonId) =>
  snapshotOf(session, id).orders;

describe("a creature without orders", () => {
  test("Dodges as its turn starts, and may only move and end its turn", () => {
    const session = turnEnded(alone);
    expect(actingIn(session)).toBe(skeletonId);
    expect(snapshotOf(session, skeletonId).dodging).toBe(true);
    expect(offered(session)).toEqual(["move", "endTurn"]);
  });

  test("is refused an attack that the host sends anyway", () => {
    const ordered = turnEnded(
      settled(ordering(alone, [skeletonId], "nextTurn")),
    );
    const { subject } = actOf(
      ordered,
      (act) => act.subject.tag === "action" && act.subject.action === "attack",
    );
    expect(
      settleBattleRuntimeTransaction({
        session: turnEnded(alone),
        transaction: null,
        operation: { kind: "ordinarySubject", subject, fills: [] },
      }),
    ).toMatchObject({
      tag: "invalid",
      resolution: {
        message:
          "Without orders the creature Dodges, and moves only to avoid harm.",
      },
    });
  });

  test("stops Dodging as its next turn starts, and Dodges again", () => {
    const next = atNextTurnOf(turnEnded(alone), skeletonId);
    expect(snapshotOf(next, skeletonId).dodging).toBe(true);
    const ordered = settled(
      ordering(
        atNextTurnOf(turnEnded(alone), spellCasterId),
        [skeletonId],
        "nextTurn",
      ),
    );
    expect(snapshotOf(turnEnded(ordered), skeletonId).dodging).toBe(false);
  });
});

describe("a creature without orders whose turn something else decides", () => {
  /** The Skeleton's turn after its maker cast this at it and it failed. */
  const underSpell = (
    spellId: string,
    slotLevel: number,
    answers: Parameters<typeof answered>[2],
    faces: readonly number[] = [],
  ) => {
    const session = atNextTurnOf(
      withReanimated(
        oneSkeleton,
        reanimationBattle({
          preparedSpells: [spellRecord(spellId)],
          spellSlots: [
            { spellLevel: 1, count: 1 },
            { spellLevel: 3, count: 2 },
            { spellLevel: 4, count: 1 },
          ],
        }),
      ),
      spellCasterId,
    );
    const cast = settled(
      answered(session, spellAct({ session, spellId, slotLevel }), answers),
    );
    return settled(
      answered(
        cast,
        actOf(
          cast,
          ({ subject }) =>
            subject.tag === "runtimeCommand" && subject.command === "endTurn",
        ),
        faces.map(
          (face) => (result) =>
            damageRollFillWithGroups(
              transactionHoleForTest(result, "rolledDice"),
              [[face]],
            ),
        ),
      ),
    );
  };
  const failedSave = (result: BattleRuntimeTransactionResult) =>
    savingThrowOutcomeFill(
      transactionHoleForTest(result, "savingThrowOutcome"),
      [{ targetId: skeletonId, succeeded: false, withoutRoll: true }],
    );
  const dodging = (session: typeof alone) =>
    snapshotOf(session, skeletonId).dodging;

  test("does what a spell compels it to, and doesn't Dodge", () => {
    const halted = underSpell("command", 1, [
      (result) =>
        spellTargetListFill(
          transactionHoleForTest(result, "spellTargetList"),
          spellCasterId,
          commandUnitId,
          [skeletonId],
        ),
      (result) => ({
        kind: "compelledBehaviorOptionChoice",
        holeId: transactionHoleForTest(result, "compelledBehaviorOptionChoice")
          .holeId,
        value: "halt",
      }),
      failedSave,
    ]);
    expect(dodging(halted)).toBe(false);
    expect(offered(halted)).toEqual(["endTurn"]);
  });

  test("does what it rolled, and Dodges when the roll leaves it its choice", () => {
    const attacks = underSpell(confusionUnitId, 4, [failedSave], [7]);
    expect(dodging(attacks)).toBe(false);
    expect(offered(attacks)).toContain("attack");
    const choosing = underSpell(confusionUnitId, 4, [failedSave], [9]);
    expect(dodging(choosing)).toBe(true);
    expect(offered(choosing)).toEqual(["move", "endTurn"]);
  });

  test("Dashes away when it has to, and doesn't Dodge", () => {
    const fleeing = underSpell("fear", 3, [
      failedSave,
      // The table says that it holds nothing.
      (result) => ({
        kind: "heldObjectFacts",
        holeId: transactionHoleForTest(result, "heldObjectFacts").holeId,
        value: { objectIds: [] },
      }),
    ]);
    expect(dodging(fleeing)).toBe(false);
    expect(offered(fleeing)).toContain("executeCompelledFlee");
  });
});

describe("the summoner's orders", () => {
  const nobodyToOrder = {
    reason: "staleSubject",
    message:
      "The creature has no creatures it can give orders with a Bonus Action.",
  };

  test("ask which of its living creatures get them, and what each has", () => {
    expect(ordersAsked(both)).toMatchObject({
      kind: "summonedCreatureOrders",
      summonerId: spellCasterId,
      creatureChoices: [
        { combatantId: skeletonId, withinFeet: 60, orders: "none" },
        { combatantId: zombieId, withinFeet: 60, orders: "none" },
      ],
      requiresTableSpatialFact: true,
    });
    const survivor = ordersAsked(withKilledCreature(both, zombieId));
    expect(
      survivor.creatureChoices.map(({ combatantId }) => combatantId),
    ).toEqual([skeletonId]);
  });

  test("cost one Bonus Action, however many creatures get them", () => {
    const ordered = settled(ordering(both, [skeletonId, zombieId], "nextTurn"));
    expect([isOrdered(ordered), isOrdered(ordered, zombieId)]).toEqual([
      "nextTurn",
      "nextTurn",
    ]);
    expect(discoverBattleActs(ordered).some(isOrdersAct)).toBe(false);
  });

  test("for its next turn let it act then, and end with that turn", () => {
    const ordered = settled(ordering(alone, [skeletonId], "nextTurn"));
    const skeletonTurn = turnEnded(ordered);
    // 1d6 (4) plus 3.
    const struck = attacked(skeletonTurn, skeletonId, spellTargetId, 4);
    expect(snapshotOf(struck, spellTargetId).hp).toBe(93);
    expect(isOrdered(struck)).toBe("nextTurn");
    const after = turnEnded(struck);
    expect(isOrdered(after)).toBe("none");
    expect(
      snapshotOf(atNextTurnOf(after, skeletonId), skeletonId).dodging,
    ).toBe(true);
  });

  test("until its task is complete stand, and can be replaced", () => {
    const ordered = settled(ordering(alone, [skeletonId], "untilComplete"));
    const second = atNextTurnOf(turnEnded(ordered), skeletonId);
    expect(isOrdered(second)).toBe("untilComplete");
    expect(offered(second)).toContain("attack");
    const replaced = settled(
      ordering(atNextTurnOf(second, spellCasterId), [skeletonId], "nextTurn"),
    );
    expect(isOrdered(replaced)).toBe("nextTurn");
  });

  test("leave a creature that isn't named without any", () => {
    const ordered = settled(ordering(both, [zombieId], "untilComplete"));
    expect([isOrdered(ordered), isOrdered(ordered, zombieId)]).toEqual([
      "none",
      "untilComplete",
    ]);
  });

  test.each([
    [
      "a creature 65 feet away",
      [skeletonId] as const,
      65,
      "Each creature that gets orders must be one of the hole's choices, within its distance of the summoner.",
    ],
    [
      "somebody else's creature",
      [humanoidId] as const,
      5,
      "Each creature that gets orders must be one of the hole's choices, within its distance of the summoner.",
    ],
    [
      "the same creature twice",
      [skeletonId, skeletonId] as const,
      5,
      "Name each creature that gets the orders once.",
    ],
  ])("refuse %s", (_name, creatureIds, distanceFeet, message) => {
    const refused = ordering(alone, creatureIds, "nextTurn", distanceFeet);
    expect(refused).toMatchObject({
      tag: "invalid",
      resolution: { reason: "invalidFill", message },
    });
    expect(refused.resolution.session.state).toBe(alone.state);
  });

  test("refuse another question's answer", () => {
    const { subject } = actOf(alone, isOrdersAct);
    expect(
      settleBattleRuntimeTransaction({
        session: alone,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [
            {
              kind: "abilityCheck",
              holeId: ordersAsked(alone).holeId,
              value: { succeeded: true },
            } as never,
          ],
        },
      }),
    ).toMatchObject({
      tag: "invalid",
      resolution: {
        reason: "invalidFill",
        message: "Giving orders asks only which creatures get them.",
      },
    });
  });

  test.each([
    [
      "on another creature's turn",
      turnEnded(alone),
      {
        reason: "wrongActor",
        message: "Subject actor is not the current actor.",
      },
    ],
    [
      "when all its creatures are dead",
      withKilledCreature(alone, skeletonId),
      nobodyToOrder,
    ],
    [
      "to a creature inside a barrier that nothing passes",
      withState(alone, withEnclosingBarrier(alone.state, skeletonId)),
      nobodyToOrder,
    ],
  ])("aren't offered %s", (_name, session, resolution) => {
    expect(discoverBattleActs(session).some(isOrdersAct)).toBe(false);
    expect(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject: {
            tag: "runtimeCommand",
            actorId: spellCasterId,
            command: "orderSummonedCreatures",
          },
          fills: [],
        },
      }),
    ).toMatchObject({
      tag: "invalid",
      resolution,
    });
  });
});
