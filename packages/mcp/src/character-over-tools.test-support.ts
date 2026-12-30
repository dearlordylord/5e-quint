import { ordinaryFixtureChoiceOptions } from "../test-support/creation-fixture-options.ts";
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
            Schema.Array(
              Schema.Struct({
                optionId: Schema.String,
                unitRef: Schema.optionalKey(
                  Schema.Struct({ unitId: Schema.String }),
                ),
              }),
            ),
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
  /** The owned weapon that creation's weapon question holds; else its first option. */
  readonly holds?: string;
  readonly finalize?: Json;
  /** Runs once, when only loadout questions are left, before they are answered. */
  readonly beforeLoadout?: (draftId: string, revision: number) => Promise<void>;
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
  const held = heldWeaponFill(question, wishes);
  if (held !== undefined) return held;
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
      ...ordinaryFixtureChoiceOptions(holeId, offered).filter(
        (option) => !wished.includes(option),
      ),
    ].slice(0, Math.max(wished.length, cardinality?.min ?? most ?? 0)),
  };
}

const LoadoutSourceSchema = Schema.Struct({
  source: Schema.Struct({
    tag: Schema.Literal("loadout"),
    slot: Schema.String,
  }),
});

/** The weapon question takes the option that holds the wished weapon. */
function heldWeaponFill(
  question: Question,
  wishes: CharacterWishes,
): Json | undefined {
  if (
    wishes.holds === undefined ||
    !Schema.is(LoadoutSourceSchema)(question) ||
    question.source.slot !== "weapon"
  )
    return undefined;
  const held = question.options?.find(
    ({ unitRef }) => unitRef?.unitId === wishes.holds,
  );
  if (held === undefined)
    throw new Error(`${wishes.name} is not asked to hold ${wishes.holds}.`);
  return {
    kind: "choice",
    holeId: question.holeId,
    optionIds: [held.optionId],
  };
}

/** Calls the tool, which has to accept it. */
export const accepted = async (table: Table, name: string, args: Json) => {
  const { refused, text, json } = await table.call(name, args);
  if (refused) throw new Error(`${name}: ${text}`);
  return resultOf(json);
};

/** Loadout goes last, so its questions offer the purchased items too. */
function answeredFirst(questions: readonly Question[]): readonly Question[] {
  const others = questions.filter(
    (question) => !Schema.is(LoadoutSourceSchema)(question),
  );
  return others.length > 0 ? others : questions;
}

/** Creates the character, answering what the tools ask, and gives its id. */
export async function createsCharacter(
  table: Table,
  wishes: CharacterWishes,
): Promise<string> {
  const draftId = `draft:${wishes.name}`;
  await accepted(table, "create_character_draft", { draftId });
  let { beforeLoadout } = wishes;
  for (;;) {
    const { draft, holes = [] } = Schema.decodeUnknownSync(QuestionsSchema)(
      await accepted(table, "get_character_creation_choices", { draftId }),
    );
    if (holes.length === 0) break;
    if (
      beforeLoadout !== undefined &&
      holes.every((hole) => Schema.is(LoadoutSourceSchema)(hole))
    ) {
      await beforeLoadout(draftId, draft.revision);
      beforeLoadout = undefined;
      continue;
    }
    const { result } = await accepted(
      table,
      "apply_character_creation_choices",
      {
        draftId,
        expectedRevision: draft.revision,
        fills: answeredFirst(holes).map((hole) => answered(hole, wishes)),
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
