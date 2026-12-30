// Reactions that interrupt a move. The rules and the expected play are in
// docs/design/battle-execution/experiments/counterexamples/reactions/README.md.
// The scenes marked RED fail on purpose: each shows a rule the runtime breaks.
import { unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";
import {
  admittedWeaponMasteryUnitRef,
  testLibraryWeaponAttack,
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
} from "./hunt-reactions-table.test-support.ts";

const OA = "opportunityAttack";
const SPELL = "castTriggeredReactionSpell";
const STEP = "releaseReadiedMovement";
const slowClub = {
  attack: testLibraryWeaponAttack("weapon_club"),
  weaponMasteries: [{ weaponUnitId: unitId("weapon_club") }],
  characterUnitRefs: [admittedWeaponMasteryUnitRef("mastery_slow")],
};

describe.each(PLAYS)("%s", (_play, saved) => {
  test("M1 the first of two Opportunity Attacks drops the mover", () => {
    const t = battleOf(
      saved,
      person(A, 30, 8),
      person(B, 20, 20, longsword),
      person(C, 10, 20, longsword),
    );
    t.walk(A, 10, B, C);
    t.take(B, OA);
    t.roll(18);
    t.damage([5]);
    t.ordinaryDamage();
    expect(t.log).toEqual([
      "movement",
      "opportunityAttack? B:opportunityAttack C:opportunityAttack",
      "attackRoll",
      "rolledDice",
      "attackDamageDisposition",
      "nothing",
    ]);
    expect([t.hp(A), t.feetSpent(A)]).toEqual([0, 0]);
    expect(t.creature(C).reactionAvailable).toBe(true);
    t.endTurn(A);
    expect(t.asks()).toBe("nothing");
  });

  test("M2 the mover's Hellish Rebuke drops the first attacker, and the second still attacks", () => {
    const t = battleOf(
      saved,
      person(A, 30, 30, spells(["hellish_rebuke"])),
      person(B, 20, 5, longsword),
      person(C, 10, 20, longsword),
    );
    t.walk(A, 10, B, C);
    t.take(B, OA);
    t.roll(18);
    t.damage([5]);
    t.take(A, SPELL);
    t.save(B);
    t.damage([5, 6]);
    expect(t.asks()).toBe("opportunityAttack? C:opportunityAttack");
    t.take(C, OA);
    t.roll(18);
    t.damage([5]);
    expect(t.asks()).toBe("nothing");
    expect([t.hp(A), t.hp(B), slotsSpent(t, A), t.feetSpent(A)]).toEqual([
      14, 0, 1, 10,
    ]);
  });

  test("M3 Shield against the first Opportunity Attack turns the second too", () => {
    const t = battleOf(
      saved,
      person(A, 30, 30, spells(["shield"])),
      person(B, 20, 20, longsword),
      person(C, 10, 20, longsword),
    );
    t.walk(A, 10, B, C);
    t.take(B, OA);
    t.roll(14);
    t.take(A, SPELL);
    expect(t.asks()).toBe("opportunityAttack? C:opportunityAttack");
    t.take(C, OA);
    t.roll(14);
    expect(t.asks()).toBe("nothing");
    expect([t.hp(A), slotsSpent(t, A), t.feetSpent(A)]).toEqual([30, 1, 10]);
  });

  test("M4 an Opportunity Attack that breaks Shield of Faith lets the second one hit Armor Class 10", () => {
    const t = battleOf(
      saved,
      person(A, 30, 40, spells(["shield_of_faith"])),
      person(B, 20, 20, longsword),
      person(C, 10, 20, longsword),
    );
    t.cast("shield_of_faith");
    t.spellTarget(A, A);
    t.walk(A, 10, B, C);
    t.take(B, OA);
    t.roll(12);
    t.damage([5]);
    t.keepsConcentration(false);
    t.take(C, OA);
    t.roll(10);
    expect(t.asks()).toBe("rolledDice");
    t.damage([5]);
    expect([t.asks(), t.hp(A), t.feetSpent(A)]).toEqual(["nothing", 24, 10]);
  });

  test("M5 a lost Haste stops the walk it paid for", () => {
    const t = battleOf(
      saved,
      person(A, 30, 40, spells(["haste"], 3)),
      person(B, 20, 20, longsword),
      person(C, 10, 20, longsword),
    );
    t.cast("haste");
    t.spellTarget(A, A);
    t.walk(A, 50, B, C);
    t.take(B, OA);
    t.roll(18);
    t.damage([5]);
    t.keepsConcentration(false);
    expect(t.asks()).toBe("opportunityAttack? C:opportunityAttack");
    t.pass(C);
    expect([t.asks(), t.feetSpent(A)]).toEqual(["nothing", 0]);
    t.endTurn(A);
    expect(t.asks()).toBe("nothing");
  });

  test.each([
    ["RED: 30 feet are out of reach, and A stays", 30, 0],
    ["20 feet are still walked", 20, 20],
  ])("M6 Slow leaves A a Speed of 20. %s", (_what, feet, spent) => {
    const t = battleOf(saved, person(A, 30, 40), person(B, 20, 20, slowClub));
    t.walk(A, feet, B);
    t.take(B, OA);
    t.roll(18);
    t.damage([3]);
    const { holeId } = t.hole("triggeredUseDecision");
    t.answer({ kind: "triggeredUseDecision", holeId, value: "use" });
    expect([t.asks(), t.hp(A)]).toEqual(["nothing", 34]);
    expect(t.feetSpent(A)).toBe(spent);
  });

  test.each([
    [20, 12],
    [8, 0],
  ])(
    "M7 a readied step away provokes the creature whose turn it is (%i HP)",
    (hitPoints, left) => {
      const t = battleOf(
        saved,
        person(B, 40, hitPoints),
        person(A, 30, 40, longsword),
      );
      t.ready(B, ({ kind }) => kind === "movement");
      t.endTurn(B);
      t.walk(A, 10);
      t.trigger(A, B);
      t.take(B, STEP);
      t.go(30, A);
      expect(t.asks()).toBe("opportunityAttack? A:opportunityAttack");
      t.take(A, OA);
      t.roll(18);
      t.damage([5]);
      if (left === 0) t.ordinaryDamage();
      expect([t.asks(), t.hp(B)]).toEqual(["nothing", left]);
      expect(t.state().readiedResponses.size).toBe(0);
      t.walk(A, 20);
      t.attack(A, "Longsword", B, 5);
      expect(t.asks()).toBe("nothing");
    },
  );

  test.each([
    ["RED: C, whose reach B leaves", C],
    ["A, who stands by", A],
  ])(
    "M8 a readied step is taken while an Opportunity Attack is offered. %s",
    (_who, stepperId) => {
      const t = battleOf(
        saved,
        person(A, 50, 20),
        person(C, 40, 20, longsword),
        person(B, 30, 20),
      );
      for (const id of [A, C]) {
        if (id === stepperId) t.ready(id, ({ kind }) => kind === "movement");
        t.endTurn(id);
      }
      t.walk(B, 10, C);
      expect(t.asks()).toBe("opportunityAttack? C:opportunityAttack");
      t.trigger(B, stepperId);
      t.take(stepperId, STEP);
      t.go(10);
      // C has no Reaction left for the Opportunity Attack; A leaves C its own.
      if (stepperId === A) t.pass(C);
      expect([t.asks(), t.feetSpent(B)]).toEqual(["nothing", 10]);
      t.endTurn(B);
    },
  );

  test("M11 RED: C's readied attack is taken instead of its Opportunity Attack, and misses", () => {
    const t = battleOf(saved, person(C, 40, 20, longsword), person(B, 30, 20));
    t.ready(C, ({ kind }) => kind === "attack");
    t.endTurn(C);
    t.walk(B, 10, C);
    t.trigger(B, C);
    t.take(C, "releaseReadiedAttack", { targetId: B });
    t.roll(5);
    expect([t.asks(), t.hp(B), t.feetSpent(B)]).toEqual(["nothing", 20, 10]);
    t.endTurn(B);
  });

  test("M9 a declined readied step leaves the Opportunity Attack", () => {
    const t = battleOf(saved, person(C, 40, 20, longsword), person(B, 30, 20));
    t.ready(C, ({ kind }) => kind === "movement");
    t.endTurn(C);
    t.walk(B, 10, C);
    t.trigger(B, C);
    t.pass(C);
    t.take(C, OA);
    t.roll(18);
    t.damage([5]);
    expect([t.asks(), t.hp(B), t.feetSpent(B)]).toEqual(["nothing", 12, 10]);
  });

  test.each([
    [30, 16],
    [12, 0],
  ])(
    "M10 Dissonant Whispers drives a creature of %i HP past two Opportunity Attacks",
    (hitPoints, afterFirst) => {
      const t = battleOf(
        saved,
        person(A, 30, 30, spells(["dissonant_whispers"])),
        person(B, 20, hitPoints, spells(["hellish_rebuke"])),
        person(C, 10, 30, longsword),
        person(D, 5, 30, longsword),
      );
      t.cast("dissonant_whispers");
      t.spellTarget(A, B);
      t.save(B);
      t.damage([2, 2, 2]);
      t.go(30, C, D);
      t.take(C, OA);
      t.roll(18);
      t.damage([5]);
      if (afterFirst === 0) t.ordinaryDamage();
      else {
        expect(t.asks()).toBe("opportunityAttack? D:opportunityAttack");
        t.pass(D);
      }
      // The flight took B's Reaction, so B has none for Hellish Rebuke.
      expect([t.asks(), slotsSpent(t, B)]).toEqual(["nothing", 0]);
      expect(t.creature(B).reactionAvailable).toBe(false);
    },
  );
});
