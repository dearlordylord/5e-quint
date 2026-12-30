// A readied response taken while a Reaction window asks somebody something.
// The expected play was written before the repair, from these sentences:
// playing-the-game.md:695 "When you take a Reaction, you can't take another one
// until the start of your next turn. If the reaction interrupts another
// creature's turn, that creature can continue its turn right after the Reaction."
// rules-glossary.md:1206 "When the trigger occurs, you can either take your
// Reaction right after the trigger finishes or ignore the trigger."
// playing-the-game.md:1100 "The attack occurs right before it leaves your reach."
// So the response is lawful as soon as its trigger is reported. It spends the
// Reaction that the open question was about, the question lapses for that
// creature, and what the window interrupted goes on.
import { classLevel, movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import {
  characterBattleFeatureInitForTest,
  cuttingWordsDamageOnlyUnit,
  cuttingWordsResource,
  hasCondition,
  shoveOutcomeFill,
  supportedBattleUnitRef,
  targetFill,
  uncannyDodgeUnit,
  unitLibrary,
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
  type Traits,
} from "./hunt-reactions-table.test-support.ts";
import { battleTablePositionId, type CombatantId } from "./identity.ts";

const OA = "opportunityAttack";
const SPELL = "castTriggeredReactionSpell";
const STEP = "releaseReadiedMovement";
const ATTACK = "releaseReadiedAttack";
const ACTION = "releaseReadiedAction";

const rogue: Traits = {
  classLevels: [{ className: "rogue", level: 5 }],
  unitFeatures: [
    characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
      { className: "rogue", level: classLevel(5) },
    ]),
  ],
  characterUnitRefs: [
    supportedBattleUnitRef(unitLibrary.requireUnit("rogue_uncanny_dodge")),
  ],
};

const cuttingWords = cuttingWordsDamageOnlyUnit();
const bard: Traits = {
  classLevels: [{ className: "bard", level: 3 }],
  resources: [cuttingWordsResource({ unit: cuttingWords })],
  characterUnitRefs: [
    { unit: cuttingWords, supportProfiles: ["reactionRollOrDamageReduction"] },
  ],
};

const PUSH = {
  kind: "pushAway",
  disposition: {
    kind: "pushed",
    distanceFeet: movementFeet(5),
    destinationId: battleTablePositionId("pushed-walker"),
    provokesOpportunityAttacks: false,
  },
} as const;

const readiesStep = (t: HuntTable, id: CombatantId) =>
  t.ready(id, ({ kind }) => kind === "movement");
const readiesAttack = (t: HuntTable, id: CombatantId) =>
  t.ready(id, ({ kind }) => kind === "attack");
const readiesAction = (t: HuntTable, id: CombatantId, action: string) =>
  t.ready(
    id,
    (response) =>
      response.kind === "action" &&
      response.subject.tag === "action" &&
      response.subject.action === action,
  );
const takesStep = (t: HuntTable, id: CombatantId) => {
  t.trigger(B, id);
  t.take(id, STEP);
  t.go(10);
};
/** The walk is over, the turn is still B's, and B can use the rest of it. */
const walkedAndGoesOn = (t: HuntTable, feet = 10) => {
  expect([t.asks(), t.feetSpent(B)]).toEqual(["nothing", feet]);
  t.walk(B, 5);
  expect([t.asks(), t.feetSpent(B)]).toEqual(["nothing", feet + 5]);
  t.endTurn(B);
  expect(t.asks()).toBe("nothing");
};

describe.each(PLAYS)("%s", (_play, saved) => {
  const walkPast = (
    walkerHitPoints: number,
    prepare: (t: HuntTable, id: CombatantId) => void,
  ) => {
    const t = battleOf(
      saved,
      person(C, 40, 20, longsword),
      person(D, 35, 20, longsword),
      person(B, 30, walkerHitPoints),
    );
    prepare(t, C);
    t.endTurn(C);
    prepare(t, D);
    t.endTurn(D);
    return t;
  };
  const walkPastC = (
    walkerHitPoints: number,
    prepare: (t: HuntTable) => void,
  ) => {
    const t = battleOf(
      saved,
      person(C, 40, 20, longsword),
      person(B, 30, walkerHitPoints),
    );
    prepare(t);
    t.endTurn(C);
    t.walk(B, 10, C);
    return t;
  };

  test.each([
    ["attacks", 12],
    ["passes", 20],
  ])("two are asked; one takes its step, the other %s", (what, hitPoints) => {
    const t = walkPast(20, (table, id) => {
      if (id === C) readiesStep(table, id);
    });
    t.walk(B, 10, C, D);
    expect(t.asks()).toBe(
      "opportunityAttack? C:opportunityAttack D:opportunityAttack",
    );
    takesStep(t, C);
    expect([t.asks(), t.feetSpent(B)]).toEqual([
      "opportunityAttack? D:opportunityAttack",
      0,
    ]);
    if (what === "passes") t.pass(D);
    else {
      t.take(D, OA);
      t.roll(18);
      t.damage([5]);
    }
    expect(t.hp(B)).toBe(hitPoints);
    walkedAndGoesOn(t);
  });

  test("two are asked, and both take their steps", () => {
    const t = walkPast(20, readiesStep);
    t.walk(B, 10, C, D);
    takesStep(t, C);
    takesStep(t, D);
    walkedAndGoesOn(t);
    expect(t.state().readiedResponses.size).toBe(0);
  });

  test("a readied attack hits the walker, who goes on", () => {
    const t = walkPastC(20, (table) => readiesAttack(table, C));
    t.trigger(B, C);
    t.take(C, ATTACK, { targetId: B });
    t.roll(18);
    t.damage([5]);
    expect(t.hp(B)).toBe(12);
    walkedAndGoesOn(t);
  });

  test("a readied attack drops the walker: no feet spent, and the turn ends", () => {
    const t = walkPastC(8, (table) => readiesAttack(table, C));
    t.trigger(B, C);
    t.take(C, ATTACK, { targetId: B });
    t.roll(18);
    t.damage([5]);
    t.ordinaryDamage();
    expect([t.asks(), t.hp(B), t.feetSpent(B)]).toEqual(["nothing", 0, 0]);
    t.endTurn(B);
    expect(t.asks()).toBe("nothing");
  });

  test("a bystander's readied attack drops the only creature that was asked", () => {
    const t = battleOf(
      saved,
      person(A, 50, 20, longsword),
      person(C, 40, 8, longsword),
      person(B, 30, 20),
    );
    readiesAttack(t, A);
    t.endTurn(A);
    t.endTurn(C);
    t.walk(B, 10, C);
    t.trigger(B, A);
    t.take(A, ATTACK, { targetId: C });
    t.roll(18);
    t.damage([5]);
    t.ordinaryDamage();
    expect(t.hp(C)).toBe(0);
    walkedAndGoesOn(t);
  });

  // docs/assumptions A160: a walker knocked Prone stays, and spends nothing.
  // A push leaves the walker on its feet, so A190 lets the walk go on.
  test.each([
    ["knocks the walker Prone", { kind: "prone" }, 0],
    ["pushes the walker away", PUSH, 10],
  ] as const)("a readied Shove that %s", (_what, failedEffect, feet) => {
    const t = walkPastC(20, (table) => readiesAction(table, C, "shove"));
    t.trigger(B, C);
    t.take(C, ACTION);
    t.answer(targetFill(t.hole("targetChoice"), B));
    t.answer(
      shoveOutcomeFill(t.hole("shoveOutcome"), {
        succeeded: false,
        withoutRoll: true,
        failedEffect,
      }),
    );
    expect([t.asks(), t.feetSpent(B)]).toEqual(["nothing", feet]);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, t.creature(B)),
        "prone",
      ),
    ).toBe(feet === 0);
    t.endTurn(B);
    expect(t.asks()).toBe("nothing");
  });

  test("a readied Dodge", () => {
    const t = walkPastC(20, (table) => readiesAction(table, C, "dodge"));
    t.trigger(B, C);
    t.take(C, ACTION);
    walkedAndGoesOn(t);
  });

  test.each([
    ["passes", 20],
    ["hits", 12],
  ])(
    "the step provokes the walker's own attack, which %s",
    (what, hitPoints) => {
      const t = battleOf(
        saved,
        person(C, 40, 20, longsword),
        person(B, 30, 20, longsword),
      );
      readiesStep(t, C);
      t.endTurn(C);
      t.walk(B, 10, C);
      t.trigger(B, C);
      t.take(C, STEP);
      t.go(10, B);
      expect(t.asks()).toBe("opportunityAttack? B:opportunityAttack");
      if (what === "passes") t.pass(B);
      else {
        t.take(B, OA);
        t.roll(18);
        t.damage([5]);
      }
      expect(t.hp(C)).toBe(hitPoints);
      walkedAndGoesOn(t);
    },
  );

  test("the step is declined, and the Opportunity Attack is then passed", () => {
    const t = walkPastC(20, (table) => readiesStep(table, C));
    t.trigger(B, C);
    t.pass(C);
    expect(t.asks()).toBe("opportunityAttack? C:opportunityAttack");
    t.pass(C);
    walkedAndGoesOn(t);
  });

  test("the Opportunity Attack is passed first, and the step comes after the walk", () => {
    const t = walkPastC(20, (table) => readiesStep(table, C));
    t.pass(C);
    expect([t.asks(), t.feetSpent(B)]).toEqual(["nothing", 10]);
    takesStep(t, C);
    walkedAndGoesOn(t);
  });

  test("the Opportunity Attack is taken first, and no Reaction is left for the step", () => {
    const t = walkPastC(20, (table) => readiesStep(table, C));
    t.take(C, OA);
    t.roll(5);
    expect(
      t
        .acts()
        .filter(
          ({ subject }) =>
            subject.tag === "runtimeCommand" &&
            subject.command === "reportReadyTrigger",
        ),
    ).toEqual([]);
    walkedAndGoesOn(t);
  });

  const struck = (traits: Traits, prepare: (t: HuntTable) => void) => {
    const t = battleOf(
      saved,
      person(B, 40, 20, traits),
      person(A, 30, 20, longsword),
    );
    prepare(t);
    t.endTurn(B);
    t.attack(A, "Longsword", B, 18);
    t.damage([5]);
    t.trigger(A, B);
    return t;
  };

  test("at Hellish Rebuke's question the step is declined, and the Rebuke is cast", () => {
    const t = struck(spells(["hellish_rebuke"]), (table) =>
      readiesStep(table, B),
    );
    t.pass(B);
    t.take(B, SPELL);
    t.save(A);
    t.damage([5, 5]);
    expect([t.asks(), t.hp(A), t.hp(B), slotsSpent(t, B)]).toEqual([
      "nothing",
      10,
      12,
      1,
    ]);
    t.endTurn(A);
    expect(t.asks()).toBe("nothing");
  });

  test("at Hellish Rebuke's question a readied attack drops the attacker", () => {
    const t = battleOf(
      saved,
      person(B, 40, 20, { ...spells(["hellish_rebuke"]), ...longsword }),
      person(A, 30, 8, longsword),
    );
    readiesAttack(t, B);
    t.endTurn(B);
    t.attack(A, "Longsword", B, 18);
    t.damage([5]);
    t.trigger(A, B);
    t.take(B, ATTACK, { targetId: A });
    t.roll(18);
    t.damage([5]);
    t.ordinaryDamage();
    expect([t.asks(), t.hp(A), t.hp(B), slotsSpent(t, B)]).toEqual([
      "nothing",
      0,
      12,
      0,
    ]);
    t.endTurn(A);
    expect(t.asks()).toBe("nothing");
  });

  test("at Uncanny Dodge's question the step is taken, and the damage is whole", () => {
    const t = battleOf(
      saved,
      person(B, 40, 20, rogue),
      person(A, 30, 20, longsword),
    );
    readiesStep(t, B);
    t.endTurn(B);
    t.attack(A, "Longsword", B, 18);
    t.trigger(A, B);
    t.take(B, STEP);
    t.go(10);
    t.damage([5]);
    expect([t.asks(), t.hp(B)]).toEqual(["nothing", 12]);
    expect(t.creature(B).reactionAvailable).toBe(false);
    t.endTurn(A);
    expect(t.asks()).toBe("nothing");
  });

  test("at Cutting Words' question the Bard takes its step, and the damage is whole", () => {
    const t = battleOf(
      saved,
      person(C, 40, 20, bard),
      person(A, 30, 20, longsword),
      person(B, 20, 20),
    );
    readiesStep(t, C);
    t.endTurn(C);
    t.attack(A, "Longsword", B, 18);
    t.damage([5]);
    expect(t.asks()).toBe("attackDamage? C:damageRollReduction");
    t.trigger(A, C);
    t.take(C, STEP);
    t.go(10);
    expect([t.asks(), t.hp(B)]).toEqual(["nothing", 12]);
    expect(t.creature(C).reactionAvailable).toBe(false);
    t.endTurn(A);
    expect(t.asks()).toBe("nothing");
  });
});
