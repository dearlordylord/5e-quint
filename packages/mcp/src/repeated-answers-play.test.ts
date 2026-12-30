// A host can send a call twice: it retries after a lost connection, has a second
// tab open, or is a model that repeats itself. The call must never answer a later
// question, which nobody has asked the player yet.
import { Schema } from "effect";
import { describe, expect, it, vi } from "vitest";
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
import {
  JsonSchema,
  OtherSubjectPendingSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import { ogre } from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  type Battle,
  CASTER,
  type Json,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  casts,
  ifAsked,
} from "./damage-reaction-table.test-support.ts";
import {
  battle,
  fighter,
  wizard,
  wizardAndApe,
} from "./repeated-answers-battle.test-support.ts";
import { repeatsTaken, sameQuestion } from "./repeated-answers.test-support.ts";
import { inSavedPlayDirectory } from "./saved-play-directory.test-support.ts";
import { connectSavedTableProcess } from "./saved-table-process.test-support.ts";

const OTHER_WIZARD = "other-wizard";
const EVOKER = "evoker";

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
    battle: wizardAndApe,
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
      const strikes = async (offered: Played) =>
        table.passes(
          await table.react(offered, "opportunityAttack", FOLLOWS),
          FOLLOWS,
        );
      const provoked = await table.act(isMove, [walks(OGRE, SECOND_OGRE)]);
      await strikes(await strikes(provoked));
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

const RefusalSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      error: Schema.String,
      details: Schema.Struct({
        code: Schema.String,
        battleEnvelope: Schema.Struct({
          frontier: Schema.Struct({ kind: Schema.String }),
        }),
      }),
    }),
  }),
});
const FrontierSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({ frontier: JsonSchema }),
    }),
  }),
});

const refusalOf = ({ refused, json }: Awaited<ReturnType<Table["call"]>>) => {
  expect(refused).toBe(true);
  return Schema.decodeUnknownSync(RefusalSchema)(json).operation.result;
};

/** The open questions with their ids, as the tools show them now. */
const shownFrontier = async (table: Table) => {
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(FrontierSchema)(json).operation.result
    .envelope.frontier;
};

/** The subject that a regular host sends with the answers of the open act. */
const pendingSubject = async (table: Table) => {
  const refused = await table.call("end_battle", {});
  return Schema.decodeUnknownSync(OtherSubjectPendingSchema)(refused.json)
    .operation.result.details.pendingSubject;
};

/** The answers of a game in the order sent, each with the question it answers. */
const recordsFills = (table: Table) => {
  const fills: Json[] = [];
  const tries = table.tries.bind(table);
  vi.spyOn(table, "tries").mockImplementation((fill) => {
    fills.push(fill);
    return tries(fill);
  });
  return { fills, tries };
};

describe.each(SURFACES)("the id of a question on the %s surface", (surface) => {
  it("is the same in another process, which refuses the repeated answer too", async () => {
    await inSavedPlayDirectory((databasePath) =>
      Table.open(
        surface,
        async (table) => {
          await table.deal(wizardAndApe());
          await concentratesOnHaste(table, CASTER);
          await table.act(({ label }) => label === "Multiattack", []);
          await strikesWizard(table, "Fist");
          const { fills } = recordsFills(table);
          await table.act(
            ({ summary }) => summary.includes("Fist"),
            [attacksFrom(CASTER, 5), hits].map(ifAsked),
          );
          const open = await shownFrontier(table);
          const [target, roll] = fills;
          if (target === undefined || roll === undefined)
            throw new Error("Expected the target and the roll.");
          const subject = await pendingSubject(table);
          await Table.throughClient(
            surface,
            await connectSavedTableProcess(surface, databasePath),
            async (elsewhere) => {
              expect(await shownFrontier(elsewhere)).toEqual(open);
              const again = await (surface === "chatgpt"
                ? elsewhere.call("provide_battle_input", { fill: roll })
                : elsewhere.call("fill_battle_hole", { subject, fill: roll }));
              expect(refusalOf(again).details.code).toBe(
                "BATTLE_QUESTION_OVER",
              );
              expect(await shownFrontier(elsewhere)).toEqual(open);
              await elsewhere.connection.client.close();
            },
            table.connection.playSessionId,
          );
        },
        databasePath,
      ),
    );
  });

  it("outlasts refused answers, and the refusal of a repeated one has the open question", async () => {
    await Table.play(surface, wizardAndApe(), async (table) => {
      await concentratesOnHaste(table, CASTER);
      await table.act(({ label }) => label === "Multiattack", []);
      const { fills, tries } = recordsFills(table);
      await table.act(
        ({ summary }) => summary.includes("Fist"),
        [attacksFrom(CASTER, 5), hits].map(ifAsked),
      );
      const open = await shownFrontier(table);
      const [target, roll] = fills;
      if (target === undefined || roll === undefined)
        throw new Error("Expected the target and the roll.");

      const again = refusalOf(await tries(roll));
      expect(again).toMatchObject({
        error:
          "This question was already answered, or its action was cancelled. This answer changed nothing. Go on with the open question in battleEnvelope.frontier.",
        details: {
          code: "BATTLE_QUESTION_OVER",
          battleEnvelope: { frontier: { kind: "interruptDecision" } },
        },
      });
      const { holeId } = roll;
      const [asked] = String(holeId).split("#");
      // Without the mark, of an act that has not begun, and of another asking.
      for (const unknown of [asked, `${asked}#99.1`, `${asked}#2.9`, "x#1"])
        expect(
          (await tries({ ...roll, holeId: unknown })).refused,
          String(unknown),
        ).toBe(true);
      expect(await shownFrontier(table)).toEqual(open);
    });
  });

  it("tells a host that repeats its last answer that no question is open", async () => {
    await Table.play(surface, wizardAndApe(), async (table) => {
      const { fills, tries } = recordsFills(table);
      await table.act(isMove, [walks()]);
      const [walk] = fills;
      if (walk === undefined) throw new Error("Expected the walk.");
      expect(refusalOf(await tries(walk))).toMatchObject({
        error:
          "This question was already answered, or its action was cancelled. This answer changed nothing. No question is open: go on with an act from battleEnvelope.frontier.",
        details: {
          code: "BATTLE_QUESTION_OVER",
          battleEnvelope: { frontier: { kind: "acts" } },
        },
      });
    });
  });
});

it("keeps the id of a question while acts that ask nothing are over", async () => {
  await Table.play("regular", wizardAndApe(), async (table) => {
    const walkIds = async () =>
      (await table.acts())
        .find(isMove)
        ?.initialHoles?.map(({ holeId }) => holeId);
    const before = await walkIds();
    expect(before).toEqual(["battle:movement#1.1"]);
    await table.act(({ label }) => label === "Drop Prone", []);
    expect(await walkIds()).toEqual(before);
  });
});
