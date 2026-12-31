// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.unarmed-strike-damage-type-choice
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.OUTCOME_TRIGGER
import { mapReadonlyNonEmptyArray } from "../readonly-non-empty-array.ts";
import { explicitThrownWeaponDelivery } from "../weapon-attack-delivery.ts";
import type { JudgedAttackRoll } from "./attack-roll.ts";
// The mutual import cycle with statblock.ts is tolerated
// because all imported bindings are function values used only at call time.
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-ATTACK-PROCEDURE-001 RAW-STAT-BLOCK-DAMAGE-PROCEDURE-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.attack-procedure
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.hunters-prey
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ATTACK_PROCEDURE BATTLE.STAT_BLOCK.ALTERNATIVE_DAMAGE
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.THROWN_WEAPON_ATTACK

import { Match } from "effect";
import {
  nonEmptyArrayProperty,
  optionalProperty,
} from "../optional-property.ts";
import { attackBonus, movementFeet, type AttackBonus } from "@dnd/shared/types";
import type { DamageType, DiceExpr } from "@dnd/surface/surface/types";
import {
  d20TestRollsEqual,
  d20TestRollMode,
  type AttackRollResult,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  ATTACK_DAMAGE_DIE_FLOOR_SUPPORT_PROFILE,
  ATTACK_ROLL_MISS_TO_HIT_REPLACEMENT_SUPPORT_PROFILE,
  HUNTERS_PREY_SUPPORT_PROFILE,
  PASSIVE_RANGED_ATTACK_ROLL_BONUS_SUPPORT_PROFILE,
  WEAPON_DAMAGE_DICE_ROLL_CHOICE_SUPPORT_PROFILE,
} from "../unit-feature-execution-constants.ts";
import type { UnitFeatureProcedureExecution } from "../character-execution-queries.ts";
import {
  attackOutcomeTriggerFires,
  attackWeaponFacts,
  type AttackGrant,
  type AttackMadeWith,
  type AttackOutcomeFacts,
  type AttackOutcomeTrigger,
  type AttackTargetKind,
} from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import {
  UNARMED_STRIKE_NAME,
  type BoundSupportedAttackActionOption,
  type AdmittedThrownWeaponDelivery,
  type BoundCharacterUnarmedStrikeActionOption,
  type CharacterUnarmedStrikeActionOption,
  type CharacterWeaponAttackActionOption,
  type SelectedStatBlockAttackDamage,
  type SelectedStatBlockAttackDamageComponent,
  type StatBlockAttackActionOption,
  type SupportedAttackActionOption,
  type SupportedStatBlockAttackRollMechanics,
} from "../battle-action-options.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { statBlockProcedureBinding } from "../stat-block-execution-state.ts";
import { sameBattleSubject, type BattleSubject } from "../battle-subjects.ts";
import {
  type AttackDamageRider,
  type OfferedAttackDamageRider,
  type AttackTargetConstraint,
  type BattleAttackHostSubject,
  type AttackRollMissToHitReplacement,
  type BattleAttackRollHole,
  type BattleAttackRollResult,
  type BattleDamageTypeChoiceHole,
  type CharacterBattleCreatureState,
  type BattleCreatureState,
  type BattleState,
  type BattleTargetSpatialFact,
  type BattleTurnResources,
  type PendingAttackRollMissToHitReplacementContext,
  type SpellTargetDamageRider,
  type SpellAttackDamageComponent,
  type WeaponDamageDiceRollChoiceFill,
} from "../battle-state-execution.ts";
import { type AttackDamageDieFloorChoiceFill } from "./attack-damage-die-floor-choice.ts";
import {
  combatantCanTakeActions,
  currentActorId,
} from "./creature-state-leaves.ts";
import { combatantActiveDruidWildShape } from "./druid-wild-shape-form-state.ts";
import { spellAttackRange } from "../procedure-execution/spell-attack-kind.ts";
import type { SpellAttackKind } from "../active-effect/execution-vocabulary.ts";
import type { BattleActiveEffectSource } from "../active-effect/source.ts";
import type { BattleTurnAnchor } from "../active-effect/types.ts";
import type { LaterSpellDamageRollSource } from "./spell-damage-roll-ability-modifier-uses.ts";
import {
  isCharacterBattleCreatureState,
  ongoingFeatureProfileForSourceKey,
} from "./creature-state-queries.ts";
import {
  activeRageDamageBonusForFrenzy,
  ongoingFeatureProfileIsRecklessAttackForFrenzy,
} from "./barbarian-frenzy.ts";
import { STANDARD_CREATURE_MELEE_REACH_FEET } from "./domain-constants.ts";
import { combatantIsMissingHitPoints } from "./hit-point-maximum.ts";
import {
  FRENZY_DAMAGE_TYPE_HOLE_ID,
  FRENZY_DAMAGE_TYPE_HOLE_INSTANCE,
} from "./battle-runtime-protocol.ts";
import { giantAncestryDamageRiders } from "./giant-ancestry-after-hit.ts";

const byTag = Match.discriminator("tag");

export function supportedStatBlockAttackTargetConstraint(
  attack: SupportedStatBlockAttackRollMechanics,
): AttackTargetConstraint {
  return Match.value(attack).pipe(
    Match.when({ attackType: "melee" }, (meleeAttack) => ({
      kind: "meleeReach" as const,
      reachFeet: movementFeet(meleeAttack.reachFeet),
    })),
    Match.when({ attackType: "ranged" }, (rangedAttack) => ({
      kind: "rangedRange" as const,
      normalFeet: movementFeet(rangedAttack.rangeFeet.normal),
      longFeet: movementFeet(rangedAttack.rangeFeet.long),
    })),
    Match.exhaustive,
  );
}

export function statBlockAttackDamage(
  attack: StatBlockAttackActionOption,
): SelectedStatBlockAttackDamage {
  return attack.attack.onHit.damage;
}

export function statBlockAttackTargetConstraint(
  attack: StatBlockAttackActionOption,
): AttackTargetConstraint {
  return supportedStatBlockAttackTargetConstraint(attack.attack);
}

export function statBlockAttackBonus(
  attack: StatBlockAttackActionOption,
): AttackBonus {
  return attackBonus(attack.attack.attackBonus.value);
}

export function attackTargetConstraint(
  attack: SupportedAttackActionOption,
): AttackTargetConstraint {
  return Match.value(attack).pipe(
    Match.when({ kind: "statBlockAttack" }, (option) =>
      statBlockAttackTargetConstraint(option),
    ),
    Match.when({ kind: "weapon" }, (option) =>
      weaponAttackTargetConstraint(option),
    ),
    Match.when({ kind: "unarmedStrike" }, () => ({
      kind: "meleeReach" as const,
      reachFeet: STANDARD_CREATURE_MELEE_REACH_FEET,
    })),
    Match.exhaustive,
  );
}

/** The target kind of an attack whose caller holds the creature it attacked. */
export const CREATURE_ATTACK_TARGET = "creature" satisfies AttackTargetKind;

/** The grant of an attack the Attack action makes. */
export const ATTACK_ACTION_GRANT =
  "attackAction" as const satisfies AttackGrant;

/**
 * The grant of another attack with the same weapon that an earlier attack lets
 * its attacker make (Cleave, Horde Breaker). The earlier attack's host subject
 * also hosts this attack, so its grant is not the subject's.
 */
export const ADDITIONAL_WEAPON_ATTACK_GRANT =
  "additionalWeaponAttack" as const satisfies AttackGrant;

/**
 * The act that granted the attack a host subject makes: the act's own rule
 * lets its attacker make this attack.
 */
export function attackGrantForHostSubject(
  subject: BattleAttackHostSubject,
): AttackGrant {
  return Match.value(subject).pipe(
    Match.when({ tag: "action" }, () => ATTACK_ACTION_GRANT),
    Match.when({ tag: "companionAttack" }, () => "companionAttack" as const),
    Match.when(
      { tag: "bonusAction", action: "offHandAttack" },
      () => "lightWeaponExtraAttack" as const,
    ),
    Match.when(
      { tag: "attackActionOffHandAttack" },
      () => "lightWeaponExtraAttack" as const,
    ),
    Match.when(
      { tag: "bonusAction", action: "martialArtsUnarmedStrike" },
      () => "martialArtsBonusUnarmedStrike" as const,
    ),
    Match.when(
      { tag: "monkFocusFlurryOfBlowsStrike" },
      () => "flurryOfBlows" as const,
    ),
    Match.when({ tag: "actionSpell" }, () => "spell" as const),
    Match.when({ tag: "bonusActionSpell" }, () => "spell" as const),
    Match.when(
      { tag: "runtimeCommand", command: "opportunityAttack" },
      () => "opportunityAttack" as const,
    ),
    Match.when(
      { tag: "runtimeCommand", command: "releaseReadiedAttack" },
      () => "readiedAttack" as const,
    ),
    Match.when(
      { tag: "runtimeCommand", command: "retaliationAttack" },
      () => "retaliationAttack" as const,
    ),
    Match.exhaustive,
  );
}

/**
 * The facts of any attack a creature makes that an Attack Outcome Trigger's
 * filter reads: what it is made with, whether its attack roll is melee or
 * ranged, what it is made against, the ability its roll uses, whether it is
 * made on the attacker's turn, the act that granted it, and whether its weapon
 * has a mastery property the attacker can use. A weapon option carries
 * `masteryProperty` only when the attacker can use it.
 */
export function attackOutcomeFactsForAttack(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
  target: AttackTargetKind,
  grantedBy: AttackGrant,
): AttackOutcomeFacts {
  return {
    ...attackMadeWith(state, attackerId, attack),
    grantedBy,
    attackRange: Match.value(attackTargetConstraint(attack)).pipe(
      Match.when({ kind: "meleeReach" }, () => "melee" as const),
      Match.when({ kind: "rangedRange" }, () => "ranged" as const),
      Match.exhaustive,
    ),
    target,
    attackAbility: attackRollAbility(attack),
    turn: attackTurn(state, attackerId),
  };
}

/**
 * The facts of a spell's attack on a creature (Fire Bolt's) that an Attack
 * Outcome Trigger's filter reads. It is made with neither a weapon nor an
 * Unarmed Strike, so it matches no source facet and no weapon category, usage
 * or properties facet; its roll uses the spellcasting ability, and the spell
 * granted it.
 */
export function spellAttackOutcomeFacts(
  state: BattleState,
  attackerId: CombatantId,
  attackKind: SpellAttackKind,
): Extract<AttackOutcomeFacts, { readonly attackSource: "spellAttack" }> {
  return {
    attackSource: "spellAttack",
    grantedBy: "spell",
    attackRange: spellAttackRange(attackKind),
    target: CREATURE_ATTACK_TARGET,
    attackAbility: "spellcasting",
    turn: attackTurn(state, attackerId),
  };
}

/** Whether an attack is made on its attacker's own turn. */
function attackTurn(
  state: BattleState,
  attackerId: CombatantId,
): AttackOutcomeFacts["turn"] {
  return currentActorId(state) === attackerId ? "attackersTurn" : "anotherTurn";
}

/** The ability an attack's attack roll uses. */
function attackRollAbility(
  attack: SupportedAttackActionOption,
): AttackOutcomeFacts["attackAbility"] {
  return Match.value(attack).pipe(
    Match.when({ kind: "weapon" }, ({ ability }) => ability),
    Match.when({ kind: "unarmedStrike" }, ({ attackAbility }) => attackAbility),
    Match.when(
      { kind: "statBlockAttack" },
      ({ attack: statBlockAttack }) => statBlockAttack.attackAbility,
    ),
    Match.exhaustive,
  );
}

/**
 * What an attack is made with: the weapon, and whether the attacker can use its
 * mastery property, or an Unarmed Strike, which a character in Wild Shape makes
 * with the Beast form's body, with its own numbers or the form's. A stat
 * block's other attack is the Beast form's attack when its attacker is in Wild
 * Shape (a character makes a stat block attack only from its Wild Shape form),
 * and otherwise another stat block attack (a monster's Bite). Only a weapon has
 * weapon facts, so nothing else matches a weapon category, usage or properties
 * facet.
 */
function attackMadeWith(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
): AttackMadeWith {
  const wildShape = () =>
    combatantActiveDruidWildShape(state, state.combatants.get(attackerId));
  return Match.value(attack).pipe(
    Match.when({ kind: "weapon" }, ({ weapon }) => ({
      attackSource: "weapon" as const,
      weapon: attackWeaponFacts(weapon),
      weaponMastery:
        "masteryProperty" in weapon ? ("usable" as const) : ("none" as const),
    })),
    Match.when({ kind: "unarmedStrike" }, () => ({
      attackSource:
        wildShape() === null
          ? ("unarmedStrike" as const)
          : ("wildShapeFormUnarmedStrike" as const),
    })),
    Match.when({ kind: "statBlockAttack" }, ({ procedureRef }) => {
      const form = wildShape();
      if (form === null) return { attackSource: "statBlockAttack" as const };
      return {
        attackSource:
          statBlockProcedureBinding(form.admission.execution, procedureRef)
            ?.procedure.kind === "unarmedStrike"
            ? ("wildShapeFormUnarmedStrike" as const)
            : ("wildShapeFormAttack" as const),
      };
    }),
    Match.exhaustive,
  );
}

export function attackCanCarryKnockOutChoice(
  attack: SupportedAttackActionOption,
): boolean {
  return attackTargetConstraint(attack).kind === "meleeReach";
}

export function weaponAttackTargetConstraint(
  attack: Pick<CharacterWeaponAttackActionOption, "weaponDelivery"> & {
    readonly weapon: Pick<
      CharacterWeaponAttackActionOption["weapon"],
      "usage" | "properties"
    >;
  },
): AttackTargetConstraint {
  return attack.weaponDelivery === undefined
    ? weaponTargetConstraint(attack.weapon)
    : thrownWeaponTargetConstraint(attack.weaponDelivery);
}

export function weaponTargetConstraint(
  weapon: Pick<
    CharacterWeaponAttackActionOption["weapon"],
    "usage" | "properties"
  >,
): AttackTargetConstraint {
  const properties = weapon.properties;
  if (weapon.usage === "ranged") {
    const ammunition = properties.find(
      (property) => property.kind === "ammunition",
    );
    const thrown = properties.find((property) => property.kind === "thrown");
    const range = ammunition?.range ?? thrown?.range;
    if (range == null) {
      throw new Error("Ranged Battle Attack requires weapon range.");
    }
    return {
      kind: "rangedRange",
      normalFeet: movementFeet(range.normal),
      longFeet: movementFeet(range.long),
    };
  }

  return {
    kind: "meleeReach",
    reachFeet: properties.some((property) => property.kind === "reach")
      ? movementFeet(10)
      : STANDARD_CREATURE_MELEE_REACH_FEET,
  };
}

/**
 * SRD 5.2.1 "Thrown" and "Range": a thrown weapon makes a ranged attack with
 * the normal and long range in its Thrown property.
 */
function thrownWeaponTargetConstraint(
  delivery: AdmittedThrownWeaponDelivery,
): Extract<AttackTargetConstraint, { readonly kind: "rangedRange" }> {
  return {
    kind: "rangedRange",
    normalFeet: movementFeet(delivery.range.normal),
    longFeet: movementFeet(delivery.range.long),
  };
}

export function attackActionOptionName(
  attack: SupportedAttackActionOption,
): string {
  return Match.value(attack).pipe(
    Match.when(
      { kind: "weapon" },
      (weaponAttack) => weaponAttack.weapon.weaponUnitId,
    ),
    Match.when({ kind: "unarmedStrike" }, () => UNARMED_STRIKE_NAME),
    Match.when({ kind: "statBlockAttack" }, () => "Stat Block Attack"),
    Match.exhaustive,
  );
}

export function attackAbilityAndDamageTypeOptions(
  attack: Extract<
    BoundSupportedAttackActionOption,
    { readonly kind: "weapon" }
  >,
): readonly Extract<
  BoundSupportedAttackActionOption,
  { readonly kind: "weapon" }
>[];
export function attackAbilityAndDamageTypeOptions(
  attack: BoundSupportedAttackActionOption,
): readonly BoundSupportedAttackActionOption[];
export function attackAbilityAndDamageTypeOptions(
  attack: SupportedAttackActionOption,
): readonly SupportedAttackActionOption[];
export function attackAbilityAndDamageTypeOptions(
  attack: SupportedAttackActionOption,
): readonly SupportedAttackActionOption[] {
  if (attack.kind !== "weapon") {
    return [attack];
  }
  return characterWeaponAttackAbilityOptions(attack).flatMap(
    characterWeaponAttackDamageTypeOptions,
  );
}

/**
 * SRD 5.2.1 Monk "Empowered Strikes": an Unarmed Strike "can deal your choice
 * of Force damage or its normal damage type". Each damage type is its own
 * option, the normal type first; an option without an alternate type is kept.
 */
export function unarmedStrikeDamageTypeOptions(
  attack: BoundCharacterUnarmedStrikeActionOption,
): readonly BoundCharacterUnarmedStrikeActionOption[];
export function unarmedStrikeDamageTypeOptions(
  attack: CharacterUnarmedStrikeActionOption,
): readonly CharacterUnarmedStrikeActionOption[];
export function unarmedStrikeDamageTypeOptions(
  attack: CharacterUnarmedStrikeActionOption,
): readonly CharacterUnarmedStrikeActionOption[] {
  const { alternateDamageType, ...normal } = attack;
  if (alternateDamageType === undefined) return [attack];
  return attack.effect.damage.damageType === alternateDamageType
    ? [normal]
    : [normal, unarmedStrikeWithDamageType(normal, alternateDamageType)];
}

function unarmedStrikeWithDamageType(
  attack: CharacterUnarmedStrikeActionOption,
  damageType: NonNullable<
    CharacterUnarmedStrikeActionOption["alternateDamageType"]
  >,
): CharacterUnarmedStrikeActionOption {
  return {
    ...attack,
    effect: {
      ...attack.effect,
      damage: { ...attack.effect.damage, damageType },
    },
  };
}

/**
 * The same choice for the Unarmed Strike of a Wild Shape form, which keeps the
 * character's class features. Both options name their damage type.
 */
export function statBlockUnarmedStrikeDamageTypeOptions(
  attack: StatBlockAttackActionOption,
  alternateDamageType: CharacterUnarmedStrikeActionOption["alternateDamageType"],
): readonly StatBlockAttackActionOption[] {
  const damage = attack.attack.onHit.damage;
  const [{ damageType }] = damage.baseComponents;
  if (alternateDamageType === undefined || damageType === alternateDamageType) {
    return [attack];
  }
  return [
    { ...attack, damageTypeIsChosen: true },
    {
      ...attack,
      damageTypeIsChosen: true,
      attack: {
        ...attack.attack,
        onHit: {
          ...attack.attack.onHit,
          damage: {
            ...damage,
            baseComponents: mapReadonlyNonEmptyArray(
              damage.baseComponents,
              (component) => ({
                ...component,
                damageType: alternateDamageType,
              }),
            ),
          },
        },
      },
    },
  ];
}

/**
 * SRD 5.2.1 "Thrown": a held Melee weapon with the Thrown property can also be
 * thrown to make a ranged attack, with the same ability modifier as its melee
 * attack. Both deliveries retain base weapon facts; the actor-owned option
 * factory derives damage after choosing delivery, before ability and damage-type
 * choices. A Ranged weapon's attack is already ranged.
 */
export function characterWeaponAttackDeliveryOptions(
  attack: Extract<
    BoundSupportedAttackActionOption,
    { readonly kind: "weapon" }
  >,
): readonly Extract<
  BoundSupportedAttackActionOption,
  { readonly kind: "weapon" }
>[];
export function characterWeaponAttackDeliveryOptions(
  attack: CharacterWeaponAttackActionOption,
): readonly CharacterWeaponAttackActionOption[];
export function characterWeaponAttackDeliveryOptions(
  attack: CharacterWeaponAttackActionOption,
): readonly CharacterWeaponAttackActionOption[] {
  if (attack.weaponDelivery !== undefined) return [attack];
  const delivery = explicitThrownWeaponDelivery(attack.weapon);
  return delivery === undefined
    ? [attack]
    : [attack, { ...attack, weaponDelivery: delivery }];
}

function characterWeaponAttackAbilityOptions(
  attack: CharacterWeaponAttackActionOption,
): readonly CharacterWeaponAttackActionOption[] {
  if (attack.alternateAbilityChoices === undefined) {
    return [attack];
  }
  const { alternateAbilityChoices: _alternateAbilityChoices, ...baseAttack } =
    attack;
  const {
    attackDamageAbilityModifierChoice: _baseAttackDamageAbilityModifierChoice,
    ...baseAttackWithoutAbilityModifierChoice
  } = baseAttack;
  return [
    baseAttack,
    ...attack.alternateAbilityChoices.map((choice) => ({
      ...baseAttackWithoutAbilityModifierChoice,
      ...choice,
    })),
  ];
}

function characterWeaponAttackDamageTypeOptions(
  attack: CharacterWeaponAttackActionOption,
): readonly CharacterWeaponAttackActionOption[] {
  if (
    attack.damageTypeChoices === undefined ||
    attack.weapon.damage.kind !== "dice"
  ) {
    return [attack];
  }
  return attack.damageTypeChoices.map((damageType) =>
    weaponAttackWithDamageType(attack, damageType),
  );
}

function weaponAttackWithDamageType(
  attack: CharacterWeaponAttackActionOption,
  damageType: DamageType,
): CharacterWeaponAttackActionOption {
  const { damageTypeChoices: _damageTypeChoices, ...attackWithoutChoices } =
    attack;
  return {
    ...attackWithoutChoices,
    weapon: {
      ...attack.weapon,
      damage: { ...attack.weapon.damage, damageType },
    },
  };
}

export function attackDamage(attack: SupportedAttackActionOption):
  | {
      readonly dice: number;
      readonly dieSize: number;
      readonly flat?: number;
      readonly damageType: DamageType;
    }
  | {
      readonly static: number;
      readonly damageType: DamageType;
    } {
  return Match.value(attack).pipe(
    Match.when({ kind: "weapon" }, (weaponAttack) => {
      const damage = weaponAttack.weapon.damage;
      // A flat weapon's amount (the Blowgun's 1) is in attackDamageModifier,
      // as an Unarmed Strike's base damage is, so it isn't repeated here.
      return damage.kind === "dice"
        ? damage
        : { dice: 0, dieSize: 1, flat: 0, damageType: damage.damageType };
    }),
    Match.when({ kind: "unarmedStrike" }, (unarmedStrike) =>
      unarmedStrikeAttackDamage(unarmedStrike),
    ),
    Match.when({ kind: "statBlockAttack" }, (statBlockAttack) => {
      const [damage] = statBlockAttackDamage(statBlockAttack).baseComponents;
      return Match.value(damage).pipe(
        Match.discriminatorsExhaustive("kind")({
          fixed: (fixedDamage) => ({
            static: fixedDamage.amount,
            damageType: fixedDamage.damageType,
          }),
          rolled: (rolledDamage) => ({
            dice: rolledDamage.expr.dice,
            dieSize: rolledDamage.expr.dieSize,
            ...optionalProperty("flat", rolledDamage.expr.flat),
            damageType: rolledDamage.damageType,
          }),
        }),
      );
    }),
    Match.exhaustive,
  );
}

export function unarmedStrikeAttackDamage(
  attack: CharacterUnarmedStrikeActionOption,
): {
  readonly dice: number;
  readonly dieSize: number;
  readonly flat?: number;
  readonly damageType: DamageType;
} {
  return Match.value(attack.effect.damage).pipe(
    Match.when({ kind: "base" }, (damage) => ({
      dice: 0,
      dieSize: 1,
      flat: damage.flat,
      damageType: damage.damageType,
    })),
    Match.when({ kind: "mechanicalReplacement" }, (damage) => ({
      dice: damage.dice,
      dieSize: damage.dieSize,
      damageType: damage.damageType,
    })),
    Match.when({ kind: "procedureReplacement" }, (damage) => ({
      dice: damage.dice,
      dieSize: damage.dieSize,
      damageType: damage.damageType,
    })),
    Match.exhaustive,
  );
}

export function unarmedStrikeDamageDiceExpr(
  attack: CharacterUnarmedStrikeActionOption,
  critical: boolean,
): DiceExpr | null {
  return Match.value(attack.effect.damage).pipe(
    Match.when({ kind: "base" }, () => null),
    Match.when({ kind: "mechanicalReplacement" }, (damage) => ({
      dice: critical ? damage.dice * 2 : damage.dice,
      dieSize: damage.dieSize,
    })),
    Match.when({ kind: "procedureReplacement" }, (damage) => ({
      dice: critical ? damage.dice * 2 : damage.dice,
      dieSize: damage.dieSize,
    })),
    Match.exhaustive,
  );
}

export type AttackDamageComponent = {
  readonly expr: DiceExpr;
  readonly damageType: DamageType;
  readonly operation?: "add" | "subtract";
  readonly minimumDamageTotal?: 1;
  /**
   * The casting whose own damage roll this is, when it is a spell's damage
   * added to the attack (a smite's, Divine Favor's, Hex's): a modifier on
   * "one damage roll of that spell" can go on it.
   */
  readonly spellDamageRoll?: LaterSpellDamageRollSource;
  /**
   * The cursed creature this extra damage is for, dealt only when the rest of
   * the damage damages it (Bestow Curse).
   */
  readonly curseDamageTo?: CombatantId;
};

function spellDamageRollSource(
  rider:
    | { readonly castOn: null }
    | (BattleActiveEffectSource & { readonly castOn: BattleTurnAnchor | null }),
): { readonly spellDamageRoll?: LaterSpellDamageRollSource } {
  return rider.castOn === null
    ? {}
    : {
        spellDamageRoll: {
          sourceCombatantId: rider.sourceCombatantId,
          sourceProcedureRef: rider.sourceProcedureRef,
          castOn: rider.castOn,
        },
      };
}

export function attackDamageRiderDiceCount(
  profile: Extract<
    UnitFeatureProcedureExecution,
    { readonly kind: "attackDamageRider" }
  >,
  rageDamageBonus: number,
): number {
  return profile.dice.kind === "rageDamageBonus"
    ? rageDamageBonus
    : profile.dice.diceByLevel.reduce(
        (current, tier) =>
          Number(profile.classLevel) >= tier.atLevel
            ? Math.max(current, tier.count)
            : current,
        0,
      );
}

export function attackDamageRiderForProfile(
  profile: Extract<
    UnitFeatureProcedureExecution,
    { readonly kind: "attackDamageRider" }
  >,
  procedureRef: BattleProcedureExecutionRef,
  attackerId: CombatantId,
  damageType: DamageType,
  rageDamageBonus: number,
): AttackDamageRider | null {
  const dice = attackDamageRiderDiceCount(profile, rageDamageBonus);
  return dice > 0
    ? {
        attackerId,
        procedureRef,
        optional: profile.optional,
        damage: {
          dice,
          dieSize: profile.dice.dieSize,
          damageType,
        },
      }
    : null;
}

type AttackDamageRiderProfile = Extract<
  UnitFeatureProcedureExecution,
  { readonly kind: "attackDamageRider" }
>;

/**
 * Whether the rider deals its damage only to the first target its trigger's
 * hit strikes on the turn, once its prerequisite holds (Frenzy).
 */
function isFirstTargetHitAttackDamageRider(
  profile: AttackDamageRiderProfile,
): profile is Extract<
  AttackDamageRiderProfile,
  { readonly hitLimit: "firstTargetHitThisTurn" }
> {
  return !profile.optional && profile.hitLimit === "firstTargetHitThisTurn";
}

/** Whether the rider deals its damage with every matching hit (Radiant Strikes). */
function isEveryHitAttackDamageRider(
  profile: AttackDamageRiderProfile,
): profile is Extract<
  AttackDamageRiderProfile,
  { readonly hitLimit: "everyHit" }
> {
  return !profile.optional && profile.hitLimit === "everyHit";
}

/**
 * Whether no attack damage rider the character has asks more than the
 * ordinary object attack route resolves: Frenzy and Radiant Strikes say
 * "target", so they apply to an object; the others name a creature.
 */
export function attackDamageRidersAllApplyToObjects(
  origin: Pick<CharacterBattleCreatureState["origin"], "execution">,
): boolean {
  return origin.execution.procedureBindings.every(
    (binding) =>
      binding.procedure.kind !== "unitFeature" ||
      binding.procedure.execution.kind !== "attackDamageRider" ||
      !binding.procedure.execution.optional,
  );
}

/**
 * The extra damage each rider that deals it with every matching hit adds to
 * this hit (Radiant Strikes' 1d8 Radiant).
 */
export function everyHitAttackDamageRiders(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly attack: SupportedAttackActionOption;
  readonly target: AttackTargetKind;
  readonly grantedBy: AttackGrant;
}): readonly AttackDamageRider[] {
  const attacker = input.state.combatants.get(input.attackerId);
  if (!isCharacterBattleCreatureState(attacker)) return [];
  const facts = attackOutcomeFactsForAttack(
    input.state,
    input.attackerId,
    input.attack,
    input.target,
    input.grantedBy,
  );
  return attacker.origin.execution.procedureBindings.flatMap(
    ({ procedure, procedureRef }) => {
      if (
        procedure.kind !== "unitFeature" ||
        procedure.execution.kind !== "attackDamageRider" ||
        !isEveryHitAttackDamageRider(procedure.execution) ||
        !attackOutcomeTriggerFires(
          procedure.execution.trigger,
          "attackHit",
          facts,
        )
      )
        return [];
      const rider = attackDamageRiderForProfile(
        procedure.execution,
        procedureRef,
        input.attackerId,
        procedure.execution.damageType.damageType,
        0,
      );
      return rider === null ? [] : [rider];
    },
  );
}

export type FrenzyDamageTypeDecision =
  | {
      readonly tag: "notApplicable";
    }
  | {
      readonly tag: "selected";
      readonly procedureRef: BattleProcedureExecutionRef;
      readonly damageType: DamageType;
    }
  | {
      readonly tag: "decisionRequired";
      readonly hole: BattleDamageTypeChoiceHole;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };

export type FrenzyDamageTypeSelection =
  | {
      readonly tag: "automatic";
      readonly damageType: DamageType;
    }
  | {
      readonly tag: "decisionRequired";
      readonly choices: readonly [DamageType, DamageType, ...DamageType[]];
    }
  | {
      readonly tag: "selected";
      readonly damageType: DamageType;
    }
  | {
      readonly tag: "invalid";
      readonly reason: "selectionForAutomaticType" | "outsideOfferedTypes";
    };

export function frenzyDamageTypeSelection(input: {
  readonly authoredDamageTypes: readonly [DamageType, ...DamageType[]];
  readonly selectedDamageType: DamageType | undefined;
}): FrenzyDamageTypeSelection {
  const [firstDamageType, ...remainingDamageTypes] = input.authoredDamageTypes;
  const choices = remainingDamageTypes.reduce<
    readonly [DamageType, ...DamageType[]]
  >(
    (distinct, damageType) =>
      distinct.includes(damageType) ? distinct : [...distinct, damageType],
    [firstDamageType],
  );
  if (choices.length === 1) {
    return input.selectedDamageType === undefined
      ? { tag: "automatic", damageType: choices[0] }
      : { tag: "invalid", reason: "selectionForAutomaticType" };
  }
  const decisionChoices = requireMultipleDistinctDamageTypes(choices);
  if (input.selectedDamageType === undefined) {
    return { tag: "decisionRequired", choices: decisionChoices };
  }
  return decisionChoices.includes(input.selectedDamageType)
    ? { tag: "selected", damageType: input.selectedDamageType }
    : { tag: "invalid", reason: "outsideOfferedTypes" };
}

export function frenzyDamageTypeDecision(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly attack: SupportedAttackActionOption;
  readonly target: AttackTargetKind;
  readonly grantedBy: AttackGrant;
  readonly hitWithAttackRoll: boolean;
  readonly selectedDamageType: DamageType | undefined;
}): FrenzyDamageTypeDecision {
  const attacker = input.state.combatants.get(input.attackerId);
  if (!input.hitWithAttackRoll || !isCharacterBattleCreatureState(attacker)) {
    return input.selectedDamageType === undefined
      ? { tag: "notApplicable" }
      : {
          tag: "invalid",
          message:
            "Frenzy damage type can be selected only for an eligible character attack.",
        };
  }
  const bindings = attacker.origin.execution.procedureBindings.filter(
    (binding) =>
      binding.procedure.kind === "unitFeature" &&
      binding.procedure.execution.kind === "attackDamageRider" &&
      isFirstTargetHitAttackDamageRider(binding.procedure.execution) &&
      !input.state.currentTurnResources.attackDamageRidersUsedThisTurn.some(
        (usage) =>
          usage.attackerId === input.attackerId &&
          usage.procedureRef === binding.procedureRef,
      ) &&
      frenzyAttackDamageRiderIsEligible({
        state: input.state,
        attacker,
        attackerId: input.attackerId,
        attack: input.attack,
        target: input.target,
        grantedBy: input.grantedBy,
        trigger: binding.procedure.execution.trigger,
      }),
  );
  if (bindings.length === 0) {
    return input.selectedDamageType === undefined
      ? { tag: "notApplicable" }
      : {
          tag: "invalid",
          message:
            "Frenzy damage type is not available for this attack resolution.",
        };
  }
  const [binding] = bindings;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (binding === undefined || bindings.length !== 1) {
    return {
      tag: "invalid",
      message: `Frenzy requires exactly one eligible procedure binding, got ${bindings.length}.`,
    };
  }
  /* v8 ignore stop -- @preserve */
  const choices = attackBaseDamageTypes(input.attack);
  return Match.value(
    frenzyDamageTypeSelection({
      authoredDamageTypes: choices,
      selectedDamageType: input.selectedDamageType,
    }),
  ).pipe(
    byTag("automatic", ({ damageType }) => ({
      tag: "selected" as const,
      procedureRef: binding.procedureRef,
      damageType,
    })),
    byTag("decisionRequired", ({ choices: offeredChoices }) => ({
      tag: "decisionRequired" as const,
      hole: {
        sourceProcedureRef: binding.procedureRef,
        holeInstanceKey: FRENZY_DAMAGE_TYPE_HOLE_INSTANCE,
        holeId: FRENZY_DAMAGE_TYPE_HOLE_ID,
        kind: "damageTypeChoice" as const,
        label: "Choose the Frenzy damage type",
        choices: offeredChoices,
      },
    })),
    byTag("selected", ({ damageType }) => ({
      tag: "selected" as const,
      procedureRef: binding.procedureRef,
      damageType,
    })),
    byTag("invalid", ({ reason }) => ({
      tag: "invalid" as const,
      message:
        reason === "selectionForAutomaticType"
          ? "Frenzy damage type is automatic when the attack has one distinct base damage type."
          : "Frenzy damage type must be one of the attack's authored base damage types.",
    })),
    Match.exhaustive,
  );
}

function requireMultipleDistinctDamageTypes(
  choices: readonly [DamageType, ...DamageType[]],
): readonly [DamageType, DamageType, ...DamageType[]] {
  const [firstChoice, secondChoice, ...remainingChoices] = choices;
  if (secondChoice === undefined) {
    throw new Error(
      "Frenzy multiple-damage-type selection requires two distinct choices.",
    );
  }
  return [firstChoice, secondChoice, ...remainingChoices];
}

function attackBaseDamageTypes(
  attack: SupportedAttackActionOption,
): readonly [DamageType, ...DamageType[]] {
  if (attack.kind === "weapon") {
    return [attack.weapon.damage.damageType];
  }
  if (attack.kind === "unarmedStrike") {
    return [attack.effect.damage.damageType];
  }
  const [first, ...rest] = attack.attack.onHit.damage.baseComponents;
  return [first.damageType, ...rest.map((component) => component.damageType)];
}

export function targetHasAdjacentNonIncapacitatedAlly(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
  facts: readonly BattleTargetSpatialFact[],
): boolean {
  return facts.some((fact) => {
    if (
      fact.kind !== "attackerAllyWithin5FeetOfTarget" ||
      fact.attackerId !== attackerId ||
      fact.targetId !== targetId
    ) {
      return false;
    }
    const ally = state.combatants.get(fact.allyId);
    return (
      fact.allyId !== attackerId &&
      fact.allyId !== targetId &&
      combatantCanTakeActions(state, ally)
    );
  });
}

/**
 * Whether an ally beside the target could change what this attack does: Pack
 * Tactics on its roll, or an unspent Sneak Attack at its hit.
 */
export function attackTurnsOnAllyBesideTarget(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
): boolean {
  if (attack.kind === "statBlockAttack") {
    return (
      attack.traitAttackRollModes?.some(
        ({ predicate }) =>
          predicate === "nonIncapacitatedAllyWithin5FeetOfTarget",
      ) ?? false
    );
  }
  const attacker = state.combatants.get(attackerId);
  if (!isCharacterBattleCreatureState(attacker)) return false;
  // No such rider's trigger asks which act granted the attack.
  const facts = attackOutcomeFactsForAttack(
    state,
    attackerId,
    attack,
    CREATURE_ATTACK_TARGET,
    ATTACK_ACTION_GRANT,
  );
  return attacker.origin.execution.procedureBindings.some(
    ({ procedure, procedureRef }) =>
      procedure.kind === "unitFeature" &&
      procedure.execution.kind === "attackDamageRider" &&
      procedure.execution.optional &&
      procedure.execution.eligibility ===
        "advantageOrNonIncapacitatedAllyWithin5ftOfTargetWithoutDisadvantage" &&
      attackOutcomeTriggerFires(
        procedure.execution.trigger,
        "attackHit",
        facts,
      ) &&
      !state.currentTurnResources.attackDamageRidersUsedThisTurn.some(
        (usage) =>
          usage.attackerId === attackerId &&
          usage.procedureRef === procedureRef,
      ),
  );
}

export function eligibleAttackDamageRiders(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
  grantedBy: AttackGrant,
  attackRoll: AttackRollResult,
  targetSpatialFacts: readonly BattleTargetSpatialFact[],
  frenzyDamageType: Extract<
    FrenzyDamageTypeDecision,
    { readonly tag: "notApplicable" | "selected" }
  >,
): readonly OfferedAttackDamageRider[] {
  const attacker = state.combatants.get(attackerId);
  if (!isCharacterBattleCreatureState(attacker)) {
    return [];
  }
  const profileRiders = attacker.origin.execution.procedureBindings.flatMap(
    (binding): readonly OfferedAttackDamageRider[] => {
      if (
        binding.procedure.kind !== "unitFeature" ||
        binding.procedure.execution.kind !== "attackDamageRider"
      ) {
        return [];
      }
      const profile = binding.procedure.execution;
      if (
        isEveryHitAttackDamageRider(profile) ||
        state.currentTurnResources.attackDamageRidersUsedThisTurn.some(
          (usage) =>
            usage.attackerId === attackerId &&
            usage.procedureRef === binding.procedureRef,
        )
      ) {
        return [];
      }
      if (isFirstTargetHitAttackDamageRider(profile)) {
        return frenzyAttackDamageRidersForBinding({
          attacker,
          attackerId,
          attack,
          profile,
          procedureRef: binding.procedureRef,
          frenzyDamageType,
        });
      }
      if (
        !optionalAttackDamageRiderAttackMatches({
          state,
          attackerId,
          attack,
          grantedBy,
          attackRoll,
          targetId,
          targetSpatialFacts,
          profile,
        })
      ) {
        return [];
      }
      const rider = optionalAttackDamageRiderOffer(
        profile,
        binding.procedureRef,
        attackerId,
        attack,
      );
      return rider === null ? [] : [rider];
    },
  );
  return [
    ...profileRiders,
    ...everyHitAttackDamageRiders({
      state,
      attackerId,
      attack,
      target: CREATURE_ATTACK_TARGET,
      grantedBy,
    }),
    ...huntersPreyColossusSlayerRiders({
      state,
      attacker,
      attackerId,
      targetId,
      attack,
      grantedBy,
    }),
    ...giantAncestryDamageRiders(state, attackerId),
  ];
}

function huntersPreyColossusSlayerRiders(input: {
  readonly state: BattleState;
  readonly attacker: CharacterBattleCreatureState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly attack: SupportedAttackActionOption;
  readonly grantedBy: AttackGrant;
}): readonly AttackDamageRider[] {
  if (input.attack.kind !== "weapon") {
    return [];
  }
  const attack = input.attack;
  const target = input.state.combatants.get(input.targetId);
  if (target === undefined || !combatantIsMissingHitPoints(target)) {
    return [];
  }
  const facts = attackOutcomeFactsForAttack(
    input.state,
    input.attackerId,
    attack,
    CREATURE_ATTACK_TARGET,
    input.grantedBy,
  );
  return input.attacker.origin.execution.procedureBindings.flatMap(
    (binding) => {
      if (
        binding.procedure.kind !== "unitSupportProfile" ||
        typeof binding.procedure.execution !== "object" ||
        binding.procedure.execution.kind !== HUNTERS_PREY_SUPPORT_PROFILE
      ) {
        return [];
      }
      if (
        input.state.currentTurnResources.attackDamageRidersUsedThisTurn.some(
          (usage) =>
            usage.attackerId === input.attackerId &&
            usage.procedureRef === binding.procedureRef,
        )
      ) {
        return [];
      }
      const huntersPrey = binding.procedure.execution.huntersPrey;
      if (
        huntersPrey.kind !== "woundedTargetWeaponDamage" ||
        !attackOutcomeTriggerFires(huntersPrey.trigger, "attackHit", facts) ||
        huntersPrey.damage.kind !== "addAttackDamageDice"
      ) {
        return [];
      }
      return [
        {
          attackerId: input.attackerId,
          procedureRef: binding.procedureRef,
          optional: true,
          damage: {
            dice: huntersPrey.damage.dice.dice,
            dieSize: huntersPrey.damage.dice.dieSize,
            damageType: attack.weapon.damage.damageType,
          },
        },
      ];
    },
  );
}

type ResolvedFrenzyDamageType = Extract<
  FrenzyDamageTypeDecision,
  { readonly tag: "notApplicable" | "selected" }
>;

export function frenzyAttackDamageRiders(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly attack: SupportedAttackActionOption;
  readonly frenzyDamageType: ResolvedFrenzyDamageType;
}): readonly AttackDamageRider[] {
  const attacker = input.state.combatants.get(input.attackerId);
  const choice = input.frenzyDamageType;
  if (!isCharacterBattleCreatureState(attacker) || choice.tag !== "selected")
    return [];
  const binding = attacker.origin.execution.procedureBindings.find(
    ({ procedureRef }) => procedureRef === choice.procedureRef,
  );
  if (
    binding?.procedure.kind !== "unitFeature" ||
    binding.procedure.execution.kind !== "attackDamageRider" ||
    !isFirstTargetHitAttackDamageRider(binding.procedure.execution)
  )
    return [];
  return frenzyAttackDamageRidersForBinding({
    ...input,
    attacker,
    profile: binding.procedure.execution,
    procedureRef: binding.procedureRef,
  });
}

function frenzyAttackDamageRidersForBinding(input: {
  readonly attacker: CharacterBattleCreatureState;
  readonly attackerId: CombatantId;
  readonly attack: SupportedAttackActionOption;
  readonly profile: AttackDamageRiderProfile;
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly frenzyDamageType: ResolvedFrenzyDamageType;
}): readonly AttackDamageRider[] {
  // The choice names this binding only when frenzyDamageTypeDecision found its
  // trigger firing for the attack.
  const choice = input.frenzyDamageType;
  if (choice.tag !== "selected" || choice.procedureRef !== input.procedureRef)
    return [];
  const rageDamage = activeRageDamageBonusForFrenzy(
    input.attacker,
    input.attack,
  );
  const rider = attackDamageRiderForProfile(
    input.profile,
    input.procedureRef,
    input.attackerId,
    choice.damageType,
    rageDamage?.damageBonus ?? 0,
  );
  return rider === null ? [] : [rider];
}

type OptionalAttackDamageRiderProfile = Extract<
  AttackDamageRiderProfile,
  { readonly optional: true }
>;

/**
 * Whether an optional rider applies to this hit: its trigger fires for this
 * attack on a creature, and the roll meets its requirement.
 */
function optionalAttackDamageRiderAttackMatches(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly attack: SupportedAttackActionOption;
  readonly grantedBy: AttackGrant;
  readonly attackRoll: AttackRollResult;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  readonly profile: OptionalAttackDamageRiderProfile;
}): boolean {
  return (
    attackOutcomeTriggerFires(
      input.profile.trigger,
      "attackHit",
      attackOutcomeFactsForAttack(
        input.state,
        input.attackerId,
        input.attack,
        CREATURE_ATTACK_TARGET,
        input.grantedBy,
      ),
    ) && attackDamageRiderRollEligibilityHolds(input)
  );
}

/** Whether the attack roll meets the rider's roll requirement, if it has one. */
function attackDamageRiderRollEligibilityHolds(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly attackRoll: AttackRollResult;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  readonly profile: OptionalAttackDamageRiderProfile;
}): boolean {
  return Match.value(input.profile.eligibility).pipe(
    Match.when(
      "advantageOrNonIncapacitatedAllyWithin5ftOfTargetWithoutDisadvantage",
      () => {
        const rollMode = d20TestRollMode(input.attackRoll.d20TestRoll);
        return (
          rollMode === "advantage" ||
          (targetHasAdjacentNonIncapacitatedAlly(
            input.state,
            input.attackerId,
            input.targetId,
            input.targetSpatialFacts,
          ) &&
            rollMode !== "disadvantage")
        );
      },
    ),
    Match.when("anyMatchingHit", () => true),
    Match.exhaustive,
  );
}

/**
 * An optional rider's extra damage as the hit offers it: of the attack's own
 * type, or of a type its owner chooses from the rider's options as they deal
 * it. None when its class level table gives no dice yet.
 */
function optionalAttackDamageRiderOffer(
  profile: OptionalAttackDamageRiderProfile,
  procedureRef: BattleProcedureExecutionRef,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
): OfferedAttackDamageRider | null {
  return Match.value(profile.damageType).pipe(
    Match.discriminatorsExhaustive("kind")({
      sameAsAttack: (): OfferedAttackDamageRider | null =>
        /* v8 ignore next -- @preserve -- Admission admits a rider of the attack's own damage type only with a trigger that fires only for weapon attacks. */
        attack.kind === "weapon"
          ? attackDamageRiderForProfile(
              profile,
              procedureRef,
              attackerId,
              attack.weapon.damage.damageType,
              0,
            )
          : null,
      chosenAtHit: ({ options }): OfferedAttackDamageRider | null => {
        const dice = attackDamageRiderDiceCount(profile, 0);
        return dice > 0
          ? {
              attackerId,
              procedureRef,
              optional: true,
              damage: { dice, dieSize: profile.dice.dieSize },
              damageTypeOptions: options,
            }
          : null;
      },
    }),
  );
}

function frenzyAttackDamageRiderIsEligible(input: {
  readonly state: BattleState;
  readonly attacker: CharacterBattleCreatureState;
  readonly attackerId: CombatantId;
  readonly attack: SupportedAttackActionOption;
  readonly target: AttackTargetKind;
  readonly grantedBy: AttackGrant;
  readonly trigger: AttackOutcomeTrigger;
}): boolean {
  return (
    attackOutcomeTriggerFires(
      input.trigger,
      "attackHit",
      attackOutcomeFactsForAttack(
        input.state,
        input.attackerId,
        input.attack,
        input.target,
        input.grantedBy,
      ),
    ) &&
    frenzyRecklessAttackWhileRagingUsedThisTurn({
      state: input.state,
      attacker: input.attacker,
      attackerId: input.attackerId,
      attack: input.attack,
    })
  );
}

function frenzyRecklessAttackWhileRagingUsedThisTurn(input: {
  readonly state: BattleState;
  readonly attacker: CharacterBattleCreatureState;
  readonly attackerId: CombatantId;
  readonly attack: SupportedAttackActionOption;
}): boolean {
  const activeRage = activeRageDamageBonusForFrenzy(
    input.attacker,
    input.attack,
  );
  if (activeRage === null || activeRage.damageBonus <= 0) {
    return false;
  }
  return [...input.attacker.activeOngoingFeatureOccurrences.keys()].some(
    (key) => {
      const profile = ongoingFeatureProfileForSourceKey(input.attacker, key);
      return (
        profile?.kind === "ongoingFeature" &&
        ongoingFeatureProfileIsRecklessAttackForFrenzy(profile) &&
        input.state.currentTurnResources.recklessAttackWhileRagingUsedThisTurn.some(
          (usage) =>
            usage.attackerId === input.attackerId &&
            usage.recklessAttackSourceKey === key &&
            usage.rageSourceKey === activeRage.sourceKey,
        )
      );
    },
  );
}

export function attackDamageComponents(
  attack: SupportedAttackActionOption,
  critical: boolean,
  attackRoll?: AttackRollResult,
  attackDamageRiders: readonly AttackDamageRider[] = [],
  spellWeaponDamageRiders: readonly SpellAttackDamageComponent[] = [],
  spellTargetDamageRiders: readonly SpellTargetDamageRider[] = [],
): readonly AttackDamageComponent[] {
  const riderComponents = attackDamageRiders.map((rider) => ({
    expr: {
      dice: critical ? rider.damage.dice * 2 : rider.damage.dice,
      dieSize: rider.damage.dieSize,
    },
    damageType: rider.damage.damageType,
  }));
  const spellRiderComponents = spellWeaponDamageRiders.map((rider) => ({
    expr: {
      ...rider.damage.expr,
      dice: critical ? rider.damage.expr.dice * 2 : rider.damage.expr.dice,
    },
    damageType: rider.damage.damageType,
    ...optionalProperty("operation", rider.operation),
    ...optionalProperty("minimumDamageTotal", rider.minimumDamageTotal),
    ...spellDamageRollSource(rider),
  }));
  const markedRiderComponents = spellTargetDamageRiders.map((rider) => ({
    expr: {
      ...rider.damage.expr,
      dice: critical ? rider.damage.expr.dice * 2 : rider.damage.expr.dice,
    },
    damageType: rider.damage.damageType,
    ...(rider.kind === "spellCurseDamageRider"
      ? { curseDamageTo: rider.targetCombatantId }
      : spellDamageRollSource(rider)),
  }));
  const baseComponents = Match.value(attack).pipe(
    Match.when({ kind: "weapon" }, (weaponAttack) => {
      const component = weaponDamageComponent(weaponAttack, critical);
      return component === null ? [] : [component];
    }),
    Match.when({ kind: "unarmedStrike" }, (unarmedStrike) => {
      const expr = unarmedStrikeDamageDiceExpr(unarmedStrike, critical);
      return expr === null
        ? []
        : [{ expr, damageType: unarmedStrike.effect.damage.damageType }];
    }),
    Match.when({ kind: "statBlockAttack" }, (statBlockAttack) => {
      return activeStatBlockDamageComponents(
        statBlockAttack,
        attackRoll,
      ).flatMap((component) =>
        rolledStatBlockDamageComponent(component, critical),
      );
    }),
    Match.exhaustive,
  );
  return [
    ...baseComponents,
    ...riderComponents,
    ...spellRiderComponents,
    ...markedRiderComponents,
  ];
}

/**
 * The components a hit deals: the base damage (its first component replaced by
 * the alternative when that applies), the Advantage bonus when the roll had
 * Advantage, and the straight-movement bonus when its rider applies.
 */
export function activeStatBlockDamageComponents(
  attack: StatBlockAttackActionOption,
  attackRoll: AttackRollResult | undefined,
): readonly SelectedStatBlockAttackDamageComponent[] {
  const { baseComponents, advantageBonus, straightMovementBonus, alternative } =
    statBlockAttackDamage(attack);
  const [printed, ...otherComponents] = baseComponents;
  return [
    attack.alternativeDamageApplies === true && alternative !== undefined
      ? alternative.component
      : printed,
    ...otherComponents,
    ...(attackRoll !== undefined &&
    d20TestRollMode(attackRoll.d20TestRoll) === "advantage" &&
    advantageBonus !== undefined
      ? [advantageBonus]
      : []),
    ...(attack.straightMovementRiderApplies === true &&
    straightMovementBonus !== undefined
      ? [straightMovementBonus]
      : []),
  ];
}

function rolledStatBlockDamageComponent(
  damage: SelectedStatBlockAttackDamageComponent,
  critical: boolean,
): readonly AttackDamageComponent[] {
  return Match.value(damage).pipe(
    Match.discriminatorsExhaustive("kind")({
      fixed: () => [],
      rolled: (rolledDamage) => [
        {
          expr: {
            ...rolledDamage.expr,
            dice: critical
              ? rolledDamage.expr.dice * 2
              : rolledDamage.expr.dice,
          },
          damageType: rolledDamage.damageType,
        },
      ],
    }),
  );
}

export function weaponDamageComponent(
  attack: SupportedAttackActionOption,
  critical: boolean,
): AttackDamageComponent | null {
  if (attack.kind !== "weapon") {
    return null;
  }
  // A flat weapon (the Blowgun's "1 Piercing") rolls no damage dice of its
  // own: its damage is fixed attack damage, like an Unarmed Strike's.
  const damage = attack.weapon.damage;
  if (damage.kind !== "dice") {
    return null;
  }
  return {
    expr: {
      dice: critical ? damage.dice * 2 : damage.dice,
      dieSize: damage.dieSize,
    },
    damageType: damage.damageType,
  };
}

export function attackPotentialDamageTypes(
  attack: SupportedAttackActionOption,
  critical: boolean,
  attackRoll: AttackRollResult,
  eligibleAttackDamageRiders: readonly OfferedAttackDamageRider[],
  spellWeaponDamageRiders: readonly SpellAttackDamageComponent[] = [],
  spellTargetDamageRiders: readonly SpellTargetDamageRider[] = [],
): readonly DamageType[] {
  return [
    ...new Set([
      ...attackDamageComponents(
        attack,
        critical,
        attackRoll,
        eligibleAttackDamageRiders.flatMap((rider) =>
          rider.damageTypeOptions === undefined ? [rider] : [],
        ),
        spellWeaponDamageRiders,
        spellTargetDamageRiders,
      ).map((component) => component.damageType),
      // A rider whose type its owner chooses may deal any of its types.
      ...eligibleAttackDamageRiders.flatMap(
        (rider) => rider.damageTypeOptions ?? [],
      ),
    ]),
  ];
}

export function attackDamageModifier(
  attack: SupportedAttackActionOption,
): number {
  return Match.value(attack).pipe(
    Match.when(
      { kind: "weapon" },
      // A flat weapon's own damage (the Blowgun's 1) is part of the attack's
      // fixed damage, as an Unarmed Strike's base damage is below.
      (weaponAttack) =>
        (weaponAttack.weapon.damage.kind === "flat"
          ? weaponAttack.weapon.damage.amount
          : 0) +
        Number(
          weaponAttack.damageAbilityModifier ?? weaponAttack.abilityModifier,
        ) +
        (weaponAttack.damageBonus ?? 0),
    ),
    Match.when(
      { kind: "unarmedStrike" },
      (unarmedStrike) =>
        (unarmedStrike.effect.damage.kind === "base"
          ? unarmedStrike.effect.damage.flat
          : 0) +
        Number(unarmedStrike.damageAbilityModifier) +
        (unarmedStrike.damageBonus ?? 0),
    ),
    Match.when({ kind: "statBlockAttack" }, () => 0),
    Match.exhaustive,
  );
}

export function attackActionBonus(
  attack: SupportedAttackActionOption,
): AttackBonus {
  return Match.value(attack).pipe(
    Match.when(
      { kind: "weapon" },
      (weaponAttack) =>
        weaponAttack.attackBonus ?? attackBonus(weaponAttack.abilityModifier),
    ),
    Match.when(
      { kind: "unarmedStrike" },
      (unarmedStrike) => unarmedStrike.attackBonus,
    ),
    Match.when({ kind: "statBlockAttack" }, (statBlockAttack) =>
      statBlockAttackBonus(statBlockAttack),
    ),
    Match.exhaustive,
  );
}

export function attackActionBonusWithPassiveFeatureBonus(
  attacker: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
): AttackBonus {
  return attackBonus(
    Number(attackActionBonus(attack)) +
      passiveRangedAttackRollBonus(attacker, attack),
  );
}

export function passiveRangedAttackRollBonus(
  attacker: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
): number {
  if (
    attacker?.origin.kind !== "character" ||
    attack.kind !== "weapon" ||
    attack.weapon.usage !== "ranged"
  ) {
    return 0;
  }
  for (const binding of attacker.origin.execution.procedureBindings) {
    const procedure = binding.procedure;
    if (
      (procedure.kind === "unitFeature" ||
        procedure.kind === "unitSupportProfile") &&
      typeof procedure.execution === "object" &&
      procedure.execution.kind ===
        PASSIVE_RANGED_ATTACK_ROLL_BONUS_SUPPORT_PROFILE &&
      procedure.execution.attackRoll.weaponFilter.kind === "weaponCategory" &&
      procedure.execution.attackRoll.weaponFilter.category ===
        attack.weapon.usage
    ) {
      return procedure.execution.attackRoll.bonus;
    }
  }
  return 0;
}

export function eligibleWeaponDamageDiceRollChoiceProcedureRefs(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
  target: AttackTargetKind,
  grantedBy: AttackGrant,
): readonly BattleProcedureExecutionRef[] {
  const attacker = state.combatants.get(attackerId);
  // Savage Attacker rolls "the weapon's damage dice" twice; a flat-damage
  // weapon (the Blowgun's "1 Piercing") has none, so its hit offers no use.
  if (
    attacker?.origin.kind !== "character" ||
    attack.kind !== "weapon" ||
    attack.weapon.damage.kind !== "dice"
  ) {
    return [];
  }
  const facts = attackOutcomeFactsForAttack(
    state,
    attackerId,
    attack,
    target,
    grantedBy,
  );
  return attacker.origin.execution.procedureBindings.flatMap((binding) =>
    binding.procedure.kind === "unitSupportProfile" &&
    typeof binding.procedure.execution === "object" &&
    binding.procedure.execution.kind ===
      WEAPON_DAMAGE_DICE_ROLL_CHOICE_SUPPORT_PROFILE &&
    attackOutcomeTriggerFires(
      binding.procedure.execution.trigger,
      "attackHit",
      facts,
    ) &&
    !state.currentTurnResources.weaponDamageDiceRollChoicesUsedThisTurn.some(
      (usage) =>
        usage.attackerId === attackerId &&
        usage.procedureRef === binding.procedureRef,
    )
      ? [binding.procedureRef]
      : [],
  );
}

export function eligibleAttackDamageDieFloorProcedureRefs(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
  attackProcedureRef: BattleProcedureExecutionRef,
): readonly BattleProcedureExecutionRef[] {
  return eligibleAttackDamageDieFloorProcedureRefsForAttacker(
    state.combatants.get(attackerId),
    attack,
    attackProcedureRef,
  );
}

export function eligibleAttackDamageDieFloorProcedureRefsForAttacker(
  attacker: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
  attackProcedureRef: BattleProcedureExecutionRef,
): readonly BattleProcedureExecutionRef[] {
  if (
    attacker?.origin.kind !== "character" ||
    !isTwoHandedOrVersatileMeleeWeaponHeldAttack(attack)
  ) {
    return [];
  }
  const mainWeapon = attacker.origin.selectedLoadout.weapon;
  if (
    mainWeapon === undefined ||
    attacker.origin.attack?.procedureRef !== attackProcedureRef ||
    mainWeapon.grip !== "two_handed"
  ) {
    return [];
  }
  return attacker.origin.execution.procedureBindings.flatMap((binding) =>
    binding.procedure.kind === "unitSupportProfile" &&
    binding.procedure.execution === ATTACK_DAMAGE_DIE_FLOOR_SUPPORT_PROFILE
      ? [binding.procedureRef]
      : [],
  );
}

/**
 * A melee attack with a Two-Handed or Versatile Melee weapon, which stays in
 * hand. ASSUMPTIONS A57: a thrown weapon isn't held with two hands when its
 * damage is rolled.
 */
function isTwoHandedOrVersatileMeleeWeaponHeldAttack(
  attack: SupportedAttackActionOption,
): attack is CharacterWeaponAttackActionOption {
  return (
    attack.kind === "weapon" &&
    attack.weapon.usage === "melee" &&
    attack.weaponDelivery === undefined &&
    weaponHasTwoHandedOrVersatileProperty(attack.weapon)
  );
}

function weaponHasTwoHandedOrVersatileProperty(
  weapon: CharacterWeaponAttackActionOption["weapon"],
): boolean {
  return weapon.properties.some(
    (property) =>
      property.kind === "two_handed" || property.kind === "versatile",
  );
}

export function attackRollMissToHitReplacementHolePayload(
  state: BattleState,
  attackerId: CombatantId,
): Pick<BattleAttackRollHole, "missToHitReplacements"> {
  const attacker = state.combatants.get(attackerId);
  return attacker === undefined
    ? {}
    : attackRollMissToHitReplacementHolePayloadForAttacker(attacker);
}

export function attackRollMissToHitReplacementHolePayloadForAttacker(
  attacker: BattleCreatureState,
): Pick<BattleAttackRollHole, "missToHitReplacements"> {
  const missToHitReplacements =
    eligibleAttackRollMissToHitReplacements(attacker);
  return nonEmptyArrayProperty("missToHitReplacements", missToHitReplacements);
}

export function eligibleAttackRollMissToHitReplacements(
  attacker: BattleCreatureState | undefined,
): readonly AttackRollMissToHitReplacement[] {
  if (attacker?.origin.kind !== "character") {
    return [];
  }
  return attacker.origin.execution.procedureBindings.flatMap((binding) =>
    binding.procedure.kind === "unitSupportProfile" &&
    typeof binding.procedure.execution === "object" &&
    binding.procedure.execution.kind ===
      ATTACK_ROLL_MISS_TO_HIT_REPLACEMENT_SUPPORT_PROFILE &&
    !attacker.attackRollMissToHitReplacementsUsedSinceTurnStart.some(
      (usage) => usage.procedureRef === binding.procedureRef,
    )
      ? [{ procedureRef: binding.procedureRef }]
      : [],
  );
}

/** Finalize the hit outcome once after the admitted miss-to-hit choice. */
export function attackRollHitAfterMissToHitReplacement(
  ordinaryHit: boolean,
  replacement: AttackRollMissToHitReplacement | null,
): boolean {
  return ordinaryHit || replacement !== null;
}

export function selectedAttackRollMissToHitReplacement(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly attackRoll: BattleAttackRollResult;
  readonly ordinaryHit: boolean;
  /** The replacement was taken with the roll, whatever the Reactions changed since. */
  readonly hitReactionsAreDone: JudgedAttackRoll["hitReactionsAreDone"];
}): AttackRollMissToHitReplacement | null {
  const procedureRef = input.attackRoll.missToHitReplacementProcedureRef;
  if (procedureRef === undefined) {
    return null;
  }
  if (input.hitReactionsAreDone) {
    return { procedureRef };
  }
  if (input.ordinaryHit) {
    return null;
  }
  return attackRollMissToHitReplacementForProcedure(
    input.state,
    input.attackerId,
    procedureRef,
    {
      subject: input.subject,
      targetId: input.targetId,
      attackRoll: input.attackRoll,
    },
  );
}

export function attackRollMissToHitReplacementForProcedure(
  state: BattleState,
  attackerId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
  context: PendingAttackRollMissToHitReplacementContext,
): AttackRollMissToHitReplacement | null {
  const attacker = state.combatants.get(attackerId);
  if (attacker?.origin.kind !== "character") {
    return null;
  }
  const hasReplacementProfile =
    attacker.origin.execution.procedureBindings.some(
      (binding) =>
        binding.procedureRef === procedureRef &&
        binding.procedure.kind === "unitSupportProfile" &&
        typeof binding.procedure.execution === "object" &&
        binding.procedure.execution.kind ===
          ATTACK_ROLL_MISS_TO_HIT_REPLACEMENT_SUPPORT_PROFILE,
    );
  if (!hasReplacementProfile) {
    return null;
  }
  const pendingSelection =
    state.currentTurnResources.pendingAttackRollMissToHitReplacementSelection;
  return (pendingSelection?.attackerId === attackerId &&
    pendingSelection.procedureRef === procedureRef &&
    samePendingAttackRollMissToHitReplacementContext(
      pendingSelection.context,
      context,
    )) ||
    eligibleAttackRollMissToHitReplacements(attacker).some(
      (replacement) => replacement.procedureRef === procedureRef,
    )
    ? { procedureRef }
    : null;
}

export function recordAttackRollMissToHitReplacementUsed(
  state: BattleState,
  attackerId: CombatantId,
  replacement: AttackRollMissToHitReplacement | null,
  context: PendingAttackRollMissToHitReplacementContext,
): BattleState {
  if (replacement === null) {
    return state;
  }
  const attacker = state.combatants.get(attackerId);
  if (attacker === undefined) {
    return state;
  }
  const alreadyUsed =
    attacker.attackRollMissToHitReplacementsUsedSinceTurnStart.some(
      (usage) => usage.procedureRef === replacement.procedureRef,
    );
  return {
    ...state,
    combatants: new Map(state.combatants).set(attackerId, {
      ...attacker,
      attackRollMissToHitReplacementsUsedSinceTurnStart: alreadyUsed
        ? attacker.attackRollMissToHitReplacementsUsedSinceTurnStart
        : [
            ...attacker.attackRollMissToHitReplacementsUsedSinceTurnStart,
            { procedureRef: replacement.procedureRef },
          ],
    }),
    currentTurnResources: {
      ...state.currentTurnResources,
      pendingAttackRollMissToHitReplacementSelection: {
        attackerId,
        procedureRef: replacement.procedureRef,
        context,
      },
    },
  };
}

export function samePendingAttackRollMissToHitReplacementContext(
  left: PendingAttackRollMissToHitReplacementContext,
  right: PendingAttackRollMissToHitReplacementContext,
): boolean {
  return (
    left.targetId === right.targetId &&
    sameBattleSubject(left.subject, right.subject) &&
    sameAttackRollMissToHitReplacementRoll(left.attackRoll, right.attackRoll)
  );
}

export function sameAttackRollMissToHitReplacementRoll(
  left: BattleAttackRollResult,
  right: BattleAttackRollResult,
): boolean {
  return (
    left.total === right.total &&
    d20TestRollsEqual(left.d20TestRoll, right.d20TestRoll) &&
    left.activatedOngoingFeatureProcedureRef ===
      right.activatedOngoingFeatureProcedureRef &&
    left.missToHitReplacementProcedureRef ===
      right.missToHitReplacementProcedureRef
  );
}

export function clearPendingAttackRollMissToHitReplacementSelection(
  resources: BattleTurnResources,
  attackerId: CombatantId,
): BattleTurnResources {
  const pending = resources.pendingAttackRollMissToHitReplacementSelection;
  if (pending?.attackerId !== attackerId) {
    return resources;
  }
  const {
    pendingAttackRollMissToHitReplacementSelection: _completedSelection,
    ...withoutPendingSelection
  } = resources;
  return withoutPendingSelection;
}

export function selectedWeaponDamageDiceRollChoice(
  eligibleProcedureRefs: readonly BattleProcedureExecutionRef[],
  choice: WeaponDamageDiceRollChoiceFill | undefined,
): WeaponDamageDiceRollChoiceFill | null {
  if (choice === undefined) {
    return null;
  }
  return eligibleProcedureRefs.includes(choice.procedureRef) ? choice : null;
}

export function selectedAttackDamageDieFloorChoice(
  eligibleProcedureRefs: readonly BattleProcedureExecutionRef[],
  choice: AttackDamageDieFloorChoiceFill | undefined,
): AttackDamageDieFloorChoiceFill | null {
  if (choice === undefined) {
    return null;
  }
  return eligibleProcedureRefs.includes(choice.procedureRef) ? choice : null;
}

export function weaponAttackDamageExpression(
  attack: SupportedAttackActionOption,
  critical = false,
  attackRoll?: AttackRollResult,
  attackDamageRiders: readonly AttackDamageRider[] = [],
  spellWeaponDamageRiders: readonly SpellAttackDamageComponent[] = [],
  spellTargetDamageRiders: readonly SpellTargetDamageRider[] = [],
  ongoingDamageModifier = 0,
): string {
  const damage = attackDamage(attack);
  const components = attackDamageComponents(
    attack,
    critical,
    attackRoll,
    attackDamageRiders,
    spellWeaponDamageRiders,
    spellTargetDamageRiders,
  );
  const attackLevelDamageModifier =
    attackDamageModifier(attack) + ongoingDamageModifier;

  if (
    attack.kind === "statBlockAttack" &&
    damageComponentTypes(components) > 1
  ) {
    return components
      .map((component, index) =>
        statBlockTypedDamageComponentExpression(
          component,
          index,
          index === 0 ? attackLevelDamageModifier : 0,
        ),
      )
      .join("");
  }

  const modifier = signedModifier(
    attackLevelDamageModifier + damageComponentFlatModifier(components),
  );

  return `${components
    .map((component, index) => {
      const sign = component.operation === "subtract" ? "-" : "+";
      const dice = `${component.expr.dice}d${component.expr.dieSize}`;
      return index === 0 && sign === "+" ? dice : `${sign}${dice}`;
    })
    .join("")}${modifier}-${damage.damageType}`;
}

function damageComponentFlatModifier(
  components: readonly AttackDamageComponent[],
): number {
  return components.reduce(
    (total, component) =>
      total +
      (component.operation === "subtract" ? -1 : 1) *
        (component.expr.flat ?? 0),
    0,
  );
}

function damageComponentTypes(
  components: readonly AttackDamageComponent[],
): number {
  return new Set(components.map((component) => component.damageType)).size;
}

function statBlockTypedDamageComponentExpression(
  component: AttackDamageComponent,
  index: number,
  attackLevelDamageModifier: number,
): string {
  const sign = component.operation === "subtract" ? "-" : "+";
  const dice = `${component.expr.dice}d${component.expr.dieSize}`;
  const prefix = index === 0 && sign === "+" ? "" : sign;
  return `${prefix}${dice}${signedModifier(
    (component.expr.flat ?? 0) + attackLevelDamageModifier,
  )}-${component.damageType}`;
}

export function signedModifier(modifier: number): string {
  if (modifier === 0) {
    return "";
  }

  return modifier > 0 ? `+${modifier}` : `${modifier}`;
}
