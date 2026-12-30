// Each ray and each beam is an attack of its own, so a Reaction to its damage
// comes before the next one is rolled.
// playing-the-game.md:697: "a Reaction takes place immediately after its trigger
// unless the Reaction's description says otherwise."
// ASSUMPTIONS.md A190: the rays that are left still strike the targets named for
// them, though a Reaction drops their caster to 0 Hit Points or kills it.
import { describe, expect, test } from "vitest";
import { restoreBattleRuntimeContinuation } from "./battle-runtime-transaction.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
} from "./battle-runtime.test-support.ts";
import {
  battleActSpellPresentation,
  type BattleFill,
  type BattleHole,
} from "./index.ts";
import {
  castThroughReactions,
  nobodyReacts,
  savedCast,
  type SavedCast,
} from "./spell-cast-reactions.test-support.ts";
import {
  damageTypeChoiceFill,
  spellTargetFill,
  summonedCreaturePlacementFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  A,
  B,
  C,
  D,
  battleOf,
  damageFacts,
  person,
  PLAYS,
  slotsSpent,
  spells,
  type HuntTable,
} from "./hunt-reactions-table.test-support.ts";

const SPELL = "castTriggeredReactionSpell";
const HELD = "releaseReadiedSpell";
const rebuke = spells(["hellish_rebuke"]);

const caster = (hitPoints: number, maxHp = hitPoints) =>
  person(A, 30, hitPoints, { ...spells(["scorching_ray"], 2), maxHp });
const aims = (t: HuntTable, ...targets: readonly (typeof A)[]) => {
  t.cast("scorching_ray");
  for (const id of targets) t.spellTarget(A, id);
};
/** A ray that hits Armor Class 10 for 6. */
const strikes = (t: HuntTable) => {
  t.roll(14);
  t.damage([3, 3]);
};
/** The creature's Rebuke deals 20 to the caster. */
const rebukes = (t: HuntTable, id: typeof A) => {
  t.take(id, SPELL);
  t.save(A);
  t.damage([10, 10]);
};
const offered = (id: typeof A) => `afterDamage? ${id}:${SPELL}`;

describe.each(PLAYS)("%s", (_play, saved) => {
  test.each([
    ["hurts the caster", 40, 40, 20],
    ["drops the caster", 20, 30, 0],
    ["kills the caster", 10, 10, 0],
  ])(
    "a Rebuke after the first ray that %s, and the other rays",
    (_what, hitPoints, maxHp, left) => {
      const t = battleOf(
        saved,
        caster(hitPoints, maxHp),
        person(B, 20, 40, rebuke),
      );
      aims(t, B, B, B);
      strikes(t);
      expect([t.asks(), t.hp(B)]).toEqual([offered(B), 34]);
      rebukes(t, B);
      expect([t.asks(), t.hp(A)]).toEqual(["attackRoll", left]);
      strikes(t);
      strikes(t);
      expect([t.asks(), t.hp(A), t.hp(B)]).toEqual(["nothing", left, 22]);
      expect([slotsSpent(t, A), slotsSpent(t, B)]).toEqual([1, 1]);
      expect(t.state().interruptStack).toEqual([]);
    },
  );

  test("each creature that a ray hurts is asked before the next ray", () => {
    const t = battleOf(
      saved,
      caster(90),
      person(B, 20, 40, rebuke),
      person(C, 10, 40, rebuke),
    );
    aims(t, B, C, B);
    strikes(t);
    expect(t.asks()).toBe(offered(B));
    t.pass(B);
    strikes(t);
    expect(t.asks()).toBe(offered(C));
    rebukes(t, C);
    strikes(t);
    // Passed over once, B may still answer the third ray.
    expect(t.asks()).toBe(offered(B));
    rebukes(t, B);
    expect([t.asks(), t.hp(A), t.hp(B), t.hp(C)]).toEqual([
      "nothing",
      50,
      28,
      34,
    ]);
  });

  test("Shield against the second ray, after a Rebuke to the first", () => {
    const t = battleOf(
      saved,
      caster(90),
      person(B, 20, 40, rebuke),
      person(C, 10, 40, spells(["shield"])),
    );
    aims(t, B, C, C);
    strikes(t);
    rebukes(t, B);
    t.roll(14);
    expect(t.asks()).toBe(`attackHit? C:${SPELL}`);
    t.take(C, SPELL);
    t.roll(14);
    expect([t.asks(), t.hp(A), t.hp(C)]).toEqual(["nothing", 70, 40]);
    expect([A, B, C].map((id) => slotsSpent(t, id))).toEqual([1, 1, 1]);
  });

  test("a creature that rebuked the first ray has no Shield for the second", () => {
    const t = battleOf(
      saved,
      caster(90),
      person(B, 20, 40, spells(["hellish_rebuke", "shield"])),
    );
    aims(t, B, B, B);
    t.roll(14);
    t.pass(B);
    t.damage([3, 3]);
    rebukes(t, B);
    t.roll(14);
    expect(t.asks()).toBe("rolledDice");
  });

  test("a readied Fire Bolt is released after the first ray", () => {
    const t = battleOf(
      saved,
      person(C, 40, 40, spells([], 1, ["fire_bolt"])),
      caster(40),
      person(B, 20, 40),
    );
    t.cast("fire_bolt", "ready", "afterDamage");
    t.endTurn(C);
    aims(t, B, B, B);
    strikes(t);
    expect(t.asks()).toBe(`afterDamage? C:${HELD}`);
    t.take(C, HELD);
    t.spellTarget(C, A);
    t.roll(18);
    t.damage([10]);
    expect([t.asks(), t.hp(A)]).toEqual(["attackRoll", 30]);
    strikes(t);
    strikes(t);
    expect([t.asks(), t.hp(B)]).toEqual(["nothing", 22]);
  });

  test("Eldritch Blast at level 5: a Rebuke that breaks Hex, before the second beam", () => {
    const t = battleOf(
      saved,
      person(A, 30, 60, {
        ...spells(["hex"], 1, ["eldritch_blast"]),
        classLevels: [{ className: "wizard", level: 5 }],
      }),
      person(B, 20, 40, rebuke),
    );
    t.cast("hex");
    t.spellTarget(A, B);
    const ability = t.hole("abilityChoice");
    t.answer({ kind: ability.kind, holeId: ability.holeId, value: "str" });
    t.cast("eldritch_blast");
    t.spellTarget(A, B);
    t.spellTarget(A, B);
    t.roll(14);
    // Hex's 1d6 comes with the first beam's 1d10.
    t.damage([5], [2]);
    expect([t.asks(), t.hp(B)]).toEqual([offered(B), 33]);
    t.take(B, SPELL);
    t.save(A);
    t.damage([10, 10]);
    t.keepsConcentration(false);
    t.roll(14);
    expect(t.hole("rolledDice")).not.toHaveProperty("spellTargetDamageRiders");
    t.damage([5]);
    expect([t.asks(), t.hp(A), t.hp(B)]).toEqual(["nothing", 40, 28]);
  });

  test("a caster on the ground after the Rebuke has Disadvantage on the rays left", () => {
    const t = battleOf(saved, caster(20, 30), person(B, 20, 40, rebuke));
    aims(t, B, B, B);
    strikes(t);
    rebukes(t, B);
    // rules-glossary.md:1507: Unconscious, so Prone.
    expect(t.hole("attackRoll").rollMode).toBe("disadvantage");
  });

  test("the caster of the rays has no slot left to answer with", () => {
    const t = battleOf(
      saved,
      person(A, 30, 60, spells(["scorching_ray", "hellish_rebuke"], 2)),
      person(B, 20, 40, rebuke),
    );
    aims(t, B, B, B);
    strikes(t);
    rebukes(t, B);
    expect(t.asks()).toBe("attackRoll");
  });

  // spells.md:2316: "The steed disappears if it drops to 0 Hit Points or if you
  // die." ASSUMPTIONS.md A180: the ray aimed at it is lost without a roll.
  test("a ray at a steed that is gone is lost, and the next one goes on", () => {
    const t = battleOf(
      saved,
      person(C, 40, 3, spells(["find_steed"], 2)),
      caster(90),
      person(B, 20, 40, spells(["hellish_rebuke", "shield"])),
    );
    t.cast("find_steed");
    t.answer(
      summonedCreaturePlacementFill(t.hole("summonedCreaturePlacement"), {
        combatantId: D,
      }),
    );
    t.endTurn(C);
    t.endTurn(D);
    aims(t, C, D, B);
    strikes(t);
    t.roll(14);
    expect(t.asks()).toBe(`attackHit? B:${SPELL}`);
    t.pass(B);
    t.damage([3, 3]);
    expect(t.asks()).toBe(offered(B));
    rebukes(t, B);
    expect([t.asks(), t.hp(A), t.hp(B)]).toEqual(["nothing", 70, 34]);
    expect(t.state().combatants.has(D)).toBe(false);
  });

  /** Chromatic Orb hits B with these d8s; two alike make it leap. */
  const orbHits = (...d8s: readonly number[]) => {
    const t = battleOf(
      saved,
      person(A, 30, 40, spells(["chromatic_orb"])),
      person(B, 20, 40, rebuke),
      person(C, 10, 40),
    );
    t.cast("chromatic_orb");
    t.answer(damageTypeChoiceFill(t.hole("damageTypeChoice"), "fire"));
    t.spellTarget(A, B);
    t.roll(14);
    t.damage(d8s);
    return t;
  };

  test("control: an orb that doesn't leap asks its target at once", () => {
    expect(orbHits(1, 2, 3).asks()).toBe(offered(B));
  });

  // Repaired on the branch core/1659-damage-reaction (issue 1659).
  test.fails("a Rebuke comes before Chromatic Orb leaps", () => {
    expect(orbHits(1, 1, 3).asks()).toBe(offered(B));
  });
});

// The saved battle holds which ray it stopped after, and that ray's damage.
describe("a saved window between two rays", () => {
  /** Every pause of four rays from a level 3 slot, two at B and two at C. */
  const pauses = (hits: readonly boolean[]): readonly SavedCast[] => {
    const t = battleOf(
      false,
      person(A, 30, 90, spells(["scorching_ray"], 3)),
      person(B, 20, 60, rebuke),
      person(C, 10, 60, rebuke),
    );
    const act = t
      .acts()
      .find(
        (candidate) =>
          candidate.subject.tag === "actionSpell" &&
          candidate.subject.mode.tag === "cast" &&
          battleActSpellPresentation(candidate)?.invocation.spellId ===
            "scorching_ray",
      );
    if (act === undefined) throw new Error("Expected Scorching Ray.");
    const targets = [B, B, C, C];
    let aimed = 0;
    let rolled = 0;
    let dealt = 0;
    const answer = (hole: BattleHole): BattleFill => {
      if (hole.kind === "targetChoice") {
        const fill = spellTargetFill(hole, "", A, targets[aimed++] ?? B);
        return {
          ...fill,
          spatialFacts: [...(fill.spatialFacts ?? []), ...damageFacts(hole)],
        };
      }
      if (hole.kind === "attackRoll")
        return attackRollFill(hole, {
          total: hits[rolled++] === true ? 14 : 5,
          naturalD20: 5,
        });
      if (hole.kind === "rolledDice")
        return damageRollFillWithGroups(hole, [[3, ++dealt]]);
      throw new Error(`Unexpected question: ${hole.kind}.`);
    };
    const saved: SavedCast[] = [];
    castThroughReactions({
      session: t.session(),
      subject: act.subject,
      answer,
      decide: nobodyReacts,
      reopen: (pending) => {
        saved.push(savedCast(pending));
        return pending;
      },
    });
    return saved;
  };
  /** The saved damage windows between two rays, in order. */
  const windowsIn = (saved: readonly SavedCast[]) =>
    saved.flatMap((archive) =>
      archive.sessions
        .flatMap(({ state }) => state.interruptStack)
        .flatMap((entry) => {
          if (
            entry.kind !== "interruptCheckpoint" ||
            entry.frame.trigger !== "afterDamage" ||
            entry.frame.continuation.kind !== "replay"
          )
            return [];
          const { spellAttackSequenceProgress: progress } =
            entry.frame.continuation;
          return progress === undefined
            ? []
            : [{ archive, frame: entry.frame, progress }];
        }),
    );
  const windowAt = (hits: readonly boolean[], partIndex: number) => {
    const found = windowsIn(pauses(hits)).find(
      ({ progress }) => progress.partIndex === partIndex,
    );
    if (found === undefined) throw new Error("Expected a damage window.");
    return found;
  };
  const ALL_HIT = [true, true, true, true];
  const SECOND_MISSES = [true, false, true, true];
  const REFUSED = {
    failure: "Saved damage Reaction does not match the attack just settled.",
  };

  test("opens as it was saved, after each ray that hit", () => {
    const windows = windowsIn(pauses(ALL_HIT));
    expect(windows.map(({ progress }) => progress.partIndex)).toEqual([
      1, 2, 3,
    ]);
    for (const { archive } of windows)
      expect(restoreBattleRuntimeContinuation(archive)).toHaveProperty(
        "success",
      );
    expect(
      windowsIn(pauses(SECOND_MISSES)).map(
        ({ progress }) => progress.partIndex,
      ),
    ).toEqual([1, 3]);
  });

  test("is refused as the window of a later ray", () => {
    const { archive, progress } = windowAt(ALL_HIT, 1);
    Object.assign(progress, { partIndex: 2 });
    expect(restoreBattleRuntimeContinuation(archive)).toMatchObject(REFUSED);
  });

  test("is refused as the window of a ray that missed", () => {
    const { archive, progress, frame } = windowAt(SECOND_MISSES, 3);
    const [first] = progress.afterDamageEvents;
    Object.assign(progress, { partIndex: 2, afterDamageEvents: [first] });
    Object.assign(frame, first);
    expect(restoreBattleRuntimeContinuation(archive)).toMatchObject(REFUSED);
  });

  test("is refused as the window of an earlier ray", () => {
    const { archive, progress, frame } = windowAt(ALL_HIT, 2);
    Object.assign(frame, progress.afterDamageEvents[0]);
    expect(restoreBattleRuntimeContinuation(archive)).toMatchObject(REFUSED);
  });

  test("is refused when only an earlier ray's damage is written", () => {
    const { archive, progress, frame } = windowAt(ALL_HIT, 2);
    const [first] = progress.afterDamageEvents;
    Object.assign(progress, { afterDamageEvents: [first] });
    Object.assign(frame, first);
    expect(restoreBattleRuntimeContinuation(archive)).toMatchObject(REFUSED);
  });

  test.each([
    ["no damage is written", { afterDamageEvents: [] }],
    [
      "no ray is recorded as damaging",
      {
        completedDamageLifecycleFillHoleIds: [],
      },
    ],
    ["it says that the next ray has hit", { hitWindowHandled: true }],
  ])("is refused when %s", (_what, forged) => {
    const { archive, progress } = windowAt(ALL_HIT, 1);
    Object.assign(progress, forged);
    expect(restoreBattleRuntimeContinuation(archive)).toMatchObject(REFUSED);
  });

  test("is refused when a ray at a creature that is there has no roll", () => {
    const { archive, frame } = windowAt(ALL_HIT, 2);
    if (frame.continuation.kind !== "replay") throw new Error("Expected rays.");
    const { continuation } = frame;
    const firstRoll = continuation.fills.find(
      ({ kind }) => kind === "attackRoll",
    );
    Object.assign(continuation, {
      fills: continuation.fills.filter((fill) => fill !== firstRoll),
    });
    expect(restoreBattleRuntimeContinuation(archive)).toMatchObject({
      failure:
        "Saved spell attack sequence progress skips an attack without an accepted roll.",
    });
  });

  test("is refused with another amount than the ray dealt", () => {
    const { archive, frame } = windowAt(ALL_HIT, 1);
    Object.assign(frame, { damageAmount: 1 });
    expect(restoreBattleRuntimeContinuation(archive)).toMatchObject(REFUSED);
  });
});
