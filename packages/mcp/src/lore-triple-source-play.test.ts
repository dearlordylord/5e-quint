// RAW: .references/srd-5.2.1/classes.md:1737-1742.
import { describe, expect, test } from "vitest";
import { Schema } from "effect";
import {
  accepted,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import {
  castsAt,
  rollsSpellDamage,
  rolls,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import type { Answer } from "./damage-reaction-table.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";

const SlotsSchema = Schema.Struct({
  detail: Schema.Struct({
    sheetProjection: Schema.Struct({
      spellSlots: Schema.Array(
        Schema.Struct({
          spellLevel: Schema.Number,
          count: Schema.Number,
          expended: Schema.Number,
        }),
      ),
    }),
  }),
});
const CancellationSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      actionCancellation: Schema.Struct({
        tool: Schema.String,
        arguments: JsonSchema,
      }),
    }),
  }),
});

async function rejectsAndCancels(
  table: Table,
  surface: string,
  spell: string,
  kind: string,
  value: unknown,
  answers: readonly Answer[] = [],
) {
  const act = (await table.acts()).find(casts(spell));
  if (act === undefined) throw new Error(`Expected offered ${spell}`);
  await expect(table.act(casts(spell), answers)).rejects.toThrow(
    "Nobody answers",
  );
  const state = await table.played("read_battle_state", {});
  const frontier = state.operation.result.envelope.frontier;
  const hole = (frontier.holes ?? act.initialHoles)?.find(
    (asked) => asked.kind === kind,
  );
  if (hole === undefined) throw new Error(`Expected ${kind}`);
  const fill = { kind, holeId: hole.holeId, value };
  const reply =
    surface === "chatgpt"
      ? await table.call("provide_battle_input", { fill })
      : await table.call("fill_battle_hole", {
          subject: frontier.replaySubject ?? act.subject,
          fill,
        });
  expect(reply.refused || reply.text.includes('"tag":"invalid"')).toBe(true);
  const beforeCancel = await table.call("read_battle_state", {});
  const cancellation = Schema.decodeUnknownSync(CancellationSchema)(
    beforeCancel.json,
  ).operation.result.actionCancellation;
  const cancelled = await table.call(cancellation.tool, cancellation.arguments);
  expect(cancelled.refused, cancelled.text).toBe(false);
  expect(cancelled.text).toContain("battleActionCancelled");
}

describe.each(SURFACES)("Lore Magical Discoveries over %s MCP", (surface) => {
  test.each([false, true])(
    "keeps newly added Bard distinct from two grants (equal modifiers: %s)",
    async (equalModifiers) => {
      await Table.open(surface, async (table) => {
        const call = table.call.bind(table);
        let choiceRounds = 0;
        table.call = async (name, args) => {
          if (
            name === "get_character_creation_choices" &&
            ++choiceRounds > 20
          ) {
            throw new Error(
              "Lore creation exceeded 20 offered-question rounds",
            );
          }
          return call(name, args);
        };
        const characterId = await createsCharacter(table, {
          name: "lore-discoveries",
          classPath: ["class_bard", ...Array<string>(5).fill("class_bard")],
          abilityScores: equalModifiers
            ? { str: 8, dex: 13, con: 12, int: 10, wis: 14, cha: 15 }
            : { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 },
          options: [
            "background_sage",
            equalModifiers ? "two_and_one:wis:int" : "two_and_one:int:wis",
            "wis",
            "fire_bolt",
            "ray_of_frost",
            "shield",
            "infernal",
            "species_tiefling",
            "subclass_bard_college_of_lore",
            "option_a",
            "feat_ability_score_improvement",
            "feat_tough",
          ],
          byQuestion: {
            "bard_magical_discoveries:c:chosen_prepared_spell_access": [
              "fireball",
              "fire_bolt",
            ],
            "bard_bonus_proficiencies:c:class_feature_proficiency_choice": [
              "performance",
              "persuasion",
              "religion",
            ],
            "species_human_skillful:c:species_trait_proficiency_choice": [
              "stealth",
            ],
            "bard_ability_score_improvement_l4:c:class_feature_ability_score_increase_choice":
              ["ability_score:cha:+2:max20"],
          },
        });
        const sheet = await accepted(table, "inspect_character_session", {
          characterId,
        });
        expect(JSON.stringify(sheet)).toContain("fireball");
        expect(JSON.stringify(sheet)).toContain("fire_bolt");
        const started = await table.played("start_battle", {
          battleId: "battle:lore-discoveries",
          initiativeMode: "direct",
          companionAdmissions: [],
          initialCombatants: [
            {
              kind: "characterSession",
              characterId,
              combatantId: "bard",
              initiative: 20,
              ammunitionStocks: [],
            },
            {
              kind: "statBlock",
              statBlockId: "stat_block_ogre",
              combatantId: "ogre",
              initiative: 10,
              ammunitionStocks: [],
              admissionSource: { kind: "encounterParticipant" },
            },
          ],
        });
        const observed = (await table.acts()).filter(casts("Fire Bolt"));
        const bard = observed.filter(({ label }) => label.includes("(Bard;"));
        const oldGrants = observed.filter(
          ({ label }) => !label.includes("(Bard;"),
        );
        const oldKeys = new Set(
          oldGrants.map(({ label, summary }) =>
            JSON.stringify([label, summary]),
          ),
        );
        expect(
          bard.filter(({ label }) => label.startsWith("Ready ")),
        ).toHaveLength(4);
        expect(bard).toHaveLength(5);
        for (const { label, summary } of bard)
          expect(oldKeys.has(JSON.stringify([label, summary]))).toBe(false);
        const bardKey = (act: { label: string }) =>
          act.label.startsWith("Fire Bolt (Bard;");
        const before = hitPointsOf(started, "ogre");
        const damage: Answer = (hole) =>
          hole.kind === "rolledDice"
            ? hole.damageDice === undefined
              ? rollsSpellDamage(2, 2)(hole)
              : rollsTwos(hole)
            : undefined;
        await rejectsAndCancels(
          table,
          surface,
          "Fire Bolt (Bard;",
          "targetChoice",
          "nobody",
        );
        const firstAttack = await table.act(bardKey, [
          castsAt("ogre", undefined, { distanceFeet: 30 }),
          (hole) => {
            if (hole.kind !== "attackRoll") return undefined;
            expect(hole.attackBonus).toBe(6);
            return rolls(16)(hole);
          },
        ]);
        const first = await table.passes(firstAttack, [damage]);
        expect(hitPointsOf(first, "ogre")).toBe((before ?? 0) - 4);
        await table.endTurn();
        await table.endTurn();
        // One actual offered old grant is selected; its two sources remain indistinguishable.
        const secondAttack = await table.act(
          ({ label }) => label === "Fire Bolt",
          [
            castsAt("ogre", undefined, { distanceFeet: 30 }),
            (hole) => {
              if (hole.kind !== "attackRoll") return undefined;
              expect(hole.attackBonus).toBe(equalModifiers ? 6 : 4);
              return rolls(equalModifiers ? 16 : 14)(hole);
            },
          ],
        );
        const second = await table.passes(secondAttack, [damage]);
        expect(hitPointsOf(second, "ogre")).toBe((before ?? 0) - 8);
        await table.goesOn();
        const after = Schema.decodeUnknownSync(SlotsSchema)(
          await accepted(table, "inspect_character_session", { characterId }),
        );
        expect(
          after.detail.sheetProjection.spellSlots.every(
            ({ expended }) => expended === 0,
          ),
        ).toBe(true);
      });
    },
  );
});
