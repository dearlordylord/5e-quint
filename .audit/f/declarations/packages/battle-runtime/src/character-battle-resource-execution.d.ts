import {
  type AbilityModifier,
  type ProficiencyBonus,
  type ResourceCount,
  type SpellSlotLevel,
} from "@dnd/shared/types";
import type {
  ActivationResource,
  PointPoolResource,
} from "@dnd/surface/surface/types";
import type { ClassName } from "@dnd/surface/surface/types";
import { Result } from "effect";
import type { BattleResourcePoolExecutionRef } from "./identity.ts";
import { SORCERER_METAMAGIC_EFFECT_KINDS } from "@dnd/surface/surface/schema";
type UseCountActivationResource = Extract<
  ActivationResource,
  {
    readonly kind: "use_count";
  }
>;
export type SupportedUseCountActivationResource = UseCountActivationResource & {
  readonly cap: Extract<
    UseCountActivationResource["cap"],
    | {
        readonly kind: "fixed";
      }
    | {
        readonly kind: "proficiency_bonus";
      }
    | {
        readonly kind: "linear_per_level";
      }
    | {
        readonly kind: "threshold_tiers";
      }
    | {
        readonly kind: "ability_modifier";
      }
    | {
        readonly kind: "unlimited";
      }
  >;
};
export type LimitedUseCountActivationResource =
  SupportedUseCountActivationResource & {
    readonly cap: Exclude<
      SupportedUseCountActivationResource["cap"],
      {
        readonly kind: "unlimited";
      }
    >;
  };
export type UnlimitedActivationResource =
  SupportedUseCountActivationResource & {
    readonly cap: {
      readonly kind: "unlimited";
    };
  };
export type CharacterBattleActivationResource =
  | LimitedUseCountActivationResource
  | UnlimitedActivationResource;
export type SupportedPointPoolResource = PointPoolResource & {
  readonly cap: Extract<
    PointPoolResource["cap"],
    | {
        readonly kind: "fixed";
      }
    | {
        readonly kind: "proficiency_bonus";
      }
    | {
        readonly kind: "linear_per_level";
      }
    | {
        readonly kind: "threshold_tiers";
      }
  >;
};
export type CharacterBattleResourceExecutionFacts =
  | CharacterBattleActivationResource
  | SupportedPointPoolResource;
export type CharacterBattleMetamagicEffectKind =
  (typeof SORCERER_METAMAGIC_EFFECT_KINDS)[number];
export type CharacterBattleMetamagicOptionFact = {
  readonly effectKind: CharacterBattleMetamagicEffectKind;
  readonly stackingMode:
    | "one_per_spell"
    | "can_combine_with_different_metamagic";
  readonly sorceryPointCost: ResourceCount;
};
export type CharacterBattleMetamagicState = {
  readonly sorceryPointResourcePoolRef: BattleResourcePoolExecutionRef;
  readonly spellUseLimit: "one_per_spell_unless_option_allows_stacking";
  readonly knownOptions: readonly CharacterBattleMetamagicOptionFact[];
};
/**
 * Another way to pay for activating a feature once its uses are gone: spend
 * points from a point pool instead.
 */
export type CharacterBattleActivationAlternateCost = {
  readonly activationResourcePoolRef: BattleResourcePoolExecutionRef;
  readonly pointResourcePoolRef: BattleResourcePoolExecutionRef;
  readonly points: ResourceCount;
};
export type CompanionReactionInvocationMode = {
  readonly action: "magicAction";
  readonly resource: "noSpellSlot";
};
export type CharacterBattleSpellSlotState = {
  readonly spellLevel: SpellSlotLevel;
  readonly count: ResourceCount;
  readonly expended: ResourceCount;
};
export type CharacterBattleSpellcastingExecutionState = {
  readonly spellcastingSource:
    | {
        readonly tag: "classSpellcasting";
        readonly className: ClassName;
        readonly abilityModifier: AbilityModifier;
      }
    | {
        readonly tag: "spellAccessOnly";
      };
  readonly proficiencyBonus: ProficiencyBonus;
  readonly canCastSpells: boolean;
  readonly spellSlots: readonly CharacterBattleSpellSlotState[];
  readonly pactOfTheChainSpawnedCompanion: {
    readonly invocationMode: CompanionReactionInvocationMode;
  } | null;
  readonly spawnedCompanionLifecycle:
    | import("./character-execution.ts").SpawnedCompanionLifecycleExecutionFacts
    | null;
};
export type CharacterBattlePointPoolSpendIssue = {
  readonly tag: "characterBattlePointPoolSpendIssue";
  readonly message: string;
};
export declare function spendCharacterPointPoolResource(input: {
  readonly resource: CharacterBattleResourceState;
  readonly points: ResourceCount;
}): Result.Result<
  CharacterBattlePointPoolResourceState,
  CharacterBattlePointPoolSpendIssue
>;
type CharacterBattleResourceStateBase = {
  readonly resourcePoolRef: BattleResourcePoolExecutionRef;
};
export type CharacterBattleUseCountResourceStateBase =
  CharacterBattleResourceStateBase & {
    readonly usedThisTurn: boolean;
  };
export type CharacterBattleResourceState =
  | (CharacterBattleUseCountResourceStateBase & {
      readonly resource: LimitedUseCountActivationResource;
      readonly usesRemaining: ResourceCount;
    })
  | (CharacterBattleUseCountResourceStateBase & {
      readonly resource: UnlimitedActivationResource;
      readonly usesRemaining?: never;
    })
  | (CharacterBattleResourceStateBase & {
      readonly resource: SupportedPointPoolResource;
      readonly pointsRemaining: ResourceCount;
      readonly usesRemaining?: never;
      readonly usedThisTurn?: never;
    });
export type CharacterBattleUseCountResourceState = Extract<
  CharacterBattleResourceState,
  {
    readonly usedThisTurn: boolean;
  }
>;
export type CharacterBattlePointPoolResourceState = Extract<
  CharacterBattleResourceState,
  {
    readonly pointsRemaining: ResourceCount;
  }
>;
export declare function characterBattleResourceUsage(
  resource: CharacterBattleResourceState,
): "limited" | "unlimited" | "pointPool";
export declare function characterBattleResourceIsUnlimited(
  resource: CharacterBattleResourceState,
): resource is CharacterBattleUseCountResourceStateBase & {
  readonly resource: UnlimitedActivationResource;
  readonly usesRemaining?: never;
};
export declare function characterBattleResourceIsUseCount(
  resource: CharacterBattleResourceState,
): resource is CharacterBattleUseCountResourceState;
export declare function characterBattleResourceIsPointPool(
  resource: CharacterBattleResourceState,
): resource is CharacterBattlePointPoolResourceState;
export declare function resourceHasUsesRemaining(
  resource: CharacterBattleResourceState,
): resource is CharacterBattleUseCountResourceState;
export declare function characterBattleResourcePoolRefHasUsesRemaining(
  resources: readonly CharacterBattleResourceState[],
  resourcePoolRef: BattleResourcePoolExecutionRef,
): boolean;
export declare function spendCharacterResourceUse(
  resource: CharacterBattleUseCountResourceState,
): CharacterBattleUseCountResourceState;
export {};
