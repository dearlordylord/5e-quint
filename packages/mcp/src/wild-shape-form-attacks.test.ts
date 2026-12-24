// A Druid readies the attacks of its Wild Shape forms, and takes Opportunity
// Attacks with them, on both surfaces.
import { combatantId } from "@dnd/battle-runtime";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { finalizeCharacterDraft } from "@dnd/character-creation-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
  unitLibrary,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import {
  attacksFrom,
  declines,
  hits,
  noting,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Battle,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";

const DRUID = "druid";

/** A Druid 4 who knows these forms, on its turn before an Ogre's. */
function druidAndOgre(): Battle {
  const finalized = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: "draft:form-druid",
      unitLibrary,
      fixtureOptionIds: manifestFixtureOptionIds,
      progression: testProgression(unitLibrary, unitId("class_druid"), 4),
    }),
    unitLibrary,
  });
  if (finalized.tag !== "ready") throw new Error("Expected a legal Druid.");
  const druid = characterSheet({
    characterIdText: "character:druid",
    combatantId: combatantId(DRUID),
    build: finalized.build,
    initiative: 20,
    druidCircleLand: { land: "arid" },
    druidWildShapeKnownFormStatBlockIds: [
      "stat_block_rat",
      "stat_block_riding_horse",
      "stat_block_spider",
      "stat_block_wolf",
      "stat_block_ape",
      "stat_block_crocodile",
    ].map(statBlockId),
  });
  return {
    sheets: [druid.sheet],
    session: battleSessionFromSheets({
      battleIdText: "battle:form-attacks",
      characters: [druid],
      monsters: [
        monsterBattleInput(
          combatantId(OGRE),
          10,
          srdStatBlock(statBlockId("stat_block_ogre")),
        ),
      ],
    }),
  };
}

type Form = "Wolf" | "Ape" | "Crocodile";

/**
 * Each form's attacks as Ready lists them, and the damage they deal when every
 * die shows 2. An attack with dice is listed with rolled and with printed
 * damage.
 */
const FORM_ATTACKS = {
  Wolf: [
    ["Bite, rolled", 4],
    ["Bite, printed", 5],
    ["Unarmed Strike", 3],
  ],
  Ape: [
    ["Fist, rolled", 5],
    ["Fist, printed", 5],
    ["Rock, rolled", 7],
    ["Rock, printed", 10],
    ["Unarmed Strike", 4],
  ],
  Crocodile: [
    ["Bite, rolled", 4],
    ["Bite, printed", 6],
    ["Unarmed Strike", 3],
  ],
} as const satisfies Record<Form, readonly (readonly [string, number])[]>;

const FORMS: readonly Form[] = ["Wolf", "Ape", "Crocodile"];
/** Each attack once: its printed damage is the same attack. */
const EACH_ATTACK = FORMS.flatMap((form) =>
  FORM_ATTACKS[form]
    .filter(([attack]) => !attack.endsWith("printed"))
    .map(([attack, damage]) => [form, attack, damage] as const),
);

const DispositionHoleSchema = Schema.Struct({
  kind: Schema.Literal("wildShapeEquipmentDisposition"),
  candidates: Schema.Array(Schema.Unknown),
});

const mergesEquipment: Answer = (hole) =>
  Schema.is(DispositionHoleSchema)(hole)
    ? {
        value: {
          formLimbs: { kind: "cannotHandleObjects" },
          choices: hole.candidates.map((item) => ({
            item,
            disposition: "merges",
          })),
        },
      }
    : undefined;

const ReadyHoleSchema = Schema.Struct({
  kind: Schema.Literal("readyDeclaration"),
  responseChoices: Schema.Array(JsonSchema),
});

/** Readies this attack, of all those the form has. */
const readiesAttack =
  (form: Form, attack: string): Answer =>
  (hole) => {
    if (!Schema.is(ReadyHoleSchema)(hole)) return undefined;
    const listed = FORM_ATTACKS[form].map(([name]): string => name);
    const attacks = hole.responseChoices.filter(
      ({ kind }) => kind === "attack",
    );
    expect(attacks).toHaveLength(listed.length);
    return {
      value: {
        trigger: "The Ogre attacks or walks away",
        response: attacks[listed.indexOf(attack)],
      },
    };
  };

const walksAway =
  (threats: readonly Json[] = []): Answer =>
  (hole) =>
    hole.kind === "movement"
      ? {
          value: {
            speedKind: "walk",
            path: [
              {
                distanceFeet: 10,
                activity: "ordinary",
                difficultTerrain: "none",
                movesCloserThroughDirectionalArea: false,
                draggedGrappledTargetIds: [],
              },
            ],
            provokedOpportunityAttacks: threats,
          },
        }
      : undefined;

/** The end of a hit: no rider, and twos on every die. */
const plainly: readonly Answer[] = [hits, declines, rollsTwos];

const assumes = (table: Table, form: Form) =>
  table.act(({ label }) => label === `Wild Shape: ${form}`, [mergesEquipment]);

const leavesForm = (table: Table) =>
  table.act(({ label }) => label === "Wild Shape", []);

const readies = (table: Table, form: Form, attack: string) =>
  table.act(({ label }) => label === "Ready", [readiesAttack(form, attack)]);

const reportsTrigger = (table: Table) =>
  table.act(casts("Report Ready Trigger"), []);

const ogreAttacks = (table: Table) =>
  table.act(casts("Greatclub"), [attacksFrom(DRUID, 5), ...plainly]);

const ogreWalksAway = (table: Table, threats?: readonly Json[]) =>
  table.act(({ label }) => label === "Move", [walksAway(threats)]);

type Played = Awaited<ReturnType<Table["played"]>>;
const ogreLost = (before: Played, after: Played) =>
  (hitPointsOf(before, OGRE) ?? 0) - (hitPointsOf(after, OGRE) ?? 0);

/** The Druid's next turn: it leaves its form, and the battle ends. */
async function druidLeavesFormAndBattleEnds(table: Table) {
  await table.endTurn();
  await leavesForm(table);
  await table.goesOn();
}

// .references/srd-5.2.1/rules-glossary.md:1203 (Ready): "you choose the action
// you will take in response to that trigger". classes.md:3580 (Wild Shape):
// "Your game statistics are replaced by the Beast's stat block", so the Beast's
// attacks are the Druid's.
describe.each(SURFACES)(
  "a Wild Shape form's attacks on the %s surface",
  (surface) => {
    it.each(EACH_ATTACK)(
      "the %s's %s is readied, saved and released at the creature that hit",
      async (form, attack, damage) => {
        await Table.playSaved(surface, druidAndOgre(), async (table) => {
          await assumes(table, form);
          await readies(table, form, attack);
          await table.reopen();
          await table.endTurn();
          await ogreAttacks(table);
          const offered = await reportsTrigger(table);
          expect(offeredCommands(offered)).toEqual(["releaseReadiedAttack"]);
          await table.reopen();
          const released = await table.react(offered, "releaseReadiedAttack", [
            attacksFrom(OGRE, 5),
            ...plainly,
          ]);
          expect(ogreLost(offered, released)).toBe(damage);
          expect(reactionIsAvailable(released, DRUID)).toBe(false);
          await druidLeavesFormAndBattleEnds(table);
        });
      },
    );

    it("the Ape's Rock is released at a creature that walked away", async () => {
      await Table.playSaved(surface, druidAndOgre(), async (table) => {
        await assumes(table, "Ape");
        await readies(table, "Ape", "Rock, rolled");
        await table.endTurn();
        await ogreWalksAway(table);
        await table.reopen();
        const offered = await reportsTrigger(table);
        const released = await table.react(offered, "releaseReadiedAttack", [
          attacksFrom(OGRE, 15),
          ...plainly,
        ]);
        expect(ogreLost(offered, released)).toBe(7);
        await druidLeavesFormAndBattleEnds(table);
      });
    });

    it.each(["Bite, rolled", "Unarmed Strike"])(
      "the Wolf's %s doesn't reach a creature that walked away, and the Reaction stays",
      async (attack) => {
        await Table.playSaved(surface, druidAndOgre(), async (table) => {
          await assumes(table, "Wolf");
          await readies(table, "Wolf", attack);
          await table.endTurn();
          await ogreWalksAway(table);
          const offered = await reportsTrigger(table);
          const ended = await table.react(offered, "releaseReadiedAttack", [
            attacksFrom(OGRE, 15),
          ]);
          expect(ogreLost(offered, ended)).toBe(0);
          expect(reactionIsAvailable(ended, DRUID)).toBe(true);
          await druidLeavesFormAndBattleEnds(table);
        });
      },
    );

    it.each([
      ["Wolf", "Bite, rolled"],
      ["Ape", "Rock, printed"],
      ["Crocodile", "Unarmed Strike"],
    ] as const)(
      "the %s's readied %s has no release once the form has ended",
      async (form, attack) => {
        await Table.playSaved(surface, druidAndOgre(), async (table) => {
          await assumes(table, form);
          await table.endTurn();
          await table.endTurn();
          await readies(table, form, attack);
          await leavesForm(table);
          await table.reopen();
          await table.endTurn();
          await ogreAttacks(table);
          const reported = await reportsTrigger(table);
          expect(offeredCommands(reported)).toEqual([]);
          await table.reopen();
          await table.goesOn();
        });
      },
    );

    // playing-the-game.md, "Opportunity Attacks": "make one melee attack with a
    // weapon or an Unarmed Strike".
    it.each([
      ["Bite", 4],
      ["Unarmed Strike", 3],
    ])(
      "the Wolf's %s answers a creature that leaves its reach",
      async (attack, damage) => {
        await Table.playSaved(surface, druidAndOgre(), async (table) => {
          await assumes(table, "Wolf");
          const questions: Json[] = [];
          await table.act(casts(`Attack action with ${attack}`), [
            noting(questions),
            attacksFrom(OGRE, 5),
            ...plainly,
          ]);
          await table.endTurn();
          const provoked = await ogreWalksAway(table, [
            {
              reactorId: DRUID,
              distanceFeet: 5,
              ...attackSelection(questions),
            },
          ]);
          expect(offeredCommands(provoked)).toEqual(["opportunityAttack"]);
          await table.reopen();
          const struck = await table.react(provoked, "opportunityAttack", [
            attacksFrom(OGRE, 5),
            ...plainly,
          ]);
          expect(ogreLost(provoked, struck)).toBe(damage);
          expect(reactionIsAvailable(struck, DRUID)).toBe(false);
          await druidLeavesFormAndBattleEnds(table);
        });
      },
    );
  },
);

const AttackQuestionSchema = Schema.Struct({
  attack: Schema.Struct({ selection: JsonSchema }),
});

/** How the attack's own question names it. */
function attackSelection(questions: readonly Json[]): Json {
  const question = questions.find(Schema.is(AttackQuestionSchema));
  if (question === undefined) throw new Error("No attack was asked about.");
  return question.attack.selection;
}
