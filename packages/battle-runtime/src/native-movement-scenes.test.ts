// Movement, forced movement, control and areas at levels 1 to 5, played by the
// native Battle Runtime through ordinary session transactions. Questions, Hit
// Points, positions of grapples and movement were written from the SRD before
// the first run. The record is docs/design/battle-execution/experiments/
// counterexamples/native-healing-movement/README.md.
import { describe, expect, test } from "vitest";
import {
  battleId,
  difficultyClass,
  startBattleSessionRight,
} from "./battle-runtime.test-support.ts";
import {
  aim,
  aimAllies,
  answer,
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
  table,
  wizard,
  type Answer,
} from "./native-healing.test-support.ts";
import {
  blasted,
  entry,
  falls,
  greaseHere,
  pushes,
  shoved,
  spikesHere,
  uses,
  walks,
  websHere,
} from "./native-movement.test-support.ts";

type Hero = ReturnType<typeof hero>;
const battle = (
  combatants: readonly Hero[],
  grapple?: { readonly by: typeof foe; readonly of: typeof foe },
) =>
  table(
    startBattleSessionRight({
      battleId: battleId("native-movement"),
      combatants: [...combatants],
      ...(grapple === undefined
        ? {}
        : {
            initialHandGrapples: [
              {
                grapplerId: grapple.by,
                targetId: grapple.of,
                escapeDc: difficultyClass(13),
              },
            ],
          }),
    }),
  );

const caster = (
  id: typeof foe,
  initiative: number,
  className: "druid" | "wizard" | "warlock",
  spells: readonly string[],
  seed: Parameters<typeof hero>[0]["seed"] = {},
) =>
  hero({
    id,
    initiative,
    className,
    level: 3,
    maxHp: 30,
    spells,
    cantrips: className === "druid" ? [] : ["ray_of_frost", "eldritch_blast"],
    slots: [
      [1, 4],
      [2, 2],
    ],
    seed,
  });

/** A level 2 Warlock can take Repelling Blast (classes.md:9207). */
const repelling = {
  invocationFeatures: [
    {
      tag: "cantripHitPush",
      className: "warlock",
      spellId: "eldritch_blast",
      largestTargetSize: "large",
      upToFeet: 10,
    },
  ],
} as unknown as Parameters<typeof hero>[0]["seed"];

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

// spells.md:5145: "When a creature moves into or within the area, it takes 2d4
// Piercing damage for every 5 feet it travels."
describe("Spike Growth", () => {
  const spikes = (...others: readonly Hero[]) => {
    const at = battle([
      caster(second, 20, "druid", ["spike_growth"]),
      ...others,
    ]);
    at.cast("spike_growth", spikesHere);
    at.endTurn();
    at.asked();
    return at;
  };

  test("control: a creature that walks 10 feet in it takes 4d4", () => {
    const at = spikes(hero({ id: orc, initiative: 10, maxHp: 30 }));
    at.command("move", walks({ feet: 10, inSpikes: true }), dice([1, 1, 1, 1]));
    expect(at.asked()).toEqual(["movement", "rolledDice"]);
    expect(at.hp(orc)).toBe(26);
  });

  test("a creature that Repelling Blast pushes 10 feet through it takes 4d4", () => {
    const at = spikes(
      caster(wizard, 15, "warlock", [], repelling),
      hero({ id: orc, initiative: 10, maxHp: 30 }),
    );
    at.cast(
      "eldritch_blast",
      aim(orc),
      roll(15),
      uses("use"),
      pushes(10),
      dice([4]),
      dice([1, 1, 1, 1]),
    );
    expect(at.hp(orc)).toBe(22);
  });

  test("a creature that Shove pushes 5 feet into it takes 2d4", () => {
    const at = spikes(
      hero({ id: foe, initiative: 15 }),
      hero({ id: orc, initiative: 10, maxHp: 30 }),
    );
    at.play({ tag: "action", action: "shove", actorId: foe }, [
      aim(orc),
      shoved(5),
      dice([1, 1]),
    ]);
    expect(at.hp(orc)).toBe(28);
  });

  test("a creature that Thunderwave pushes 10 feet through it takes 4d4", () => {
    const at = spikes(
      caster(wizard, 15, "wizard", ["thunderwave"]),
      hero({ id: orc, initiative: 10, maxHp: 30 }),
    );
    at.cast(
      "thunderwave",
      blasted(wizard, orc),
      dice([3, 4]),
      dice([1, 1, 1, 1]),
    );
    expect(at.hp(orc)).toBe(19);
  });

  test("a creature that its grappler drags through it takes 2d4 for each 5 feet, as the grappler does", () => {
    const at = battle(
      [
        caster(second, 20, "druid", ["spike_growth"]),
        hero({ id: foe, initiative: 15, maxHp: 30 }),
        hero({ id: orc, initiative: 10, maxHp: 30 }),
      ],
      { by: foe, of: orc },
    );
    at.cast("spike_growth", spikesHere);
    at.endTurn();
    at.command(
      "move",
      walks({ feet: 5, inSpikes: true, drags: orc }),
      dice([1, 1]),
      dice([2, 2]),
    );
    expect([at.hp(foe), at.hp(orc)]).toEqual([28, 26]);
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
      caster(wizard, 15, "wizard", []),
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
    if (!shielded) at.cast("bless", aimAllies(orc));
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
        caster(wizard, 20, "warlock", [], repelling),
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
    on.command("reportReadyTrigger", reacts(second), roll(2, 3));
    return on.asked();
  };
  test("it is Prone, so the attack has Advantage", () => {
    expect(play(true)).toEqual([
      "reportedReadyTrigger: second?",
      "attack roll with advantage",
    ]);
  });
  test("control: a creature that didn't fall is hit at with a plain roll", () => {
    expect(play(false)).toEqual([
      "reportedReadyTrigger: second?",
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
