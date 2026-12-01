// Small leaf helpers shared by creature state and movement speed avoid a cycle
// between those owners.
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SEE_INVISIBILITY_OBSERVER_SIGHT
// KERNEL-COVERAGE: runtime-owner BATTLE.MOVEMENT.FRONTIER_AND_RESOURCE_SPEND

import { combatantConditions } from "../active-effect/condition-ledger.ts";
import {
  hasCondition,
  isIncapacitated,
} from "@dnd/shared-algebras/conditions-algebra";
import { currentActing } from "@dnd/shared-algebras/initiative-algebra";
import { deathSaveStateIsDead } from "@dnd/shared-algebras/death-saves-algebra";
import type { ArmorCategory, HandUse } from "@dnd/shared/types";
import { Match } from "effect";
import { characterEffectiveLoadoutFromOrigin } from "./character-effective-loadout.ts";
import type {
  BattleEquipmentQuery,
  BattleObjectCustodyQuery,
} from "./object-custody-queries.ts";
import {
  type WildShapeArmorClassWornKind,
  wildShapeEquipmentDispositionWearsKind,
  wildShapeFormLimbsCanHandleObjects,
} from "./wild-shape-equipment.ts";
import {
  type BattleSeeInvisibleEtherealWitness,
  type BattleSeeInvisibleObjectWitness,
  type BattleCreatureState,
  type BattleGrappleEndingCause,
  type BattleGrappleLink,
  type BattleHand,
  type BattleState,
  type CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import type { CharacterBattleLoadoutRef } from "../character-creature-execution-facts.ts";
import type { BattleObjectId, CombatantId } from "../identity.ts";
import type { ActiveDruidWildShape } from "./druid-wild-shape-types.ts";

export function combatantCanSee(
  state: BattleState,
  viewerId: CombatantId,
  seenId: CombatantId,
): boolean {
  const viewer = state.combatants.get(viewerId);
  if (viewer === undefined) {
    return false;
  }
  const seen = state.combatants.get(seenId);
  const invisibleBenefitDenied = combatantInvisibleBenefitDenied(seen);
  return (
    seen !== undefined &&
    !hasCondition(combatantConditions(viewer), "blinded") &&
    (seen.hidden === null || invisibleBenefitDenied) &&
    (!hasCondition(combatantConditions(seen), "invisible") ||
      invisibleBenefitDenied ||
      combatantHasSeeInvisibleAndEtherealEffect(viewer))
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

export function seeInvisibleRevealsInvisibleObject(
  state: BattleState,
  witness: BattleSeeInvisibleObjectWitness,
): boolean {
  return (
    combatantHasSeeInvisibleAndEtherealEffect(
      state.combatants.get(witness.observerId),
    ) &&
    witness.objectHasInvisibleCondition &&
    witness.hasSightLine &&
    !witness.blockedByOpaqueCover
  );
}

export function seeInvisibleRevealsEtherealWitness(
  state: BattleState,
  witness: BattleSeeInvisibleEtherealWitness,
): boolean {
  return (
    combatantHasSeeInvisibleAndEtherealEffect(
      state.combatants.get(witness.observerId),
    ) &&
    witness.targetPlane === "ethereal" &&
    witness.hasSightLine &&
    !witness.blockedByOpaqueCover
  );
}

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

export function currentActorId(state: BattleState): CombatantId {
  return currentActing(state.initiative);
}

export function combatantWearingArmorCategory(
  state: BattleState,
  combatant: BattleCreatureState,
  category: ArmorCategory,
): boolean {
  return (
    combatantArmorWearIsEffective(state, combatant) &&
    combatant.armorClass.base.kind === "armor" &&
    combatant.armorClass.base.category === category
  );
}

export function combatantWearingArmor(
  state: BattleState,
  combatant: BattleCreatureState,
): boolean {
  return (
    combatantArmorWearIsEffective(state, combatant) &&
    combatant.armorClass.base.kind === "armor"
  );
}

function combatantArmorWearIsEffective(
  state: BattleState,
  combatant: BattleCreatureState,
): boolean {
  if (
    combatantActiveDruidWildShape(combatant) !== null &&
    !combatantDruidWildShapeEquipmentWearsKind(combatant, "armor")
  ) {
    return false;
  }
  if (
    combatant.origin.kind === "character" &&
    combatant.origin.selectedLoadout.armor !== undefined &&
    characterEffectiveLoadoutFromOrigin(
      state,
      combatant.combatantId,
      combatant.origin,
    ).armor === undefined
  ) {
    return false;
  }
  return true;
}

export function combatantWieldingShield(
  state: BattleState,
  combatant: BattleCreatureState,
): boolean {
  if (
    combatantActiveDruidWildShape(combatant) !== null &&
    !combatantDruidWildShapeEquipmentWearsKind(combatant, "shield")
  ) {
    return false;
  }
  if (
    combatant.origin.kind === "character" &&
    combatant.origin.selectedLoadout.shield !== undefined &&
    characterEffectiveLoadoutFromOrigin(
      state,
      combatant.combatantId,
      combatant.origin,
    ).shield === undefined
  ) {
    return false;
  }
  return (
    combatant.armorClass.leftHandUse === "shield" ||
    combatant.armorClass.rightHandUse === "shield"
  );
}

export function grappledBy(
  state: BattleState,
  targetId: CombatantId,
): BattleGrappleLink | undefined {
  return state.grapples.find((grapple) => grapple.targetId === targetId);
}

export function combatantHandUses(
  state: BattleObjectCustodyQuery,
  combatant: BattleCreatureState,
  grapples: readonly BattleGrappleLink[],
): { readonly left: HandUse; readonly right: HandUse } {
  const leftHandUse = combatantWildShapeEffectiveHandUse(
    combatant,
    combatant.armorClass.leftHandUse,
  );
  const rightHandUse = combatantWildShapeEffectiveHandUse(
    combatant,
    combatant.armorClass.rightHandUse,
  );
  const unheld =
    combatant.origin.kind === "character"
      ? unheldLoadoutObjects(
          combatant.origin.selectedLoadout,
          characterEffectiveLoadoutFromOrigin(
            state,
            combatant.combatantId,
            combatant.origin,
          ),
        )
      : NO_UNHELD_LOADOUT_OBJECTS;
  return {
    left: handUseForOccupancy(
      handUseWithUnheldLoadout(leftHandUse, unheld),
      grapples.some(
        (grapple) =>
          grapple.grapplerId === combatant.combatantId &&
          grapple.hand === "left",
      ),
    ),
    right: handUseForOccupancy(
      handUseWithUnheldLoadout(rightHandUse, unheld),
      grapples.some(
        (grapple) =>
          grapple.grapplerId === combatant.combatantId &&
          grapple.hand === "right",
      ),
    ),
  };
}

/** The first hand, left before right, that holds nothing and grapples nothing. */
export function firstFreeHand(
  state: BattleState,
  combatant: BattleCreatureState,
  grapples: readonly BattleGrappleLink[],
): BattleHand | undefined {
  const hands = combatantHandUses(state, combatant, grapples);
  if (hands.left === "free") return "left";
  if (hands.right === "free") return "right";
  return undefined;
}

/** Which of a character's selected loadout hand objects it no longer holds. */
export type UnheldLoadoutObjects = {
  readonly shield: boolean;
  readonly offHandWeapon: boolean;
  readonly mainWeapon: boolean;
};

const NO_UNHELD_LOADOUT_OBJECTS: UnheldLoadoutObjects = {
  shield: false,
  offHandWeapon: false,
  mainWeapon: false,
};

/** The selected loadout hand objects that the effective loadout no longer holds. */
export function unheldLoadoutObjects(
  selected: CharacterBattleLoadoutRef,
  effective: CharacterBattleLoadoutRef,
): UnheldLoadoutObjects {
  return {
    shield: selected.shield !== undefined && effective.shield === undefined,
    offHandWeapon:
      selected.offHandWeapon !== undefined &&
      effective.offHandWeapon === undefined,
    mainWeapon: selected.weapon !== undefined && effective.weapon === undefined,
  };
}

/**
 * A loadout object no longer held (on the ground or stowed) no longer occupies
 * its hand. A main weapon held with the `two_handed` grip occupies both, so it
 * frees both.
 */
export function handUseWithUnheldLoadout(
  handUse: HandUse,
  unheld: UnheldLoadoutObjects,
): HandUse {
  return Match.value(handUse).pipe(
    Match.when("shield", () => (unheld.shield ? "free" : handUse)),
    Match.when("offWeapon", () => (unheld.offHandWeapon ? "free" : handUse)),
    Match.when("mainWeapon", () => (unheld.mainWeapon ? "free" : handUse)),
    Match.whenOr("free", "grapple", "spellCreatedHeldObject", () => handUse),
    Match.exhaustive,
  );
}

function combatantWildShapeEffectiveHandUse(
  combatant: BattleCreatureState,
  handUse: HandUse,
): HandUse {
  const activeForm = combatantActiveDruidWildShape(combatant);
  if (activeForm === null) return handUse;
  const wildShapeEffect = activeForm.effect;
  return Match.value(handUse).pipe(
    Match.when("shield", () =>
      combatantDruidWildShapeEquipmentWearsKind(combatant, "shield")
        ? handUse
        : "free",
    ),
    Match.when("mainWeapon", () =>
      wildShapeFormLimbsCanHandleObjects(wildShapeEffect.formLimbs) &&
      wildShapeEquipmentDispositionWearsKind(
        wildShapeEffect.equipmentDisposition,
        "mainWeapon",
      )
        ? handUse
        : "free",
    ),
    Match.when("offWeapon", () =>
      wildShapeFormLimbsCanHandleObjects(wildShapeEffect.formLimbs) &&
      wildShapeEquipmentDispositionWearsKind(
        wildShapeEffect.equipmentDisposition,
        "offHandWeapon",
      )
        ? handUse
        : "free",
    ),
    Match.when("free", () => handUse),
    Match.when("grapple", () => handUse),
    Match.when("spellCreatedHeldObject", () => handUse),
    Match.exhaustive,
  );
}

export function combatantActiveDruidWildShape(
  combatant: BattleCreatureState | undefined,
): ActiveDruidWildShape | null {
  if (
    combatant === undefined ||
    combatant.origin.kind !== "character" ||
    !combatantHasUnendedDruidWildShapeEffect(combatant)
  ) {
    return null;
  }
  for (const effect of combatant.activeEffects) {
    if (effect.kind !== "druidWildShapeForm") continue;
    const admission = combatant.origin.druidWildShapeAvailableForms?.find(
      (candidate) => candidate.execution.scopeRef === effect.formScopeRef,
    );
    if (admission !== undefined) {
      return { effect, admission };
    }
  }
  return null;
}

function combatantDruidWildShapeEquipmentWearsKind(
  combatant: BattleCreatureState,
  kind: WildShapeArmorClassWornKind,
): boolean {
  const activeForm = combatantActiveDruidWildShape(combatant);
  if (activeForm === null) {
    return false;
  }
  return wildShapeEquipmentDispositionWearsKind(
    activeForm.effect.equipmentDisposition,
    kind,
  );
}

export function combatantHasUnendedDruidWildShapeEffect(
  combatant: BattleCreatureState,
): boolean {
  return (
    combatant.activeEffects?.some(
      (effect) => effect.kind === "druidWildShapeForm",
    ) === true &&
    Number(combatant.hp) > 0 &&
    !isIncapacitated(combatantConditions(combatant)) &&
    (combatant.zeroHpLifecycle === undefined ||
      !zeroHpLifecycleIsTerminal(combatant))
  );
}

function handUseForOccupancy(
  occupancy: HandUse,
  occupiedByGrapple: boolean,
): HandUse {
  if (occupiedByGrapple) return "grapple";
  return occupancy;
}

export function normalizeBattleGrapples(state: BattleState): BattleState {
  const grapples = state.grapples.filter((grapple) => {
    const grappler = state.combatants.get(grapple.grapplerId);
    const target = state.combatants.get(grapple.targetId);
    return (
      grappler !== undefined &&
      target !== undefined &&
      grappleEndingCause(grappler, target) === null
    );
  });
  return grapples.length === state.grapples.length
    ? state
    : { ...state, grapples };
}

/**
 * Why a grapple between these two combatants ends on its own, or null if it
 * holds. SRD Grappling, "Ending a Grapple": the condition ends if the grappler
 * has the Incapacitated condition. A dead creature is an object, so neither a
 * dead grappler nor a dead target is in a grapple.
 */
export function grappleEndingCause(
  grappler: BattleCreatureState,
  target: BattleCreatureState,
): BattleGrappleEndingCause | null {
  if (isIncapacitated(combatantConditions(grappler)))
    return "grapplerIncapacitated";
  if (
    zeroHpLifecycleIsTerminal(grappler) ||
    zeroHpLifecycleIsTerminal(target)
  ) {
    return "combatantDead";
  }
  return null;
}

export function zeroHpLifecycleIsTerminal(
  combatant: BattleCreatureState,
): boolean {
  return Match.value(combatant.zeroHpLifecycle).pipe(
    Match.when({ policy: "diesAtZeroHp" }, () => combatant.hp === 0),
    Match.when({ policy: "usesDeathSavingThrows" }, (lifecycle) =>
      deathSaveStateIsDead(lifecycle.deathSaves),
    ),
    Match.exhaustive,
  );
}

export function combatantCanTakeActions(
  combatant: BattleCreatureState | undefined,
): combatant is BattleCreatureState {
  return (
    combatant != null &&
    !isIncapacitated(combatantConditions(combatant)) &&
    !zeroHpLifecycleIsTerminal(combatant)
  );
}

export function combatantCanTakeReactions(
  combatant: BattleCreatureState | undefined,
): boolean {
  return (
    combatantCanTakeActions(combatant) &&
    combatant.reactionAvailable &&
    !combatant.activeEffects.some(
      (effect) => effect.kind === "saveGatedTurnConstraintBundle",
    )
  );
}

/** A held weapon has both operating hands, without borrowing an occupied hand. */
export function weaponIsHeldWithTwoHands(
  state: BattleEquipmentQuery,
  actor: CharacterBattleCreatureState,
  objectId: BattleObjectId,
): boolean {
  const weapon = characterEffectiveLoadoutFromOrigin(
    state,
    actor.combatantId,
    actor.origin,
  ).weapon;
  const hands = combatantHandUses(state, actor, state.grapples);
  return (
    weapon?.itemId === objectId &&
    weapon.grip === "two_handed" &&
    hands.left === "mainWeapon" &&
    hands.right === "mainWeapon"
  );
}
