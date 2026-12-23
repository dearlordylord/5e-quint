// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.FORCED_MOVEMENT_ON_HIT
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Fire Giant, "Hammer Throw": "the
// target is pushed up to 15 feet straight away from the giant and has
// Disadvantage on the next attack roll it makes before the end of its next
// turn." Worg, "Bite": "the next attack roll made against the target before the
// start of the worg's next turn has Advantage." Pirate Captain, "Rapier": "the
// pirate has Advantage on the next attack roll it makes before the end of this
// turn."
import { movementFeet } from "@dnd/shared/types";
import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";
import { Match } from "effect";
import type {
  StatBlockAttackForcedMovementEffect,
  StatBlockAttackForcedMovementRider,
  StatBlockAttackNextAttackRollEffect,
  StatBlockAttackNextAttackRollRider,
  SupportedCreatureAttackRollMechanics,
} from "./battle-action-options.ts";
import { optionalProperty } from "./optional-property.ts";

type CreatureAttackHitEffect = CreatureAttackRollMechanics["onHit"][number];
type CreatureAttackHitEffects = Pick<CreatureAttackRollMechanics, "onHit">;

/** What a hit does to where its target is and to a next attack roll. */
type StatBlockAttackMovementAndNextAttackRiders = {
  readonly forcedMovementRider?: StatBlockAttackForcedMovementRider;
  readonly nextAttackRollRider?: StatBlockAttackNextAttackRollRider;
};

/** The riders a push, a pull or a next attack roll can stand in, after damage. */
const SUPPORTED_RIDER_SEQUENCES: readonly (readonly CreatureAttackHitEffect["kind"][])[] =
  [
    ["forced_movement"],
    ["forced_movement", "next_attack_roll_disadvantage"],
    ["forced_movement", "apply_condition_if_target_size_at_most"],
    ["next_attack_roll_disadvantage"],
    ["next_attack_roll_advantage"],
  ];

const isForcedMovement = (
  effect: CreatureAttackHitEffect,
): effect is StatBlockAttackForcedMovementEffect =>
  effect.kind === "forced_movement";

const isNextAttackRollEffect = (
  effect: CreatureAttackHitEffect,
): effect is StatBlockAttackNextAttackRollEffect =>
  effect.kind === "next_attack_roll_disadvantage" ||
  effect.kind === "next_attack_roll_advantage";

export function statBlockAttackHitEffectIsMovementOrNextAttackRider(
  effect: CreatureAttackHitEffect,
): effect is
  | StatBlockAttackForcedMovementEffect
  | StatBlockAttackNextAttackRollEffect {
  return isForcedMovement(effect) || isNextAttackRollEffect(effect);
}

/**
 * The push or pull of an attack's hit and what it gives a next attack roll,
 * after base damage alone. A hit with neither has no riders; `null` is one the battle
 * can't place.
 */
export function supportedStatBlockAttackMovementAndNextAttackRiders(
  attack: SupportedCreatureAttackRollMechanics,
): StatBlockAttackMovementAndNextAttackRiders;
export function supportedStatBlockAttackMovementAndNextAttackRiders(
  attack: CreatureAttackHitEffects,
): StatBlockAttackMovementAndNextAttackRiders | null;
export function supportedStatBlockAttackMovementAndNextAttackRiders(
  attack: CreatureAttackHitEffects,
): StatBlockAttackMovementAndNextAttackRiders | null {
  const effects: readonly CreatureAttackHitEffect[] = attack.onHit;
  if (!effects.some(statBlockAttackHitEffectIsMovementOrNextAttackRider))
    return {};
  if (!ridersAreInSupportedSequence(effects)) return null;
  return {
    ...optionalProperty(
      "forcedMovementRider",
      effects.filter(isForcedMovement).map(forcedMovementRider)[0],
    ),
    ...optionalProperty(
      "nextAttackRollRider",
      effects.filter(isNextAttackRollEffect).map(nextAttackRollRider)[0],
    ),
  };
}

function ridersAreInSupportedSequence(
  effects: readonly CreatureAttackHitEffect[],
): boolean {
  const riders = effects.slice(
    effects.findIndex((effect) => effect.kind !== "damage"),
  );
  return SUPPORTED_RIDER_SEQUENCES.some(
    (sequence) =>
      sequence.length === riders.length &&
      sequence.every((kind, index) => riders[index]?.kind === kind),
  );
}

function forcedMovementRider(
  effect: StatBlockAttackForcedMovementEffect,
): StatBlockAttackForcedMovementRider {
  return {
    direction:
      effect.direction === "straight_toward_source"
        ? "towardAttacker"
        : "awayFromAttacker",
    distance: {
      kind: effect.distance.kind === "up_to" ? "upTo" : "exactly",
      feet: movementFeet(effect.distance.feet),
    },
    ...optionalProperty(
      "targetSizePredicate",
      effect.maxCreatureSize === undefined
        ? undefined
        : {
            kind: "targetCreatureSizeAtMost" as const,
            maxCreatureSize: effect.maxCreatureSize,
          },
    ),
  };
}

function nextAttackRollRider(
  effect: StatBlockAttackNextAttackRollEffect,
): StatBlockAttackNextAttackRollRider {
  return Match.value(effect).pipe(
    Match.when({ kind: "next_attack_roll_disadvantage" }, ({ expiresAt }) => ({
      mode: "disadvantage" as const,
      rolls: "byTarget" as const,
      expiresAt: expiresAt.kind,
    })),
    Match.when({ appliesTo: "rolls_against_target" }, ({ expiresAt }) => ({
      mode: "advantage" as const,
      rolls: "againstTarget" as const,
      expiresAt: expiresAt.kind,
    })),
    Match.when({ appliesTo: "rolls_by_source" }, ({ expiresAt }) => ({
      mode: "advantage" as const,
      rolls: "byAttacker" as const,
      expiresAt: expiresAt.kind,
    })),
    Match.exhaustive,
  );
}
