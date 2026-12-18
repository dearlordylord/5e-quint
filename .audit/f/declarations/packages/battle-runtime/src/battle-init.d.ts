import type { HeldConsumableHealingInit } from "./held-consumable-healing.ts";
import type { HeldItemChargePoolInit } from "./held-item-charge-pool.ts";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import type { BattleExhaustionConditionLevel } from "./battle-reducer/exhaustion.ts";
import { type StatBlockSpellInvocationAdmissionPlan } from "./stat-block-spell-invocation-admission-plan.ts";
import type { ArmorClassState } from "@dnd/shared-algebras/armor-class-algebra";
import type {
  AbilityModifier,
  AttackBonus,
  Condition,
  Hp,
  ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { HeroicInspiration, Language } from "@dnd/shared/game-facts";
import type {
  Ability,
  Size,
  WeaponProficiency,
} from "@dnd/surface/surface/types";
import type {
  StatBlockId,
  StatBlockRecord,
} from "@dnd/surface/surface/stat-block-types";
import { Result } from "effect";
import type {
  AttackDamageAbilityModifierChoice,
  CharacterUnarmedStrikeActionOption,
  CharacterWeaponAttackAbilityChoice,
  CharacterWeaponAttackDamageTypeChoices,
  CharacterWeaponAttackExecutionWeapon,
} from "./battle-action-options.ts";
import type {
  CharacterBattleFeatureInit,
  CharacterBattleActivationAlternateCostInit,
  CharacterBattleMetamagicInit,
  CharacterBattleResourceInit,
  CharacterBattleSpellcastingInit,
} from "./character-battle-resources.ts";
import type { CharacterBattleClassLevelInits } from "./character-class-level.ts";
import type {
  BattleObjectId,
  CharacterId,
  CombatantId,
  InitiativeScore,
} from "./identity.ts";
import type {
  BattleDruidWildShapeKnownFormSupportProfile,
  BattleUnitSupportSource,
  BattleUnitSupportProfile,
} from "./unit-feature-support.ts";
import type { BattleStatBlockPresentationSource } from "./battle-runtime-context.ts";
import type {
  BattleStatBlockInvalidResourceDeclaration,
  BattleStatBlockProjectionFailure,
} from "./stat-block-projection-failure.ts";
import { type StatBlockResourceGraphAdmissionFailure } from "./stat-block-execution-state.ts";
import type { BattleDruidWildShapeKnownForm } from "./druid-wild-shape-known-form-execution.ts";
export type { BattleDruidWildShapeKnownForm } from "./druid-wild-shape-known-form-execution.ts";
import type {
  BattleAmmunitionStock,
  BattleStateInitLeafIssue,
  CharacterBattleUnarmoredArmorClassBases,
} from "./battle-state-execution.ts";
import {
  type BattleStatBlockCombatantSource,
  type StatBlockResourceGraphCombatantAdmissionIssue,
} from "./stat-block-combatant-admission.ts";
import type { CharacterZeroHpLifecycleInit } from "./zero-hp-lifecycle.ts";
import { type WildShapeKnownFormEligibilityIssueCode } from "./druid-wild-shape-form-eligibility.ts";
export type BattleUnitRef = {
  readonly unit: BattleUnitSupportSource;
  readonly supportProfiles: readonly BattleUnitSupportProfile[];
};
export type CharacterBattleCreatureInitWeaponAttack = {
  readonly kind: "weapon";
  readonly weapon: CharacterWeaponAttackExecutionWeapon;
  readonly ability: Ability;
  readonly abilityModifier: AbilityModifier;
  readonly attackBonus?: AttackBonus;
  readonly damageAbilityModifier?: AbilityModifier;
  readonly attackDamageAbilityModifierChoice?: AttackDamageAbilityModifierChoice;
  readonly damageBonus?: number;
  readonly damageTypeChoices?: CharacterWeaponAttackDamageTypeChoices;
  readonly alternateAbilityChoices?: ReadonlyNonEmptyArray<CharacterWeaponAttackAbilityChoice>;
};
/**
 * A weapon the character owns outside its selected loadout, carried (sheathed
 * or stowed) when the battle starts. Battle binds its attack at the start, so
 * the character can equip it during the battle.
 */
export type CharacterBattleOtherOwnedWeaponInit = {
  /** The battle object for this one weapon; each copy has its own. */
  readonly itemId: BattleObjectId;
  readonly attack: CharacterBattleCreatureInitWeaponAttack;
};
export declare function characterBattleCreatureInitWeaponAttack(
  fields: CharacterBattleCreatureInitWeaponAttack,
): CharacterBattleCreatureInitWeaponAttack;
import type {
  BattleWalkSpeed,
  CharacterBattleD20Statistics,
  CharacterBattleInvocationFeature,
  CharacterBattleLoadoutRef,
  CharacterBattleWeaponMasterySelection,
} from "./character-creature-execution-facts.ts";
export type {
  BattleWalkSpeed,
  CharacterBattleD20Statistics,
  CharacterBattleInvocationFeature,
  CharacterBattleLoadoutRef,
  CharacterBattleWeaponMasterySelection,
} from "./character-creature-execution-facts.ts";
export type BattleDruidWildShapeKnownFormIssue =
  | {
      readonly tag: "battleDruidWildShapeKnownFormIssue";
      readonly statBlockId: StatBlockId;
      readonly reason: "duplicateFormIdentity";
    }
  | {
      readonly tag: "battleDruidWildShapeKnownFormIssue";
      readonly statBlockId: StatBlockId;
      readonly reason: "ineligible";
      readonly eligibilityIssue: WildShapeKnownFormEligibilityIssueCode;
    }
  | {
      readonly tag: "battleDruidWildShapeKnownFormIssue";
      readonly statBlockId: StatBlockId;
      readonly reason:
        | "nonLiteralSize"
        | "unresolvedGmSpeedChoice"
        | "unsupportedFormRestrictedSpeed"
        | "unsupportedQualifiedConditionImmunity"
        | "unsupportedLairConditionalLegendaryActionUses"
        | "missingWalkSpeed";
    }
  | {
      readonly tag: "battleDruidWildShapeKnownFormIssue";
      readonly statBlockId: StatBlockId;
      readonly reason: "invalidResourceLimit";
      readonly issues: ReadonlyNonEmptyArray<BattleStatBlockInvalidResourceDeclaration>;
    }
  | {
      readonly tag: "battleDruidWildShapeKnownFormIssue";
      readonly statBlockId: StatBlockId;
      readonly reason: "resourceGraph";
      readonly issues: ReadonlyNonEmptyArray<StatBlockResourceGraphAdmissionFailure>;
    };
export type BattleDruidWildShapeKnownFormsIssue = {
  readonly tag: "battleDruidWildShapeKnownFormsIssue";
  readonly issues: ReadonlyNonEmptyArray<BattleDruidWildShapeKnownFormIssue>;
};
export declare function battleAvailableDruidWildShapeKnownForms(input: {
  readonly forms: readonly StatBlockRecord[];
  readonly profile: BattleDruidWildShapeKnownFormSupportProfile;
}): Result.Result<
  readonly BattleDruidWildShapeKnownForm[],
  BattleDruidWildShapeKnownFormsIssue
>;
export declare function wildShapeKnownFormsIssueMessage(
  issues: ReadonlyNonEmptyArray<BattleDruidWildShapeKnownFormIssue>,
): string;
import type { BattlePositiveHpUnconscious } from "./positive-hp-unconscious.ts";
export {
  KNOCKED_OUT_UNCONSCIOUS,
  type BattlePositiveHpUnconscious,
} from "./positive-hp-unconscious.ts";
export type CharacterBattleCreatureInit = {
  readonly kind: "character";
  readonly characterId: CharacterId;
  readonly characterUnitRefs: readonly BattleUnitRef[];
  readonly classLevels: CharacterBattleClassLevelInits;
  readonly knownLanguages: ReadonlyNonEmptyArray<Language>;
  readonly d20Statistics: CharacterBattleD20Statistics;
  readonly druidWildShapeAvailableForms?: readonly BattleDruidWildShapeKnownForm[];
  readonly weaponProficiencies?: readonly WeaponProficiency[];
  readonly armorClass: ArmorClassState;
  /**
   * Omission has one precise meaning for synthetic/direct fixtures: use the
   * selected ability-sum base when already unarmored, otherwise use the default
   * 10 + Dexterity base for both Shield states.
   */
  readonly unarmoredArmorClassBases?: CharacterBattleUnarmoredArmorClassBases;
  readonly size: Size;
  readonly speed: BattleWalkSpeed;
  readonly currentHp: Hp;
  readonly maxHp: Hp;
  readonly tempHp: Hp;
  readonly ammunitionStocks: readonly BattleAmmunitionStock[];
  readonly conditions?: readonly CharacterInitialCondition[];
  readonly positiveHpUnconscious?: BattlePositiveHpUnconscious;
  readonly zeroHpLifecycle?: CharacterZeroHpLifecycleInit;
  readonly selectedLoadout: CharacterBattleLoadoutRef;
  readonly heldItemChargePool?: HeldItemChargePoolInit;
  readonly heldConsumableHealing?: HeldConsumableHealingInit;
  readonly weaponMasteries: readonly CharacterBattleWeaponMasterySelection[];
  readonly attack: CharacterBattleCreatureInitWeaponAttack | null;
  readonly unarmedStrike: CharacterUnarmedStrikeActionOption;
  readonly offHandAttack?: CharacterBattleCreatureInitWeaponAttack | undefined;
  /** Omission means the character owns no weapon outside its selected loadout. */
  readonly otherOwnedWeapons?: ReadonlyNonEmptyArray<CharacterBattleOtherOwnedWeaponInit>;
  readonly unitFeatures?: readonly CharacterBattleFeatureInit[];
  readonly invocationFeatures?: readonly CharacterBattleInvocationFeature[];
  readonly resources?: readonly CharacterBattleResourceInit[];
  /** The Character Sheet's Heroic Inspiration. Omission means the character has none. */
  readonly heroicInspiration?: HeroicInspiration;
  /** The Exhaustion level the character starts with. Omission means none. */
  readonly exhaustionLevel?: BattleExhaustionConditionLevel;
  readonly metamagic?: CharacterBattleMetamagicInit;
  /** Other ways to pay for activating a feature. Omission means none. */
  readonly activationAlternateCosts?: readonly CharacterBattleActivationAlternateCostInit[];
  readonly spellcasting?: CharacterBattleSpellcastingInit;
};
/** Authored Stat Block input accepted by the public battle initializer. */
export type AuthoredStatBlockBattleInitInput = {
  readonly combatantId: CombatantId;
  readonly statBlock: StatBlockRecord;
  /** Caller-owned canonical Spell Definitions, consumed only at admission. */
  readonly unitCatalog: UnitCatalog;
  readonly initiative: InitiativeScore;
  /** Required only when the authored Stat Block declares alternative Sizes. */
  readonly size?: Size;
  readonly currentHp?: Hp;
  readonly tempHp?: Hp;
  readonly ammunitionStocks: readonly BattleAmmunitionStock[];
  readonly conditions: readonly StatBlockInitialCondition[];
  /** The Exhaustion level the creature starts with. Omission means none. */
  readonly exhaustionLevel?: BattleExhaustionConditionLevel;
};
export type AuthoredStatBlockBattleInitIssue =
  | StatBlockBattleInitIssue
  | StatBlockResourceGraphCombatantAdmissionIssue
  | {
      readonly tag: "statBlockProjectionFailure";
      readonly failure: BattleStatBlockProjectionFailure;
    };
export type StatBlockBattleInitIssue = Extract<
  BattleStateInitLeafIssue,
  {
    readonly tag: "battleStateInitIssue";
  }
>;
/**
 * Conditions a character can start a battle with. Grappled is left out: it
 * needs its grappler and escape DC, so a battle starts with it only through
 * `BattleStartInput.initialHandGrapples`.
 */
export type CharacterInitialCondition = Exclude<Condition, "grappled">;
export declare const STAT_BLOCK_INITIAL_CONDITIONS: readonly ["prone"];
export type StatBlockInitialCondition =
  (typeof STAT_BLOCK_INITIAL_CONDITIONS)[number];
type StatBlockBattleCreatureInit = {
  readonly kind: "statBlock";
  readonly source: BattleStatBlockCombatantSource;
  readonly currentHp: Hp;
  readonly tempHp: Hp;
  readonly ammunitionStocks: readonly BattleAmmunitionStock[];
  readonly conditions: readonly StatBlockInitialCondition[];
  readonly exhaustionLevel?: BattleExhaustionConditionLevel;
  readonly presentation: BattleStatBlockPresentationSource;
  readonly spellInvocationAdmissionPlan: StatBlockSpellInvocationAdmissionPlan;
};
type BattleCreatureInitCommon = {
  readonly combatantId: CombatantId;
  readonly initiative: InitiativeScore;
};
export type CharacterBattleCombatantInit = BattleCreatureInitCommon & {
  readonly creatureInit: CharacterBattleCreatureInit;
  /** Character presentation is owned by the character combatant branch. */
  readonly displayName: string;
};
type StatBlockBattleCombatantInit = BattleCreatureInitCommon & {
  readonly creatureInit: StatBlockBattleCreatureInit;
};
/** Public combatant input. Stat Blocks remain authored until lifecycle admission. */
export type BattleCreatureInit =
  | (CharacterBattleCombatantInit & {
      readonly statBlock?: never;
    })
  | (AuthoredStatBlockBattleInitInput & {
      readonly creatureInit?: never;
      readonly displayName?: never;
    });
/** Runtime-paired input available only after the lifecycle projection boundary. */
export type BattleCreatureAdmissionInit =
  | CharacterBattleCombatantInit
  | StatBlockBattleCombatantInit;
export declare function projectAuthoredStatBlockBattleInit(
  input: AuthoredStatBlockBattleInitInput,
): Result.Result<
  StatBlockBattleCombatantInit,
  AuthoredStatBlockBattleInitIssue
>;
export declare function authoredStatBlockBattleInitIssueMessage(
  issue: AuthoredStatBlockBattleInitIssue,
): string;
