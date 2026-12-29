// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-movement-cost-area
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.MOVEMENT_COST_AREA
//
// Plays Plant Growth and walks through it in production battles. The rules stand
// in spell-movement-cost-area.qnt, and battle-runtime-movement-cost-area.mbt.qnt
// says what is left out.
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { describe, expect, it } from "vitest";
import {
  askedHole,
  commandAct,
  tryAnswer,
  turnEnded,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintField,
  quintStateRecord,
  stateCheck,
  stringLiteralField,
  stringLiteralValue,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  asksToMove,
  brambleId,
  feetSpent,
  overgrows,
  plantGrowthBattle,
  thicketId,
  walkFill,
  type Walk,
} from "./movement-cost-area.test-support.ts";
import { spellCasterId } from "./unit-profile-admission.test-support.ts";

const MAX_STEPS = 20;
const CREATURES = ["druid", "ranger"] as const;
const AREAS = ["thicket", "brambles"] as const;
const AREA_IDS = { thicket: thicketId, brambles: brambleId } as const;

const driverSchema = {
  init: {},
  doPlantGrowth: { name: mbtPickSchemas.stringLiteral(...AREAS) },
  doWalk: {
    feet: mbtPickSchemas.int,
    difficultTerrain: mbtPickSchemas.bool,
    thicketFeet: mbtPickSchemas.int,
    bramblesFeet: mbtPickSchemas.int,
  },
  doEndTurn: {},
} as const;

type TriedWalk = {
  readonly taken: boolean;
  readonly play: BattlePlay;
};

/** A creature without movement left isn't offered a walk at all. */
function triesWalk(play: BattlePlay, walk: Walk): TriedWalk {
  if (commandAct(play, "move") === undefined) return { taken: false, play };
  const asking = asksToMove(play);
  const answer = tryAnswer(
    asking,
    walkFill(askedHole(asking, "movement"), walk),
  );
  return answer.tag === "accepted"
    ? { taken: true, play: answer.play }
    : { taken: false, play };
}

function createMovementCostAreaDriver() {
  return defineDriver(driverSchema, () => {
    let play = plantGrowthBattle();
    let walkTaken = true;
    return {
      init: () => {
        play = plantGrowthBattle();
        walkTaken = true;
      },
      doPlantGrowth: ({ name }) => {
        play = overgrows(play, AREA_IDS[name]);
      },
      doWalk: ({ feet, difficultTerrain, thicketFeet, bramblesFeet }) => {
        const inside = [
          [thicketId, thicketFeet],
          [brambleId, bramblesFeet],
        ] as const;
        // The question asks for the feet inside once an area is there.
        const asked = play.session.state.movementCostAreas.length > 0;
        const tried = triesWalk(play, {
          path: [
            {
              distanceFeet: feet,
              difficultTerrain: difficultTerrain ? "tableTerrain" : "none",
            },
          ],
          inside: inside.filter(([, areaFeet]) => asked && areaFeet > 0),
        });
        play = tried.play;
        walkTaken = tried.taken;
      },
      doEndTurn: () => {
        play = turnEnded(play);
      },
      getState: () => projection(play, walkTaken),
    };
  });
}

type Projection = {
  /** Each area's price of a foot, in the order of `AREAS`; null without the area. */
  readonly feetPerFoot: readonly (number | null)[];
  readonly acting: (typeof CREATURES)[number];
  readonly spentFeet: number;
  readonly walkTaken: boolean;
};

function projection(play: BattlePlay, walkTaken: boolean): Projection {
  const { state } = play.session;
  return {
    feetPerFoot: AREAS.map(
      (name) =>
        state.movementCostAreas.find(({ areaId }) => areaId === AREA_IDS[name])
          ?.feetPerFoot ?? null,
    ),
    acting: currentActorId(state) === spellCasterId ? "druid" : "ranger",
    spentFeet: feetSpent(play),
    walkTaken,
  };
}

function quintProjection(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  const areas = quintField(state, "qAreas");
  if (!(areas instanceof Map)) throw new Error("Expected the areas.");
  const feetPerFoot = new Map(
    [...areas].map(([name, feet]) => [
      stringLiteralValue(name, "area", AREAS),
      numberFromQuintInt(feet, "qAreas"),
    ]),
  );
  return {
    feetPerFoot: AREAS.map((name) => feetPerFoot.get(name) ?? null),
    acting: stringLiteralField(state, "qActing", CREATURES),
    spentFeet: numberFromQuintInt(
      quintField(state, "qSpentFeet"),
      "qSpentFeet",
    ),
    walkTaken: booleanField(state, "qWalkTaken"),
  };
}

describe("movement cost area focused MBT", () => {
  it(
    "matches production battles against bounded random MBT traces",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-movement-cost-area.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createMovementCostAreaDriver(),
        maxSteps: MAX_STEPS,
        stateCheck: stateCheck(quintProjection, (spec, runtime) => {
          expect(runtime).toEqual(spec);
          return true;
        }),
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
