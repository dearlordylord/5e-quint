// A walk that isn't the creature's own Move goes through a Spike Growth, and a
// Ray of Frost that a Sorcerer holds for any damage may answer each 5 feet of it.
// SRD 5.2.1 spells.md:5145, "Spike Growth": "When a creature moves into or within
// the area, it takes 2d4 Piercing damage for every 5 feet it travels."
// playing-the-game.md:697: "a Reaction takes place immediately after its trigger".
// spells.md:1066, "Command": "The target spends its turn moving away from you by the
// fastest available means." spells.md:4510, "Ray of Frost": "its Speed is reduced by
// 10 feet until the start of your next turn."
// The game is saved and opened again at the Reaction.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  type CharacterWishes,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  castsAt,
  failsSave,
  hits,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import {
  JsonSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { AWAY, touches } from "./nowhere-to-go-battle.test-support.ts";

const DRUID = "druid";
const CLERIC = "cleric";
const SORCERER = "sorcerer";

const levels = (id: string, level: number): CharacterWishes["classPath"] => [
  id,
  ...Array<string>(level - 1).fill(id),
];

/** The Druid, the Cleric, the Sorcerer and the Ogre take their turns so. */
const PARTY: readonly CharacterWishes[] = [
  {
    name: DRUID,
    classPath: levels("class_druid", 3),
    abilityScores: { str: 8, dex: 13, con: 14, int: 10, wis: 15, cha: 12 },
    options: [
      "background_soldier",
      "species_human",
      "option_b",
      "subclass_druid_circle_of_the_land",
      "spike_growth",
    ],
    finalize: {
      druidCircleLand: { land: "arid" },
      druidWildShapeKnownFormStatBlockIds: [
        "stat_block_wolf",
        "stat_block_spider",
        "stat_block_baboon",
        "stat_block_rat",
      ],
    },
  },
  {
    name: CLERIC,
    classPath: ["class_cleric"],
    abilityScores: { str: 13, dex: 10, con: 14, int: 8, wis: 15, cha: 12 },
    options: [
      "background_acolyte",
      "species_human",
      "two_and_one:wis:con",
      "command",
    ],
  },
  {
    name: SORCERER,
    classPath: ["class_sorcerer"],
    abilityScores: { str: 8, dex: 13, con: 14, int: 10, wis: 12, cha: 15 },
    options: [
      "background_soldier",
      "species_human",
      "option_b",
      "ray_of_frost",
    ],
  },
];

async function startsBattle(table: Table): Promise<void> {
  const characters = [];
  for (const wishes of PARTY)
    characters.push({
      kind: "characterSession",
      characterId: await createsCharacter(table, wishes),
      combatantId: wishes.name,
      initiative: 20 - characters.length,
      ammunitionStocks: [],
    });
  await table.played("start_battle", {
    battleId: "battle:walk-hazard-reactions",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      ...characters,
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 10,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
}

const answers =
  (kind: string, value: unknown): Answer =>
  (hole) =>
    hole.kind === kind ? { value } : undefined;
const placesSpikes = answers("spellAreaChoice", {
  kind: "anchoredPointOriginSphereArea",
  areaId: "spikes",
  originAnchor: { kind: "tableSelectedPoint" },
});
const labelled = (label: string) => (act: { readonly label: string }) =>
  act.label === label;

const MovementSchema = Schema.Struct({
  factRequests: Schema.Array(JsonSchema),
  compelledRoute: Schema.optionalKey(JsonSchema),
});
const areaFeet = (
  { kind, sources }: Json,
  damageDistanceFeet: number,
): Json => ({
  kind,
  sources: Schema.decodeUnknownSync(Schema.Array(JsonSchema))(sources).map(
    (source) => ({ ...source, damageDistanceFeet }),
  ),
});

/** Goes this far through the spikes, away from the Cleric if it was told so. */
const goesThroughSpikes =
  (distanceFeet: number): Answer =>
  (hole) => {
    if (hole.kind !== "movement") return undefined;
    const { factRequests, compelledRoute } =
      Schema.decodeUnknownSync(MovementSchema)(hole);
    const area = factRequests.find(
      ({ kind }) => kind === "areaDifficultTerrain",
    );
    if (area === undefined) throw new Error("Expected the spikes' question.");
    return {
      value: {
        speedKind: "walk",
        path: [
          {
            distanceFeet,
            activity: "ordinary",
            difficultTerrain: "areaDifficultTerrain",
            movesCloserThroughDirectionalArea: false,
            draggedGrappledTargetIds: [],
          },
        ],
        provokedOpportunityAttacks: [],
        areaDifficultTerrain: areaFeet(area, distanceFeet),
        ...(compelledRoute === undefined ? {} : { compelledFlee: AWAY }),
      },
    };
  };
const spikesHurt: Answer = (hole) =>
  "areaMovementDistanceDamage" in hole
    ? { value: [{ results: [2, 2] }] }
    : undefined;

const StateSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({ currentActorId: Schema.String }),
      }),
    }),
  }),
});
const turnOf = (played: Played) =>
  Schema.decodeUnknownSync(StateSchema)(played).operation.result.envelope
    .checkpoint.currentActorId;

const FULL = 68;
const holdsRay = (table: Table) =>
  table.act(
    ({ summary }) => /^Ready Ray of Frost for .*damage/.test(summary),
    [],
  );
const rayIsOffered = (played: Played) =>
  expect(offeredCommands(played)).toEqual(["releaseReadiedSpell"]);

describe.each(SURFACES)(
  "a walk through Spike Growth that isn't a Move on the %s surface",
  (surface) => {
    it(
      "Command's Flee: the Ray stops the Ogre, which flees on and ends its turn",
      { timeout: 300_000 },
      async () => {
        await Table.openSaved(surface, async (table) => {
          await startsBattle(table);
          await table.act(labelled("Spike Growth"), [placesSpikes]);
          await table.endTurn();
          await table.act(labelled("Command"), [
            (hole) =>
              hole.kind === "compelledBehaviorOptionChoice"
                ? { value: "flee" }
                : touches(OGRE)(hole),
            failsSave(OGRE),
          ]);
          await table.endTurn();
          await holdsRay(table);
          await table.endTurn();
          // Speed 40: all of it for 20 feet among the spikes.
          const offered = await table.act(casts("Flee"), [
            goesThroughSpikes(20),
            spikesHurt,
          ]);
          rayIsOffered(offered);
          expect(hitPointsOf(offered, OGRE)).toBe(FULL - 4);
          await table.reopen();
          const frosted = await table.react(offered, "releaseReadiedSpell", [
            castsAt(OGRE, undefined, { distanceFeet: 30 }),
            hits,
            rollsSpellDamage(5),
          ]);
          // Speed 30, 10 of it spent: the other 15 feet would cost 30.
          expect(hitPointsOf(frosted, OGRE)).toBe(FULL - 4 - 5);
          expect(turnOf(frosted)).toBe(OGRE);
          const fled = await table.act(casts("Flee"), [
            goesThroughSpikes(10),
            spikesHurt,
          ]);
          expect(hitPointsOf(fled, OGRE)).toBe(FULL - 4 - 5 - 8);
          expect(turnOf(fled)).toBe(DRUID);
          await table.goesOn();
        });
      },
    );

    it(
      "the Ogre's readied step: the Sorcerer may answer each 5 feet",
      { timeout: 300_000 },
      async () => {
        await Table.openSaved(surface, async (table) => {
          await startsBattle(table);
          await table.act(labelled("Spike Growth"), [placesSpikes]);
          await table.endTurn();
          await table.endTurn();
          await holdsRay(table);
          await table.endTurn();
          await table.act(labelled("Ready"), [
            answers("readyDeclaration", {
              trigger: "The Druid moves",
              response: { kind: "movement" },
            }),
          ]);
          await table.endTurn();
          const triggered = await table.act(casts("Report Ready Trigger"), []);
          const first = await table.react(triggered, "releaseReadiedMovement", [
            goesThroughSpikes(10),
            spikesHurt,
          ]);
          rayIsOffered(first);
          expect(hitPointsOf(first, OGRE)).toBe(FULL - 4);
          await table.reopen();
          const second = await table.passesOnce(first, [spikesHurt]);
          rayIsOffered(second);
          expect(hitPointsOf(second, OGRE)).toBe(FULL - 8);
          const stepped = await table.passesOnce(second, []);
          expect(hitPointsOf(stepped, OGRE)).toBe(FULL - 8);
          expect(turnOf(stepped)).toBe(DRUID);
          await table.goesOn();
        });
      },
    );
  },
);
