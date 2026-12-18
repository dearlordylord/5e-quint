import type { CharacterBattleMetamagicEffectKind } from "../character-battle-resource-execution.ts";

/** Seeking Spell's effect kind: a missed spell attack roll's reroll. */
export const SEEKING_METAMAGIC_EFFECT_KIND =
  "missed_spell_attack_reroll" satisfies CharacterBattleMetamagicEffectKind;
