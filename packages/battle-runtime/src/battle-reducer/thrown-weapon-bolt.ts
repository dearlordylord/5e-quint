// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.THROWN_WEAPON_BOLT
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.thrown-weapon-bolt
// A magic weapon thrown as a bolt in the place of an attack of the Attack
// action. RAW (SRD 5.2.1, magic-items.md, "Javelin of Lightning"): "When you
// throw this weapon at a target no farther than 120 feet from you, you can
// forgo making a ranged attack roll and instead turn the weapon into a bolt of
// lightning. This bolt forms a 5-foot-wide Line between you and the target. The
// target and each other creature in the Line (excluding you) makes a DC 13
// Dexterity saving throw". "Immediately after dealing this damage, the weapon
// reappears in your hand. This property can't be used again until the next
// dawn." Which throws can become a bolt is ASSUMPTIONS.md A170.
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";

import type { BoundCharacterWeaponAttackActionOption } from "../battle-action-options.ts";
import type {
  BattleActDiscoveryCandidate,
  BattleState,
  BattleUnitFeatureSavingThrowOutcomeHole,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import {
  LOADOUT_WEAPON_SLOTS,
  type AttackWeaponChange,
  type BattleSubject,
} from "../battle-subjects.ts";
import type { WeaponThrownBoltTemplateMagic } from "../character-weapon-execution-schema.ts";
import type { BattleObjectId, CombatantId } from "../identity.ts";
import {
  combatantCanTakeActions,
  currentActorId,
} from "./creature-state-leaves.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import { damageTakenReactionRequestsField } from "./damage-taken-reaction-requests.ts";
import { activeDruidWildShapeEffect } from "./druid-wild-shape.ts";
import { combatantIdsReachableBy } from "./enclosing-barrier.ts";
import { itemMagicReaches } from "./item-area-save-damage.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-membership.ts";
import { MAGIC_ITEM_MAGICAL_EFFECT_SOURCE } from "./magic-suppression-magical-effect-interdiction.ts";
import { battleObjectIsOnGround } from "./object-custody-queries.ts";
import {
  offeredOtherOwnedWeaponAttacks,
  ownedWeaponChangeIssue,
  ownedWeaponIsHeld,
} from "./owned-weapon-custody.ts";
import { unitFeatureSavingThrowProjection } from "./unit-feature-saving-throw.ts";
import { loadoutHasUsableHeldWeaponItem } from "./wild-shape-equipment.ts";

export type WeaponBoltThrowSubject = Extract<
  BattleSubject,
  { readonly tag: "runtimeCommand"; readonly command: "throwWeaponAsBolt" }
>;

export type BoltSaveHole = Extract<
  BattleUnitFeatureSavingThrowOutcomeHole,
  { readonly areaInput: { readonly lineToTarget: object } }
>;

/** A weapon that its owner can throw as a bolt now. */
export type ThrowableWeapon = {
  readonly attack: BoundCharacterWeaponAttackActionOption;
  readonly bolt: WeaponThrownBoltTemplateMagic["bolt"];
  /** How a carried weapon comes to hand, or null for one already held. */
  readonly draw: Extract<AttackWeaponChange, { readonly kind: "equip" }> | null;
};

/** The thrower, when an attack of its Attack action can become a bolt now. */
export function boltThrower(
  state: BattleState,
  actorId: CombatantId,
): CharacterBattleCreatureState | undefined {
  const thrower = state.combatants.get(actorId);
  return isCharacterBattleCreatureState(thrower) &&
    actorId === currentActorId(state) &&
    state.currentTurnStart === "started" &&
    combatantCanTakeActions(state, thrower) &&
    canSpendAction(state.currentTurnResources, "attack") &&
    !combatantInsideActiveMagicSuppressionEmanation(state, actorId)
    ? thrower
    : undefined;
}

/**
 * The weapon with a bolt left, held or drawn for the throw. SRD 5.2.1
 * equipment.md "Thrown": "you can draw that weapon as part of the attack". A
 * Wild Shape form throws only a weapon that it wields: classes.md, "Worn
 * equipment functions as normal".
 */
export function throwableWeapon(
  state: BattleState,
  thrower: CharacterBattleCreatureState,
  attack: BoundCharacterWeaponAttackActionOption,
): ThrowableWeapon | undefined {
  const { magic } = attack.weapon;
  if (magic?.kind !== "thrownBoltTemplate" || magic.boltState !== "ready")
    return undefined;
  const { combatantId: actorId } = thrower;
  const { weaponObjectId: objectId } = attack;
  if (ownedWeaponIsHeld(state, thrower, objectId))
    return loadoutHasUsableHeldWeaponItem({
      loadout: thrower.origin.selectedLoadout,
      activeWildShape: activeDruidWildShapeEffect(state, thrower),
      itemId: objectId,
    })
      ? { attack, bolt: magic.bolt, draw: null }
      : undefined;
  if (battleObjectIsOnGround(state, actorId, objectId)) return undefined;
  const draw = LOADOUT_WEAPON_SLOTS.map(
    (slot) => ({ kind: "equip", objectId, slot }) as const,
  ).find((equip) => ownedWeaponChangeIssue(state, actorId, equip) === null);
  return draw === undefined ? undefined : { attack, bolt: magic.bolt, draw };
}

/** One act for each weapon that can become a bolt; like copies are offered once. */
export function weaponBoltThrowActs(
  state: BattleState,
  actorId: CombatantId,
): readonly BattleActDiscoveryCandidate[] {
  const thrower = boltThrower(state, actorId);
  if (thrower === undefined) return [];
  const { attack, offHandAttack } = thrower.origin;
  return [
    attack,
    offHandAttack ?? null,
    ...offeredOtherOwnedWeaponAttacks(state, thrower),
  ].flatMap((candidate) => {
    const throwable =
      candidate === null
        ? undefined
        : throwableWeapon(state, thrower, candidate);
    if (throwable === undefined) return [];
    const save = boltSaveHole(state, actorId, throwable);
    return save.targetIds.length === 0
      ? []
      : [
          {
            subject: {
              tag: "runtimeCommand" as const,
              actorId,
              command: "throwWeaponAsBolt" as const,
              weaponObjectId: throwable.attack.weaponObjectId,
            },
            initialHoles: [save],
          },
        ];
  });
}

/** A weapon becomes a bolt once a battle at most: no dawn comes during one. */
export function boltHoleKey(
  state: BattleState,
  actorId: CombatantId,
  weaponObjectId: BattleObjectId,
  step: "save" | "damage",
) {
  const occurrence = JSON.stringify([state.battleId, actorId, weaponObjectId]);
  const key = `battle:thrown-weapon-bolt:${occurrence}:${step}`;
  return { holeId: holeId(key), holeInstanceKey: holeInstanceKey(key) };
}

/** The save of every creature but the thrower that the bolt's magic can reach. */
export function boltSaveHole(
  state: BattleState,
  actorId: CombatantId,
  { attack, bolt }: ThrowableWeapon,
): BoltSaveHole {
  const { save, targetRangeFeet, lineWidthFeet } = bolt;
  const targetIds = combatantIdsReachableBy(state, actorId).filter(
    (targetId) => targetId !== actorId && itemMagicReaches(state, targetId),
  );
  return {
    kind: "savingThrowOutcome",
    ...boltHoleKey(state, actorId, attack.weaponObjectId, "save"),
    label: `Thrown weapon bolt ${save.ability.toUpperCase()} Saving Throws`,
    areaInput: {
      kind: "areaMembership",
      originAnchorId: actorId,
      lineToTarget: { targetRangeFeet, widthFeet: lineWidthFeet },
    },
    ...unitFeatureSavingThrowProjection({
      state,
      actorId,
      targetIds,
      ability: save.ability,
      dc: { kind: "fixed", dc: save.dc },
      against: MAGIC_ITEM_MAGICAL_EFFECT_SOURCE,
    }),
    ...damageTakenReactionRequestsField(state, {
      damageSourceId: actorId,
      damagedIds: targetIds,
      distanceIsAsked: false,
    }),
  };
}
