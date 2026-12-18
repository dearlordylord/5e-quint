import { type ElapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import type { AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import { type MovementFeet, type ResourceCount } from "@dnd/shared/types";
import { type BattleCreatureState } from "../battle-state-execution.ts";
import type { RuntimeSpellProcedureExecution } from "../character-execution.ts";
import type {
  BattleSubject,
  SpellMetamagicSelection,
} from "../battle-subjects.ts";
import {
  type CharacterBattleMetamagicEffectKind,
  type CharacterBattleMetamagicOptionFact,
} from "../character-battle-resource-execution.ts";
import {
  TRANSMUTED_METAMAGIC_EFFECT_KIND,
  type TransmutedSpellDamageType,
} from "./metamagic-transmuted-facts.ts";
export declare const QUICKENED_METAMAGIC_EFFECT_KIND =
  "action_casting_time_to_bonus_action_with_spell_turn_limit";
export declare const CAREFUL_METAMAGIC_EFFECT_KIND = "saving_throw_protection";
export declare const HEIGHTENED_METAMAGIC_EFFECT_KIND =
  "saving_throw_disadvantage";
export declare const DISTANT_METAMAGIC_EFFECT_KIND = "spell_range_increase";
export declare const EXTENDED_METAMAGIC_EFFECT_KIND =
  "duration_extension_and_concentration_save_advantage";
export declare const SUBTLE_METAMAGIC_EFFECT_KIND = "component_suppression";
export declare const TWINNED_METAMAGIC_EFFECT_KIND =
  "effective_spell_level_increase_for_extra_target";
export declare const EMPOWERED_METAMAGIC_EFFECT_KIND = "damage_dice_reroll";
export declare const QUICKENED_SPELL_METAMAGIC_SELECTION: readonly [
  {
    readonly effectKind: "action_casting_time_to_bonus_action_with_spell_turn_limit";
  },
];
export declare const TWINNED_SPELL_METAMAGIC_SELECTION: readonly [
  {
    readonly effectKind: "effective_spell_level_increase_for_extra_target";
  },
];
export declare const EXTENDED_SPELL_METAMAGIC_SELECTION: readonly [
  {
    readonly effectKind: "duration_extension_and_concentration_save_advantage";
  },
];
export { TRANSMUTED_METAMAGIC_EFFECT_KIND } from "./metamagic-transmuted-facts.ts";
export type { TransmutedSpellDamageType } from "./metamagic-transmuted-facts.ts";
export type TransmutedSpellApplicationFact = Omit<
  CharacterBattleMetamagicOptionFact,
  "effectKind"
> & {
  readonly effectKind: typeof TRANSMUTED_METAMAGIC_EFFECT_KIND;
  readonly targetDamageType: TransmutedSpellDamageType;
};
export type DistantSpellRangeModifierFact =
  | {
      readonly kind: "doubleDistanceRange";
      readonly rangeFeet: MovementFeet;
    }
  | {
      readonly kind: "touchToDistanceRange";
      readonly rangeFeet: MovementFeet;
    };
export type DistantSpellApplicationFact = Omit<
  CharacterBattleMetamagicOptionFact,
  "effectKind"
> & {
  readonly effectKind: typeof DISTANT_METAMAGIC_EFFECT_KIND;
  readonly rangeModifier: DistantSpellRangeModifierFact;
};
export type ExtendedConcentrationSavingThrowRollMode = Extract<
  AttackRollMode,
  "advantage"
>;
export type ExtendedSpellDurationModifierFact =
  | {
      readonly kind: "timedDurationDoubledToCap";
      readonly durationTicks: ElapsedTimeTicks;
    }
  | {
      readonly kind: "concentrationDurationDoubledToCap";
      readonly durationTicks: ElapsedTimeTicks;
      readonly concentrationMaintenanceSavingThrowRollMode: ExtendedConcentrationSavingThrowRollMode;
    };
export type ExtendedSpellApplicationFact = Omit<
  CharacterBattleMetamagicOptionFact,
  "effectKind"
> & {
  readonly effectKind: typeof EXTENDED_METAMAGIC_EFFECT_KIND;
  readonly durationModifier: ExtendedSpellDurationModifierFact;
};
type ReadonlyNonEmptyArray<T> = readonly [T, ...T[]];
export type SubtleSpellSuppressedComponentFact =
  | {
      readonly kind: "verbal";
    }
  | {
      readonly kind: "somatic";
    }
  | {
      readonly kind: "material";
    };
export type SubtleSpellPreservedComponentFact = {
  readonly kind: "material";
  readonly preservation: "pricedOrConsumed";
};
export type SubtleSpellComponentProjectionFact =
  | {
      readonly suppressedComponents: ReadonlyNonEmptyArray<SubtleSpellSuppressedComponentFact>;
      readonly preservedComponents: readonly SubtleSpellPreservedComponentFact[];
    }
  | {
      readonly suppressedComponents: readonly [];
      readonly preservedComponents: ReadonlyNonEmptyArray<SubtleSpellPreservedComponentFact>;
    };
export type SubtleSpellApplicationFact = Omit<
  CharacterBattleMetamagicOptionFact,
  "effectKind"
> & {
  readonly effectKind: typeof SUBTLE_METAMAGIC_EFFECT_KIND;
  readonly componentProjection: SubtleSpellComponentProjectionFact;
};
export type SpellMetamagicApplicationFactWithoutSelectionPayload =
  CharacterBattleMetamagicOptionFact & {
    readonly effectKind: Exclude<
      CharacterBattleMetamagicEffectKind,
      | typeof TRANSMUTED_METAMAGIC_EFFECT_KIND
      | typeof DISTANT_METAMAGIC_EFFECT_KIND
      | typeof EXTENDED_METAMAGIC_EFFECT_KIND
      | typeof SUBTLE_METAMAGIC_EFFECT_KIND
    >;
  };
export type SpellMetamagicApplicationFact =
  | DistantSpellApplicationFact
  | ExtendedSpellApplicationFact
  | SpellMetamagicApplicationFactWithoutSelectionPayload
  | SubtleSpellApplicationFact
  | TransmutedSpellApplicationFact;
type SpellMetamagicSubject = Extract<
  BattleSubject,
  {
    readonly tag: "actionSpell" | "bonusActionSpell";
  }
>;
type RuntimeSpellProcedure = RuntimeSpellProcedureExecution;
export declare function metamagicApplicationsIncludeQuickened(
  applications: readonly CharacterBattleMetamagicOptionFact[],
): boolean;
export declare function transmutedSpellDamageTypeChoices(
  invocation: RuntimeSpellProcedure,
): readonly TransmutedSpellDamageType[];
export declare function discoverTransmutedSpellMetamagicSelections(input: {
  readonly actor: BattleCreatureState;
  readonly invocation: RuntimeSpellProcedure;
}): readonly (readonly [SpellMetamagicSelection])[];
export declare function discoverTwinnedSpellMetamagicSelections(input: {
  readonly actor: BattleCreatureState;
  readonly invocation: RuntimeSpellProcedure;
}): readonly (readonly [SpellMetamagicSelection])[];
export declare function discoverDistantSpellMetamagicSelections(input: {
  readonly actor: BattleCreatureState | undefined;
  readonly invocation: RuntimeSpellProcedure;
}): readonly (readonly [SpellMetamagicSelection])[];
export declare function discoverExtendedSpellMetamagicSelections(input: {
  readonly actor: BattleCreatureState | undefined;
  readonly invocation: RuntimeSpellProcedure;
}): readonly (readonly [SpellMetamagicSelection])[];
export declare function discoverSubtleSpellMetamagicSelections(input: {
  readonly actor: BattleCreatureState | undefined;
  readonly invocation: RuntimeSpellProcedure;
  readonly subject: Pick<SpellMetamagicSubject, "tag" | "mode">;
}): readonly (readonly [SpellMetamagicSelection])[];
export declare function metamagicActionCostOverride(
  applications: readonly CharacterBattleMetamagicOptionFact[],
): "bonusAction" | undefined;
export declare function discoverSpellMetamagicSelections(input: {
  readonly actor: BattleCreatureState;
  readonly invocation: RuntimeSpellProcedure;
}): readonly (readonly [SpellMetamagicSelection])[];
/**
 * Each Metamagic option selection the actor could add to a cast of the
 * invocation, one per option (Transmuted once per damage type it can
 * substitute). Quickened Spell is left out: it changes the cast's action, so
 * discovery offers it as its own Bonus Action cast.
 */
export declare function discoverSpellMetamagicOptionSelections(input: {
  readonly actor: BattleCreatureState;
  readonly invocation: RuntimeSpellProcedure;
}): readonly SpellMetamagicSelection[];
export declare function spellMetamagicApplications(
  actor: BattleCreatureState,
  metamagic: readonly Pick<SpellMetamagicSelection, "effectKind">[],
): readonly SpellMetamagicApplicationFactWithoutSelectionPayload[];
export declare function transmutedSpellSelectionTargetDamageType(
  metamagic: readonly SpellMetamagicSelection[],
): TransmutedSpellDamageType | undefined;
/** The distinct Metamagic option effect kinds among the selected applications. */
export declare function metamagicEffectKinds(
  applications: readonly Pick<SpellMetamagicApplicationFact, "effectKind">[],
): ReadonlySet<CharacterBattleMetamagicEffectKind>;
export declare function saveMetamagicSupportIssue(input: {
  readonly effectKinds: ReadonlySet<CharacterBattleMetamagicEffectKind>;
  readonly invocation: RuntimeSpellProcedure;
  readonly subject: Pick<SpellMetamagicSubject, "tag" | "mode">;
}): string | null;
export declare function metamagicSorceryPointSpendIssue(input: {
  readonly actor: BattleCreatureState;
  readonly applications: readonly CharacterBattleMetamagicOptionFact[];
}): string | null;
export declare function metamagicSorceryPointCost(
  applications: readonly CharacterBattleMetamagicOptionFact[],
): ResourceCount;
export declare function transmutedSpellDamageTypeSubstitutionIssue(input: {
  readonly applications: readonly SpellMetamagicApplicationFact[];
  readonly invocation: RuntimeSpellProcedure;
  readonly subject: Pick<SpellMetamagicSubject, "tag" | "mode">;
}): string | null;
export declare function distantSpellRangeProjectionIssue(input: {
  readonly applications: readonly SpellMetamagicApplicationFact[];
  readonly invocation: RuntimeSpellProcedure;
  readonly subject: Pick<SpellMetamagicSubject, "tag" | "mode">;
}): string | null;
export declare function distantSpellRangeModifierFact(
  invocation: RuntimeSpellProcedure,
): DistantSpellRangeModifierFact | null;
export declare function distantSpellRangeModifierForApplications(
  applications: readonly SpellMetamagicApplicationFact[] | undefined,
): DistantSpellRangeModifierFact | null;
export declare function extendedSpellDurationProjectionIssue(input: {
  readonly applications: readonly SpellMetamagicApplicationFact[];
  readonly invocation: RuntimeSpellProcedure;
  readonly subject: Pick<SpellMetamagicSubject, "tag" | "mode">;
}): string | null;
export declare function extendedSpellDurationModifierFact(
  invocation: RuntimeSpellProcedure,
): ExtendedSpellDurationModifierFact | null;
export declare function extendedSpellDurationModifierForApplications(
  applications: readonly SpellMetamagicApplicationFact[] | undefined,
): ExtendedSpellDurationModifierFact | null;
export declare function subtleSpellComponentProjectionIssue(input: {
  readonly applications: readonly Pick<
    SpellMetamagicApplicationFact,
    "effectKind"
  >[];
  readonly invocation: RuntimeSpellProcedure;
  readonly subject: Pick<SpellMetamagicSubject, "tag" | "mode">;
}): string | null;
export declare function subtleSpellComponentProjectionFact(
  invocation: RuntimeSpellProcedure,
): SubtleSpellComponentProjectionFact | null;
export declare function subtleSpellComponentProjectionForApplications(
  applications: readonly SpellMetamagicApplicationFact[] | undefined,
): SubtleSpellComponentProjectionFact | null;
export declare function twinnedSpellTargetCountProjectionIssue(input: {
  readonly applications: readonly SpellMetamagicApplicationFact[];
  readonly invocation: RuntimeSpellProcedure;
  readonly subject: Pick<SpellMetamagicSubject, "mode">;
}): string | null;
export declare function twinnedSpellTargetCountInvocation<
  I extends RuntimeSpellProcedure,
>(
  invocation: I,
  applications: readonly CharacterBattleMetamagicOptionFact[] | undefined,
): I;
export declare function transmutedSpellDamageInvocation<
  I extends RuntimeSpellProcedure,
>(
  invocation: I,
  applications: readonly SpellMetamagicApplicationFact[] | undefined,
): I;
export declare function isSpellMetamagicApplicationFactWithoutSelectionPayload(
  application: CharacterBattleMetamagicOptionFact,
): application is SpellMetamagicApplicationFactWithoutSelectionPayload;
