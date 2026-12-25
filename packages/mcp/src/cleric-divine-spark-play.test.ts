// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.magic-action-restore-or-save-damage
// SRD 5.2.1 classes.md, Divine Spark: "As a Magic action, you point your Holy
// Symbol at another creature you can see within 30 feet of yourself and focus
// divine energy at it. Roll 1d8 and add your Wisdom modifier. You either
// restore Hit Points to the creature equal to that total or force the creature
// to make a Constitution saving throw. On a failed save, the creature takes
// Necrotic or Radiant damage (your choice) equal to that total. On a successful
// save, the creature takes half as much damage (round down)."
// The table makes a Cleric 2 and a Tiefling Warlock 2 with the creation tools,
// starts the battle with an Ogre, and plays Divine Spark from the act the tools
// offer to end_battle. The Cleric's own Resistance lowers the damage to the
// Warlock, and the Warlock answers it with Hellish Rebuke.
// spells.md, "Resistance": "When the creature takes damage of the chosen type
// before the spell ends, the creature reduces the total damage taken by 1d4."
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { initialProgressionFill } from "../test-support/creation-hole-ids.ts";
import {
  attacksFrom,
  castsAt,
  declines,
  failsSave,
  keepsConcentration,
  noting,
  reportsAsAsked,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Json,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const CLERIC = "cleric";
const WARLOCK = "warlock";
const OGRE = "ogre";

const ChoicesSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      creationInputs: Schema.Array(
        Schema.Struct({ holeId: Schema.String, fillSchema: Schema.Unknown }),
      ),
    }),
  }),
});
const OptionsSchema = Schema.Struct({
  properties: Schema.Struct({
    optionIds: Schema.Struct({
      minItems: Schema.Number,
      items: Schema.Union([
        Schema.Struct({ enum: Schema.Array(Schema.String) }),
        Schema.Struct({
          anyOf: Schema.Array(
            Schema.Struct({ enum: Schema.Array(Schema.String) }),
          ),
        }),
      ]),
    }),
  }),
});
const FinalizedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      finalization: Schema.Struct({ tag: Schema.Literal("ready") }),
    }),
  }),
});

/**
 * Makes a character with the creation tools. Each question they ask takes
 * the pick named by the end of its id, or else its first options.
 */
async function created(
  table: Table,
  draftId: string,
  base: readonly Json[],
  picks: Readonly<Record<string, readonly string[]>>,
): Promise<void> {
  await table.call("create_character_draft", { draftId });
  let fills: readonly Json[] = base;
  for (let revision = 0; fills.length > 0; revision += 1) {
    const { refused, text, json } = await table.call(
      "apply_character_creation_choices",
      { draftId, expectedRevision: revision, fills },
    );
    if (refused) throw new Error(text);
    fills = Schema.decodeUnknownSync(ChoicesSchema)(
      json,
    ).operation.result.creationInputs.map(({ holeId, fillSchema }) => {
      const { optionIds } =
        Schema.decodeUnknownSync(OptionsSchema)(fillSchema).properties;
      const options =
        "enum" in optionIds.items
          ? optionIds.items.enum
          : optionIds.items.anyOf.flatMap((member) => member.enum);
      const pick = Object.entries(picks).find(([key]) =>
        holeId.endsWith(key),
      )?.[1];
      return {
        kind: "choice",
        holeId,
        optionIds: pick ?? options.slice(0, optionIds.minItems),
      };
    });
  }
  const { json } = await table.call("finalize_character", { draftId });
  Schema.decodeUnknownSync(FinalizedSchema)(json);
}

const firstChoices = (
  classUnitId: string,
  species: string,
  scores: Json,
): readonly Json[] => [
  initialProgressionFill([classUnitId, classUnitId]),
  {
    kind: "choice",
    holeId: "cc:draft:draft.background",
    optionIds: ["background_acolyte"],
  },
  { kind: "choice", holeId: "cc:draft:draft.species", optionIds: [species] },
  {
    kind: "abilityScores",
    holeId: "cc:draft:draft.abilityScoreGeneration",
    method: "standardArray",
    value: scores,
  },
  {
    kind: "choice",
    holeId: "cc:draft:draft.languages",
    optionIds: ["Dwarvish", "Goblin"],
  },
  {
    kind: "choice",
    holeId: "cc:draft:draft.alignment",
    optionIds: ["lawful_good"],
  },
];

/** Wisdom 17: the modifier is +3 and the spell save DC is 8 + 2 + 3 = 13. */
async function createsCleric(table: Table) {
  await created(
    table,
    "draft:cleric",
    firstChoices("class_cleric", "species_human", {
      str: 8,
      dex: 12,
      con: 14,
      int: 10,
      wis: 15,
      cha: 13,
    }),
    {
      background_ability_score_increase: ["two_and_one:wis:cha"],
      class_cantrip_choices: ["resistance", "sacred_flame", "guidance"],
    },
  );
}

/** 17 Hit Points, with Hellish Rebuke prepared. */
async function createsWarlock(table: Table) {
  await created(
    table,
    "draft:warlock",
    firstChoices("class_warlock", "species_tiefling", {
      str: 8,
      dex: 13,
      con: 14,
      int: 12,
      wis: 10,
      cha: 15,
    }),
    {
      class_prepared_spell_choices: ["hellish_rebuke", "hex", "bane"],
      background_ability_score_increase: ["two_and_one:cha:int"],
      fiendish_legacy: ["infernal"],
      species_lineage_spellcasting_ability: ["cha"],
      equipment_purchase: ["weapon_dagger"],
    },
  );
}

async function startsBattle(table: Table) {
  const character = (name: string, initiative: number) => ({
    kind: "characterSession",
    characterId: `character:draft%3A${name}`,
    combatantId: name,
    initiative,
    ammunitionStocks: [],
  });
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:divine-spark",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      character(CLERIC, 20),
      character(WARLOCK, 15),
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
  if (refused) throw new Error(text);
}

const isDivineSpark = ({ label }: { readonly label: string }) =>
  label === "Divine Spark";

const EFFECT_QUESTION =
  "Restore Hit Points, or deal Necrotic or Radiant damage";
const chooses =
  (value: string): Answer =>
  (hole) =>
    hole.kind === "unitFeatureDecision" && hole.label === EFFECT_QUESTION
      ? { value }
      : undefined;

const SpellTargetFillSchema = Schema.Struct({
  spatialFacts: Schema.NonEmptyArray(
    Schema.Record(Schema.String, Schema.Unknown),
  ),
});
const RangeRequestSchema = Schema.Struct({
  targetSpatialFactRequest: Schema.Struct({
    kind: Schema.Literal("unitFeatureVisibleTargetWithinRange"),
    actorId: Schema.String,
    sourceProcedureRef: Schema.String,
    rangeFeet: Schema.Number,
  }),
});
/** The table reports that the Cleric sees the creature within 30 feet. */
const seenWithinRange = (hole: Json, targetId: string, place: Json = {}) => ({
  ...Schema.decodeUnknownSync(RangeRequestSchema)(hole)
    .targetSpatialFactRequest,
  targetId,
  ...place,
});
const SEEN = {
  hasSightLine: true,
  illumination: "brightLight",
  cover: "none",
};
/** Names the creature, with the facts the question asks for. */
const pointsAt =
  (targetId: string): Answer =>
  (hole) =>
    hole.kind === "targetChoice" && Schema.is(RangeRequestSchema)(hole)
      ? {
          value: targetId,
          spatialFacts: [
            seenWithinRange(hole, targetId),
            ...("damageTakenReactionRequests" in hole
              ? reportsAsAsked(hole)
              : []),
          ],
        }
      : undefined;
const rolls =
  (...results: readonly number[]): Answer =>
  (hole) =>
    hole.kind === "rolledDice" &&
    String(hole.label).startsWith("Healing or damage")
      ? { value: [{ results }] }
      : undefined;
const RESISTANCE_DIE = "Resistance damage reduction (1d4)";
const resists =
  (result: number): Answer =>
  (hole) =>
    hole.kind === "rolledDice" && hole.label === RESISTANCE_DIE
      ? { value: [{ results: [result] }] }
      : undefined;
/** Casts Resistance on the Warlock, who is willing, against Radiant damage. */
const wardsAgainstRadiant: readonly Answer[] = [
  (hole) => {
    const fill = castsAt(WARLOCK)(hole);
    if (fill === undefined) return undefined;
    const [spellTarget] = Schema.decodeUnknownSync(SpellTargetFillSchema)(
      fill,
    ).spatialFacts;
    return {
      ...fill,
      spatialFacts: [
        spellTarget,
        { ...spellTarget, kind: "spellTargetKnownWilling" },
      ],
    };
  },
  (hole) =>
    hole.kind === "damageTypeChoice" ? { value: "radiant" } : undefined,
];
const succeedsOnSave =
  (targetId: string): Answer =>
  (hole) =>
    hole.kind === "savingThrowOutcome"
      ? {
          value: {
            outcomes: [
              {
                targetId,
                succeeded: true,
                d20TestRoll: { tag: "single", naturalD20: 18 },
              },
            ],
          },
        }
      : undefined;

const ogreHits: Answer = (hole) =>
  hole.kind === "attackRoll"
    ? { value: { total: 20, d20TestRoll: { tag: "single", naturalD20: 15 } } }
    : undefined;
const ogreRollsEights: Answer = (hole) =>
  hole.kind === "rolledDice" && hole.damageDice !== undefined
    ? { value: [{ results: [8, 8] }] }
    : undefined;
const ordinaryDamage: Answer = (hole) =>
  hole.kind === "attackDamageDisposition"
    ? { value: { kind: "ordinaryDamage" } }
    : undefined;

const QuestionSchema = Schema.Struct({
  kind: Schema.String,
  holeId: Schema.String,
});
const OpenSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          holes: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
        }),
      }),
    }),
  }),
});

/**
 * The open question. A regular host has sent no answer to the act's first
 * question yet; the act names that one.
 */
async function openQuestion(table: Table): Promise<Json> {
  const { json } = await table.call("read_battle_state", {});
  const [hole] = Schema.is(OpenSchema)(json)
    ? json.operation.result.envelope.frontier.holes
    : ((await table.acts()).find(isDivineSpark)?.initialHoles ?? []);
  if (!Schema.is(QuestionSchema)(hole)) throw new Error("No question is open.");
  return hole;
}
const openId = async (table: Table) =>
  Schema.decodeUnknownSync(QuestionSchema)(await openQuestion(table)).holeId;

const InvalidSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      result: Schema.Struct({
        tag: Schema.Literal("invalid"),
        message: Schema.String,
      }),
    }),
  }),
});
const RefusedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      details: Schema.Struct({ message: Schema.String }),
    }),
  }),
});

/**
 * Gives each wrong answer to the open question, and returns what the tools
 * say to each. The question stays open.
 */
async function refusals(
  table: Table,
  wrong: readonly Json[],
): Promise<readonly string[]> {
  const messages: string[] = [];
  for (const fill of wrong) {
    const { kind, holeId } = Schema.decodeUnknownSync(QuestionSchema)(
      await openQuestion(table),
    );
    const { json, refused } = await table.tries({ kind, holeId, ...fill });
    messages.push(
      refused
        ? Schema.decodeUnknownSync(RefusedSchema)(json).operation.result.details
            .message
        : Schema.decodeUnknownSync(InvalidSchema)(json).operation.result.result
            .message,
    );
    expect(await openId(table)).toBe(holeId);
  }
  return messages;
}

/** What the host reads; the keys of the acts are new after each selection. */
async function stateOf(table: Table): Promise<unknown> {
  const { text } = await table.call("read_battle_state", {});
  return JSON.parse(text.replaceAll(/"act:[0-9a-f]{32}"/gu, '"act"'));
}

/** Gives these answers, which leave the next question open. */
async function answersUpTo(table: Table, answers: readonly Answer[]) {
  await expect(
    table.settle(await table.played("read_battle_state", {}), answers),
  ).rejects.toThrow("Nobody answers");
}

const CancellationSchema = Schema.Struct({
  kind: Schema.Literal("available"),
  tool: Schema.Literal("cancel_battle_action"),
  arguments: Schema.Record(Schema.String, Schema.Unknown),
});
const ReadSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({ actionCancellation: Schema.Unknown }),
  }),
  chatGptBattleOperations: Schema.optionalKey(
    Schema.Struct({ cancellation: Schema.Unknown }),
  ),
});

async function cancels(table: Table) {
  const { operation, chatGptBattleOperations } = Schema.decodeUnknownSync(
    ReadSchema,
  )((await table.call("read_battle_state", {})).json);
  const { tool, arguments: args } = Schema.decodeUnknownSync(
    CancellationSchema,
  )(
    chatGptBattleOperations?.cancellation ??
      operation.result.actionCancellation,
  );
  const { refused, text } = await table.call(tool, args);
  expect(refused, text).toBe(false);
}

const TargetInputSchema = Schema.Struct({
  chatGptBattleOperations: Schema.Struct({
    inputs: Schema.Tuple([
      Schema.Struct({
        instructions: Schema.Array(Schema.String),
        fillSchema: Schema.Unknown,
      }),
    ]),
  }),
});

const CharactersSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      characters: Schema.Array(
        Schema.Struct({
          characterId: Schema.String,
          hitPoints: Schema.Struct({ current: Schema.Number }),
          resources: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
        }),
      ),
    }),
  }),
});

describe.each(SURFACES)("Divine Spark on the %s surface", (surface) => {
  it("is played from the act the tools offer to the end of the battle", async () => {
    await Table.open(surface, async (table) => {
      await createsCleric(table);
      await createsWarlock(table);
      await startsBattle(table);
      await table.act(casts("Resistance"), wardsAgainstRadiant);
      await table.endTurn();
      await table.endTurn();
      await table.endTurn();
      const before = await stateOf(table);
      const acts = await table.acts();
      expect(acts.filter(isDivineSpark)).toHaveLength(1);

      // Each wrong answer is refused, and then the act is cancelled.
      await expect(table.act(isDivineSpark, [])).rejects.toThrow(
        "Nobody answers",
      );
      const [notAnEffect, notAChoice] = await refusals(table, [
        { value: "use" },
        { value: "fireDamage" },
      ]);
      expect(notAnEffect).toBe(
        "Choose to restore Hit Points, or one of the damage types.",
      );
      expect(notAChoice).toContain('"radiantDamage"');
      const { kind, holeId } = Schema.decodeUnknownSync(QuestionSchema)(
        await openQuestion(table),
      );
      await table.answer(undefined, { kind, holeId, value: "radiantDamage" });
      const target = await openQuestion(table);
      expect(target).toMatchObject({
        kind: "targetChoice",
        label: "Another creature you can see within 30 feet",
        choices: [WARLOCK, OGRE],
        targetSightRequest: { kind: "actorSeesTarget", actorId: CLERIC },
        targetSpatialFactRequest: { rangeFeet: 30 },
      });
      const sightFacts = (place: Json) => ({
        sightFacts: { ...SEEN, ...place },
      });
      expect(
        await refusals(table, [
          { value: CLERIC, spatialFacts: [seenWithinRange(target, CLERIC)] },
          { value: OGRE, spatialFacts: [] },
          { value: OGRE, spatialFacts: [seenWithinRange(target, WARLOCK)] },
          {
            value: OGRE,
            spatialFacts: [
              seenWithinRange(
                target,
                OGRE,
                sightFacts({ hasSightLine: false, distanceFeet: 20 }),
              ),
            ],
          },
          {
            value: OGRE,
            spatialFacts: [
              seenWithinRange(target, OGRE, sightFacts({ distanceFeet: 35 })),
            ],
          },
          {
            value: OGRE,
            spatialFacts: [
              seenWithinRange(
                target,
                OGRE,
                sightFacts({ cover: "total", distanceFeet: 10 }),
              ),
            ],
          },
        ]),
      ).toEqual([
        "The target must be another creature the user can see.",
        "The target requires the table-supplied target evidence its hole asks for.",
        "The target requires the table-supplied target evidence its hole asks for.",
        "The user can't see the target.",
        "The sightFacts put the target beyond the feature's range.",
        "The sightFacts put the target behind Total Cover.",
      ]);
      await cancels(table);
      expect(await stateOf(table)).toEqual(before);

      // Radiant damage at the Warlock: 5 + 3 = 8, halved on its save, less 3.
      const questions: Json[] = [];
      await expect(
        table.act(isDivineSpark, [noting(questions), chooses("radiantDamage")]),
      ).rejects.toThrow("Nobody answers");
      if (surface === "chatgpt") {
        const [input] = Schema.decodeUnknownSync(TargetInputSchema)(
          (await table.call("read_battle_state", {})).json,
        ).chatGptBattleOperations.inputs;
        expect(input.instructions).toContain(
          "Supply one spatialFacts entry matching targetSpatialFactRequest for each chosen target, confirming that it is visible, within range and not behind Total Cover (a window it is seen through can give Total Cover).",
        );
        expect(JSON.stringify(input.fillSchema)).toContain(
          '"damageSourceWithinReactionRange"',
        );
      }
      await answersUpTo(table, [noting(questions), pointsAt(WARLOCK)]);
      expect(
        await refusals(table, [
          { value: [{ results: [9] }] },
          { value: [{ results: [3, 5] }] },
        ]),
      ).toEqual([
        "filled die roll 9 is outside d8",
        "filled dice count does not match current phase",
      ]);
      await answersUpTo(table, [noting(questions), rolls(5)]);
      expect(await openQuestion(table)).toMatchObject({
        kind: "savingThrowOutcome",
        ability: "con",
        dc: { kind: "fixed", dc: 13 },
        targetIds: [WARLOCK],
      });
      expect(
        await refusals(table, [
          {
            value: {
              outcomes: [
                {
                  targetId: OGRE,
                  succeeded: false,
                  d20TestRoll: { tag: "single", naturalD20: 3 },
                },
              ],
            },
          },
          { value: { outcomes: [] } },
        ]),
      ).toEqual(
        Array<string>(2).fill(
          "The Saving Throw answer must name only the target, with the facts its hole asks for.",
        ),
      );
      const asked = [
        ...new Map(questions.map((hole) => [hole.holeId, hole])).values(),
      ];
      expect(
        asked.map(({ kind, label }) => `${String(kind)}: ${String(label)}`),
      ).toEqual([
        `unitFeatureDecision: ${EFFECT_QUESTION}`,
        "targetChoice: Another creature you can see within 30 feet",
        "rolledDice: Healing or damage (1d8 + Wisdom modifier)",
        "savingThrowOutcome: Constitution Saving Throw against the damage",
      ]);
      expect(asked[1]).toMatchObject({
        damageTakenReactionRequests: [
          { reactorId: WARLOCK, damageSourceId: CLERIC, rangeFeet: 60 },
        ],
      });
      await answersUpTo(table, [succeedsOnSave(WARLOCK)]);
      expect(await openQuestion(table)).toMatchObject({
        kind: "rolledDice",
        label: RESISTANCE_DIE,
      });
      expect(
        await refusals(table, [
          { value: [{ results: [5] }] },
          { value: [{ results: [1, 2] }] },
        ]),
      ).toEqual(
        Array<string>(2).fill(
          "A die that lowers the damage doesn't match its question.",
        ),
      );
      const sparked = await table.settle(
        await table.played("read_battle_state", {}),
        [resists(3)],
      );
      expect(hitPointsOf(sparked, WARLOCK)).toBe(16);

      // The Warlock answers with Hellish Rebuke: 2 + 2 Fire damage, through
      // which the Cleric holds Resistance.
      const rebuked = await table.react(sparked, "castTriggeredReactionSpell", [
        failsSave(CLERIC),
        rollsSpellDamage(2, 2),
        keepsConcentration,
      ]);
      expect(hitPointsOf(rebuked, CLERIC)).toBe(13);
      expect(reactionIsAvailable(rebuked, WARLOCK)).toBe(false);
      table.actPlayed("hellish_rebuke", [
        "spell.reaction-hellish-rebuke",
        "spell.invocation-damage-save-or-attack",
      ]);
      // The question about Resistance's target doesn't ask whether it is
      // willing, and the cast is refused without that fact.
      table.volunteered("resistance");
      await table.endTurn();
      await table.endTurn();

      // The Ogre drops the Warlock, and Divine Spark heals it: 4 + 3 = 7.
      const clubbed = await table.act(
        ({ summary }) => summary.includes("Greatclub"),
        [
          attacksFrom(WARLOCK, 5),
          ogreHits,
          ogreRollsEights,
          ordinaryDamage,
          declines,
        ],
      );
      expect(hitPointsOf(clubbed, WARLOCK)).toBe(0);
      await table.endTurn();
      const healed = await table.act(isDivineSpark, [
        chooses("restoreHitPoints"),
        pointsAt(WARLOCK),
        rolls(4),
      ]);
      expect(hitPointsOf(healed, WARLOCK)).toBe(7);

      // With no use of Channel Divinity left, it isn't offered.
      await table.endTurn();
      await table.endTurn();
      await table.endTurn();
      const labels = (await table.acts()).map(({ label }) => label);
      expect(labels).toContain("Attack");
      expect(labels).not.toContain("Divine Spark");
      await table.goesOn();

      const { characters } = Schema.decodeUnknownSync(CharactersSchema)(
        (await table.call("list_characters", {})).json,
      ).operation.result;
      const cleric = characters.find(
        ({ characterId }) => characterId === "character:draft%3Acleric",
      );
      expect(cleric?.resources).toContainEqual({
        tag: "useCountResource",
        unitId: "cleric_channel_divinity",
        count: 2,
        expended: 2,
      });
      expect(cleric?.hitPoints.current).toBe(13);
      expect(
        characters.find(
          ({ characterId }) => characterId === "character:draft%3Awarlock",
        )?.hitPoints.current,
      ).toBe(7);
    });
  }, 120_000);
});

playsGoOnRecord(import.meta.filename);
