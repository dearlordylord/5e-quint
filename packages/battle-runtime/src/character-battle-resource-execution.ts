import {
  resourceCount,
  type AbilityModifier,
  type ProficiencyBonus,
  type ReadonlyNonEmptyArray,
  type ResourceCount,
  type Round,
  type SpellSlotLevel,
  type SpellSlotPool,
} from "@dnd/shared/types";
import type {
  ActivationResource,
  ChargePoolResource,
  PointPoolResource,
} from "@dnd/surface/surface/types";
import type { ClassName } from "@dnd/surface/surface/types";
import { Result } from "effect";

import type { BattleResourcePoolExecutionRef } from "./identity.ts";
import type { CharacterSpellCastingSource } from "./procedure-execution/spell-rule-facts.ts";
import { SORCERER_METAMAGIC_EFFECT_KINDS } from "@dnd/surface/surface/schema";

type UseCountActivationResource = Extract<
  ActivationResource,
  { readonly kind: "use_count" }
>;
export type SupportedUseCountActivationResource = UseCountActivationResource & {
  readonly cap: Extract<
    UseCountActivationResource["cap"],
    | { readonly kind: "fixed" }
    | { readonly kind: "proficiency_bonus" }
    | { readonly kind: "linear_per_level" }
    | { readonly kind: "threshold_tiers" }
    | { readonly kind: "ability_modifier" }
    | { readonly kind: "unlimited" }
  >;
};
export type LimitedUseCountActivationResource =
  SupportedUseCountActivationResource & {
    readonly cap: Exclude<
      SupportedUseCountActivationResource["cap"],
      { readonly kind: "unlimited" }
    >;
  };
export type UnlimitedActivationResource =
  SupportedUseCountActivationResource & {
    readonly cap: { readonly kind: "unlimited" };
  };
export type CharacterBattleActivationResource =
  | LimitedUseCountActivationResource
  | UnlimitedActivationResource;
export type SupportedPointPoolResource = PointPoolResource & {
  readonly cap: Extract<
    PointPoolResource["cap"],
    | { readonly kind: "fixed" }
    | { readonly kind: "proficiency_bonus" }
    | { readonly kind: "linear_per_level" }
    | { readonly kind: "threshold_tiers" }
  >;
};
/**
 * A pool of points that grows by a set number with each class level, spent a
 * chosen number at a time (Lay On Hands).
 */
export type SupportedChargePoolResource = ChargePoolResource & {
  readonly cap: Extract<
    ChargePoolResource["cap"],
    { readonly kind: "linear_per_level" }
  >;
  readonly initialCount?: never;
  readonly lifetimeAbsorptionCap?: never;
};
export type CharacterBattlePointCountResource =
  | SupportedPointPoolResource
  | SupportedChargePoolResource;
export type CharacterBattleResourceExecutionFacts =
  | CharacterBattleActivationResource
  | CharacterBattlePointCountResource;

export function characterBattleResourceCountsPoints(
  resource: CharacterBattleResourceExecutionFacts,
): resource is CharacterBattlePointCountResource {
  return resource.kind === "point_pool" || resource.kind === "charge_pool";
}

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
/**
 * A no-action resource exchange made at most once on each of the
 * character's own turns: while a limited use-count resource has no uses left,
 * spend one Spell Slot to give the character one use of it (Wild Resurgence).
 */
export type CharacterBattleSpellSlotForFeatureUseExchange = {
  readonly resourcePoolRef: BattleResourcePoolExecutionRef;
  /** The round of the character's own turn it was last made on, if any. */
  readonly madeInRound: Round | null;
};
export type CharacterBattleSpellSlotState = {
  readonly slotPool: SpellSlotPool;
  readonly spellLevel: SpellSlotLevel;
  readonly count: ResourceCount;
  readonly expended: ResourceCount;
};
/** A class that gives the character spells, and the ability it casts them with. */
export type CharacterBattleClassSpellcasting = {
  readonly className: ClassName;
  readonly abilityModifier: AbilityModifier;
};

/**
 * The class a spell bound to `className` is cast through. Each prepared spell
 * belongs to one of the character's classes and uses that class's ability
 * (SRD 5.2.1 "Multiclassing"), so another class never stands in for it.
 */
export function classSpellcastingFor<
  Source extends { readonly className: ClassName },
>(
  classSpellcastings: readonly Source[],
  className: ClassName,
): Source | undefined {
  return classSpellcastings.find((source) => source.className === className);
}

/** The character's class Spellcasting, when only one class gives it spells. */
export function soleClassSpellcasting<Source>(
  classSpellcastings: readonly Source[],
): Source | undefined {
  return classSpellcastings.length === 1 ? classSpellcastings[0] : undefined;
}

/** The casting source of a spell cast through this class. */
export function classSpellcastingSource({
  className,
  abilityModifier,
}: CharacterBattleClassSpellcasting): Extract<
  CharacterSpellCastingSource,
  { readonly tag: "classSpellcasting" }
> {
  return { tag: "classSpellcasting", className, abilityModifier };
}

export type CharacterBattleSpellcastingExecutionState = {
  /** One entry per class that gives spells; none for Spell Access alone. */
  readonly classSpellcastings: readonly CharacterBattleClassSpellcasting[];
  readonly proficiencyBonus: ProficiencyBonus;
  readonly canCastSpells: boolean;
  readonly spellSlots: readonly CharacterBattleSpellSlotState[];
  readonly pactOfTheChainSpawnedCompanion: {
    readonly invocationMode: CompanionReactionInvocationMode;
  } | null;
  readonly spawnedCompanionLifecycle:
    | import("./character-execution.ts").SpawnedCompanionLifecycleExecutionFacts
    | null;
  /** What each of the character's summoning spells can bring into the battle. */
  readonly summonableCreatures?: readonly SummonableCreatures[];
};

/** The creatures one casting can bring in, prepared before the battle starts. */
export type SummonableCreatures = {
  readonly procedureRef: import("./identity.ts").BattleProcedureExecutionRef;
  /** In the order of the spell's forms. */
  readonly templates: ReadonlyNonEmptyArray<
    import("./stat-block-combatant-template.ts").StatBlockCombatantTemplate
  >;
};
export type CharacterBattlePointPoolSpendIssue = {
  readonly tag: "characterBattlePointPoolSpendIssue";
  readonly message: string;
};
export function spendCharacterPointPoolResource(input: {
  readonly resource: CharacterBattleResourceState;
  readonly points: ResourceCount;
}): Result.Result<
  CharacterBattlePointPoolResourceState,
  CharacterBattlePointPoolSpendIssue
> {
  if (!characterBattleResourceIsPointPool(input.resource)) {
    return Result.fail({
      tag: "characterBattlePointPoolSpendIssue",
      message: "Only point-pool character battle resources can spend points.",
    });
  }
  if (input.points <= 0) {
    return Result.fail({
      tag: "characterBattlePointPoolSpendIssue",
      message: "Point-pool spending requires a positive point cost.",
    });
  }
  if (input.resource.pointsRemaining < input.points) {
    return Result.fail({
      tag: "characterBattlePointPoolSpendIssue",
      message: "Point-pool resource has insufficient remaining points.",
    });
  }
  return Result.succeed({
    ...input.resource,
    pointsRemaining: resourceCount(
      Number(input.resource.pointsRemaining) - Number(input.points),
    ),
  });
}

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
      readonly resource: CharacterBattlePointCountResource;
      readonly pointsRemaining: ResourceCount;
      readonly usesRemaining?: never;
      readonly usedThisTurn?: never;
    });

export type CharacterBattleUseCountResourceState = Extract<
  CharacterBattleResourceState,
  { readonly usedThisTurn: boolean }
>;

export type CharacterBattlePointPoolResourceState = Extract<
  CharacterBattleResourceState,
  { readonly pointsRemaining: ResourceCount }
>;

export function characterBattleResourceUsage(
  resource: CharacterBattleResourceState,
): "limited" | "unlimited" | "pointPool" {
  if (characterBattleResourceIsPointPool(resource)) return "pointPool";
  return characterBattleResourceIsUnlimited(resource) ? "unlimited" : "limited";
}

export function characterBattleResourceIsUnlimited(
  resource: CharacterBattleResourceState,
): resource is CharacterBattleUseCountResourceStateBase & {
  readonly resource: UnlimitedActivationResource;
  readonly usesRemaining?: never;
} {
  return (
    resource.resource.kind === "use_count" &&
    resource.resource.cap.kind === "unlimited"
  );
}

export function characterBattleResourceIsUseCount(
  resource: CharacterBattleResourceState,
): resource is CharacterBattleUseCountResourceState {
  return resource.resource.kind === "use_count";
}

export function characterBattleResourceIsPointPool(
  resource: CharacterBattleResourceState,
): resource is CharacterBattlePointPoolResourceState {
  return characterBattleResourceCountsPoints(resource.resource);
}

export function resourceHasUsesRemaining(
  resource: CharacterBattleResourceState,
): resource is CharacterBattleUseCountResourceState {
  return (
    characterBattleResourceIsUseCount(resource) &&
    (characterBattleResourceIsUnlimited(resource) || resource.usesRemaining > 0)
  );
}

export function characterBattleResourcePoolRefHasUsesRemaining(
  resources: readonly CharacterBattleResourceState[],
  resourcePoolRef: BattleResourcePoolExecutionRef,
): boolean {
  const resource = resources.find(
    (candidate) => candidate.resourcePoolRef === resourcePoolRef,
  );
  return resource !== undefined && resourceHasUsesRemaining(resource);
}

export function spendCharacterResourceUse(
  resource: CharacterBattleUseCountResourceState,
): CharacterBattleUseCountResourceState {
  return characterBattleResourceIsUnlimited(resource)
    ? resource
    : {
        ...resource,
        usesRemaining: resourceCount(Number(resource.usesRemaining) - 1),
      };
}
