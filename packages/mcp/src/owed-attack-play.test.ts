// The second attack of an Attack action, where something stood in its way: an
// effect that leaves a creature one of move, action or Bonus Action, and a
// weapon that has to be drawn for it.
import { combatantId } from "@dnd/battle-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import { describe, expect, it } from "vitest";
import {
  characterSheet,
  legalFighterBuild,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { paladinLevelPathScenario } from "../../character-creation-runtime/src/paladin-level-path-scenario.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  attacksFrom,
  declines,
  hits,
  misses,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { battleOf } from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  type Battle,
  FIGHTER,
  type Json,
  SURFACES,
  Table,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";

const PALADIN = "paladin";
const SKELETON = "skeleton";
const WITH_LONGSWORD = "Take the Attack action with Longsword.";

/** A Fighter 5 and a Skeleton, and a Paladin 9 whose turn it is, if there is one. */
const fighterAndSkeleton = (others: "alone" | "besidePaladin"): Battle =>
  battleOf({
    battleIdText: "battle:owed-attack",
    characters: [
      ...(others === "alone"
        ? []
        : [
            characterSheet({
              characterIdText: "character:paladin",
              combatantId: combatantId(PALADIN),
              build: createClassLevelPathBuild(
                paladinLevelPathScenario,
                unitLibrary,
                9,
              ),
              initiative: 20,
              unitLibrary,
            }),
          ]),
      characterSheet({
        characterIdText: "character:fighter",
        combatantId: combatantId(FIGHTER),
        build: legalFighterBuild(5),
        initiative: 15,
      }),
    ],
    monsters: [
      monsterBattleInput(
        combatantId(SKELETON),
        10,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
  });

/** The Fighter fails the save, seen and near as the question asks. */
const fighterFails: Answer = (hole) =>
  hole.kind === "savingThrowOutcome"
    ? {
        value: {
          outcomes: [
            { targetId: FIGHTER, succeeded: false, withoutRoll: true },
          ],
        },
        spatialFacts: [
          {
            ...(hole.targetSpatialFactRequest as Json),
            targetId: FIGHTER,
          },
        ],
      }
    : undefined;

/** The Paladin is behind a wall, so the Frightened Fighter rolls normally. */
const paladinIsOutOfSight: Answer = (hole) =>
  hole.kind === "frightenedSourceSight"
    ? {
        value: {
          sourceFacts: [
            {
              sourceId: PALADIN,
              spatial: {
                distanceFeet: 30,
                cover: "total",
                hasSightLine: false,
                illumination: "brightLight",
              },
            },
          ],
        },
      }
    : undefined;

const withLongsword = ({ summary }: { readonly summary: string }) =>
  summary === WITH_LONGSWORD;
const offeredSummaries = async (table: Table) =>
  (await table.acts()).map(({ summary }) => summary);
const offeredLabels = async (table: Table) =>
  (await table.acts()).map(({ label }) => label);

describe.each(SURFACES)("an owed attack on the %s surface", (surface) => {
  // classes.md (Paladin, Abjure Foes): "While Frightened in this way, a target
  // can do only one of the following on its turns: move, take an action, or
  // take a Bonus Action." classes.md (Fighter, Extra Attack): "You can attack
  // twice instead of once whenever you take the Attack action on your turn."
  it("belongs to the one action a Fighter 5 under Abjure Foes takes", async () => {
    await Table.play(
      surface,
      fighterAndSkeleton("besidePaladin"),
      async (table) => {
        await table.act(
          ({ label }) => label.includes("Abjure Foes"),
          [fighterFails],
        );
        await table.endTurn();
        const strike = [
          paladinIsOutOfSight,
          attacksFrom(SKELETON, 5),
          misses,
          declines,
        ];
        await table.act(withLongsword, strike);
        const afterFirst = await offeredLabels(table);
        expect(afterFirst).not.toContain("Move");
        expect(afterFirst).not.toContain("Second Wind");
        expect(afterFirst).not.toContain("Dodge");
        await table.act(withLongsword, strike);
        expect(await offeredSummaries(table)).not.toContain(WITH_LONGSWORD);
        await table.goesOn();
      },
    );
  });

  // rules-glossary.md (Attack [Action], Equipping and Unequipping Weapons):
  // "You can either equip or unequip one weapon when you make an attack as
  // part of this action. You do so either before or after the attack."
  it("can draw the Longsword that the Fighter stowed after the first", async () => {
    await Table.play(surface, fighterAndSkeleton("alone"), async (table) => {
      await table.act(withLongsword, [
        attacksFrom(SKELETON, 5),
        misses,
        declines,
      ]);
      await table.act(({ label }) => label === "Equip or Unequip Weapon", []);
      const struck = await table.act(withLongsword, [
        attacksFrom(SKELETON, 5),
        hits,
        rollsTwos,
        declines,
      ]);
      expect(hitPointsOf(struck, SKELETON)).toBeLessThan(13);
      expect(await offeredSummaries(table)).not.toContain(WITH_LONGSWORD);
      await table.goesOn();
    });
  });
});
