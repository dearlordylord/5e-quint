// Where the native Battle Runtime breaks a rule of movement or control at
// levels 1 to 5. Each red test stands beside a control that passes. The record
// is docs/design/battle-execution/experiments/counterexamples/
// native-healing-movement/README.md.
import { describe, expect, test } from "vitest";
import {
  aim,
  answer,
  battle,
  caster,
  dice,
  foe,
  hero,
  orc,
  roll,
  second,
  wizard,
} from "./native-healing.test-support.ts";
import {
  blasted,
  pushes,
  repelling,
  shoved,
  spikesHere,
  uses,
  walks,
} from "./native-movement.test-support.ts";
import { teleportDestinationFill } from "./unit-profile-admission-spell-fill.test-support.ts";

// spells.md:5145: "When a creature moves into or within the area, it takes 2d4
// Piercing damage for every 5 feet it travels."
describe("Spike Growth", () => {
  const spikes = (...others: readonly ReturnType<typeof hero>[]) => {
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
      caster(wizard, 15, "warlock", [], ["eldritch_blast"], repelling),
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

// Issue #1165. rules-glossary.md:842, spells.md:3943: "You teleport up to 30 feet".
describe("Misty Step out of a grapple", () => {
  const play = (steps: boolean) => {
    const at = battle(
      [
        caster(wizard, 20, "wizard", ["misty_step"]),
        hero({ id: foe, initiative: 10 }),
      ],
      { by: foe, of: wizard },
    );
    if (steps)
      at.cast(
        "misty_step",
        answer("teleportDestination", (hole) =>
          teleportDestinationFill({ hole, distanceFeet: 30 }),
        ),
      );
    return at.conditions(wizard);
  };
  test("30 feet away, the grapple is over", () => {
    expect(play(true)).toEqual([]);
  });
  test("control: before the step the Wizard is held", () => {
    expect(play(false)).toEqual(["grappled"]);
  });
});
