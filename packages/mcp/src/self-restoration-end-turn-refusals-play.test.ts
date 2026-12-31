// classes.md, Monk, Self-Restoration: "Through sheer force of will, you can
// remove one of the following conditions from yourself at the end of each of
// your turns: Charmed, Frightened, or Poisoned."
// A Monk 10 ends a turn under Ray of Enfeeblement, Acid Arrow and a
// Paladin's Abjure Foes, so End Turn asks for the order of the three, the save,
// the choice and the acid. Abjure Foes ends if the Monk takes damage, so the
// acid comes last. Each wrong answer is refused with its reason, as at any
// other End Turn, and its question stays open (GH-1568). The battle goes on,
// with Deflect Attacks against the Ogre's Greatclub, to end_battle.
import { combatantId } from "@dnd/battle-runtime";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { characterSheet } from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { monkLevelPathScenario } from "../../character-creation-runtime/src/monk-level-path-scenario.test-support.ts";
import { paladinLevelPathScenario } from "../../character-creation-runtime/src/paladin-level-path-scenario.test-support.ts";
import { WIZARD_PREPARED_SPELL_CHOICE_KEY } from "../../character-creation-runtime/src/phase1-manifest.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import { saves } from "./area-feature-answers.test-support.ts";
import {
  attacksFrom,
  castsAt,
  declines,
  hits,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  MONK,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  ifAsked,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import {
  answersRest,
  cannotCancel,
  leavesOpen,
  openQuestion,
  refusal,
  refusals,
  rollsFor,
} from "./lowering-dice-play.test-support.ts";
import { castsAtOnly } from "./spell-target-answers.test-support.ts";

const ENFEEBLER = "enfeebler";
const ARCHER = "archer";
const PALADIN = "paladin";

/**
 * A Wizard 8 who copied Ray of Enfeeblement in place of Ray of Sickness, and
 * prepared Acid Arrow, from its spellbook, in place of Scorching Ray.
 */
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
            choices: wizardLevelPathScenario.levels[8].choices.map(
              (choice) => ({
                ...choice,
                optionIds: choice.optionIds.map((option) =>
                  option === "ray_of_sickness"
                    ? "ray_of_enfeeblement"
                    : option === "scorching_ray" &&
                        choice.choiceKey === WIZARD_PREPARED_SPELL_CHOICE_KEY
                      ? "acid_arrow"
                      : option,
                ),
              }),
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

const monk = (initiative: number) =>
  characterSheet({
    characterIdText: "character:monk",
    combatantId: combatantId(MONK),
    build: createClassLevelPathBuild(monkLevelPathScenario, unitLibrary, 10),
    initiative,
    unitLibrary,
  });

const paladin = (initiative: number) =>
  characterSheet({
    characterIdText: "character:paladin",
    combatantId: combatantId(PALADIN),
    build: createClassLevelPathBuild(paladinLevelPathScenario, unitLibrary, 9),
    initiative,
    unitLibrary,
  });

/** The creature's conditions. */
const conditionsOf = (played: Played, id: string) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: candidate }) => candidate === id,
  )?.conditions;

const ORDER = "Choose the order of simultaneous end-turn effects";
const ACID = "Spell turn-end damage (2d4)";
const CHOICE = "Choose a condition to end or decline Self-Restoration";
const WRONG_ORDER =
  "The order of the effects that end with the turn must name each of them once.";

const OrderSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          holes: Schema.Tuple([
            Schema.Struct({
              occurrences: Schema.Array(
                Schema.Struct({
                  kind: Schema.String,
                  occurrenceId: Schema.String,
                }),
              ),
            }),
          ]),
        }),
      }),
    }),
  }),
});

/** The effects that End Turn asks to order, by kind. */
async function occurrences(table: Table) {
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(OrderSchema)(json).operation.result.envelope
    .frontier.holes[0].occurrences;
}

/** The save first, then Self-Restoration, then the acid. */
const acidLast = (
  offered: readonly { readonly kind: string; readonly occurrenceId: string }[],
) => {
  const rank = ({ kind }: { readonly kind: string }) =>
    kind === "spellTurnEndDamage" ? 2 : kind === "selfRestoration" ? 1 : 0;
  expect(offered.map(rank).sort()).toEqual([0, 1, 2]);
  return [...offered]
    .sort((one, other) => rank(one) - rank(other))
    .map(({ occurrenceId }) => occurrenceId);
};

const ordered =
  (occurrenceIds: readonly string[]): Answer =>
  (hole) =>
    hole.kind === "endTurnOccurrenceOrder"
      ? { value: { occurrenceIds } }
      : undefined;

const removes =
  (condition: string): Answer =>
  (hole) =>
    hole.kind === "selfRestorationChoice"
      ? { value: { kind: "remove", condition } }
      : undefined;

/** The Monk is Frightened only: a choice of Charmed is wrong. */
const WRONG_CHOICE = { value: { kind: "remove", condition: "charmed" } };
/** A save that names the caster, not the Monk. */
const WRONG_SAVE = {
  value: {
    outcomes: [
      {
        targetId: ENFEEBLER,
        succeeded: true,
        d20TestRoll: { tag: "single", naturalD20: 18 },
      },
    ],
  },
};

describe.each(SURFACES)(
  "a wrong answer at a Monk's Self-Restoration End Turn on the %s surface",
  (surface) => {
    it("each is refused with its reason, and the battle goes on", async () => {
      const battle = battleOf({
        battleIdText: "battle:self-restoration-end-turn-refusals",
        characters: [
          wizard(ENFEEBLER, 20),
          wizard(ARCHER, 15),
          paladin(12),
          monk(10),
        ],
        monsters: [ogre(OGRE, 5)],
      });
      await Table.play(surface, battle, async (table) => {
        await table.act(casts("Ray of Enfeeblement"), [
          castsAtOnly(MONK),
          saves({ [MONK]: false }),
        ]);
        await table.endTurn();
        await table.act(casts("Acid Arrow"), [
          castsAt(MONK, () => [], { distanceFeet: 30 }),
          hits,
          rollsFor("Spell damage (4d4-acid)", [1, 1, 1, 1]),
        ]);
        await table.endTurn();
        const abjured = await table.act(casts("Abjure Foes"), [
          saves({ [MONK]: false }),
        ]);
        expect(conditionsOf(abjured, MONK)).toContain("frightened");
        await table.endTurn();
        const monkHp = hitPointsOf(
          await table.played("read_battle_state", {}),
          MONK,
        );
        expect(
          await leavesOpen(
            table,
            table.act(({ label }) => label === "End Turn", []),
          ),
        ).toBe(ORDER);

        const offered = await occurrences(table);
        const order = acidLast(offered);
        for (const wrong of [order.slice(1), [...order, order[0]]])
          expect(
            await refusal(table, { value: { occurrenceIds: wrong } }),
          ).toBe(WRONG_ORDER);
        await cannotCancel(table, "runtimeProcedure");
        await leavesOpen(table, answersRest(table, [ordered(order)]));
        expect(await refusal(table, WRONG_SAVE)).toBe(
          "Spell condition end-turn Saving Throw outcome must match the ending-turn target.",
        );
        expect(
          await leavesOpen(
            table,
            answersRest(table, [saves({ [MONK]: true })]),
          ),
        ).toBe(CHOICE);
        expect(await refusal(table, WRONG_CHOICE)).toBe(
          "Self-Restoration can end only Frightened now.",
        );
        expect(
          await leavesOpen(table, answersRest(table, [removes("frightened")])),
        ).toBe(ACID);
        expect(await refusals(table, [[9, 9], [2]])).toEqual([
          "filled die roll 9 is outside d4",
          "filled dice count does not match current phase",
        ]);
        expect((await openQuestion(table)).label).toBe(ACID);
        const ended = await answersRest(table, [rollsFor(ACID, [2, 2])]);
        // 2 and 2 of acid as the Monk's turn ends, and no longer Frightened.
        expect(hitPointsOf(ended, MONK)).toBe(Number(monkHp) - 4);
        expect(conditionsOf(ended, MONK)).not.toContain("frightened");

        // The Ogre's Greatclub hits the Monk, who takes Deflect Attacks.
        const struck = await table.act(casts("Greatclub"), [
          attacksFrom(MONK, 5),
          hits,
        ]);
        const deflected = await table.reduces(
          struck,
          "attackDamageReduction",
          MONK,
          [1],
          [rollsTwos, ifAsked(declines)],
        );
        expect(reactionIsAvailable(deflected, MONK)).toBe(false);
        await table.goesOn();
      });
    }, 300_000);
  },
);
