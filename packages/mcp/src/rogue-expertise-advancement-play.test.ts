import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { SKILLS } from "@dnd/surface/surface/types";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  accepted,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  SURFACES,
  Table,
  type Json,
} from "./damage-reaction-table.test-support.ts";

const BuildSchema = Schema.Struct({
  detail: Schema.Struct({
    build: Schema.Struct({
      progression: Schema.Struct({
        startingClass: Schema.String,
        advancements: Schema.Array(
          Schema.Struct({ classUnitId: Schema.String }),
        ),
      }),
      proficiencyChoices: Schema.Array(
        Schema.Struct({
          kind: Schema.String,
          skill: Schema.optionalKey(Schema.String),
        }),
      ),
    }),
  }),
});
const QuestionsSchema = Schema.Struct({
  holes: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({
        source: Schema.Unknown,
      }),
    ),
  ),
});
const ChoiceSourceSchema = Schema.Struct({
  tag: Schema.Literal("unitChoice"),
  unitId: Schema.String,
  choiceKey: Schema.String,
});
const skillsOf = (sheet: unknown, kind: string) =>
  Schema.decodeUnknownSync(BuildSchema)(
    sheet,
  ).detail.build.proficiencyChoices.flatMap((choice) =>
    choice.kind === kind && choice.skill !== undefined ? [choice.skill] : [],
  );
const rogueLevelOf = (sheet: unknown) => {
  const progression =
    Schema.decodeUnknownSync(BuildSchema)(sheet).detail.build.progression;
  expect(progression.startingClass).toBe("class_rogue");
  expect(
    progression.advancements.every(
      ({ classUnitId }) => classUnitId === "class_rogue",
    ),
  ).toBe(true);
  return progression.advancements.length + 1;
};

describe.each(SURFACES)(
  "Rogue additional Expertise through %s MCP",
  (surface) => {
    it(
      "retains existing choices and gains exactly two eligible skills atomically",
      { timeout: 300_000 },
      async () => {
        await Table.openSaved(surface, async (table) => {
          const calls: unknown[] = [];
          let expertiseSource: typeof ChoiceSourceSchema.Type | undefined;
          const original = table.call.bind(table);
          table.call = async (name, args) => {
            const response = await original(name, args);
            calls.push({ name, args, ...response });
            if (
              name === "get_character_creation_choices" &&
              !response.refused
            ) {
              const json = response.json as Json;
              const result =
                (json.operation as { result?: unknown } | undefined)?.result ??
                json;
              for (const hole of Schema.decodeUnknownSync(QuestionsSchema)(
                result,
              ).holes ?? []) {
                if (
                  Schema.is(ChoiceSourceSchema)(hole.source) &&
                  hole.source.unitId === "rogue_expertise"
                )
                  expertiseSource = hole.source;
              }
            }
            return response;
          };
          try {
            const tools = await table.connection.client.listTools();
            calls.push({ listTools: tools });
            const advanceTool =
              surface === "regular"
                ? "apply_character_session_operation"
                : "advance_class_level";
            expect(tools.tools.some(({ name }) => name === advanceTool)).toBe(
              true,
            );
            const characterId = await createsCharacter(table, {
              name: `rogue-five-${surface}`,
              classPath: [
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
            const inspect = () =>
              accepted(table, "inspect_character_session", { characterId });
            const before = await inspect();
            expect(rogueLevelOf(before)).toBe(5);
            if (expertiseSource === undefined)
              throw new Error("Creation did not offer an Expertise owner.");
            const source = expertiseSource;
            const record = await table.connection.client.callTool({
              name: "inspect_catalog_unit",
              arguments: { unitId: source.unitId },
            });
            calls.push({
              name: "inspect_catalog_unit",
              args: { unitId: source.unitId },
              response: record,
            });
            const catalogText = Schema.decodeUnknownSync(
              Schema.Struct({
                content: Schema.Tuple([Schema.Struct({ text: Schema.String })]),
              }),
            )(record).content[0].text;
            const catalog = JSON.parse(catalogText) as {
              unitRecordJson: string;
            };
            expect(JSON.parse(catalog.unitRecordJson)).toMatchObject({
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
            const previous = skillsOf(before, "skill_expertise");
            const proficient = skillsOf(before, "skill");
            expect(previous).toHaveLength(2);
            const eligible = proficient.filter(
              (skill) => !previous.includes(skill),
            );
            expect(eligible.length).toBeGreaterThanOrEqual(2);
            const chosen = eligible.slice(0, 2);
            const unproficient = SKILLS.find(
              (skill) =>
                !proficient.includes(skill) && !previous.includes(skill),
            );
            if (unproficient === undefined)
              throw new Error("An unproficient canonical skill is required.");
            expect(SKILLS).toContain(unproficient);
            expect(proficient).not.toContain(unproficient);
            expect(previous).not.toContain(unproficient);
            const gain = (
              optionIds: readonly string[],
              featureUnitId = source.unitId,
            ): Json => ({
              characterId,
              operation: {
                kind: "advanceClassLevel",
                levelGain: {
                  tag: "classLevelGain",
                  classUnitId: "class_rogue",
                  hitPointRule: { tag: "fixedHigherLevelGain" },
                  gainedChoices: [
                    {
                      kind: "unitChoice",
                      featureUnitId,
                      choiceKey: source.choiceKey,
                      optionIds,
                    },
                  ],
                },
              },
            });
            for (const invalid of [
              gain([]),
              gain([chosen[0]!, chosen[0]!]),
              gain([previous[0]!, chosen[0]!]),
              gain([chosen[0]!]),
              gain([...chosen, eligible[2] ?? previous[0]!]),
              gain(chosen, "bard_expertise"),
              gain([unproficient, chosen[0]!]),
              gain(["not-a-skill", chosen[0]!]),
            ]) {
              const refused = await table.call(advanceTool, invalid);
              expect(refused.refused, refused.text).toBe(true);
              expect(await inspect()).toEqual(before);
            }
            const advanced = await table.call(advanceTool, gain(chosen));
            const after = await inspect();
            if (advanced.refused) {
              expect(after).toEqual(before);
              throw new Error(`${advanceTool}: ${advanced.text}`);
            }
            expect(rogueLevelOf(after)).toBe(6);
            expect(skillsOf(after, "skill_expertise").sort()).toEqual(
              [...previous, ...chosen].sort(),
            );
            expect(new Set(skillsOf(after, "skill_expertise")).size).toBe(4);
            await table.reopen();
            expect(await inspect()).toEqual(after);
          } finally {
            const directory = process.env.DND_1574_EVIDENCE_DIRECTORY;
            if (directory !== undefined) {
              await mkdir(directory, { recursive: true });
              await writeFile(
                join(directory, `${surface}.json`),
                JSON.stringify(calls, null, 2),
              );
            }
          }
        });
      },
    );
  },
);

describe.each(SURFACES)(
  "Rogue creation and required threshold control through %s MCP",
  (surface) => {
    it(
      "direct creation6 is a separate four-skill control; missing advancement choices preserve5",
      { timeout: 300_000 },
      async () => {
        await Table.openSaved(surface, async (table) => {
          const calls: unknown[] = [];
          const original = table.call.bind(table);
          table.call = async (name, args) => {
            const response = await original(name, args);
            calls.push({ name, args, ...response });
            return response;
          };
          try {
            const create = (level: 5 | 6) =>
              createsCharacter(table, {
                name: `rogue-control-${level}-${surface}`,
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
            const direct = await create(6);
            const sheet = await accepted(table, "inspect_character_session", {
              characterId: direct,
            });
            expect(rogueLevelOf(sheet)).toBe(6);
            expect(skillsOf(sheet, "skill_expertise")).toHaveLength(4);
            expect(new Set(skillsOf(sheet, "skill_expertise")).size).toBe(4);
            const lower = await create(5);
            const inspect = () =>
              accepted(table, "inspect_character_session", {
                characterId: lower,
              });
            const before = await inspect();
            const tool =
              surface === "regular"
                ? "apply_character_session_operation"
                : "advance_class_level";
            const refusal = await table.call(tool, {
              characterId: lower,
              operation: {
                kind: "advanceClassLevel",
                levelGain: {
                  tag: "classLevelGain",
                  classUnitId: "class_rogue",
                  hitPointRule: { tag: "fixedHigherLevelGain" },
                  gainedChoices: [],
                },
              },
            });
            const after = await inspect();
            expect(refusal.refused, refusal.text).toBe(true);
            expect(after).toEqual(before);
            expect(rogueLevelOf(after)).toBe(5);
          } finally {
            const directory = process.env.DND_1574_EVIDENCE_DIRECTORY;
            if (directory !== undefined) {
              await mkdir(directory, { recursive: true });
              await writeFile(
                join(directory, `${surface}-control.json`),
                JSON.stringify(calls, null, 2),
              );
            }
          }
        });
      },
    );
  },
);
