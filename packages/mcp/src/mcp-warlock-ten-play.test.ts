import { ordinaryFixtureChoiceOptions } from "../test-support/creation-fixture-options.ts";
// SRD 5.2.1 classes.md:8849-8858: a Warlock 10 has two level 5 Pact Magic
// slots, and classes.md:8982: a Short Rest restores them. classes.md:9788-9790:
// Fiendish Resilience resists one damage type other than Force, chosen on a
// rest. spells.md:3201-3203: Hold Monster paralyzes for its Concentration, and
// a successful repeat save ends it.
import { characterDraftId } from "@dnd/character-creation-runtime";
import { ELAPSED_TIME_TICKS_PER_HOUR } from "@dnd/shared/elapsed-time";
import { characterClassLevel } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { warlockLevelPathScenario as warlock } from "../../character-creation-runtime/src/warlock-level-path-scenario.test-support.ts";
import {
  initialProgressionFill,
  unitHoleId,
} from "../test-support/creation-hole-ids.ts";
import { failsSave } from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  OGRE,
  SURFACES,
  Table,
  WARLOCK,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import { characterIdFromDraftId } from "./session-store.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const DRAFT = "draft:mcp-warlock-ten";
const CHARACTER = String(characterIdFromDraftId(characterDraftId(DRAFT)));

/** The scenario's answers through level 10, by the question that asks them. */
const preferred = new Map<string, readonly string[]>([
  ["cc:draft:draft.background", ["background_soldier"]],
  ["cc:draft:draft.species", ["species_orc"]],
  ["cc:draft:draft.languages", ["Dwarvish", "Goblin"]],
  ["cc:draft:draft.alignment", ["lawful_good"]],
]);
for (const level of [8, 9, 10] as const)
  for (const { unitId, choiceKey, grantLevel, optionIds } of warlock.levels[
    level
  ].choices) {
    const holeId = unitHoleId(
      unitId,
      choiceKey,
      grantLevel === undefined ? undefined : characterClassLevel(grantLevel),
    );
    preferred.set(holeId, [...(preferred.get(holeId) ?? []), ...optionIds]);
  }

const HoleSchema = Schema.Struct({
  kind: Schema.String,
  holeId: Schema.String,
  options: Schema.optionalKey(
    Schema.Array(Schema.Struct({ optionId: Schema.String })),
  ),
  cardinality: Schema.optionalKey(
    Schema.Struct({
      count: Schema.optionalKey(Schema.Number),
      max: Schema.optionalKey(Schema.Number),
    }),
  ),
});
const DraftSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      holes: Schema.optionalKey(Schema.Array(HoleSchema)),
      result: Schema.optionalKey(Schema.Struct({ tag: Schema.String })),
      storedDraft: Schema.optionalKey(
        Schema.Struct({ revision: Schema.Number }),
      ),
      draft: Schema.optionalKey(Schema.Struct({ revision: Schema.Number })),
    }),
  }),
});

function fillFor(hole: typeof HoleSchema.Type) {
  const { kind, holeId } = hole;
  if (kind === "progression")
    return initialProgressionFill([
      "class_warlock",
      ...Array<string>(9).fill("class_warlock"),
    ]);
  if (kind === "abilityScores")
    return {
      kind,
      holeId,
      method: "standardArray",
      value: warlock.standardArrayAssignment,
    };
  if (kind !== "choice") throw new Error(`Unexpected question: ${kind}`);
  const count = hole.cardinality?.count ?? hole.cardinality?.max ?? 1;
  return {
    kind,
    holeId,
    optionIds:
      preferred.get(holeId) ??
      ordinaryFixtureChoiceOptions(
        holeId,
        (hole.options ?? []).map(({ optionId }) => optionId),
      ).slice(0, count),
  };
}

/** Answers the creation questions the tools ask until none is left. */
async function createWarlockTen(table: Table) {
  const draftOf = async (
    name: string,
    args: Readonly<Record<string, unknown>>,
  ) => {
    const { refused, text, json } = await table.call(name, args);
    if (refused) throw new Error(`${name}: ${text}`);
    const { result } = Schema.decodeUnknownSync(DraftSchema)(json).operation;
    return {
      holes: result.holes ?? [],
      tag: result.result?.tag,
      revision: result.storedDraft?.revision ?? result.draft?.revision,
    };
  };
  let draft = await draftOf("create_character_draft", { draftId: DRAFT });
  for (let pass = 0; draft.holes.length > 0; pass += 1) {
    if (pass === 12) throw new Error("Creation keeps asking.");
    const applied = await draftOf("apply_character_creation_choices", {
      draftId: DRAFT,
      expectedRevision: draft.revision,
      fills: draft.holes.map(fillFor),
    });
    expect(applied.tag).toBe("accepted");
    draft = await draftOf("get_character_creation_choices", { draftId: DRAFT });
  }
}

const refusalOf = async (
  table: Table,
  args: Readonly<Record<string, unknown>>,
) => {
  const { refused, json } = await table.call("finalize_character", {
    draftId: DRAFT,
    ...args,
  });
  expect(refused).toBe(true);
  return json;
};

/** Hold Monster's one target, within its 90 feet. */
const holdsTheOgre: Answer = (hole) =>
  hole.kind === "spellTargetList"
    ? {
        value: { targetIds: [OGRE] },
        spatialFacts: [
          {
            kind: "spellTarget",
            casterId: WARLOCK,
            targetId: OGRE,
            sourceProcedureRef: Schema.decodeUnknownSync(
              Schema.Struct({
                spellTargetSpatialFactRequest: Schema.Struct({
                  sourceProcedureRef: Schema.String,
                }),
              }),
            )(hole).spellTargetSpatialFactRequest.sourceProcedureRef,
          },
        ],
      }
    : undefined;

const makesSave =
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

const ListedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      characters: Schema.Array(
        Schema.Struct({
          characterId: Schema.String,
          pactSlots: Schema.optionalKey(JsonSchema),
        }),
      ),
    }),
  }),
});

const CreaturesSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              conditions: Schema.Array(Schema.String),
              concentrating: Schema.Boolean,
            }),
          ),
        }),
      }),
    }),
  }),
});

/** The creature's conditions and Concentration, as the table sees them now. */
async function creature(table: Table, id: string) {
  const { json } = await table.call("discover_battle_acts", {});
  return Schema.decodeUnknownSync(CreaturesSchema)(
    json,
  ).operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === id,
  );
}

async function pactSlotsOf(table: Table) {
  const { characters } = Schema.decodeUnknownSync(ListedSchema)(
    (await table.call("list_characters", {})).json,
  ).operation.result;
  return characters.find(({ characterId }) => characterId === CHARACTER)
    ?.pactSlots;
}

const codeOf = (json: unknown) =>
  /"code":"([A-Z_]+)"/u.exec(JSON.stringify(json))?.[1];

describe.each(SURFACES)("a Warlock 10 created on the %s surface", (surface) => {
  it("is asked for its Fiendish Resilience type, holds an Ogre with a level 5 Pact slot until its save, and gets the slot back on a Short Rest after a reopen", async () => {
    await Table.openSaved(surface, async (table) => {
      await createWarlockTen(table);

      expect(await refusalOf(table, {})).toMatchObject({
        operation: {
          result: {
            details: {
              code: "CHARACTER_INITIALIZATION_REQUIRED",
              missingArguments: ["fiendishResilience"],
            },
          },
        },
      });
      expect(
        codeOf(
          await refusalOf(table, {
            fiendishResilience: { damageType: "force" },
          }),
        ),
      ).toBe("CHARACTER_SESSION_INVALID");
      expect(
        codeOf(
          await refusalOf(table, {
            fiendishResilience: { damageType: "sorrow" },
          }),
        ),
      ).toBe("INVALID_ARGUMENTS");
      const finalized = await table.call("finalize_character", {
        draftId: DRAFT,
        fiendishResilience: { damageType: "fire" },
      });
      expect(finalized.refused, finalized.text).toBe(false);

      const started = await table.played("start_battle", {
        battleId: "battle:mcp-warlock-ten",
        initiativeMode: "direct",
        companionAdmissions: [],
        initialCombatants: [
          {
            kind: "characterSession",
            characterId: CHARACTER,
            combatantId: WARLOCK,
            initiative: 20,
            ammunitionStocks: [],
          },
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
      const held = await table.act(
        ({ label, summary }) =>
          label === "Hold Monster" && !summary.startsWith("Ready"),
        [holdsTheOgre, failsSave(OGRE)],
      );
      expect(held.operation.result.result?.tag).toBe("resolved");
      expect(hitPointsOf(held, OGRE)).toBe(hitPointsOf(started, OGRE));
      expect((await creature(table, OGRE))?.conditions).toContain("paralyzed");
      expect(await creature(table, WARLOCK)).toMatchObject({
        concentrating: true,
      });
      await table.endTurn();
      // The held Ogre repeats the save at the end of its turn and makes it,
      // which ends the spell and the Warlock's Concentration.
      await table.act(({ label }) => label === "End Turn", [makesSave(OGRE)]);
      expect((await creature(table, OGRE))?.conditions).not.toContain(
        "paralyzed",
      );
      expect(await creature(table, WARLOCK)).toMatchObject({
        concentrating: false,
      });

      const ended = await table.call("end_battle", {});
      expect(ended.refused, ended.text).toBe(false);
      expect(await pactSlotsOf(table)).toEqual({
        slotLevel: 5,
        count: 2,
        expended: 1,
      });

      await table.reopen();
      expect(await pactSlotsOf(table)).toEqual({
        slotLevel: 5,
        count: 2,
        expended: 1,
      });
      const rested = await table.call(
        surface === "chatgpt"
          ? "complete_short_rest"
          : "apply_character_session_operation",
        {
          characterId: CHARACTER,
          operation: {
            kind: "completeShortRest",
            restedTicks: ELAPSED_TIME_TICKS_PER_HOUR,
          },
        },
      );
      expect(rested.refused, rested.text).toBe(false);
      expect(await pactSlotsOf(table)).toEqual({
        slotLevel: 5,
        count: 2,
        expended: 0,
      });
    });
  }, 300_000);
});

playsGoOnRecord(import.meta.filename);
