// spells.md:4499, Ray of Enfeeblement: on a failed save the target "subtracts 1d8
// from all its damage rolls". Cleave's and Horde Breaker's hits have damage rolls of
// their own (equipment.md:98, classes.md:6823), so each hit asks for a die of its
// own. After a Reaction, the battle dropped the second hit's die as if it were the
// first attack's, and asked for it again for ever.
import { describe, expect, test } from "vitest";
import {
  FIRST,
  HIT,
  MISS,
  RAY_DIE,
  RESISTANCE_DIE,
  SECOND,
  THIRD,
  WEAPON_DIE,
  followUpBattle,
  followUpTable,
  type FollowUpUse,
} from "./follow-up-attack-table.test-support.ts";

const STRENGTH = 3;
const FIRST_DAMAGE = WEAPON_DIE + STRENGTH - RAY_DIE - RESISTANCE_DIE;
/** Cleave adds no Strength to its damage. */
const DAMAGE = {
  Cleave: WEAPON_DIE - RAY_DIE - RESISTANCE_DIE,
  "Horde Breaker": FIRST_DAMAGE,
} as const;

const loweringDiceIn = (asked: readonly string[]) =>
  asked.filter((name) => /^(Ray|Resistance) die of /.test(name));

const diceOf = (uses: readonly FollowUpUse[]) => [
  "Ray die of the first attack",
  `Resistance die of ${FIRST}`,
  ...uses.flatMap((use, index) => [
    `Ray die of ${use}`,
    `Resistance die of ${[SECOND, THIRD][index]}`,
  ]),
];

type Table = ReturnType<typeof followUpTable>;
type Reacts = "takes" | "declines";

/** Plays the act to its end, and returns what it asked. */
function playedOut(table: Table, reacts: Reacts) {
  const asked: string[] = [];
  let windows = 0;
  for (;;) {
    asked.push(...table.playTo().asked);
    if (!table.isAtWindow()) return { asked, windows };
    windows += 1;
    const sent = table[reacts]();
    if (sent.tag === "refused") throw new Error(sent.message);
  }
}

const REACTIONS = [
  { reactor: { id: FIRST, reaction: "shield" } },
  { reactor: { id: FIRST, reaction: "hellish_rebuke" } },
  { reactor: { id: FIRST, reaction: "uncanny_dodge" } },
  { reactor: { id: SECOND, reaction: "shield" } },
  { reactor: { id: SECOND, reaction: "hellish_rebuke" } },
  { reactor: { id: SECOND, reaction: "uncanny_dodge" } },
  { readiedFireBolt: true },
] as const;

const lowered = { ray: true, wards: [FIRST, SECOND, THIRD] } as const;

describe.each([
  { uses: ["Cleave"] },
  { uses: ["Horde Breaker"] },
  { uses: ["Cleave", "Horde Breaker"] },
] as const)("Ray of Enfeeblement on the hits of $uses", ({ uses }) => {
  const [second, third] = uses;
  const expectEachHitLowered = (table: Table) => {
    expect(table.lost(SECOND)).toBe(DAMAGE[second]);
    expect(table.lost(THIRD)).toBe(third === undefined ? 0 : DAMAGE[third]);
  };

  test("asks for a die of its own at each hit, beside the Resistance die", () => {
    const table = followUpTable(followUpBattle({ uses, ...lowered }));
    const { asked } = playedOut(table, "declines");
    expect(loweringDiceIn(asked)).toEqual(diceOf(uses));
    expect(table.lost(FIRST)).toBe(FIRST_DAMAGE);
    expectEachHitLowered(table);
  });

  describe.each(REACTIONS)("with %o", (reaction) => {
    test.each([
      { reacts: "declines", reopens: false },
      { reacts: "declines", reopens: true },
      { reacts: "takes", reopens: false },
      { reacts: "takes", reopens: true },
    ] as const)(
      "asks for each die once ($reacts, reopens: $reopens)",
      ({ reacts, reopens }) => {
        const table = followUpTable(
          followUpBattle({ uses, ...lowered, ...reaction }),
          { reopens },
        );
        const { asked, windows } = playedOut(table, reacts);
        expect(windows).toBeGreaterThan(0);
        expect(loweringDiceIn(asked)).toEqual(diceOf(uses));
        // Uncanny Dodge halves the first attack's damage, and nothing yet off a
        // follow-up attack's (#1337). Shield doesn't turn these hits into misses.
        expectEachHitLowered(table);
      },
    );
  });

  test("takes the answers of every hit in one message after Hellish Rebuke", () => {
    const session = followUpBattle({
      uses,
      ...lowered,
      reactor: { id: FIRST, reaction: "hellish_rebuke" },
    });
    const calm = followUpTable(session);
    calm.playTo();
    calm.declines();
    const { answers } = calm.playTo();

    const table = followUpTable(session);
    table.playTo();
    table.declines();
    expect(table.send(...answers)).toEqual({ tag: "settled" });
    expectEachHitLowered(table);
  });
});

test.each([
  { reactor: undefined, reopens: false },
  { reactor: undefined, reopens: true },
  { reactor: { id: FIRST, reaction: "hellish_rebuke" }, reopens: false },
  { reactor: { id: FIRST, reaction: "shield" }, reopens: true },
] as const)(
  "Cleave after an Opportunity Attack asks for each die once (%o)",
  ({ reactor, reopens }) => {
    const table = followUpTable(
      followUpBattle({
        uses: ["Cleave"],
        ...lowered,
        provokes: true,
        ...(reactor === undefined ? {} : { reactor }),
      }),
      {
        reopens,
        subject: { tag: "runtimeCommand", actorId: FIRST, command: "move" },
      },
    );
    table.playTo();
    table.takesOpportunityAttack();
    expect(loweringDiceIn(playedOut(table, "declines").asked)).toEqual(
      diceOf(["Cleave"]),
    );
    expect(table.lost(FIRST)).toBe(FIRST_DAMAGE);
    expect(table.lost(SECOND)).toBe(DAMAGE.Cleave);
  },
);

// classes.md:6823, Horde Breaker follows an attack, not a hit.
test("Horde Breaker's hit asks for its die after the first attack missed", () => {
  const table = followUpTable(
    followUpBattle({ uses: ["Horde Breaker"], ...lowered }),
    { rolls: [MISS, HIT] },
  );
  const { asked } = playedOut(table, "declines");
  expect(loweringDiceIn(asked)).toEqual([
    "Ray die of Horde Breaker",
    `Resistance die of ${SECOND}`,
  ]);
  expect(table.lost(FIRST)).toBe(0);
  expect(table.lost(SECOND)).toBe(DAMAGE["Horde Breaker"]);
});

test.each(["Cleave", "Horde Breaker"] as const)(
  "%s's Concentration save is taken with its damage roll after a Reaction to its hit",
  (use) => {
    const session = followUpBattle({
      uses: [use],
      concentrating: [SECOND],
      reactor: { id: SECOND, reaction: "shield" },
    });
    const calm = followUpTable(session);
    calm.playTo();
    calm.declines();
    const { asked, answers } = calm.playTo();
    expect(asked.at(-1)).toBe("Concentration Constitution Saving Throw");

    const table = followUpTable(session);
    table.playTo();
    table.declines();
    expect(table.send(...answers)).toEqual({ tag: "settled" });
    expect(table.lost(SECOND)).toBe(calm.lost(SECOND));
  },
);
