// KERNEL-COVERAGE: runtime-owner BATTLE.CONDITION.FRIGHTENED_SOURCE
import { canonicalStructuralKey } from "@dnd/shared/structural-value";
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.CONDITION_ROLL_MODE BATTLE.PERCEPTION.OBSERVER_SIGHT
// RAW: rules-glossary.md, Frightened: Disadvantage while the source is within
// line of sight. Blinded and Invisible do not themselves break line of sight.
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import type {
  BattleFill,
  BattleFrightenedSourceSightHole,
  BattleFrightenedSourceSightWitness,
  BattleObserverSenses,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import { givesCondition } from "../active-effect/condition-ledger.ts";
import { awayFromBattlefieldPlace } from "./away-from-battlefield.ts";
import { combatantConditions } from "./combatant-conditions.ts";
import { combatantStateSenses } from "./observer-senses.ts";
import {
  gatherObserverFacts,
  resolveObserverLineOfSight,
  seesIntoEtherealPlane,
} from "./observer-sight.ts";
import { subjectContinuationPhaseFor } from "./subject-continuation-phase.ts";

export function frightenedSourceIds(
  state: BattleState,
  rollerId: CombatantId,
): readonly CombatantId[] {
  const roller = state.combatants.get(rollerId);
  if (
    roller === undefined ||
    !hasCondition(combatantConditions(state, roller), "frightened")
  )
    return [];
  return [
    ...new Set(
      roller.activeEffects.flatMap((effect) =>
        effect.kind === "condition" &&
        givesCondition(effect, "frightened") &&
        state.combatants.has(effect.sourceCombatantId)
          ? [effect.sourceCombatantId]
          : [],
      ),
    ),
  ];
}

/** The sources of fear the table is asked about, before one of its rolls. */
export function frightenedSourceIdsToSight(
  state: BattleState,
  rollerId: CombatantId,
): readonly CombatantId[] {
  return frightenedSourceIds(state, rollerId).filter((sourceId) =>
    canBeWithinLineOfSight(state, rollerId, sourceId),
  );
}

/**
 * Whether a creature can have line of sight to another at all, which the table
 * then settles. One that isn't on the battlefield is out of everyone's, except
 * that a creature that sees the Ethereal Plane may see it there.
 */
export function canBeWithinLineOfSight(
  state: BattleState,
  observerId: CombatantId,
  seenId: CombatantId,
): boolean {
  const observer = state.combatants.get(observerId);
  const seen = state.combatants.get(seenId);
  if (observer === undefined || seen === undefined) return false;
  const place = awayFromBattlefieldPlace(state, seen);
  return (
    place === null ||
    (place === "etherealPlane" &&
      seesIntoEtherealPlane(
        gatherObserverFacts(
          state,
          observer,
          combatantStateSenses(state, observer),
        ),
      ))
  );
}

export function frightenedSourceSightHole(
  input: Omit<
    BattleFrightenedSourceSightHole,
    "kind" | "holeId" | "holeInstanceKey" | "label"
  >,
): BattleFrightenedSourceSightHole {
  const key = JSON.stringify([
    "frightened-source-sight",
    input.rollerId,
    input.rollHoleId,
    input.rollHoleInstanceKey,
    input.sourceIds,
  ]);
  return {
    ...input,
    kind: "frightenedSourceSight",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label:
      "Line of sight from this roller to each source of fear before the roll",
  };
}

export function resolveFrightenedSourceSight(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly hole: BattleFrightenedSourceSightHole;
  readonly fill: Extract<
    BattleFill,
    { readonly kind: "frightenedSourceSight" }
  >;
  readonly battleObserverSenses?: BattleObserverSenses;
}):
  | { readonly tag: "invalid"; readonly message: string }
  | {
      readonly tag: "resolved";
      readonly state: BattleState;
      readonly witness: BattleFrightenedSourceSightWitness;
    } {
  const { state, hole, fill } = input;
  if (fill.holeId !== hole.holeId)
    return {
      tag: "invalid",
      message: "Source-of-fear sight answer is not for the current roll.",
    };
  const facts = fill.value.sourceFacts;
  if (!factsNameEverySource(facts, hole.sourceIds))
    return {
      tag: "invalid",
      message:
        "Source-of-fear sight facts must name each current source exactly once.",
    };
  const roller = state.combatants.get(hole.rollerId);
  const senses =
    input.battleObserverSenses?.(state, hole.rollerId) ??
    (roller === undefined ? [] : combatantStateSenses(state, roller));
  const witness: BattleFrightenedSourceSightWitness = {
    sourceFacts: facts.map((fact) => ({
      sourceId: fact.sourceId,
      spatial: { ...fact.spatial },
    })),
    rollerId: hole.rollerId,
    rollHoleId: hole.rollHoleId,
    rollHoleInstanceKey: hole.rollHoleInstanceKey,
    sourceIds: hole.sourceIds,
    withinLineOfSight: facts.some(
      ({ spatial }) =>
        resolveObserverLineOfSight({ senses, spatial }).tag ===
        "withinLineOfSight",
    ),
  };
  const phase = subjectContinuationPhaseFor(state, input.subject);
  return {
    tag: "resolved",
    witness,
    state: {
      ...state,
      subjectResolutionPhase: {
        ...phase,
        acceptedFrightenedSourceSight: [
          ...(phase.acceptedFrightenedSourceSight ?? []),
          witness,
        ],
      },
    },
  };
}

/** Table facts must name the current sources without omissions or duplicates. */
function factsNameEverySource(
  facts: BattleFrightenedSourceSightWitness["sourceFacts"],
  sourceIds: readonly CombatantId[],
): boolean {
  return (
    facts.length === sourceIds.length &&
    new Set(facts.map((fact) => fact.sourceId)).size === facts.length &&
    facts.every((fact) => sourceIds.includes(fact.sourceId))
  );
}

/** Only the current subject's most recently qualified roll can supply this source. */
export function frightenedRollHasDisadvantage(
  state: BattleState,
  rollerId: CombatantId,
  rollHoleId: BattleFrightenedSourceSightWitness["rollHoleId"],
): boolean {
  const sources = frightenedSourceIdsToSight(state, rollerId);
  if (
    sources.length === 0 ||
    state.subjectResolutionPhase.kind !== "subjectContinuation"
  )
    return false;
  const witness = state.subjectResolutionPhase.acceptedFrightenedSourceSight
    ?.slice()
    .reverse()
    .find(
      (w) =>
        w.rollerId === rollerId &&
        w.rollHoleId === rollHoleId &&
        w.sourceIds.length === sources.length &&
        w.sourceIds.every((id) => sources.includes(id)),
    );
  return witness?.withinLineOfSight === true;
}

/** A replay may repeat the accepted answer but cannot replace its table facts. */
export function frightenedSourceSightAnswerMatches(
  witness: BattleFrightenedSourceSightWitness,
  fill: Extract<BattleFill, { readonly kind: "frightenedSourceSight" }>,
): boolean {
  const facts = fill.value.sourceFacts;
  return (
    facts.length === witness.sourceFacts.length &&
    new Set(facts.map((fact) => fact.sourceId)).size === facts.length &&
    facts.every((fact) =>
      witness.sourceFacts.some(
        (accepted) =>
          accepted.sourceId === fact.sourceId &&
          canonicalStructuralKey(accepted.spatial) ===
            canonicalStructuralKey(fact.spatial),
      ),
    )
  );
}
