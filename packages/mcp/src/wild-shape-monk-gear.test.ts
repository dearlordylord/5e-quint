// A Monk / Druid made with the creation tools, whose gear merges with a Wild
// Shape form or is used by it. .references/srd-5.2.1/classes.md:5137 (Martial
// Arts): "while you are unarmed or wielding only Monk weapons and you aren't
// wearing armor or wielding a Shield." classes.md:3584 (Wild Shape): "Worn
// equipment functions as normal" and "Equipment that merges with the form has no
// effect while you're in that form." ASSUMPTIONS.md A198.
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  declines,
  failsSave,
  hits,
  noting,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import {
  MONK,
  dealsDamageFirst,
  takes,
} from "./wild-shape-monk.test-support.ts";

const levels = (monk: number, druid: number): readonly string[] => [
  ...Array<string>(monk).fill("class_monk"),
  ...Array<string>(druid).fill("class_druid"),
];

/** What the sheet of a Druid 2, and of a Druid 7, has to say besides. */
const DRUID_2 = {
  druidWildShapeKnownFormStatBlockIds: [
    "stat_block_wolf",
    "stat_block_spider",
    "stat_block_baboon",
    "stat_block_rat",
  ],
};
const DRUID_7 = {
  druidWildShapeKnownFormStatBlockIds: [
    ...DRUID_2.druidWildShapeKnownFormStatBlockIds,
    "stat_block_cat",
    "stat_block_frog",
  ],
  druidCircleLand: { land: "arid" },
};

/** A Human Soldier with these Monk and Druid levels, beside an Ogre on its turn. */
async function startsMonkAndOgre(
  table: Table,
  [firstClass = "", ...laterClasses]: readonly string[],
  options: readonly string[],
  finalize: Json = DRUID_2,
): Promise<void> {
  const characterId = await createsCharacter(table, {
    name: MONK,
    classPath: [firstClass, ...laterClasses],
    abilityScores: { str: 8, dex: 15, con: 12, int: 10, wis: 14, cha: 13 },
    options: [
      "background_soldier",
      "species_human",
      "two_and_one:dex:con",
      "option_b",
      "feat_ability_score_improvement",
      "ability_score:dex:+2:max20",
      ...options,
    ],
    finalize,
  });
  await table.played("start_battle", {
    battleId: "battle:wild-shape-monk-gear",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId,
        combatantId: MONK,
        initiative: 20,
        ammunitionStocks: [],
      },
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 10,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
}

const DispositionHoleSchema = Schema.Struct({
  candidates: Schema.Array(JsonSchema),
});

/** The form uses the gear of these kinds, and the rest merges with it. */
const uses =
  (worn: readonly string[] = [], limbs = "cannotHandleObjects"): Answer =>
  (hole) =>
    hole.kind === "wildShapeEquipmentDisposition"
      ? {
          value: {
            formLimbs: { kind: limbs },
            choices: Schema.decodeUnknownSync(DispositionHoleSchema)(
              hole,
            ).candidates.map((item) =>
              worn.includes(String(item.kind))
                ? {
                    item,
                    disposition: "worn",
                    practicality: { kind: "practicalToWear" },
                  }
                : { item, disposition: "merges" },
            ),
          },
        }
      : undefined;

const labelled =
  (label: string) =>
  (act: { readonly label: string }): boolean =>
    act.label === label;

const attacksWith =
  (name: string) =>
  ({ summary }: { readonly summary: string }): boolean =>
    summary === `Take the Attack action with ${name}.`;

const labels = async (table: Table) =>
  (await table.acts()).map(({ label }) => label);

const BONUS_STRIKE = "Martial Arts Bonus Unarmed Strike";

/** Twos on every die, and none of the uses that the hit offers. */
const ROLLS_AND_DECLINES = [dealsDamageFirst, rollsTwos, declines];

/** An attack that hits the Ogre, and what it asked. */
async function strikesOgre(
  table: Table,
  match: Parameters<Table["act"]>[0],
  onHit: readonly Answer[] = ROLLS_AND_DECLINES,
) {
  const before = hitPointsOf(await table.played("read_battle_state", {}), OGRE);
  const questions: Json[] = [];
  const played = await table.act(match, [
    noting(questions),
    attacksFrom(OGRE, 5),
    hits,
    ...onHit,
  ]);
  return { ...asked(questions), damage: lost(before, played) };
}

const lost = (
  before: number | undefined,
  played: Parameters<typeof hitPointsOf>[0],
) => (before ?? 0) - (hitPointsOf(played, OGRE) ?? 0);

const DamageDiceSchema = Schema.Struct({
  damageDice: Schema.Struct({
    groups: Schema.Array(
      Schema.Struct({ dice: Schema.Number, dieSize: Schema.Number }),
    ),
  }),
});

/** The attack bonus, the damage dice and the uses that the questions named. */
const asked = (questions: readonly Json[]) => ({
  attackBonus: questions.find(({ kind }) => kind === "attackRoll")?.attackBonus,
  damageDice: questions
    .filter(({ kind }) => kind === "rolledDice")
    .flatMap((hole) =>
      Schema.decodeUnknownSync(DamageDiceSchema)(hole).damageDice.groups.map(
        ({ dice, dieSize }) => `${dice}d${dieSize}`,
      ),
    ),
  uses: questions
    .filter(({ kind }) => kind === "triggeredUseDecision")
    .map(({ label }) => label),
});

const ReadyHoleSchema = Schema.Struct({
  kind: Schema.Literal("readyDeclaration"),
  responseChoices: Schema.Array(JsonSchema),
});
const isOwnStrike = Schema.is(
  Schema.Struct({
    selection: Schema.Struct({
      attackAbility: Schema.Literal("dex"),
      attackDamageType: Schema.Literal("bludgeoning"),
    }),
  }),
);

/**
 * Readies the character's Unarmed Strike: like the Quarterstaff before it, it
 * deals Bludgeoning with Dexterity.
 */
const readiesStrike: Answer = (hole) => {
  if (!Schema.is(ReadyHoleSchema)(hole)) return undefined;
  const response = hole.responseChoices.filter(isOwnStrike).at(-1);
  return response && { value: { trigger: "The Ogre attacks", response } };
};

/** Primal Strike's extra damage, of its four types the Fire. */
const addsFire: Answer = ({ kind, choices }) =>
  kind === "triggeredUseDecision" &&
  Array.isArray(choices) &&
  choices.includes("fire")
    ? { value: "fire" }
    : undefined;

/** The Monk's next turn: it leaves the form with a Bonus Action, and the battle ends. */
async function leavesFormAndEnds(table: Table): Promise<void> {
  await table.endTurn();
  await table.endTurn();
  await table.act(labelled("Wild Shape"), []);
  await table.goesOn();
}

const SHIELD_AND_STAFF = ["equipment_shield", "weapon_quarterstaff"];

describe.each(SURFACES)(
  "a Monk's gear in a Wild Shape form on the %s surface",
  (surface) => {
    // The Monk 5's Martial Arts die is a d8. The Spider (Str 2, Dex 14, CR 0,
    // PB +2, animals.md:5822) strikes with Dexterity: +4 to hit, 1d8 + 2.
    test("a Shield that merged leaves the strike and the Bonus Unarmed Strike the Martial Arts die", async () => {
      await Table.open(surface, async (table) => {
        await startsMonkAndOgre(table, levels(5, 2), SHIELD_AND_STAFF);
        expect(await labels(table)).not.toContain(BONUS_STRIKE);
        await table.act(labelled("Wild Shape: Spider"), [uses()]);
        const strike = {
          attackBonus: 4,
          damageDice: ["1d8"],
          uses: ["Stunning Strike"],
          damage: 4,
        };
        expect(await strikesOgre(table, attacksWith("Unarmed Strike"))).toEqual(
          strike,
        );
        await table.endTurn();
        await table.endTurn();
        expect(await strikesOgre(table, labelled(BONUS_STRIKE))).toEqual(
          strike,
        );
        await leavesFormAndEnds(table);
      });
    }, 180_000);

    // The Wolf (Str 14, Dex 15, CR 1/4, PB +2): +4 to hit, and "Bludgeoning
    // damage equal to 1 plus your Strength modifier" (rules-glossary.md,
    // "Unarmed Strike"). Flurry of Blows, "two Unarmed Strikes as a Bonus
    // Action", and Stunning Strike, "a Monk weapon or an Unarmed Strike", name
    // no condition of armor.
    test("a Shield that the form wields takes the die and the Bonus Unarmed Strike, not Stunning Strike and Flurry of Blows", async () => {
      await Table.open(surface, async (table) => {
        await startsMonkAndOgre(table, levels(5, 2), SHIELD_AND_STAFF);
        await table.act(labelled("Wild Shape: Wolf"), [uses(["shield"])]);
        const strike = {
          attackBonus: 4,
          damageDice: [],
          uses: ["Stunning Strike"],
          damage: 3,
        };
        expect(
          await strikesOgre(table, attacksWith("Unarmed Strike"), [
            dealsDamageFirst,
            takes("Stunning Strike"),
            failsSave(OGRE),
          ]),
        ).toEqual(strike);
        await table.endTurn();
        await table.endTurn();
        const offered = await labels(table);
        expect(offered).not.toContain(BONUS_STRIKE);
        expect(offered).toContain("Monk's Focus: Flurry of Blows");
        await table.act(labelled("Monk's Focus: Flurry of Blows"), []);
        const flurry = labelled("Flurry of Blows Unarmed Strike");
        const open = { ...strike, uses: expect.arrayContaining(strike.uses) };
        expect(
          await strikesOgre(table, flurry, [dealsDamageFirst, declines]),
        ).toEqual(open);
        expect(
          await strikesOgre(table, flurry, [dealsDamageFirst, declines]),
        ).toEqual(open);
        await leavesFormAndEnds(table);
      });
    }, 180_000);

    // The Baboon (Str 8, Dex 14): the staff's d6 becomes the d8, Dexterity
    // replaces Strength, and a weapon's attack keeps the character's own
    // Proficiency Bonus, +3 at level 7 (A198).
    test("a Shield that merged leaves the Quarterstaff in the Baboon's hands a Monk weapon", async () => {
      await Table.open(surface, async (table) => {
        await startsMonkAndOgre(table, levels(5, 2), SHIELD_AND_STAFF);
        await table.act(labelled("Wild Shape: Baboon"), [
          uses(["mainWeapon"], "canHandleObjects"),
        ]);
        expect(
          await strikesOgre(table, attacksWith("Quarterstaff (Dexterity)")),
        ).toMatchObject({ attackBonus: 5, damageDice: ["1d8"], damage: 4 });
        await leavesFormAndEnds(table);
      });
    }, 180_000);

    // rules-glossary.md:1203 (Ready). The Monk readies the strike with its own
    // Dexterity (+4). The Wolf's Strength and Dexterity are +2 each, and a tie
    // is Strength.
    test("a strike readied before the Wolf form is released with the Wolf's numbers", async () => {
      await Table.openSaved(surface, async (table) => {
        await startsMonkAndOgre(table, levels(5, 2), ["weapon_quarterstaff"]);
        await table.act(labelled("Ready"), [readiesStrike]);
        await table.act(labelled("Wild Shape: Wolf"), [uses()]);
        await table.endTurn();
        // The Monk keeps its Reaction for the strike, so it deflects nothing.
        await table.passes(
          await table.act(casts("Greatclub"), [attacksFrom(MONK, 5), hits]),
          [rollsTwos],
        );
        await table.reopen();
        const offered = await table.act(casts("Report Ready Trigger"), []);
        expect(offeredCommands(offered)).toEqual(["releaseReadiedAttack"]);
        await table.reopen();
        const questions: Json[] = [];
        const released = await table.react(offered, "releaseReadiedAttack", [
          noting(questions),
          attacksFrom(OGRE, 5),
          hits,
          ...ROLLS_AND_DECLINES,
        ]);
        expect(asked(questions)).toMatchObject({
          attackBonus: 4,
          damageDice: ["1d8"],
        });
        expect(lost(hitPointsOf(offered, OGRE), released)).toBe(4);
        await table.endTurn();
        await table.act(labelled("Wild Shape"), []);
        await table.goesOn();
      });
    }, 180_000);

    // classes.md:3612 (Primal Strike): "Once on each of your turns when you hit a
    // creature with an attack roll using a weapon or a Beast form's attack in
    // Wild Shape". The Monk 1's die is a d6.
    test("Primal Strike adds to the strike of a Druid 7 / Monk 1 once a turn", async () => {
      await Table.open(surface, async (table) => {
        await startsMonkAndOgre(
          table,
          levels(1, 7),
          ["weapon_quarterstaff", "primal_strike"],
          DRUID_7,
        );
        await table.act(labelled("Wild Shape: Spider"), [uses()]);
        await table.endTurn();
        await table.endTurn();
        expect(
          await strikesOgre(table, labelled(BONUS_STRIKE), [
            rollsTwos,
            addsFire,
          ]),
        ).toMatchObject({
          attackBonus: 4,
          damageDice: ["1d6", "1d8"],
          damage: 6,
        });
        expect(
          await strikesOgre(table, attacksWith("Unarmed Strike"), [rollsTwos]),
        ).toEqual({
          attackBonus: 4,
          damageDice: ["1d6"],
          uses: [],
          damage: 4,
        });
        await leavesFormAndEnds(table);
      });
    }, 180_000);
  },
);
