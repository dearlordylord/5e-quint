// Rules that the battle breaks where a Surface record says too little. The
// rules, the causes and the places to repair are in
// docs/design/battle-execution/experiments/counterexamples/surface-ambiguity/README.md.
// `test.fails` turns red itself once the rule holds: then drop the `.fails`.
// The scenes that must pass in the same set-up are plain tests beside them and
// in hunt-surface-ambiguity-lawful.test.ts.
import { describe, expect, test } from "vitest";
import {
  abilityCheckFill,
  battleId,
  deathSavingThrowFill,
  hidePrerequisites,
  startBattleSessionRight,
} from "./battle-runtime.test-support.ts";
import {
  A,
  B,
  C,
  battleOf,
  huntTable,
  longsword,
  person,
  type Traits,
} from "./hunt-reactions-table.test-support.ts";
import {
  ASKED,
  NOT_ASKED,
  asksAboutSight,
  attacks,
  castAt,
  casting,
  casts,
  pickRefusal,
  sightBattle,
  targetHole,
  withRollMode,
} from "./hunt-surface-ambiguity-table.test-support.ts";
import { battleActSpellPresentation } from "./index.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const UNSEEN = ["target Invisible", "caster Blinded"] as const;
const each = (spellIds: readonly string[]) =>
  spellIds.flatMap((spellId) => UNSEEN.map((how) => [spellId, how] as const));

// rules-glossary.md:994, Invisible: "You aren't affected by any effect that
// requires its target to be seen unless the effect's creator can somehow see
// you." rules-glossary.md, Blinded: "You can't see".
describe("a target that the caster can't see", () => {
  // Vicious Mockery needs a target that its caster sees or hears. Surface has no
  // word for that, so nothing says it to the table.
  test.fails.each(each(NOT_ASKED))(
    "RED %s, %s: not offered, or the table is asked",
    (spellId, how) => {
      const t = sightBattle(spellId, how);
      t.cast(spellId);
      const hole = targetHole(t);
      expect(!hole.choices.includes(B) || asksAboutSight(hole)).toBe(true);
    },
  );

  // Nothing but the battle's own state is needed to know these two. More of them
  // stands in spell-target-sight.test.ts.
  test.each(each(ASKED))("%s, %s: not offered", (spellId, how) => {
    const targets = sightBattle(spellId, how)
      .acts()
      .filter((act) => {
        const { subject } = act;
        return (
          (subject.tag === "actionSpell" ||
            subject.tag === "bonusActionSpell") &&
          subject.mode.tag === "cast" &&
          battleActSpellPresentation(act)?.invocation.spellId === spellId
        );
      })
      .flatMap(({ initialHoles }) => initialHoles)
      .flatMap((hole) =>
        "choices" in hole && "spellTargetSpatialFactRequest" in hole
          ? hole.choices
          : [],
      );
    expect(targets).not.toContain(B);
    // Animal Friendship has no other Beast here.
    expect(targets.length > 0).toBe(
      how === "target Invisible" && spellId !== "animal_friendship",
    );
  });

  // spells.md:3216 "Choose a Humanoid that you can see within range."
  test("Hold Person paralyzes nobody whom its caster can't see", () => {
    const t = sightBattle("hold_person", "target Invisible");
    expect(() => castAt(t, A, "hold_person", B)).toThrow("can't see B");
    expect(t.creature(B).activeEffects).not.toContainEqual(
      expect.objectContaining({ conditions: ["paralyzed"] }),
    );
  });

  // spells.md:3943 "to an unoccupied space you can see" and spells.md:3119
  // "that you can see within range". Both records say so.
  describe.each(["misty_step", "heat_metal"] as const)("%s", (spellId) => {
    test("goes through for a caster that sees", () => {
      expect(pickRefusal(spellId, "plain")).toBeNull();
    });
    test("isn't offered to a Blinded caster", () => {
      expect(() => pickRefusal(spellId, "caster Blinded")).toThrow(
        `${spellId} is not offered.`,
      );
    });
  });

  // spells.md:3242 "to a new creature you can see within range"
  describe("Hunter's Mark moves on", () => {
    const moved = (hidden: boolean) => {
      const t = battleOf(
        false,
        person(C, 40, 40, casts(["invisibility"], 2)),
        person(A, 30, 40, { ...casts(["hunters_mark"]), ...longsword }),
        person(B, 20, 5, { maxHp: 40 }),
      );
      if (hidden) castAt(t, C, "invisibility", C);
      t.endTurn(C);
      castAt(t, A, "hunters_mark", B);
      attacks(t, A, "Longsword", B, "hits");
      t.endTurn(A);
      if (t.asks() === "deathSavingThrow")
        t.answer(deathSavingThrowFill(t.hole("deathSavingThrow"), 10));
      t.endTurn(B);
      t.endTurn(C);
      t.cast("hunters_mark");
      return targetHole(t);
    };
    test("to a creature in plain sight", () => {
      expect(moved(false).choices).toContain(C);
    });
    // Nobody else is left to mark, so the move isn't offered at all.
    test("not to an Invisible one", () => {
      expect(() => moved(true)).toThrow("hunters_mark is not offered.");
    });
  });
});

// spells.md:3863-3865 "While you have this knowledge, the target can't become
// hidden from you, and if it has the Invisible condition, it gains no benefit
// from that condition against you."
describe("Mind Spike after a failed save", () => {
  const spiked = (spike: boolean, target: Traits = {}) => {
    const t = huntTable(
      startBattleSessionRight({
        battleId: battleId("hunt"),
        combatants: [
          person(A, 40, 40, { ...casts(["mind_spike"], 2), ...longsword }),
          person(B, 30, 40, { ...longsword, ...target }),
        ],
        hidePrerequisites: hidePrerequisites([
          [B, { kind: "heavilyObscuredOutOfEnemyLineOfSight" }],
        ]),
      }),
      false,
    );
    if (spike) castAt(t, A, "mind_spike", B, { dice: [[1, 1, 1]] });
    t.endTurn(A);
    return t;
  };
  const vanished = (spike: boolean) => {
    const t = spiked(spike, casts(["invisibility"], 2));
    castAt(t, B, "invisibility", B);
    t.endTurn(B);
    return t;
  };
  const hidden = (spike: boolean) => {
    const t = spiked(spike);
    t.begin({ tag: "action", actorId: B, action: "hide" });
    t.answer(abilityCheckFill(t.hole("abilityCheck"), 18));
    t.endTurn(B);
    return t;
  };

  test("without it, being Invisible helps the target both ways", () => {
    const t = vanished(false);
    expect(attacks(t, A, "Longsword", B).mode).toBe("disadvantage");
    t.endTurn(A);
    expect(attacks(t, B, "Longsword", A).mode).toBe("advantage");
  });
  test.fails(
    "RED the caster attacks an Invisible target as if it weren't",
    () => {
      expect(attacks(vanished(true), A, "Longsword", B).mode).toBe("normal");
    },
  );
  test.fails(
    "RED the Invisible target has no Advantage against the caster",
    () => {
      const t = vanished(true);
      t.endTurn(A);
      expect(attacks(t, B, "Longsword", A).mode).toBe("normal");
    },
  );
  test("without it, the target can hide", () => {
    expect(attacks(hidden(false), A, "Longsword", B).mode).toBe("disadvantage");
  });
  test.fails("RED the target can't become hidden from the caster", () => {
    expect(attacks(hidden(true), A, "Longsword", B).mode).toBe("normal");
  });
});

// spells.md:4604 "all curses affecting one creature or object end"
describe("Remove Curse", () => {
  const cursed = () => {
    const t = battleOf(
      false,
      person(A, 40, 40, casts(["hex"])),
      person(B, 30, 40, casts(["dispel_magic", "remove_curse"], 3)),
    );
    castAt(t, A, "hex", B);
    t.endTurn(A);
    return t;
  };
  test("Dispel Magic is offered in the same place", () => {
    expect(cursed().offeredSpells()).toContain("dispel_magic");
  });
  test.fails("RED it is offered to a creature under a Hex", () => {
    expect(cursed().offeredSpells()).toContain("remove_curse");
  });
});

// No published record says this. An author's own record can: Surface accepts it.
describe("a Guiding Bolt whose record gives the creature's own attacks Advantage", () => {
  const struck = (affects: "self_roll" | "rolls_against_self") => {
    const t = battleOf(
      false,
      person(
        A,
        40,
        40,
        casting(withRollMode(spellRecord("guiding_bolt"), affects)),
      ),
      person(B, 30, 40, longsword),
    );
    castAt(t, A, "guiding_bolt", B, { dice: [[1, 1, 1, 1]] });
    t.endTurn(A);
    return attacks(t, B, "Longsword", A).mode;
  };
  test("the attacks against it: its own are normal", () => {
    expect(struck("rolls_against_self")).toBe("normal");
  });
  test.fails("RED its own attacks: the first has Advantage", () => {
    expect(struck("self_roll")).toBe("advantage");
  });
});
