// spells.md:4632, Resistance: "When the creature takes damage of the chosen type
// before the spell ends, the creature reduces the total damage taken by 1d4. A
// creature can benefit from this spell only once per turn."
// A Cleric or a Druid casts Resistance on an Ogre, and a spell later deals it
// damage of that type: Ensnaring Strike's vines as its turn starts, Acid
// Arrow's acid as its turn ends, and Moonbeam or Spirit Guardians as it ends
// its turn in them. Under two castings, the Ogre gets one die in a turn: for
// the first of two dagger hits, and as it ends its turn in Spirit Guardians and
// then in Moonbeam (spells.md:254, castings of one spell don't combine). A
// caster under a Wizard's Ray of Enfeeblement "subtracts 1d8 from all its
// damage rolls" (spells.md:4499), so its spell's later damage asks for the 1d8
// first. The table answers only what the tools ask, to end_battle.
import { combatantId } from "@dnd/battle-runtime";
import { describe, expect, it } from "vitest";
import { characterSheet } from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { clericLevelPathScenario } from "../../character-creation-runtime/src/cleric-level-path-scenario.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { rangerLevelPathScenario } from "../../character-creation-runtime/src/ranger-level-path-scenario.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import {
  druidLevelEightKnownFormStatBlockIds,
  druidLevelPathScenario,
} from "../../character-creation-runtime/src/druid-level-path-scenario.test-support.ts";
import { WIZARD_PREPARED_SPELL_CHOICE_KEY } from "../../character-creation-runtime/src/phase1-manifest.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  attacksFrom,
  castsAt,
  declines,
  failsSave,
  hits,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { saves } from "./area-feature-answers.test-support.ts";
import { doesNotSeeTheCasting } from "./cancelled-battle-action.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import { castsAtOnly } from "./spell-target-answers.test-support.ts";
import {
  RAY_DIE,
  RESISTANCE_DIE,
  WRONG_D4,
  WRONG_D8,
  actsUpTo,
  answersRest,
  cannotCancel,
  castsFirstOffered,
  dealsDamageOfType,
  guardiansAroundTheCaster,
  leavesOpen,
  moonbeamAtAPoint,
  ordersAsListed,
  refusals,
  rollsFor,
  wards,
} from "./lowering-dice-play.test-support.ts";
import {
  type Answer,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";

const CLERIC = "cleric";
const cleric = (initiative: number, id = CLERIC) =>
  characterSheet({
    characterIdText: `character:${id}`,
    combatantId: combatantId(id),
    build: createClassLevelPathBuild(clericLevelPathScenario, unitLibrary, 8),
    initiative,
    unitLibrary,
  });

const WIZARD = "wizard";
/**
 * A Wizard 8 who copied Ray of Enfeeblement in place of Ray of Sickness, and
 * prepared Acid Arrow, from its spellbook, in place of Scorching Ray.
 */
const wizard = (initiative: number) =>
  characterSheet({
    characterIdText: "character:wizard",
    combatantId: combatantId(WIZARD),
    build: createClassLevelPathBuild(
      {
        ...wizardLevelPathScenario,
        levels: {
          ...wizardLevelPathScenario.levels,
          8: {
            choices: wizardLevelPathScenario.levels[8].choices.map(
              (choice) => ({
                ...choice,
                optionIds: choice.optionIds.map((id) =>
                  id === "ray_of_sickness"
                    ? "ray_of_enfeeblement"
                    : id === "scorching_ray" &&
                        choice.choiceKey === WIZARD_PREPARED_SPELL_CHOICE_KEY
                      ? "acid_arrow"
                      : id,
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

const RANGER = "ranger";
const ranger = (initiative: number) =>
  characterSheet({
    characterIdText: "character:ranger",
    combatantId: combatantId(RANGER),
    build: createClassLevelPathBuild(rangerLevelPathScenario, unitLibrary, 8),
    initiative,
    unitLibrary,
  });

const DRUID = "druid";
/** A Druid 8 who knows Resistance in place of Guidance. */
const druid = (initiative: number, id = DRUID) =>
  characterSheet({
    characterIdText: `character:${id}`,
    combatantId: combatantId(id),
    build: createClassLevelPathBuild(
      {
        ...druidLevelPathScenario,
        levels: {
          ...druidLevelPathScenario.levels,
          8: {
            choices: druidLevelPathScenario.levels[8].choices.map((choice) => ({
              ...choice,
              optionIds: choice.optionIds.map((id) =>
                id === "guidance" ? "resistance" : id,
              ),
            })),
          },
        },
      },
      unitLibrary,
      8,
    ),
    initiative,
    unitLibrary,
    druidCircleLand: { land: "arid" },
    druidWildShapeKnownFormStatBlockIds: druidLevelEightKnownFormStatBlockIds,
  });

describe.each(SURFACES)(
  "the Resistance die on later damage on the %s surface",
  (surface) => {
    it("Acid Arrow's acid at the end of the Ogre's turn asks for the die", async () => {
      const battle = battleOf({
        battleIdText: "battle:later-acid",
        characters: [cleric(20), wizard(15)],
        monsters: [ogre(OGRE, 5)],
      });
      await Table.play(surface, battle, async (table) => {
        await table.act(casts("Resistance"), wards(OGRE, "acid"));
        await table.endTurn();
        await table.act(casts("Acid Arrow"), [
          castsAt(OGRE, () => [], { distanceFeet: 30 }),
          hits,
          rollsFor("Spell damage (4d4-acid)", [1, 1, 1, 1]),
          // The spell helps against the arrow's first acid too.
          rollsFor(RESISTANCE_DIE, [1]),
        ]);
        await table.endTurn();
        expect(
          await actsUpTo(table, ({ label }) => label === "End Turn", [
            rollsFor("Spell turn-end damage (2d4)", [2, 2]),
          ]),
        ).toBe(RESISTANCE_DIE);
        expect(await refusals(table, WRONG_D4)).toEqual([
          "filled die roll 5 is outside d4",
          "filled dice count does not match current phase",
        ]);
        await cannotCancel(table, "runtimeProcedure");
        const burned = await answersRest(table, [
          rollsFor(RESISTANCE_DIE, [3]),
        ]);
        // 68, less 4 acid lowered by 1, then 4 acid lowered by 3.
        expect(hitPointsOf(burned, OGRE)).toBe(64);
        const ended = await table.call("end_battle", {});
        expect(ended.refused, ended.text).toBe(false);
      });
    }, 120_000);

    it("Moonbeam's light as the Ogre ends its turn in it asks for the die", async () => {
      const battle = battleOf({
        battleIdText: "battle:later-moonbeam",
        characters: [cleric(20), druid(15)],
        monsters: [ogre(OGRE, 5)],
      });
      await Table.play(surface, battle, async (table) => {
        await table.act(casts("Resistance"), wards(OGRE, "radiant"));
        await table.endTurn();
        await table.act(casts("Moonbeam"), [moonbeamAtAPoint]);
        await table.endTurn();
        expect(
          await actsUpTo(table, ({ summary }) => summary.includes("Moonbeam"), [
            failsSave(OGRE),
            rollsFor("ends-turn-in-area damage", [5, 5]),
          ]),
        ).toBe(RESISTANCE_DIE);
        expect(await refusals(table, WRONG_D4)).toEqual([
          "filled die roll 5 is outside d4",
          "filled dice count does not match current phase",
        ]);
        await cannotCancel(table);
        const lit = await answersRest(table, [rollsFor(RESISTANCE_DIE, [3])]);
        // 68, less 10 radiant lowered by 3.
        expect(hitPointsOf(lit, OGRE)).toBe(61);
        await table.goesOn();
      });
    }, 120_000);

    it("Spirit Guardians as the Ogre ends its turn in them asks for the die", async () => {
      const battle = battleOf({
        battleIdText: "battle:later-guardians",
        characters: [druid(20), cleric(15)],
        monsters: [ogre(OGRE, 5)],
      });
      await Table.play(surface, battle, async (table) => {
        await table.act(casts("Resistance"), wards(OGRE, "radiant"));
        await table.endTurn();
        await table.act(casts("Spirit Guardians"), [
          guardiansAroundTheCaster,
          dealsDamageOfType("radiant"),
        ]);
        await table.endTurn();
        expect(
          await actsUpTo(
            table,
            ({ label }) => label === "ogre Ends Its Turn in Spirit Guardians",
            [
              failsSave(OGRE),
              rollsFor("end-turn radiant damage (3d8)", [3, 3, 3]),
            ],
          ),
        ).toBe(RESISTANCE_DIE);
        expect(await refusals(table, WRONG_D4)).toEqual([
          "filled die roll 5 is outside d4",
          "filled dice count does not match current phase",
        ]);
        await cannotCancel(table);
        const guarded = await answersRest(table, [
          rollsFor(RESISTANCE_DIE, [3]),
        ]);
        // 68, less 9 radiant lowered by 3.
        expect(hitPointsOf(guarded, OGRE)).toBe(62);
        await table.goesOn();
      });
    }, 120_000);

    it("two castings of Resistance give the Ogre one die in a turn", async () => {
      const battle = battleOf({
        battleIdText: "battle:two-castings",
        characters: [cleric(20), druid(18), ranger(15)],
        monsters: [ogre(OGRE, 5)],
      });
      await Table.play(surface, battle, async (table) => {
        for (let caster = 0; caster < 2; caster++) {
          await table.act(casts("Resistance"), wards(OGRE, "piercing"));
          await table.endTurn();
        }
        const stabbed = (answers: readonly Answer[]) =>
          table.act(
            ({ summary }) =>
              summary.startsWith("Take the Attack action with Dagger."),
            [
              attacksFrom(OGRE, 5),
              hits,
              ordersAsListed,
              declines,
              ...answers,
              rollsTwos,
            ],
          );
        const first = await stabbed([rollsFor(RESISTANCE_DIE, [1])]);
        const second = await stabbed([]);
        // 68, less 5 piercing lowered by 1, then 5 piercing with no die.
        expect(hitPointsOf(first, OGRE)).toBe(64);
        expect(hitPointsOf(second, OGRE)).toBe(59);
        await table.goesOn();
      });
    }, 120_000);

    it("two castings of Resistance give one die as the Ogre ends its turn in two areas", async () => {
      const battle = battleOf({
        battleIdText: "battle:two-castings-two-areas",
        characters: [
          cleric(20),
          druid(19),
          cleric(18, "second-cleric"),
          druid(17, "second-druid"),
        ],
        monsters: [ogre(OGRE, 5)],
      });
      await Table.play(surface, battle, async (table) => {
        for (let caster = 0; caster < 2; caster++) {
          await table.act(casts("Resistance"), wards(OGRE, "radiant"));
          await table.endTurn();
        }
        await table.act(casts("Spirit Guardians"), [
          guardiansAroundTheCaster,
          dealsDamageOfType("radiant"),
        ]);
        await table.endTurn();
        await table.act(casts("Moonbeam"), [moonbeamAtAPoint]);
        await table.endTurn();
        expect(
          await actsUpTo(
            table,
            ({ label }) => label === "ogre Ends Its Turn in Spirit Guardians",
            [
              failsSave(OGRE),
              rollsFor("end-turn radiant damage (3d8)", [3, 3, 3]),
            ],
          ),
        ).toBe(RESISTANCE_DIE);
        await answersRest(table, [rollsFor(RESISTANCE_DIE, [3])]);
        const lit = await table.act(
          ({ summary }) => summary.includes("Moonbeam"),
          [failsSave(OGRE), rollsFor("ends-turn-in-area damage", [5, 5])],
        );
        // 68, less 9 radiant lowered by 3, then 10 radiant with no die.
        expect(hitPointsOf(lit, OGRE)).toBe(52);
        await table.goesOn();
      });
    }, 120_000);

    it("an enfeebled Druid's Moonbeam asks for the 1d8, then the Ogre's Resistance die", async () => {
      const battle = battleOf({
        battleIdText: "battle:enfeebled-moonbeam",
        characters: [wizard(20), cleric(19), druid(15)],
        monsters: [ogre(OGRE, 5)],
      });
      await Table.play(surface, battle, async (table) => {
        await table.act(casts("Ray of Enfeeblement"), [
          castsAtOnly(DRUID),
          saves({ [DRUID]: false }),
        ]);
        await table.endTurn();
        await table.act(casts("Resistance"), wards(OGRE, "radiant"));
        await table.endTurn();
        await table.act(casts("Moonbeam"), [moonbeamAtAPoint]);
        await table.act(
          ({ label }) => label === "End Turn",
          [saves({ [DRUID]: false })],
        );
        expect(
          await actsUpTo(table, ({ summary }) => summary.includes("Moonbeam"), [
            failsSave(OGRE),
            rollsFor("ends-turn-in-area damage", [5, 5]),
          ]),
        ).toBe(RAY_DIE);
        expect(await refusals(table, WRONG_D8)).toEqual([
          "filled die roll 9 is outside d8",
          "filled dice count does not match current phase",
        ]);
        await cannotCancel(table);
        expect(
          await leavesOpen(table, answersRest(table, [rollsFor(RAY_DIE, [3])])),
        ).toBe(RESISTANCE_DIE);
        const lit = await answersRest(table, [rollsFor(RESISTANCE_DIE, [1])]);
        // 68, less 10 radiant lowered by 3, then by 1.
        expect(hitPointsOf(lit, OGRE)).toBe(62);
        await table.goesOn();
      });
    }, 120_000);

    it("an enfeebled Ranger's vines at the start of the Ogre's turn ask for the 1d8", async () => {
      const battle = battleOf({
        battleIdText: "battle:enfeebled-vines",
        characters: [wizard(20), ranger(15)],
        monsters: [ogre(OGRE, 5)],
      });
      await Table.play(surface, battle, async (table) => {
        await table.act(casts("Ray of Enfeeblement"), [
          castsAtOnly(RANGER),
          saves({ [RANGER]: false }),
        ]);
        await table.endTurn();
        await table.act(
          ({ summary }) =>
            summary.startsWith("Take the Attack action with Dagger."),
          [
            attacksFrom(OGRE, 5),
            hits,
            ordersAsListed,
            castsFirstOffered(),
            // The Wizard does not see the Ranger cast, so no Counterspell.
            doesNotSeeTheCasting,
            failsSave(OGRE),
            // The dagger's own damage roll loses the 1d8 too.
            rollsFor(RAY_DIE, [1]),
            rollsTwos,
          ],
        );
        expect(
          await actsUpTo(table, ({ label }) => label === "End Turn", [
            saves({ [RANGER]: false }),
            rollsFor("Turn-start damage (1d6)", [4]),
          ]),
        ).toBe(RAY_DIE);
        expect(await refusals(table, WRONG_D8)).toEqual([
          "filled die roll 9 is outside d8",
          "filled dice count does not match current phase",
        ]);
        await cannotCancel(table, "runtimeProcedure");
        const bound = await answersRest(table, [rollsFor(RAY_DIE, [3])]);
        // 68, less 5 piercing lowered by 1, then 4 piercing lowered by 3.
        expect(hitPointsOf(bound, OGRE)).toBe(63);
        await table.goesOn();
      });
    }, 120_000);

    it("Ensnaring Strike's vines at the start of the Ogre's turn ask for the die", async () => {
      const battle = battleOf({
        battleIdText: "battle:later-vines",
        characters: [cleric(20), ranger(15)],
        monsters: [ogre(OGRE, 5)],
      });
      await Table.play(surface, battle, async (table) => {
        await table.act(casts("Resistance"), wards(OGRE, "piercing"));
        await table.endTurn();
        await table.act(
          ({ summary }) =>
            summary ===
            "Take the Attack action with Dagger. Draw the carried Dagger and equip it in the main hand before the attack.",
          [
            attacksFrom(OGRE, 5),
            hits,
            ordersAsListed,
            castsFirstOffered(),
            failsSave(OGRE),
            // The spell helps against the dagger too, on the Ranger's turn.
            rollsFor(RESISTANCE_DIE, [1]),
            rollsTwos,
          ],
        );
        expect(
          await actsUpTo(table, ({ label }) => label === "End Turn", [
            rollsFor("Turn-start damage (1d6)", [4]),
          ]),
        ).toBe(RESISTANCE_DIE);
        expect(await refusals(table, WRONG_D4)).toEqual([
          "filled die roll 5 is outside d4",
          "filled dice count does not match current phase",
        ]);
        await cannotCancel(table, "runtimeProcedure");
        const bound = await answersRest(table, [rollsFor(RESISTANCE_DIE, [3])]);
        // 68, less 5 piercing lowered by 1, then 4 piercing lowered by 3.
        expect(hitPointsOf(bound, OGRE)).toBe(63);
        await table.goesOn();
      });
    }, 120_000);
  },
);
