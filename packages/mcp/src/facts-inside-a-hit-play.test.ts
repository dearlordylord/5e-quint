// What the table says inside one hit, through the public tools. SRD 5.2.1
// classes.md:7087 (Uncanny Dodge): "When an attacker that you can see hits you".
// spells.md:5882 (Warding Bond): "The spell ends if [...] you and the target
// become separated by more than 60 feet." equipment.md:104 (Push).
import { combatantId } from "@dnd/battle-runtime";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { characterSheet } from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { bonds } from "./cancelled-battle-action.test-support.ts";
import type { CharacterWishes } from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  hits,
  keepsListedOrder,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  barbarian,
  battleOf,
  longswordFighterScenario,
} from "./damage-reaction-battle.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  FIGHTER,
  type Json,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import {
  d20,
  dice,
  endsBattle,
  reopensAt,
  sitsDown,
  stands,
  takes,
  WHOLE_BATTLE_TIMEOUT,
} from "./hunt-play-table.test-support.ts";
import { CLERIC, wardingBondCleric } from "./offered-acts.test-support.ts";
import { forcedMovement } from "./push-answers.test-support.ts";
import { openQuestion, refusal } from "./sanctuary-answers.test-support.ts";

const rogue = {
  name: "rogue",
  classPath: [
    "class_rogue",
    "class_rogue",
    "class_rogue",
    "class_rogue",
    "class_rogue",
  ],
  abilityScores: { str: 8, dex: 15, con: 14, int: 12, wis: 13, cha: 10 },
  options: [
    "background_criminal",
    "species_human",
    "two_and_one:dex:con",
    "weapon_shortsword",
  ],
} as const satisfies CharacterWishes;

const unseenBy = (targetId: string) => (): readonly Json[] => [
  { kind: "attackTargetCannotSeeAttacker", attackerId: "bear", targetId },
];

/** A Cleric 5 wards a Berserker 10, whom a Fighter 10 with Tactical Master hits. */
const wardedBerserker = () =>
  battleOf({
    battleIdText: "battle:push-out-of-a-bond",
    characters: [
      characterSheet({
        characterIdText: "character:cleric",
        combatantId: combatantId(CLERIC),
        build: wardingBondCleric(),
        initiative: 25,
        unitLibrary,
      }),
      characterSheet({
        characterIdText: "character:fighter",
        combatantId: combatantId(FIGHTER),
        build: createClassLevelPathBuild(
          longswordFighterScenario,
          unitLibrary,
          10,
        ),
        initiative: 10,
        unitLibrary,
      }),
      barbarian(1),
    ],
    monsters: [],
  });

const PushQuestionSchema = Schema.Struct({
  pushRequest: Schema.Struct({
    pusherId: Schema.String,
    targetId: Schema.String,
    linkedEffectDistanceRequests: Schema.Tuple([
      Schema.StructWithRest(Schema.Struct({ maxDistanceFeet: Schema.Number }), [
        JsonSchema,
      ]),
    ]),
  }),
});

/** The push goes 10 feet and leaves the two rings this far apart. */
const pushesTo =
  (distanceFeet: number): Answer =>
  (hole) => {
    if (!Schema.is(PushQuestionSchema)(hole)) return undefined;
    const { pushRequest } = hole;
    const [{ maxDistanceFeet: _limit, ...bond }] =
      pushRequest.linkedEffectDistanceRequests;
    return {
      value: pushRequest.targetId,
      spatialFacts: [
        forcedMovement(pushRequest, {
          kind: "pushed",
          distanceFeet: 10,
          destinationId: "pushed-away",
          provokesOpportunityAttacks: false,
        }),
        { ...bond, distanceFeet },
      ],
    };
  };

/** What the table says, without its last fact: how far apart the rings are. */
function withoutDistance(answer: Json | undefined): Json {
  const facts = answer?.spatialFacts;
  if (!Array.isArray(facts)) throw new Error("Expected the push's facts.");
  return { ...answer, spatialFacts: facts.slice(0, -1) };
}

const declinesSavageAttacker: Answer = (hole) =>
  hole.kind === "triggeredUseDecision" &&
  String(hole.label).startsWith("Use Savage Attacker")
    ? { value: "decline" }
    : undefined;

const declinesInspiration: Answer = (hole) =>
  hole.kind === "turnStartHeroicInspirationChoice"
    ? { value: "decline" }
    : undefined;

describe.each(SURFACES)("inside one hit on the %s surface", (surface) => {
  it(
    "a Rogue dodges the Claw that it sees, not the Bite that it doesn't",
    () =>
      Table.openSaved(surface, async (table) => {
        table.opensEveryGame();
        await sitsDown(table, [
          { initiative: 18, monster: { id: "bear", statBlock: "brown_bear" } },
          { initiative: 15, hero: rogue },
        ]);
        await stands(table, { rogue: { hp: 38 } });
        await takes(table, "Use Multiattack.");
        // The Bite's hit asks for its damage at once: 8, not halved.
        await takes(
          table,
          "Take the Attack action with Bite (roll damage).",
          attacksFrom("rogue", 5, unseenBy("rogue")),
          d20(14),
          dice([5]),
        );
        await stands(table, {
          next: "acts",
          rogue: { hp: 30, reaction: true },
        });
        await takes(
          table,
          "Take the Attack action with Claw (roll damage).",
          attacksFrom("rogue", 5),
          d20(14),
        );
        await stands(table, { next: "rogue on attackHit" });
        await table.reduces(
          await reopensAt(table),
          "attackDamageReduction",
          "rogue",
          [],
          [dice([3])],
        );
        await stands(table, { rogue: { hp: 27, reaction: false } });
        await endsBattle(table, { rogue: { hp: 27 } });
      }),
    WHOLE_BATTLE_TIMEOUT,
  );

  it.each([
    { apart: 65, holds: false },
    { apart: 60, holds: true },
  ])(
    "a push before the damage that leaves the rings $apart feet apart: the Bond holds, $holds",
    ({ apart, holds }) =>
      Table.playSaved(surface, wardedBerserker(), async (table) => {
        table.opensEveryGame();
        await table.act(casts("Warding Bond"), [bonds(BARBARIAN)]);
        const before = await table.act(
          ({ label }) => label === "End Turn",
          [declinesInspiration],
        );
        await expect(
          table.act(
            ({ summary }) => summary.includes("with Longsword"),
            [
              attacksFrom(BARBARIAN, 5),
              (hole) =>
                hole.label === "Tactical Master mastery replacement"
                  ? { value: "push" }
                  : undefined,
              hits,
              keepsListedOrder,
              (hole) =>
                hole.label === "Use Push" ? { value: "use" } : undefined,
            ],
          ),
        ).rejects.toThrow("Nobody answers");
        const question = await openQuestion(table);
        expect(question).toMatchObject({
          label:
            "Push, where does the target end after the push, and how far apart are the creatures of each listed linked effect?",
          pushRequest: {
            linkedEffectDistanceRequests: [
              {
                kind: "linkedEffectCreaturesDistance",
                casterId: CLERIC,
                targetId: BARBARIAN,
                maxDistanceFeet: 60,
              },
            ],
          },
        });
        expect(
          await refusal(table, withoutDistance(pushesTo(apart)(question))),
        ).toBe(
          "Push: state one linkedEffectCreaturesDistance fact for each entry of pushRequest.linkedEffectDistanceRequests, and no other.",
        );
        const struck = await table.settle(await reopensAt(table), [
          pushesTo(apart),
          declinesSavageAttacker,
          rollsTwos,
        ]);
        const lost = (id: string) =>
          Number(hitPointsOf(before, id)) - Number(hitPointsOf(struck, id));
        expect(lost(BARBARIAN)).toBeGreaterThan(0);
        expect(lost(CLERIC)).toBe(holds ? lost(BARBARIAN) : 0);
        expect(
          (await table.acts()).some(
            ({ label }) => label === "End Warding Bond",
          ),
        ).toBe(holds);
        await table.goesOn();
      }),
    WHOLE_BATTLE_TIMEOUT,
  );
});
