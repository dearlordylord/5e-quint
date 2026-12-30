// Level 1-3 attack combinations that the BEDR shared-Core fixture was asked, put
// to the present Battle Runtime. The expected questions, Hit Points and
// resources come from the SRD and were written before the first run.
import {
  HEROIC_INSPIRATION_AVAILABLE,
  NO_HEROIC_INSPIRATION,
} from "@dnd/shared/game-facts";
import { beforeAll, describe, expect, test } from "vitest";
import {
  ally,
  attackWith,
  battleOf,
  castOn,
  endTurnsUntil,
  nickAttack,
  playTable,
  second,
  striker,
  target,
  walkFiveFeet,
  type Hero,
  type Table,
} from "./native-attack-combinations.test-support.ts";
import {
  attackRollFill,
  grappleOutcomeFill,
  rageResource,
  shoveOutcomeFill,
  simultaneousEffectOrderFill,
} from "./battle-runtime.test-support.ts";
import { HEROIC_INSPIRATION_REROLL_EFFECT_KIND } from "./battle-state-execution.ts";
import { DieRollResult, movementFeet } from "@dnd/shared/types";
import { battleTablePositionId } from "./identity.ts";

type Step = readonly [question: string, answer: (table: Table) => void];

/** Each question must be the only one open when its answer comes. */
function plays(table: Table, steps: readonly Step[]) {
  steps.forEach(([question, answer], index) => {
    expect(table.questions(), `question ${index + 1}`).toEqual([question]);
    answer(table);
  });
}
/** Those questions, and then the act is over. */
function playsOut(table: Table, steps: readonly Step[]) {
  plays(table, steps);
  expect(table.questions(), "after the last answer").toEqual([]);
}

const at = (creature: typeof target): Step => [
  "target",
  (t) => t.aim(creature),
];
const roll = (d20: number): Step => [
  "attack roll normal",
  (t) => t.attackRoll([d20]),
];
// The battle's own words for two items of a hit's order.
const DAMAGE = "The attack's damage";
const ON_HIT_SPELL = "Cast a spell on the creature this hit struck";
const order = (listed: readonly string[], chosen: readonly string[]): Step => [
  `order ${listed.join(", ")}`,
  (t) => t.order(...chosen),
];
const casts = (label: string): Step => [label, (t) => t.use("use")];
const use = (label: string): Step => [`Use ${label}`, (t) => t.use("use")];
const damage = (dice: string, ...groups: number[][]): Step => [
  `damage ${dice}`,
  (t) => t.damage(...groups),
];
const concentration = (dc: number, holds: boolean): Step => [
  `Concentration DC ${dc}`,
  (t) => t.concentrate(holds),
];
const REACTION_TO_HIT = "answers attackHit: castTriggeredReactionSpell";
const REACTION_TO_DAMAGE = "answers afterDamage: castTriggeredReactionSpell";
const shield = (caster = target): Step => [
  `${caster} ${REACTION_TO_HIT}`,
  (t) => t.shield(caster),
];
const declines = (caster: typeof target, window: string): Step => [
  `${caster} ${window}`,
  (t) => t.decline(caster),
];
const rebuke = (saved: boolean, dice: [number, number]): Step => [
  `${target} ${REACTION_TO_DAMAGE}`,
  (t) => t.rebuke(target, striker, saved, dice),
];

const mastered = (weapon: string, mastery: string) => ({
  weapon,
  masteries: [{ weapon, mastery }],
});
const greatsword = mastered("weapon_greatsword", "mastery_graze");
const greataxe = mastered("weapon_greataxe", "mastery_cleave");
const battleaxe = mastered("weapon_battleaxe", "mastery_topple");
const shortswordAndScimitar = {
  weapon: "weapon_shortsword",
  offHand: "weapon_scimitar",
  masteries: [
    { weapon: "weapon_shortsword", mastery: "mastery_vex" },
    { weapon: "weapon_scimitar", mastery: "mastery_nick" },
  ],
} satisfies Partial<Hero>;
const oneSlot = [{ spellLevel: 1, count: 1 }] as const;
const twoSlots = [{ spellLevel: 1, count: 2 }] as const;

describe("Graze after Shield", () => {
  const play = (steps: readonly Step[]) => {
    const table = playTable(
      battleOf("graze-shield-rebuke", {
        striker: { initiative: 20, ...greatsword },
        target: {
          initiative: 10,
          spells: ["shield", "hellish_rebuke"],
          slots: twoSlots,
        },
      }),
    );
    attackWith(table, "Greatsword");
    playsOut(table, [at(target), roll(10), ...steps]);
    return table;
  };

  test("Shield turns 15 into a miss, Graze deals 3, and no Rebuke is offered", () => {
    const table = play([shield(), use("Graze")]);
    expect(table.creatureFacts(target)).toMatchObject({
      hp: 19,
      ac: 20,
      reaction: false,
      slotsSpent: 1,
    });
    expect(table.hp(striker)).toBe(22);
  });

  test("control: without Shield the hit deals damage and Rebuke is offered", () => {
    const table = play([
      declines(target, REACTION_TO_HIT),
      damage("2d6", [4, 4]),
      rebuke(true, [6, 5]),
    ]);
    expect(table.hp(target)).toBe(11);
    expect(table.hp(striker)).toBe(17);
  });
});

describe("one damage, a Concentration save and Hellish Rebuke", () => {
  test("Graze damage: the save comes before Rebuke", () => {
    const table = playTable(
      battleOf("graze-concentration-rebuke", {
        target: {
          initiative: 20,
          spellClass: "cleric",
          spells: ["bless", "hellish_rebuke"],
          slots: twoSlots,
        },
        striker: { initiative: 10, ...greatsword },
        second: { initiative: 5 },
      }),
    );
    castOn(table, "bless", [second]);
    endTurnsUntil(table, striker);
    attackWith(table, "Greatsword");
    playsOut(table, [
      at(target),
      roll(9),
      use("Graze"),
      concentration(10, true),
      rebuke(true, [6, 5]),
    ]);
    expect(table.creatureFacts(target)).toMatchObject({
      hp: 19,
      concentrates: true,
    });
    expect(table.hp(striker)).toBe(17);
  });

  // Bane lowers the striker's save against Rebuke only while it lasts.
  test.each([
    { holds: false, bane: [], saved: true, strikerHp: 15 },
    { holds: true, bane: ["-1d4"], saved: false, strikerHp: 8 },
  ])(
    "Sacred Flame: Concentration on Bane holds ($holds) before Rebuke's save",
    ({ holds, bane, saved, strikerHp }) => {
      const table = playTable(
        battleOf("sacred-flame-bane-rebuke", {
          target: {
            initiative: 20,
            spellClass: "cleric",
            spells: ["bane", "hellish_rebuke"],
            slots: twoSlots,
          },
          striker: {
            initiative: 10,
            spellClass: "cleric",
            cantrips: ["sacred_flame"],
          },
        }),
      );
      castOn(table, "bane", [striker]);
      endTurnsUntil(table, striker);
      castOn(table, "sacred_flame", [target], [[8]]);
      plays(table, [concentration(10, holds)]);
      expect(table.questions()).toEqual([`${target} ${REACTION_TO_DAMAGE}`]);
      expect(table.reactionSaveTerms(target)).toEqual(bane);
      playsOut(table, [rebuke(saved, [8, 6])]);
      expect(table.creatureFacts(target)).toMatchObject({
        hp: 14,
        concentrates: holds,
      });
      expect(table.hp(striker)).toBe(strikerHp);
    },
  );
});

describe("Cleave", () => {
  test("follows the damage without an order question, and Shield can stop it", () => {
    const table = playTable(
      battleOf("cleave-shield", {
        striker: { initiative: 20, ...greataxe },
        target: { initiative: 10 },
        second: { initiative: 5, spells: ["shield"], slots: oneSlot },
      }),
    );
    attackWith(table, "Greataxe");
    playsOut(table, [
      at(target),
      roll(12),
      damage("1d12", [7]),
      use("Cleave"),
      at(second),
      roll(12),
      shield(second),
    ]);
    expect(table.hp(target)).toBe(12);
    expect(table.creatureFacts(second)).toMatchObject({
      hp: 22,
      ac: 20,
      reaction: false,
    });
  });

  function markedSecond() {
    const table = playTable(
      battleOf("cleave-mark-ensnaring", {
        striker: {
          initiative: 20,
          ...greataxe,
          spellClass: "ranger",
          spells: ["hunters_mark", "ensnaring_strike"],
          slots: twoSlots,
        },
        target: { initiative: 10 },
        second: { initiative: 5, spells: ["shield"], slots: oneSlot },
      }),
    );
    castOn(table, "hunters_mark", [second]);
    endTurnsUntil(table, target);
    endTurnsUntil(table, striker);
    attackWith(table, "Greataxe");
    return table;
  }

  test("before Ensnaring Strike rolls the die of the mark that the spell ends", () => {
    const table = markedSecond();
    playsOut(table, [
      at(target),
      roll(12),
      order(
        [ON_HIT_SPELL, DAMAGE, "Use Cleave"],
        [DAMAGE, "Use Cleave", ON_HIT_SPELL],
      ),
      damage("1d12", [7]),
      use("Cleave"),
      at(second),
      roll(18),
      shield(second),
      damage("1d12+1d6", [5], [4]),
      casts(ON_HIT_SPELL),
      ["save str", (t) => t.save(target, false)],
    ]);
    expect(table.creatureFacts(target)).toMatchObject({
      hp: 12,
      conditions: ["restrained"],
    });
    expect(table.creatureFacts(second)).toMatchObject({ hp: 13, ac: 20 });
  });

  test("control: after Ensnaring Strike the mark is gone", () => {
    const table = markedSecond();
    playsOut(table, [
      at(target),
      roll(12),
      order(
        [ON_HIT_SPELL, DAMAGE, "Use Cleave"],
        [DAMAGE, ON_HIT_SPELL, "Use Cleave"],
      ),
      damage("1d12", [7]),
      casts(ON_HIT_SPELL),
      ["save str", (t) => t.save(target, false)],
      use("Cleave"),
      at(second),
      roll(18),
      shield(second),
      damage("1d12", [5]),
    ]);
    expect(table.creatureFacts(second)).toMatchObject({ hp: 17, ac: 20 });
  });

  test("can't be ordered before the damage that it follows", () => {
    const table = markedSecond();
    plays(table, [at(target), roll(12)]);
    expect(
      table.refusal(
        simultaneousEffectOrderFill(table.hole("simultaneousEffectOrder"), [
          "Use Cleave",
          DAMAGE,
          ON_HIT_SPELL,
        ]),
      ),
    ).toEqual(expect.any(String));
  });

  test.each([{ answers: true }, { answers: false }])(
    "a Rebuke that drops the attacker ends the follow-ups (Rebuke: $answers)",
    ({ answers }) => {
      const table = playTable(
        battleOf("cleave-rebuke-drop", {
          striker: { initiative: 20, ...greataxe, hp: 5 },
          target: {
            initiative: 10,
            spells: ["hellish_rebuke"],
            slots: oneSlot,
          },
          second: { initiative: 5 },
        }),
      );
      attackWith(table, "Greataxe");
      plays(table, [
        at(target),
        roll(12),
        damage("1d12", [7]),
        answers ? rebuke(true, [6, 5]) : declines(target, REACTION_TO_DAMAGE),
      ]);
      expect(table.questions()).toEqual(answers ? [] : ["Use Cleave"]);
      expect(table.hp(striker)).toBe(answers ? 0 : 5);
      expect(table.hp(target)).toBe(12);
      expect(table.hp(second)).toBe(22);
    },
  );
});

describe("Topple before the damage of the same hit", () => {
  test.each([
    { holds: false, role: "the hit keeps the die its roll earned" },
    { holds: true, role: "control: the Concentration save succeeds" },
  ])("a readied Ray against Hunter's Mark: $role", ({ holds }) => {
    const table = playTable(
      battleOf("topple-ray-mark", {
        ally: {
          initiative: 30,
          cantrips: ["ray_of_frost"],
        },
        striker: {
          initiative: 20,
          ...battleaxe,
          spellClass: "ranger",
          spells: ["hunters_mark"],
          slots: oneSlot,
        },
        target: { initiative: 10 },
      }),
    );
    table.cast("ray_of_frost", "saveFailed");
    endTurnsUntil(table, striker);
    castOn(table, "hunters_mark", [target]);
    attackWith(table, "Battleaxe");
    playsOut(table, [
      at(target),
      roll(12),
      order(["Use Topple", DAMAGE], ["Use Topple", DAMAGE]),
      use("Topple"),
      ["save con", (t) => t.save(target, false)],
      [
        `${ally} answers saveFailed: releaseReadiedSpell`,
        (t) => t.releaseSpell(ally),
      ],
      at(striker),
      roll(14),
      ["Spell damage (1d8-cold)", (t) => t.damage([4])],
      concentration(10, holds),
      damage("1d8+1d6", [6], [4]),
    ]);
    expect(table.creatureFacts(striker)).toMatchObject({
      hp: 18,
      concentrates: holds,
    });
    expect(table.creatureFacts(target)).toMatchObject({
      hp: 9,
      conditions: ["prone"],
    });
  });
});

describe("Ensnaring Strike before the damage of a hit on the marked creature", () => {
  test.each([
    { first: true, role: "the hit keeps the mark's die" },
    { first: false, role: "control: damage first" },
  ])("$role", ({ first }) => {
    const table = playTable(
      battleOf("ensnaring-before-mark-die", {
        striker: {
          initiative: 20,
          weapon: "weapon_battleaxe",
          spellClass: "ranger",
          spells: ["hunters_mark", "ensnaring_strike"],
          slots: twoSlots,
        },
        target: { initiative: 10 },
      }),
    );
    castOn(table, "hunters_mark", [target]);
    endTurnsUntil(table, target);
    endTurnsUntil(table, striker);
    attackWith(table, "Battleaxe");
    const spell = [
      casts(ON_HIT_SPELL),
      ["save str", (t: Table) => t.save(target, false)],
    ] as const;
    const dealt = damage("1d8+1d6", [6], [4]);
    playsOut(table, [
      at(target),
      roll(12),
      order(
        [ON_HIT_SPELL, DAMAGE],
        first ? [ON_HIT_SPELL, DAMAGE] : [DAMAGE, ON_HIT_SPELL],
      ),
      ...(first ? [...spell, dealt] : [dealt, ...spell]),
    ]);
    expect(table.creatureFacts(target)).toMatchObject({
      hp: 9,
      conditions: ["restrained"],
    });
  });
});

describe("a readied greatsword at the creature that Topple knocked Prone", () => {
  test.each([
    { shields: true, hp: 10 },
    { shields: false, hp: 2 },
  ])("Shield $shields leaves the first hit standing", ({ shields, hp }) => {
    const table = playTable(
      battleOf("topple-readied-greatsword", {
        ally: { initiative: 30, ...greatsword },
        striker: { initiative: 20, ...battleaxe },
        target: { initiative: 10, spells: ["shield"], slots: oneSlot },
      }),
    );
    table.readyAttack("the target falls Prone");
    endTurnsUntil(table, striker);
    attackWith(table, "Battleaxe");
    playsOut(table, [
      at(target),
      roll(12),
      declines(target, REACTION_TO_HIT),
      order(["Use Topple", DAMAGE], ["Use Topple", DAMAGE]),
      use("Topple"),
      ["save con", (t) => t.save(target, false)],
      damage("1d8", [6]),
    ]);
    table.reportReadyTrigger();
    playsOut(table, [
      [
        `${ally} answers reportedReadyTrigger: releaseReadiedAttack`,
        (t) => t.releaseAttack(ally, target),
      ],
      ["attack roll advantage", (t) => t.attackRoll([12, 4])],
      ...(shields
        ? [shield(), use("Graze")]
        : [declines(target, REACTION_TO_HIT), damage("2d6", [4, 4])]),
    ]);
    expect(table.creatureFacts(target)).toMatchObject({
      hp,
      ac: shields ? 20 : 15,
      conditions: ["prone"],
    });
    expect(table.creatureFacts(ally).reaction).toBe(false);
  });
});

describe("one-shot attack roll effects", () => {
  function sapped(vex: boolean) {
    const table = playTable(
      battleOf("vex-sap-nick", {
        striker: { initiative: 20, ...shortswordAndScimitar },
        target: {
          initiative: 10,
          ...mastered("weapon_longsword", "mastery_sap"),
        },
        second: { initiative: 5 },
      }),
    );
    if (vex) {
      attackWith(table, "Shortsword");
      playsOut(table, [at(target), roll(12), damage("1d6", [4])]);
    }
    endTurnsUntil(table, target);
    attackWith(table, "Longsword");
    playsOut(table, [at(striker), roll(12), damage("1d8", [4])]);
    endTurnsUntil(table, striker);
    return table;
  }

  test("a miss spends Vex and Sap together", () => {
    const table = sapped(true);
    attackWith(table, "Shortsword");
    playsOut(table, [at(target), roll(5)]);
    nickAttack(table);
    playsOut(table, [at(second), roll(12), damage("1d6", [4])]);
    expect(table.hp(striker)).toBe(15);
    expect(table.hp(target)).toBe(15);
    expect(table.hp(second)).toBe(18);
  });

  test("a miss spends Vex, so the next roll against the same creature is normal", () => {
    const table = sapped(true);
    attackWith(table, "Shortsword");
    playsOut(table, [at(target), roll(5)]);
    nickAttack(table);
    plays(table, [at(target)]);
    expect(table.questions()).toEqual(["attack roll normal"]);
  });

  test("control: Sap alone gives the first roll Disadvantage and no other", () => {
    const table = sapped(false);
    attackWith(table, "Shortsword");
    playsOut(table, [
      at(target),
      ["attack roll disadvantage", (t) => t.attackRoll([5, 9])],
    ]);
    nickAttack(table);
    playsOut(table, [at(second), roll(12), damage("1d6", [4])]);
    expect(table.hp(second)).toBe(18);
  });
});

describe("Bless, Bane and Heroic Inspiration on one attack roll", () => {
  function blessedAndBaned() {
    const table = playTable(
      battleOf("bless-bane-inspiration", {
        ally: {
          initiative: 40,
          spellClass: "cleric",
          spells: ["bless"],
          slots: oneSlot,
        },
        target: {
          initiative: 30,
          spellClass: "cleric",
          spells: ["bane"],
          slots: oneSlot,
        },
        striker: {
          initiative: 20,
          weapon: "weapon_longsword",
          heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
        },
      }),
    );
    castOn(table, "bless", [striker]);
    endTurnsUntil(table, target);
    castOn(table, "bane", [striker]);
    endTurnsUntil(table, striker);
    attackWith(table, "Longsword");
    plays(table, [at(target)]);
    expect(table.questions()).toEqual(["attack roll normal +1d4 -1d4"]);
    return table;
  }
  // 8 on the d20, +5, Bless 2, Bane 1: 14 against AC 15.
  const rolled = { total: 14, naturalD20: 8 } as const;

  test("the d20 can be rerolled and keeps both dice", () => {
    const table = blessedAndBaned();
    const question = table.hole("attackRoll");
    table.answer(attackRollFill(question, rolled));
    expect(table.questions()).toEqual([
      "attack roll normal +1d4 -1d4 or Heroic Inspiration",
    ]);
    table.answer(
      attackRollFill(table.hole("attackRoll"), {
        ...rolled,
        d20TestRerolls: [
          {
            kind: "reroll",
            effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
            replacement: {
              total: 16,
              d20TestRoll: { tag: "single", naturalD20: DieRollResult(10) },
            },
          },
        ],
      }),
    );
    playsOut(table, [damage("1d8", [4]), concentration(10, true)]);
    expect(table.hp(target)).toBe(15);
    expect(table.creatureFacts(striker)).toMatchObject({
      heroicInspiration: NO_HEROIC_INSPIRATION,
    });
  });

  describe("Heroic Inspiration on the Bless die", () => {
    let table: Table;
    beforeAll(() => {
      table = blessedAndBaned();
      table.answer(attackRollFill(table.hole("attackRoll"), rolled));
      expect(table.questions()).toEqual([
        "attack roll normal +1d4 -1d4 or Heroic Inspiration",
      ]);
    });
    // rules-glossary.md:867: "you can expend it to reroll any die immediately
    // after rolling it". 2 becomes 4, so the total becomes 16.
    test.fails("is accepted", () => {
      expect(
        table.refusal(
          attackRollFill(table.hole("attackRoll"), {
            ...rolled,
            d20TestRerolls: [
              {
                kind: "reroll",
                effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
                // The d20 stays 8. Only the added die changed.
                replacement: {
                  total: 16,
                  d20TestRoll: { tag: "single", naturalD20: DieRollResult(8) },
                },
              },
            ],
          }),
        ),
      ).toBeNull();
    });
  });
});

describe("Sanctuary on a creature that answers an attack", () => {
  function warded(spells: readonly string[]) {
    const table = playTable(
      battleOf("sanctuary-reaction-nick", {
        ally: {
          initiative: 30,
          spellClass: "cleric",
          spells: ["sanctuary"],
          slots: oneSlot,
        },
        striker: { initiative: 20, ...shortswordAndScimitar },
        target: { initiative: 10, spells, slots: oneSlot },
      }),
    );
    castOn(table, "sanctuary", [target]);
    endTurnsUntil(table, striker);
    attackWith(table, "Shortsword");
    plays(table, [at(target), ["Sanctuary save", (t) => t.ward("succeeds")]]);
    return table;
  }

  test("casting Shield ends the caster's own ward", () => {
    const table = warded(["shield"]);
    playsOut(table, [roll(12), shield()]);
    nickAttack(table);
    playsOut(table, [at(target), roll(17), damage("1d6", [4])]);
    expect(table.creatureFacts(target)).toMatchObject({ hp: 18, ac: 20 });
  });

  test("control: a creature that declines Shield keeps its ward", () => {
    const table = warded(["shield"]);
    playsOut(table, [
      roll(12),
      declines(target, REACTION_TO_HIT),
      damage("1d6", [4]),
    ]);
    nickAttack(table);
    plays(table, [at(target)]);
    expect(table.questions()).toEqual(["Sanctuary save"]);
  });

  test("casting Hellish Rebuke ends it too", () => {
    const table = warded(["hellish_rebuke"]);
    playsOut(table, [roll(12), damage("1d6", [4]), rebuke(true, [4, 6])]);
    nickAttack(table);
    // The Shortsword's hit gave Vex.
    playsOut(table, [
      at(target),
      ["attack roll advantage", (t) => t.attackRoll([12, 2])],
      damage("1d6", [4]),
    ]);
    expect(table.hp(striker)).toBe(17);
    expect(table.hp(target)).toBe(11);
  });

  test.each([{ vex: true }, { vex: false }])(
    "Hunter's Mark and Vex ($vex) stay with a ward's creature when an attack turns away",
    ({ vex }) => {
      const table = playTable(
        battleOf("sanctuary-retarget", {
          striker: {
            initiative: 20,
            ...shortswordAndScimitar,
            ...(vex
              ? {}
              : { masteries: [shortswordAndScimitar.masteries[1]!] }),
            spellClass: "ranger",
            spells: ["hunters_mark"],
            slots: oneSlot,
          },
          target: { initiative: 10 },
          second: { initiative: 5 },
          ally: {
            initiative: 1,
            spellClass: "cleric",
            spells: ["sanctuary"],
            slots: oneSlot,
          },
        }),
      );
      castOn(table, "hunters_mark", [target]);
      attackWith(table, "Shortsword");
      playsOut(table, [at(target), roll(12), damage("1d6+1d6", [4], [2])]);
      endTurnsUntil(table, ally);
      castOn(table, "sanctuary", [target]);
      endTurnsUntil(table, striker);
      attackWith(table, "Shortsword");
      playsOut(table, [
        at(target),
        ["Sanctuary save", (t) => t.ward(second)],
        roll(12),
        damage("1d6", [4]),
      ]);
      nickAttack(table);
      playsOut(table, [
        at(target),
        ["Sanctuary save", (t) => t.ward("succeeds")],
        vex
          ? ["attack roll advantage", (t) => t.attackRoll([3, 14])]
          : roll(14),
        damage("1d6+1d6", [4], [2]),
      ]);
      expect(table.hp(target)).toBe(7);
      expect(table.hp(second)).toBe(15);
    },
  );
});

describe("Savage Attacker with Great Weapon Fighting and Hunter's Mark", () => {
  function hit(units: readonly string[]) {
    const table = playTable(
      battleOf("savage-gwf-mark", {
        striker: {
          initiative: 20,
          weapon: "weapon_greatsword",
          units,
          spellClass: "ranger",
          spells: ["hunters_mark"],
          slots: oneSlot,
        },
        target: { initiative: 10 },
      }),
    );
    castOn(table, "hunters_mark", [target]);
    attackWith(table, "Greatsword");
    plays(table, [at(target), roll(12)]);
    return table;
  }

  test("rolls the weapon dice twice, uses one roll, and floors every die", () => {
    const table = hit(["feat_savage_attacker", "feat_great_weapon_fighting"]);
    playsOut(table, [
      casts("Use with this hit's damage roll"),
      [
        "damage 2d6+1d6",
        (t) =>
          t.damageWithFeats([[2, 6], [1]], {
            candidates: [
              [1, 2],
              [2, 6],
            ],
            uses: "second",
            floor: true,
          }),
      ],
    ]);
    // 3 (from 2) + 6 + 3, and the mark's 1 counts as 3.
    expect(table.hp(target)).toBe(7);
  });

  test("Great Weapon Fighting alone", () => {
    const table = hit(["feat_great_weapon_fighting"]);
    playsOut(table, [
      [
        "damage 2d6+1d6",
        (t) => t.damageWithFeats([[1, 2], [1]], { floor: true }),
      ],
    ]);
    // 3 + 3 + 3, and the mark's 1 counts as 3.
    expect(table.hp(target)).toBe(10);
  });

  test("control: without either feat", () => {
    const table = hit([]);
    playsOut(table, [damage("2d6+1d6", [1, 2], [1])]);
    expect(table.hp(target)).toBe(15);
  });
});

describe("Shield against a natural 20 with Graze and Hunter's Mark", () => {
  test.each([
    { natural: 20, role: "stays a Critical Hit", hp: 4 },
    { natural: 19, role: "control: is stopped, and Graze deals 3", hp: 19 },
  ])("$natural $role", ({ natural, hp }) => {
    const table = playTable(
      battleOf("natural-20-shield-graze", {
        striker: {
          initiative: 20,
          ...greatsword,
          spellClass: "ranger",
          spells: ["hunters_mark"],
          slots: oneSlot,
        },
        target: { initiative: 10, ac: 21, spells: ["shield"], slots: oneSlot },
      }),
    );
    castOn(table, "hunters_mark", [target]);
    attackWith(table, "Greatsword");
    playsOut(table, [
      at(target),
      roll(natural),
      shield(),
      natural === 20 ? damage("4d6+2d6", [1, 2, 3, 4], [2, 3]) : use("Graze"),
    ]);
    expect(table.creatureFacts(target)).toMatchObject({ hp, ac: 26 });
  });
});

describe("Rage's Resistance and a Force die on one hit", () => {
  test.each([
    { rages: true, mark: true, hp: 13 },
    { rages: true, mark: false, hp: 18 },
    { rages: false, mark: true, hp: 9 },
  ])("Rage $rages, Hunter's Mark $mark leave $hp", ({ rages, mark, hp }) => {
    const table = playTable(
      battleOf("rage-resistance-mark", {
        target: {
          initiative: 20,
          classes: [{ className: "barbarian", level: 1 }],
          resources: [rageResource()],
        },
        striker: {
          initiative: 10,
          weapon: "weapon_longsword",
          spellClass: "ranger",
          spells: ["hunters_mark"],
          slots: oneSlot,
        },
      }),
    );
    if (rages) {
      table.start("Rage", ({ subject }) => subject.tag === "unitFeature");
      expect(table.questions()).toEqual([]);
    }
    endTurnsUntil(table, striker);
    if (mark) castOn(table, "hunters_mark", [target]);
    attackWith(table, "Longsword");
    playsOut(table, [
      at(target),
      roll(12),
      mark ? damage("1d8+1d6", [5], [5]) : damage("1d8", [5]),
    ]);
    expect(table.hp(target)).toBe(hp);
  });
});

// spells.md:5145: "When a creature moves into or within the area, it takes 2d4
// Piercing damage for every 5 feet it travels."
describe("a creature that travels 5 feet in Spike Growth", () => {
  const druid = {
    spellClass: "druid",
    classes: [{ className: "druid", level: 3 }],
    spells: ["spike_growth"],
    slots: [{ spellLevel: 2, count: 1 }],
  } satisfies Partial<Hero>;

  function spikesBesideTarget(attacker: Partial<Hero> = {}) {
    const table = playTable(
      battleOf("spike-growth", {
        ally: { initiative: 30, ...druid },
        striker: { initiative: 20, ...attacker },
        target: { initiative: 10 },
      }),
    );
    castOn(table, "spike_growth", []);
    endTurnsUntil(table, striker);
    return table;
  }
  const rollFor = (table: Table) => {
    const holes = table.openHoles().filter(({ kind }) => kind === "rolledDice");
    return holes.map((hole) =>
      "areaMovementDistanceDamage" in hole
        ? hole.areaMovementDistanceDamage.targetId
        : "another roll",
    );
  };

  test("control: takes 2d4 when it walks", () => {
    const table = spikesBesideTarget();
    endTurnsUntil(table, target);
    const spikes = table
      .creature(ally)
      .activeEffects.find(({ kind }) => kind === "areaMovementDistanceDamage");
    if (spikes?.kind !== "areaMovementDistanceDamage")
      throw new Error("Expected Spike Growth.");
    walkFiveFeet(
      table,
      { difficultTerrain: "areaDifficultTerrain" },
      {
        kind: "areaDifficultTerrain",
        sources: [
          {
            kind: "areaMovementDistanceDamage",
            effectRef: spikes.effectRef,
            sourceCombatantId: ally,
            sourceProcedureRef: spikes.sourceProcedureRef,
            areaId: spikes.areaId,
            damageDistanceFeet: movementFeet(5),
          },
        ],
      },
    );
    expect(rollFor(table)).toEqual([target]);
    table.damage([3, 4]);
    expect(table.hp(target)).toBe(15);
  });

  describe("pushed with a Warhammer", () => {
    let table: Table;
    beforeAll(() => {
      table = spikesBesideTarget(mastered("weapon_warhammer", "mastery_push"));
      attackWith(table, "Warhammer");
      plays(table, [
        at(target),
        roll(12),
        order(["Use Push", DAMAGE], ["Use Push", DAMAGE]),
        use("Push"),
        ["where the push ends", (t) => t.pushed(target, 5)],
      ]);
    });
    test.fails("takes 2d4", () => {
      expect(rollFor(table)).toEqual([target]);
    });
  });

  describe("shoved", () => {
    let table: Table;
    beforeAll(() => {
      table = spikesBesideTarget();
      table.start(
        "Shove",
        ({ subject }) => subject.tag === "action" && subject.action === "shove",
      );
      table.aim(target);
      table.answer(
        shoveOutcomeFill(table.hole("shoveOutcome"), {
          succeeded: false,
          withoutRoll: true,
          failedEffect: {
            kind: "pushAway",
            disposition: {
              kind: "pushed",
              distanceFeet: movementFeet(5),
              destinationId: battleTablePositionId("in-the-spikes"),
              provokesOpportunityAttacks: false,
            },
          },
        }),
      );
    });
    test.fails("takes 2d4", () => {
      expect(rollFor(table)).toEqual([target]);
    });
  });

  describe("dragged by a grappler that walks beside the area", () => {
    let table: Table;
    beforeAll(() => {
      table = spikesBesideTarget();
      table.start(
        "Grapple",
        ({ subject }) =>
          subject.tag === "action" && subject.action === "grapple",
      );
      table.aim(target);
      table.answer(grappleOutcomeFill(table.hole("grappleOutcome"), false));
      walkFiveFeet(table, { draggedGrappledTargetIds: [target] });
    });
    test.fails("takes 2d4", () => {
      expect(rollFor(table)).toEqual([target]);
    });
  });
});
