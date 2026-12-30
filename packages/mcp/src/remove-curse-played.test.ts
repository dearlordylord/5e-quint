// .references/srd-5.2.1/spells.md, "Remove Curse", played from the casting to
// the end of the battle, with characters that the tools make.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  type CharacterWishes,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  castsAt,
  failsSave,
  hits,
  misses,
  noting,
  rolls,
} from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  CASTER,
  type Json,
  OGRE,
  SURFACES,
  Table,
  WARLOCK,
  casts,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { choosesObject } from "./heated-object-answers.test-support.ts";
import { castsSpell, refuses } from "./impossible-spell-battle.test-support.ts";
import { cancelsAction } from "./cancelled-action.test-support.ts";
import { isConcentrating, stateOf } from "./open-battle.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const COMMON = ["species_human", "option_b"];
const RING = "ring";

const HEXER: CharacterWishes = {
  name: WARLOCK,
  classPath: ["class_warlock"],
  abilityScores: { str: 8, dex: 13, con: 14, int: 10, wis: 12, cha: 15 },
  options: [
    ...COMMON,
    "background_soldier",
    "two_and_one:cha:con",
    "hex",
    "eldritch_blast",
  ],
};
/** Two level 3 Spell Slots, and Shield from the Sage's Magic Initiate. */
const CLERIC: CharacterWishes = {
  name: CASTER,
  classPath: [
    "class_cleric",
    "class_cleric",
    "class_cleric",
    "class_cleric",
    "class_cleric",
  ],
  abilityScores: { str: 13, dex: 12, con: 14, int: 8, wis: 15, cha: 10 },
  options: [
    ...COMMON,
    "background_sage",
    "two_and_one:wis:con",
    "bestow_curse",
    "remove_curse",
  ],
  byQuestion: {
    origin_feat_magic_initiate_level_one_spell_choice: ["shield"],
  },
};

/** The tools make the characters. The Warlock goes first and the Cleric last. */
async function startsBattle(table: Table) {
  const characters = [];
  for (const [wishes, initiative] of [
    [HEXER, 20],
    [CLERIC, 10],
  ] as const)
    characters.push({
      kind: "characterSession",
      characterId: await createsCharacter(table, wishes),
      combatantId: wishes.name,
      initiative,
      ammunitionStocks: [],
    });
  await table.played("start_battle", {
    battleId: "battle:remove-curse",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      ...characters,
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 15,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
}

const plays =
  (surface: (typeof SURFACES)[number], play: (table: Table) => Promise<void>) =>
  () =>
    Table.openSaved(surface, async (table) => {
      await startsBattle(table);
      await play(table);
    });

const castsRemoveCurse = (table: Table, target: Answer) =>
  table.act(castsSpell("Remove Curse"), [target]);

const choosesStrength: Answer = (hole) =>
  hole.kind === "abilityChoice" ? { value: "str" } : undefined;

/** The Warlock hexes the Cleric, and it is the Ogre's turn. */
async function hexesCleric(table: Table) {
  await table.act(castsSpell("Hex"), [castsAt(CASTER), choosesStrength]);
  await table.endTurn();
}

const CurseChoiceHoleSchema = Schema.Struct({
  choices: Schema.Array(
    Schema.StructWithRest(Schema.Struct({ kind: Schema.String }), [JsonSchema]),
  ),
});

/** The curse that hampers the creature's attacks against who laid it. */
const hampersAttacks: Answer = (hole) =>
  hole.kind === "spellCurseChoice"
    ? {
        value: Schema.decodeUnknownSync(CurseChoiceHoleSchema)(
          hole,
        ).choices.find(
          ({ kind }) => kind === "attacksAgainstCasterDisadvantage",
        ),
      }
    : undefined;

/** The Ogre misses the Cleric. Returns how it rolls the attack. */
async function rollModeOfOgresAttack(table: Table): Promise<unknown> {
  const questions: Json[] = [];
  await table.act(casts("Greatclub"), [
    attacksFrom(CASTER, 5),
    noting(questions),
    misses,
  ]);
  return questions.find(({ kind }) => kind === "attackRoll")?.rollMode;
}

/** The Warlock's Eldritch Blast hits the Cleric, and each of its dice shows a 2. */
async function blastsCleric(table: Table, dice: readonly string[]) {
  const before = await table.played("read_battle_state", {});
  const offered = await table.act(castsSpell("Eldritch Blast"), [
    castsAt(CASTER, () => [], { distanceFeet: 30 }),
    hits,
  ]);
  // The Cleric could cast Shield.
  const blasted = await table.passes(offered, [
    ({ kind, label }) =>
      kind === "rolledDice" &&
      label === `Spell attack 1 damage (${dice.join("+")})`
        ? { value: dice.map(() => ({ results: [2] })) }
        : undefined,
  ]);
  expect(hitPointsOf(blasted, CASTER)).toBe(
    Number(hitPointsOf(before, CASTER)) - 2 * dice.length,
  );
}

/** The Warlock's turn ends, then the Ogre's, or as many turns as `turns` says. */
async function endsTurnsUntilCleric(table: Table, turns = 2) {
  for (let turn = 1; turn <= turns; turn += 1) await table.endTurn();
}

/** Names the target, but doesn't say that the Cleric touches it. */
const untouched =
  (kind: "targetChoice" | "objectTargetChoice", value: string): Answer =>
  (hole) =>
    hole.kind === kind ? { value, spatialFacts: [] } : undefined;

const NOT_IN_REACH =
  "A curse removal spell's target must be a creature within reach.";
const NOT_TOUCHED =
  "A curse removal spell's object must be one that the caster touches.";

describe.each(SURFACES)("Remove Curse on the %s tools", (surface) => {
  it(
    "ends a Hex and its Concentration, after Shield has stopped a hit on the hexed Cleric",
    plays(surface, async (table) => {
      await hexesCleric(table);
      const offered = await table.act(casts("Greatclub"), [
        attacksFrom(CASTER, 5),
        rolls(15),
      ]);
      expect(offeredCommands(offered)).toContain("castTriggeredReactionSpell");
      const missed = await table.react(
        offered,
        "castTriggeredReactionSpell",
        [],
      );
      const unhurt = hitPointsOf(missed, CASTER);
      expect(isConcentrating(missed, WARLOCK)).toBe(true);
      await table.endTurn();

      const freed = await castsRemoveCurse(table, castsAt(CASTER));
      expect(isConcentrating(freed, WARLOCK)).toBe(false);
      expect(hitPointsOf(freed, CASTER)).toBe(unhurt);
      await table.endTurn();

      // Without Hex's 1d6.
      await blastsCleric(table, ["1d10-force"]);
      await table.goesOn();
    }),
  );

  it(
    "ends the Bestow Curse that its own caster laid, with the Concentration on it",
    plays(surface, async (table) => {
      await endsTurnsUntilCleric(table);
      const cursed = await table.act(castsSpell("Bestow Curse"), [
        castsAt(OGRE),
        failsSave(OGRE),
        hampersAttacks,
      ]);
      expect(isConcentrating(cursed, CASTER)).toBe(true);
      await table.endTurn();
      await table.endTurn();
      expect(await rollModeOfOgresAttack(table)).toBe("disadvantage");
      await table.endTurn();

      const freed = await castsRemoveCurse(table, castsAt(OGRE));
      expect(isConcentrating(freed, CASTER)).toBe(false);
      await table.endTurn();
      await table.endTurn();
      expect(await rollModeOfOgresAttack(table)).toBeUndefined();
      await table.goesOn();
    }),
  );

  it(
    "leaves the Hex on the Cleric when the Cleric touches something else",
    plays(surface, async (table) => {
      await hexesCleric(table);
      await table.endTurn();
      const ring = await castsRemoveCurse(table, choosesObject(RING));
      expect(isConcentrating(ring, WARLOCK)).toBe(true);
      await endsTurnsUntilCleric(table, 3);
      const ogre = await castsRemoveCurse(table, castsAt(OGRE));
      expect(isConcentrating(ogre, WARLOCK)).toBe(true);
      // Both level 3 Spell Slots are spent.
      expect((await table.acts()).some(castsSpell("Remove Curse"))).toBe(false);
      await table.endTurn();

      await blastsCleric(table, ["1d10-force", "1d6-necrotic"]);
      await table.goesOn();
    }),
  );

  it.each([
    [
      "a creature that isn't touched",
      untouched("targetChoice", CASTER),
      NOT_IN_REACH,
    ],
    ["nobody's name", castsAt("nobody"), NOT_IN_REACH],
    [
      "a creature behind Total Cover",
      castsAt(OGRE, () => [], { cover: "total" }),
      "Total Cover prevents directly targeting this spell target.",
    ],
    [
      "a creature that is too far away",
      castsAt(OGRE, () => [], { distanceFeet: 10 }),
      "doesn't ask for spellTarget.distanceFeet",
    ],
    [
      "an object that isn't touched",
      untouched("objectTargetChoice", RING),
      NOT_TOUCHED,
    ],
  ] as const)("refuses %s, and can be called off", (_target, wrong, message) =>
    plays(surface, async (table) => {
      await hexesCleric(table);
      await table.endTurn();
      const before = await stateOf(table);
      await refuses(table, castsRemoveCurse(table, wrong), message);
      await cancelsAction(table);
      expect(await stateOf(table)).toEqual(before);
      const freed = await castsRemoveCurse(table, castsAt(CASTER));
      expect(isConcentrating(freed, WARLOCK)).toBe(false);
      await table.goesOn();
    })(),
  );
});

playsGoOnRecord(import.meta.filename);
