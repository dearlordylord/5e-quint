// Battles in which a creature has to move, or a spell may attack, and how their
// table answers.
import { combatantId } from "@dnd/battle-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import {
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { bardLevelPathScenario } from "../../character-creation-runtime/src/bard-level-path-scenario.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { clericLevelPathScenario } from "../../character-creation-runtime/src/cleric-level-path-scenario.test-support.ts";
import { monkLevelPathScenario } from "../../character-creation-runtime/src/monk-level-path-scenario.test-support.ts";
import { rangerLevelPathScenario } from "../../character-creation-runtime/src/ranger-level-path-scenario.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import { battleOf } from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  CASTER,
  type Json,
} from "./damage-reaction-table.test-support.ts";

export const MONSTER = "monster";
export const SECOND_MONSTER = "second-monster";

/** The scenario with one of the spells gained at level 9 swapped for another. */
const learning = (
  scenario:
    | typeof bardLevelPathScenario
    | typeof rangerLevelPathScenario
    | typeof wizardLevelPathScenario,
  learned: string,
  insteadOf: string,
) => ({
  ...scenario,
  levels: {
    ...scenario.levels,
    9: {
      choices: scenario.levels[9].choices.map((choice) => ({
        ...choice,
        optionIds: choice.optionIds.map((id) =>
          id === insteadOf ? learned : id,
        ),
      })),
    },
  },
});

const CASTERS = {
  Cleric: clericLevelPathScenario,
  Bard: learning(bardLevelPathScenario, "dissonant_whispers", "major_image"),
  Wizard: learning(wizardLevelPathScenario, "cloudkill", "wall_of_force"),
  Jumper: learning(wizardLevelPathScenario, "jump", "wall_of_force"),
  Levitator: learning(wizardLevelPathScenario, "levitate", "wall_of_force"),
  "Wind caster": learning(
    wizardLevelPathScenario,
    "gust_of_wind",
    "wall_of_force",
  ),
  "Spike grower": learning(rangerLevelPathScenario, "spike_growth", "revivify"),
  Commander: learning(bardLevelPathScenario, "compulsion", "major_image"),
  Monk: monkLevelPathScenario,
};

type Monster = "ogre" | "ghoul" | "dire_wolf";

const casterAmong = (
  caster: keyof typeof CASTERS,
  monsters: readonly (readonly [Monster, initiative: number])[],
) =>
  battleOf({
    battleIdText: "battle:nowhere-to-go",
    characters: [
      characterSheet({
        characterIdText: "character:caster",
        combatantId: combatantId(CASTER),
        build: createClassLevelPathBuild(CASTERS[caster], unitLibrary, 9),
        initiative: 20,
        unitLibrary,
      }),
    ],
    monsters: monsters.map(([name, initiative], index) =>
      monsterBattleInput(
        combatantId(index === 0 ? MONSTER : SECOND_MONSTER),
        initiative,
        srdStatBlock(statBlockId(`stat_block_${name}`)),
      ),
    ),
  });

/** A caster of level 9, on its turn before those of one or two monsters. */
export const casterAgainst = (
  caster: keyof typeof CASTERS,
  ...monsters: readonly Monster[]
) =>
  casterAmong(
    caster,
    monsters.map((name, index) => [name, 10 - index] as const),
  );

/** The answer that the asked move or attack isn't taken. */
export const notTaken =
  (kind: "movement" | "targetChoice"): Answer =>
  (hole) =>
    hole.kind === kind ? { kind: "notTaken" } : undefined;

/** The table's route for a creature that has to move. */
export const goes =
  (distanceFeet: number, facts: Json = {}): Answer =>
  (hole) =>
    hole.kind === "movement"
      ? {
          value: {
            speedKind: "walk",
            path: [
              {
                distanceFeet,
                activity: "ordinary",
                difficultTerrain: "none",
                movesCloserThroughDirectionalArea: false,
                draggedGrappledTargetIds: [],
              },
            ],
            provokedOpportunityAttacks: [],
            ...facts,
          },
        }
      : undefined;

export const AWAY = {
  kind: "compelledFleeFastestAvailableRouteAwayFromSource",
};

const CompelledRouteSchema = Schema.Struct({
  compelledRoute: Schema.Struct({
    fact: Schema.Literals(["compelledFlee", "compelledApproach"]),
  }),
});

/**
 * The route that the question's order asks for, past the creatures it
 * provokes: away from the source, or to within 5 feet of it.
 */
export const followsOrder =
  (distanceFeet: number, provokedOpportunityAttacks: readonly Json[]): Answer =>
  (hole) => {
    if (hole.kind !== "movement") return undefined;
    const { fact } =
      Schema.decodeUnknownSync(CompelledRouteSchema)(hole).compelledRoute;
    return goes(distanceFeet, {
      provokedOpportunityAttacks,
      [fact]:
        fact === "compelledFlee"
          ? AWAY
          : {
              kind: "compelledApproachShortestDirectRouteTowardSource",
              movedWithinFiveFeetOfSource: true,
            },
    })(hole);
  };

const TargetListHoleSchema = Schema.Struct({
  spellTargetSpatialFactRequest: Schema.Struct({
    casterId: Schema.String,
    sourceProcedureRef: Schema.String,
  }),
});

/** Chooses the one target of a spell that asks for a list of them. */
export const touches =
  (targetId: string): Answer =>
  (hole) => {
    if (hole.kind !== "spellTargetList") return undefined;
    const { casterId, sourceProcedureRef } =
      Schema.decodeUnknownSync(TargetListHoleSchema)(
        hole,
      ).spellTargetSpatialFactRequest;
    const target = { casterId, targetId, sourceProcedureRef };
    return {
      value: { targetIds: [targetId] },
      spatialFacts: [
        { kind: "spellTarget", ...target },
        ...(hole.requiresKnownWillingTargets === true
          ? [{ kind: "spellTargetKnownWilling", ...target }]
          : []),
      ],
    };
  };

/** Gives the monster one of Command's orders, which it can't resist. */
export const orders =
  (order: "approach" | "flee"): Answer =>
  (hole) =>
    hole.kind === "compelledBehaviorOptionChoice"
      ? { value: order }
      : touches(MONSTER)(hole);

const RangeRequestSchema = Schema.Struct({
  targetSpatialFactRequest: Schema.Record(Schema.String, Schema.Unknown),
});

/** The Undead within range fails its save against Turn Undead. */
export const isTurned: Answer = (hole) =>
  hole.kind === "savingThrowOutcome"
    ? {
        value: {
          outcomes: [
            { targetId: MONSTER, succeeded: false, withoutRoll: true },
          ],
        },
        spatialFacts: [
          {
            ...Schema.decodeUnknownSync(RangeRequestSchema)(hole)
              .targetSpatialFactRequest,
            targetId: MONSTER,
          },
        ],
      }
    : undefined;

/** The frightened creature ends its turn in sight of its source, and makes no save. */
export const staysFrightened: Answer = (hole) =>
  hole.kind === "savingThrowOutcome"
    ? { value: { outcomes: [], lineOfSightToSource: "withinLineOfSight" } }
    : undefined;

/** The creature holds nothing that it could drop. */
export const holdsNothing: Answer = (hole) =>
  hole.kind === "heldObjectFacts"
    ? {
        value: {
          objectIds: [],
          ...(hole.countedThrownGear === undefined
            ? {}
            : { droppedThrownGear: [] }),
        },
      }
    : undefined;

/** Where the spectral force appears or moves to. */
export const placesForce =
  (positionId: string): Answer =>
  (hole) =>
    hole.kind === "spatialMeleeSpellAttackProxyPosition"
      ? {
          value:
            hole.mode === "cast"
              ? { mode: "cast", positionId, distanceFromCasterFeet: 60 }
              : { mode: "reposition", positionId, moveDistanceFeet: 20 },
        }
      : undefined;

/** The fog appears at a point that the table picks. */
export const placesFog: Answer = (hole) =>
  hole.kind === "spellAreaChoice"
    ? {
        value: {
          kind: "anchoredPointOriginSphereArea",
          areaId: "cloud",
          originAnchor: { kind: "tableSelectedPoint" },
        },
      }
    : undefined;

export const reportsWind =
  (kind: "strong" | "notStrong"): Answer =>
  (hole) =>
    hole.kind === "areaWindStrength" ? { value: { kind } } : undefined;
