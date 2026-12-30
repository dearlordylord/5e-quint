// Public plays for the bounded seven-field #220 schema change. These use only
// creation/catalog answers, offered acts, and returned saved-session handles.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  createAndFinalizeElfWizardFive,
  retainAcceptancePlaySessionAccess,
  testCharacterId,
} from "../test-support/mcp-acceptance-scenarios.ts";
import {
  accepted,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  declines,
  hits,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  SURFACES,
  Table,
  hitPointsOf,
  type Json,
} from "./damage-reaction-table.test-support.ts";
import { openQuestion, throwsAt } from "./sanctuary-answers.test-support.ts";

const SheetSchema = Schema.Struct({
  detail: Schema.Struct({
    build: Schema.Struct({
      proficiencyChoices: Schema.Array(
        Schema.Struct({
          kind: Schema.String,
          skill: Schema.optionalKey(Schema.String),
        }),
      ),
    }),
  }),
});
const expertise = (sheet: unknown) =>
  Schema.decodeUnknownSync(SheetSchema)(
    sheet,
  ).detail.build.proficiencyChoices.flatMap(({ kind, skill }) =>
    kind === "skill_expertise" && skill !== undefined ? [skill] : [],
  );

async function recorded(table: Table, name: string, play: () => Promise<void>) {
  const calls: unknown[] = [];
  const call = table.call.bind(table);
  table.call = async (tool, args) => {
    const response = await call(tool, args);
    calls.push({ tool, args, ...response });
    return response;
  };
  try {
    await play();
  } finally {
    table.call = call;
    const directory = process.env.DND_220_PLAY_EVIDENCE_DIRECTORY;
    if (directory !== undefined) {
      await mkdir(directory, { recursive: true });
      await writeFile(
        join(directory, `${name}.json`),
        JSON.stringify(calls, null, 2),
      );
    }
  }
}

async function menu(table: Table, menus: unknown[], duplicates: string[]) {
  const acts = await table.acts();
  const pairs = acts.map(({ label, summary }) => ({ label, summary }));
  menus.push(pairs);
  const seen = new Set<string>();
  for (const pair of pairs) {
    const key = JSON.stringify(pair);
    if (seen.has(key)) duplicates.push(key);
    seen.add(key);
  }
}

async function cancel(table: Table) {
  const state = await table.call("read_battle_state", {});
  const { arguments: args } = Schema.decodeUnknownSync(
    Schema.Struct({
      operation: Schema.Struct({
        result: Schema.Struct({
          actionCancellation: Schema.Struct({
            kind: Schema.Literal("available"),
            arguments: JsonSchema,
          }),
        }),
      }),
    }),
  )(state.json).operation.result.actionCancellation;
  const cancelled = await table.call("cancel_battle_action", args);
  expect(cancelled.refused, cancelled.text).toBe(false);
}

const javelin = ({ summary }: { readonly summary: string }) =>
  summary === "Take the Attack action by throwing Javelin.";

async function startsThrow(table: Table, surface: string) {
  const act = (await table.acts()).find(javelin);
  if (act === undefined) throw new Error("No offered Javelin throw.");
  const ready = act.readyCalls?.[0];
  return surface === "regular"
    ? {
        target: act.initialHoles?.find(({ kind }) => kind === "targetChoice"),
        subject: act.subject,
      }
    : {
        target: (
          await table.played(ready?.tool ?? "", ready?.arguments ?? {})
        ).operation.result.envelope.frontier.holes?.find(
          ({ kind }) => kind === "targetChoice",
        ),
        subject: undefined,
      };
}

async function catalog(table: Table, unitId: string) {
  const args = { unitId };
  const response = await table.connection.client.callTool({
    name: "inspect_catalog_unit",
    arguments: args,
  });
  console.info(
    JSON.stringify({ tool: "inspect_catalog_unit", args, response }),
  );
  const decoded = Schema.decodeUnknownSync(
    Schema.Struct({
      content: Schema.Tuple([Schema.Struct({ text: Schema.String })]),
    }),
  )(response);
  return JSON.parse(decoded.content[0].text);
}

describe.each(SURFACES)(
  "Checked numeric boundaries on the %s surface",
  (surface) => {
    it(
      "discovers and plays Rogue Expertise's noninitial level-six threshold",
      { timeout: 300_000 },
      async () => {
        await Table.openSaved(surface, async (table) =>
          recorded(table, `${surface}-expertise`, async () => {
            const record = await catalog(table, "rogue_expertise");
            const { unitRecordJson } = Schema.decodeUnknownSync(
              Schema.Struct({ unitRecordJson: Schema.String }),
            )(record);
            expect(JSON.parse(unitRecordJson)).toMatchObject({
              mechanics: {
                grants: [
                  {
                    choiceCount: {
                      kind: "class_level_additional_choices",
                      initial: 2,
                      increases: [{ atLevel: 6, choose: 2 }],
                    },
                  },
                ],
              },
            });
            const create = (name: string, level: 5 | 6) =>
              createsCharacter(table, {
                name,
                classPath:
                  level === 5
                    ? [
                        "class_rogue",
                        "class_rogue",
                        "class_rogue",
                        "class_rogue",
                        "class_rogue",
                      ]
                    : [
                        "class_rogue",
                        "class_rogue",
                        "class_rogue",
                        "class_rogue",
                        "class_rogue",
                        "class_rogue",
                      ],
                abilityScores: {
                  str: 8,
                  dex: 15,
                  con: 14,
                  int: 12,
                  wis: 13,
                  cha: 10,
                },
                options: [
                  "background_soldier",
                  "species_human",
                  "two_and_one:dex:con",
                ],
              });
            const lower = await create("expertise-five", 5);
            const direct = await create("expertise-six", 6);
            const inspect = (characterId: string) =>
              accepted(table, "inspect_character_session", { characterId });
            const before = await inspect(lower);
            const previous = expertise(before);
            const atSix = expertise(await inspect(direct));
            expect(previous).toHaveLength(2);
            expect(atSix).toHaveLength(4);
            expect(new Set(atSix).size).toBe(4);
            expect(atSix).toEqual(expect.arrayContaining(previous));
            const [repeated] = previous;
            if (repeated === undefined)
              throw new Error("No initial expertise selection.");
            const advanceTool =
              surface === "chatgpt"
                ? "advance_class_level"
                : "apply_character_session_operation";
            const gain = (optionIds: readonly string[]): Json => ({
              characterId: lower,
              operation: {
                kind: "advanceClassLevel",
                levelGain: {
                  tag: "classLevelGain",
                  classUnitId: "class_rogue",
                  hitPointRule: { tag: "fixedHigherLevelGain" },
                  gainedChoices: [
                    {
                      kind: "unitChoice",
                      featureUnitId: "rogue_expertise",
                      choiceKey: "class_feature_proficiency_choice",
                      optionIds,
                    },
                  ],
                },
              },
            });
            const rejected = await table.call(
              advanceTool,
              gain([repeated, repeated]),
            );
            expect(rejected.refused, rejected.text).toBe(true);
            expect(await inspect(lower)).toEqual(before);
            await accepted(
              table,
              advanceTool,
              gain(atSix.filter((skill) => !previous.includes(skill))),
            );
            expect(expertise(await inspect(lower)).sort()).toEqual(
              [...atSix].sort(),
            );
            await table.reopen();
            expect(expertise(await inspect(lower)).sort()).toEqual(
              [...atSix].sort(),
            );
          }),
        );
      },
    );

    it(
      "rejects an out-of-range throw, cancels, resumes its saved retry and deals damage through a Reaction",
      { timeout: 300_000 },
      async () => {
        await Table.openSaved(surface, async (table) =>
          recorded(table, `${surface}-throw`, async () => {
            const fighter = await createsCharacter(table, {
              name: "thrower",
              classPath: ["class_fighter"],
              abilityScores: {
                str: 15,
                dex: 13,
                con: 14,
                int: 8,
                wis: 12,
                cha: 10,
              },
              options: [
                "background_soldier",
                "species_human",
                "two_and_one:str:con",
              ],
              // A Flail in one hand leaves a hand to draw and throw a Javelin.
              holds: "weapon_flail",
            });
            const { client, playSessionId } = table.connection;
            retainAcceptancePlaySessionAccess(client, { playSessionId });
            await createAndFinalizeElfWizardFive(
              client,
              "draft:throw-target-wizard",
            );
            const start = await table.played("start_battle", {
              battleId: "battle:checked-thrown-distance",
              initiativeMode: "direct",
              companionAdmissions: [],
              initialCombatants: [
                {
                  kind: "characterSession",
                  characterId: fighter,
                  combatantId: "thrower",
                  initiative: 20,
                  ammunitionStocks: [],
                },
                {
                  kind: "characterSession",
                  characterId: testCharacterId("draft:throw-target-wizard"),
                  combatantId: "wizard",
                  initiative: 10,
                  ammunitionStocks: [],
                },
              ],
            });
            const full = hitPointsOf(start, "wizard");
            const menus: unknown[] = [];
            const duplicates: string[] = [];
            await menu(table, menus, duplicates);
            const opened = await startsThrow(table, surface);
            const target = opened.target;
            if (target === undefined)
              throw new Error("No offered target question.");
            expect(target).toMatchObject({
              attack: {
                targetConstraint: {
                  kind: "rangedRange",
                  normalFeet: 30,
                  longFeet: 120,
                },
              },
            });
            const invalid = throwsAt("wizard", 121)(target);
            if (invalid === undefined)
              throw new Error("The offered throw asks no target.");
            const holeId = target.holeId;
            const rejected = await table.answer(opened.subject, {
              kind: target.kind,
              holeId,
              ...invalid,
            });
            expect(JSON.stringify(rejected)).toContain(
              "outside the selected attack's supported target constraint",
            );
            expect((await openQuestion(table)).holeId).toBe(holeId);
            await cancel(table);
            const retry = await startsThrow(table, surface);
            if (retry.target === undefined)
              throw new Error("No retry target question.");
            const valid = throwsAt("wizard", 20)(retry.target);
            if (valid === undefined) throw new Error("No throw target answer.");
            await table.answer(retry.subject, {
              kind: retry.target.kind,
              holeId: retry.target.holeId,
              ...valid,
            });
            const pending = await table.played("read_battle_state", {});
            await table.reopen();
            const restored = await table.played("read_battle_state", {});
            expect(restored.operation.result.envelope.frontier).toEqual(
              pending.operation.result.envelope.frontier,
            );
            const hit = await table.settle(restored, [hits]);
            // Shield's five AC cannot stop a25, so the same throw still deals damage.
            const dealt = await table.react(hit, "castTriggeredReactionSpell", [
              declines,
              rollsTwos,
            ]);
            expect(hitPointsOf(dealt, "wizard")).toBeLessThan(full ?? 0);
            await menu(table, menus, duplicates);
            await table.goesOn();
            console.info(
              JSON.stringify({
                surface,
                menus,
                duplicateLabelSummaryPairs: duplicates,
              }),
            );
            expect(
              duplicates,
              "Full offered menus must have unique label/summary pairs; policy exception is pending.",
            ).toEqual([]);
          }),
        );
      },
    );
  },
);
