import { describe, expect, test } from "vitest";
import {
  A,
  B,
  C,
  battleOf,
  longsword,
  person,
  PLAYS,
  slotsSpent,
  spells,
} from "./hunt-reactions-table.test-support.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  admittedWeaponMasteryUnitRef,
  movementFill,
  testLibraryWeaponAttack,
} from "./battle-runtime.test-support.ts";
import { unitId } from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import { readyTriggerDescription } from "./battle-subjects.ts";

const OA = "opportunityAttack";
const SPELL = "castTriggeredReactionSpell";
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
    expect(t.asks()).toBe(
      "opportunityAttack? B:opportunityAttack C:opportunityAttack",
    );
    t.take(B, OA);
    t.roll(18);
    t.damage([5]);
    if (t.asks() === "attackDamageDisposition") t.ordinaryDamage();
    expect(t.log.slice(-1)).toEqual(["nothing"]);
    expect([
      t.hp(A),
      t.creature(B).reactionAvailable,
      t.creature(C).reactionAvailable,
    ]).toEqual([0, false, true]);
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
    expect(t.asks()).toBe("afterDamage? A:castTriggeredReactionSpell");
    t.take(A, SPELL);
    t.save(B, false);
    t.damage([5, 6]);
    expect(t.asks()).toBe("opportunityAttack? C:opportunityAttack");
    t.take(C, OA);
    t.roll(18);
    t.damage([5]);
    expect(t.asks()).toBe("nothing");
    expect([
      t.hp(A),
      t.hp(B),
      slotsSpent(t, A),
      t.creature(A).reactionAvailable,
      t.creature(C).reactionAvailable,
    ]).toEqual([14, 0, 1, false, false]);
    expect(Number(t.creature(A).movementSpentFeet)).toBe(10);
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
    expect(t.asks()).toBe("attackHit? A:castTriggeredReactionSpell");
    t.take(A, SPELL);
    expect(t.asks()).toBe("opportunityAttack? C:opportunityAttack");
    t.take(C, OA);
    t.roll(14);
    expect(t.asks()).toBe("nothing");
    expect([t.hp(A), slotsSpent(t, A)]).toEqual([30, 1]);
    // One slot was expended on this turn, so no spell is left that takes one.
    expect(Number(t.creature(A).movementSpentFeet)).toBe(10);
  });

  test("M4 an Opportunity Attack that breaks Shield of Faith lets the second one hit Armor Class 10", () => {
    const t = battleOf(
      saved,
      person(A, 30, 40, spells(["shield_of_faith"])),
      person(B, 20, 20, longsword),
      person(C, 10, 20, longsword),
    );
    const act = t.acts().find((a) => a.subject.tag === "bonusActionSpell");
    if (act === undefined) throw new Error("no act");
    t.begin(act.subject);
    t.spellTarget(A, A);
    expect(t.asks()).toBe("nothing");
    t.walk(A, 10, B, C);
    t.take(B, OA);
    t.roll(12);
    t.damage([5]);
    expect(t.asks()).toBe("concentrationSavingThrow");
    t.keepsConcentration(false);
    expect(t.asks()).toBe("opportunityAttack? C:opportunityAttack");
    t.take(C, OA);
    t.roll(10);
    expect(t.asks()).toBe("rolledDice");
    t.damage([5]);
    expect([t.asks(), t.hp(A)]).toEqual(["nothing", 24]);
    expect(Number(t.creature(A).movementSpentFeet)).toBe(10);
  });

  test("M5 a lost Haste stops the walk it paid for", () => {
    const t = battleOf(
      saved,
      person(A, 30, 40, spells(["haste"], 3)),
      person(B, 20, 20, longsword),
      person(C, 10, 20, longsword),
    );
    t.begin(spellAct({ session: t.session(), spellId: "haste" }).subject);
    t.spellTarget(A, A);
    expect(t.asks()).toBe("nothing");
    t.walk(A, 50, B, C);
    t.take(B, OA);
    t.roll(18);
    t.damage([5]);
    t.keepsConcentration(false);
    expect(t.asks()).toBe("opportunityAttack? C:opportunityAttack");
    t.pass(C);
    expect(t.asks()).toBe("nothing");
    expect(Number(t.creature(A).movementSpentFeet)).toBe(0);
    t.endTurn(A);
    expect(t.asks()).toBe("nothing");
  });

  // equipment.md:108 "you can reduce its Speed by 10 feet until the start of
  // your next turn"; playing-the-game.md:939 "you can move a distance equal to
  // your Speed or less"; ASSUMPTIONS A190: a creature that the attack slows "so
  // that it can't follow its route stays where it is".
  test.each([
    [30, 0],
    [20, 20],
  ])(
    "M6 Slow leaves a Speed of 20: a walk of %i feet spends %i",
    (feet, spent) => {
      const t = battleOf(saved, person(A, 30, 40), person(B, 20, 20, slowClub));
      t.walk(A, feet, B);
      t.take(B, OA);
      t.roll(18);
      t.damage([3]);
      const { holeId } = t.hole("triggeredUseDecision");
      t.answer({ kind: "triggeredUseDecision", holeId, value: "use" });
      expect([t.asks(), t.hp(A)]).toEqual(["nothing", 34]);
      expect(Number(t.creature(A).movementSpentFeet)).toBe(spent);
    },
  );

  const readyMove = (t: ReturnType<typeof battleOf>) => {
    t.begin({ tag: "action", actorId: B, action: "ready" });
    const hole = t.hole("readyDeclaration");
    t.answer({
      kind: "readyDeclaration",
      holeId: hole.holeId,
      value: {
        trigger: readyTriggerDescription("A steps next to me"),
        response: { kind: "movement" },
      },
    });
    t.endTurn(B);
  };
  const flees = (t: ReturnType<typeof battleOf>) => {
    t.begin({
      tag: "runtimeCommand",
      actorId: A,
      command: "reportReadyTrigger",
      readiedActorId: B,
    });
    expect(t.asks()).toBe("reportedReadyTrigger? B:releaseReadiedMovement");
    t.take(B, "releaseReadiedMovement", {
      fills: (holes) =>
        holes.flatMap((h) =>
          h.kind === "movement"
            ? [
                movementFill(h, {
                  distanceFeet: 30,
                  provokedOpportunityAttacks: [
                    { reactorId: A, distanceFeet: movementFeet(5) },
                  ],
                }),
              ]
            : [],
        ),
    });
  };
  test.each([
    [20, 12, 30],
    [8, 0, 30],
  ])(
    "M7 a readied step away is attacked by the creature whose turn it is (%i HP)",
    (hitPoints, left) => {
      const t = battleOf(
        saved,
        person(B, 40, hitPoints),
        person(A, 30, 40, longsword),
      );
      readyMove(t);
      t.walk(A, 10);
      flees(t);
      if (t.asks() === "movement")
        t.answer(
          movementFill(t.hole("movement"), {
            distanceFeet: 30,
            provokedOpportunityAttacks: [
              { reactorId: A, distanceFeet: movementFeet(5) },
            ],
          }),
        );
      expect(t.asks()).toBe("opportunityAttack? A:opportunityAttack");
      t.take(A, OA);
      t.roll(18);
      t.damage([5]);
      if (left === 0) t.ordinaryDamage();
      expect([
        t.asks(),
        t.hp(B),
        t.creature(A).reactionAvailable,
        t.creature(B).reactionAvailable,
      ]).toEqual(["nothing", left, false, false]);
      expect(t.state().readiedResponses.size).toBe(0);
      // A's turn goes on: its action and 20 feet are left.
      t.walk(A, 20);
      expect(t.asks()).toBe("nothing");
      t.attack(A, "Longsword", B, 18);
    },
  );
});
