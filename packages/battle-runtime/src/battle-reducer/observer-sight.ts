// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.ongoing-feature-sense-grant
// KERNEL-COVERAGE: runtime-owner BATTLE.PERCEPTION.OBSERVER_SIGHT
// One observer-to-target sight decision. Gathering the facts (conditions,
// effects, senses, the table's spatial facts), resolving sight from them, and
// each consumer's own targeting or roll rule stay separate steps. A consumer
// asks the question its rule names: whether the observer sees the target
// (`resolveObserverSight`), sees it by certain means (`resolveObserverSightBy`),
// has line of sight to it (`resolveObserverLineOfSight`) or can place it
// (`resolveObserverLocation`).
//
// RAW anchors (SRD 5.2.1):
//   - rules-glossary.md, "Blindsight": see within a range without relying on
//     physical sight, even while Blinded or against Invisibility, but not
//     through Total Cover.
//   - rules-glossary.md, "Truesight": see in normal and magical Darkness, see
//     Invisible creatures and into the Ethereal Plane within a range. It does
//     not end Blindness.
//   - rules-glossary.md, "Darkvision": within range, Dim Light counts as
//     Bright Light and Darkness as Dim Light.
//   - rules-glossary.md, "Tremorsense": pinpoints creatures and moving objects
//     touching the same surface; it isn't a form of sight.
//   - classes.md, "Devil's Sight": see normally in Dim Light and Darkness,
//     magical and nonmagical, within a range.
//   - rules-glossary.md, "Blinded", "Invisible" and "Unconscious".
//   - playing-the-game.md, "Vision and Light": a Heavily Obscured area is
//     opaque.
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  type MovementFeet,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import { Match } from "effect";
import type {
  BattleCreatureState,
  BattleIllumination,
  BattleSightObscurement,
  BattleSightObserver,
  BattleState,
} from "../battle-state-execution.ts";
import type {
  ObserverSightLineFactsSchema,
  ObserverSightSpatialFactsSchema,
} from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import { combatantIsOnEtherealPlane } from "./away-from-battlefield.ts";
import {
  combatantConditions,
  type CombatantConditionsBattle,
} from "./combatant-conditions.ts";
import { unconsciousOrDead } from "../zero-hp-lifecycle.ts";

/** A special sense an observer has, with its range. */
export type BattleObserverSense = {
  readonly rangeFeet: number;
  /** A Stat Block's Darkvision that magical Darkness doesn't impede. */
  readonly qualifier?: "unimpeded_by_magical_darkness";
} & (
  | {
      readonly kind:
        | "blindsight"
        | "darkvision"
        /** Sees normally in Darkness of any kind, magical included. */
        | "normalSightInTheDark"
        | "truesight";
      readonly requiresContactWith?: never;
    }
  | {
      readonly kind: "tremorsense";
      /** It works only while the observer is on or touching this. */
      readonly requiresContactWith?: "stone";
    }
);

/**
 * Every special sense the observer has now, from its Stat Block or form and,
 * where the runtime session knows them, its character features and traits.
 */
export type BattleObserverSenses = (
  state: BattleState,
  observerId: CombatantId,
) => readonly BattleObserverSense[];

/**
 * The table's spatial facts between one observer and one target. The runtime
 * owns no positions, so a decision that turns on range, cover, a sight line
 * or light needs these facts and never assumes them.
 */
export type ObserverSightSpatialFacts =
  typeof ObserverSightSpatialFactsSchema.Type;

/**
 * The spatial facts that place a target, seen or not. No question asks about
 * the stone, because every rule that takes these facts asks about sight.
 */
export type ObserverLocationSpatialFacts = ObserverSightSpatialFacts & {
  /** Whether the observer is on or touching stone. */
  readonly observerTouchingStone?: boolean;
};

/** The spatial facts left where a rule already has the range and cover. */
export type ObserverSightLineFacts = typeof ObserverSightLineFactsSchema.Type;

/** Whether two optional sight-line facts say the same. */
export function sightLineFactsEqual(
  left: ObserverSightLineFacts | undefined,
  right: ObserverSightLineFacts | undefined,
): boolean {
  if (left === undefined || right === undefined) return left === right;
  return (
    left.hasSightLine === right.hasSightLine &&
    left.illumination === right.illumination &&
    left.obscuredBy === right.obscuredBy
  );
}

/** Everything the decision reads, gathered for one observer and target. */
export type ObserverSightFacts = {
  readonly observerBlinded: boolean;
  /** An Unconscious or dead observer is unaware: no sense tells it anything. */
  readonly observerUnconscious: boolean;
  /** The target is hidden from observers and nothing denies that benefit. */
  readonly targetHidden: boolean;
  /** The target has the Invisible condition and nothing denies its benefit. */
  readonly targetInvisible: boolean;
  /** The target is on the Ethereal Plane and the observer isn't. */
  readonly targetEthereal: boolean;
  /**
   * An effect lets the observer see Invisible creatures and into the Ethereal
   * Plane (See Invisibility).
   */
  readonly observerSeesInvisibleAndEthereal: boolean;
  readonly senses: readonly BattleObserverSense[];
  readonly spatial: ObserverLocationSpatialFacts | undefined;
};

const OBSERVER_SIGHT_MEANS = [
  "vision",
  "darkvision",
  "normalSightInTheDark",
  "truesight",
  "blindsight",
] as const;

/**
 * A way of seeing. `darkvision` and `normalSightInTheDark` are named only
 * where the target is in Darkness, since elsewhere they add nothing to
 * `vision`.
 */
export type ObserverSightMeans = (typeof OBSERVER_SIGHT_MEANS)[number];

export type ObserverSightDecision =
  | {
      readonly tag: "sees";
      /** Every means that succeeds. */
      readonly means: ReadonlyNonEmptyArray<ObserverSightMeans>;
    }
  | { readonly tag: "doesNotSee" }
  /** Only a special sense could decide, and the table gave no spatial facts. */
  | { readonly tag: "needsSpatialFacts" };

/** Whether the target is within the observer's line of sight. */
export type ObserverLineOfSightDecision =
  | { readonly tag: "withinLineOfSight" }
  | { readonly tag: "outOfLineOfSight" }
  | { readonly tag: "needsSpatialFacts" };

/** Where the observer can place the target, with or without seeing it. */
export type ObserverLocationDecision =
  | {
      readonly tag: "bySight";
      readonly means: ReadonlyNonEmptyArray<ObserverSightMeans>;
    }
  | { readonly tag: "byTremorsense" }
  | { readonly tag: "notLocated" }
  | { readonly tag: "needsSpatialFacts" };

/** The longest range among the observer's senses of one kind, if any. */
export function observerSenseRangeFeet(
  senses: readonly BattleObserverSense[],
  kind: BattleObserverSense["kind"],
): number | undefined {
  return senses.reduce<number | undefined>(
    (longest, sense) =>
      sense.kind === kind &&
      (longest === undefined || sense.rangeFeet > longest)
        ? sense.rangeFeet
        : longest,
    undefined,
  );
}

function withinSense(
  senses: readonly BattleObserverSense[],
  kind: BattleObserverSense["kind"],
  distanceFeet: MovementFeet,
): boolean {
  const rangeFeet = observerSenseRangeFeet(senses, kind);
  return rangeFeet !== undefined && distanceFeet <= rangeFeet;
}

/**
 * Blindsight's own rule: within its range and not behind Total Cover. It needs
 * no light, no sight line and no working eyes, but not an Unconscious observer.
 */
export function blindsightPerceivesAt(
  observer: Pick<ObserverSightFacts, "observerUnconscious" | "senses">,
  spatial: Pick<ObserverSightSpatialFacts, "distanceFeet" | "cover">,
): boolean {
  return (
    !observer.observerUnconscious &&
    spatial.cover !== "total" &&
    withinSense(observer.senses, "blindsight", spatial.distanceFeet)
  );
}

function eyesWork(
  facts: Pick<ObserverSightFacts, "observerBlinded" | "observerUnconscious">,
): boolean {
  return !facts.observerBlinded && !facts.observerUnconscious;
}

/**
 * Truesight sees an Invisible target within its range, through its eyes: it
 * does nothing for a Blinded or Unconscious observer.
 */
export function truesightSeesInvisibleAt(
  facts: Pick<
    ObserverSightFacts,
    "observerBlinded" | "observerUnconscious" | "senses"
  >,
  distanceFeet: MovementFeet,
): boolean {
  return (
    eyesWork(facts) && withinSense(facts.senses, "truesight", distanceFeet)
  );
}

/** How light at a point looks to an observer, after its Darkvision. */
export function battleIlluminationForObserver(
  illumination: BattleIllumination,
  observer: BattleSightObserver,
): BattleIllumination {
  if (
    observer.kind !== "darkvision" ||
    observer.distanceFeet > observer.rangeFeet
  ) {
    return illumination;
  }
  return Match.value(illumination).pipe(
    Match.when("brightLight", () => "brightLight" as const),
    Match.when("dimLight", () => "brightLight" as const),
    Match.when("darkness", () => "dimLight" as const),
    Match.exhaustive,
  );
}

export function obscurementFromIllumination(
  illumination: BattleIllumination,
): BattleSightObscurement {
  return Match.value(illumination).pipe(
    Match.when("brightLight", () => "unobscured" as const),
    Match.when("dimLight", () => "lightlyObscured" as const),
    Match.when("darkness", () => "heavilyObscured" as const),
    Match.exhaustive,
  );
}

export function battleSightObscurement(
  illumination: BattleIllumination,
  observer: BattleSightObserver = { kind: "ordinarySight" },
): BattleSightObscurement {
  return obscurementFromIllumination(
    battleIlluminationForObserver(illumination, observer),
  );
}

/**
 * Whether one means of sight works. A fact the table hasn't given is unknown,
 * not false.
 */
type MeansVerdict = "succeeds" | "fails" | "undecided";

function verdict(succeeds: boolean): MeansVerdict {
  return succeeds ? "succeeds" : "fails";
}

/** Nothing solid, opaque or foggy between the observer's eyes and the target. */
function eyesightLineOpen(spatial: ObserverSightSpatialFacts): boolean {
  return spatial.hasSightLine && spatial.obscuredBy !== "heavyObscurement";
}

function inGloom(spatial: ObserverSightSpatialFacts): boolean {
  return (
    spatial.obscuredBy === "magicalDarkness" ||
    battleSightObscurement(spatial.illumination) === "heavilyObscured"
  );
}

/** Darkvision that reaches the target and the Darkness there. */
function nightVisionPierces(
  senses: readonly BattleObserverSense[],
  spatial: ObserverSightSpatialFacts,
): boolean {
  return senses.some(
    (sense) =>
      sense.kind === "darkvision" &&
      spatial.distanceFeet <= sense.rangeFeet &&
      (spatial.obscuredBy !== "magicalDarkness" ||
        sense.qualifier === "unimpeded_by_magical_darkness"),
  );
}

/** Truesight and Blindsight have their own answer to concealment. */
function targetConcealed(facts: ObserverSightFacts): boolean {
  return (
    (facts.targetInvisible || facts.targetHidden || facts.targetEthereal) &&
    !facts.observerSeesInvisibleAndEthereal
  );
}

/** With no spatial facts vision assumes an open line in good light. */
function visionVerdict(facts: ObserverSightFacts): MeansVerdict {
  const { spatial } = facts;
  if (!eyesWork(facts) || targetConcealed(facts)) return "fails";
  if (spatial === undefined) return "succeeds";
  return verdict(eyesightLineOpen(spatial) && !inGloom(spatial));
}

/** Vision helped through Darkness by a sense that reaches the target. */
function visionInGloomVerdict(
  facts: ObserverSightFacts,
  kind: "darkvision" | "normalSightInTheDark",
  pierces: (spatial: ObserverSightSpatialFacts) => boolean,
): MeansVerdict {
  const { spatial } = facts;
  if (
    !eyesWork(facts) ||
    targetConcealed(facts) ||
    observerSenseRangeFeet(facts.senses, kind) === undefined
  ) {
    return "fails";
  }
  if (spatial === undefined) return "undecided";
  return verdict(
    eyesightLineOpen(spatial) && inGloom(spatial) && pierces(spatial),
  );
}

function truesightVerdict(facts: ObserverSightFacts): MeansVerdict {
  const { spatial } = facts;
  if (
    !eyesWork(facts) ||
    observerSenseRangeFeet(facts.senses, "truesight") === undefined
  ) {
    return "fails";
  }
  if (spatial === undefined) return "undecided";
  return verdict(
    eyesightLineOpen(spatial) &&
      withinSense(facts.senses, "truesight", spatial.distanceFeet),
  );
}

/** Sight without eyes, on the observer's own plane. */
function blindsightVerdict(facts: ObserverSightFacts): MeansVerdict {
  const { spatial } = facts;
  if (
    facts.observerUnconscious ||
    facts.targetEthereal ||
    observerSenseRangeFeet(facts.senses, "blindsight") === undefined
  ) {
    return "fails";
  }
  if (spatial === undefined) return "undecided";
  return verdict(blindsightPerceivesAt(facts, spatial));
}

function meansVerdict(
  facts: ObserverSightFacts,
  means: ObserverSightMeans,
): MeansVerdict {
  return Match.value(means).pipe(
    Match.when("vision", () => visionVerdict(facts)),
    Match.when("darkvision", (kind) =>
      visionInGloomVerdict(facts, kind, (spatial) =>
        nightVisionPierces(facts.senses, spatial),
      ),
    ),
    Match.when("normalSightInTheDark", (kind) =>
      visionInGloomVerdict(facts, kind, (spatial) =>
        withinSense(facts.senses, kind, spatial.distanceFeet),
      ),
    ),
    Match.when("truesight", () => truesightVerdict(facts)),
    Match.when("blindsight", () => blindsightVerdict(facts)),
    Match.exhaustive,
  );
}

/**
 * Whether the observer sees the target by at least one of the given means, for
 * a rule that asks about particular senses (Blur: Blindsight or Truesight).
 */
export function resolveObserverSightBy(
  facts: ObserverSightFacts,
  means: readonly ObserverSightMeans[],
): ObserverSightDecision {
  const [first, ...others] = OBSERVER_SIGHT_MEANS.filter(
    (candidate) =>
      means.includes(candidate) &&
      meansVerdict(facts, candidate) === "succeeds",
  );
  if (first !== undefined) return { tag: "sees", means: [first, ...others] };
  return means.some(
    (candidate) => meansVerdict(facts, candidate) === "undecided",
  )
    ? { tag: "needsSpatialFacts" }
    : { tag: "doesNotSee" };
}

/**
 * Whether the observer sees the target. Without the table's spatial facts the
 * decision rests on conditions and effects alone, as every sight check did
 * before; a conclusion that needs range, cover or light then becomes
 * `needsSpatialFacts`, never a sighting.
 */
export function resolveObserverSight(
  facts: ObserverSightFacts,
): ObserverSightDecision {
  return resolveObserverSightBy(facts, OBSERVER_SIGHT_MEANS);
}

/** Whether the observer's senses reach from its plane to the Ethereal Plane. */
export function seesIntoEtherealPlane(
  facts: Pick<
    ObserverSightFacts,
    "observerSeesInvisibleAndEthereal" | "senses"
  >,
): boolean {
  return (
    facts.observerSeesInvisibleAndEthereal ||
    observerSenseRangeFeet(facts.senses, "truesight") !== undefined
  );
}

/**
 * Whether the target is within the observer's line of sight: an open line with
 * no Darkness its senses can't see through. Neither Blinded nor an Invisible
 * target breaks it. Blindsight doesn't rely on it and can see without it.
 */
export function resolveObserverLineOfSight(
  facts: Pick<ObserverSightFacts, "senses" | "spatial">,
): ObserverLineOfSightDecision {
  const { senses, spatial } = facts;
  if (spatial === undefined) return { tag: "needsSpatialFacts" };
  const withinLineOfSight =
    eyesightLineOpen(spatial) &&
    (!inGloom(spatial) ||
      nightVisionPierces(senses, spatial) ||
      withinSense(senses, "normalSightInTheDark", spatial.distanceFeet) ||
      withinSense(senses, "truesight", spatial.distanceFeet));
  return { tag: withinLineOfSight ? "withinLineOfSight" : "outOfLineOfSight" };
}

function tremorsenseVerdict(facts: ObserverSightFacts): MeansVerdict {
  const { spatial } = facts;
  if (
    facts.observerUnconscious ||
    facts.targetEthereal ||
    observerSenseRangeFeet(facts.senses, "tremorsense") === undefined
  ) {
    return "fails";
  }
  if (spatial === undefined) return "undecided";
  return verdict(
    spatial.sharedSurfaceContact === true &&
      withinSense(
        usableContactSenses(facts.senses, spatial),
        "tremorsense",
        spatial.distanceFeet,
      ),
  );
}

/** The senses that work where the observer is: some need it to touch stone. */
function usableContactSenses(
  senses: readonly BattleObserverSense[],
  spatial: ObserverLocationSpatialFacts,
): readonly BattleObserverSense[] {
  return senses.filter(
    ({ requiresContactWith }) =>
      requiresContactWith === undefined ||
      spatial.observerTouchingStone === true,
  );
}

/**
 * Where the observer can place the target. Tremorsense locates a target
 * touching the same surface within range; that never counts as seeing it.
 */
export function resolveObserverLocation(
  facts: ObserverSightFacts,
): ObserverLocationDecision {
  const sight = resolveObserverSight(facts);
  if (sight.tag === "sees") return { tag: "bySight", means: sight.means };
  // Sight is undecided only without spatial facts, and then Tremorsense can't
  // place the target either.
  if (sight.tag === "needsSpatialFacts") return sight;
  return Match.value(tremorsenseVerdict(facts)).pipe(
    Match.when("succeeds", () => ({ tag: "byTremorsense" }) as const),
    Match.when("fails", () => ({ tag: "notLocated" }) as const),
    Match.when("undecided", () => ({ tag: "needsSpatialFacts" }) as const),
    Match.exhaustive,
  );
}

/** Effects that take away an Invisible or hidden creature's benefit. */
export function combatantInvisibleBenefitDenied(
  combatant: BattleCreatureState | undefined,
): boolean {
  return (
    combatant?.activeEffects.some(
      (effect) =>
        effect.kind === "saveGatedTargetProjection" ||
        effect.kind === "afterHitDamageAndIllumination" ||
        effect.kind === "invisibleBenefitDenied",
    ) === true
  );
}

export function combatantHasSeeInvisibleAndEtherealEffect(
  combatant: BattleCreatureState | undefined,
): boolean {
  return (
    combatant?.activeEffects.some(
      (effect) => effect.kind === "seeInvisibleAndEthereal",
    ) === true
  );
}

/** The battle state's facts about an observer, whatever it looks at. */
export function gatherObserverFacts(
  state: CombatantConditionsBattle,
  observer: BattleCreatureState,
  senses: readonly BattleObserverSense[],
): Pick<
  ObserverSightFacts,
  | "observerBlinded"
  | "observerUnconscious"
  | "observerSeesInvisibleAndEthereal"
  | "senses"
> {
  const conditions = combatantConditions(state, observer);
  return {
    observerBlinded: hasCondition(conditions, "blinded"),
    observerUnconscious: unconsciousOrDead(observer, conditions),
    observerSeesInvisibleAndEthereal:
      combatantHasSeeInvisibleAndEtherealEffect(observer),
    senses,
  };
}

/**
 * The battle state's sight facts for one observer and target, with the senses
 * and spatial facts the caller has. An observer or target not in the battle
 * yields `undefined`.
 */
export function gatherObserverSightFacts(input: {
  readonly state: CombatantConditionsBattle;
  readonly observer: BattleCreatureState | undefined;
  readonly target: BattleCreatureState | undefined;
  readonly senses: readonly BattleObserverSense[];
  readonly spatial: ObserverLocationSpatialFacts | undefined;
}): ObserverSightFacts | undefined {
  const { observer, target } = input;
  if (observer === undefined || target === undefined) return undefined;
  const benefitDenied = combatantInvisibleBenefitDenied(target);
  return {
    ...gatherObserverFacts(input.state, observer, input.senses),
    targetHidden: target.hidden !== null && !benefitDenied,
    targetInvisible:
      hasCondition(combatantConditions(input.state, target), "invisible") &&
      !benefitDenied,
    targetEthereal: combatantIsOnEtherealPlane(target),
    spatial: input.spatial,
  };
}
