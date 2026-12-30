// A Reaction to damage answers the creature that dealt it, so there is none to
// take once that creature is dead or gone.
// spells.md:3134, Hellish Rebuke: "The creature that damaged you is momentarily
// surrounded by green flames. It makes a Dexterity saving throw".
// classes.md, Retaliation: "one melee attack against that creature".
// ASSUMPTIONS.md A73: a dead creature "makes no rolls, saves, or choices"; A88:
// what a dead creature is the target of "is skipped (a dying creature at 0 Hit
// Points is still alive)".
import { describe, expect, test } from "vitest";
import { classLevel } from "@dnd/shared/types";
import {
  attackTargetFill,
  characterBattleFeatureInitForTest,
  supportedBattleUnitRef,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { summonedCreaturePlacementFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  A,
  B,
  C,
  D,
  battleOf,
  damageFacts,
  longsword,
  person,
  PLAYS,
  slotsSpent,
  spells,
  type HuntTable,
  type Traits,
} from "./hunt-reactions-table.test-support.ts";

const SPELL = "castTriggeredReactionSpell";
const HELD = "releaseReadiedSpell";
const RETALIATION = "retaliationAttack";
const rebuke = spells(["hellish_rebuke"]);
const fireBolt = spells([], 1, ["fire_bolt"]);

const berserker = (): Traits => {
  const unit = unitLibrary.requireUnit("barbarian_retaliation");
  return {
    ...longsword,
    classLevels: [{ className: "barbarian", level: 10 }],
    unitFeatures: [
      characterBattleFeatureInitForTest(unit, [
        { className: "barbarian", level: classLevel(10) },
      ]),
    ],
    characterUnitRefs: [supportedBattleUnitRef(unit)],
  };
};

/** A's Burning Hands deals 8 to each of them. */
const burns = (t: HuntTable, ...ids: readonly (typeof A)[]) => {
  t.cast("burning_hands");
  t.save(new Map(ids.map((id) => [id, false])), false, A);
  t.damage([3, 3, 2]);
};
/** The creature's Hellish Rebuke deals 20 to A, which fails the save. */
const rebukes = (t: HuntTable, id: typeof A) => {
  t.take(id, SPELL);
  t.save(A);
  t.damage([10, 10]);
};
const caster = (hitPoints: number, maxHp = hitPoints) =>
  person(A, 40, hitPoints, { ...spells(["burning_hands"]), maxHp });
const isDead = (t: HuntTable, id: typeof A) => {
  const { zeroHpLifecycle } = t.creature(id);
  return (
    zeroHpLifecycle.policy === "usesDeathSavingThrows" &&
    zeroHpLifecycle.deathSaves.tag === "dead"
  );
};
const untouched = (t: HuntTable, id: typeof A) => {
  expect(slotsSpent(t, id)).toBe(0);
  expect(t.creature(id).reactionAvailable).toBe(true);
};

describe.each(PLAYS)("%s", (_play, saved) => {
  test("the second Rebuke isn't offered at a caster that the first killed", () => {
    const t = battleOf(
      saved,
      caster(10),
      person(B, 30, 40, rebuke),
      person(C, 20, 40, rebuke),
    );
    burns(t, B, C);
    expect(t.asks()).toBe(`afterDamage? B:${SPELL}`);
    rebukes(t, B);
    expect(t.asks()).toBe("nothing");
    expect([isDead(t, A), t.hp(B), t.hp(C)]).toEqual([true, 32, 32]);
    untouched(t, C);
    // The turn of a creature that dies on it passes to the next one (A73).
    expect(currentActorId(t.state())).toBe(B);
  });

  test("control: the second one is offered, and kills, when the first passes", () => {
    const t = battleOf(
      saved,
      caster(10),
      person(B, 30, 40, rebuke),
      person(C, 20, 40, rebuke),
    );
    burns(t, B, C);
    t.pass(B);
    expect(t.asks()).toBe(`afterDamage? C:${SPELL}`);
    rebukes(t, C);
    expect([t.asks(), isDead(t, A), slotsSpent(t, C)]).toEqual([
      "nothing",
      true,
      1,
    ]);
    untouched(t, B);
  });

  test("control: a dying caster still burns", () => {
    const t = battleOf(
      saved,
      caster(20, 30),
      person(B, 30, 40, rebuke),
      person(C, 20, 40, rebuke),
    );
    burns(t, B, C);
    rebukes(t, B);
    expect([t.hp(A), isDead(t, A)]).toEqual([0, false]);
    expect(t.asks()).toBe(`afterDamage? C:${SPELL}`);
    rebukes(t, C);
    expect(t.asks()).toBe("nothing");
    expect(t.creature(A)).toMatchObject({
      hp: 0,
      zeroHpLifecycle: {
        deathSaves: { tag: "dying", deathSaves: { failures: 1 } },
      },
    });
    expect([slotsSpent(t, B), slotsSpent(t, C)]).toEqual([1, 1]);
  });

  test("the third of three isn't asked when the second kills", () => {
    const t = battleOf(
      saved,
      caster(20, 20),
      person(B, 30, 40, rebuke),
      person(C, 20, 40, rebuke),
      person(D, 10, 40, rebuke),
    );
    burns(t, B, C, D);
    t.pass(B);
    t.take(C, SPELL);
    t.save(A);
    t.damage([10, 10]);
    // 20 of 20: dying, so D may still answer.
    expect(t.asks()).toBe(`afterDamage? D:${SPELL}`);
    rebukes(t, D);
    expect([t.asks(), isDead(t, A)]).toEqual(["nothing", true]);
  });

  test("a readied Fire Bolt that kills the caster leaves no Rebuke either", () => {
    const t = battleOf(
      saved,
      person(B, 50, 40, fireBolt),
      caster(5),
      person(C, 20, 40, rebuke),
    );
    t.cast("fire_bolt", "ready", "afterDamage");
    t.endTurn(B);
    burns(t, B, C);
    t.keepsConcentration(true);
    t.take(B, HELD);
    t.spellTarget(B, A);
    t.roll(18);
    t.damage([10]);
    expect([t.asks(), isDead(t, A)]).toEqual(["nothing", true]);
    untouched(t, C);
  });

  test("a readied Fire Bolt is still released, at somebody else", () => {
    const t = battleOf(
      saved,
      person(C, 50, 40, fireBolt),
      caster(10),
      person(B, 30, 40, rebuke),
    );
    t.cast("fire_bolt", "ready", "afterDamage");
    t.endTurn(C);
    burns(t, B, C);
    t.keepsConcentration(true);
    // The held spell's trigger is the damage, whoever dealt it.
    t.pass(C);
    rebukes(t, B);
    expect([t.asks(), isDead(t, A)]).toEqual([`afterDamage? C:${HELD}`, true]);
    t.take(C, HELD);
    t.spellTarget(C, B);
    t.roll(18);
    t.damage([10]);
    expect([t.asks(), t.hp(B)]).toEqual(["nothing", 22]);
  });

  test("one window: a Fire Bolt released first takes the Rebuke beside it away", () => {
    const t = battleOf(
      saved,
      person(C, 50, 40, fireBolt),
      caster(5),
      person(B, 30, 40, rebuke),
    );
    t.cast("fire_bolt", "ready", "afterDamage");
    t.endTurn(C);
    burns(t, B);
    expect(t.asks()).toBe(`afterDamage? C:${HELD} B:${SPELL}`);
    t.take(C, HELD);
    t.spellTarget(C, A);
    t.roll(18);
    t.damage([10]);
    expect([t.asks(), isDead(t, A)]).toEqual(["nothing", true]);
    untouched(t, B);
  });

  // ASSUMPTIONS.md A190: what has begun goes on.
  test("a Rebuke already being cast goes on when its target dies", () => {
    const t = battleOf(
      saved,
      person(C, 50, 40, fireBolt),
      caster(5),
      person(B, 30, 40, rebuke),
    );
    t.cast("fire_bolt", "ready", "spellCast");
    t.endTurn(C);
    t.cast("burning_hands");
    t.pass(C);
    t.save(new Map([[B, false]]), false, A);
    t.damage([3, 3, 2]);
    t.take(B, SPELL);
    expect(t.asks()).toBe(`spellCast? C:${HELD}`);
    t.take(C, HELD);
    t.spellTarget(C, A);
    t.roll(18);
    t.damage([10]);
    expect(isDead(t, A)).toBe(true);
    t.save(A);
    t.damage([10, 10]);
    expect([t.asks(), slotsSpent(t, B)]).toEqual(["nothing", 1]);
  });

  // spells.md:2316: "The steed disappears if it drops to 0 Hit Points or if you
  // die."
  test("nobody rebukes a steed that disappeared with its rider", () => {
    const t = battleOf(
      saved,
      person(C, 50, 40, fireBolt),
      person(A, 40, 5, spells(["find_steed"], 2)),
      person(B, 30, 40, rebuke),
    );
    t.cast("fire_bolt", "ready", "afterDamage");
    t.endTurn(C);
    t.cast("find_steed");
    t.answer(
      summonedCreaturePlacementFill(t.hole("summonedCreaturePlacement"), {
        combatantId: D,
      }),
    );
    t.endTurn(A);
    const slam = t
      .acts()
      .find(
        ({ subject }) =>
          subject.tag === "action" && subject.action === "attack",
      );
    if (slam === undefined) throw new Error("Expected the steed's attack.");
    t.begin(slam.subject);
    const target = t.hole("targetChoice");
    t.answer(attackTargetFill(target, D, B, undefined, damageFacts(target)));
    t.roll(18);
    t.damage([4]);
    expect(t.asks()).toBe(`afterDamage? C:${HELD} B:${SPELL}`);
    t.take(C, HELD);
    t.spellTarget(C, A);
    t.roll(18);
    t.damage([10]);
    expect(t.asks()).toBe("nothing");
    untouched(t, B);
    expect(t.state().combatants.has(D)).toBe(false);
  });

  test("Retaliation isn't offered at the dead either", () => {
    const t = battleOf(
      saved,
      caster(10),
      person(B, 30, 40, rebuke),
      person(C, 20, 40, berserker()),
    );
    burns(t, B, C);
    rebukes(t, B);
    expect([t.asks(), isDead(t, A)]).toEqual(["nothing", true]);
    untouched(t, C);
  });

  test("control: Retaliation is offered at the living and at the dying", () => {
    const t = battleOf(
      saved,
      caster(20, 30),
      person(B, 30, 40, rebuke),
      person(C, 20, 40, berserker()),
    );
    burns(t, B, C);
    rebukes(t, B);
    expect([t.asks(), t.hp(A)]).toEqual([`afterDamage? C:${RETALIATION}`, 0]);
  });

  // rules-glossary.md:501 lets a Cone's creator stand in it.
  test("nobody rebukes a caster that its own spell killed", () => {
    const t = battleOf(saved, caster(4), person(B, 30, 40, rebuke));
    burns(t, A, B);
    expect([t.asks(), isDead(t, A), t.hp(B)]).toEqual(["nothing", true, 32]);
    untouched(t, B);
  });
});
