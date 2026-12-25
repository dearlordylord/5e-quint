import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { bardLevelPathScenario } from "../../character-creation-runtime/src/bard-level-path-scenario.test-support.ts";
import { CLASS_PREPARED_SPELL_CHOICE_KEY } from "../../character-creation-runtime/src/phase1-manifest.ts";
import { connectToSavedPlaySessions } from "../test-support/character-advancement-acceptance.ts";
import { initialProgressionFill } from "../test-support/creation-hole-ids.ts";
import { PlaySessionIdSchema } from "./play-session.ts";
import { SURFACES } from "./damage-reaction-table.test-support.ts";

const HolesSchema = Schema.Array(
  Schema.Struct({
    holeId: Schema.String,
    addedSpellListOptions: Schema.optionalKey(
      Schema.Struct({
        max: Schema.Number,
        optionIds: Schema.Array(Schema.String),
      }),
    ),
  }),
);
const CreatedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      draft: Schema.Struct({ draftId: Schema.String, revision: Schema.Number }),
    }),
  }),
});
const FilledSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      creationInputs: Schema.Array(
        Schema.Struct({ holeId: Schema.String, instructions: Schema.String }),
      ),
      result: Schema.Struct({
        tag: Schema.String,
        draft: Schema.Struct({ revision: Schema.Number }),
        holes: HolesSchema,
      }),
    }),
  }),
});

const ownSpells = bardLevelPathScenario.levels[8].choices.flatMap(
  ({ choiceKey, optionIds }) =>
    choiceKey === CLASS_PREPARED_SPELL_CHOICE_KEY ? optionIds : [],
);

// classes.md, "Level 10: Magical Secrets": "you can choose any of your new
// prepared spells from the Bard, Cleric, Druid, and Wizard spell lists", and
// "whenever you replace a spell prepared for this class".
describe.each(SURFACES)(
  "a Bard 10's spells of other lists in creation on the %s surface",
  (surface) => {
    it("says that two may be chosen, refuses three, and takes the corrected answer", async () => {
      const directory = await mkdtemp(join(tmpdir(), "dnd-other-lists-"));
      const { client, close } = await connectToSavedPlaySessions(
        join(directory, "play-sessions.sqlite"),
        "principal:other-lists",
        surface,
      );
      try {
        const call = async (name: string, args: Record<string, unknown>) => {
          const { content } = Schema.decodeUnknownSync(
            Schema.Struct({
              content: Schema.Tuple([Schema.Struct({ text: Schema.String })]),
            }),
          )(await client.callTool({ name, arguments: args }));
          return { text: content[0].text };
        };
        const { playSessionId } = Schema.decodeUnknownSync(
          Schema.fromJsonString(
            Schema.Struct({ playSessionId: PlaySessionIdSchema }),
          ),
        )((await call("create_play_session", {})).text);
        const created = Schema.decodeUnknownSync(
          Schema.fromJsonString(CreatedSchema),
        )((await call("create_character_draft", { playSessionId })).text)
          .operation.result;
        const filled = (text: string) =>
          Schema.decodeUnknownSync(Schema.fromJsonString(FilledSchema))(text)
            .operation.result;
        const fills = (revision: number, fill: unknown) =>
          call("apply_character_creation_choices", {
            playSessionId,
            draftId: created.draft.draftId,
            expectedRevision: revision,
            fills: [fill],
          });
        const bards = Array<string>(9).fill("class_bard");
        const { creationInputs, result: bard } = filled(
          (
            await fills(
              created.draft.revision,
              initialProgressionFill(["class_bard", ...bards]),
            )
          ).text,
        );
        const question = bard.holes.find(
          ({ addedSpellListOptions }) => addedSpellListOptions !== undefined,
        );
        expect(question?.addedSpellListOptions?.max).toBe(2);
        expect(question?.addedSpellListOptions?.optionIds).toContain(
          "fireball",
        );
        expect(
          creationInputs.find(({ holeId }) => holeId === question?.holeId)
            ?.instructions,
        ).toContain(
          "At most 2 of the chosen spells may come from other classes' spell lists.",
        );
        const choose = (optionIds: readonly string[]) =>
          fills(bard.draft.revision, {
            kind: "choice",
            holeId: question?.holeId,
            optionIds,
          });
        const own = [...ownSpells, "major_image"];
        const tooMany = await choose([
          ...own.slice(0, 12),
          "fireball",
          "revivify",
          "counterspell",
        ]);
        expect(tooMany.text).toContain(
          "expected at most 2, got 3: fireball, revivify, counterspell",
        );
        const corrected = await choose([...own, "fireball", "revivify"]);
        expect(filled(corrected.text).result.tag).toBe("accepted");
        expect(
          filled(corrected.text).result.holes.map(({ holeId }) => holeId),
        ).not.toContain(question?.holeId);
      } finally {
        await close();
        await rm(directory, { force: true, recursive: true });
      }
    });
  },
);
