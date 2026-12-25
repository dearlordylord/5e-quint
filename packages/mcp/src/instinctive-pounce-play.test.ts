// SRD 5.2.1 classes.md, "Level 7: Instinctive Pounce": "As part of the Bonus
// Action you take to enter your Rage, you can move up to half your Speed."
// The walk provokes an Opportunity Attack and crosses a Spike Growth, which
// deals its damage after the attack, once the walk goes on.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import { hits, rollsTwos } from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  OGRE,
  SURFACES,
  Table,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { movesBy } from "./movement-answers.test-support.ts";

const DRUID = "druid";

/** The Druid's turn is first, then the Barbarian's, who has 68 Hit Points. */
async function startsBattle(table: Table): Promise<void> {
  const common = ["background_soldier", "species_human", "option_b"];
  const druid = await createsCharacter(table, {
    name: DRUID,
    classPath: ["class_druid", "class_druid", "class_druid"],
    abilityScores: { str: 8, dex: 13, con: 14, int: 10, wis: 15, cha: 12 },
    options: [...common, "subclass_druid_circle_of_the_land", "spike_growth"],
    finalize: {
      druidCircleLand: { land: "arid" },
      druidWildShapeKnownFormStatBlockIds: [
        "stat_block_wolf",
        "stat_block_spider",
        "stat_block_baboon",
        "stat_block_rat",
      ],
    },
  });
  const barbarian = await createsCharacter(table, {
    name: BARBARIAN,
    classPath: ["class_barbarian", ...Array<string>(6).fill("class_barbarian")],
    abilityScores: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
    options: [
      ...common,
      "subclass_barbarian_berserker",
      "feat_ability_score_improvement",
    ],
  });
  await table.played("start_battle", {
    battleId: "battle:instinctive-pounce",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      ...[
        { characterId: druid, combatantId: DRUID, initiative: 20 },
        { characterId: barbarian, combatantId: BARBARIAN, initiative: 15 },
      ].map((character) => ({
        kind: "characterSession",
        ...character,
        ammunitionStocks: [],
      })),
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

const placesSpikes: Answer = (hole) =>
  hole.kind === "spellAreaChoice"
    ? {
        value: {
          kind: "anchoredPointOriginSphereArea",
          areaId: "spikes",
          originAnchor: { kind: "tableSelectedPoint" },
        },
      }
    : undefined;

const pounces: Answer = (hole) =>
  hole.kind === "unitFeatureDecision" ? { value: "use" } : undefined;

const throughSpikes = movesBy(
  "areaDifficultTerrain",
  { difficultTerrain: "areaDifficultTerrain" },
  ({ kind, sources }) => ({
    kind,
    sources: Schema.decodeUnknownSync(Schema.Array(JsonSchema))(sources).map(
      (source) => ({ ...source, damageDistanceFeet: 10 }),
    ),
  }),
);

const WalkSchema = Schema.Struct({ value: JsonSchema });
const walksAwayThroughSpikes: Answer = (hole) => {
  const walk = throughSpikes(hole);
  return walk === undefined
    ? undefined
    : {
        value: {
          ...Schema.decodeUnknownSync(WalkSchema)(walk).value,
          provokedOpportunityAttacks: [{ reactorId: OGRE, distanceFeet: 5 }],
        },
      };
};

const spikesHurt: Answer = (hole) =>
  "areaMovementDistanceDamage" in hole
    ? { value: [{ results: [2, 2, 2, 2] }] }
    : undefined;

const labelled = (label: string) => (act: { readonly label: string }) =>
  act.label === label;

describe.each(SURFACES)(
  "Instinctive Pounce through Spike Growth on the %s surface",
  (surface) => {
    it.each([
      // Rage halves the spikes' 4d4 and the Greatclub's 2d8 + 4.
      { attack: "is let pass", hitPoints: 68 - 4 },
      { attack: "hits", hitPoints: 68 - 4 - 4 },
    ])(
      "deals the spikes' damage after an Opportunity Attack that $attack",
      async ({ attack, hitPoints }) => {
        await Table.open(surface, async (table) => {
          await startsBattle(table);
          await table.act(labelled("Spike Growth"), [placesSpikes]);
          await table.endTurn();
          table.opensEveryGame();
          const offered = await table.act(labelled("Rage"), [
            pounces,
            walksAwayThroughSpikes,
          ]);
          expect(offeredCommands(offered)).toContain("opportunityAttack");
          const walked =
            attack === "hits"
              ? await table.react(offered, "opportunityAttack", [
                  hits,
                  spikesHurt,
                  rollsTwos,
                ])
              : await table.passesOnce(offered, [spikesHurt]);
          expect(walked.operation.result.envelope.frontier.kind).toBe("acts");
          expect(hitPointsOf(walked, BARBARIAN)).toBe(hitPoints);
          await table.goesOn();
        });
      },
    );
  },
);
