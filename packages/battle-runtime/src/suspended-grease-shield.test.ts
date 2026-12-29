import { expect, it } from "vitest";
import { suspendedGreaseGame } from "./suspended-grease-shield.test-support.ts";

it.each([
  ["A", "accept", true],
  ["A", "decline", true],
  ["A", "absent", false],
  ["C", "accept", true],
  ["C", "decline", true],
] as const)("offers and settles Shield for %s (%s)", (target, reply, free) => {
  const game = suspendedGreaseGame(target, free);
  expect(game.observe()).toMatchObject({
    slotsA: 0,
    slotsB: 1,
    slotsC: 0,
    magicInitiateUses: Number(free),
    isOrbReady: true,
  });
  game.startGrease();
  game.failSave();
  game.releaseOrb();
  game.chooseOrbType();
  game.targetOrb();
  game.hitWithOrb();
  const hit = game.observe();
  expect(hit.shieldPayments).toEqual(
    reply === "absent"
      ? ""
      : target === "A"
        ? "spellAccessFreeCast"
        : "spellSlot",
  );
  expect(hit).toMatchObject({ slotsA: 0, slotsB: 1, slotsC: 0 });
  game.restore();
  if (target === "A" && reply !== "absent") {
    game.rejectSlottedShield();
    game.restore();
  }
  if (reply === "accept") game.acceptShield();
  else {
    if (reply === "decline") game.declineShield();
    game.damageWithOrb();
  }
  const accepted = reply === "accept";
  const aCasts = accepted && target === "A";
  const cCasts = accepted && target === "C";
  expect(game.observe()).toEqual({
    actor: "A",
    frontier: "resolved",
    shieldPayments: "",
    hpA: !accepted && target === "A" ? 18 : 24,
    hpC: !accepted && target === "C" ? 18 : 24,
    slotsA: 1,
    slotsB: 1,
    slotsC: Number(cCasts),
    magicInitiateUses: Number(free && !aCasts),
    reactionA: !aCasts,
    reactionB: false,
    reactionC: !cCasts,
    isOrbReady: false,
    actionSpent: true,
    greaseAreas: 1,
    proneB: true,
    shieldsA: Number(aCasts),
    shieldsC: Number(cCasts),
  });
  game.endGreaseTurn();
  expect(game.observe()).toMatchObject({ actor: "B", frontier: "resolved" });
});

it("allows A to spend a slot on Shield when A chose the free Grease binding", () => {
  const game = suspendedGreaseGame("A", false, true);
  game.startGrease();
  game.failSave();
  game.releaseOrb();
  game.chooseOrbType();
  game.targetOrb();
  game.hitWithOrb();
  expect(game.observe()).toMatchObject({
    shieldPayments: "spellSlot",
    slotsA: 0,
    magicInitiateUses: 1,
  });
  game.restore();
  game.acceptShield();
  expect(game.observe()).toMatchObject({
    frontier: "resolved",
    hpA: 24,
    slotsA: 1,
    slotsB: 1,
    slotsC: 0,
    magicInitiateUses: 0,
    reactionA: false,
    reactionB: false,
    reactionC: true,
    actionSpent: true,
    greaseAreas: 1,
    proneB: true,
    shieldsA: 1,
  });
  game.endGreaseTurn();
  expect(game.observe()).toMatchObject({ actor: "B", frontier: "resolved" });
});
