// A host can send a call twice: it retries after a lost connection, has a second
// tab open, or is a model that repeats itself. The call must never answer a later
// question, which nobody has asked the player yet.
import { combatantId } from "@dnd/battle-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { describe, expect, it } from "vitest";
import {
  characterSheet,
  legalFighterBuild,
  levelFiveWizardBuild,
  monsterBattleInput,
  srdStatBlock,
  unitLibrary,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import {
  attacksFrom,
  castsAt,
  castsAtWilling,
  declines,
  hits,
  keepsConcentration,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  type Battle,
  CASTER,
  FIGHTER,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  casts,
  ifAsked,
} from "./damage-reaction-table.test-support.ts";
import { repeatsTaken, sameQuestion } from "./repeated-answers.test-support.ts";

const OTHER_WIZARD = "other-wizard";
const EVOKER = "evoker";
const APE = "ape";

/** A Wizard 5 with Shield for each hit and Haste to concentrate on. */
const wizard = (id: string, initiative: number) =>
  characterSheet({
    characterIdText: `character:${id}`,
    combatantId: combatantId(id),
    build: levelFiveWizardBuild({
      preparedSpells: ["shield", "haste", "scorching_ray", "fireball"].map(
        unitId,
      ),
    }),
    initiative,
    unitLibrary,
  });

const fighter = (initiative: number) =>
  characterSheet({
    characterIdText: "character:fighter",
    combatantId: combatantId(FIGHTER),
    build: legalFighterBuild(5),
    initiative,
    unitLibrary,
  });

const ape = (initiative: number) =>
  monsterBattleInput(
    combatantId(APE),
    initiative,
    srdStatBlock(statBlockId("stat_block_ape")),
  );

const battle = (
  characters: Parameters<typeof battleOf>[0]["characters"],
  monsters: Parameters<typeof battleOf>[0]["monsters"] = [],
): Battle =>
  battleOf({ battleIdText: "battle:repeated-answers", characters, monsters });

/** The hit, its damage and the saves that follow it, as far as they are asked. */
const FOLLOWS = [
  hits,
  rollsSpellDamage(2, 2),
  rollsTwos,
  declines,
  keepsConcentration,
].map(ifAsked);

const concentratesOnHaste = async (table: Table, id: string) => {
  await table.act(casts("Haste"), [castsAtWilling(id)]);
  await table.endTurn();
};

/** One attack that hits the Wizard, who keeps its Shield. */
const strikesWizard = async (table: Table, attack: string) => {
  const hit = await table.act(
    ({ summary }) => summary.includes(attack),
    [attacksFrom(CASTER, 5), ...FOLLOWS],
  );
  await table.passes(hit, FOLLOWS);
};

/** Walks 10 feet, out of the reach of each of these. */
const walks =
  (...reactorIds: readonly string[]): Answer =>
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
            provokedOpportunityAttacks: reactorIds.map((reactorId) => ({
              reactorId,
              distanceFeet: 5,
            })),
          },
        }
      : undefined;

const isMove = ({ label }: { readonly label: string }) => label === "Move";

/** Both concentrating Wizards succeed on their saves, which Haste helps. */
const bothSave: Answer = (hole) =>
  hole.kind === "savingThrowOutcome"
    ? {
        value: {
          area: {
            kind: "pointOriginSphereSaveDamageArea",
            originAnchor: { kind: "combatant", combatantId: CASTER },
            affectedTargetIds: [CASTER, OTHER_WIZARD],
            objectIgnitionFacts: [],
          },
          outcomes: [CASTER, OTHER_WIZARD].map((targetId) => ({
            targetId,
            succeeded: true,
            d20TestRoll: {
              tag: "multiple",
              first: 15,
              second: 15,
              rollMode: "advantage",
            },
          })),
        },
      }
    : undefined;

type Game = {
  readonly battle: () => Battle;
  readonly play: (table: Table) => Promise<void>;
};

const GAMES: Readonly<Record<string, Game>> = {
  "the two attacks of Extra Attack": {
    battle: () => battle([wizard(CASTER, 20), fighter(10)]),
    async play(table) {
      await concentratesOnHaste(table, CASTER);
      await strikesWizard(table, "with Unarmed Strike.");
      await strikesWizard(table, "with Unarmed Strike.");
    },
  },
  "the rays of Scorching Ray": {
    battle: () => battle([wizard(CASTER, 20), wizard(EVOKER, 10)]),
    async play(table) {
      await concentratesOnHaste(table, CASTER);
      const hit = await table.act(casts("Scorching Ray"), [
        castsAt(CASTER, undefined, { distanceFeet: 30 }),
        ...FOLLOWS,
      ]);
      await table.passes(hit, FOLLOWS);
    },
  },
  "the two Fists of an Ape's Multiattack": {
    battle: () => battle([wizard(CASTER, 20)], [ape(10)]),
    async play(table) {
      await concentratesOnHaste(table, CASTER);
      await table.act(({ label }) => label === "Multiattack", []);
      await strikesWizard(table, "Fist");
      await strikesWizard(table, "Fist");
    },
  },
  "two Opportunity Attacks on one walk": {
    battle: () =>
      battle([wizard(CASTER, 20)], [ogre(OGRE, 10), ogre(SECOND_OGRE, 9)]),
    async play(table) {
      await table.act(casts("Haste"), [castsAtWilling(CASTER)]);
      let offered = await table.act(isMove, [walks(OGRE, SECOND_OGRE)]);
      for (const _ of [OGRE, SECOND_OGRE])
        offered = await table.passes(
          await table.react(offered, "opportunityAttack", FOLLOWS),
          FOLLOWS,
        );
    },
  },
  "two concentrating targets of a Fireball": {
    battle: () =>
      battle([
        wizard(CASTER, 20),
        wizard(OTHER_WIZARD, 15),
        wizard(EVOKER, 10),
      ]),
    async play(table) {
      await concentratesOnHaste(table, CASTER);
      await concentratesOnHaste(table, OTHER_WIZARD);
      const burst = await table.act(casts("Use Fireball"), [
        bothSave,
        rollsSpellDamage(2, 2, 2, 2, 2, 2, 2, 2),
        ...FOLLOWS,
      ]);
      await table.passes(burst, FOLLOWS);
    },
  },
  "two turns of an Ogre": {
    battle: () => battle([wizard(CASTER, 20)], [ogre(OGRE, 10)]),
    async play(table) {
      await concentratesOnHaste(table, CASTER);
      await strikesWizard(table, "Greatclub");
      await table.endTurn();
      await table.endTurn();
      await strikesWizard(table, "Greatclub");
    },
  },
  "two walks of one turn": {
    battle: () => battle([wizard(CASTER, 20)], [ogre(OGRE, 10)]),
    async play(table) {
      await table.act(isMove, [walks()]);
      await table.act(isMove, [walks()]);
    },
  },
};

describe.each(SURFACES)("a call sent twice on the %s surface", (surface) => {
  it.each(Object.entries(GAMES))(
    "answers no later question: %s",
    async (_, game) => {
      expect(
        await repeatsTaken(
          (played) => Table.play(surface, game.battle(), played),
          game.play,
        ),
      ).toEqual([]);
    },
  );

  it.each(Object.entries(GAMES))(
    "answers no later question of a saved game: %s",
    async (_, game) => {
      expect(
        await repeatsTaken(
          (played) => Table.playSaved(surface, game.battle(), played),
          game.play,
          sameQuestion,
        ),
      ).toEqual([]);
    },
  );
});
