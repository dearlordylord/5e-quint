// SRD 5.2.1 classes.md:9042, "Agonizing Blast": "You can add your Charisma
// modifier to that spell's damage rolls." classes.md:9083, "Eldritch Spear":
// "its range increases by a number of feet equal to 30 times your Warlock
// level." classes.md:9207, "Repelling Blast": "When you hit a Large or smaller
// creature with that cantrip, you can push the creature up to 10 feet straight
// away from you."
import { combatantId } from "@dnd/battle-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import {
  ELDRITCH_INVOCATIONS_CHOICE_KEY,
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "../../character-creation-runtime/src/index.ts";
import {
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
} from "../../character-creation-runtime/src/phase1-manifest.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import { shieldedHunter } from "./attack-roll-after-reaction-battle.test-support.ts";
import {
  attacksFrom,
  castsAt,
  failsSave,
  hits,
  inTurn,
  noting,
  reportsAsAsked,
  rolls,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  barbarian,
  battleOf,
  twoOgresAnd,
} from "./damage-reaction-battle.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  CASTER,
  type Json,
  OGRE,
  SURFACES,
  Table,
  WARLOCK,
  casts,
  hitPointsOf,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import {
  castsSpell,
  refuses,
  sorcerer,
} from "./impossible-spell-battle.test-support.ts";
import { besideEnemy, forcedMovement } from "./push-answers.test-support.ts";

const HUNTED = "hunted";
const GIANT = "giant";

/** All three invocations on Eldritch Blast. */
const ON_ELDRITCH_BLAST = [
  "agonizing_blast:eldritch_blast",
  "eldritch_spear:eldritch_blast",
  "repelling_blast:eldritch_blast",
  "eldritch_mind",
  "devils_sight",
];

/** Agonizing Blast and Repelling Blast on Chill Touch. */
const ON_CHILL_TOUCH = [
  "agonizing_blast:chill_touch",
  "repelling_blast:chill_touch",
  "eldritch_mind",
  "devils_sight",
  "armor_of_shadows",
];

/** Repelling Blast on both attack cantrips. */
const REPELLING_TWICE = [
  "repelling_blast:eldritch_blast",
  "repelling_blast:chill_touch",
  "eldritch_mind",
  "devils_sight",
  "armor_of_shadows",
];

/** A Warlock 5 with these Eldritch Invocations, who prepared Hold Person. */
function warlock(invocations: readonly string[]) {
  const finalized = finalizeCharacterDraft({
    unitLibrary,
    draft: completeSupportedProgressionDraft({
      draftId: "draft:warlock-cantrip-invocations",
      unitLibrary,
      progression: testProgression(
        unitLibrary,
        classUnitId(unitId("class_warlock")),
        5,
      ),
      standardArrayAssignment: {
        str: 8,
        dex: 14,
        con: 13,
        int: 10,
        wis: 12,
        cha: 15,
      },
      fixtureOptionIds: (source) =>
        source.choiceKey === ELDRITCH_INVOCATIONS_CHOICE_KEY
          ? invocations.map(creationChoiceOptionId)
          : source.choiceKey === CLASS_PREPARED_SPELL_CHOICE_KEY
            ? PREPARED.map(creationChoiceOptionId)
            : source.choiceKey === CLASS_CANTRIP_CHOICE_KEY
              ? ["eldritch_blast", "chill_touch", "mage_hand"].map(
                  creationChoiceOptionId,
                )
              : manifestFixtureOptionIds(source),
    }),
  });
  if (finalized.tag !== "ready") throw new Error("Expected a legal Warlock.");
  return finalized.build;
}

const battle = (invocations: readonly string[]) =>
  battleOf({
    battleIdText: "battle:warlock-cantrip-invocations",
    characters: [
      characterSheet({
        characterIdText: `character:${WARLOCK}`,
        combatantId: combatantId(WARLOCK),
        build: warlock(invocations),
        initiative: 20,
        unitLibrary,
      }),
      characterSheet({
        characterIdText: `character:${HUNTED}`,
        combatantId: combatantId(HUNTED),
        build: shieldedHunter(),
        initiative: 15,
        unitLibrary,
      }),
    ],
    monsters: [
      monsterBattleInput(
        combatantId(OGRE),
        10,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
      monsterBattleInput(
        combatantId(GIANT),
        5,
        srdStatBlock(statBlockId("stat_block_hill_giant")),
      ),
    ],
  });

/** Takes the Repelling Blast that a hit offers. */
const usesRepellingBlast: Answer = (hole) =>
  hole.kind === "triggeredUseDecision" && hole.label === "Repelling Blast"
    ? { value: "use" }
    : undefined;

/** Answers the push question with what `shape` makes of its request. */
const answersPush =
  (shape: (request: Json) => Json): Answer =>
  (hole) => {
    const request = hole.pushRequest;
    return hole.kind === "targetChoice" && isJson(request)
      ? shape(request)
      : undefined;
  };

const pushedBy = (distanceFeet: number, kind = "pushed") => ({
  kind,
  distanceFeet,
  destinationId: "repelled",
  provokesOpportunityAttacks: false,
});

/** Pushes the creature this far, or pulls it. */
const pushes = (distanceFeet: number, kind?: "pulled"): Answer =>
  answersPush((request) => ({
    value: request.targetId,
    spatialFacts: [forcedMovement(request, pushedBy(distanceFeet, kind))],
  }));

/** A wall stops the creature after this many feet, said as a blocked push. */
const blockedAfter = (distanceFeet: number): Answer =>
  answersPush((request) => ({
    value: request.targetId,
    spatialFacts: [
      forcedMovement(request, {
        kind: "blocked",
        distanceFeet,
        reason: "blocked",
        provokesOpportunityAttacks: false,
      }),
    ],
  }));

/** Something stops the pushed creature before it moves at all. */
const stopsInPlace = blockedAfter(0);

const ONE_FACT =
  "Repelling Blast takes one attackForcedMovement fact for its user and the creature hit.";

/** Each wrong answer to the push question, and why it is refused. */
const WRONG_PUSHES: readonly (readonly [Answer, string])[] = [
  [pushes(15), "at most 10 feet"],
  [pushes(10, "pulled"), "can't pull"],
  [blockedAfter(5), "pushed the feet it moved"],
  [
    answersPush(({ targetId }) => ({ value: targetId, spatialFacts: [] })),
    ONE_FACT,
  ],
  [
    answersPush((request) => ({
      value: request.targetId,
      spatialFacts: [
        forcedMovement(request, pushedBy(5)),
        forcedMovement(request, pushedBy(5)),
      ],
    })),
    ONE_FACT,
  ],
  [
    answersPush((request) => ({
      value: request.targetId,
      spatialFacts: [
        forcedMovement(request, pushedBy(5), { attackerId: "hunted" }),
      ],
    })),
    ONE_FACT,
  ],
  [
    answersPush((request) => ({
      value: "hunted",
      spatialFacts: [forcedMovement(request, pushedBy(5))],
    })),
    ONE_FACT,
  ],
  [
    answersPush((request) => ({
      value: request.targetId,
      spatialFacts: [
        forcedMovement(request, pushedBy(5), { targetId: "hunted" }),
      ],
    })),
    ONE_FACT,
  ],
  [
    (hole) => {
      const request = hole.pushRequest;
      return hole.kind === "targetChoice" && isJson(request)
        ? {
            value: request.targetId,
            spatialFacts: [
              // refused-fact: a push is no spell target.
              {
                kind: "spellTarget",
                casterId: request.pusherId,
                targetId: request.targetId,
                sourceProcedureRef: hole.procedureRef,
              },
            ],
          }
        : undefined;
    },
    ONE_FACT,
  ],
];

const PREPARED = [
  "hold_person",
  "hellish_rebuke",
  "hex",
  "charm_person",
  "misty_step",
  "invisibility",
];

const isJson = (value: unknown): value is Json =>
  typeof value === "object" && value !== null;

/** Takes back the open act, as the battle state offers. */
async function cancelsAct(table: Table) {
  const { json } = await table.call("read_battle_state", {});
  const args = Schema.decodeUnknownSync(
    Schema.Struct({
      operation: Schema.Struct({
        result: Schema.Struct({
          actionCancellation: Schema.Struct({
            kind: Schema.Literal("available"),
            arguments: JsonSchema,
          }),
        }),
      }),
    }),
  )(json).operation.result.actionCancellation.arguments;
  const cancelled = await table.call("cancel_battle_action", args);
  expect(cancelled.refused, cancelled.text).toBe(false);
  expect(cancelled.text).toContain("battleActionCancelled");
  const read = await table.played("read_battle_state", {});
  expect(read.operation.result.envelope.frontier.kind).toBe("acts");
  return read;
}

/** The questions of these kinds, in the order they were asked. */
const asked = (questions: readonly Json[], kind: string) =>
  questions.filter((hole) => hole.kind === kind);

/** Aims the beam of this index at the creature, this far away. */
const aims =
  (beam: number, targetId: string, distanceFeet: number): Answer =>
  (hole) =>
    typeof hole.holeId === "string" && hole.holeId.includes(`:${beam}#`)
      ? castsAt(targetId, undefined, { distanceFeet })(hole)
      : undefined;

const CHARISMA_MODIFIER = 2;

/** The Warlock, on its turn, beside a Berserker 10. */
const berserkerAndWarlock = (invocations = ON_CHILL_TOUCH) =>
  battleOf({
    battleIdText: "battle:repelled-berserker",
    characters: [
      characterSheet({
        characterIdText: `character:${WARLOCK}`,
        combatantId: combatantId(WARLOCK),
        build: warlock(invocations),
        initiative: 20,
        unitLibrary,
      }),
      barbarian(1),
    ],
    monsters: [],
  });

const BUGBEAR = "bugbear";

/** A Bugbear Warrior's turn, then the Warlock's, beside a Berserker 10. */
const bugbearWarlockAndBerserker = () =>
  battleOf({
    battleIdText: "battle:repelled-from-a-grab",
    characters: [
      characterSheet({
        characterIdText: `character:${WARLOCK}`,
        combatantId: combatantId(WARLOCK),
        build: warlock(ON_CHILL_TOUCH),
        initiative: 20,
        unitLibrary,
      }),
      barbarian(1),
    ],
    monsters: [
      monsterBattleInput(
        combatantId(BUGBEAR),
        25,
        srdStatBlock(statBlockId("stat_block_bugbear_warrior")),
      ),
    ],
  });

/** Pushes the creature 10 feet; each grapple it asks about holds or not. */
const pushesOutOfGrapples = (withinRange: boolean): Answer =>
  answersPush((request) => ({
    value: request.targetId,
    spatialFacts: [
      forcedMovement(request, pushedBy(10)),
      ...(Array.isArray(request.grappleRangeRequests)
        ? request.grappleRangeRequests
        : []
      ).map((range: unknown) => ({ ...Object(range), withinRange })),
    ],
  }));

/** The Warlock's turn, then a Sorcerer 5's who prepared Mirror Image. */
const warlockAndSorcerer = () =>
  battleOf({
    battleIdText: "battle:repelled-duplicate",
    characters: [
      characterSheet({
        characterIdText: `character:${WARLOCK}`,
        combatantId: combatantId(WARLOCK),
        build: warlock(REPELLING_TWICE),
        initiative: 20,
        unitLibrary,
      }),
      characterSheet({
        characterIdText: `character:${CASTER}`,
        combatantId: combatantId(CASTER),
        build: sorcerer(undefined, ["mirror_image"]),
        initiative: 10,
        unitLibrary,
      }),
    ],
    monsters: [],
  });

describe.each(SURFACES)("Warlock invocations on the %s surface", (surface) => {
  it("Eldritch Blast reaches 270 feet, adds Charisma to each beam, and pushes a Large creature up to 10 feet", async () => {
    await Table.play(surface, battle(ON_ELDRITCH_BLAST), async (table) => {
      // No two cantrip acts of the Warlock's turn read the same.
      const acts = (await table.acts())
        .filter(({ label }) => /Eldritch Blast|Chill Touch/.test(label))
        .map(({ label, summary }) => `${label}|${summary}`);
      expect(new Set(acts).size, acts.join("; ")).toBe(acts.length);

      const questions: Json[] = [];
      const beams = (ogreFeet: number): readonly Answer[] => [
        noting(questions),
        usesRepellingBlast,
        aims(0, OGRE, ogreFeet),
        aims(1, HUNTED, 30),
        rolls(15),
        rollsSpellDamage(6),
      ];

      // The first beam can't go 275 feet, beyond 120 + 30 x 5 = 270.
      const beyond = await refuses(
        table,
        table.act(castsSpell("Eldritch Blast"), beams(275)),
        "range",
      );
      const [first] = asked(questions, "targetChoice");
      expect(first?.spellTargetSpatialFactRequest).toMatchObject({
        rangeFeet: 270,
      });
      const ogreBefore = Number(hitPointsOf(beyond, OGRE));
      const huntedBefore = hitPointsOf(beyond, HUNTED);

      // The first beam hits the Ogre at 200 feet. Repelling Blast takes every
      // wrong answer once, then a push of 10 feet.
      let open = beyond;
      for (const [wrong, refusal] of WRONG_PUSHES) {
        open = await refuses(
          table,
          table.settle(open, [wrong, ...beams(200)]),
          refusal,
        );
        expect(
          open.operation.result.envelope.frontier.holes?.map(
            ({ pushRequest }) => pushRequest,
          ),
        ).toEqual([{ pusherId: WARLOCK, targetId: OGRE, upToFeet: 10 }]);
      }
      // The Hunter turns the second beam's hit into a miss with Shield.
      const shieldable = await table.settle(open, [
        pushes(10),
        noting(questions),
        rolls(15),
        rollsSpellDamage(6),
      ]);
      const blasted = await table.react(
        shieldable,
        "castTriggeredReactionSpell",
        [noting(questions)],
      );
      expect(blasted.operation.result.result?.tag).toBe("resolved");
      expect(hitPointsOf(blasted, HUNTED)).toBe(huntedBefore);
      expect(hitPointsOf(blasted, OGRE)).toBe(
        ogreBefore - 6 - CHARISMA_MODIFIER,
      );
      expect(
        asked(questions, "triggeredUseDecision").map(({ label }) => label),
      ).toEqual(["Repelling Blast"]);
      // The push comes back after the Shield.
      expect(blasted.operation.result.result?.shovePushes).toEqual([
        { targetId: OGRE, disposition: pushedBy(10) },
      ]);
      expect(reactionIsAvailable(blasted, HUNTED)).toBe(false);

      await table.endTurn();
      await table.endTurn();
      await table.endTurn();
      await table.endTurn();

      // The table names a creature out of range and takes the cast back.
      await refuses(
        table,
        table.act(castsSpell("Eldritch Blast"), [aims(0, GIANT, 275)]),
        "range",
      );
      await cancelsAct(table);

      // A wall behind the Ogre stops the push. The Huge Giant isn't offered
      // a push.
      const ogreBefore2 = Number(hitPointsOf(blasted, OGRE));
      const giantBefore = Number(hitPointsOf(blasted, GIANT));
      questions.length = 0;
      const second = [
        noting(questions),
        usesRepellingBlast,
        aims(0, OGRE, 210),
        aims(1, GIANT, 30),
        rolls(15),
        rollsSpellDamage(6),
      ];
      const walled = await table.act(castsSpell("Eldritch Blast"), [
        stopsInPlace,
        ...second,
      ]);
      expect(walled.operation.result.result?.tag).toBe("resolved");
      expect(
        asked(questions, "triggeredUseDecision").map(({ label }) => label),
      ).toEqual(["Repelling Blast"]);
      expect(walled.operation.result.result?.shovePushes).toEqual([
        {
          targetId: OGRE,
          disposition: {
            kind: "blocked",
            distanceFeet: 0,
            reason: "blocked",
            provokesOpportunityAttacks: false,
          },
        },
      ]);
      expect(hitPointsOf(walled, OGRE)).toBe(
        ogreBefore2 - 6 - CHARISMA_MODIFIER,
      );
      expect(hitPointsOf(walled, GIANT)).toBe(
        giantBefore - 6 - CHARISMA_MODIFIER,
      );
      await table.goesOn();
    });
  }, 180_000);

  // rules-glossary.md, "Prone": "An attack roll against you has Advantage if
  // the attacker is within 5 feet of you. Otherwise, that attack roll
  // has Disadvantage."
  it("a beam at a Prone creature that an earlier beam pushed away has Disadvantage", async () => {
    await Table.play(surface, battle(ON_ELDRITCH_BLAST), async (table) => {
      await table.endTurn();
      await table.endTurn();
      await table.act(({ label }) => label === "Drop Prone", []);
      await table.endTurn();
      await table.endTurn();
      const questions: Json[] = [];
      const blasted = await table.act(castsSpell("Eldritch Blast"), [
        noting(questions),
        usesRepellingBlast,
        pushes(10),
        besideEnemy(OGRE, castsAt(OGRE, undefined, { distanceFeet: 5 })),
        hits,
        rollsSpellDamage(6),
      ]);
      // The Ogre beside the Warlock gives the first beam Disadvantage too.
      expect(
        asked(questions, "attackRoll").map(({ rollMode }) => rollMode),
      ).toEqual(["normal", "disadvantage"]);
      expect(blasted.operation.result.result?.shovePushes).toHaveLength(2);
      await table.goesOn();
    });
  }, 180_000);

  // rules-glossary.md, "Paralyzed": "Any attack roll that hits you is a
  // Critical Hit if the attacker is within 5 feet of you."
  it.each([
    ["an ordinary hit once an earlier beam pushed it", "use", [true, false], 2],
    ["a Critical Hit when it wasn't pushed", "decline", [true, true], 0],
  ] as const)(
    "a beam at a Paralyzed creature is %s",
    async (_case, value, criticals, pushCount) => {
      await Table.play(surface, battle(ON_ELDRITCH_BLAST), async (table) => {
        const isHeld: Answer = (hole) =>
          hole.kind === "spellTargetList"
            ? {
                ...castsAt(HUNTED)({ ...hole, kind: "targetChoice" }),
                value: { targetIds: [HUNTED] },
              }
            : failsSave(HUNTED)(hole);
        await table.act(castsSpell("Hold Person"), [isHeld]);
        await table.endTurn();
        await table.act(({ label }) => label === "End Turn", [isHeld]);
        await table.endTurn();
        await table.endTurn();
        const questions: Json[] = [];
        const blasted = await table.act(castsSpell("Eldritch Blast"), [
          noting(questions),
          (hole) =>
            hole.kind === "triggeredUseDecision" ? { value } : undefined,
          ...(value === "use" ? [pushes(10)] : []),
          castsAt(HUNTED, undefined, { distanceFeet: 5 }),
          hits,
          (hole) =>
            hole.kind === "rolledDice"
              ? { value: [{ results: hole.critical === true ? [6, 6] : [6] }] }
              : undefined,
        ]);
        expect(
          asked(questions, "rolledDice").map(({ critical }) => critical),
        ).toEqual(criticals);
        expect(blasted.operation.result.result?.shovePushes ?? []).toHaveLength(
          pushCount,
        );
        await table.goesOn();
      });
    },
    180_000,
  );

  it("Shield stops the second beam at a creature that the first beam pushed", async () => {
    await Table.play(surface, battle(ON_ELDRITCH_BLAST), async (table) => {
      const before = await table.played("read_battle_state", {});
      const questions: Json[] = [];
      const onFirst = await table.act(castsSpell("Eldritch Blast"), [
        noting(questions),
        castsAt(HUNTED, undefined, { distanceFeet: 30 }),
        rolls(15),
      ]);
      const onSecond = await table.passesOnce(onFirst, [
        noting(questions),
        usesRepellingBlast,
        pushes(10),
        rolls(15),
        rollsSpellDamage(6),
      ]);
      const blasted = await table.react(
        onSecond,
        "castTriggeredReactionSpell",
        [noting(questions)],
      );
      expect(blasted.operation.result.result?.tag).toBe("resolved");
      expect(asked(questions, "triggeredUseDecision")).toHaveLength(1);
      expect(blasted.operation.result.result?.shovePushes).toEqual([
        { targetId: HUNTED, disposition: pushedBy(10) },
      ]);
      expect(hitPointsOf(blasted, HUNTED)).toBe(
        Number(hitPointsOf(before, HUNTED)) - 6 - CHARISMA_MODIFIER,
      );
      await table.goesOn();
    });
  }, 180_000);

  // spells.md, "Mirror Image": "If any of the d6s rolls a 3 or higher, one of
  // the duplicates is hit instead of you, and the duplicate is destroyed."
  it("a hit on a Mirror Image duplicate pushes nobody", async () => {
    await Table.play(surface, warlockAndSorcerer(), async (table) => {
      await table.endTurn();
      await table.act(castsSpell("Mirror Image"), []);
      await table.endTurn();
      const questions: Json[] = [];
      const pushOffers = () =>
        asked(questions, "triggeredUseDecision").map(({ label }) => label);
      const mirrored = (...faces: readonly number[]): Answer =>
        inTurn((hole) =>
          hole.duplicateHitInterceptionRoll === undefined
            ? undefined
            : { value: [{ results: faces }] },
        );

      // The first beam hits a duplicate, the second the Sorcerer.
      const blasted = await table.act(castsSpell("Eldritch Blast"), [
        noting(questions),
        mirrored(3, 1, 1),
        mirrored(1, 1),
        usesRepellingBlast,
        pushes(10),
        castsAt(CASTER, undefined, { distanceFeet: 30 }),
        hits,
        rollsSpellDamage(1),
      ]);
      expect(pushOffers()).toEqual(["Repelling Blast"]);
      expect(blasted.operation.result.result?.shovePushes).toHaveLength(1);
      await table.endTurn();
      await table.endTurn();

      questions.length = 0;
      const touched = await table.act(castsSpell("Chill Touch"), [
        noting(questions),
        mirrored(3, 1),
        castsAt(CASTER),
        hits,
      ]);
      expect(pushOffers()).toEqual([]);
      expect(touched.operation.result.result?.tag).toBe("resolved");
      expect(touched.operation.result.result?.shovePushes ?? []).toEqual([]);
      await table.goesOn();
    });
  }, 180_000);

  it("Chill Touch adds Charisma and pushes the Ogre it hits", async () => {
    await Table.play(surface, battle(ON_CHILL_TOUCH), async (table) => {
      const questions: Json[] = [];
      const before = await table.played("read_battle_state", {});
      const touched = await table.act(castsSpell("Chill Touch"), [
        noting(questions),
        pushes(10),
        usesRepellingBlast,
        castsAt(OGRE),
        rolls(15),
        rollsSpellDamage(3, 2),
      ]);
      expect(touched.operation.result.result?.tag).toBe("resolved");
      expect(
        asked(questions, "triggeredUseDecision").map(({ label }) => label),
      ).toEqual(["Repelling Blast"]);
      expect(touched.operation.result.result?.shovePushes).toEqual([
        { targetId: OGRE, disposition: pushedBy(10) },
      ]);
      expect(hitPointsOf(touched, OGRE)).toBe(
        Number(hitPointsOf(before, OGRE)) - 5 - CHARISMA_MODIFIER,
      );
      await table.goesOn();
    });
  }, 180_000);

  // classes.md:365 (Retaliation): "When you take damage from a creature that is
  // within 5 feet of you, you can take a Reaction". The push comes before the
  // damage (ASSUMPTIONS.md A193).
  it.each([
    // Chill Touch touches the Berserker: 5 feet, then 5 more.
    ["is not offered after a push of 5 feet", pushes(5), []],
    [
      "is offered when a wall stops the push",
      stopsInPlace,
      ["retaliationAttack"],
    ],
  ] as const)(
    "Retaliation %s",
    async (_case, push, commands) => {
      await Table.play(surface, berserkerAndWarlock(), async (table) => {
        const touched = await table.act(castsSpell("Chill Touch"), [
          push,
          usesRepellingBlast,
          castsAt(BARBARIAN, reportsAsAsked),
          rolls(15),
          rollsSpellDamage(3, 2),
        ]);
        expect([...new Set(offeredCommands(touched))]).toEqual(commands);
        const passed =
          commands.length === 0 ? touched : await table.passes(touched, []);
        expect(passed.operation.result.result?.tag).toBe("resolved");
        expect(passed.operation.result.result?.shovePushes).toHaveLength(1);
        await table.goesOn();
      });
    },
    180_000,
  );

  // The Reactions to a cast's damage come after its last beam.
  it("Retaliation sees where the first beam's push left the Berserker, though a wall stops the second", async () => {
    await Table.play(
      surface,
      berserkerAndWarlock(ON_ELDRITCH_BLAST),
      async (table) => {
        const blasted = await table.act(castsSpell("Eldritch Blast"), [
          inTurn(pushes(5), stopsInPlace),
          usesRepellingBlast,
          aims(0, BARBARIAN, 5),
          aims(1, BARBARIAN, 5),
          rolls(20),
          rollsSpellDamage(3),
        ]);
        expect(offeredCommands(blasted)).toEqual([]);
        expect(blasted.operation.result.result?.tag).toBe("resolved");
        expect(blasted.operation.result.result?.shovePushes).toHaveLength(2);
        await table.goesOn();
      },
    );
  }, 180_000);

  // rules-glossary.md:842 (Ending a Grapple): "if the distance between the
  // Grappled target and the grappler exceeds the grapple's range" (A204).
  it.each([
    { range: "out of range ends it", withinRange: false, grappled: false },
    { range: "within range keeps it", withinRange: true, grappled: true },
  ])(
    "Repelling Blast on a creature a Bugbear holds asks about the grapple: $range",
    async ({ withinRange, grappled }) => {
      await Table.play(surface, bugbearWarlockAndBerserker(), async (table) => {
        const grabbed = await table.act(
          ({ summary }) => summary.includes("with Grab"),
          [attacksFrom(BARBARIAN, 5), hits, rollsTwos],
        );
        await table.passes(grabbed, []);
        await table.endTurn();
        const questions: Json[] = [];
        const touched = await table.act(castsSpell("Chill Touch"), [
          noting(questions),
          pushesOutOfGrapples(withinRange),
          usesRepellingBlast,
          castsAt(BARBARIAN, reportsAsAsked),
          rolls(15),
          rollsSpellDamage(3, 2),
        ]);
        expect(
          questions.find(({ pushRequest }) => pushRequest !== undefined)
            ?.pushRequest,
        ).toMatchObject({
          grappleRangeRequests: [
            {
              kind: "grappleRangeAfterPush",
              grapplerId: BUGBEAR,
              targetId: BARBARIAN,
              rangeFeet: 10,
            },
          ],
        });
        const berserker =
          touched.operation.result.envelope.checkpoint.combatants.find(
            ({ combatantId: id }) => id === BARBARIAN,
          );
        expect(berserker?.conditions.includes("grappled")).toBe(grappled);
        await table.goesOn();
      });
    },
    180_000,
  );

  it("a readied Chill Touch pushes the Ogre it hits", async () => {
    await Table.play(
      surface,
      twoOgresAnd(warlock(ON_CHILL_TOUCH)),
      async (table) => {
        await table.act(
          ({ summary }) =>
            summary.startsWith("Ready Chill Touch for an attack hit."),
          [],
        );
        await table.endTurn();
        const offered = await table.act(casts("Greatclub"), [
          attacksFrom(CASTER, 5),
          hits,
        ]);
        const questions: Json[] = [];
        const released = await table.react(offered, "releaseReadiedSpell", [
          noting(questions),
          pushes(10),
          usesRepellingBlast,
          castsAt(OGRE),
          rolls(15),
          rollsSpellDamage(3, 2),
          rollsTwos,
        ]);
        expect(
          asked(questions, "triggeredUseDecision").map(({ label }) => label),
        ).toEqual(["Repelling Blast"]);
        expect(released.operation.result.result?.shovePushes).toEqual([
          { targetId: OGRE, disposition: pushedBy(10) },
        ]);
        expect(hitPointsOf(released, OGRE)).toBe(
          Number(hitPointsOf(offered, OGRE)) - 5 - CHARISMA_MODIFIER,
        );
        expect(reactionIsAvailable(released, CASTER)).toBe(false);
        await table.goesOn();
      },
    );
  }, 180_000);
});
