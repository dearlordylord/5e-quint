// A host that creates characters and changes their sheets through the MCP tools.
import { characterDraftId } from "@dnd/character-creation-runtime";
import { Schema } from "effect";
import { initialProgressionFill } from "../test-support/creation-hole-ids.ts";
import type { Json, Table } from "./damage-reaction-table.test-support.ts";
import { characterIdFromDraftId } from "./session-store.ts";

const JsonSchema = Schema.Record(Schema.String, Schema.Unknown);

/** A tool's answer, which a play session wraps in its operation. */
const resultOf = (json: unknown): Json => {
  const answer = Schema.decodeUnknownSync(JsonSchema)(json);
  const { operation } = Schema.decodeUnknownSync(
    Schema.Struct({
      operation: Schema.optionalKey(Schema.Struct({ result: JsonSchema })),
    }),
  )(answer);
  return operation?.result ?? answer;
};

const QuestionsSchema = Schema.Struct({
  draft: Schema.Struct({ revision: Schema.Number }),
  holes: Schema.optionalKey(
    Schema.Array(
      Schema.StructWithRest(
        Schema.Struct({
          kind: Schema.String,
          holeId: Schema.String,
          options: Schema.optionalKey(
            Schema.Array(Schema.Struct({ optionId: Schema.String })),
          ),
          cardinality: Schema.optionalKey(
            Schema.Struct({
              count: Schema.optionalKey(Schema.Number),
              min: Schema.optionalKey(Schema.Number),
              max: Schema.optionalKey(Schema.Number),
            }),
          ),
        }),
        [JsonSchema],
      ),
    ),
  ),
});
type Question = NonNullable<typeof QuestionsSchema.Type.holes>[number];

export type CharacterWishes = {
  readonly name: string;
  readonly classPath: readonly [string, ...string[]];
  readonly abilityScores: Json;
  /** Taken where a question offers them; its own first options fill what's missing. */
  readonly options: readonly string[];
  /** The options of the one question whose hole id ends with the key. */
  readonly byQuestion?: Readonly<Record<string, readonly string[]>>;
  readonly finalize?: Json;
};

function answered(question: Question, wishes: CharacterWishes): Json {
  const { kind, holeId, options = [], cardinality } = question;
  if (kind === "progression") return initialProgressionFill(wishes.classPath);
  if (kind === "abilityScores") {
    return {
      kind,
      holeId,
      method: "standardArray",
      value: wishes.abilityScores,
    };
  }
  const asked = Object.entries(wishes.byQuestion ?? {}).find(([key]) =>
    holeId.endsWith(key),
  )?.[1];
  if (asked !== undefined) return { kind: "choice", holeId, optionIds: asked };
  const offered = options.map(({ optionId }) => optionId);
  const most = cardinality?.count ?? cardinality?.max;
  const wished = wishes.options
    .filter((option) => offered.includes(option))
    .slice(0, most);
  return {
    kind: "choice",
    holeId,
    optionIds: [
      ...wished,
      ...offered.filter((option) => !wished.includes(option)),
    ].slice(0, Math.max(wished.length, cardinality?.min ?? most ?? 0)),
  };
}

/** Calls the tool, which has to accept it. */
export const accepted = async (table: Table, name: string, args: Json) => {
  const { refused, text, json } = await table.call(name, args);
  if (refused) throw new Error(`${name}: ${text}`);
  return resultOf(json);
};

/** Creates the character, answering what the tools ask, and gives its id. */
export async function createsCharacter(
  table: Table,
  wishes: CharacterWishes,
): Promise<string> {
  const draftId = `draft:${wishes.name}`;
  await accepted(table, "create_character_draft", { draftId });
  for (;;) {
    const { draft, holes = [] } = Schema.decodeUnknownSync(QuestionsSchema)(
      await accepted(table, "get_character_creation_choices", { draftId }),
    );
    if (holes.length === 0) break;
    const { result } = await accepted(
      table,
      "apply_character_creation_choices",
      {
        draftId,
        expectedRevision: draft.revision,
        fills: holes.map((hole) => answered(hole, wishes)),
      },
    );
    if (!Schema.is(Schema.Struct({ tag: Schema.Literal("accepted") }))(result))
      throw new Error(`Choices of ${wishes.name}: ${JSON.stringify(result)}`);
  }
  const { finalization } = Schema.decodeUnknownSync(
    Schema.Struct({ finalization: JsonSchema }),
  )(
    await accepted(table, "finalize_character", {
      draftId,
      ...wishes.finalize,
    }),
  );
  if (finalization.tag !== "ready")
    throw new Error(`${wishes.name}: ${JSON.stringify(finalization)}`);
  return characterIdFromDraftId(characterDraftId(draftId));
}

/** What the sheet says the character resists or is immune to. */
export async function defensesOf(table: Table, characterId: string) {
  const { detail } = Schema.decodeUnknownSync(
    Schema.Struct({
      detail: Schema.Struct({
        sheetProjection: Schema.Struct({ passiveDefenses: JsonSchema }),
      }),
    }),
  )(await accepted(table, "inspect_character_session", { characterId }));
  return detail.sheetProjection.passiveDefenses;
}
