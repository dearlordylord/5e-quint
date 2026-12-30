import { expect, test } from "vitest";
import { resolveCoreReadiedSpell } from "./candidate-ray.ts";
import {
  BARD,
  DEFENDER,
  READY,
  SECOND_BARD,
  TURN,
  rayFight,
  type RayImplementation,
} from "./rule-ray-fight.test-support.ts";
import { ruleRay, shieldRay, shieldRuleFile } from "./rule-ray.ts";

const SHIELD_OFFER = "defender:castTriggeredReactionSpell";
const CUTTING_WORDS_OFFER = "bard:attackRollReduction";
const MISSING = "The selected procedure dependency is unavailable.";
/** The same refusal once the pinned Ray waits for an answer to its hit. */
const REPLAY_REFUSED =
  "Saved pending Battle transaction does not replay to an input frontier.";
const core: RayImplementation = {
  implementationId: "lab1349/rule-ray-fight-core",
  resolve: resolveCoreReadiedSpell,
};
const both = [
  { name: "Core with native Shield", ray: core },
  { name: "Shield from its rule file", ray: shieldRay },
];

/** The published Shield with one place of its JSON changed. */
function changedShield(change: (statement: ShieldStatement) => void) {
  const document = JSON.parse(shieldRuleFile.text) as {
    statements: [ShieldStatement];
  };
  change(document.statements[0]);
  return ruleRay([{ ...shieldRuleFile, text: JSON.stringify(document) }]);
}
type ShieldStatement = {
  event: { attacker: string };
  do: [{ statements: [{ effect: { bonus: number } }] }];
};

// The defender has Armor Class 10 and both Rays add 5 to the d20.
const before = {
  turn: TURN,
  asks: "attackRoll",
  offers: [],
  armorClass: 10,
  hp: 30,
  reaction: true,
  slotsSpent: 0,
};
const shielded = {
  ...before,
  armorClass: 15,
  reaction: false,
  slotsSpent: 1,
};

test.each(both)("a miss offers no Reaction ($name)", ({ ray }) => {
  const fight = rayFight({ ray });
  fight.openRayRoll();
  expect(fight.view()).toEqual(before);
  fight.roll(4);
  expect(fight.view()).toEqual(before);
  expect(fight.subject()).toMatchObject({ actorId: TURN, tag: "actionSpell" });
});

test.each(both)(
  "Shield turns the hit into a miss, counts in the native attack of the same turn and ends at the next turn's start ($name)",
  ({ ray }) => {
    const fight = rayFight({ ray });
    fight.openRayRoll();
    fight.roll(8);
    const offered = { ...before, asks: "attackHit", offers: [SHIELD_OFFER] };
    expect(fight.view()).toEqual(offered);
    expect(fight.restart()).toBe(REPLAY_REFUSED);
    fight.castShield();
    expect(fight.view()).toEqual(shielded);
    expect(fight.subject()).toMatchObject({
      actorId: TURN,
      tag: "actionSpell",
    });
    const rayCalls = fight.calls();
    fight.roll(9);
    expect(fight.calls()).toBe(rayCalls);
    expect(fight.view()).toEqual({ ...shielded, asks: "acts" });

    fight.endTurn();
    const nextTurn = {
      ...before,
      turn: DEFENDER,
      asks: "acts",
      slotsSpent: 1,
    };
    expect(fight.view()).toEqual(nextTurn);
    fight.endTurn();
    fight.castAtDefender(READY);
    fight.roll(5);
    expect(fight.view()).toEqual({
      ...nextTurn,
      turn: READY,
      asks: "attackHit",
      offers: [SHIELD_OFFER],
    });
  },
);

test.each(both)("a Shield that doesn't help is spent ($name)", ({ ray }) => {
  const fight = rayFight({ ray });
  fight.openRayRoll();
  fight.roll(10);
  fight.castShield();
  expect(fight.view()).toEqual({ ...shielded, asks: "rolledDice" });
  fight.damage(4);
  expect(fight.view()).toEqual({ ...shielded, hp: 26 });
});

test("the kernel's file decides how much Shield gives", () => {
  const weaker = changedShield((shield) => {
    shield.do[0].statements[0].effect.bonus = 1;
  });
  expect(weaker.implementationId).not.toBe(shieldRay.implementationId);
  const fight = rayFight({ ray: weaker });
  fight.openRayRoll();
  fight.roll(8);
  fight.castShield();
  expect(fight.view()).toEqual({
    ...shielded,
    armorClass: 11,
    asks: "rolledDice",
  });
});

test.each(both)(
  "a native Reaction of another creature stays in the same window, before and after a restart ($name)",
  ({ ray }) => {
    const fight = rayFight({ ray, bards: [BARD] });
    fight.openRayRoll();
    fight.roll(12);
    const offers = [CUTTING_WORDS_OFFER, SHIELD_OFFER];
    expect(fight.view()).toEqual({ ...before, asks: "attackHit", offers });
    fight.restart();
    fight.cutWords(1);
    expect(fight.view()).toEqual({
      ...before,
      asks: "attackHit",
      offers: [SHIELD_OFFER],
    });
    fight.restart();
    fight.castShield();
    // 12 + 5 - 1 = 16 still hits 15.
    expect(fight.view()).toEqual({ ...shielded, asks: "rolledDice" });
  },
);

test.each(both)(
  "Shield first and Cutting Words after it change one roll together ($name)",
  ({ ray }) => {
    const fight = rayFight({ ray, bards: [BARD] });
    fight.openRayRoll();
    fight.roll(12);
    fight.castShield();
    expect(fight.view()).toEqual({
      ...shielded,
      asks: "attackHit",
      offers: [CUTTING_WORDS_OFFER],
    });
    fight.restart();
    fight.cutWords(3);
    // 12 + 5 - 3 = 14 misses 15.
    expect(fight.view()).toEqual(shielded);
  },
);

// Runtime works out the choices again only while somebody else is still to be
// asked, so the second Bard is what would let native Shield back in.
test("native Shield does not come back when the published one stays silent", () => {
  const silent = changedShield((shield) => {
    shield.event.attacker = "me";
  });
  const fight = rayFight({ ray: silent, bards: [BARD, SECOND_BARD] });
  fight.openRayRoll();
  fight.roll(12);
  const offered = { ...before, asks: "attackHit" };
  const bothBards = [CUTTING_WORDS_OFFER, "second-bard:attackRollReduction"];
  expect(fight.view()).toEqual({ ...offered, offers: bothBards });
  fight.restart();
  fight.cutWords(1);
  expect(fight.view()).toEqual({ ...offered, offers: [bothBards[1]] });
  fight.restart();
  fight.decline(SECOND_BARD);
  expect(fight.view()).toEqual({ ...before, asks: "rolledDice" });
});

test.each(
  both.flatMap((row) => [
    { ...row, saved: false },
    { ...row, saved: true },
  ]),
)(
  "Counterspell answers the casting before anything begins (save made: $saved, $name)",
  ({ ray, saved }) => {
    const fight = rayFight({ ray, counterspeller: true });
    fight.openRayRoll();
    fight.roll(8);
    fight.castShield();
    expect(fight.view()).toEqual({
      ...before,
      asks: "spellCast",
      offers: ["counterspeller:castTriggeredReactionSpell"],
      reaction: false,
    });
    fight.restart();
    fight.counterspell(saved);
    expect(fight.view()).toEqual(
      saved ? shielded : { ...before, asks: "rolledDice", reaction: false },
    );
  },
);

test.each(both)("nobody who can't pay is asked ($name)", ({ ray }) => {
  for (const options of [
    { reactionSpent: true },
    { shieldSlots: 0 },
  ] as const) {
    const fight = rayFight({ ray, ...options });
    fight.openRayRoll();
    fight.roll(8);
    expect(fight.view()).toMatchObject({ asks: "rolledDice", armorClass: 10 });
  }
});

test.each(both)("an unseen attacker can be answered ($name)", ({ ray }) => {
  const fight = rayFight({ ray, unseenAttacker: true });
  fight.openRayRoll();
  expect(fight.roll(8)).toBe("advantage");
  expect(fight.view().offers).toEqual([SHIELD_OFFER]);
  fight.castShield();
  expect(fight.view()).toEqual(shielded);
});

// "and you take no damage from _Magic Missile_" (spells.md:4915). Runtime can't
// carry that word of the rule file, so on this route the darts hurt. The test
// records the gap. It does not approve it.
test.each([
  { name: "Core with native Shield", ray: core, hp: 30 },
  { name: "Shield from its rule file: WRONG", ray: shieldRay, hp: 24 },
])("Magic Missile after Shield ($name)", ({ ray, hp }) => {
  const fight = rayFight({ ray, turnSpell: "magic_missile" });
  fight.openRayRoll();
  fight.roll(8);
  fight.castShield();
  fight.damage(1, 1, 1);
  expect(fight.view()).toMatchObject({ asks: "acts", armorClass: 15, hp });
});

test("a missing or different implementation refuses, also after a restore", () => {
  const other = changedShield((shield) => {
    shield.do[0].statements[0].effect.bonus = 1;
  });
  for (const installed of [other, core]) {
    expect(() => rayFight({ ray: shieldRay, installed }).openRayRoll()).toThrow(
      "Refused",
    );
    const fight = rayFight({ ray: shieldRay });
    fight.openRayRoll();
    expect(fight.refusalOf(installed)).toBe(MISSING);
    fight.roll(8);
    expect(fight.refusalOf(installed)).toBe(REPLAY_REFUSED);
    // The turn's own Ray still replays the answers that were given to this one.
    fight.castShield();
    expect(fight.refusalOf(installed)).toBe(REPLAY_REFUSED);
    fight.roll(4);
    expect(fight.view().asks).toBe("acts");
    expect(fight.refusalOf(installed)).toBe("reopened");
  }
});

test("a word that Runtime can't carry must be left out by name", () => {
  const { text, leftOut } = shieldRuleFile;
  const [negation, casting] = leftOut;
  expect(() => ruleRay([{ text, leftOut: [] }])).toThrow();
  expect(() => ruleRay([{ text, leftOut: [negation] }])).toThrow();
  expect(() => ruleRay([{ text, leftOut: [casting] }])).toThrow();
  const readable = text.replace('"no_damage"', '"half_damage"');
  expect(() => ruleRay([{ text: readable, leftOut: [] }])).toThrow();
  expect(() =>
    ruleRay([{ text, leftOut: [...leftOut, "/statements/0/do/0/lasts"] }]),
  ).toThrow("Runtime can carry");
});
