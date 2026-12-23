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
  _observerId: CombatantId,
  sourceId: CombatantId,
  sightFacts: ObserverSightSpatialFacts,
) {
  return { sourceId, spatial: sightFacts };
}
/** Explicit source observations for rolls preceding a movement fixture. */
export function resolveWithFearOutOfSightForTest(
  input: Parameters<typeof resolveBattleSubject>[0],
): BattleResolutionResult {
  const fills: BattleFill[] = [];
  let state = input.state;
  const answerCurrentSight = (): BattleResolutionResult => {
    let result = resolveBattleSubject({ ...input, state, fills });
    let answeredSight = false;
    while (result.tag === "needsHoles" && result.frontier.kind === "holes") {
      const hole = result.frontier.holes.find(
        (h) => h.kind === "frightenedSourceSight",
      );
      if (hole === undefined || hole.kind !== "frightenedSourceSight") break;
      answeredSight = true;
      fills.push({
        kind: "frightenedSourceSight",
        holeId: hole.holeId,
        value: {
          sourceFacts: hole.sourceIds.map((sourceId) => ({
            sourceId,
            spatial: at(5, { ...LIT, hasSightLine: false }),
          })),
        },
      });
      result = resolveBattleSubject({ ...input, state, fills });
    }
    // Retain the exact-roll witness just accepted, but do not advance to a
    // generic later frontier that can already contain committed spell costs.
    if (answeredSight && result.tag !== "invalid") state = result.state;
    return result;
  };
  // These fixtures start with Fear already present. Answer each roll's sight
  // before submitting that roll or its later outcome uses.
  for (const fill of input.fills) {
    answerCurrentSight();
    fills.push(fill);
  }
  return answerCurrentSight();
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
  const fearless = resolveWithFearOutOfSightForTest({
    state: input.state,
    subject,
    fills: input.fills,
  });
  const state = frightenedState(input.state, moverId, sourceId);
  const fills = input.fills;
  const resolveWith = (
    answer: (fill: MovementFill) => MovementFill,
  ): BattleResolutionResult =>
    resolveWithFearOutOfSightForTest({
      state,
      subject,
      fills: fills.map((fill) =>
        fill.kind === "movement" ? answer(fill) : fill,
      ),
    });
  const asked = resolveWithFearOutOfSightForTest({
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
