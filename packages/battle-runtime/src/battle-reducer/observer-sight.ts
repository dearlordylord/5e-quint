// KERNEL-COVERAGE: runtime-owner BATTLE.PERCEPTION.OBSERVER_SIGHT
// One observer-to-target sight decision. Gathering the facts (conditions,
// effects, senses, the table's spatial facts), resolving sight from them, and
// each consumer's own targeting or roll rule stay separate steps.
//
// RAW anchors (SRD 5.2.1):
//   - rules-glossary.md, "Blindsight": see within a range without relying on
//     physical sight, even while Blinded or against Invisibility, but not
//     through Total Cover.
//   - rules-glossary.md, "Truesight": see in normal and magical Darkness and
//     see Invisible creatures within a range. It does not end Blindness.
//   - rules-glossary.md, "Darkvision": within range, Dim Light counts as
//     Bright Light and Darkness as Dim Light.
//   - rules-glossary.md, "Tremorsense": pinpoints creatures and moving objects
//     touching the same surface; it isn't a form of sight.
//   - rules-glossary.md, "Blinded" and "Invisible".
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { movementFeet, type MovementFeet } from "@dnd/shared/types";
import { Match } from "effect";
import type {
  BattleCreatureState,
  BattleIllumination,
  BattleSightObscurement,
  BattleSightObserver,
  BattleState,
} from "../battle-state-execution.ts";
import type { ObserverSightSpatialFactsSchema } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import {
  combatantConditions,
  type CombatantConditionsBattle,
} from "./combatant-conditions.ts";

/** A special sense an observer has, with its range. */
export type BattleObserverSense = {
  readonly kind: "blindsight" | "darkvision" | "tremorsense" | "truesight";
  readonly rangeFeet: number;
  /** A Stat Block's Darkvision that magical Darkness doesn't impede. */
  readonly qualifier?: "unimpeded_by_magical_darkness";
};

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

/** Everything the decision reads, gathered for one observer and target. */
export type ObserverSightFacts = {
  readonly observerBlinded: boolean;
  /** The target is hidden from observers and nothing denies that benefit. */
  readonly targetHidden: boolean;
  /** The target has the Invisible condition and nothing denies its benefit. */
  readonly targetInvisible: boolean;
  /** An effect lets the observer see Invisible creatures (See Invisibility). */
  readonly observerSeesInvisible: boolean;
  readonly senses: readonly BattleObserverSense[];
  readonly spatial: ObserverSightSpatialFacts | undefined;
};

export type ObserverSightMeans =
  | "vision"
  | "darkvision"
  | "truesight"
  | "blindsight";

export type ObserverSightDecision =
  | { readonly tag: "sees"; readonly means: ObserverSightMeans }
  | { readonly tag: "doesNotSee" }
  /** Only a special sense could decide, and the table gave no spatial facts. */
  | { readonly tag: "needsSpatialFacts" };

/** Where the observer can place the target, with or without seeing it. */
export type ObserverLocationDecision =
  | { readonly tag: "bySight"; readonly means: ObserverSightMeans }
  | { readonly tag: "byTremorsense" }
  | { readonly tag: "notLocated" }
  | { readonly tag: "needsSpatialFacts" };

const DOES_NOT_SEE: ObserverSightDecision = { tag: "doesNotSee" };
const NEEDS_SPATIAL_FACTS: ObserverSightDecision = { tag: "needsSpatialFacts" };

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
 * no light, no sight line and no working eyes.
 */
export function blindsightPerceivesAt(
  senses: readonly BattleObserverSense[],
  spatial: Pick<ObserverSightSpatialFacts, "distanceFeet" | "cover">,
): boolean {
  return (
    spatial.cover !== "total" &&
    withinSense(senses, "blindsight", spatial.distanceFeet)
  );
}

/**
 * Truesight sees an Invisible target within its range, through its eyes: it
 * does nothing for a Blinded observer.
 */
export function truesightSeesInvisibleAt(
  facts: Pick<ObserverSightFacts, "observerBlinded" | "senses">,
  distanceFeet: MovementFeet,
): boolean {
  return (
    !facts.observerBlinded &&
    withinSense(facts.senses, "truesight", distanceFeet)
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

type EyeSight =
  | {
      readonly tag: "sees";
      readonly means: Exclude<ObserverSightMeans, "blindsight">;
    }
  | { readonly tag: "blocked" }
  | { readonly tag: "needsSpatialFacts" };

function nightVisionUnimpededByMagicalGloom(
  senses: readonly BattleObserverSense[],
  distanceFeet: MovementFeet,
): boolean {
  return senses.some(
    (sense) =>
      sense.kind === "darkvision" &&
      sense.qualifier === "unimpeded_by_magical_darkness" &&
      distanceFeet <= sense.rangeFeet,
  );
}

/** The observer's eyes as the light rules see them: ordinary or Darkvision. */
function sightObserverFor(
  facts: ObserverSightFacts,
  spatial: ObserverSightSpatialFacts,
): BattleSightObserver {
  const nightVisionRangeFeet = observerSenseRangeFeet(
    facts.senses,
    "darkvision",
  );
  return nightVisionRangeFeet === undefined
    ? { kind: "ordinarySight" }
    : {
        kind: "darkvision",
        rangeFeet: movementFeet(nightVisionRangeFeet),
        distanceFeet: spatial.distanceFeet,
      };
}

/** Whether Darkness, magical or not, hides the target from the eyes. */
function gloomHidesTarget(
  facts: ObserverSightFacts,
  spatial: ObserverSightSpatialFacts,
): boolean {
  return (
    (spatial.obscuredBy === "magicalDarkness" &&
      !nightVisionUnimpededByMagicalGloom(
        facts.senses,
        spatial.distanceFeet,
      )) ||
    battleSightObscurement(
      spatial.illumination,
      sightObserverFor(facts, spatial),
    ) === "heavilyObscured"
  );
}

/** What light and obscurement leave of eyesight at the target. */
function eyesightThroughIllumination(
  facts: ObserverSightFacts,
  spatial: ObserverSightSpatialFacts,
  truesightReaches: boolean,
): EyeSight {
  if (!spatial.hasSightLine || spatial.obscuredBy === "heavyObscurement") {
    return { tag: "blocked" };
  }
  if (!gloomHidesTarget(facts, spatial)) {
    return {
      tag: "sees",
      means:
        battleSightObscurement(spatial.illumination) === "heavilyObscured"
          ? "darkvision"
          : "vision",
    };
  }
  return truesightReaches
    ? { tag: "sees", means: "truesight" }
    : { tag: "blocked" };
}

/** Eyesight with no spatial facts: conditions and effects alone. */
function eyesightWithoutSpatialFacts(
  facts: ObserverSightFacts,
  invisibleUnseen: boolean,
): EyeSight {
  if (!invisibleUnseen) return { tag: "sees", means: "vision" };
  return observerSenseRangeFeet(facts.senses, "truesight") === undefined
    ? { tag: "blocked" }
    : { tag: "needsSpatialFacts" };
}

/** Eyesight with the table's spatial facts, for a target in plain view. */
function eyesightWithSpatialFacts(
  facts: ObserverSightFacts,
  spatial: ObserverSightSpatialFacts,
  invisibleUnseen: boolean,
): EyeSight {
  const truesightReaches = truesightSeesInvisibleAt(
    facts,
    spatial.distanceFeet,
  );
  if (invisibleUnseen && !truesightReaches) {
    return { tag: "blocked" };
  }
  const throughIllumination = eyesightThroughIllumination(
    facts,
    spatial,
    truesightReaches,
  );
  return invisibleUnseen && throughIllumination.tag === "sees"
    ? { tag: "sees", means: "truesight" }
    : throughIllumination;
}

/** Sight through the observer's eyes: vision, Darkvision or Truesight. */
function eyesight(facts: ObserverSightFacts): EyeSight {
  if (facts.observerBlinded) {
    return { tag: "blocked" };
  }
  const invisibleUnseen =
    (facts.targetInvisible || facts.targetHidden) &&
    !facts.observerSeesInvisible;
  return facts.spatial === undefined
    ? eyesightWithoutSpatialFacts(facts, invisibleUnseen)
    : eyesightWithSpatialFacts(facts, facts.spatial, invisibleUnseen);
}

/** Sight without eyes: Blindsight. */
function blindsight(facts: ObserverSightFacts): ObserverSightDecision {
  if (observerSenseRangeFeet(facts.senses, "blindsight") === undefined) {
    return DOES_NOT_SEE;
  }
  if (facts.spatial === undefined) return NEEDS_SPATIAL_FACTS;
  return blindsightPerceivesAt(facts.senses, facts.spatial)
    ? { tag: "sees", means: "blindsight" }
    : DOES_NOT_SEE;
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
  const eyes = eyesight(facts);
  if (eyes.tag === "sees") return eyes;
  const withoutEyes = blindsight(facts);
  if (withoutEyes.tag === "sees") return withoutEyes;
  return eyes.tag === "needsSpatialFacts" ||
    withoutEyes.tag === "needsSpatialFacts"
    ? NEEDS_SPATIAL_FACTS
    : DOES_NOT_SEE;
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
  const tremorsenseRangeFeet = observerSenseRangeFeet(
    facts.senses,
    "tremorsense",
  );
  if (tremorsenseRangeFeet !== undefined) {
    if (facts.spatial === undefined) return { tag: "needsSpatialFacts" };
    if (
      facts.spatial.sharedSurfaceContact === true &&
      facts.spatial.distanceFeet <= tremorsenseRangeFeet
    ) {
      return { tag: "byTremorsense" };
    }
  }
  return sight.tag === "needsSpatialFacts"
    ? { tag: "needsSpatialFacts" }
    : { tag: "notLocated" };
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
  readonly spatial: ObserverSightSpatialFacts | undefined;
}): ObserverSightFacts | undefined {
  const { observer, target } = input;
  if (observer === undefined || target === undefined) return undefined;
  const benefitDenied = combatantInvisibleBenefitDenied(target);
  return {
    observerBlinded: hasCondition(
      combatantConditions(input.state, observer),
      "blinded",
    ),
    targetHidden: target.hidden !== null && !benefitDenied,
    targetInvisible:
      hasCondition(combatantConditions(input.state, target), "invisible") &&
      !benefitDenied,
    observerSeesInvisible: combatantHasSeeInvisibleAndEtherealEffect(observer),
    senses: input.senses,
    spatial: input.spatial,
  };
}
