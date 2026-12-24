import { combatantId } from "@dnd/battle-runtime";
import { finalizeCharacterDraft } from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
  unitLibrary,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import {
  attacksFrom,
  declines,
  hits,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Battle,
  type Json,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";

const DWARF = "dwarf";
const SKELETON = "skeleton";

/** A level 1 Dwarf Fighter beside a Skeleton, on the Dwarf's turn. */
function dwarfBattle(): Battle {
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:mcp-stonecunning",
    unitLibrary,
    speciesUnitId: unitId("species_dwarf"),
    progression: testProgression(unitLibrary, unitId("class_fighter"), 1),
    fixtureOptionIds: manifestFixtureOptionIds,
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") throw new Error(`Creation: ${result.tag}`);
  const dwarf = characterSheet({
    characterIdText: "character:mcp-stonecunning",
    combatantId: combatantId(DWARF),
    build: result.build,
    initiative: 20,
  });
  const sheets: CharacterSheet[] = [];
  if (dwarf.sheet.build.development !== undefined) sheets.push(dwarf.sheet);
  return {
    sheets,
    session: battleSessionFromSheets({
      battleIdText: "battle:mcp-stonecunning",
      characters: [dwarf],
      monsters: [
        monsterBattleInput(
          combatantId(SKELETON),
          10,
          srdStatBlock(statBlockId("stat_block_skeleton")),
        ),
      ],
    }),
  };
}

const hpOf = (played: Awaited<ReturnType<Table["played"]>>, id: string) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: candidate }) => candidate === id,
  )?.hp;

const AttackSelectionSchema = Schema.Struct({
  attack: Schema.Struct({ selection: JsonSchema }),
});

const walk =
  (provokedOpportunityAttacks: readonly Json[]): Answer =>
  (hole) =>
    hole.kind === "movement"
      ? {
          value: {
            speedKind: "walk",
            path: [
              {
                distanceFeet: 10,
                activity: "ordinary",
                difficultTerrain: "none",
                movesCloserThroughDirectionalArea: false,
                draggedGrappledTargetIds: [],
              },
            ],
            provokedOpportunityAttacks,
          },
        }
      : undefined;

const CancellationSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      actionCancellation: Schema.Struct({
        tool: Schema.Literal("cancel_battle_action"),
        arguments: JsonSchema,
      }),
    }),
  }),
});

const EndedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      characters: Schema.Array(
        Schema.Struct({
          session: Schema.Struct({
            resourceExpenditures: Schema.Array(JsonSchema),
          }),
        }),
      ),
    }),
  }),
});

const unarmed = ({ summary }: { readonly summary: string }) =>
  summary === "Take the Attack action with Unarmed Strike.";

/** The last blow deals ordinary damage rather than knocking the target out. */
const dealsOrdinaryDamage: Answer = (hole) =>
  hole.kind === "attackDamageDisposition"
    ? { value: { kind: "ordinaryDamage" } }
    : undefined;

/** The selection of the first attack target question among `questions`. */
function attackSelection(questions: readonly Json[]): Json {
  const question = questions.find(({ kind }) => kind === "targetChoice");
  return Schema.decodeUnknownSync(AttackSelectionSchema)(question).attack
    .selection;
}

// .references/srd-5.2.1/character-origins.md:176-178 (Stonecunning): "As a
// Bonus Action, you gain Tremorsense with a range of 60 feet for 10 minutes.
// [...] You can use this Bonus Action a number of times equal to your
// Proficiency Bonus".
describe.each(SURFACES)("Stonecunning on the %s surface", (surface) => {
  it(
    "spends the Bonus Action, refuses a target out of reach, takes an Opportunity Attack and ends the battle",
    {
      timeout: 120_000,
    },
    async () => {
      await Table.play(surface, dwarfBattle(), async (table) => {
        const offered = await table.acts();
        const keys = offered.map(({ label, summary }) => `${label}|${summary}`);
        expect(keys.filter((key) => key.startsWith("Stonecunning|"))).toEqual([
          "Stonecunning|Use Stonecunning.",
        ]);

        const used = await table.act(
          ({ label }) => label === "Stonecunning",
          [],
        );
        expect(used.operation.result.result?.tag).toBe("resolved");
        const afterUse = (await table.acts()).map(({ label }) => label);
        expect(afterUse).not.toContain("Stonecunning");
        expect(afterUse).not.toContain("Second Wind");

        const strike = [attacksFrom(SKELETON, 5), hits, declines];
        await expect(
          table.act(unarmed, [attacksFrom(SKELETON, 10), hits]),
        ).rejects.toThrow(
          "Attack target is outside the selected attack's supported target constraint.",
        );
        const open = await table.call("read_battle_state", {});
        const { tool, arguments: cancel } = Schema.decodeUnknownSync(
          CancellationSchema,
        )(open.json).operation.result.actionCancellation;
        const cancelled = await table.call(tool, cancel);
        expect(cancelled.refused).toBe(false);
        expect((await table.acts()).map(({ label }) => label)).not.toContain(
          "Stonecunning",
        );

        const questions: Json[] = [];
        const struck = await table.act(unarmed, [
          (hole) => {
            questions.push(hole);
            return undefined;
          },
          ...strike,
          dealsOrdinaryDamage,
        ]);
        const firstHp = hpOf(struck, SKELETON) ?? 13;
        expect(firstHp).toBeLessThan(13);
        await table.endTurn();

        const provoked = await table.act(
          ({ label }) => label === "Move",
          [
            walk([
              {
                reactorId: DWARF,
                distanceFeet: 5,
                ...attackSelection(questions),
              },
            ]),
          ],
        );
        const answered = await table.react(provoked, "opportunityAttack", [
          ...strike,
          dealsOrdinaryDamage,
        ]);
        let skeletonHp = hpOf(answered, SKELETON) ?? firstHp;
        expect(skeletonHp).toBeLessThan(firstHp);
        while (skeletonHp > 0) {
          await table.endTurn();
          await table.act(({ label }) => label === "Move", [walk([])]);
          skeletonHp =
            hpOf(
              await table.act(unarmed, [...strike, dealsOrdinaryDamage]),
              SKELETON,
            ) ?? 0;
        }
        // Stonecunning has no early end, and the battle hands the sheet back
        // only once it has lapsed: 10 minutes, 100 rounds.
        let rounds = 0;
        let ended = await table.call("end_battle", {});
        while (ended.refused && rounds < 120) {
          const labels = (await table.acts()).map(({ label }) => label);
          await table.act(
            ({ label }) =>
              label ===
              (labels.includes("End Turn") ? "End Turn" : "Start Turn"),
            [],
          );
          if (labels.includes("End Turn")) rounds += 1;
          ended = await table.call("end_battle", {});
        }
        expect(ended.refused).toBe(false);
        expect(rounds).toBe(100);
        // The use spent in the battle stays spent on the sheet.
        const [handedBack] = Schema.decodeUnknownSync(EndedSchema)(ended.json)
          .operation.result.characters;
        expect(handedBack?.session.resourceExpenditures).toEqual([
          {
            tag: "useCountResource",
            unitId: "species_dwarf_stonecunning",
            expended: 1,
          },
        ]);
      });
    },
  );
});
