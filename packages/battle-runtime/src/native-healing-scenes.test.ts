// Healing, dying, durations and turn boundaries at levels 1 to 5, played by the
// native Battle Runtime through ordinary session transactions. Questions, Hit
// Points, conditions and resources were written from the SRD before the first
// run. The record is docs/design/battle-execution/experiments/counterexamples/
// native-healing-movement/README.md.
import { describe, expect, test } from "vitest";
import { battleAmmunitionStock } from "./battle-ammunition.ts";
import {
  battleId,
  startBattleSessionRight,
} from "./battle-runtime.test-support.ts";
import {
  aim,
  aimAllies,
  aimWilling,
  cleric,
  concentrates,
  deathSave,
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
  temporaryHitPoints,
  wizard,
} from "./native-healing.test-support.ts";

const arrows = () => [battleAmmunitionStock("arrow", 20)];
type Hero = ReturnType<typeof hero>;
const battle = (...combatants: readonly Hero[]) =>
  table(
    startBattleSessionRight({
      battleId: battleId("native-healing"),
      combatants: [...combatants],
    }),
  );
const healer = (initiative: number, spells: readonly string[], level = 1) =>
  hero({
    id: cleric,
    initiative,
    className: "cleric",
    level,
    maxHp: 20,
    spells,
    slots:
      level >= 3
        ? [
            [1, 4],
            [2, 2],
          ]
        : [[1, 2]],
  });

// playing-the-game.md:1255 and :1221.
describe("False Life, Massive Damage and Healing Word", () => {
  const play = (withFalseLife: boolean) => {
    const at = battle(
      hero({
        id: wizard,
        initiative: 20,
        className: "wizard",
        hp: 3,
        maxHp: 8,
        spells: ["false_life"],
      }),
      hero({ id: foe, initiative: 15, weapon: "weapon_greatsword" }),
      healer(10, ["healing_word"]),
    );
    if (withFalseLife) at.cast("false_life", dice([1, 2]));
    at.endTurn();
    at.asked();
    // 5 + 3 + 3 = 11 damage.
    at.attack(
      "Greatsword",
      aim(wizard),
      roll(15),
      dice([5, 3]),
      drop("ordinaryDamage"),
    );
    expect(at.asked()).toEqual([
      "targetChoice",
      "attack roll",
      "rolledDice",
      "drop wizard",
    ]);
    return at;
  };

  test("the leftover counts after the Temporary Hit Points, and the healing wakes the Wizard", () => {
    const at = play(true);
    // 11 - 7 = 4, and 4 - 3 = 1 is left over against a maximum of 8.
    expect(at.hp(wizard)).toBe(0);
    expect(at.temporary(wizard)).toBe(0);
    expect(at.life(wizard)).not.toBe("dead");
    expect(at.conditions(wizard)).toEqual([
      "incapacitated",
      "prone",
      "unconscious",
    ]);
    at.endTurn();
    at.cast("healing_word", aim(wizard), dice([1, 2]));
    expect(at.hp(wizard)).toBe(6);
    expect(at.conditions(wizard)).toEqual(["prone"]);
  });

  test("control: without False Life the same hit kills", () => {
    expect(play(false).life(wizard)).toBe("dead");
  });
});

// spells.md:5880 and :5882.
describe("Warding Bond, Massive Damage and the Cleric's Concentration on Bless", () => {
  const play = (bonded: boolean) => {
    const at = battle(
      healer(20, ["bless", "warding_bond"], 3),
      hero({ id: wizard, initiative: 15, hp: 5, maxHp: 14 }),
      hero({
        id: foe,
        initiative: 10,
        weapon: "weapon_greatsword",
        strength: 8,
      }),
    );
    at.cast("bless", aimAllies(cleric, foe));
    at.until(cleric);
    if (bonded) at.cast("warding_bond", aimWilling(wizard));
    at.until(foe);
    at.asked();
    // 6 + 6 + 8 = 20 damage.
    at.attack(
      "Greatsword",
      aim(wizard),
      roll(15),
      dice([6, 6]),
      drop("ordinaryDamage"),
    );
    return at;
  };

  test("half the damage leaves 5 over and the Cleric takes the same amount", () => {
    const at = play(true);
    expect(at.hp(wizard)).toBe(0);
    expect(at.life(wizard)).not.toBe("dead");
    expect(at.hp(cleric)).toBe(10);
  });

  test("control: without the bond 15 left over against 14 kills", () => {
    expect(play(false).life(wizard)).toBe("dead");
  });
});

// playing-the-game.md:1259 and :1263, spells.md:3160.
describe("Heroism, older Temporary Hit Points and Concentration", () => {
  const play = (choice: "keepExisting" | "replaceWithGranted") => {
    const at = battle(
      hero({
        id: cleric,
        initiative: 20,
        className: "bard",
        maxHp: 9,
        spells: ["heroism"],
        seed: { tempHp: 2 },
      }),
      hero({ id: foe, initiative: 10, weapon: "weapon_dagger", strength: 0 }),
    );
    at.cast("heroism", aimWilling(cleric));
    at.endTurn();
    at.asked();
    at.endTurn(temporaryHitPoints(choice));
    expect(at.asked()).toEqual(["temporaryHitPointChoice"]);
    at.endTurn();
    at.attack("Dagger", aim(cleric), roll(15), dice([2]), concentrates(false));
    expect(at.asked()).toEqual([
      "targetChoice",
      "attack roll",
      "rolledDice",
      "concentration cleric DC 10",
    ]);
    // Heroism is over, so the Bard's next turn starts without a question.
    at.endTurn();
    expect(at.asked()).toEqual([]);
    expect(at.hp(cleric)).toBe(9);
    expect(at.creature(cleric).concentration).toBeNull();
    return at.temporary(cleric);
  };

  test("the leftover of what Heroism granted outlives the spell", () => {
    expect(play("replaceWithGranted")).toBe(1);
  });
  test("control: the 2 kept are all lost to the hit", () => {
    expect(play("keepExisting")).toBe(0);
  });
});

// character-origins.md:323, rules-glossary.md:457 and :459.
describe("Relentless Endurance while concentrating on Bless", () => {
  const play = (choice: "zeroHitPointReplacement" | "ordinaryDamage") => {
    const at = battle(
      hero({
        id: orc,
        initiative: 20,
        className: "cleric",
        hp: 5,
        maxHp: 10,
        spells: ["bless"],
        relentless: true,
      }),
      hero({ id: foe, initiative: 10, weapon: "weapon_mace" }),
    );
    at.cast("bless", aimAllies(orc));
    at.endTurn();
    at.asked();
    at.attack(
      "Mace",
      aim(orc),
      roll(15),
      dice([2]),
      drop(choice),
      ...(choice === "ordinaryDamage" ? [] : [concentrates(true)]),
    );
    return at;
  };

  test("the Orc stands at 1 Hit Point and saves for its Concentration", () => {
    const at = play("zeroHitPointReplacement");
    expect(at.asked()).toEqual([
      "targetChoice",
      "attack roll",
      "rolledDice",
      "drop orc",
      "concentration orc DC 10",
    ]);
    expect(at.hp(orc)).toBe(1);
    expect(at.conditions(orc)).toEqual([]);
    expect(at.creature(orc).concentration).not.toBeNull();
  });

  test("control: declined, the Orc falls Prone and loses Bless without a save", () => {
    const at = play("ordinaryDamage");
    expect(at.asked()).toEqual([
      "targetChoice",
      "attack roll",
      "rolledDice",
      "drop orc",
    ]);
    expect(at.conditions(orc)).toEqual([
      "incapacitated",
      "prone",
      "unconscious",
    ]);
    expect(at.creature(orc).concentration).toBeNull();
  });
});

// spells.md:964: "it can't regain Hit Points until the end of your next turn."
describe("Chill Touch against healing", () => {
  const play = (cantrip: "chill_touch" | "ray_of_frost") => {
    const at = battle(
      hero({
        id: wizard,
        initiative: 20,
        className: "wizard",
        cantrips: ["chill_touch", "ray_of_frost"],
        spells: [],
      }),
      hero({ id: orc, initiative: 15, hp: 4, maxHp: 10, relentless: true }),
      healer(10, ["healing_word"]),
    );
    at.cast(
      cantrip,
      aim(orc),
      roll(15),
      dice([7]),
      drop("zeroHitPointReplacement"),
    );
    expect(at.hp(orc)).toBe(1);
    at.until(cleric);
    at.cast("healing_word", aim(orc), dice([2, 3]));
    return at;
  };

  test("Relentless Endurance's 1 Hit Point stands, and Healing Word restores nothing yet", () => {
    const at = play("chill_touch");
    expect(at.hp(orc)).toBe(1);
    // The Wizard's next turn ends, and the Orc can be healed again.
    at.until(cleric);
    at.cast("healing_word", aim(orc), dice([2, 3]));
    expect(at.hp(orc)).toBe(9);
  });

  test("control: after Ray of Frost the first Healing Word restores 8", () => {
    expect(play("ray_of_frost").hp(orc)).toBe(9);
  });

  // rules-glossary.md:1006: "remains Unconscious until it regains any Hit Points".
  test("healing that restores nothing doesn't wake a creature the touch knocked out", () => {
    const at = battle(
      hero({
        id: wizard,
        initiative: 20,
        className: "wizard",
        cantrips: ["chill_touch"],
        spells: [],
      }),
      healer(10, ["healing_word"]),
      hero({ id: orc, initiative: 5, hp: 4, maxHp: 10 }),
    );
    at.cast("chill_touch", aim(orc), roll(15), dice([7]), drop("knockOut"));
    at.endTurn();
    at.cast("healing_word", aim(orc), dice([2, 3]));
    expect(at.hp(orc)).toBe(1);
    expect(at.conditions(orc)).toContain("unconscious");
    at.until(cleric);
    at.cast("healing_word", aim(orc), dice([2, 3]));
    expect(at.hp(orc)).toBe(9);
    expect(at.conditions(orc)).toEqual(["prone"]);
  });
});

// rules-glossary.md:1006, :1507 and :1191.
describe("a knocked-out creature, healed and then shot from 30 feet", () => {
  const play = (healed: boolean) => {
    const at = battle(
      hero({ id: foe, initiative: 20, weapon: "weapon_mace" }),
      healer(15, ["healing_word"]),
      hero({
        id: second,
        initiative: 10,
        weapon: "weapon_shortbow",
        seed: { ammunitionStocks: arrows() },
      }),
      hero({ id: orc, initiative: 5, hp: 4, maxHp: 9 }),
    );
    at.attack("Mace", aim(orc), roll(15), dice([3]), drop("knockOut"));
    expect(at.hp(orc)).toBe(1);
    expect(at.conditions(orc)).toContain("unconscious");
    at.endTurn();
    if (healed) {
      at.cast("healing_word", aim(orc), dice([1, 1]));
      expect(at.hp(orc)).toBe(6);
      expect(at.conditions(orc)).toEqual(["prone"]);
    }
    at.endTurn();
    at.asked();
    at.attack("Shortbow", aim(orc, 30), roll(2, 3));
    return at.asked();
  };

  test("it is awake and Prone, so the shot has Disadvantage", () => {
    expect(play(true)).toEqual([
      "targetChoice",
      "attack roll with disadvantage",
    ]);
  });
  test("control: still Unconscious, Advantage and Disadvantage cancel", () => {
    expect(play(false)).toEqual(["targetChoice", "attack roll"]);
  });
});

// playing-the-game.md:1235, :1237 and :1241, rules-glossary.md:1515.
describe("Death Saving Throw failures", () => {
  /** The Fighter at 0 Hit Points with one failure, on the foe's turn. */
  const dying = (weapon: string) => {
    const at = battle(
      hero({
        id: foe,
        initiative: 20,
        weapon,
        ...(weapon === "weapon_shortbow"
          ? { seed: { ammunitionStocks: arrows() } }
          : {}),
      }),
      hero({ id: orc, initiative: 15, hp: 3, maxHp: 10 }),
      healer(10, ["healing_word"]),
    );
    const name = weapon === "weapon_shortbow" ? "Shortbow" : "Dagger";
    const feet = weapon === "weapon_shortbow" ? 30 : 5;
    at.attack(
      name,
      aim(orc, feet),
      roll(15),
      dice([2]),
      ...(feet === 5 ? [drop("ordinaryDamage")] : []),
    );
    at.endTurn(deathSave(5));
    at.asked();
    return { at, name, feet };
  };

  test("a melee hit is a Critical Hit: two dice, two failures, death", () => {
    const { at, name } = dying("weapon_dagger");
    at.until(foe);
    at.attack(name, aim(orc), roll(12), dice([1, 2]));
    expect(at.asked()).toEqual([
      "targetChoice",
      "attack roll with advantage",
      "rolledDice",
    ]);
    expect(at.life(orc)).toBe("dead");
  });

  test("control: an arrow from 30 feet is one die and one failure", () => {
    const { at, name, feet } = dying("weapon_shortbow");
    at.until(foe);
    at.attack(name, aim(orc, feet), roll(12), dice([1]));
    expect(at.asked()).toEqual(["targetChoice", "attack roll", "rolledDice"]);
    expect(at.life(orc)).not.toBe("dead");
    // The third failure at the start of its turn kills it.
    at.endTurn(deathSave(4));
    expect(at.life(orc)).toBe("dead");
  });

  test("Healing Word between failures starts the count again", () => {
    const { at, name, feet } = dying("weapon_shortbow");
    at.until(cleric);
    at.cast("healing_word", aim(orc), dice([1, 1]));
    expect(at.hp(orc)).toBe(5);
    at.until(foe);
    // Prone gives Disadvantage from afar. 2 + 3 = 5 damage.
    at.attack(name, aim(orc, feet), roll(12), dice([2]));
    expect(at.hp(orc)).toBe(0);
    at.endTurn(deathSave(4));
    at.until(foe);
    at.attack(name, aim(orc, feet), roll(12), dice([1]));
    // Two failures since the healing. The one before it no longer counts.
    expect(at.life(orc)).not.toBe("dead");
  });
});

// spells.md:297 and playing-the-game.md:1221.
describe("Aid and Massive Damage", () => {
  const play = (aided: boolean) => {
    const at = battle(
      healer(20, ["aid"], 3),
      hero({ id: foe, initiative: 15, weapon: "weapon_greatsword" }),
      hero({ id: orc, initiative: 10, hp: 4, maxHp: 10 }),
    );
    if (aided) {
      at.cast("aid", aimAllies(orc));
      expect(at.hp(orc)).toBe(9);
    }
    at.endTurn();
    // 6 + 6 + 3 = 15 damage.
    at.attack(
      "Greatsword",
      aim(orc),
      roll(15),
      dice([6, 6]),
      drop("ordinaryDamage"),
    );
    return at.life(orc);
  };
  test("6 left over against the raised maximum of 15 doesn't kill", () => {
    expect(play(true)).not.toBe("dead");
  });
  test("control: 11 left over against 10 kills", () => {
    expect(play(false)).toBe("dead");
  });
});

// rules-glossary.md:1297: "the person at the game table [...] whose turn it is
// decides the order in which those things happen."
describe("Acid Arrow and Sleep's second save at the end of one turn", () => {
  /** The Orc's turn: Incapacitated by Sleep, with acid still to come. */
  const sleeper = (withAcid: boolean) => {
    const at = battle(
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
    );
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
    expect(() => at.endTurn()).toThrow(/endTurnOccurrenceOrder/);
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

// spells.md:3216 and rules-glossary.md:459.
describe("Hold Person when its caster drops before the target's save", () => {
  const held = () => {
    const at = battle(
      hero({
        id: wizard,
        initiative: 20,
        className: "wizard",
        level: 3,
        hp: 5,
        maxHp: 14,
        spells: ["hold_person"],
        slots: [
          [1, 4],
          [2, 2],
        ],
      }),
      hero({ id: foe, initiative: 15, weapon: "weapon_mace" }),
      hero({ id: orc, initiative: 10, maxHp: 30 }),
    );
    at.cast("hold_person", aim(orc), save(orc, false));
    at.endTurn();
    expect(at.conditions(orc)).toEqual(["incapacitated", "paralyzed"]);
    at.asked();
    return at;
  };
  test("the spell is over, so no save is asked", () => {
    const at = held();
    at.attack("Mace", aim(wizard), roll(15), dice([3]), drop("ordinaryDamage"));
    expect(at.conditions(orc)).toEqual([]);
    at.endTurn();
    at.asked();
    at.endTurn(deathSave(12));
    expect(at.asked()).toEqual(["deathSavingThrow"]);
  });
  test("control: while the caster stands the save is asked", () => {
    const at = held();
    at.endTurn();
    at.endTurn(save(orc, true));
    expect(at.asked()).toEqual(["savingThrowOutcome"]);
    expect(at.conditions(orc)).toEqual([]);
  });
});

// spells.md:4499 and :697.
describe("a weakened Hellish Rebuke", () => {
  const play = (enfeebled: boolean) => {
    const at = battle(
      hero({
        id: wizard,
        initiative: 20,
        className: "wizard",
        level: 3,
        hp: 12,
        maxHp: 18,
        cantrips: ["ray_of_frost"],
        spells: ["ray_of_enfeeblement"],
        slots: [
          [1, 4],
          [2, 2],
        ],
      }),
      hero({
        id: second,
        initiative: 10,
        className: "warlock",
        maxHp: 15,
        spells: ["hellish_rebuke"],
      }),
    );
    if (enfeebled)
      at.cast("ray_of_enfeeblement", aim(second), save(second, false));
    at.endTurn();
    at.endTurn(...(enfeebled ? [save(second, false)] : []));
    at.asked();
    // The Rebuke's 7 + 5 = 12 less 4.
    at.cast(
      "ray_of_frost",
      aim(second),
      roll(15),
      dice([4]),
      reacts(second),
      save(wizard, false),
      dice([7, 5]),
      ...(enfeebled ? [dice([4]), concentrates(false)] : []),
    );
    return at;
  };
  test("Ray of Enfeeblement's 1d8 comes off, and the Wizard keeps 4 Hit Points", () => {
    const at = play(true);
    expect(at.asked()).toEqual([
      "targetChoice",
      "attack roll",
      "rolledDice",
      "afterDamage: second?",
      "savingThrowOutcome",
      "rolledDice",
      "rolledDice",
      "concentration wizard DC 10",
    ]);
    expect(at.hp(wizard)).toBe(4);
  });
  test("control: at full strength it drops the Wizard", () => {
    expect(play(false).hp(wizard)).toBe(0);
  });
});

// spells.md:726: "an Armor Class of 17 if its AC is lower than that."
describe("Barkskin and Shield of Faith", () => {
  const play = (first: "barkskin" | "shield_of_faith", withBarkskin = true) => {
    const at = battle(
      hero({
        id: second,
        initiative: 20,
        className: "druid",
        level: 3,
        spells: ["barkskin"],
        slots: [
          [1, 4],
          [2, 2],
        ],
      }),
      healer(10, ["shield_of_faith", "bless"]),
    );
    const bark = () => {
      if (withBarkskin) at.cast("barkskin", aimWilling(second));
    };
    const unbarked = at.armorClass(second) ?? 0;
    if (first === "barkskin") bark();
    at.endTurn();
    at.cast("shield_of_faith", aimWilling(second));
    at.endTurn();
    if (first !== "barkskin") bark();
    const both = at.armorClass(second);
    at.endTurn();
    // Bless takes the Cleric's Concentration from Shield of Faith.
    at.cast("bless", aimAllies(cleric));
    return { unbarked, both, after: at.armorClass(second) };
  };
  test.each(["barkskin", "shield_of_faith"] as const)(
    "%s cast first: 17 with both, and 17 once Shield of Faith is over",
    (first) => {
      const { unbarked, both, after } = play(first);
      expect(unbarked).toBeLessThan(15);
      expect([both, after]).toEqual([17, 17]);
    },
  );
  test("control: without Barkskin the bonus is all there was", () => {
    const { unbarked, both, after } = play("shield_of_faith", false);
    expect([both, after]).toEqual([unbarked + 2, unbarked]);
  });
});

// rules-glossary.md:1206.
test("a healing spell isn't offered for Ready", () => {
  const at = battle(
    healer(20, ["cure_wounds"]),
    hero({ id: orc, initiative: 5 }),
  );
  expect(() => at.readies("cure_wounds")).toThrow(/isn't offered/);
});

// playing-the-game.md:697: the Concentration save belongs to the damage.
describe("Bane's Concentration save and Hellish Rebuke after one hit", () => {
  const play = (kept: boolean) => {
    const at = battle(
      hero({
        id: second,
        initiative: 20,
        maxHp: 14,
        className: "bard",
        spells: ["bane", "hellish_rebuke"],
      }),
      hero({ id: foe, initiative: 10, weapon: "weapon_mace" }),
    );
    at.cast("bane", aimAllies(foe), save(foe, false));
    at.endTurn();
    at.asked();
    at.attack(
      "Mace",
      aim(second),
      roll(15),
      dice([3]),
      concentrates(kept),
      declines(second),
    );
    return at.asked();
  };
  test("the save is asked before the Reaction", () => {
    expect(play(true)).toEqual([
      "targetChoice",
      "attack roll",
      "rolledDice",
      "concentration second DC 10",
      "afterDamage: second?",
    ]);
  });
});
