// Movement, forced movement, control and areas at levels 1 to 5, played by the
// native Battle Runtime through ordinary session transactions. Questions, Hit
// Points, positions of grapples and movement were written from the SRD before
// the first run. The record is docs/design/battle-execution/experiments/
// counterexamples/native-healing-movement/README.md.
import { describe, expect, test } from "vitest";
import {
  aim,
  aimAt,
  answer,
  battle,
  caster,
  concentrates,
  conditionsOf,
  declines,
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
  type Answer,
} from "./native-healing.test-support.ts";
import {
  entry,
  falls,
  greaseHere,
  pushes,
  repelling,
  spikesHere,
  uses,
  walks,
  websHere,
} from "./native-movement.test-support.ts";

// rules-glossary.md:842: "The condition also ends if the grappler has the
// Incapacitated condition". A dropped mover stays where it was hit (A160).
describe("an Opportunity Attack on a creature that drags its captive away", () => {
  const drags = (...reaction: readonly Answer[]) => {
    const at = battle(
      [
        hero({ id: foe, initiative: 20, hp: 3, maxHp: 20 }),
        hero({ id: second, initiative: 15, weapon: "weapon_mace" }),
        hero({ id: orc, initiative: 10 }),
      ],
      { by: foe, of: orc },
    );
    at.command(
      "move",
      walks({ feet: 5, drags: orc, leavesReachOf: second }),
      ...reaction,
    );
    return at;
  };

  test("the drop stops the move and frees the captive", () => {
    const at = drags(
      reacts(second),
      roll(15),
      dice([2]),
      drop("ordinaryDamage"),
    );
    expect(at.asked()).toEqual([
      "movement",
      "opportunityAttack: second?",
      "attack roll",
      "rolledDice",
      "drop foe",
    ]);
    expect(at.conditions(foe)).toEqual([
      "incapacitated",
      "prone",
      "unconscious",
    ]);
    expect(Number(at.creature(foe).movementSpentFeet)).toBe(0);
    expect(at.state().grapples).toEqual([]);
    expect(at.conditions(orc)).toEqual([]);
  });

  test("control: declined, the captive is dragged at 2 feet for each foot", () => {
    const at = drags(declines(second));
    expect(at.state().grapples).toHaveLength(1);
    expect(Number(at.creature(foe).movementSpentFeet)).toBe(10);
  });
});

// rules-glossary.md:457 and :1206.
describe("a readied Ray of Frost after Spike Growth's damage", () => {
  const play = (
    hp: number,
    shielded: boolean,
    ...answers: readonly Answer[]
  ) => {
    const at = battle([
      caster(second, 20, "druid", ["spike_growth"]),
      caster(wizard, 15, "wizard", [], ["ray_of_frost"]),
      hero({
        id: orc,
        initiative: 10,
        hp,
        maxHp: 30,
        className: "wizard",
        spells: shielded ? ["shield"] : ["bless"],
      }),
    ]);
    at.cast("spike_growth", spikesHere);
    at.endTurn();
    at.readies("ray_of_frost");
    at.endTurn();
    if (!shielded) at.cast("bless", aimAt(orc));
    at.asked();
    at.command("move", walks({ feet: 5, inSpikes: true }), ...answers);
    return at;
  };

  test("the mover's Concentration save comes first", () => {
    const at = play(
      30,
      false,
      dice([2, 2]),
      concentrates(false),
      reacts(wizard),
      aim(orc),
      roll(15),
      dice([4]),
    );
    expect(at.asked()).toEqual([
      "movement",
      "rolledDice",
      "concentration orc DC 10",
      "afterDamage: wizard?",
      "targetChoice",
      "attack roll",
      "rolledDice",
    ]);
    expect(at.hp(orc)).toBe(22);
  });

  // rules-glossary.md:927: "You can't take any action, Bonus Action, or Reaction."
  test("a mover that the spikes drop isn't offered Shield", () => {
    const at = play(
      4,
      true,
      dice([2, 2]),
      reacts(wizard),
      aim(orc),
      roll(15),
      dice([4]),
    );
    expect(at.asked()).toEqual([
      "movement",
      "rolledDice",
      "afterDamage: wizard?",
      "targetChoice",
      "attack roll",
      "rolledDice",
    ]);
    expect(at.life(orc)).toContain("1");
  });

  test("control: a mover still standing is offered Shield", () => {
    const at = play(
      30,
      true,
      dice([2, 2]),
      reacts(wizard),
      aim(orc),
      roll(15),
      declines(orc),
      dice([4]),
    );
    expect(at.asked()).toContain("attackHit: orc?");
  });
});

// rules-glossary.md:842: the grapple ends when "the distance between the
// Grappled target and the grappler exceeds the grapple's range".
describe("Repelling Blast on a creature that holds a captive", () => {
  const play = (withinRange: boolean) => {
    const at = battle(
      [
        caster(wizard, 20, "warlock", [], ["eldritch_blast"], repelling),
        hero({ id: foe, initiative: 15 }),
        hero({ id: orc, initiative: 10 }),
      ],
      { by: foe, of: orc },
    );
    at.cast(
      "eldritch_blast",
      aim(foe),
      roll(15),
      uses("use"),
      pushes(10, withinRange),
      dice([4]),
    );
    expect(at.hp(foe)).toBe(16);
    return at.conditions(orc);
  };
  test("10 feet away, the grapple is over", () => {
    expect(play(false)).toEqual([]);
  });
  test("control: a push that leaves the two in reach keeps it", () => {
    expect(play(true)).toEqual(["grappled"]);
  });
});

// rules-glossary.md:800: "When the creature lands, it has the Prone condition".
describe("a readied Mace against a creature that lands beside it", () => {
  const play = (fell: boolean) => {
    const at = battle([
      hero({ id: second, initiative: 20, weapon: "weapon_mace" }),
      hero({ id: orc, initiative: 10 }),
    ]);
    at.readiesAttack("the Orc lands beside me");
    at.endTurn();
    const on = fell ? falls(at, orc, 3) : at;
    expect(on.hp(orc)).toBe(fell ? 17 : 20);
    on.asked();
    on.command("reportReadyTrigger", reacts(second), aim(orc), roll(2, 3));
    return on.asked();
  };
  test("it is Prone, so the attack has Advantage", () => {
    expect(play(true)).toEqual([
      "reportedReadyTrigger: second?",
      "targetChoice",
      "attack roll with advantage",
    ]);
  });
  test("control: a creature that didn't fall is hit at with a plain roll", () => {
    expect(play(false)).toEqual([
      "reportedReadyTrigger: second?",
      "targetChoice",
      "attack roll",
    ]);
  });
});

// rules-glossary.md:1297. A Restrained creature has Disadvantage on Dexterity
// saves, so the order of the two areas matters to the mover.
describe("Web and Grease of two casters, entered in one step", () => {
  const play = (first: "web" | "grease") => {
    const at = battle([
      caster(second, 20, "wizard", ["web"]),
      caster(wizard, 15, "wizard", ["grease"]),
      hero({ id: orc, initiative: 10 }),
    ]);
    at.cast("web", websHere);
    at.endTurn();
    at.cast("grease", greaseHere(wizard));
    at.endTurn();
    const web = () =>
      at.play(entry(at, "persistentAreaSaveConditionEscapeSave"), [
        save(orc, false),
      ]);
    let grease: unknown;
    if (first === "web") web();
    at.play(entry(at, "persistentAreaSaveConditionSave"), [
      answer("savingThrowOutcome", (hole, state) => {
        grease = "targetRollModes" in hole ? hole.targetRollModes : undefined;
        expect(conditionsOf(state, orc)).toEqual(
          first === "web" ? ["restrained"] : [],
        );
        return {
          kind: "savingThrowOutcome",
          holeId: hole.holeId,
          value: {
            outcomes: [{ targetId: orc, succeeded: false, withoutRoll: true }],
          },
        };
      }),
    ]);
    if (first === "grease") web();
    expect(at.conditions(orc)).toEqual(["prone", "restrained"]);
    return grease;
  };
  test("Web first: Restrained gives the Grease save Disadvantage", () => {
    expect(play("web")).toEqual([
      expect.objectContaining({ targetId: orc, rollMode: "disadvantage" }),
    ]);
  });
  test("control: Grease first is a plain save", () => {
    expect(play("grease")).not.toEqual([
      expect.objectContaining({ rollMode: "disadvantage" }),
    ]);
  });
});
