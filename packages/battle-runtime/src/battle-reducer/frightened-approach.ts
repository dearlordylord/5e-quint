// KERNEL-COVERAGE: runtime-owner BATTLE.CONDITION.FRIGHTENED_SOURCE
// Whether a Frightened creature's own movement brings it closer to a source of
// its fear. RAW anchor (SRD 5.2.1, rules-glossary.md, "Frightened"): "You can't
// willingly move closer to the source of fear." The rule has no line of sight,
// and movement that others force on the creature isn't its own.
import { isReadonlyArrayNonEmpty } from "effect/Array";
import type {
  BattleFrightenedSourceApproachFact,
  BattleMovementHole,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { frightenedSourceIds } from "./frightened-line-of-sight.ts";

/**
 * What a movement still has to settle about its mover's fear. A route that a
 * rule already sends away from `fleesFromId` needs no fact about that creature.
 * "answered" is a route whose facts were read before: an interrupted one that
 * replays as it was admitted, or one segment of a longer route.
 */
export type FrightenedRouteLimit =
  | { readonly kind: "check"; readonly fleesFromId?: CombatantId }
  | { readonly kind: "answered" };

function unplacedFrightenedSourceIds(
  state: BattleState,
  moverId: CombatantId,
  fleesFromId: CombatantId | undefined,
): readonly CombatantId[] {
  return frightenedSourceIds(state, moverId).filter(
    (sourceId) => sourceId !== fleesFromId,
  );
}

/**
 * What a movement hole tells the table about the mover's fear. A creature it
 * already runs away from (`fleesFromId`) isn't asked about.
 */
export function frightenedSourceIdsField(
  state: BattleState,
  moverId: CombatantId,
  fleesFromId?: CombatantId,
): Pick<BattleMovementHole, "frightenedSourceIds"> {
  const sourceIds = unplacedFrightenedSourceIds(state, moverId, fleesFromId);
  return isReadonlyArrayNonEmpty(sourceIds)
    ? { frightenedSourceIds: sourceIds }
    : {};
}

/**
 * Why the table's route is one the Frightened mover can't take, or null. A
 * source the table says nothing about is unknown, not kept away from.
 */
export function frightenedSourceApproachIssue(input: {
  readonly state: BattleState;
  readonly moverId: CombatantId;
  readonly facts: readonly BattleFrightenedSourceApproachFact[] | undefined;
  readonly fleesFromId: CombatantId | undefined;
}): string | null {
  const facts = input.facts ?? [];
  const sourceIds = unplacedFrightenedSourceIds(
    input.state,
    input.moverId,
    input.fleesFromId,
  );
  const answers = sourceIds.map((sourceId) =>
    facts.filter((fact) => fact.sourceId === sourceId),
  );
  if (answers.some((given) => given.length !== 1)) {
    return "A Frightened creature's movement takes exactly one frightenedSourceApproaches fact for each source of its condition, for the whole route.";
  }
  return answers.flat().some((fact) => fact.movesCloser)
    ? "A Frightened creature can't willingly move closer to the source of its condition."
    : null;
}
