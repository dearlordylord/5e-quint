import type { UnitFeatureProcedureExecution } from "./character-execution-vocabulary.ts";
import type { AdmittedThrownWeaponDelivery } from "./weapon-attack-delivery.ts";
import type { HitPointMaximumDecrease } from "./procedure-execution/spell-execution-vocabulary.ts";
export type { AdmittedThrownWeaponDelivery } from "./weapon-attack-delivery.ts";
import type { AdmittedVersatileMeleeDamage } from "./weapon-melee-grip-damage.ts";
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-ATTACK-PROCEDURE-001 RAW-STAT-BLOCK-DAMAGE-PROCEDURE-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.attack-procedure
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ATTACK_PROCEDURE
import type {
  AbilityModifier,
  AttackBonus,
  Condition,
  DamageDieSize,
  PositiveInteger,
  ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type {
  Ability,
  CreatureAttackRollMechanics,
  DamageType,
  DiceExpr,
  Size,
  StatBlockValue,
  WeaponDamage,
} from "@dnd/surface/surface/types";
import { Brand, Match } from "effect";
import { optionalProperty } from "./optional-property.ts";
import type { AttackRollAbility } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type {
  CharacterWeaponAttackExecutionWeapon,
  WeaponBonusTemplateMagic,
  WeaponMagicBonus,
} from "./character-weapon-execution-schema.ts";
import type { AttackDamageAbilityModifierChoice } from "./battle-reducer/attack-damage-ability-modifier-choice.ts";
import {
  statBlockAttackDamageSelectionsEqual,
  statBlockAttackDamageSelectionKey,
  type StatBlockAttackDamageComponentRef,
  type StatBlockAttackDamageSelection,
} from "./stat-block-attack-damage-selection.ts";
export type {
  StatBlockAttackDamageComponentRef,
  StatBlockAttackDamageSelection,
  StatBlockDamageComponentNotation,
} from "./stat-block-attack-damage-selection.ts";
export type { AttackDamageAbilityModifierChoice };

export const UNARMED_STRIKE_NAME = "Unarmed Strike";
import type {
  BattleAttackProcedureExecutionRef,
  BattleObjectId,
  BattleProcedureExecutionRef,
  BattleStatBlockProcedureExecutionRef,
} from "./identity.ts";

export type BattleWeaponDamage = Extract<
  WeaponDamage,
  { readonly kind: "dice" }
>;

export type CharacterWeaponAttackAbilityChoice = {
  readonly ability: Ability;
  readonly abilityModifier: AbilityModifier;
  readonly attackBonus: AttackBonus;
  readonly damageAbilityModifier: AbilityModifier;
  readonly attackDamageAbilityModifierChoice?: AttackDamageAbilityModifierChoice;
};

export type CharacterWeaponAttackDamageTypeChoices = readonly [
  DamageType,
  DamageType,
  ...DamageType[],
];

export type { CharacterWeaponAttackExecutionWeapon } from "./character-weapon-execution-schema.ts";

/**
 * How a weapon attack reaches its target when the weapon offers more than its
 * category's own delivery. SRD 5.2.1 "Thrown": a Melee weapon with the Thrown
 * property can be thrown to make a ranged attack. A weapon attack without a
 * delivery uses its category: melee for a Melee weapon, ranged for a Ranged one.
 */
export const WEAPON_ATTACK_DELIVERIES = ["thrown"] as const;
export type WeaponAttackDelivery = (typeof WEAPON_ATTACK_DELIVERIES)[number];

export type CharacterWeaponAttackActionOption = {
  readonly kind: "weapon";
  readonly weapon: CharacterWeaponAttackExecutionWeapon;
  readonly weaponObjectId: BattleObjectId;
  readonly weaponDelivery?: AdmittedThrownWeaponDelivery;
  readonly meleeGripDamage?: AdmittedVersatileMeleeDamage;
  /**
   * The magic of the piece of ammunition the attack fires. Omission means a
   * nonmagical piece, or a weapon that fires none.
   */
  readonly ammunitionMagic?: WeaponBonusTemplateMagic;
  readonly ability: Ability;
  readonly abilityModifier: AbilityModifier;
  readonly attackBonus?: AttackBonus;
  readonly damageAbilityModifier?: AbilityModifier;
  readonly attackDamageAbilityModifierChoice?: AttackDamageAbilityModifierChoice;
  readonly damageBonus?: number;
  readonly damageTypeChoices?: CharacterWeaponAttackDamageTypeChoices;
  readonly alternateAbilityChoices?: ReadonlyNonEmptyArray<CharacterWeaponAttackAbilityChoice>;
};

export type UnarmedStrikeDamageProfile =
  | {
      readonly kind: "base";
      /** Bludgeoning, or Force from a feature such as Empowered Strikes. */
      readonly damageType: "bludgeoning" | "force";
      readonly flat: 1;
    }
  | {
      readonly kind: "mechanicalReplacement";
      readonly dice: 1;
      readonly dieSize: DamageDieSize;
      readonly damageType: DamageType;
    }
  | {
      readonly kind: "procedureReplacement";
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly dice: 1;
      readonly dieSize: DamageDieSize;
      readonly damageType: DamageType;
    };

export type UnarmedStrikeDamageEffect = {
  readonly kind: "damage";
  readonly damage: UnarmedStrikeDamageProfile;
};

export type CharacterUnarmedStrikeActionOption = {
  readonly kind: "unarmedStrike";
  readonly effect: UnarmedStrikeDamageEffect;
  readonly attackAbility: AttackRollAbility;
  readonly attackAbilityModifier: AbilityModifier;
  readonly attackBonus: AttackBonus;
  readonly damageAbilityModifier: AbilityModifier;
  readonly damageBonus?: number;
  /**
   * A damage type the strike can deal in place of its normal one (SRD 5.2.1
   * Monk Empowered Strikes).
   */
  readonly alternateDamageType?: "force";
};

export type CharacterAttackActionOption =
  | CharacterWeaponAttackActionOption
  | CharacterUnarmedStrikeActionOption;

export type BoundCharacterWeaponAttackActionOption =
  CharacterWeaponAttackActionOption & {
    readonly procedureRef: BattleAttackProcedureExecutionRef;
  };

export type BoundCharacterUnarmedStrikeActionOption =
  CharacterUnarmedStrikeActionOption & {
    readonly procedureRef: BattleAttackProcedureExecutionRef;
  };

export type BoundCharacterAttackActionOption =
  | BoundCharacterWeaponAttackActionOption
  | BoundCharacterUnarmedStrikeActionOption;

type LiteralStatBlockValue = Extract<
  StatBlockValue,
  { readonly kind: "literal" }
>;

type SupportedStatBlockBaseDamageEffect = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  { readonly kind: "damage" }
> & {
  readonly amount:
    | {
        readonly kind: "fixed";
        readonly expr: DiceExpr;
        readonly static?: number;
      }
    | {
        readonly kind: "fixed";
        readonly static: number;
      };
  readonly damageType: DamageType;
};

type SupportedStatBlockAdvantageBonusDamageEffect = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  { readonly kind: "conditional_bonus_damage" }
> & {
  readonly when: { readonly kind: "attack_roll_had_advantage" };
  readonly amount:
    | {
        readonly kind: "fixed";
        readonly expr: DiceExpr;
        readonly static?: number;
      }
    | {
        readonly kind: "fixed";
        readonly static: number;
      };
  readonly damageType: DamageType;
};

type SupportedStatBlockAttackHitTargetSizeConditionEffect = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  { readonly kind: "apply_condition_if_target_size_at_most" }
> & {
  readonly condition: "prone";
};

/** A drain by the damage the hit deals (Life Drain). */
type SupportedStatBlockAttackHitPointMaximumDecreaseEffect = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  { readonly kind: "decrease_hit_point_maximum_by_damage_taken" }
>;

type SupportedStatBlockBaseDamageEffectList =
  ReadonlyNonEmptyArray<SupportedStatBlockBaseDamageEffect>;

type SupportedStatBlockAttackDamageEffectList =
  | SupportedStatBlockBaseDamageEffectList
  | readonly [
      SupportedStatBlockAdvantageBonusDamageEffect,
      ...SupportedStatBlockBaseDamageEffectList,
    ]
  | readonly [
      ...SupportedStatBlockBaseDamageEffectList,
      SupportedStatBlockAdvantageBonusDamageEffect,
    ];

type SupportedStatBlockAttackEffectList =
  | SupportedStatBlockAttackDamageEffectList
  | readonly [
      ...SupportedStatBlockAttackDamageEffectList,
      SupportedStatBlockAttackHitTargetSizeConditionEffect,
    ]
  | readonly [
      ...SupportedStatBlockAttackDamageEffectList,
      SupportedStatBlockAttackHitPointMaximumDecreaseEffect,
    ];

export type SupportedCreatureAttackRollMechanics = Omit<
  CreatureAttackRollMechanics,
  | "attackBonus"
  | "multiattackCount"
  | "onHit"
  | "attackType"
  | "reachFeet"
  | "rangeFeet"
  | "ammunition"
> & {
  readonly attackBonus: LiteralStatBlockValue;
  readonly multiattackCount?: never;
  readonly onHit: SupportedStatBlockAttackEffectList;
} & (
    | {
        readonly attackType: "melee";
        readonly reachFeet: number;
        readonly rangeFeet?: never;
        readonly ammunition?: never;
      }
    | {
        readonly attackType: "ranged";
        readonly reachFeet?: never;
        readonly rangeFeet: { readonly normal: number; readonly long: number };
        readonly ammunition?: import("@dnd/shared/game-facts").AmmunitionKind;
      }
    | {
        readonly attackType: "melee_or_ranged";
        readonly reachFeet: number;
        readonly rangeFeet: { readonly normal: number; readonly long: number };
        readonly ammunition?: never;
      }
  );

type OmitEach<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

/** An attack as one attack roll makes it: melee or ranged, never both. */
export type SupportedStatBlockAttackRollMechanics = OmitEach<
  Exclude<
    SupportedCreatureAttackRollMechanics,
    { readonly attackType: "melee_or_ranged" }
  >,
  "onHit"
>;

/** The attack types a printed "Melee or Ranged Attack Roll" offers. */
export const STAT_BLOCK_CHOSEN_ATTACK_TYPES = ["melee", "ranged"] as const;
export type StatBlockChosenAttackType =
  (typeof STAT_BLOCK_CHOSEN_ATTACK_TYPES)[number];

export type StatBlockAttackHitTargetSizePredicate = {
  readonly kind: "targetCreatureSizeAtMost";
  readonly maxCreatureSize: Size;
};

export type StatBlockAttackHitTargetSizeConditionRider = {
  readonly condition: "prone";
  readonly targetSizePredicate: StatBlockAttackHitTargetSizePredicate;
};

export const STAT_BLOCK_ATTACK_ROLL_ADVANTAGE_PREDICATES = [
  "nonIncapacitatedAllyWithin5FeetOfTarget",
] as const;

export type StatBlockAttackRollAdvantagePredicate =
  (typeof STAT_BLOCK_ATTACK_ROLL_ADVANTAGE_PREDICATES)[number];

export type StatBlockTraitAttackRollMode = {
  readonly mode: "advantage";
  readonly predicate: StatBlockAttackRollAdvantagePredicate;
};

/**
 * A Stat Block trait's Advantage or Disadvantage that the creatures' own state
 * decides. It belongs to the creature, so it reaches every attack roll its text
 * covers, not only the Stat Block's attacks.
 */
export type StatBlockTraitStateAttackRollMode =
  | {
      readonly mode: "advantage";
      /** Bloodied Fury: "While Bloodied". */
      readonly predicate: "whileBloodied";
      readonly attackRolls: "any" | "melee";
    }
  | {
      readonly mode: "advantage";
      /** Blood Frenzy: a creature "that doesn't have all its Hit Points". */
      readonly predicate: "againstCreatureMissingHitPoints";
    }
  | {
      readonly mode: "disadvantage";
      /** Blurred Form: attack rolls against the creature with the trait. */
      readonly predicate: "againstSelfUnlessIncapacitated";
    }
  | StatBlockTraitInLightRollMode;

/**
 * The lights a Stat Block trait can name. The table reports each separately;
 * neither is derived from the other.
 */
export const BATTLE_TRAIT_LIGHTS = ["sunlight", "brightLight"] as const;
export type BattleTraitLight = (typeof BATTLE_TRAIT_LIGHTS)[number];

/**
 * A Stat Block trait's Disadvantage on the creature's own rolls while it is in
 * the light the trait names: Sunlight Sensitivity's "While in sunlight", or
 * Light Sensitivity's "While in Bright Light". The table reports the light.
 */
export type StatBlockTraitInLightRollMode = {
  readonly mode: "disadvantage";
  readonly predicate: "whileInLight";
  readonly light: BattleTraitLight;
};

/**
 * A Stat Block trait's Advantage or Disadvantage on some of the creature's
 * saving throws: Magic Resistance's "against spells and other magical
 * effects", Bloodied Frenzy's "While Bloodied", or Sunlight Weakness's "While
 * in sunlight".
 */
export type StatBlockTraitSavingThrowRollMode =
  | {
      readonly mode: "advantage";
      readonly predicate: "againstSpellOrOtherMagicalEffect" | "whileBloodied";
    }
  | StatBlockTraitInLightRollMode;

/**
 * The movement of its own that a Stat Block trait keeps from provoking
 * Opportunity Attacks: Agile's "when it moves out of an enemy's reach", or
 * Flyby's "when it flies out of an enemy's reach".
 */
export type StatBlockTraitUnprovokingMovement = "any" | "fly";

/**
 * What a creature takes instead when a saving throw with this ability would
 * leave it half the damage, unless it is Incapacitated: Evasion, as a class
 * feature or a Stat Block trait.
 */
export type SaveDamageReplacement = Pick<
  Extract<
    UnitFeatureProcedureExecution,
    { readonly kind: "saveDamageReplacement" }
  >,
  "ability" | "onSuccess" | "onFail"
>;

/**
 * A condition a Stat Block trait says the creature has, with nothing that
 * ends it: "The stalker has the Invisible condition."
 */
export type StatBlockTraitConstantCondition = Extract<Condition, "invisible">;

/**
 * A creature's heads as Hit Points of their own: the Hydra's Multiple Heads.
 */
export type StatBlockTraitMultipleHeads = {
  readonly heads: PositiveInteger;
  /** A head dies when the damage of one turn reaches this. */
  readonly headDiesAtDamageInTurn: PositiveInteger;
  /** What grows at the end of its turn for each head that died. */
  readonly headsGrownPerDeadHead: PositiveInteger;
  /** Damage of this type since its last turn keeps heads from growing. */
  readonly growthPreventedByDamageType: DamageType;
  readonly hitPointsRegainedOnGrowth: PositiveInteger;
};

export const STAT_BLOCK_ATTACK_SECTIONS = [
  "actions",
  "legendaryActions",
] as const;
export type StatBlockAttackSection =
  (typeof STAT_BLOCK_ATTACK_SECTIONS)[number];

export type StatBlockAttackActionOption = {
  readonly kind: "statBlockAttack";
  readonly procedureRef: BattleStatBlockProcedureExecutionRef;
  readonly attack: SelectedStatBlockAttackRollMechanics;
  /**
   * Present when the stat block prints "Melee or Ranged Attack Roll": this
   * option is one of its two attack types, so its selection names the type.
   */
  readonly meleeOrRanged?: true;
  readonly traitAttackRollModes?: ReadonlyNonEmptyArray<StatBlockTraitAttackRollMode>;
};

export type SupportedAttackActionOption =
  | CharacterAttackActionOption
  | StatBlockAttackActionOption;

export type BoundSupportedAttackActionOption =
  | BoundCharacterAttackActionOption
  | StatBlockAttackActionOption;

export function unboundAttackActionOption(
  attack: SupportedAttackActionOption | BoundCharacterAttackActionOption,
): SupportedAttackActionOption {
  return Match.value(attack).pipe(
    Match.when({ kind: "weapon" }, (attack) => {
      if (!("procedureRef" in attack)) return attack;
      const { procedureRef: _procedureRef, ...unboundAttack } = attack;
      return unboundAttack;
    }),
    Match.when({ kind: "unarmedStrike" }, (attack) => {
      if (!("procedureRef" in attack)) return attack;
      const { procedureRef: _procedureRef, ...unboundAttack } = attack;
      return unboundAttack;
    }),
    Match.when({ kind: "statBlockAttack" }, (attack) => attack),
    Match.exhaustive,
  );
}

/** The ability an attack roll uses, as the Attack Outcome Trigger reads it. */
export type BattleAttackExecutionAbility = AttackRollAbility;

export type CharacterAttackExecutionSelection = {
  readonly procedureRef: BattleAttackProcedureExecutionRef;
  readonly attackAbility: BattleAttackExecutionAbility;
  readonly attackDamageType: DamageType;
  readonly weaponDelivery?: WeaponAttackDelivery;
  /** Which stock of the weapon's ammunition is fired: omission, nonmagical. */
  readonly ammunitionMagicBonus?: WeaponMagicBonus;
};
type StatBlockAttackExecutionSelectionBase = {
  readonly procedureRef: BattleStatBlockProcedureExecutionRef;
  readonly attackAbility?: never;
  readonly attackDamageType?: never;
  readonly weaponDelivery?: never;
  readonly ammunitionMagicBonus?: never;
};
export type StatBlockAttackExecutionSelection =
  StatBlockAttackExecutionSelectionBase & {
    readonly statBlockDamageSelection: StatBlockAttackDamageSelection;
    /** The chosen type of a "Melee or Ranged" attack; absent for any other. */
    readonly statBlockAttackType?: StatBlockChosenAttackType;
  };
export type BoundAttackExecutionSelection =
  | CharacterAttackExecutionSelection
  | StatBlockAttackExecutionSelection;

export type AttackExecutionSelectionIdentity = BoundAttackExecutionSelection;

export function attackExecutionAbility(
  attack: SupportedAttackActionOption,
): BattleAttackExecutionAbility | undefined {
  if (attack.kind === "weapon") return attack.ability;
  if (attack.kind === "unarmedStrike") return attack.attackAbility;
  return attack.attack.attackAbility;
}

export function attackExecutionWeaponDelivery(
  attack: SupportedAttackActionOption,
): WeaponAttackDelivery | undefined {
  return attack.kind === "weapon" ? attack.weaponDelivery?.kind : undefined;
}

function statBlockChosenAttackType(
  attack: StatBlockAttackActionOption,
): StatBlockChosenAttackType | undefined {
  return attack.meleeOrRanged === true ? attack.attack.attackType : undefined;
}

export function attackExecutionAmmunitionMagicBonus(
  attack: SupportedAttackActionOption,
): WeaponMagicBonus | undefined {
  return attack.kind === "weapon" ? attack.ammunitionMagic?.bonus : undefined;
}

export function attackExecutionDamageType(
  attack: SupportedAttackActionOption,
): DamageType | undefined {
  if (attack.kind === "weapon") return attack.weapon.damage.damageType;
  if (attack.kind === "unarmedStrike") return attack.effect.damage.damageType;
  return undefined;
}

export function attackExecutionSelectionForOption(
  attack: BoundCharacterAttackActionOption,
): CharacterAttackExecutionSelection;
export function attackExecutionSelectionForOption(
  attack: StatBlockAttackActionOption,
): StatBlockAttackExecutionSelection;
export function attackExecutionSelectionForOption(
  attack: BoundSupportedAttackActionOption,
): BoundAttackExecutionSelection;
export function attackExecutionSelectionForOption(
  attack: BoundSupportedAttackActionOption,
): BoundAttackExecutionSelection {
  if (attack.kind === "statBlockAttack") {
    return {
      procedureRef: attack.procedureRef,
      statBlockDamageSelection: statBlockAttackDamageSelectionForDamage(
        attack.attack.onHit.damage,
      ),
      ...optionalProperty(
        "statBlockAttackType",
        statBlockChosenAttackType(attack),
      ),
    };
  }
  return {
    procedureRef: attack.procedureRef,
    attackAbility:
      attack.kind === "weapon" ? attack.ability : attack.attackAbility,
    attackDamageType:
      attack.kind === "weapon"
        ? attack.weapon.damage.damageType
        : attack.effect.damage.damageType,
    ...(attack.kind === "weapon" && attack.weaponDelivery !== undefined
      ? { weaponDelivery: attack.weaponDelivery.kind }
      : {}),
    ...optionalProperty(
      "ammunitionMagicBonus",
      attackExecutionAmmunitionMagicBonus(attack),
    ),
  };
}

function statBlockAttackSelectionMatchesOption(
  selection: BoundAttackExecutionSelection,
  attack: StatBlockAttackActionOption,
): boolean {
  return (
    selection.attackAbility === undefined &&
    selection.attackDamageType === undefined &&
    "statBlockDamageSelection" in selection &&
    selection.statBlockAttackType === statBlockChosenAttackType(attack) &&
    statBlockAttackDamageSelectionsEqual(
      selection.statBlockDamageSelection,
      statBlockAttackDamageSelectionForDamage(attack.attack.onHit.damage),
    )
  );
}

export function boundAttackExecutionSelectionMatchesOption(
  selection: BoundAttackExecutionSelection,
  attack: BoundSupportedAttackActionOption,
): boolean {
  if (selection.procedureRef !== attack.procedureRef) return false;
  return attack.kind === "statBlockAttack"
    ? statBlockAttackSelectionMatchesOption(selection, attack)
    : selection.attackAbility === attackExecutionAbility(attack) &&
        selection.attackDamageType === attackExecutionDamageType(attack) &&
        weaponUseMatchesOption(selection, attack);
}

/** Whether the weapon is thrown or not, and fires the piece, the same way. */
function weaponUseMatchesOption(
  selection: BoundAttackExecutionSelection,
  attack: BoundSupportedAttackActionOption,
): boolean {
  return (
    selection.weaponDelivery === attackExecutionWeaponDelivery(attack) &&
    selection.ammunitionMagicBonus ===
      attackExecutionAmmunitionMagicBonus(attack)
  );
}

export function boundAttackExecutionSelectionKey(
  selection: BoundAttackExecutionSelection,
): string {
  return attackExecutionSelectionKey(selection);
}

export function attackExecutionSelectionKey(
  selection: AttackExecutionSelectionIdentity,
): string {
  const identity = [
    "boundAttack",
    selection.procedureRef,
    selection.attackAbility ?? null,
    selection.attackDamageType ?? null,
    ...(selection.weaponDelivery === undefined
      ? []
      : [selection.weaponDelivery]),
    ...(selection.ammunitionMagicBonus === undefined
      ? []
      : [{ ammunitionMagicBonus: selection.ammunitionMagicBonus }]),
  ];
  return JSON.stringify(
    "statBlockDamageSelection" in selection
      ? [
          ...identity,
          statBlockAttackDamageSelectionKey(selection.statBlockDamageSelection),
          ...(selection.statBlockAttackType === undefined
            ? []
            : [selection.statBlockAttackType]),
        ]
      : identity,
  );
}

export function attackExecutionSelectionIdentitiesEqual(
  left: AttackExecutionSelectionIdentity,
  right: AttackExecutionSelectionIdentity,
): boolean {
  return (
    attackExecutionSelectionKey(left) === attackExecutionSelectionKey(right)
  );
}

export type StatBlockAttackDamageComponent =
  | {
      readonly componentRef: StatBlockAttackDamageComponentRef;
      readonly expr: DiceExpr;
      readonly static?: number;
      readonly damageType: DamageType;
    }
  | {
      readonly componentRef: StatBlockAttackDamageComponentRef;
      /** A printed fixed amount with no authored dice expression. */
      readonly static: number;
      readonly damageType: DamageType;
    };

export type StatBlockAttackDamage = {
  readonly baseComponents: ReadonlyNonEmptyArray<StatBlockAttackDamageComponent>;
  readonly advantageBonus?: StatBlockAttackDamageComponent;
};

export type SelectedStatBlockAttackDamageComponent =
  | {
      readonly kind: "fixed";
      readonly componentRef: StatBlockAttackDamageComponentRef;
      readonly amount: number;
      readonly damageType: DamageType;
    }
  | {
      readonly kind: "rolled";
      readonly componentRef: StatBlockAttackDamageComponentRef;
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    };

export type SelectedStatBlockAttackDamageComponents = {
  readonly baseComponents: ReadonlyNonEmptyArray<SelectedStatBlockAttackDamageComponent>;
  readonly advantageBonus?: SelectedStatBlockAttackDamageComponent;
};

export type SelectedStatBlockAttackDamage =
  SelectedStatBlockAttackDamageComponents &
    Brand.Brand<"SelectedStatBlockAttackDamage">;

const statBlockAttackDamageSelectionFromSelectedDamage =
  Brand.nominal<StatBlockAttackDamageSelection>();

export type SelectedStatBlockAttackHitEffects = {
  readonly damage: SelectedStatBlockAttackDamage;
  readonly conditionRider?: StatBlockAttackHitTargetSizeConditionRider;
  /** The hit drains the target's Hit Point maximum by the damage it takes. */
  readonly hitPointMaximumDecrease?: HitPointMaximumDecrease;
};

export type SelectedStatBlockAttackRollMechanics = OmitEach<
  SupportedStatBlockAttackRollMechanics,
  "onHit"
> & {
  readonly onHit: SelectedStatBlockAttackHitEffects;
};

export function statBlockAttackDamageSelectionForDamage(
  damage: SelectedStatBlockAttackDamage,
): StatBlockAttackDamageSelection {
  const [firstBaseComponent, ...remainingBaseComponents] =
    damage.baseComponents;
  return statBlockAttackDamageSelectionFromSelectedDamage([
    statBlockAttackDamageComponentSelection(firstBaseComponent),
    ...remainingBaseComponents.map(statBlockAttackDamageComponentSelection),
    ...(damage.advantageBonus === undefined
      ? []
      : [statBlockAttackDamageComponentSelection(damage.advantageBonus)]),
  ]);
}

function statBlockAttackDamageComponentSelection(
  component: SelectedStatBlockAttackDamageComponent,
): {
  readonly componentRef: StatBlockAttackDamageComponentRef;
  readonly notation: "rolled" | "static";
} {
  return {
    componentRef: component.componentRef,
    notation: Match.value(component).pipe(
      Match.discriminatorsExhaustive("kind")({
        fixed: () => "static" as const,
        rolled: () => "rolled" as const,
      }),
    ),
  };
}
