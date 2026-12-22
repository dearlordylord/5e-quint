import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { expect } from "vitest";
import type { ObserverSightSpatialFacts } from "./battle-reducer/observer-sight.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
} from "./battle-runtime.test-support.ts";
import { at, LIT } from "./creature-sight-cases.test-support.ts";
import {
  resolveBattleSubject,
  type BattleFrightenedSourceApproachFact,
  type BattleFill,
  type BattleResolutionResult,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
  type BattleTargetSpatialFact,
  type CombatantId,
} from "./index.ts";

export const NEEDS_APPROACH_FACTS =
  "A Frightened creature's movement takes exactly one frightenedSourceApproaches fact for each source of its condition, for the whole route.";
export const MOVES_CLOSER =
  "A Frightened creature can't willingly move closer to the source of its condition.";

/** The battle with one creature Frightened of each of the others. */
export function frightenedState(
  state: BattleState,
  frightenedId: CombatantId,
  ...sourceIds: readonly CombatantId[]
): BattleState {
  return sourceIds.reduce(
    (current, sourceCombatantId) =>
      battleStateWithAllocatedEffectForTest({
        state: current,
        ownerId: frightenedId,
        effect: {
          kind: "condition",
          sourceProcedureRef: battleProcedureExecutionRefForTest(
            `fear-of-${sourceCombatantId}`,
          ),
          sourceCombatantId,
          conditions: ["frightened"],
          end: { kind: "expiry" },
          turnStartDamage: null,
          expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(60) },
          turnRestriction: null,
          speed: null,
        },
      }),
    state,
  );
}

export function frightenedOf(
  session: BattleRuntimeSession,
  frightenedId: CombatantId,
  ...sourceIds: readonly CombatantId[]
): BattleRuntimeSession {
  return battleRuntimeSessionForTest({
    ...session,
    state: frightenedState(session.state, frightenedId, ...sourceIds),
  });
}

/** The table's sight from a Frightened creature to a source of its fear. */
export function fear(
  observerId: CombatantId,
  sourceId: CombatantId,
  sightFacts: ObserverSightSpatialFacts,
): Extract<
  BattleTargetSpatialFact,
  { readonly kind: "frightenedSourceSight" }
> {
  return { kind: "frightenedSourceSight", observerId, sourceId, sightFacts };
}

type MovementFill = Extract<BattleFill, { readonly kind: "movement" }>;

/** The move with the table's word on whether it comes closer to each source. */
export function withApproaches(
  fill: MovementFill,
  ...frightenedSourceApproaches: readonly BattleFrightenedSourceApproachFact[]
): MovementFill {
  return { ...fill, value: { ...fill.value, frightenedSourceApproaches } };
}

/**
 * Checks one route to a creature's own movement, given fills that complete the
 * move while the mover fears nothing: once it is Frightened, the movement hole
 * names the source, and a route needs the table's word and can't come closer.
 */
export function expectRouteKeepsFromFrightenedSource(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly moverId: CombatantId;
  readonly sourceId: CombatantId;
}): void {
  const { subject, moverId, sourceId } = input;
  const moveIndex = input.fills.findIndex((fill) => fill.kind === "movement");
  if (moveIndex === -1) throw new Error("Expected a movement among the fills.");
  const fearless = resolveBattleSubject({
    state: input.state,
    subject,
    fills: input.fills,
  });
  const state = frightenedState(input.state, moverId, sourceId);
  const fills = input.fills.map((fill) =>
    withSourceOutOfSight(fill, moverId, sourceId),
  );
  const resolveWith = (
    answer: (fill: MovementFill) => MovementFill,
  ): BattleResolutionResult =>
    resolveBattleSubject({
      state,
      subject,
      fills: fills.map((fill) =>
        fill.kind === "movement" ? answer(fill) : fill,
      ),
    });
  const asked = resolveBattleSubject({
    state,
    subject,
    fills: fills.slice(0, moveIndex),
  });
  expect(asked).toMatchObject({
    tag: "needsHoles",
    frontier: {
      kind: "holes",
      holes: [
        { kind: "movement", actorId: moverId, frightenedSourceIds: [sourceId] },
      ],
    },
  });
  expect(resolveWith((fill) => fill)).toMatchObject({
    tag: "invalid",
    message: NEEDS_APPROACH_FACTS,
  });
  expect(
    resolveWith((fill) =>
      withApproaches(fill, { sourceId, movesCloser: true }),
    ),
  ).toMatchObject({ tag: "invalid", message: MOVES_CLOSER });
  // The answered route goes as far as it did without the fear.
  expect(fearless.tag).not.toBe("invalid");
  expect(
    progressOf(
      resolveWith((fill) =>
        withApproaches(fill, { sourceId, movesCloser: false }),
      ),
      moverId,
    ),
  ).toEqual(progressOf(fearless, moverId));
}

/** How far a resolution came: its tag, what it asks next and the mover's use. */
function progressOf(result: BattleResolutionResult, moverId: CombatantId) {
  const mover =
    result.tag === "invalid" ? undefined : result.state.combatants.get(moverId);
  return {
    tag: result.tag,
    asks:
      result.tag === "needsHoles" && result.frontier.kind === "holes"
        ? result.frontier.holes.map((hole) => hole.kind)
        : [],
    movementSpentFeet: mover?.movementSpentFeet,
    reactionAvailable: mover?.reactionAvailable,
  };
}

/** Keeps the fear out of an attack that comes before the move. */
export function withSourceOutOfSight(
  fill: BattleFill,
  moverId: CombatantId,
  sourceId: CombatantId,
): BattleFill {
  return fill.kind === "targetChoice"
    ? {
        ...fill,
        spatialFacts: [
          ...(fill.spatialFacts ?? []),
          fear(moverId, sourceId, at(5, { ...LIT, hasSightLine: false })),
        ],
      }
    : fill;
}
