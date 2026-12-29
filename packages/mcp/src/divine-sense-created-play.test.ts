// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.paladin-divine-sense
// SRD 5.2.1 classes.md, Divine Sense: "For the next 10 minutes or until you have
// the Incapacitated condition, you know the location of any creature of those
// types within 60 feet of yourself, and you know its creature type."
// The table makes a Paladin 3 with the creation tools and plays Divine Sense from
// the act the tools offer to the next battle. Each call's game is saved.
import { ELAPSED_TIME_TICKS_PER_HOUR } from "@dnd/shared/elapsed-time";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { ordinaryFixtureChoiceOptions } from "../test-support/creation-fixture-options.ts";
import { initialProgressionFill } from "../test-support/creation-hole-ids.ts";
import { attacksFrom } from "./damage-reaction-answers.test-support.ts";
import {
  type Json,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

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

/** A loadout question's id ends with its slot, as `:s:weapon`. */
const loadoutSlotOf = (holeId: string) =>
  /^cc:loadout-source:.*:s:([a-z_]+)$/.exec(holeId)?.[1];

/** Creation closes a loadout slot after one answer. */
const oneLoadoutQuestionPerSlot = <Input extends { readonly holeId: string }>(
  inputs: readonly Input[],
): readonly Input[] =>
  inputs.filter(
    ({ holeId }, index) =>
      loadoutSlotOf(holeId) === undefined ||
      inputs.findIndex(
        (other) => loadoutSlotOf(other.holeId) === loadoutSlotOf(holeId),
      ) === index,
  );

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
    fills = oneLoadoutQuestionPerSlot(
      Schema.decodeUnknownSync(ChoicesSchema)(json).operation.result
        .creationInputs,
    ).map(({ holeId, fillSchema }) => {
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
        optionIds:
          pick ??
          ordinaryFixtureChoiceOptions(holeId, options).slice(
            0,
            optionIds.minItems,
          ),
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
  initialProgressionFill([classUnitId, classUnitId, classUnitId]),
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

const PALADIN = "character:draft%3Apaladin";
const monster = (id: string, block: string, initiative: number) => ({
  kind: "statBlock",
  statBlockId: block,
  combatantId: id,
  initiative,
  ammunitionStocks: [],
  admissionSource: { kind: "encounterParticipant" },
});

async function startsBattle(table: Table, battleId: string) {
  const { refused, text } = await table.call("start_battle", {
    battleId,
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId: PALADIN,
        combatantId: "paladin",
        initiative: 20,
        ammunitionStocks: [],
      },
      monster("zombie", "stat_block_zombie", 12),
      monster("imp", "stat_block_imp", 11),
    ],
  });
  if (refused) throw new Error(text);
}

const divineSenses = async (table: Table) =>
  (await table.acts()).filter(({ label }) => label === "Divine Sense");

/** Whether it lasts, and what is left of each limited use. */
async function stands(table: Table) {
  const { text } = await table.call("read_battle_state", {});
  return {
    lasts: text.includes('"activeEffectKind":"paladinDivineSense"'),
    usesLeft: text.match(/"usesRemaining":\d+/gu),
  };
}

const EndedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      leftToTable: Schema.Struct({
        effects: Schema.Array(
          Schema.Struct({ name: Schema.String, timeLeft: Schema.String }),
        ),
      }),
    }),
  }),
});

describe.each(SURFACES)("a created Paladin on the %s surface", (surface) => {
  it("uses Divine Sense, which a cancelled attack and a reopened game keep, and end_battle leaves to the table", async () => {
    await Table.openSaved(surface, async (table) => {
      await created(
        table,
        "draft:paladin",
        firstChoices("class_paladin", "species_human", {
          str: 15,
          dex: 10,
          con: 13,
          int: 8,
          wis: 12,
          cha: 14,
        }),
        { background_ability_score_increase: ["two_and_one:cha:wis"] },
      );
      await startsBattle(table, "battle:divine-sense");
      const [act] = await divineSenses(table);
      const [ready] = act?.readyCalls ?? [];
      const { text } =
        surface === "chatgpt" && ready !== undefined
          ? await table.call(ready.tool, ready.arguments)
          : await table.call("resolve_battle_act", {
              subject: act?.subject ?? {},
            });
      expect(text).toContain(
        '"creatures":[{"combatantId":"zombie","creatureType":"undead"},{"combatantId":"imp","creatureType":"fiend"}]',
      );
      const sensing = await stands(table);
      expect(sensing.lasts).toBe(true);

      await expect(
        table.act(
          ({ summary }) =>
            summary === "Take the Attack action with Unarmed Strike.",
          [attacksFrom("zombie", 5)],
        ),
      ).rejects.toThrow("Nobody answers");
      await cancels(table);
      expect(await stands(table)).toEqual(sensing);
      await table.reopen();
      expect(await stands(table)).toEqual(sensing);
      expect(await divineSenses(table)).toEqual([]);
      await table.endTurn();

      const ended = await table.call("end_battle", {});
      expect(
        Schema.decodeUnknownSync(EndedSchema)(ended.json).operation.result
          .leftToTable.effects,
      ).toEqual([{ name: "Divine Sense", timeLeft: "10 minutes" }]);
      const rested = await table.call(
        surface === "chatgpt"
          ? "complete_short_rest"
          : "apply_character_session_operation",
        {
          characterId: PALADIN,
          operation: {
            kind: "completeShortRest",
            restedTicks: ELAPSED_TIME_TICKS_PER_HOUR,
          },
        },
      );
      expect(rested.refused, rested.text).toBe(false);
      await startsBattle(table, "battle:divine-sense-next");
      expect(await divineSenses(table)).toHaveLength(1);
      expect((await stands(table)).lasts).toBe(false);
    });
  });
});

playsGoOnRecord(import.meta.filename);
