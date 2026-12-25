import { describe, expect, it } from "vitest";
import {
  choosesAsAsked,
  conditionsOf,
  createdBattle,
} from "./chosen-target-battle.test-support.ts";
import { noting } from "./damage-reaction-answers.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Json,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell } from "./impossible-spell-battle.test-support.ts";

const BARD = "bard";
const CLERIC = "cleric";
const MONK = "monk";
const WIZARD = "wizard";

const isResolved = (played: Played) =>
  expect(played.operation.result.result?.tag).toBe("resolved");

const failsToEvade: Answer = (hole) => {
  if (hole.kind === "grappleOutcome")
    return { value: { succeeded: false, withoutRoll: true } };
  return hole.kind === "shoveOutcome"
    ? {
        value: {
          succeeded: false,
          withoutRoll: true,
          failedEffect: { kind: "prone" },
        },
      }
    : undefined;
};

/** Preserve Life heals this creature by 5, with the fact its question names. */
const heals =
  (targetId: string): Answer =>
  (hole) =>
    hole.kind === "hitPointHealingDistribution"
      ? {
          value: { allocations: [{ targetId, hitPoints: 5 }] },
          spatialFacts: [
            { ...(hole.targetSpatialFactRequest as Json), targetId },
          ],
        }
      : undefined;

describe.each(SURFACES)(
  "a target chosen with only what its question says on the %s surface",
  (surface) => {
    it.each(["Grapple", "Shove"])("%s", async (option) => {
      const battle = createdBattle([MONK, WIZARD]);
      await Table.play(surface, battle, async (table) => {
        const questions: Json[] = [];
        await table.act(casts(option), [
          noting(questions),
          choosesAsAsked(WIZARD),
          failsToEvade,
        ]);
        expect(questions.length).toBeGreaterThan(1);
        await table.goesOn();
      });
    });

    it("Shake Awake after Hypnotic Pattern", async () => {
      const battle = createdBattle([BARD, CLERIC, WIZARD]);
      await Table.play(surface, battle, async (table) => {
        const seesPattern: Answer = (hole) =>
          hole.kind === "savingThrowOutcome"
            ? {
                value: {
                  area: {
                    kind: "saveGatedAreaControlArea",
                    originAnchorId: WIZARD,
                    affectedTargetIds: [WIZARD],
                    cubeSideFeet: 30,
                    affectedCreatureWitnesses: [
                      { targetId: WIZARD, inCube: true, canSeePattern: true },
                    ],
                  },
                  outcomes: [
                    { targetId: WIZARD, succeeded: false, withoutRoll: true },
                  ],
                },
              }
            : undefined;
        await table.act(castsSpell("Hypnotic Pattern"), [seesPattern]);
        expect(await conditionsOf(table, WIZARD)).toContain("incapacitated");
        await table.endTurn();
        const awake = await table.act(casts("Shake Awake"), [
          choosesAsAsked(WIZARD),
        ]);
        isResolved(awake);
        expect(await conditionsOf(table, WIZARD)).toEqual([]);
        await table.goesOn();
      });
    });

    it("Preserve Life", async () => {
      const battle = createdBattle([CLERIC, WIZARD], {
        currentHp: { wizard: 10 },
      });
      await Table.play(surface, battle, async (table) => {
        const healed = await table.act(casts("Preserve Life"), [heals(WIZARD)]);
        isResolved(healed);
        expect(hitPointsOf(healed, WIZARD)).toBe(15);
        await table.goesOn();
      });
    });
  },
);

// The ChatGPT surface starts the act without this question.
it("a creature that a Monk 10 carries, on the regular surface", async () => {
  const battle = createdBattle([MONK, WIZARD]);
  await Table.play("regular", battle, async (table) => {
    const questions: Json[] = [];
    const step = await table.act(
      ({ summary }) => summary.includes("the Disengage and Dash actions"),
      [
        noting(questions),
        choosesAsAsked(WIZARD, { idField: "carriedCreatureId" }),
      ],
    );
    isResolved(step);
    expect(questions).toHaveLength(1);
    await table.goesOn();
  });
});
