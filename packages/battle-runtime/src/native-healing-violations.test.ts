// Where the native Battle Runtime breaks a rule of healing, dying or turn
// boundaries at levels 1 to 5. Each red test stands beside a control that
// passes. The record is docs/design/battle-execution/experiments/
// counterexamples/native-healing-movement/README.md.
import { describe, expect, test } from "vitest";
import {
  aim,
  battle,
  caster,
  dice,
  drop,
  foe,
  hero,
  orc,
  reacts,
  roll,
  save,
  second,
  wizard,
} from "./native-healing.test-support.ts";

// playing-the-game.md:1205: "with a melee attack, you can instead reduce the
// creature to 1 Hit Point", and :1088: "A few spells also involve melee attacks."
describe("knocking a creature out", () => {
  const drops = (cantrip: "chill_touch" | "shocking_grasp" | "fire_bolt") => {
    const at = battle([
      hero({
        id: wizard,
        initiative: 20,
        className: "wizard",
        cantrips: ["chill_touch", "shocking_grasp", "fire_bolt"],
        spells: [],
      }),
      hero({ id: orc, initiative: 10, hp: 4, maxHp: 20 }),
    ]);
    at.cast(cantrip, aim(orc), roll(15), dice([7]), drop("knockOut"));
    return at;
  };
  test.each(["chill_touch", "shocking_grasp"] as const)(
    "%s is a melee spell attack, so its Wizard may spare the Orc",
    (cantrip) => {
      expect(drops(cantrip).hp(orc)).toBe(1);
    },
  );
  test("control: a ranged spell attack offers no such choice", () => {
    expect(() => drops("fire_bolt")).toThrow(
      /Never asked: attackDamageDisposition/,
    );
  });
});

// rules-glossary.md:1297: "the person at the game table [...] whose turn it is
// decides the order in which those things happen."
describe("Acid Arrow and Sleep's second save at the end of one turn", () => {
  /** The Orc's turn: Incapacitated by Sleep, with acid still to come. */
  const sleeper = (withAcid: boolean) => {
    const at = battle([
      hero({
        id: second,
        initiative: 20,
        className: "wizard",
        level: 3,
        spells: ["acid_arrow"],
        slots: [
          [1, 4],
          [2, 2],
        ],
      }),
      hero({
        id: wizard,
        initiative: 15,
        className: "wizard",
        spells: ["sleep"],
      }),
      hero({ id: orc, initiative: 10, maxHp: 30, weapon: "weapon_longsword" }),
    ]);
    if (withAcid) at.cast("acid_arrow", aim(orc), roll(15), dice([1, 1, 1, 1]));
    at.endTurn();
    at.cast("sleep", save(orc, false));
    at.endTurn();
    expect(at.conditions(orc)).toEqual(["incapacitated"]);
    at.asked();
    return at;
  };

  test("the Orc's player is asked which comes first", () => {
    const at = sleeper(true);
    expect(() => at.endTurn()).toThrow(/Unanswered/);
    expect(at.asked()).toEqual(["endTurnOccurrenceOrder"]);
  });

  test("control: without the acid only the save is asked, and it puts the Orc to sleep", () => {
    const at = sleeper(false);
    at.endTurn(save(orc, false));
    expect(at.asked()).toEqual(["savingThrowOutcome"]);
    expect(at.conditions(orc)).toEqual([
      "incapacitated",
      "prone",
      "unconscious",
    ]);
  });
});

// rules-glossary.md:1206: "you can either take your Reaction right after the
// trigger finishes". Issue #1223 names this gap from reading the code.
describe("Ray of Frost readied for when the Orc takes damage", () => {
  const orcInAcid = (readied: "before the arrow" | "after the arrow") => {
    const at = battle([
      caster(
        foe,
        readied === "before the arrow" ? 30 : 15,
        "wizard",
        [],
        ["ray_of_frost"],
      ),
      caster(second, 20, "wizard", ["acid_arrow"]),
      hero({ id: orc, initiative: 10, maxHp: 30 }),
    ]);
    const release = [reacts(foe), aim(orc), roll(15), dice([5])];
    const arrow = [aim(orc), roll(15), dice([1, 1, 1, 1])];
    if (readied === "before the arrow") {
      at.readies("ray_of_frost");
      at.endTurn();
      at.cast("acid_arrow", ...arrow, ...release);
    } else {
      at.cast("acid_arrow", ...arrow);
      at.endTurn();
      at.readies("ray_of_frost");
      at.endTurn();
      // The Orc's turn ends with 1 + 2 more Acid damage.
      at.endTurn(dice([1, 2]), ...release);
    }
    return at.hp(orc);
  };
  test("it can be released after the acid at the end of the Orc's turn", () => {
    expect(orcInAcid("after the arrow")).toBe(18);
  });
  test("control: it can be released after the arrow's hit", () => {
    expect(orcInAcid("before the arrow")).toBe(21);
  });
});
