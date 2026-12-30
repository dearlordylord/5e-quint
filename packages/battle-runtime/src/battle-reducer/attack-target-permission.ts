// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.THROWN_WEAPON_BOLT
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type { BattleState } from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { attackerHoldsLetAttackTarget } from "./attacker-holds.ts";
import {
  MAGIC_ITEM_MAGICAL_EFFECT_SOURCE,
  magicalEffectTargetsInterdictedByMagicSuppressionEmanation,
} from "./magic-suppression-magical-effect-interdiction.ts";

/**
 * Whether this attack can target the creature, wherever the table places it:
 * what the attacker holds on to allows it, and so does an Antimagic Field.
 */
export function attackMayTarget(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly attack: SupportedAttackActionOption;
}): boolean {
  const { state, targetId, attack } = input;
  return (
    attackerHoldsLetAttackTarget(input) &&
    !(
      attackDealsMagicHitDamageType(attack) &&
      magicalEffectTargetsInterdictedByMagicSuppressionEmanation({
        state,
        source: MAGIC_ITEM_MAGICAL_EFFECT_SOURCE,
        targetIds: [targetId],
      })
    )
  );
}

/**
 * Whether the attack is the choice to deal the damage type of the weapon's
 * magic. SRD 5.2.1 spells.md "Antimagic Field": "Magical properties of magic
 * items don't work inside the aura or on anything inside it", so a hit there
 * deals the weapon's own type.
 */
function attackDealsMagicHitDamageType(
  attack: SupportedAttackActionOption,
): boolean {
  if (attack.kind !== "weapon") return false;
  const { magic, damage } = attack.weapon;
  return (
    magic?.kind === "thrownBoltTemplate" &&
    damage.kind === "dice" &&
    damage.damageType === magic.hitDamageType.to
  );
}
