// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ATTACH_ON_HIT
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Stirge, "Proboscis": "[...] and
// the stirge attaches to the target." Cloaker, "Attach": "If the target is a
// Large or smaller creature, the cloaker attaches to it." Darkmantle, "Crush":
// "[...] and the darkmantle attaches to the target."
import { difficultyClass, movementFeet } from "@dnd/shared/types";
import type {
  CreatureAttackRollMechanics,
  Size,
} from "@dnd/surface/surface/types";
import type { AttachmentFacts } from "./active-effect/types.ts";
import type {
  StatBlockAttackAttachEffect,
  StatBlockAttackAttachRider,
  StatBlockAttackHitTargetSizePredicate,
  SupportedCreatureAttackRollMechanics,
} from "./battle-action-options.ts";
import { optionalProperty } from "./optional-property.ts";
import { lastHitRiderAfterBaseDamage } from "./statblock-attack-last-hit-rider-support.ts";

type CreatureAttackHitEffect = CreatureAttackRollMechanics["onHit"][number];

export function statBlockAttackHitEffectIsAttach(
  effect: CreatureAttackHitEffect,
): effect is StatBlockAttackAttachEffect {
  if (effect.kind !== "attach_to_target") return false;
  const { targetCondition, coversTarget } = effect.whileAttached;
  return [targetCondition, coversTarget?.condition].every(
    (condition) => condition === undefined || condition === "blinded",
  );
}

/**
 * The attachment an attack's hit makes, as its last effect and its only rider,
 * after base damage alone. An empty list is a hit without one; `null` is one
 * the battle can't place.
 */
export function supportedStatBlockAttackAttachRiders(
  attack: SupportedCreatureAttackRollMechanics,
): readonly StatBlockAttackAttachRider[];
export function supportedStatBlockAttackAttachRiders(
  attack: Pick<CreatureAttackRollMechanics, "onHit">,
): readonly StatBlockAttackAttachRider[] | null;
export function supportedStatBlockAttackAttachRiders({
  onHit,
}: Pick<CreatureAttackRollMechanics, "onHit">):
  | readonly StatBlockAttackAttachRider[]
  | null {
  return (
    lastHitRiderAfterBaseDamage(
      onHit,
      "attach_to_target",
      statBlockAttackHitEffectIsAttach,
    )?.map(statBlockAttackAttachRider) ?? null
  );
}

function statBlockAttackAttachRider({
  maxCreatureSize,
  whileAttached: {
    sourceAttacks,
    targetCondition,
    turnStartDamage,
    halvesDamageAndTargetTakesTheSame,
    coversTarget,
    sourceMovesOnlyWithTarget,
  },
  detach,
}: StatBlockAttackAttachEffect): StatBlockAttackAttachRider {
  return {
    sourceAttacks,
    ...optionalProperty(
      "targetSizePredicate",
      maxCreatureSize === undefined ? undefined : sizeAtMost(maxCreatureSize),
    ),
    ...optionalProperty("targetCondition", targetCondition),
    ...optionalProperty(
      "turnStartDamage",
      turnStartDamage === undefined
        ? undefined
        : {
            expr: turnStartDamage.amount.expr,
            damageType: turnStartDamage.damageType,
          },
    ),
    ...optionalProperty(
      "halvesDamageAndTargetTakesTheSame",
      halvesDamageAndTargetTakesTheSame,
    ),
    ...optionalProperty("sourceMovesOnlyWithTarget", sourceMovesOnlyWithTarget),
    ...optionalProperty(
      "covering",
      coversTarget === undefined
        ? undefined
        : {
            targetSizePredicate: sizeAtMost(coversTarget.maxCreatureSize),
            condition: coversTarget.condition,
          },
    ),
    detach: detachFacts(detach),
  };
}

function detachFacts({
  sourceMovementFeet,
  action: { actor, check },
}: StatBlockAttackAttachEffect["detach"]): AttachmentFacts["detach"] {
  return {
    sourceMovementFeet: movementFeet(sourceMovementFeet),
    actionBy: actor,
    ...optionalProperty(
      "check",
      check === undefined
        ? undefined
        : {
            ability: check.ability,
            skill: check.skill,
            dc: difficultyClass(check.dc),
          },
    ),
  };
}

function sizeAtMost(
  maxCreatureSize: Size,
): StatBlockAttackHitTargetSizePredicate {
  return { kind: "targetCreatureSizeAtMost", maxCreatureSize };
}
