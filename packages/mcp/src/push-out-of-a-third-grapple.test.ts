// The Push mastery on a creature that a third creature holds.
// .references/srd-5.2.1/rules-glossary.md:842 (Ending a Grapple): "The condition
// also ends if [...] the distance between the Grappled target and the grappler
// exceeds the grapple's range." equipment.md:104 (Push): "you can push the
// creature up to 10 feet straight away from yourself". The tools have no map, so
// the push question asks whether the third creature's grapple is still in range.
import { combatantId } from "@dnd/battle-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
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
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  FIGHTER,
  type Json,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";
import { forcedMovement } from "./push-answers.test-support.ts";
import {
  cannotCancel,
  openQuestion,
  refusal,
} from "./sanctuary-answers.test-support.ts";

const BUGBEAR = "bugbear";

/** A Bugbear Warrior, then a Fighter 10 with Tactical Master, then a Berserker 10. */
const bugbearFighterAndBerserker = () =>
  battleOf({
    battleIdText: "battle:third-grapple",
    characters: [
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
    monsters: [
      monsterBattleInput(
        combatantId(BUGBEAR),
        20,
        srdStatBlock(statBlockId("stat_block_bugbear_warrior")),
      ),
    ],
  });

/** The Champion's Heroic Warrior asks at the start of its turn. */
const declinesInspiration: Answer = (hole) =>
  hole.kind === "turnStartHeroicInspirationChoice"
    ? { value: "decline" }
    : undefined;

const declinesSavageAttacker: Answer = (hole) =>
  hole.kind === "triggeredUseDecision" &&
  String(hole.label).startsWith("Use Savage Attacker")
    ? { value: "decline" }
    : undefined;

/** The Bugbear grabs the Berserker, who retaliates, and the Fighter's turn starts. */
async function bugbearGrabsBerserker(table: Table): Promise<void> {
  const grabbed = await table.act(
    ({ summary }) => summary.includes("with Grab"),
    [attacksFrom(BARBARIAN, 5), hits, rollsTwos],
  );
  const after = await table.react(grabbed, "retaliationAttack", [
    attacksFrom(BUGBEAR, 5),
    hits,
    declinesSavageAttacker,
    rollsTwos,
  ]);
  expect(berserkerOf(after)?.conditions).toContain("grappled");
  await table.act(({ label }) => label === "End Turn", [declinesInspiration]);
}

const PushQuestionSchema = Schema.Struct({
  label: Schema.String,
  pushRequest: Schema.Struct({
    pusherId: Schema.String,
    targetId: Schema.String,
    grappleRangeRequests: Schema.optionalKey(
      Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
    ),
  }),
});

const pushedTen = {
  kind: "pushed",
  distanceFeet: 10,
  destinationId: "pushed-away",
  provokesOpportunityAttacks: false,
};

/** Where the push leaves the Berserker, and whether each grapple it asks about holds. */
const pushAnswer = (hole: Json, withinRange: boolean | undefined): Json => {
  const { pushRequest } = Schema.decodeUnknownSync(PushQuestionSchema)(hole);
  return {
    value: pushRequest.targetId,
    spatialFacts: [
      forcedMovement(pushRequest, pushedTen),
      ...(withinRange === undefined
        ? []
        : (pushRequest.grappleRangeRequests ?? []).map((request) => ({
            ...request,
            withinRange,
          }))),
    ],
  };
};

const pushesTo =
  (withinRange: boolean): Answer =>
  (hole) =>
    Schema.is(PushQuestionSchema)(hole)
      ? pushAnswer(hole, withinRange)
      : undefined;

/** The Fighter hits the Berserker with Push; the open question is the push. */
async function pushQuestion(table: Table): Promise<Json> {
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
        (hole) => (hole.label === "Use Push" ? { value: "use" } : undefined),
      ],
    ),
  ).rejects.toThrow("Nobody answers");
  const question = await openQuestion(table);
  expect(question).toMatchObject({
    label:
      "Push, where does the target end after the push, and is each listed grapple still in range?",
    pushRequest: {
      pusherId: FIGHTER,
      targetId: BARBARIAN,
      grappleRangeRequests: [
        {
          kind: "grappleRangeAfterPush",
          grapplerId: BUGBEAR,
          targetId: BARBARIAN,
          // monsters-A-Z.md, Bugbear Warrior, Grab: "reach 10 ft."
          rangeFeet: 10,
        },
      ],
    },
  });
  return question;
}

const berserkerOf = (played: Played) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: id }) => id === BARBARIAN,
  );

const REFUSAL =
  "Push: state one grappleRangeAfterPush fact for each grapple in pushRequest.grappleRangeRequests, and no other.";

/** The wrong answers to the push question: no range, two ranges, another range than the grapple's, the range of a grapple it doesn't ask about, a range for a blocked push. */
async function refusesWrongRanges(table: Table, question: Json): Promise<void> {
  const twice = pushAnswer(question, true);
  const said = Array.isArray(twice.spatialFacts) ? twice.spatialFacts : [];
  for (const spatialFacts of [
    said.filter((fact) => fact !== said[1]),
    [
      ...said,
      ...said.slice(1).map((fact) => ({ ...Object(fact), withinRange: false })),
    ],
    [
      said[0],
      ...said.slice(1).map((fact) => ({ ...Object(fact), rangeFeet: 5 })),
    ],
    [
      said[0],
      // refused-fact: the question doesn't ask about the Fighter's grapple.
      {
        kind: "grappleRangeAfterPush",
        grapplerId: FIGHTER,
        targetId: BARBARIAN,
        rangeFeet: 5,
        withinRange: false,
      },
    ],
  ])
    expect(await refusal(table, { ...twice, spatialFacts })).toBe(REFUSAL);
  const { pushRequest } =
    Schema.decodeUnknownSync(PushQuestionSchema)(question);
  expect(
    await refusal(table, {
      ...twice,
      spatialFacts: [forcedMovement(pushRequest, blocked), ...said.slice(1)],
    }),
  ).toBe(
    "Push: a creature that doesn't move keeps its grapples; state no grappleRangeAfterPush fact.",
  );
}

const blocked = {
  kind: "blocked",
  distanceFeet: 0,
  reason: "blocked",
  provokesOpportunityAttacks: false,
};

describe.each(SURFACES)(
  "a push of a creature that a third creature holds on the %s surface",
  (surface) => {
    it("asks whether the grapple is still in range; out of range ends it", async () => {
      await Table.play(surface, bugbearFighterAndBerserker(), async (table) => {
        await bugbearGrabsBerserker(table);
        const question = await pushQuestion(table);
        await refusesWrongRanges(table, question);
        // The attack roll is accepted, so the attack can't be cancelled.
        await cannotCancel(table);
        const struck = await table.settle(
          await table.played("read_battle_state", {}),
          [pushesTo(false), declinesSavageAttacker, rollsTwos],
        );
        expect(berserkerOf(struck)?.conditions).not.toContain("grappled");
        await table.goesOn();
      });
    });

    it("a push within range keeps the grapple", async () => {
      await Table.play(surface, bugbearFighterAndBerserker(), async (table) => {
        await bugbearGrabsBerserker(table);
        await pushQuestion(table);
        const struck = await table.settle(
          await table.played("read_battle_state", {}),
          [pushesTo(true), declinesSavageAttacker, rollsTwos],
        );
        expect(berserkerOf(struck)?.conditions).toContain("grappled");
        await table.goesOn();
      });
    });
  },
);
