// .references/srd-5.2.1/classes.md:5224 (Heightened Focus, Step of the Wind):
// "When you expend a Focus Point to use Step of the Wind, you can choose a
// willing creature within 5 feet of yourself that is Large or smaller. You move
// the creature with you until the end of your turn."
// A Monk 10 made by character creation takes the step alone, makes an
// Opportunity Attack when the Ogre walks away, and on its next turn takes the
// step with the Wizard. "Can" makes carrying a choice, so both tool surfaces ask
// it, and declining is an answer.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { combatantId } from "@dnd/battle-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import {
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { monkLevelPathScenario } from "../../character-creation-runtime/src/monk-level-path-scenario.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { CARRIED_CREATURE_INSTRUCTION } from "./battle-table-fact-instructions.ts";
import {
  choosesAsAsked,
  createdBattle,
} from "./chosen-target-battle.test-support.ts";
import {
  declines,
  hits,
  keepsListedOrder,
  noting,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { battleOf } from "./damage-reaction-battle.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Json,
  OGRE,
  SURFACES,
  Table,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import { refuses } from "./impossible-spell-battle.test-support.ts";

const MONK = "monk";
const WIZARD = "wizard";
const CARRY = "Carry a willing creature with Step of the Wind";

/** The Monk 10 alone against a Frost Giant, which is Huge. */
const monkAndFrostGiant = () =>
  battleOf({
    battleIdText: "battle:nobody-to-carry",
    characters: [
      characterSheet({
        characterIdText: "character:monk",
        combatantId: combatantId(MONK),
        build: createClassLevelPathBuild(
          monkLevelPathScenario,
          unitLibrary,
          10,
        ),
        initiative: 20,
        unitLibrary,
      }),
    ],
    monsters: [
      monsterBattleInput(
        combatantId("frost-giant"),
        1,
        srdStatBlock(statBlockId("stat_block_frost_giant")),
      ),
    ],
  });

const stepsOfTheWind = ({ summary }: { readonly summary: string }) =>
  summary.includes("the Disengage and Dash actions");

/** The Monk's answer to whether it carries somebody. */
const carries =
  (value: string): Answer =>
  (hole) =>
    hole.kind === "unitFeatureDecision" && hole.label === CARRY
      ? { value }
      : undefined;

/** The carried creature, chosen without the fact that it is willing and near. */
const carriesWithoutFact =
  (targetId: string): Answer =>
  (hole) =>
    hole.kind === "targetChoice" ? { value: targetId } : undefined;

const ReactorsSchema = Schema.Struct({
  opportunityAttackReactors: Schema.Array(
    Schema.Struct({
      reactorId: Schema.String,
      reachesFeet: Schema.Array(Schema.Number),
    }),
  ),
});

/** Walks 10 feet away from the Monk, leaving each of the Monk's reaches. */
const walksAway: Answer = (hole) =>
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
          provokedOpportunityAttacks: Schema.decodeUnknownSync(ReactorsSchema)(
            hole,
          )
            .opportunityAttackReactors.filter(
              ({ reactorId }) => reactorId === MONK,
            )
            .flatMap(({ reactorId, reachesFeet }) =>
              reachesFeet.map((distanceFeet) => ({ reactorId, distanceFeet })),
            ),
        },
      }
    : undefined;

const OriginSchema = Schema.Struct({
  execution: Schema.Struct({
    procedureBindings: Schema.Array(
      Schema.Struct({
        procedure: Schema.Struct({
          source: Schema.optional(
            Schema.Struct({ resourcePoolRef: Schema.optional(Schema.String) }),
          ),
          execution: Schema.optional(
            Schema.Union([
              Schema.String,
              Schema.Struct({ kind: Schema.String }),
            ]),
          ),
        }),
      }),
    ),
  }),
  resources: Schema.Array(
    Schema.Struct({
      resourcePoolRef: Schema.String,
      usesRemaining: Schema.optional(Schema.Number),
    }),
  ),
});

const CombatantsSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              origin: Schema.Unknown,
            }),
          ),
        }),
      }),
    }),
  }),
});

/** The Focus Points the Monk has left. */
async function focusPoints(table: Table): Promise<number | undefined> {
  const { json } = await table.call("read_battle_state", {});
  const monk = Schema.decodeUnknownSync(CombatantsSchema)(
    json,
  ).operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === MONK,
  );
  const { execution, resources } = Schema.decodeUnknownSync(OriginSchema)(
    monk?.origin,
  );
  const pool = execution.procedureBindings.find(
    ({ procedure: { execution } }) =>
      typeof execution === "object" &&
      execution.kind === "monkFocusBattleOptions",
  )?.procedure.source?.resourcePoolRef;
  return resources.find(({ resourcePoolRef }) => resourcePoolRef === pool)
    ?.usesRemaining;
}

const CarriedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          turn: Schema.Struct({
            heightenedStepOfTheWindCarriedCreatures: Schema.Array(
              Schema.Struct({
                carrierId: Schema.String,
                carriedCreatureId: Schema.String,
              }),
            ),
          }),
        }),
      }),
    }),
  }),
});

/** The creatures the Monk moves with it this turn. */
async function carriedCreatures(table: Table) {
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(CarriedSchema)(
    json,
  ).operation.result.envelope.checkpoint.turn.heightenedStepOfTheWindCarriedCreatures.map(
    ({ carrierId, carriedCreatureId }) => ({ carrierId, carriedCreatureId }),
  );
}

/** Once "use" is said, nobody turns out to be near enough. */
const findsNobody: Answer = (hole) =>
  hole.kind === "targetChoice" && hole.acceptsDecline === true
    ? { kind: "unitFeatureDecision", value: "decline" }
    : undefined;

const CarriedHoleSchema = Schema.Struct({ carriedCreature: JsonSchema });

/** Walks 30 feet with the creature that the movement question names. */
const walksWithTheCarried: Answer = (hole) =>
  hole.kind === "movement"
    ? {
        value: {
          speedKind: "walk",
          path: [
            {
              distanceFeet: 30,
              activity: "ordinary",
              difficultTerrain: "none",
              movesCloserThroughDirectionalArea: false,
              draggedGrappledTargetIds: [],
            },
          ],
          provokedOpportunityAttacks: [],
          carriedCreaturePlacement: {
            ...Schema.decodeUnknownSync(CarriedHoleSchema)(hole)
              .carriedCreature,
            destinationId: "beside-the-monk",
            areaCrossing: "none",
          },
        },
      }
    : undefined;

const ReadyWalksSchema = Schema.Struct({
  chatGptBattleOperations: Schema.Struct({
    movementInputs: Schema.Array(Schema.Unknown),
    inputs: Schema.Tuple([
      Schema.Struct({ instructions: Schema.Array(Schema.String) }),
    ]),
  }),
});

/** Opens the Monk's Move, and gives what the ChatGPT tools say about it. */
async function opensMove(table: Table) {
  const move = (await table.acts()).find(({ label }) => label === "Move");
  const [ready] = move?.readyCalls ?? [];
  const { json } = await table.call(ready?.tool ?? "", ready?.arguments ?? {});
  return Schema.decodeUnknownSync(ReadyWalksSchema)(json)
    .chatGptBattleOperations;
}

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
}

describe.each(SURFACES)("Step of the Wind on the %s surface", (surface) => {
  it.each(["alongVerticalSurface", "acrossLiquid"] as const)(
    "carries the willing Wizard on the offered Acrobatic Movement route %s through end_battle",
    async (path) => {
      await Table.play(
        surface,
        createdBattle([MONK, WIZARD]),
        async (table) => {
          await table.act(stepsOfTheWind, [
            carries("use"),
            choosesAsAsked(WIZARD, { idField: "carriedCreatureId" }),
          ]);
          const route: Answer = (hole) => {
            if (hole.kind !== "movement") return undefined;
            const requests = Schema.decodeUnknownSync(
              Schema.Struct({ factRequests: Schema.Array(JsonSchema) }),
            )(hole).factRequests;
            expect(requests).toContainEqual({
              kind: "acrobaticMovement",
              paths: ["alongVerticalSurface", "acrossLiquid"],
            });
            const walked = walksWithTheCarried(hole);
            const value = Schema.decodeUnknownSync(
              Schema.Struct({ value: JsonSchema }),
            )(walked).value;
            return {
              value: {
                ...value,
                acrobaticMovement: {
                  kind: "acrobaticMovement",
                  paths: [path],
                  withoutFallingDuringMovement: true,
                },
              },
            };
          };
          const leavesTheWizardBehind: Answer = (hole) => {
            const answer = route(hole);
            if (answer === undefined) return undefined;
            const { carriedCreaturePlacement: _placement, ...value } =
              Schema.decodeUnknownSync(Schema.Struct({ value: JsonSchema }))(
                answer,
              ).value;
            return { value };
          };
          await refuses(
            table,
            table.act(({ label }) => label === "Move", [leavesTheWizardBehind]),
            "requires the active carried creature's destination and area crossing evidence",
            "movement",
          );
          await cancelsAct(table);
          const moved = await table.act(
            ({ label }) => label === "Move",
            [route],
          );
          expect(moved.operation.result.result?.tag).toBe("resolved");
          expect(await carriedCreatures(table)).toEqual([
            { carrierId: MONK, carriedCreatureId: WIZARD },
          ]);
          expect(await focusPoints(table)).toBe(9);
          await table.endTurn();
          expect(await carriedCreatures(table)).toEqual([]);
          const ended = await table.call("end_battle", {});
          expect(ended.refused, ended.text).toBe(false);
        },
      );
    },
    180_000,
  );

  it("asks whom the Monk carries: nobody, then the Wizard, with an Opportunity Attack between", async () => {
    await Table.play(surface, createdBattle([MONK, WIZARD]), async (table) => {
      // Wrong answers: a word no decision offers, another feature's choice,
      // and a creature without the table's fact that it is willing and within
      // 5 feet.
      await refuses(
        table,
        table.act(stepsOfTheWind, [carries("maybe")]),
        "expects valid arguments",
        "unitFeatureDecision",
      );
      const asked = await table.played("read_battle_state", {});
      await refuses(
        table,
        table.settle(asked, [carries("push")]),
        "Step of the Wind's carry decision takes",
        "unitFeatureDecision",
      );
      await refuses(
        table,
        table.settle(asked, [carries("use"), carriesWithoutFact(WIZARD)]),
        "requires a table fact that the carried creature is willing and within 5 feet",
        "targetChoice",
      );
      expect(await focusPoints(table)).toBe(10);
      await cancelsAct(table);
      expect(await focusPoints(table)).toBe(10);

      // The step alone.
      const alone: Json[] = [];
      const stepped = await table.act(stepsOfTheWind, [
        noting(alone),
        carries("decline"),
      ]);
      expect(stepped.operation.result.result?.tag).toBe("resolved");
      expect(alone.map(({ kind }) => kind)).toEqual(["unitFeatureDecision"]);
      expect(await focusPoints(table)).toBe(9);
      expect(await carriedCreatures(table)).toEqual([]);
      await table.endTurn();
      await table.endTurn();

      // The Ogre walks away from the Monk, who strikes it as it goes.
      const ogreHp = hitPointsOf(
        await table.played("read_battle_state", {}),
        OGRE,
      );
      const provoked = await table.act(
        ({ label }) => label === "Move",
        [walksAway],
      );
      const struck = await table.react(provoked, "opportunityAttack", [
        hits,
        keepsListedOrder,
        rollsTwos,
        declines,
      ]);
      expect(hitPointsOf(struck, OGRE)).toBeLessThan(Number(ogreHp));
      await table.endTurn();

      // The step with the Wizard, who is willing and within 5 feet.
      const carried: Json[] = [];
      const together = await table.act(stepsOfTheWind, [
        noting(carried),
        carries("use"),
        choosesAsAsked(WIZARD, { idField: "carriedCreatureId" }),
      ]);
      expect(together.operation.result.result?.tag).toBe("resolved");
      expect(carried.map(({ kind }) => kind)).toEqual([
        "unitFeatureDecision",
        "targetChoice",
      ]);
      expect(await focusPoints(table)).toBe(8);
      expect(await carriedCreatures(table)).toEqual([
        { carrierId: MONK, carriedCreatureId: WIZARD },
      ]);

      // The Monk walks, and the Wizard goes with it. No ready walk leaves the
      // Wizard behind, because the engine would refuse it.
      if (surface === "chatgpt") {
        const { movementInputs, inputs } = await opensMove(table);
        expect(movementInputs).toEqual([]);
        expect(inputs[0].instructions).toContain(CARRIED_CREATURE_INSTRUCTION);
        await cancelsAct(table);
      }
      const walked = await table.act(
        ({ label }) => label === "Move",
        [walksWithTheCarried],
      );
      expect(walked.operation.result.result?.tag).toBe("resolved");
      await table.goesOn();
    });
  }, 180_000);

  it("takes the step alone when nobody turns out to be near", async () => {
    await Table.play(surface, createdBattle([MONK, WIZARD]), async (table) => {
      const stepped = await table.act(stepsOfTheWind, [
        carries("use"),
        findsNobody,
      ]);
      expect(stepped.operation.result.result?.tag).toBe("resolved");
      expect(await focusPoints(table)).toBe(9);
      expect(await carriedCreatures(table)).toEqual([]);
      await table.goesOn();
    });
  }, 180_000);

  it("asks nothing when every other creature is Huge", async () => {
    await Table.play(surface, monkAndFrostGiant(), async (table) => {
      const stepped = await table.act(stepsOfTheWind, []);
      expect(stepped.operation.result.result?.tag).toBe("resolved");
      expect(await focusPoints(table)).toBe(9);
      await table.goesOn();
    });
  }, 180_000);
});
