// KERNEL-COVERAGE: runtime-owner BATTLE.PERCEPTION.OBSERVER_SIGHT
// Whether a choice of creature meets a rule that asks for sight. RAW anchors
// (SRD 5.2.1, classes.md): "Deflect Attacks", "a creature you can see within 5
// feet of yourself"; "Abjure Foes", "that you can see within 60 feet of
// yourself"; "Superior Hunter's Prey", "a different creature that you can see";
// "Bardic Inspiration", "another creature within 60 feet of yourself who can
// see or hear you"; and the Reactions in reaction-reduction-sight.ts. A choice
// is offered when some place the table could give would let the observer see the
// creature; the table's facts, given with the choice, settle it.
import { movementFeet, type MovementFeet } from "@dnd/shared/types";
import { Match } from "effect";
import type {
  BattleState,
  BattleTargetSightRequest,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { resolveCombatantSight } from "./observer-senses.ts";
import type {
  BattleObserverSenses,
  ObserverSightSpatialFacts,
} from "./observer-sight.ts";

/** A creature's place relative to itself: nothing comes between. */
const OWN_PLACE: ObserverSightSpatialFacts = {
  distanceFeet: movementFeet(0),
  cover: "none",
  hasSightLine: true,
  illumination: "brightLight",
};

type SightPair = {
  readonly state: BattleState;
  readonly observerId: CombatantId;
  readonly targetId: CombatantId;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
};

/** Whether the observer could see the creature, before the table places it. */
export type CreatureChoiceSight =
  | { readonly tag: "cannotSee" }
  /** The observer is the creature and sees itself: the table has nothing to answer. */
  | { readonly tag: "seesSelf" }
  | {
      readonly tag: "maySee";
      /** `required` when only the table's facts can settle it. */
      readonly sightFacts: "required" | "optional";
    };

export function creatureChoiceSight(pair: SightPair): CreatureChoiceSight {
  const isSelf = pair.observerId === pair.targetId;
  const sight = resolveCombatantSight({
    ...pair,
    spatial: isSelf ? OWN_PLACE : undefined,
  });
  if (sight.tag === "doesNotSee") return { tag: "cannotSee" };
  return isSelf
    ? { tag: "seesSelf" }
    : {
        tag: "maySee",
        sightFacts: sight.tag === "needsSpatialFacts" ? "required" : "optional",
      };
}

/** Why the table's facts, or their absence, rule a creature out. */
export type CreatureChoiceSightIssue =
  | "factsForSelf"
  | "factsMissing"
  | "beyondRange"
  | "notSeen";

export function creatureChoiceSightIssue(
  input: SightPair & {
    readonly sightFacts: ObserverSightSpatialFacts | undefined;
    /** The rule's own range from the observer, where it gives one. */
    readonly withinFeet?: MovementFeet;
  },
): CreatureChoiceSightIssue | null {
  const { sightFacts, withinFeet, ...pair } = input;
  if (sightFacts === undefined) return unplacedChoiceSightIssue(pair);
  if (pair.observerId === pair.targetId) return "factsForSelf";
  if (withinFeet !== undefined && sightFacts.distanceFeet > withinFeet) {
    return "beyondRange";
  }
  return resolveCombatantSight({ ...pair, spatial: sightFacts }).tag === "sees"
    ? null
    : "notSeen";
}

/** The issue with a choice the table gives no facts for. */
function unplacedChoiceSightIssue(
  pair: SightPair,
): CreatureChoiceSightIssue | null {
  const sight = creatureChoiceSight(pair);
  if (sight.tag === "cannotSee") return "notSeen";
  return sight.tag === "maySee" && sight.sightFacts === "required"
    ? "factsMissing"
    : null;
}

/** The refusal a target choice's sight issue gives the table. */
export function targetSightIssueMessage(
  issue: CreatureChoiceSightIssue,
): string {
  return Match.value(issue).pipe(
    Match.when(
      "factsForSelf",
      () =>
        "The user is at its own place: a choice of itself takes no sightFacts.",
    ),
    Match.when(
      "factsMissing",
      () =>
        "Whether the user sees the target depends on a special sense: supply sightFacts with the target's spatial fact.",
    ),
    Match.when(
      "beyondRange",
      () => "The sightFacts put the target beyond the feature's range.",
    ),
    Match.when("notSeen", () => "The user can't see the target."),
    Match.exhaustive,
  );
}

/** What a hole tells the table about the sight its targets turn on. */
export function targetSightRequest(
  input: Omit<SightPair, "observerId" | "targetId"> & {
    readonly kind: BattleTargetSightRequest["kind"];
    readonly actorId: CombatantId;
    readonly targetIds: readonly CombatantId[];
  },
): BattleTargetSightRequest {
  const { state, battleObserverSenses, kind, actorId, targetIds } = input;
  return {
    kind,
    actorId,
    sightFactsRequiredFor: targetIds.filter((targetId) => {
      const sight = creatureChoiceSight({
        state,
        battleObserverSenses,
        ...(kind === "actorSeesTarget"
          ? { observerId: actorId, targetId }
          : { observerId: targetId, targetId: actorId }),
      });
      return sight.tag === "maySee" && sight.sightFacts === "required";
    }),
  };
}
