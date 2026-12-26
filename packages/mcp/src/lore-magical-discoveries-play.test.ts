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
} from "./damage-reaction-answers.test-support.ts";
import type { Answer } from "./damage-reaction-table.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import { cannotCancel } from "./lowering-dice-play.test-support.ts";

// The Ogre's Dexterity modifier is -1: 13 - 1 = 12 fails the Bard's DC14,
// but would succeed against Wisdom DC12 or Intelligence DC11.
const failsBardSave =
  (area?: object): Answer =>
  (hole) =>
    hole.kind === "savingThrowOutcome"
      ? {
          value: {
            ...(area === undefined ? {} : { area }),
            outcomes: [
              {
                targetId: "ogre",
                succeeded: false,
                d20TestRoll: { tag: "single", naturalD20: 13 },
              },
            ],
          },
        }
      : undefined;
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

const fireballArea = {
  kind: "pointOriginSphereSaveDamageArea",
  originAnchor: { kind: "combatant", combatantId: "ogre" },
  affectedTargetIds: ["ogre"],
  objectIgnitionFacts: [],
};

describe.each(SURFACES)("Lore Magical Discoveries over %s MCP", (surface) => {
  test("creates Lore6 and casts both discoveries through end_battle", async () => {
    await Table.open(surface, async (table) => {
      const call = table.call.bind(table);
      let choiceRounds = 0;
      table.call = async (name, args) => {
        if (name === "get_character_creation_choices" && ++choiceRounds > 20) {
          throw new Error("Lore creation exceeded 20 offered-question rounds");
        }
        return call(name, args);
      };
      const characterId = await createsCharacter(table, {
        name: "lore-discoveries",
        classPath: ["class_bard", ...Array<string>(5).fill("class_bard")],
        abilityScores: { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 },
        options: [
          "background_soldier",
          "species_human",
          "subclass_bard_college_of_lore",
          "option_a",
          "feat_ability_score_improvement",
          "feat_tough",
        ],
        byQuestion: {
          "bard_magical_discoveries:c:chosen_prepared_spell_access": [
            "fireball",
            "sacred_flame",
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
      expect(JSON.stringify(sheet)).toContain("sacred_flame");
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
      await rejectsAndCancels(
        table,
        surface,
        "Sacred Flame",
        "targetChoice",
        "nobody",
      );
      await rejectsAndCancels(
        table,
        surface,
        "Fireball",
        "savingThrowOutcome",
        { outcomes: [] },
      );
      await expect(
        table.act(casts("Fireball"), [failsBardSave(fireballArea)]),
      ).rejects.toThrow("Nobody answers");
      const pendingDamage = await table.played("read_battle_state", {});
      await cannotCancel(table, "acceptedOutcome");
      const damageFrontier = pendingDamage.operation.result.envelope.frontier;
      const damageHole = damageFrontier.holes?.find(
        (hole) => hole.kind === "rolledDice",
      );
      if (damageHole === undefined)
        throw new Error("Expected Fireball damage question");
      const wrongDice = {
        kind: "rolledDice",
        holeId: damageHole.holeId,
        value: [{ results: [0] }],
      };
      const refusedDamage =
        surface === "chatgpt"
          ? await table.call("provide_battle_input", { fill: wrongDice })
          : await table.call("fill_battle_hole", {
              subject: damageFrontier.replaySubject,
              fill: wrongDice,
            });
      expect(refusedDamage.refused).toBe(true);
      const fireball = await table.settle(
        await table.played("read_battle_state", {}),
        [rollsSpellDamage(2, 2, 2, 2, 2, 2, 2, 2)],
      );
      expect(hitPointsOf(fireball, "ogre")).toBe(
        (hitPointsOf(started, "ogre") ?? 0) - 16,
      );
      await table.endTurn();
      await table.endTurn();
      const flame = await table.act(casts("Sacred Flame"), [
        castsAt("ogre"),
        failsBardSave(),
        rollsSpellDamage(2, 2),
      ]);
      expect(hitPointsOf(flame, "ogre")).toBe(
        (hitPointsOf(fireball, "ogre") ?? 0) - 4,
      );
      await table.goesOn();
      const after = Schema.decodeUnknownSync(SlotsSchema)(
        await accepted(table, "inspect_character_session", { characterId }),
      );
      expect(after.detail.sheetProjection.spellSlots).toEqual([
        { spellLevel: 1, count: 4, expended: 0 },
        { spellLevel: 2, count: 3, expended: 0 },
        { spellLevel: 3, count: 3, expended: 1 },
      ]);
    });
  });
});
