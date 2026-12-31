// UNIT-PROFILE-COVERAGE: runtime-owner spell.companion-lifecycle
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.FIND_FAMILIAR_COMPANION_LIFECYCLE
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";

import type {
  BattleHole,
  BattleOrdinaryHole,
  BattleCompanionReappearanceInitiativeHole,
  BattleCompanionReappearancePlacementHole,
  BattleSpawnedCompanionConnectionHole,
  BattleHeldObjectFactsHole,
  BattleSpellAttackFactRequest,
  BattleSpellTargetSpatialFactRequest,
  BattleTargetChoiceHole,
  BattleTargetingSaveInterdictionOutcomeHole,
} from "./battle-state-execution.ts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { CombatantId } from "./identity.ts";
import type { MovementFeet } from "@dnd/shared/types";
import {
  nonEmptyArrayProperty,
  optionalProperty,
} from "./optional-property.ts";

export const COMPANION_TOUCH_DELIVERY_TARGET_LABEL =
  "Familiar touch delivery target";

/**
 * The spell's target question, asked of the familiar that touches the target:
 * it names the familiar's fact in place of the caster's range. A spell that
 * can also touch an object (Remove Curse) reaches only a creature this way: no
 * fact says yet that a familiar touches an object.
 */
export function spawnedCompanionTouchDeliveryTargetHoles(
  holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>,
  familiarId: CombatantId,
): ReadonlyNonEmptyArray<BattleOrdinaryHole>;
export function spawnedCompanionTouchDeliveryTargetHoles(
  holes: readonly BattleHole[],
  familiarId: CombatantId,
): readonly BattleHole[];
export function spawnedCompanionTouchDeliveryTargetHoles(
  holes: readonly BattleHole[],
  familiarId: CombatantId,
): readonly BattleHole[] {
  const asked = holes.filter(({ kind }) => kind !== "objectTargetChoice");
  return asked.map((hole) => {
    if (hole.kind === "targetingSaveInterdictionOutcome")
      return familiarTouchWardHole(hole, familiarId);
    if (hole.kind !== "targetChoice") return hole;
    const { spellTargetSpatialFactRequest, spellAttackFactRequests, ...rest } =
      hole;
    return {
      ...rest,
      ...withoutCasterCover(spellAttackFactRequests),
      label: COMPANION_TOUCH_DELIVERY_TARGET_LABEL,
      requiresTableSpatialFact: true,
      ...(spellTargetSpatialFactRequest === undefined
        ? {}
        : familiarTouchTarget(spellTargetSpatialFactRequest, familiarId)),
    };
  });
}

/** The familiar's fact says the target's cover. */
const withoutCasterCover = (
  requests: readonly BattleSpellAttackFactRequest[] | undefined,
) =>
  nonEmptyArrayProperty(
    "spellAttackFactRequests",
    (requests ?? []).filter(
      (request) => request.kind !== "spellTarget" || request.field !== "cover",
    ),
  );

/**
 * Sanctuary's new target for the spell, which the familiar touches too: it
 * names the familiar's fact in place of the caster's range.
 */
function familiarTouchWardHole(
  hole: BattleTargetingSaveInterdictionOutcomeHole,
  familiarId: CombatantId,
): BattleTargetingSaveInterdictionOutcomeHole {
  const request = hole.spellTargetSpatialFactRequest;
  // Only the caster's own spell meets the ward here.
  if (request?.casterId !== hole.triggeringCombatantId) return hole;
  const targetSpatialFactRequest = familiarTouchRequest(request, familiarId);
  if (hole.replacementTargetKind === "nonAttack") {
    const { spellTargetSpatialFactRequest: _caster, ...rest } = hole;
    return { ...rest, targetSpatialFactRequest };
  }
  const {
    spellTargetSpatialFactRequest: _caster,
    spellAttackFactRequests,
    ...rest
  } = hole;
  return {
    ...rest,
    ...withoutCasterCover(spellAttackFactRequests),
    targetSpatialFactRequest,
  };
}

/** The familiar's fact for a target it touches. */
const familiarTouchRequest = (
  request: BattleSpellTargetSpatialFactRequest,
  familiarId: CombatantId,
) =>
  ({
    kind: "spawnedCompanionTouchSpellTarget",
    ownerId: request.casterId,
    familiarId,
    sourceProcedureRef: request.sourceProcedureRef,
  }) as const;

/** The familiar's fact for the target, and what the spell asks of the target itself. */
function familiarTouchTarget(
  request: BattleSpellTargetSpatialFactRequest,
  familiarId: CombatantId,
): Pick<
  BattleTargetChoiceHole,
  | "targetSpatialFactRequest"
  | "requiresKnownWillingTarget"
  | "asksWhetherTargetIsWilling"
  | "requiresSpiritDecision"
> {
  return {
    targetSpatialFactRequest: familiarTouchRequest(request, familiarId),
    ...optionalProperty(
      "requiresKnownWillingTarget",
      request.requiresKnownWillingTarget,
    ),
    ...optionalProperty(
      "asksWhetherTargetIsWilling",
      request.asksWhetherTargetIsWilling,
    ),
    ...optionalProperty(
      "requiresSpiritDecision",
      request.requiresSpiritDecision,
    ),
  };
}

export function spawnedCompanionConnectionHole(input: {
  readonly ownerId: CombatantId;
  readonly companionId: CombatantId;
  readonly rangeFeet: MovementFeet;
}): BattleSpawnedCompanionConnectionHole {
  const key = `battle:companion:connection:${input.ownerId}:${input.companionId}`;
  return {
    holeInstanceKey: holeInstanceKey(key),
    holeId: holeId(key),
    kind: "spawnedCompanionConnection",
    label: `Familiar within ${input.rangeFeet} feet`,
    ownerId: input.ownerId,
    companionId: input.companionId,
    rangeFeet: input.rangeFeet,
    requiresTableSpatialFact: true,
  };
}

export function companionHeldObjectFactsHole(input: {
  readonly companionId: CombatantId;
}): BattleHeldObjectFactsHole {
  const key = `battle:companion:held-objects:${input.companionId}`;
  return {
    holeInstanceKey: holeInstanceKey(key),
    holeId: holeId(key),
    kind: "heldObjectFacts",
    label: "Familiar held objects",
    actorId: input.companionId,
  };
}

export function companionReappearancePlacementHole(input: {
  readonly ownerId: CombatantId;
}): BattleCompanionReappearancePlacementHole {
  const key = `battle:companion:reappearance-placement:${input.ownerId}`;
  return {
    holeInstanceKey: holeInstanceKey(key),
    holeId: holeId(key),
    kind: "companionReappearancePlacement",
    label: "Companion reappearance space",
    ownerId: input.ownerId,
  };
}

export function companionReappearanceInitiativeHole(input: {
  readonly ownerId: CombatantId;
}): BattleCompanionReappearanceInitiativeHole {
  const key = `battle:companion:reappearance-initiative:${input.ownerId}`;
  return {
    holeInstanceKey: holeInstanceKey(key),
    holeId: holeId(key),
    kind: "companionReappearanceInitiative",
    label: "Companion reappearance Initiative",
    ownerId: input.ownerId,
  };
}
