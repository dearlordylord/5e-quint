// spells.md, Acid Arrow: "On a hit, the target takes 4d4 Acid damage and 2d4
// Acid damage at the end of its next turn."
// Two Wizards hit an Ogre with Acid Arrow, so its End Turn asks for two 2d4
// at once. A wrong roll for either is refused when it is sent, and its
// question stays open; the game is saved and opened between the answers, and
// the battle goes on to end_battle (#1476).
import { combatantId } from "@dnd/battle-runtime";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { characterSheet } from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { WIZARD_PREPARED_SPELL_CHOICE_KEY } from "../../character-creation-runtime/src/phase1-manifest.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import { castsAt, hits } from "./damage-reaction-answers.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import {
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import {
  actsUpTo,
  answersRest,
  cannotCancel,
  leavesOpen,
  refusals,
  rollsFor,
} from "./lowering-dice-play.test-support.ts";

const ACID = "Spell turn-end damage (2d4)";
const OUTSIDE_D4 = "filled die roll 9 is outside d4";
const WRONG_COUNT = "filled dice count does not match current phase";

/** A Wizard 8 who prepared Acid Arrow, from its spellbook, in place of Scorching Ray. */
const wizard = (id: string, initiative: number) =>
  characterSheet({
    characterIdText: `character:${id}`,
    combatantId: combatantId(id),
    build: createClassLevelPathBuild(
      {
        ...wizardLevelPathScenario,
        levels: {
          ...wizardLevelPathScenario.levels,
          8: {
            choices: wizardLevelPathScenario.levels[8].choices.map((choice) =>
              choice.choiceKey === WIZARD_PREPARED_SPELL_CHOICE_KEY
                ? {
                    ...choice,
                    optionIds: choice.optionIds.map((id) =>
                      id === "scorching_ray" ? "acid_arrow" : id,
                    ),
                  }
                : choice,
            ),
          },
        },
      },
      unitLibrary,
      8,
    ),
    initiative,
    unitLibrary,
  });

const OpenSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          holes: Schema.Array(Schema.Struct({ label: Schema.String })),
        }),
      }),
    }),
  }),
});

async function openLabels(table: Table): Promise<readonly string[]> {
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(OpenSchema)(
    json,
  ).operation.result.envelope.frontier.holes.map(({ label }) => label);
}

/** A new set of answers for each cast: a roll is used once. */
const arrowHits = () => [
  castsAt(OGRE, () => [], { distanceFeet: 30 }),
  hits,
  rollsFor("Spell damage (4d4-acid)", [1, 1, 1, 1]),
];

describe.each(SURFACES)(
  "a wrong roll at End Turn on the %s surface",
  (surface) => {
    it("two Acid Arrows ending at once: each wrong roll is refused, and the battle goes on", async () => {
      const battle = battleOf({
        battleIdText: "battle:end-turn-wrong-roll",
        characters: [wizard("wizard", 20), wizard("second-wizard", 15)],
        monsters: [ogre(OGRE, 5)],
      });
      await Table.playSaved(surface, battle, async (table) => {
        await table.act(casts("Acid Arrow"), arrowHits());
        await table.endTurn();
        await table.act(casts("Acid Arrow"), arrowHits());
        await table.endTurn();
        expect(
          await actsUpTo(table, ({ label }) => label === "End Turn", []),
        ).toBe(ACID);
        expect(await openLabels(table)).toEqual([ACID, ACID]);

        // Sent first, while the other roll is open.
        expect(await refusals(table, [[9, 9], [2]])).toEqual([
          OUTSIDE_D4,
          WRONG_COUNT,
        ]);
        await table.reopen();
        expect(await openLabels(table)).toEqual([ACID, ACID]);
        await cannotCancel(table, "runtimeProcedure");
        // The two casts were the first and the second selected act.
        const cancelled = await table.call("cancel_battle_action", {
          expectedSelectionId: "battle-action-selection:3",
        });
        expect(cancelled.refused, cancelled.text).toBe(true);
        expect(cancelled.text).toContain("runtimeProcedure");
        expect(await openLabels(table)).toEqual([ACID, ACID]);
        expect(
          await leavesOpen(table, answersRest(table, [rollsFor(ACID, [2, 2])])),
        ).toBe(ACID);
        const stuck = await table.call("end_battle", {});
        expect(stuck.refused, stuck.text).toBe(true);
        await table.reopen();
        expect(await openLabels(table)).toEqual([ACID]);

        // Sent last.
        expect(
          await refusals(table, [
            [9, 9],
            [2, 2, 2],
          ]),
        ).toEqual([OUTSIDE_D4, WRONG_COUNT]);
        await table.reopen();
        const burned = await answersRest(table, [rollsFor(ACID, [3, 1])]);
        // stat_block_ogre has 68 Hit Points: 4 and 4 from the arrows, then 4
        // and 4 of acid as its turn ends.
        expect(hitPointsOf(burned, OGRE)).toBe(52);
        const ended = await table.call("end_battle", {});
        expect(ended.refused, ended.text).toBe(false);
      });
    }, 300_000);
  },
);
