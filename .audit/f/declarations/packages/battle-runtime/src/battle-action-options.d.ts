import type { AdmittedThrownWeaponDelivery } from "./weapon-attack-delivery.ts";
export type { AdmittedThrownWeaponDelivery } from "./weapon-attack-delivery.ts";
import type { AdmittedVersatileMeleeDamage } from "./weapon-melee-grip-damage.ts";
import type {
  AbilityModifier,
  AttackBonus,
  DamageDieSize,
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
import { Brand } from "effect";
import type { AttackRollAbility } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type { CharacterWeaponAttackExecutionWeapon } from "./character-weapon-execution-schema.ts";
import type { AttackDamageAbilityModifierChoice } from "./battle-reducer/attack-damage-ability-modifier-choice.ts";
import {
  type StatBlockAttackDamageComponentRef,
  type StatBlockAttackDamageSelection,
} from "./stat-block-attack-damage-selection.ts";
export type {
  StatBlockAttackDamageComponentRef,
  StatBlockAttackDamageSelection,
  StatBlockDamageComponentNotation,
} from "./stat-block-attack-damage-selection.ts";
export type { AttackDamageAbilityModifierChoice };
export declare const UNARMED_STRIKE_NAME = "Unarmed Strike";
import type {
  BattleAttackProcedureExecutionRef,
  BattleObjectId,
  BattleProcedureExecutionRef,
  BattleStatBlockProcedureExecutionRef,
} from "./identity.ts";
export type BattleWeaponDamage = Extract<
  WeaponDamage,
  {
    readonly kind: "dice";
  }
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
export declare const WEAPON_ATTACK_DELIVERIES: readonly ["thrown"];
export type WeaponAttackDelivery = (typeof WEAPON_ATTACK_DELIVERIES)[number];
export type CharacterWeaponAttackActionOption = {
  readonly kind: "weapon";
  readonly weapon: CharacterWeaponAttackExecutionWeapon;
  readonly weaponObjectId: BattleObjectId;
  readonly weaponDelivery?: AdmittedThrownWeaponDelivery;
  readonly meleeGripDamage?: AdmittedVersatileMeleeDamage;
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
      readonly damageType: "bludgeoning";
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
  {
    readonly kind: "literal";
  }
>;
type SupportedStatBlockBaseDamageEffect = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  {
    readonly kind: "damage";
  }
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
  {
    readonly kind: "conditional_bonus_damage";
  }
> & {
  readonly when: {
    readonly kind: "attack_roll_had_advantage";
  };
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
  {
    readonly kind: "apply_condition_if_target_size_at_most";
  }
> & {
  readonly condition: "prone";
};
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
        readonly rangeFeet: {
          readonly normal: number;
          readonly long: number;
        };
        readonly ammunition?: import("@dnd/shared/game-facts").AmmunitionKind;
      }
  );
type OmitEach<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;
export type SupportedStatBlockAttackRollMechanics = OmitEach<
  SupportedCreatureAttackRollMechanics,
  "onHit"
>;
export type StatBlockAttackHitTargetSizePredicate = {
  readonly kind: "targetCreatureSizeAtMost";
  readonly maxCreatureSize: Size;
};
export type StatBlockAttackHitTargetSizeConditionRider = {
  readonly condition: "prone";
  readonly targetSizePredicate: StatBlockAttackHitTargetSizePredicate;
};
export declare const STAT_BLOCK_ATTACK_ROLL_ADVANTAGE_PREDICATES: readonly [
  "nonIncapacitatedAllyWithin5FeetOfTarget",
];
export type StatBlockAttackRollAdvantagePredicate =
  (typeof STAT_BLOCK_ATTACK_ROLL_ADVANTAGE_PREDICATES)[number];
export type StatBlockTraitAttackRollMode = {
  readonly mode: "advantage";
  readonly predicate: StatBlockAttackRollAdvantagePredicate;
};
export declare const STAT_BLOCK_ATTACK_SECTIONS: readonly [
  "actions",
  "legendaryActions",
];
export type StatBlockAttackSection =
  (typeof STAT_BLOCK_ATTACK_SECTIONS)[number];
export type StatBlockAttackActionOption = {
  readonly kind: "statBlockAttack";
  readonly procedureRef: BattleStatBlockProcedureExecutionRef;
  readonly attack: SelectedStatBlockAttackRollMechanics;
  readonly traitAttackRollModes?: ReadonlyNonEmptyArray<StatBlockTraitAttackRollMode>;
};
export type SupportedAttackActionOption =
  | CharacterAttackActionOption
  | StatBlockAttackActionOption;
export type BoundSupportedAttackActionOption =
  | BoundCharacterAttackActionOption
  | StatBlockAttackActionOption;
export declare function unboundAttackActionOption(
  attack: SupportedAttackActionOption | BoundCharacterAttackActionOption,
): SupportedAttackActionOption;
/** The ability an attack roll uses, as the Attack Outcome Trigger reads it. */
export type BattleAttackExecutionAbility = AttackRollAbility;
export type CharacterAttackExecutionSelection = {
  readonly procedureRef: BattleAttackProcedureExecutionRef;
  readonly attackAbility: BattleAttackExecutionAbility;
  readonly attackDamageType: DamageType;
  readonly weaponDelivery?: WeaponAttackDelivery;
};
type StatBlockAttackExecutionSelectionBase = {
  readonly procedureRef: BattleStatBlockProcedureExecutionRef;
  readonly attackAbility?: never;
  readonly attackDamageType?: never;
  readonly weaponDelivery?: never;
};
export type StatBlockAttackExecutionSelection =
  StatBlockAttackExecutionSelectionBase & {
    readonly statBlockDamageSelection: StatBlockAttackDamageSelection;
  };
export type BoundAttackExecutionSelection =
  | CharacterAttackExecutionSelection
  | StatBlockAttackExecutionSelection;
export type AttackExecutionSelectionIdentity = BoundAttackExecutionSelection;
export declare function attackExecutionAbility(
  attack: SupportedAttackActionOption,
): BattleAttackExecutionAbility | undefined;
export declare function attackExecutionWeaponDelivery(
  attack: SupportedAttackActionOption,
): WeaponAttackDelivery | undefined;
export declare function attackExecutionDamageType(
  attack: SupportedAttackActionOption,
): DamageType | undefined;
export declare function attackExecutionSelectionForOption(
  attack: BoundCharacterAttackActionOption,
): CharacterAttackExecutionSelection;
export declare function attackExecutionSelectionForOption(
  attack: StatBlockAttackActionOption,
): StatBlockAttackExecutionSelection;
export declare function attackExecutionSelectionForOption(
  attack: BoundSupportedAttackActionOption,
): BoundAttackExecutionSelection;
export declare function boundAttackExecutionSelectionMatchesOption(
  selection: BoundAttackExecutionSelection,
  attack: BoundSupportedAttackActionOption,
): boolean;
export declare function boundAttackExecutionSelectionKey(
  selection: BoundAttackExecutionSelection,
): string;
export declare function attackExecutionSelectionKey(
  selection: AttackExecutionSelectionIdentity,
): string;
export declare function attackExecutionSelectionIdentitiesEqual(
  left: AttackExecutionSelectionIdentity,
  right: AttackExecutionSelectionIdentity,
): boolean;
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
export type SelectedStatBlockAttackHitEffects = {
  readonly damage: SelectedStatBlockAttackDamage;
  readonly conditionRider?: StatBlockAttackHitTargetSizeConditionRider;
};
export type SelectedStatBlockAttackRollMechanics = OmitEach<
  SupportedStatBlockAttackRollMechanics,
  "onHit"
> & {
  readonly onHit: SelectedStatBlockAttackHitEffects;
};
export declare function statBlockAttackDamageSelectionForDamage(
  damage: SelectedStatBlockAttackDamage,
): StatBlockAttackDamageSelection;
