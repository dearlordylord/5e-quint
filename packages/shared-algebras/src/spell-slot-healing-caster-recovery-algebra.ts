import { Hp, type SpellSlotLevel } from "@dnd/shared/types";

export function spellSlotHealingCasterRecoveryAmount(
  flatHealing: 2,
  slotLevel: SpellSlotLevel,
): Hp {
  return Hp(flatHealing + Number(slotLevel));
}
