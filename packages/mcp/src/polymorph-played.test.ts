// .references/srd-5.2.1/spells.md, "Polymorph", played from the casting to the
// end of the battle, with characters that the tools make.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { says } from "./cancelled-battle-action.test-support.ts";
import {
  type CharacterWishes,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  castsAt,
  failsSave,
  hits,
  losesConcentration,
  rolls,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  CASTER,
  FIGHTER,
  OGRE,
  SURFACES,
  Table,
  casts,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell, refuses } from "./impossible-spell-battle.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const COMMON = ["background_soldier", "species_human", "option_b"];
const SORCERER: CharacterWishes = {
  name: CASTER,
  classPath: [
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
  ],
  abilityScores: { str: 8, dex: 13, con: 14, int: 10, wis: 12, cha: 15 },
  options: [
    ...COMMON,
    "two_and_one:cha:con",
    "polymorph",
    "shield",
    "dispel_magic",
    "fire_bolt",
  ],
};
const FIGHTER_WISHES: CharacterWishes = {
  name: FIGHTER,
  classPath: [
    "class_fighter",
    "class_fighter",
    "class_fighter",
    "class_fighter",
    "class_fighter",
  ],
  abilityScores: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
  options: [...COMMON, "two_and_one:str:con", "weapon_longsword"],
};

const DIRE_WOLF = "stat_block_dire_wolf";
const BROWN_BEAR = "stat_block_brown_bear";
const OGRE_STAT_BLOCK = "stat_block_ogre";
const OGRE_HIT_POINTS = 68;
const DIRE_WOLF_HIT_POINTS = 22;

/** A Sorcerer, a Fighter and an Ogre take their turns in this order. */
async function startsBattle(table: Table) {
  const characters = [];
  for (const [wishes, initiative] of [
    [SORCERER, 20],
    [FIGHTER_WISHES, 15],
  ] as const)
    characters.push({
      kind: "characterSession",
      characterId: await createsCharacter(table, wishes),
      combatantId: wishes.name,
      initiative,
      ammunitionStocks: [],
    });
  await table.played("start_battle", {
    battleId: "battle:polymorph",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      ...characters,
      {
        kind: "statBlock",
        statBlockId: OGRE_STAT_BLOCK,
        combatantId: OGRE,
        initiative: 10,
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

const labels = async (table: Table) =>
  (await table.acts()).map(({ label }) => label);
const summaries = async (table: Table) =>
  (await table.acts()).map(({ summary }) => summary).join(" ");

const becomes = (statBlockId: string): Answer =>
  says("spellShapeShiftFormChoice", statBlockId);

const polymorphs = (table: Table, targetId: string, statBlockId: string) =>
  table.act(castsSpell("Polymorph"), [
    castsAt(targetId),
    failsSave(targetId),
    becomes(statBlockId),
  ]);

const named =
  (name: string) =>
  ({ label }: { readonly label: string }) =>
    label === name;

const BattleSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              hp: Schema.Number,
              tempHp: Schema.Number,
              size: Schema.String,
              origin: Schema.Struct({
                kind: Schema.String,
                statBlockId: Schema.optionalKey(Schema.String),
              }),
            }),
          ),
        }),
      }),
    }),
  }),
});

/** What the battle shows of the creature: its Hit Points and what it is now. */
async function shown(table: Table, id: string) {
  const { json } = await table.call("read_battle_state", {});
  const creature = Schema.decodeUnknownSync(BattleSchema)(
    json,
  ).operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === id,
  );
  if (creature === undefined) throw new Error(`${id} isn't in the battle.`);
  const { hp, tempHp, size, origin } = creature;
  return { hp, tempHp, size, form: origin.statBlockId ?? origin.kind };
}

const OGRE_ITSELF = {
  hp: OGRE_HIT_POINTS,
  tempHp: 0,
  size: "large",
  form: OGRE_STAT_BLOCK,
};
const OGRE_AS_WOLF = {
  ...OGRE_ITSELF,
  tempHp: DIRE_WOLF_HIT_POINTS,
  form: DIRE_WOLF,
};

const NOT_OFFERED =
  "Beast form choice must be one of the forms the spell offers.";
/** The one die of an attack's damage. */
const rollsDie = (result: number): Answer =>
  says("rolledDice", [{ results: [result] }]);

const END = "End Concentration";

const DispelHoleSchema = Schema.Struct({
  kind: Schema.Literal("ongoingSpellTargetChoice"),
  targetSpatialFactRequest: JsonSchema,
});

/** Dispel Magic on the Ogre, and the check for a spell of a higher level. */
const dispelsTheOgre: Answer = (hole) => {
  if (!Schema.is(DispelHoleSchema)(hole)) return undefined;
  const target = { kind: "combatant", combatantId: OGRE };
  return {
    value: target,
    spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
  };
};

const CancellationSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      actionCancellation: Schema.Struct({
        tool: Schema.Literal("cancel_battle_action"),
        arguments: JsonSchema,
      }),
    }),
  }),
});

/** The table calls off the act whose question is open. */
async function callsOff(table: Table): Promise<void> {
  const { json } = await table.call("read_battle_state", {});
  const { tool, arguments: args } =
    Schema.decodeUnknownSync(CancellationSchema)(json).operation.result
      .actionCancellation;
  const { refused, text } = await table.call(tool, args);
  expect(refused, text).toBe(false);
}

describe.each(SURFACES)("Polymorph played on the %s surface", (surface) => {
  it(
    "makes an Ogre a Dire Wolf until damage takes its last Temporary Hit Points",
    plays(surface, async (table) => {
      await polymorphs(table, OGRE, DIRE_WOLF);
      expect(await shown(table, OGRE)).toEqual(OGRE_AS_WOLF);
      await table.endTurn();
      await table.endTurn();

      // The wolf bites. Its 16 hits the Sorcerer, and not once it casts Shield.
      const offered = await summaries(table);
      expect(offered).toContain("Bite");
      expect(offered).not.toContain("Greatclub");
      const { hp } = await shown(table, CASTER);
      const bite = await table.act(casts("Bite"), [
        attacksFrom(CASTER, 5),
        rolls(16),
      ]);
      await table.react(bite, "castTriggeredReactionSpell", []);
      expect((await shown(table, CASTER)).hp).toBe(hp);
      await table.endTurn();

      await table.act(castsSpell("Fire Bolt"), [
        castsAt(OGRE, () => [], { distanceFeet: 60 }),
        hits,
        rollsSpellDamage(10, 9),
      ]);
      expect(await shown(table, OGRE)).toEqual({
        ...OGRE_AS_WOLF,
        tempHp: DIRE_WOLF_HIT_POINTS - 19,
      });
      expect(await labels(table)).toContain(END);
      await table.endTurn();

      // 8 and the Fighter's Strength modifier of 4: 3 end the form, 9 are left.
      await table.act(casts("with Longsword"), [
        attacksFrom(OGRE, 5),
        hits,
        says("triggeredUseDecision", "decline"),
        rollsDie(8),
      ]);
      expect(await shown(table, OGRE)).toEqual({
        ...OGRE_ITSELF,
        hp: OGRE_HIT_POINTS - 9,
      });
      await table.endTurn();
      const back = await summaries(table);
      expect(back).toContain("Greatclub");
      expect(back).not.toContain("Bite");
      await table.endTurn();
      expect(await labels(table)).not.toContain(END);
      await table.goesOn();
    }),
  );

  it(
    "gives an ally a Beast's attacks for its own acts, also in a game opened again",
    plays(surface, async (table) => {
      const before = await shown(table, FIGHTER);
      await polymorphs(table, FIGHTER, DIRE_WOLF);
      await table.endTurn();
      expect(await shown(table, FIGHTER)).toEqual({
        hp: before.hp,
        tempHp: DIRE_WOLF_HIT_POINTS,
        size: "large",
        form: DIRE_WOLF,
      });
      await table.reopen();
      const offered = await summaries(table);
      expect(offered).not.toContain("Longsword");
      expect(await labels(table)).not.toContain("Second Wind");
      await table.act(casts("Bite (roll damage)"), [
        attacksFrom(OGRE, 5),
        hits,
        rollsDie(10),
      ]);
      expect((await shown(table, OGRE)).hp).toBe(OGRE_HIT_POINTS - 13);
      await table.endTurn();
      await table.endTurn();

      await table.act(named(END), []);
      expect(await shown(table, FIGHTER)).toEqual(before);
      await table.endTurn();
      expect(await summaries(table)).toContain("with Longsword");
      expect(await labels(table)).toContain("Second Wind");
      await table.goesOn();
    }),
  );

  it(
    "returns a Fighter who is still a Beast to its sheet when the battle ends",
    plays(surface, async (table) => {
      await polymorphs(table, FIGHTER, DIRE_WOLF);
      await table.goesOn();
      const again = await table.call("start_battle", {
        battleId: "battle:after-polymorph",
        initiativeMode: "direct",
        companionAdmissions: [],
        initialCombatants: [
          {
            kind: "characterSession",
            characterId: "character:draft%3Afighter",
            combatantId: FIGHTER,
            initiative: 1,
            ammunitionStocks: [],
          },
        ],
      });
      expect(again.refused, again.text).toBe(false);
      expect(await shown(table, FIGHTER)).toMatchObject({
        tempHp: 0,
        form: "character",
      });
    }),
  );

  it(
    "leaves a target that succeeds on the save as it is",
    plays(surface, async (table) => {
      await table.act(castsSpell("Polymorph"), [
        castsAt(OGRE),
        says("savingThrowOutcome", {
          outcomes: [
            {
              targetId: OGRE,
              succeeded: true,
              d20TestRoll: { tag: "single", naturalD20: 19 },
            },
          ],
        }),
      ]);
      expect(await shown(table, OGRE)).toEqual(OGRE_ITSELF);
      expect(await labels(table)).not.toContain(END);
      await table.goesOn();
    }),
  );

  it(
    "ends when the Beast breaks the caster's Concentration",
    plays(surface, async (table) => {
      await polymorphs(table, OGRE, DIRE_WOLF);
      await table.endTurn();
      await table.endTurn();
      const bite = await table.act(casts("Bite (roll damage)"), [
        attacksFrom(CASTER, 5),
        hits,
      ]);
      await table.passesOnce(bite, [rollsDie(4), losesConcentration]);
      expect(await shown(table, OGRE)).toEqual(OGRE_ITSELF);
      await table.goesOn();
    }),
  );

  it(
    "ends when Dispel Magic is cast on the Beast",
    plays(surface, async (table) => {
      await polymorphs(table, OGRE, DIRE_WOLF);
      await table.endTurn();
      await table.endTurn();
      await table.endTurn();
      await table.act(castsSpell("Dispel Magic"), [
        dispelsTheOgre,
        says(
          "spellcastingAbilityCheck",
          { total: 14, d20TestRoll: { tag: "single", naturalD20: 10 } },
          { kind: "abilityCheck" },
        ),
      ]);
      expect(await shown(table, OGRE)).toEqual(OGRE_ITSELF);
      expect(await labels(table)).not.toContain(END);
      await table.goesOn();
    }),
  );

  it(
    "makes the caster itself a Beast, which casts nothing and can end the spell",
    plays(surface, async (table) => {
      const before = await shown(table, CASTER);
      await polymorphs(table, CASTER, BROWN_BEAR);
      expect(await shown(table, CASTER)).toMatchObject({
        hp: before.hp,
        form: BROWN_BEAR,
      });
      await table.endTurn();
      await table.endTurn();
      await table.endTurn();
      const offered = await summaries(table);
      expect(offered).not.toContain("Fire Bolt");
      expect(offered).not.toContain("Dispel Magic");
      await table.act(named(END), []);
      expect(await shown(table, CASTER)).toEqual(before);
      expect(await summaries(table)).toContain("Fire Bolt");
      await table.goesOn();
    }),
  );

  it(
    "refuses each wrong answer, and lets the table call off what has no roll yet",
    plays(surface, async (table) => {
      // The table doesn't say that the Ogre is in range and seen.
      await refuses(
        table,
        table.act(castsSpell("Polymorph"), [says("targetChoice", OGRE)]),
        "within range that the caster can see",
      );
      await callsOff(table);
      expect(await summaries(table)).toContain("Polymorph");

      let open = await refuses(
        table,
        table.act(castsSpell("Polymorph"), [
          castsAt(OGRE),
          failsSave(OGRE),
          becomes("stat_block_giant_scorpion"),
        ]),
        NOT_OFFERED,
        "spellShapeShiftFormChoice",
      );
      for (const wrong of [
        "stat_block_mammoth",
        OGRE_STAT_BLOCK,
        "stat_block_of_nothing",
      ])
        open = await refuses(
          table,
          table.settle(open, [becomes(wrong)]),
          NOT_OFFERED,
          "spellShapeShiftFormChoice",
        );
      // The save is rolled, so the caster has to choose a form now.
      const waiting = await table.call("read_battle_state", {});
      expect(Schema.is(CancellationSchema)(waiting.json)).toBe(false);
      await expect(table.endTurn()).rejects.toThrow("Not among");
      const ended = await table.call("end_battle", {});
      expect(ended.refused).toBe(true);
      expect(ended.text).toContain("pending battle fills");
      await table.settle(open, [becomes(DIRE_WOLF)]);
      expect(await shown(table, OGRE)).toEqual(OGRE_AS_WOLF);
      await table.goesOn();
    }),
  );
});

playsGoOnRecord(import.meta.filename);
