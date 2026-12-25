// What a player calls an effect whose spell, feature or item nothing in the
// battle names any more, such as a wound whose monster has left.
import type { BattleActiveEffect } from "./types.ts";

type NamedByItsFacts = "condition" | "damageResistance";

/** Every kind needs its words: a new one doesn't compile without them. */
const EFFECT_WORDS: Readonly<
  Record<Exclude<BattleActiveEffect["kind"], NamedByItsFacts>, string>
> = {
  abilityCheckRollMode: "advantage or disadvantage on ability checks",
  abilityD20TestRollModeEndTurnSave: "disadvantage on tests with one ability",
  abilityScoreFloor: "raised Strength",
  afterHitDamageAndIllumination: "glow that shows it to its attackers",
  areaMovementDistanceDamage: "area that hurts whoever moves in it",
  attachedMonster: "monster attached to it",
  attackAndAbilityCheckRollModeEndTurnSave:
    "disadvantage on attack rolls and ability checks",
  bardicInspirationDie: "Bardic Inspiration die",
  burning: "burning",
  climbingCheckAdvantage: "advantage on climbing",
  compelledNextTurnBehavior: "command for its next turn",
  conditionImmunity: "immunity to a condition",
  conditionSavingThrowRollMode:
    "advantage on saving throws against a condition",
  controlledVerticalSuspension: "levitation",
  creatureTypeProtection: "protection from some kinds of creatures",
  d20RollModifier: "bonus or penalty to d20 rolls",
  deathSavingThrowAdvantage: "advantage on Death Saving Throws",
  directionalPersistentArea: "area with a direction",
  druidWildShapeForm: "Wild Shape",
  duplicateHitInterception: "illusory duplicates",
  fallingCreatureMitigationReaction: "slowed fall",
  fixedCostMovementReplacement: "long jump for 10 feet of movement",
  glyphDurableOccurrence: "magic glyph",
  grantedAreaSaveDamageAction: "action that strikes an area",
  heldLight: "light in its hand",
  hitPointMaximumIncrease: "raised Hit Point maximum",
  hitPointRegainMaximized: "highest healing from every die",
  hitPointRegainPrevented: "no healing",
  invisibleBenefitDenied: "no benefit from being Invisible",
  linkedDefenseResistanceDamageShare: "shared damage",
  magicSuppressionEmanation: "field without magic",
  magicalDarknessPointOrigin: "unnaturally dark area",
  meleeHitRetaliatoryDamage: "damage to whoever hits it in melee",
  movableLightManifestation: "moving lights",
  nextAttackRollAgainstSelf: "changed next attack roll against it",
  nextAttackRollBySelf: "changed next attack roll",
  opportunityAttackDenied: "no Opportunity Attacks",
  paladinDivineSense: "Divine Sense",
  paladinSacredWeapon: "Sacred Weapon",
  perceptionGatedAttackRollDefense: "disadvantage on attack rolls against it",
  persistentAreaSaveComposite: "dangerous area",
  persistentAreaSaveCondition: "dangerous area",
  persistentAreaSaveConditionEscape: "area that holds creatures",
  persistentAreaSaveDamage: "area that deals damage",
  persistentAreaTrait: "area with an effect",
  possession: "possession",
  reactionsDenied: "no Reactions",
  rolledTurnBehavior: "rolled behavior on its turns",
  saveGatedTargetProjection: "outline that shows it",
  saveGatedTurnConstraintBundle: "slowed turns",
  savingThrowRollMode: "advantage on saving throws",
  seeInvisibleAndEthereal: "sight of the invisible",
  selfAttackRollAndAbilityCheckRollMode:
    "disadvantage on attack rolls and ability checks",
  selfTransformation: "changed body",
  smotheringGrapple: "smothering",
  sourceDamageRollPenalty: "weakened damage",
  spatialMeleeSpellAttackProxy: "floating weapon made by magic",
  spawnedCompanionSharedSenses: "senses shared with a familiar",
  specialSpeedGrant: "climbing, swimming or flying",
  speedModifier: "changed Speed",
  spellArmorClassBonus: "changed Armor Class",
  spellArmorClassFloor: "lowest Armor Class",
  spellBaseArmorClass: "magical armor",
  spellBonusActionStandardAction: "extra Bonus Action",
  spellConcentrationDuration: "spell",
  spellCreatedHeldObject: "magic object in its hand",
  spellCreatureSizeChange: "changed size",
  spellCurse: "curse",
  spellDamageReduction: "reduced damage",
  spellDamageZeroHitPointProtection: "protection from dropping to 0 Hit Points",
  spellEmanationAura: "aura",
  spellEndTargetState: "lost turn when the spell ends",
  spellGrantedActionResource: "extra action",
  spellMarkedDamageRider: "extra damage to a marked creature",
  spellObjectContactDamage: "hot metal",
  spellShapeShiftedForm: "changed form",
  spellSiphoningAttack: "draining touch",
  spellTurnEndDamage: "damage at the end of its turn",
  spellTurnStartDamageAndSave: "damage at the start of its turns",
  spellWeaponAttackOverride: "weapon changed by magic",
  spellWeaponDamageRider: "extra weapon damage",
  targetingSaveInterdiction: "protection from attacks",
  temporaryAbilityCheckRollMode: "advantage on some ability checks",
  turnStartTemporaryHitPoints: "Temporary Hit Points on each of its turns",
  unhinderedMovement: "free movement",
  vexNextAttackRoll: "Vex",
  weaponAttackDamageEnhancement: "weapon made stronger by magic",
  wound: "bleeding wound",
};

export function activeEffectWords(effect: BattleActiveEffect): string {
  if (effect.kind === "condition") return effect.conditions.join(" and ");
  return effect.kind === "damageResistance"
    ? `resistance to ${effect.damageType} damage`
    : EFFECT_WORDS[effect.kind];
}
