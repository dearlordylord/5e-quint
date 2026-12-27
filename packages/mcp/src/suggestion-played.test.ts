// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-suggested-activity
// .references/srd-5.2.1/spells.md, "Suggestion", played from the casting to the
// end of the battle, with a Sorcerer that the tools make.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { BattleActionCancellationGuidanceSchema } from "./battle-action-cancellation-guidance.ts";
import { says } from "./cancelled-battle-action.test-support.ts";
import {
  type CharacterWishes,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import { conditionsOf } from "./chosen-target-battle.test-support.ts";
import {
  attacksFrom,
  castsAt,
  failsSave,
  hits,
  noting,
  rolls,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  CASTER,
  type Json,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell } from "./impossible-spell-battle.test-support.ts";
import {
  castsAtOnly,
  dispelsOn,
  dispelsTheOnlySpell,
} from "./spell-target-answers.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const SORCERER: CharacterWishes = {
  name: CASTER,
  classPath: [
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
    "class_sorcerer",
  ],
  abilityScores: { str: 8, dex: 13, con: 14, int: 10, wis: 12, cha: 15 },
  options: [
    "background_soldier",
    "species_human",
    "option_b",
    "two_and_one:cha:con",
    "fire_bolt",
    "suggestion",
    "shield",
    "dispel_magic",
  ],
};

const ogre = (combatantId: string, initiative: number) => ({
  kind: "statBlock",
  statBlockId: "stat_block_ogre",
  combatantId,
  initiative,
  ammunitionStocks: [],
  admissionSource: { kind: "encounterParticipant" },
});

/** The Sorcerer goes first, against two Ogres. */
const plays =
  (surface: (typeof SURFACES)[number], play: (table: Table) => Promise<void>) =>
  () =>
    Table.openSaved(surface, async (table) => {
      const characterId = await createsCharacter(table, SORCERER);
      await table.played("start_battle", {
        battleId: "battle:suggestion",
        initiativeMode: "direct",
        companionAdmissions: [],
        initialCombatants: [
          {
            kind: "characterSession",
            characterId,
            combatantId: CASTER,
            initiative: 20,
            ammunitionStocks: [],
          },
          ogre(OGRE, 10),
          ogre(SECOND_OGRE, 5),
        ],
      });
      await play(table);
    });

const HearingHoleSchema = Schema.Struct({
  targetHearingFactRequest: JsonSchema,
  spellTargetSpatialFactRequest: Schema.Struct({
    visibility: Schema.Literal("requiresSight"),
  }),
});

const hearingAsked = (hole: Json): Json =>
  Schema.decodeUnknownSync(HearingHoleSchema)(hole).targetHearingFactRequest;

/** The caster speaks to the Ogre, which hears and understands it or doesn't. */
const suggestsToOgre =
  (understands = true): Answer =>
  (hole) => {
    const named = castsAtOnly(OGRE)(hole);
    if (named === undefined) return undefined;
    const { targetHearingFactRequest } =
      Schema.decodeUnknownSync(HearingHoleSchema)(hole);
    return {
      ...named,
      spatialFacts: [
        ...Schema.decodeUnknownSync(Schema.Array(JsonSchema))(
          named.spatialFacts,
        ),
        ...(understands
          ? [{ ...targetHearingFactRequest, targetId: OGRE }]
          : []),
      ],
    };
  };

const RelationshipHoleSchema = Schema.Struct({
  questions: Schema.Array(Schema.Struct({ questionId: Schema.String })),
});

/** Whether whoever damaged the Ogre is an ally of the caster. */
const isCastersAlly =
  (answer: boolean): Answer =>
  (hole) =>
    hole.kind === "damageRelationshipDecisions"
      ? {
          answers: Schema.decodeUnknownSync(RelationshipHoleSchema)(
            hole,
          ).questions.map(({ questionId }) => ({ questionId, answer })),
        }
      : undefined;

const ogreIsCharmed = async (table: Table): Promise<boolean> =>
  (await conditionsOf(table, OGRE))?.includes("charmed") === true;

const actSummaries = async (table: Table): Promise<readonly string[]> =>
  (await table.acts()).map(({ label, summary }) => `${label} ${summary}`);

/** The question of this kind that the table was asked. */
const asked = (questions: readonly Json[], kind: string): Json => {
  const question = questions.find((hole) => hole.kind === kind);
  if (question === undefined) throw new Error(`Nobody asked ${kind}.`);
  return question;
};

const CancellationSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      actionCancellation: BattleActionCancellationGuidanceSchema,
    }),
  }),
});

async function withdrawsCast(table: Table): Promise<void> {
  const { json } = await table.call("read_battle_state", {});
  const { actionCancellation: guidance } =
    Schema.decodeUnknownSync(CancellationSchema)(json).operation.result;
  if (guidance.kind === "unavailable") throw new Error(guidance.reason);
  const { refused, text } = await table.call(guidance.tool, guidance.arguments);
  expect(refused, text).toBe(false);
}

const ACTIVITY_COMPLETED = "Completes the Activity of Suggestion";
const CONCENTRATING = "End Concentration";

const offers = async (table: Table, act: string): Promise<boolean> =>
  (await actSummaries(table)).some((summary) => summary.includes(act));

const strikesOgre = (asAlly: boolean): readonly Answer[] => [
  attacksFrom(OGRE, 5),
  hits,
  rollsTwos,
  isCastersAlly(asAlly),
];

const savesAgainstIt = says("savingThrowOutcome", {
  outcomes: [
    {
      targetId: OGRE,
      succeeded: true,
      d20TestRoll: { tag: "single", naturalD20: 19 },
    },
  ],
});

/** The second Spell Slot level that the caster can use for the spell. */
const secondActOf = (spell: string) => {
  let seen = 0;
  return (act: { readonly summary: string }) =>
    castsSpell(spell)(act) && ++seen === 2;
};

async function endTurns(table: Table, count: number): Promise<void> {
  for (let ended = 0; ended < count; ended += 1) await table.endTurn();
}

const persuadesOgre = (table: Table) =>
  table.act(castsSpell("Suggestion"), [suggestsToOgre(), failsSave(OGRE)]);

// spells.md "Suggestion": "The target must succeed on a Wisdom saving throw or
// have the Charmed condition for the duration or until you or your allies deal
// damage to the target."
describe.each(SURFACES)("Suggestion on the %s surface", (surface) => {
  it(
    "charms the Ogre until the table reports its activity done",
    plays(surface, async (table) => {
      // The table is asked whether the Ogre hears and understands.
      const questions: Json[] = [];
      await expect(
        table.act(castsSpell("Suggestion"), [
          noting(questions),
          suggestsToOgre(false),
        ]),
      ).rejects.toThrow(
        "The spell's target must hear and understand the caster.",
      );
      const targets = asked(questions, "spellTargetList");
      await table.settle(
        await table.answer(undefined, {
          kind: targets.kind,
          holeId: targets.holeId,
          ...suggestsToOgre()(targets),
        }),
        [failsSave(OGRE)],
      );
      expect(await ogreIsCharmed(table)).toBe(true);
      expect(await offers(table, CONCENTRATING)).toBe(true);
      await table.endTurn();

      await table.act(casts(ACTIVITY_COMPLETED), []);
      expect(await ogreIsCharmed(table)).toBe(false);
      expect(await offers(table, ACTIVITY_COMPLETED)).toBe(false);
      await endTurns(table, 2);
      expect(await offers(table, CONCENTRATING)).toBe(false);
      await table.goesOn();
    }),
  );

  it(
    "refuses each wrong answer and lets the cast be withdrawn",
    plays(surface, async (table) => {
      const questions: Json[] = [];
      const answers = async (hole: Json, fill: Json) =>
        table.settle(
          await table.answer(undefined, {
            kind: hole.kind,
            holeId: hole.holeId,
            ...fill,
          }),
          [noting(questions)],
        );
      const namesTargets =
        (...targetIds: readonly string[]): Answer =>
        (hole) =>
          hole.kind === "spellTargetList"
            ? { ...suggestsToOgre()(hole), value: { targetIds } }
            : undefined;
      const namesNobody = async (
        casting: Parameters<Table["act"]>[0],
      ): Promise<Json> => {
        questions.length = 0;
        await expect(
          table.act(casting, [noting(questions), namesTargets()]),
        ).rejects.toThrow("Spell must target at least 1 creature.");
        return asked(questions, "spellTargetList");
      };
      const withLevelThreeSlot = await namesNobody(secondActOf("Suggestion"));
      await withdrawsCast(table);
      const targets = await namesNobody(castsSpell("Suggestion"));
      const right = { ...suggestsToOgre()(targets) };
      const outOfRange =
        "Spell targets must be combatants within the selected spell's supported range.";
      for (const [fill, message] of [
        [
          { value: { targetIds: [OGRE, SECOND_OGRE] } },
          "Spell can target at most 1 creatures.",
        ],
        [{ value: { targetIds: [SECOND_OGRE] } }, outOfRange],
        [{ value: { targetIds: ["nobody"] } }, outOfRange],
        [{ spatialFacts: [] }, outOfRange],
      ] as const)
        await expect(answers(targets, { ...right, ...fill })).rejects.toThrow(
          message,
        );
      // The Ogre is in sight and range, and the hearing fact is about something else.
      const { spatialFacts: seen } = { ...castsAtOnly(OGRE)(targets) };
      for (const wrong of [
        { targetId: SECOND_OGRE },
        { targetId: OGRE, casterId: SECOND_OGRE },
        { ...hearingAsked(withLevelThreeSlot), targetId: OGRE },
      ])
        await expect(
          answers(targets, {
            ...right,
            spatialFacts: [
              ...Schema.decodeUnknownSync(Schema.Array(JsonSchema))(seen),
              // refused-fact: it answers for another creature, caster or casting.
              { ...hearingAsked(targets), ...wrong },
            ],
          }),
        ).rejects.toThrow(
          "The spell's target must hear and understand the caster.",
        );
      await withdrawsCast(table);
      expect(await ogreIsCharmed(table)).toBe(false);

      const otherSave =
        "Target-list save-gate spell Saving Throw outcomes must match the selected targets.";
      // The slot is still there. Now the Ogre is named, and its save asked.
      await expect(
        table.act(castsSpell("Suggestion"), [
          suggestsToOgre(),
          noting(questions),
          failsSave(SECOND_OGRE),
        ]),
      ).rejects.toThrow(otherSave);
      const save = asked(questions, "savingThrowOutcome");
      await expect(answers(save, { value: { outcomes: [] } })).rejects.toThrow(
        "Target-list save-gate spell must include at least one target Saving Throw outcome.",
      );
      await answers(save, { ...failsSave(OGRE)(save) });
      expect(await ogreIsCharmed(table)).toBe(true);
      await table.act(casts(ACTIVITY_COMPLETED), []);
      await table.goesOn();
    }),
  );

  it(
    "keeps the Ogre charmed while the caster turns a blow with Shield",
    plays(surface, async (table) => {
      await persuadesOgre(table);
      await table.endTurn();
      await table.endTurn();
      const hit = await table.act(casts("Greatclub"), [
        attacksFrom(CASTER, 5),
        rolls(15),
      ]);
      const shielded = await table.react(hit, "castTriggeredReactionSpell", []);
      expect(hitPointsOf(shielded, CASTER)).toBe(hitPointsOf(hit, CASTER));
      expect(reactionIsAvailable(shielded, CASTER)).toBe(false);
      expect(await ogreIsCharmed(table)).toBe(true);
      await table.act(casts(ACTIVITY_COMPLETED), []);
      expect(await ogreIsCharmed(table)).toBe(false);
      await table.goesOn();
    }),
  );

  it(
    "does nothing to an Ogre that saves",
    plays(surface, async (table) => {
      await table.act(castsSpell("Suggestion"), [
        suggestsToOgre(),
        savesAgainstIt,
      ]);
      expect(await ogreIsCharmed(table)).toBe(false);
      expect(await offers(table, CONCENTRATING)).toBe(false);
      await table.goesOn();
    }),
  );

  it(
    "ends when an ally of the caster damages the Ogre, not when anyone else does",
    plays(surface, async (table) => {
      await persuadesOgre(table);
      expect(await ogreIsCharmed(table)).toBe(true);
      expect(await offers(table, CONCENTRATING)).toBe(true);
      await table.endTurn();

      await table.endTurn();
      await table.act(casts("Greatclub"), strikesOgre(false));
      expect(await ogreIsCharmed(table)).toBe(true);

      // A round later the table says the other Ogre has changed sides.
      await endTurns(table, 3);
      await table.act(casts("Greatclub"), strikesOgre(true));
      expect(await ogreIsCharmed(table)).toBe(false);
      expect(await offers(table, ACTIVITY_COMPLETED)).toBe(false);
      await table.endTurn();
      expect(await offers(table, CONCENTRATING)).toBe(false);
      await table.goesOn();
    }),
  );

  it(
    "ends when the caster damages the Ogre",
    plays(surface, async (table) => {
      await persuadesOgre(table);
      await endTurns(table, 3);
      await table.act(castsSpell("Fire Bolt"), [
        castsAt(OGRE, undefined, { distanceFeet: 60 }),
        hits,
        rollsSpellDamage(3, 4),
      ]);
      expect(await ogreIsCharmed(table)).toBe(false);
      expect(await offers(table, CONCENTRATING)).toBe(false);
      await table.goesOn();
    }),
  );

  it.each([
    { named: "the Ogre", aim: dispelsOn(OGRE) },
    { named: "the spell on it", aim: dispelsTheOnlySpell },
  ])("ends when Dispel Magic is cast on $named", ({ aim }) =>
    plays(surface, async (table) => {
      await persuadesOgre(table);
      await endTurns(table, 3);
      await table.act(castsSpell("Dispel Magic"), [aim]);
      expect(await ogreIsCharmed(table)).toBe(false);
      expect(await offers(table, ACTIVITY_COMPLETED)).toBe(false);
      expect(await offers(table, CONCENTRATING)).toBe(false);
      await table.goesOn();
    })(),
  );
});

playsGoOnRecord(import.meta.filename);
