// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.ongoing-feature-fly-speed-grant spell.invocation-mist-cloud-form
// KERNEL-COVERAGE: runtime-owner BATTLE.MOVEMENT.FRONTIER_AND_RESOURCE_SPEND BATTLE.SPELL.MIST_CLOUD_FORM
import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import { movementFeet, type MovementFeet } from "@dnd/shared/types";
import {
  effectiveSpeed as sharedEffectiveSpeed,
  type CreatureSpeedFacts,
  type SpecialSpeedCandidate,
} from "@dnd/shared-algebras/speed-algebra";
import type { SpeedType } from "@dnd/shared/game-facts";
import type { BattleDruidWildShapeKnownFormRuntime } from "../druid-wild-shape-known-form-runtime.ts";
import {
  BATTLE_MOVEMENT_SPEED_KINDS,
  BATTLE_SPECIAL_SPEED_KINDS,
  type BattleMovementSpeedKind,
  type BattleSpecialSpeedKind,
} from "../battle-subjects.ts";
import {
  PASSIVE_SPEED_KIND_GRANT_KINDS,
  type PassiveSpeedKindGrantKind,
} from "../unit-feature-execution-constants.ts";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import { mistCloudFormEffect } from "../active-effect/mist-cloud-form.ts";
import { activeEffectSourceMatches } from "../active-effect/source.ts";
import { activeOngoingFeatureSpeedGrants } from "./creature-state-queries.ts";
import { activeDruidWildShapeForm } from "./druid-wild-shape.ts";
import { selfTransformationModeSpecialSpeedKind } from "./self-transformation-speed.ts";
import {
  speedChangesFromContributions,
  speedContributions,
  speedIsZeroFromContributions,
  type SpeedContribution,
} from "./speed-collector.ts";

type BattleSpecialSpeedCandidate =
  | {
      readonly kind: "fixed";
      readonly speedType: BattleSpecialSpeedKind;
      readonly speedFeet: MovementFeet;
    }
  | {
      readonly kind: "equalToSpeed";
      readonly speedType: BattleSpecialSpeedKind;
    };

export function effectiveWalkSpeed(
  state: BattleState,
  combatant: BattleCreatureState,
): MovementFeet {
  return effectiveMovementSpeed(state, combatant, "walk");
}

export function effectiveMovementSpeed(
  state: BattleState,
  combatant: BattleCreatureState,
  speedKind: BattleMovementSpeedKind,
): MovementFeet {
  return (
    sharedEffectiveSpeed(
      battleCreatureSpeedFacts(state, combatant),
      speedKind,
    ) ?? movementFeet(0)
  );
}

export function baseWalkSpeed(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): number {
  const wildShapeForm = activeDruidWildShapeForm(state, combatant);
  if (wildShapeForm !== null) {
    return druidWildShapeWalkSpeed(wildShapeForm);
  }
  if (combatant.origin.kind === "character") {
    return Number(combatant.origin.speed.walkFeet);
  }
  return literalWalkSpeed(combatant.origin.mechanics.speeds);
}

function druidWildShapeWalkSpeed(
  form: BattleDruidWildShapeKnownFormRuntime,
): number {
  return form.statBlock.speeds[0].feet.value;
}

function literalWalkSpeed(
  speeds: Extract<
    BattleCreatureState["origin"],
    { readonly kind: "statBlock" }
  >["mechanics"]["speeds"],
): number {
  const walkSpeed = speeds.find(
    (speed) => speed.kind === "walk" && speed.feet.kind === "literal",
  );
  return walkSpeed?.feet.kind === "literal" ? walkSpeed.feet.value : 0;
}

export function battleCreatureSpeedFacts(
  state: BattleState,
  combatant: BattleCreatureState,
): CreatureSpeedFacts {
  const contributions = speedContributions(state, combatant);
  const mistSpeed = mistCloudFormSpeed(combatant);
  return {
    // A misty cloud's Speed is its Fly Speed: it has no other to be 0 or to
    // spend (ASSUMPTIONS A174).
    ordinarySpeedFeet:
      mistSpeed?.speedFeet ?? movementFeet(baseWalkSpeed(state, combatant)),
    speedChanges: speedChangesFromContributions(
      mistSpeed === undefined
        ? contributions
        : contributions.filter(contributionLastsForATime),
    ),
    specialSpeeds:
      mistSpeed === undefined
        ? battleSpecialSpeedCandidates(state, combatant)
        : [mistSpeed],
    terminalSpeedZero: speedIsZeroFromContributions(contributions),
  };
}

/**
 * Whether the change is one that a special speed follows. RAW:
 * .references/srd-5.2.1/rules-glossary.md, "Changes to Your Speeds": "If an
 * effect increases or decreases your Speed for a time, any special speed you
 * have increases or decreases by an equal amount for the same duration."
 */
function contributionLastsForATime({ source }: SpeedContribution): boolean {
  return source !== "passiveFeature" && source !== "heavyArmorStrength";
}

/**
 * The Fly Speed that is a misty cloud's only method of movement (SRD 5.2.1
 * Spells, Gaseous Form), or undefined for any other creature.
 */
function mistCloudFormSpeed(
  combatant: BattleCreatureState,
):
  | Extract<BattleSpecialSpeedCandidate, { readonly kind: "fixed" }>
  | undefined {
  const form = mistCloudFormEffect(combatant);
  if (form === undefined) return undefined;
  return combatant.activeEffects.flatMap((effect) =>
    effect.kind === "specialSpeedGrant" &&
    effect.speed.kind === "fixed" &&
    activeEffectSourceMatches(effect, form)
      ? [
          {
            kind: "fixed" as const,
            speedType: effect.speedKind,
            speedFeet: effect.speed.speedFeet,
          },
        ]
      : [],
  )[0];
}

export function battleSpecialSpeedCandidates(
  state: BattleState,
  combatant: BattleCreatureState,
): readonly SpecialSpeedCandidate[] {
  const candidates: BattleSpecialSpeedCandidate[] = [];
  if (combatant.origin.kind === "character") {
    for (const speedType of passiveSpeedKindGrantKinds(combatant)) {
      candidates.push({ kind: "equalToSpeed", speedType });
    }
  }
  for (const speedType of activeSpecialSpeedGrantKinds(combatant)) {
    candidates.push(speedType);
  }
  candidates.push(
    ...activeOngoingFeatureSpeedGrants(state, combatant).map((grant) => ({
      kind: "equalToSpeed" as const,
      speedType: grant.speedKind,
    })),
  );
  candidates.push(...statBlockSpecialSpeeds(state, combatant));
  return candidates;
}

export function representedMovementSpeedKinds(
  state: BattleState,
  combatant: BattleCreatureState,
): readonly BattleMovementSpeedKind[] {
  const mistSpeed = mistCloudFormSpeed(combatant);
  if (mistSpeed !== undefined) return [mistSpeed.speedType];
  const kinds = new Set<BattleMovementSpeedKind>(["walk"]);
  for (const kind of passiveSpeedKindGrantKinds(combatant)) {
    kinds.add(kind);
  }
  for (const candidate of activeSpecialSpeedGrantKinds(combatant)) {
    kinds.add(candidate.speedType);
  }
  activeOngoingFeatureSpeedGrants(state, combatant).forEach((grant) =>
    kinds.add(grant.speedKind),
  );
  for (const { speedType } of statBlockSpecialSpeeds(state, combatant)) {
    kinds.add(speedType);
  }
  return BATTLE_MOVEMENT_SPEED_KINDS.filter((kind) => kinds.has(kind));
}

/** The special speeds of a Wild Shape's stat block, or of the creature's own. */
function statBlockSpecialSpeeds(
  state: BattleState,
  combatant: BattleCreatureState,
): readonly Extract<BattleSpecialSpeedCandidate, { readonly kind: "fixed" }>[] {
  const speeds =
    activeDruidWildShapeForm(state, combatant)?.statBlock.speeds ??
    (combatant.origin.kind === "statBlock"
      ? combatant.origin.mechanics.speeds
      : []);
  return speeds.flatMap((speed) =>
    isBattleLiteralSpecialSpeed(speed)
      ? [
          {
            kind: "fixed" as const,
            speedType: speed.kind,
            speedFeet: movementFeet(speed.feet.value),
          },
        ]
      : [],
  );
}

function activeSpecialSpeedGrantKinds(
  combatant: BattleCreatureState,
): readonly BattleSpecialSpeedCandidate[] {
  const candidates: BattleSpecialSpeedCandidate[] = [];
  const selfTransformationKinds = new Set<BattleSpecialSpeedKind>();
  for (const effect of combatant.activeEffects) {
    if (effect.kind === "specialSpeedGrant") {
      candidates.push(
        effect.speed.kind === "equalToSpeed"
          ? { kind: "equalToSpeed", speedType: effect.speedKind }
          : {
              kind: "fixed",
              speedType: effect.speedKind,
              speedFeet: effect.speed.speedFeet,
            },
      );
    }
    const selfTransformationSpeedKind =
      selfTransformationModeSpecialSpeedKind(effect);
    if (selfTransformationSpeedKind !== null) {
      selfTransformationKinds.add(selfTransformationSpeedKind);
    }
  }
  return [
    ...candidates,
    ...BATTLE_SPECIAL_SPEED_KINDS.filter((kind) =>
      selfTransformationKinds.has(kind),
    ).map((kind) => ({ kind: "equalToSpeed" as const, speedType: kind })),
  ];
}

export function isBattleLiteralSpecialSpeed(speed: {
  readonly kind: SpeedType;
  readonly feet: { readonly kind: string };
}): speed is {
  readonly kind: BattleSpecialSpeedKind;
  readonly feet: { readonly kind: "literal"; readonly value: number };
} {
  return speed.feet.kind === "literal" && isBattleSpecialSpeedKind(speed.kind);
}

function isBattleSpecialSpeedKind(
  kind: SpeedType,
): kind is BattleSpecialSpeedKind {
  return BATTLE_SPECIAL_SPEED_KINDS.some((candidate) => candidate === kind);
}

export function passiveSpeedKindGrantKinds(
  combatant: BattleCreatureState,
): readonly PassiveSpeedKindGrantKind[] {
  if (combatant.origin.kind !== "character") {
    return [];
  }
  const kinds = new Set<PassiveSpeedKindGrantKind>();
  for (const binding of combatant.origin.execution.procedureBindings) {
    const procedure = binding.procedure;
    if (
      (procedure.kind === "unitFeature" ||
        procedure.kind === "unitSupportProfile") &&
      typeof procedure.execution === "object" &&
      procedure.execution.kind === "passiveSpeedKindGrants"
    ) {
      const facts =
        procedure.kind === "unitFeature"
          ? procedure.execution.speedKindGrants
          : procedure.execution;
      for (const grant of facts.grants) kinds.add(grant.speedKind);
    }
  }
  return PASSIVE_SPEED_KIND_GRANT_KINDS.filter((kind) => kinds.has(kind));
}
