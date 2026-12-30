// Reactions that interrupt the casting of a spell or its damage. The rules and
// the expected play are in
// docs/design/battle-execution/experiments/counterexamples/reactions/README.md.
import { describe, expect, test } from "vitest";
import {
  interruptDecisionFill,
  spellTargetAllocationFill,
} from "./battle-runtime.test-support.ts";
import {
  A,
  B,
  C,
  D,
  battleOf,
  longsword,
  person,
  PLAYS,
  slotsSpent,
  spells,
  type HuntTable,
} from "./hunt-reactions-table.test-support.ts";
import { spellTargetListFillForTest } from "./spell-target-list.test-support.ts";

const SPELL = "castTriggeredReactionSpell";
const HELD = "releaseReadiedSpell";
const counterspell = spells(["counterspell"], 3);
const rayOfFrost = spells([], 1, ["ray_of_frost"]);

const darts = (
  t: HuntTable,
  ...allocation: Parameters<typeof spellTargetAllocationFill>[1]
) =>
  t.answer(
    spellTargetAllocationFill(t.hole("spellTargetAllocation"), allocation, A),
  );
const names = (t: HuntTable, targetId: typeof A) =>
  t.answer(spellTargetListFillForTest(t.hole("spellTargetList"), A, targetId));
const actionsLeft = (t: HuntTable) =>
  t.state().currentTurnResources.actionResources.length;

describe.each(PLAYS)("%s", (_play, saved) => {
  test("C1 a countered Concentration spell still ends the one before it", () => {
    const t = battleOf(
      saved,
      person(A, 30, 30, spells(["bless", "bane"])),
      person(B, 20, 30),
      person(C, 10, 20, counterspell),
    );
    t.cast("bless");
    names(t, A);
    t.pass(C);
    for (const id of [A, B, C]) t.endTurn(id);
    t.cast("bane");
    names(t, B);
    t.take(C, SPELL);
    t.save(A);
    expect([t.asks(), slotsSpent(t, A), slotsSpent(t, C)]).toEqual([
      "nothing",
      1,
      1,
    ]);
    expect(t.creature(A).concentration).toBeNull();
    expect(t.creature(A).activeEffects).toEqual([]);
    expect(actionsLeft(t)).toBe(0);
  });

  test.each([
    ["fails", false, 0, 0],
    ["succeeds", true, 1, 1],
  ])(
    "C2 Counterspell to a spell cast for Ready, and the save %s",
    (_save, succeeded, slots, held) => {
      const t = battleOf(
        saved,
        person(A, 30, 30, spells(["magic_missile"])),
        person(B, 20, 30),
        person(C, 10, 20, counterspell),
      );
      t.cast("magic_missile", "ready", "attackHit");
      t.take(C, SPELL);
      t.save(A, succeeded);
      expect([
        t.asks(),
        slotsSpent(t, A),
        t.state().readiedSpells.size,
      ]).toEqual(["nothing", slots, held]);
      expect(actionsLeft(t)).toBe(0);
    },
  );

  test("C3 two Hellish Rebukes to one Burning Hands, the first drops the caster", () => {
    const t = battleOf(
      saved,
      person(A, 30, 5, { ...spells(["burning_hands"]), maxHp: 40 }),
      person(B, 20, 30, spells(["hellish_rebuke"])),
      person(D, 10, 30, spells(["hellish_rebuke"])),
    );
    t.cast("burning_hands");
    t.save(
      new Map([
        [B, false],
        [D, false],
      ]),
      false,
      A,
    );
    t.damage([1, 1, 1]);
    for (const id of [B, D]) {
      expect(t.asks()).toBe(`afterDamage? ${id}:${SPELL}`);
      t.take(id, SPELL);
      t.save(A);
      t.damage([5, 5]);
    }
    expect([t.asks(), t.hp(A), t.hp(B), t.hp(D)]).toEqual([
      "nothing",
      0,
      27,
      27,
    ]);
    // Damage at 0 Hit Points is one failed Death Saving Throw.
    expect(t.creature(A)).toMatchObject({
      zeroHpLifecycle: { deathSaves: { deathSaves: { failures: 1 } } },
    });
    t.endTurn(A);
  });

  test("C4 one of two targets of Magic Missile casts Shield", () => {
    const t = battleOf(
      saved,
      person(A, 30, 30, spells(["magic_missile"])),
      person(B, 20, 30, spells(["shield"])),
      person(C, 10, 30, spells(["shield"])),
    );
    t.cast("magic_missile");
    darts(t, { targetId: B, count: 2 }, { targetId: C, count: 1 });
    t.take(B, SPELL);
    expect(t.asks()).toBe("spellCast? C:castTriggeredReactionSpell");
    t.pass(C);
    t.damage([3, 3], [2]);
    expect([t.asks(), t.hp(B), t.hp(C)]).toEqual(["nothing", 30, 27]);
  });

  test("C5 Counterspell to a Hellish Rebuke gives its slot back, not its Reaction", () => {
    const t = battleOf(
      saved,
      person(B, 30, 30, longsword),
      person(A, 20, 30, spells(["hellish_rebuke"])),
      person(C, 10, 20, counterspell),
    );
    t.attack(B, "Longsword", A, 18);
    t.damage([5]);
    t.take(A, SPELL);
    t.take(C, SPELL);
    t.save(A);
    expect([t.asks(), t.hp(B), slotsSpent(t, A)]).toEqual(["nothing", 30, 0]);
    expect(t.creature(A).reactionAvailable).toBe(false);
    t.walk(B, 10);
    expect(t.asks()).toBe("nothing");
  });

  test("C6 a countered Healing Word leaves the turn's one spell slot", () => {
    const t = battleOf(
      saved,
      person(A, 30, 30, spells(["healing_word", "cure_wounds"])),
      person(B, 20, 10),
      person(C, 10, 20, counterspell),
    );
    t.cast("healing_word");
    t.spellTarget(A, B);
    t.take(C, SPELL);
    t.save(A);
    expect([t.asks(), slotsSpent(t, A)]).toEqual(["nothing", 0]);
    expect(t.state().currentTurnResources.currentHasBonusAction).toBe(false);
    expect(t.offeredSpells()).toEqual(["cure_wounds"]);
  });

  test("C7 the second Counterspell ends the spell the first one didn't", () => {
    const t = battleOf(
      saved,
      person(A, 30, 30, spells(["magic_missile"])),
      person(C, 20, 30, counterspell),
      person(D, 10, 20, counterspell),
    );
    t.cast("magic_missile");
    darts(t, { targetId: C, count: 3 });
    t.take(C, SPELL);
    // D could also counter C's Counterspell, and keeps its Reaction for A.
    t.pass(D);
    t.save(A, true);
    expect(t.asks()).toBe("spellCast? D:castTriggeredReactionSpell");
    t.take(D, SPELL);
    t.save(A);
    expect([t.asks(), t.hp(C)]).toEqual(["nothing", 30]);
    expect([A, C, D].map((id) => slotsSpent(t, id))).toEqual([0, 1, 1]);
  });

  test.each([
    ["keeps", true, "afterDamage? B:releaseReadiedSpell"],
    ["loses", false, "nothing"],
  ])(
    "C8 the holder of a ray %s Concentration at the damage that is its trigger",
    (_what, keeps, next) => {
      const t = battleOf(
        saved,
        person(B, 40, 30, rayOfFrost),
        person(A, 30, 30, longsword),
      );
      t.cast("ray_of_frost", "ready", "afterDamage");
      t.endTurn(B);
      t.attack(A, "Longsword", B, 18);
      t.damage([5]);
      t.keepsConcentration(keeps);
      expect(t.asks()).toBe(next);
      if (keeps) {
        t.take(B, HELD);
        t.spellTarget(B, A);
        t.roll(18);
        t.damage([4]);
      }
      expect([t.asks(), t.hp(A)]).toEqual(["nothing", keeps ? 26 : 30]);
      expect(t.creature(B).concentration).toBeNull();
    },
  );

  test("C9 Shield spends the Reaction that a held ray waits for", () => {
    const t = battleOf(
      saved,
      person(B, 40, 30, {
        ...spells(["shield"], 1, ["ray_of_frost"]),
      }),
      person(A, 30, 30, longsword),
      person(D, 20, 30, longsword),
    );
    t.cast("ray_of_frost", "ready", "afterDamage");
    t.endTurn(B);
    t.attack(A, "Longsword", B, 14);
    t.take(B, SPELL);
    t.endTurn(A);
    t.attack(D, "Longsword", B, 18);
    t.damage([5]);
    t.keepsConcentration(true);
    expect([t.asks(), t.hp(B), t.state().readiedSpells.size]).toEqual([
      "nothing",
      22,
      1,
    ]);
    t.endTurn(D);
    expect(t.state().readiedSpells.size).toBe(0);
    expect(t.creature(B)).toMatchObject({
      concentration: null,
      reactionAvailable: true,
      activeEffects: [],
    });
  });

  test("C10 refused answers change nothing, and the lawful ones go on", () => {
    const t = battleOf(
      saved,
      person(A, 30, 30, spells(["magic_missile"])),
      person(B, 20, 30, spells(["shield"])),
      person(C, 10, 20, counterspell),
    );
    t.cast("magic_missile");
    darts(t, { targetId: B, count: 3 });
    const before = t.state();
    expect(
      t.refusal({
        kind: "interruptDecision",
        fill: interruptDecisionFill(t.window().decisionHole, {
          kind: "decline",
          responderId: A,
        }),
      }),
    ).toBe(
      "Interrupt decision responder is not eligible for the pending interrupt checkpoint.",
    );
    expect(
      t.refusal({
        kind: "ordinarySubject",
        subject: { tag: "runtimeCommand", actorId: A, command: "endTurn" },
        fills: [],
      }),
    ).toBe(
      "An ordinary subject operation cannot run while an interrupt-decision frontier is pending.",
    );
    expect(t.state()).toBe(before);
    t.take(C, SPELL);
    t.save(A, true);
    expect(t.asks()).toBe("spellCast? B:castTriggeredReactionSpell");
    t.take(B, SPELL);
    t.damage([2, 2, 2]);
    expect([t.asks(), t.hp(B)]).toEqual(["nothing", 30]);
    expect([A, B, C].map((id) => slotsSpent(t, id))).toEqual([1, 1, 1]);
    t.endTurn(A);
  });

  test("C11 a caster who spent a slot on this turn can't Rebuke the Rebuke", () => {
    const t = battleOf(
      saved,
      person(A, 30, 60, spells(["burning_hands", "hellish_rebuke"])),
      person(B, 20, 60, spells(["hellish_rebuke"])),
    );
    t.cast("burning_hands");
    t.save(new Map([[B, false]]), false, A);
    t.damage([2, 2, 2]);
    t.take(B, SPELL);
    t.save(A);
    t.damage([5, 5]);
    expect([t.asks(), t.hp(A), slotsSpent(t, A)]).toEqual(["nothing", 50, 1]);
    expect(t.creature(A).reactionAvailable).toBe(true);
  });
});
