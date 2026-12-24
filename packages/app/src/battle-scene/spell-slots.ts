import type { BattlePresentedCreatureSnapshot } from "@dnd/battle-runtime"
import type { SpellSlotPool } from "@dnd/shared/types"

export interface CreatureSpellSlots {
  readonly current: number
  readonly level: number
  readonly max: number
  readonly slotPool: SpellSlotPool
}

/** A character's Spell Slots, one entry for each level of each pool. */
export function creatureSpellSlots({ origin }: BattlePresentedCreatureSnapshot): ReadonlyArray<CreatureSpellSlots> {
  if (origin.kind !== "character" || origin.spellcasting === null) return []
  return origin.spellcasting.spellSlots.map((slot) => ({
    current: Math.max(0, Number(slot.count) - Number(slot.expended)),
    level: Number(slot.spellLevel),
    max: Number(slot.count),
    slotPool: slot.slotPool
  }))
}
