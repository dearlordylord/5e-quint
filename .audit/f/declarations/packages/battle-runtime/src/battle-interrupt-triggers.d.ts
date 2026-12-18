export declare const BATTLE_INTERRUPT_TRIGGERS: readonly [
  "attackHit",
  "attackDamage",
  "abilityCheckSucceeded",
  "spellCast",
  "saveFailed",
  "afterDamage",
  "creatureFalls",
  "opportunityAttack",
  "reportedReadyTrigger",
];
export type BattleInterruptTrigger = (typeof BATTLE_INTERRUPT_TRIGGERS)[number];
export declare const BATTLE_READIED_SPELL_TRIGGERS: readonly [
  "attackHit",
  "spellCast",
  "saveFailed",
  "afterDamage",
];
export type BattleReadiedSpellTrigger =
  (typeof BATTLE_READIED_SPELL_TRIGGERS)[number];
