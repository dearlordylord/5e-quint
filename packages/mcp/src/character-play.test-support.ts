import { ordinaryFixtureChoiceOptions } from "../test-support/creation-fixture-options.ts";
import { Schema } from "effect";
import { expect } from "vitest";
import {
  OGRE,
  Table,
  type Json,
} from "./damage-reaction-table.test-support.ts";
import type { Surface } from "./surface-connection.test-support.ts";

/** The character in the battles that it is taken to. */
export const CHARACTER = "character";

/** Preferred option ids, by the end of the id of the choice they answer. */
export type Answers = Readonly<Record<string, readonly string[]>>;

const OperationSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Record(Schema.String, Schema.Unknown),
  }),
});
const CreationStateSchema = Schema.Struct({
  draft: Schema.Struct({ revision: Schema.Number }),
  holes: Schema.Array(
    Schema.Struct({
      kind: Schema.String,
      holeId: Schema.String,
      cardinality: Schema.optionalKey(
        Schema.Struct({
          count: Schema.optionalKey(Schema.Number),
          min: Schema.optionalKey(Schema.Number),
        }),
      ),
      options: Schema.optionalKey(
        Schema.Array(Schema.Struct({ optionId: Schema.String })),
      ),
    }),
  ),
});
const FinalizedSchema = Schema.Struct({
  finalization: Schema.StructWithRest(Schema.Struct({ tag: Schema.String }), [
    Schema.Record(Schema.String, Schema.Unknown),
  ]),
});
const OpenOptionsSchema = Schema.Struct({
  cardinality: Schema.Struct({
    count: Schema.optionalKey(Schema.Number),
    min: Schema.optionalKey(Schema.Number),
  }),
  options: Schema.Array(Schema.String),
});
const RefusedGainSchema = Schema.Struct({
  details: Schema.Struct({
    message: Schema.String,
    openChoices: Schema.optionalKey(
      Schema.Array(
        Schema.Union([
          Schema.Struct({
            gainedChoice: Schema.Struct({
              kind: Schema.Literal("unitChoice"),
              featureUnitId: Schema.String,
              choiceKey: Schema.String,
            }),
            optionIds: OpenOptionsSchema,
          }),
          Schema.Struct({
            gainedChoice: Schema.Struct({
              kind: Schema.Literal("feat"),
              featureUnitId: Schema.String,
              grantLevel: Schema.Number,
            }),
            selectedFeatUnitId: OpenOptionsSchema,
          }),
          Schema.Struct({
            gainedChoice: Schema.Struct({
              kind: Schema.Literal("feat"),
              featureUnitId: Schema.String,
              grantLevel: Schema.Number,
            }),
            abilityScoreIncreaseOptionId: OpenOptionsSchema,
          }),
        ]),
      ),
    ),
  }),
});
type OpenChoice = NonNullable<
  (typeof RefusedGainSchema.Type)["details"]["openChoices"]
>[number];
type CreationHole = (typeof CreationStateSchema.Type)["holes"][number];

export type CharacterPlan = {
  readonly draftId: string;
  readonly classPath: readonly string[];
  readonly abilityScores: Json;
  /** Any choice not named here takes its first options. */
  readonly answers: Answers;
};

type LevelToGain = { readonly characterId: string; readonly levelGain: Json };

const ADVANCE_TOOL = {
  regular: "apply_character_session_operation",
  chatgpt: "advance_class_level",
} as const satisfies Record<Surface, string>;

/** Characters made and levelled at a table, only through its MCP tools. */
export const playCharacters = (
  surface: Surface,
  game: (player: Player) => Promise<void>,
): Promise<void> =>
  Table.open(surface, (table) => game(characterPlayer(surface, table)));

export type Player = ReturnType<typeof characterPlayer>;

function characterPlayer(surface: Surface, table: Table) {
  /** Calls a tool, whether it accepts or refuses. */
  const attempt = async (name: string, args: Json = {}) => {
    const { refused, json } = await table.call(name, args);
    return {
      refused,
      result: Schema.decodeUnknownSync(OperationSchema)(json).operation.result,
    };
  };
  const call = async (name: string, args: Json = {}): Promise<Json> => {
    const { refused, result } = await attempt(name, args);
    if (refused) throw new Error(`${name}: ${JSON.stringify(result)}`);
    return result;
  };
  const offers = new Map<string, readonly string[]>();
  const submitLevel = async (
    { characterId, levelGain }: LevelToGain,
    gainedChoices: readonly Json[],
  ) => {
    const { refused, result } = await attempt(ADVANCE_TOOL[surface], {
      characterId,
      operation: {
        kind: "advanceClassLevel",
        levelGain: {
          ...levelGain,
          ...(gainedChoices.length === 0 ? {} : { gainedChoices }),
        },
      },
    });
    if (!refused) return undefined;
    const { message, openChoices = [] } =
      Schema.decodeUnknownSync(RefusedGainSchema)(result).details;
    for (const { choice, open } of openChoices.map(asked)) {
      offers.set(choice, open.options);
    }
    return { message, openChoices };
  };

  return {
    table,
    call,
    /** The options that a choice, named by the end of its id, was last offered with. */
    offered: (end: string) =>
      [...offers].filter(([choice]) => choice.endsWith(end)).at(-1)?.[1],
    /** Creates a character by answering one offered choice at a time. */
    async create(plan: CharacterPlan): Promise<string> {
      const { draftId } = plan;
      await call("create_character_draft", { draftId });
      for (;;) {
        const { draft, holes } = Schema.decodeUnknownSync(CreationStateSchema)(
          await call("get_character_creation_choices", { draftId }),
        );
        const [hole] = holes;
        if (hole === undefined) break;
        offers.set(
          hole.holeId,
          (hole.options ?? []).map(({ optionId }) => optionId),
        );
        const applied = await call("apply_character_creation_choices", {
          draftId,
          expectedRevision: draft.revision,
          fills: [creationFill(hole, plan)],
        });
        const { result } = Schema.decodeUnknownSync(
          Schema.Struct({ result: Schema.Struct({ tag: Schema.String }) }),
        )(applied);
        if (result.tag !== "accepted") {
          throw new Error(`${hole.holeId}: ${JSON.stringify(applied)}`);
        }
      }
      const finalized = await call("finalize_character", { draftId });
      const { finalization } =
        Schema.decodeUnknownSync(FinalizedSchema)(finalized);
      if (finalization.tag !== "ready") {
        throw new Error(`${draftId}: ${JSON.stringify(finalization)}`);
      }
      const { characters } = Schema.decodeUnknownSync(
        Schema.Struct({
          characters: Schema.Array(
            Schema.Struct({ characterId: Schema.String }),
          ),
        }),
      )(await call("list_characters"));
      const created = characters.at(-1);
      if (created === undefined) throw new Error("No character was created.");
      return created.characterId;
    },
    /** Gives an open choice of the level every wrong answer: each is refused, and lists the choice again. */
    async answersWrongly(
      level: LevelToGain,
      open: OpenChoice,
      answered: readonly Json[],
    ): Promise<void> {
      for (const wrong of wrongAnswers(open)) {
        const refused = await submitLevel(level, withGained(answered, wrong));
        expect(refused?.openChoices, JSON.stringify(wrong)).toContainEqual(
          open,
        );
      }
    },
    /**
     * Gains a level by submitting it, and answering the choices that each
     * refusal lists until the level is taken. Gives the choices as they came.
     * `whenAsked` comes before each answer.
     */
    async gainLevel(
      input: LevelToGain & { readonly answers: Answers },
      whenAsked: (
        open: OpenChoice,
        answered: readonly Json[],
      ) => Promise<void> = () => Promise.resolve(),
    ): Promise<readonly Json[]> {
      let gainedChoices: readonly Json[] = [];
      for (;;) {
        const refusal = await submitLevel(input, gainedChoices);
        if (refusal === undefined) return gainedChoices;
        const [open] = refusal.openChoices;
        if (open === undefined) throw new Error(refusal.message);
        await whenAsked(open, gainedChoices);
        gainedChoices = withGained(
          gainedChoices,
          gainedChoice(open, input.answers),
        );
      }
    },
    /** Starts a battle against an Ogre, the character first. */
    startBattle: (characterId: string, characterFacts: Json = {}) =>
      attempt("start_battle", {
        battleId: `battle:${characterId}`,
        initiativeMode: "direct",
        companionAdmissions: [],
        initialCombatants: [
          {
            kind: "characterSession",
            ammunitionStocks: [],
            characterId,
            combatantId: CHARACTER,
            initiative: 18,
            ...characterFacts,
          },
          {
            kind: "statBlock",
            ammunitionStocks: [],
            statBlockId: "stat_block_ogre",
            combatantId: OGRE,
            initiative: 7,
            admissionSource: { kind: "encounterParticipant" },
          },
        ],
      }),
  };
}

const BattleSchema = Schema.Struct({
  envelope: Schema.Struct({
    checkpoint: Schema.Struct({
      combatants: Schema.Array(
        Schema.Struct({
          combatantId: Schema.String,
          armorClass: Schema.Number,
        }),
      ),
    }),
  }),
});

/** The character's Armor Class, as a battle tool's result shows it. */
export const shownArmorClass = (result: Json) =>
  Schema.decodeUnknownSync(BattleSchema)(
    result,
  ).envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === CHARACTER,
  )?.armorClass;

function creationFill(
  { kind, holeId, options = [], cardinality }: CreationHole,
  { classPath, abilityScores, answers }: CharacterPlan,
): Json {
  if (kind === "progression") return { kind, holeId, classPath };
  if (kind === "abilityScores") {
    return { kind, holeId, method: "standardArray", value: abilityScores };
  }
  return {
    kind,
    holeId,
    optionIds: chosen(
      holeId,
      {
        cardinality: cardinality ?? {},
        options: options.map(({ optionId }) => optionId),
      },
      answers,
    ),
  };
}

/** An open choice of a level gain: its name, and what it offers. */
function asked(open: OpenChoice) {
  const { featureUnitId } = open.gainedChoice;
  if ("optionIds" in open) {
    const choice = `${featureUnitId}:${open.gainedChoice.choiceKey}`;
    return { choice, open: open.optionIds };
  }
  return "selectedFeatUnitId" in open
    ? { choice: `${featureUnitId}:feat`, open: open.selectedFeatUnitId }
    : {
        choice: `${featureUnitId}:ability_scores`,
        open: open.abilityScoreIncreaseOptionId,
      };
}

/** A right answer to an open choice of a level gain. */
function gainedChoice(open: OpenChoice, answers: Answers): Json {
  const { choice, open: offer } = asked(open);
  const optionIds = chosen(choice, offer, answers);
  if ("optionIds" in open) return { ...open.gainedChoice, optionIds };
  const [option] = optionIds;
  return "selectedFeatUnitId" in open
    ? { ...open.gainedChoice, selectedFeatUnitId: option }
    : { ...open.gainedChoice, abilityScoreIncreaseOptionId: option };
}

/** The gained choices with this one; a feat's ability scores finish the feat's own entry. */
function withGained(gained: readonly Json[], answer: Json): readonly Json[] {
  if (!("abilityScoreIncreaseOptionId" in answer)) return [...gained, answer];
  return gained.map((choice) =>
    choice.kind === "feat" && choice.featureUnitId === answer.featureUnitId
      ? { ...choice, ...answer }
      : choice,
  );
}

/** Every kind of wrong answer to an open choice of a level gain. */
function wrongAnswers(open: OpenChoice): readonly Json[] {
  if ("selectedFeatUnitId" in open) {
    return [
      { ...open.gainedChoice, selectedFeatUnitId: "not_offered" },
      { ...gainedChoice(open, {}), grantLevel: 20 },
      { ...gainedChoice(open, {}), featureUnitId: "not_asked" },
    ];
  }
  if ("abilityScoreIncreaseOptionId" in open) {
    return [
      { ...open.gainedChoice, abilityScoreIncreaseOptionId: "not_offered" },
    ];
  }
  const { options, cardinality } = open.optionIds;
  const count = cardinality.count ?? cardinality.min ?? 1;
  const [first = ""] = options;
  const optionIds = (ids: readonly string[]) => ({
    ...open.gainedChoice,
    optionIds: ids,
  });
  return [
    optionIds([]),
    optionIds(["not_offered", ...options.slice(1, count)]),
    optionIds(options.slice(0, count + 1)),
    optionIds(Array.from({ length: count + 1 }, () => first)),
    { ...optionIds(options.slice(0, count)), featureUnitId: "not_asked" },
  ];
}

/** The preferred options, which have to be offered, or else the first ones. */
function chosen(
  choice: string,
  { cardinality, options }: typeof OpenOptionsSchema.Type,
  answers: Answers,
): readonly string[] {
  const preferred = Object.entries(answers).find(([end]) =>
    choice.endsWith(end),
  )?.[1];
  const missing = preferred?.find((option) => !options.includes(option));
  if (missing !== undefined) {
    throw new Error(`${choice} doesn't offer ${missing}: ${options.join()}.`);
  }
  return (
    preferred ??
    ordinaryFixtureChoiceOptions(choice, options).slice(
      0,
      cardinality.count ?? cardinality.min,
    )
  );
}
