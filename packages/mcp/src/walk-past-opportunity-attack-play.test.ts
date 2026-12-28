// A walk provokes an Opportunity Attack and crosses a Spike Growth. The attack
// comes first, then the walk goes on and the spikes hurt the mover, also when
// the hit has ended what the walk came from (ASSUMPTIONS.md A190).
// SRD 5.2.1 spells.md:5145, "Spike Growth": "When a creature moves into or
// within the area, it takes 2d4 Piercing damage for every 5 feet it travels."
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  type CharacterWishes,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  castsAt,
  hits,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  JsonSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  ifAsked,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { landsSafely } from "./movement-answers.test-support.ts";
import { touches } from "./nowhere-to-go-battle.test-support.ts";

const DRUID = "druid";
const SORCERER = "sorcerer";

const levels = (id: string, level: number): CharacterWishes["classPath"] => [
  id,
  ...Array<string>(level - 1).fill(id),
];
const COMMON_OPTIONS = ["background_soldier", "species_human", "option_b"];

const DRUID_WISHES: CharacterWishes = {
  name: DRUID,
  classPath: levels("class_druid", 3),
  abilityScores: { str: 8, dex: 13, con: 14, int: 10, wis: 15, cha: 12 },
  options: [
    ...COMMON_OPTIONS,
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
};
/** It has 68 Hit Points. */
const BARBARIAN_WISHES: CharacterWishes = {
  name: BARBARIAN,
  classPath: levels("class_barbarian", 7),
  abilityScores: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
  options: [
    ...COMMON_OPTIONS,
    "subclass_barbarian_berserker",
    "feat_ability_score_improvement",
  ],
};
/** It has 23 Hit Points. */
const SORCERER_WISHES: CharacterWishes = {
  name: SORCERER,
  classPath: levels("class_sorcerer", 3),
  abilityScores: { str: 8, dex: 13, con: 14, int: 10, wis: 12, cha: 15 },
  options: [...COMMON_OPTIONS, "jump", "levitate"],
};

/** The Druid's turn is first, then the mover's. */
async function startsBattle(
  table: Table,
  mover: CharacterWishes,
): Promise<void> {
  const characters = [];
  for (const wishes of [DRUID_WISHES, mover])
    characters.push({
      kind: "characterSession",
      characterId: await createsCharacter(table, wishes),
      combatantId: wishes.name,
      initiative: 20 - characters.length,
      ammunitionStocks: [],
    });
  await table.played("start_battle", {
    battleId: "battle:walk-past-opportunity-attack",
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

const RequestsSchema = Schema.Struct({
  factRequests: Schema.Array(JsonSchema),
});

/** What the question's request makes of a route through the spikes. */
const FACTS: Readonly<
  Record<string, (request: Json, distanceFeet: number) => Json>
> = {
  areaDifficultTerrain: ({ kind, sources }, damageDistanceFeet) => ({
    kind,
    sources: Schema.decodeUnknownSync(Schema.Array(JsonSchema))(sources).map(
      (source) => ({ ...source, damageDistanceFeet }),
    ),
  }),
  fixedCostMovementReplacement: landsSafely,
  controlledVerticalSuspensionMovement: ({
    required: _required,
    maxAltitudeChangeFeet: _limit,
    selfAltitude: _selfAltitude,
    ...suspension
  }) => ({ ...suspension, fixedObjectOrSurfaceWithinReach: true }),
};

/** Goes this far through the spikes and out of the Ogre's reach. */
const flees =
  (distanceFeet: number, activity = "ordinary"): Answer =>
  (hole) => {
    if (hole.kind !== "movement") return undefined;
    const { factRequests } = Schema.decodeUnknownSync(RequestsSchema)(hole);
    return {
      value: {
        speedKind: "walk",
        path: [
          {
            distanceFeet,
            activity,
            difficultTerrain: "areaDifficultTerrain",
            movesCloserThroughDirectionalArea: false,
            draggedGrappledTargetIds: [],
          },
        ],
        provokedOpportunityAttacks: [{ reactorId: OGRE, distanceFeet: 5 }],
        ...Object.fromEntries(
          factRequests.map((request) => {
            const kind = String(request.kind);
            return [kind, FACTS[kind]?.(request, distanceFeet)];
          }),
        ),
      },
    };
  };

const spikesHurt =
  (dice: number): Answer =>
  (hole) =>
    "areaMovementDistanceDamage" in hole
      ? { value: [{ results: Array<number>(dice).fill(2) }] }
      : undefined;

const losesConcentration = ifAsked(
  answers("concentrationSavingThrow", {
    succeeded: false,
    d20TestRoll: { tag: "single", naturalD20: 2 },
  }),
);

const labelled = (label: string) => (act: { readonly label: string }) =>
  act.label === label;

type Walk = {
  readonly name: string;
  readonly mover: CharacterWishes;
  /** From the mover's turn to the offer of the Opportunity Attack. */
  readonly walks: (table: Table) => Promise<Played>;
  readonly spikeDice: number;
  readonly hitPoints: { readonly passed: number; readonly hit: number };
};

const WALKS: readonly Walk[] = [
  {
    // classes.md, "Instinctive Pounce". Rage halves both damages.
    name: "Instinctive Pounce",
    mover: BARBARIAN_WISHES,
    walks: (table) =>
      table.act(labelled("Rage"), [
        answers("unitFeatureDecision", "use"),
        flees(10),
      ]),
    spikeDice: 4,
    hitPoints: { passed: 68 - 4, hit: 68 - 4 - 4 },
  },
  {
    name: "a readied walk",
    mover: BARBARIAN_WISHES,
    walks: async (table) => {
      await table.act(labelled("Ready"), [
        answers("readyDeclaration", {
          trigger: "The Ogre lifts its club",
          response: { kind: "movement" },
        }),
      ]);
      await table.endTurn();
      const triggered = await table.act(casts("Report Ready Trigger"), []);
      return table.react(triggered, "releaseReadiedMovement", [flees(10)]);
    },
    spikeDice: 4,
    hitPoints: { passed: 68 - 8, hit: 68 - 8 - 8 },
  },
  {
    // The jump is spent when the Ogre attacks.
    name: "the Jump spell's jump",
    mover: SORCERER_WISHES,
    walks: async (table) => {
      await table.act(labelled("Jump"), [touches(SORCERER)]);
      return table.act(casts("jump up to 30 feet"), [flees(10)]);
    },
    spikeDice: 4,
    hitPoints: { passed: 23 - 8, hit: 23 - 8 - 8 },
  },
  {
    // The Ogre's hit ends the Concentration on Levitate.
    name: "a levitating caster's climb",
    mover: SORCERER_WISHES,
    walks: async (table) => {
      await table.act(labelled("Levitate"), [
        castsAt(SORCERER),
        answers("controlledVerticalSuspensionInitialRise", { distanceFeet: 5 }),
      ]);
      return table.act(labelled("Move"), [flees(5, "climbing")]);
    },
    spikeDice: 2,
    hitPoints: { passed: 23 - 4, hit: 23 - 4 - 8 },
  },
];

describe.each(SURFACES)(
  "a walk past an Opportunity Attack through Spike Growth on the %s surface",
  (surface) => {
    it.each(
      WALKS.flatMap((walk) =>
        (["passed", "hit"] as const).map((attack) => ({ ...walk, attack })),
      ),
    )(
      "$name goes on after the attack, $attack",
      async ({ mover, walks, spikeDice, hitPoints, attack }) => {
        await Table.open(surface, async (table) => {
          await startsBattle(table, mover);
          await table.act(labelled("Spike Growth"), [placesSpikes]);
          await table.endTurn();
          table.opensEveryGame();
          const offered = await walks(table);
          expect(offeredCommands(offered)).toContain("opportunityAttack");
          const hurt = [spikesHurt(spikeDice), losesConcentration];
          const walked =
            attack === "hit"
              ? await table.react(offered, "opportunityAttack", [
                  hits,
                  ...hurt,
                  rollsTwos,
                ])
              : await table.passesOnce(offered, hurt);
          expect(walked.operation.result.envelope.frontier.kind).toBe("acts");
          expect(hitPointsOf(walked, mover.name)).toBe(hitPoints[attack]);
          await table.goesOn();
        });
      },
    );
  },
);
