// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-cast-governor-quickened
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-careful-save-protection
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-heightened-save-disadvantage
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-damage-type-substitution
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-cast-range-increase
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-cast-duration-and-concentration
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-cast-component-suppression
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-effective-level-extra-target
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.METAMAGIC_QUICKENED_CAST_GOVERNOR BATTLE.FEATURE.METAMAGIC_CAREFUL_SAVE_PROTECTION BATTLE.FEATURE.METAMAGIC_HEIGHTENED_SAVE_DISADVANTAGE BATTLE.FEATURE.METAMAGIC_TRANSMUTED_DAMAGE_TYPE_SUBSTITUTION BATTLE.FEATURE.METAMAGIC_TWINNED_EFFECTIVE_LEVEL_EXTRA_TARGET BATTLE.FEATURE.METAMAGIC_DISTANT_CAST_RANGE_INCREASE BATTLE.FEATURE.METAMAGIC_EXTENDED_CAST_DURATION_CONCENTRATION BATTLE.FEATURE.METAMAGIC_SUBTLE_COMPONENT_SUPPRESSION

import {
  elapsedTimeTicks,
  elapsedTimeTicksFromTimeSpanDuration,
  ELAPSED_TIME_TICKS_PER_DAY,
  ELAPSED_TIME_TICKS_PER_MINUTE,
  type ElapsedTimeTicks,
} from "@dnd/shared-algebras/elapsed-time-algebra";
import type { AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  movementFeet,
  resourceCount,
  spellSlotLevel,
  type DamageType,
  type MovementFeet,
  type ResourceCount,
} from "@dnd/shared/types";
import { isFixedDistancePointRange } from "@dnd/surface/surface/types";
import { Result } from "effect";
import { type BattleCreatureState } from "../battle-state-execution.ts";
import { isTargetListSpellInvocation } from "./spells-invocation-guards.ts";
import {
  BattleSpellEffectLevel,
  spellInvocationEffectiveSpellLevel,
} from "./spells-effective-level.ts";
import type { RuntimeSpellProcedureExecution } from "../character-execution.ts";
import type {
  BattleSubject,
  SpellMetamagicSelection,
} from "../battle-subjects.ts";
import {
  characterBattleResourceIsPointPool,
  type CharacterBattleMetamagicEffectKind,
  type CharacterBattleMetamagicOptionFact,
  type CharacterBattlePointPoolResourceState,
} from "../character-battle-resource-execution.ts";
import {
  TRANSMUTED_METAMAGIC_EFFECT_KIND,
  TRANSMUTED_SPELL_DAMAGE_TYPES,
  type TransmutedSpellDamageType,
} from "./metamagic-transmuted-facts.ts";

export const QUICKENED_METAMAGIC_EFFECT_KIND =
  "action_casting_time_to_bonus_action_with_spell_turn_limit" satisfies CharacterBattleMetamagicEffectKind;
export const CAREFUL_METAMAGIC_EFFECT_KIND =
  "saving_throw_protection" satisfies CharacterBattleMetamagicEffectKind;
export const HEIGHTENED_METAMAGIC_EFFECT_KIND =
  "saving_throw_disadvantage" satisfies CharacterBattleMetamagicEffectKind;
export const DISTANT_METAMAGIC_EFFECT_KIND =
  "spell_range_increase" satisfies CharacterBattleMetamagicEffectKind;
export const EXTENDED_METAMAGIC_EFFECT_KIND =
  "duration_extension_and_concentration_save_advantage" satisfies CharacterBattleMetamagicEffectKind;
export const SUBTLE_METAMAGIC_EFFECT_KIND =
  "component_suppression" satisfies CharacterBattleMetamagicEffectKind;
export const TWINNED_METAMAGIC_EFFECT_KIND =
  "effective_spell_level_increase_for_extra_target" satisfies CharacterBattleMetamagicEffectKind;
export const EMPOWERED_METAMAGIC_EFFECT_KIND =
  "damage_dice_reroll" satisfies CharacterBattleMetamagicEffectKind;

export const QUICKENED_SPELL_METAMAGIC_SELECTION = [
  { effectKind: QUICKENED_METAMAGIC_EFFECT_KIND },
] as const satisfies readonly [SpellMetamagicSelection];
export const TWINNED_SPELL_METAMAGIC_SELECTION = [
  { effectKind: TWINNED_METAMAGIC_EFFECT_KIND },
] as const satisfies readonly [SpellMetamagicSelection];
export const EXTENDED_SPELL_METAMAGIC_SELECTION = [
  { effectKind: EXTENDED_METAMAGIC_EFFECT_KIND },
] as const satisfies readonly [SpellMetamagicSelection];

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
  | { readonly kind: "verbal" }
  | { readonly kind: "somatic" }
  | { readonly kind: "material" };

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
  { readonly tag: "actionSpell" | "bonusActionSpell" }
>;

type RuntimeSpellProcedure = RuntimeSpellProcedureExecution;

export function metamagicApplicationsIncludeQuickened(
  applications: readonly CharacterBattleMetamagicOptionFact[],
): boolean {
  return applications.some(
    (application) => application.effectKind === QUICKENED_METAMAGIC_EFFECT_KIND,
  );
}

export function transmutedSpellDamageTypeChoices(
  invocation: RuntimeSpellProcedure,
): readonly TransmutedSpellDamageType[] {
  const sourceDamageType = transmutableSpellInvocationDamageType(invocation);
  return sourceDamageType === null
    ? []
    : TRANSMUTED_SPELL_DAMAGE_TYPES.filter(
        (damageType) => damageType !== sourceDamageType,
      );
}

export function discoverTransmutedSpellMetamagicSelections(input: {
  readonly actor: BattleCreatureState;
  readonly invocation: RuntimeSpellProcedure;
}): readonly (readonly [SpellMetamagicSelection])[] {
  if (
    input.actor.origin.kind !== "character" ||
    input.actor.origin.metamagic === undefined
  ) {
    return [];
  }
  const transmuted = input.actor.origin.metamagic.knownOptions.find(
    (application) =>
      application.effectKind === TRANSMUTED_METAMAGIC_EFFECT_KIND,
  );
  if (transmuted === undefined) {
    return [];
  }
  if (
    metamagicSorceryPointSpendIssue({
      actor: input.actor,
      applications: [transmuted],
    }) !== null
  ) {
    return [];
  }
  return transmutedSpellDamageTypeChoices(input.invocation).map(
    (targetDamageType) =>
      [
        {
          effectKind: TRANSMUTED_METAMAGIC_EFFECT_KIND,
          targetDamageType,
        },
      ] as const,
  );
}

export function discoverTwinnedSpellMetamagicSelections(input: {
  readonly actor: BattleCreatureState;
  readonly invocation: RuntimeSpellProcedure;
}): readonly (readonly [SpellMetamagicSelection])[] {
  if (
    input.actor.origin.kind !== "character" ||
    input.actor.origin.metamagic === undefined
  ) {
    return [];
  }
  const twinned = input.actor.origin.metamagic.knownOptions.find(
    (application) => application.effectKind === TWINNED_METAMAGIC_EFFECT_KIND,
  );
  if (twinned === undefined) {
    return [];
  }
  if (
    metamagicSorceryPointSpendIssue({
      actor: input.actor,
      applications: [twinned],
    }) !== null
  ) {
    return [];
  }
  return twinnedSpellTargetCountInvocation(input.invocation, [twinned]) ===
    input.invocation
    ? []
    : [TWINNED_SPELL_METAMAGIC_SELECTION];
}

export function discoverDistantSpellMetamagicSelections(input: {
  readonly actor: BattleCreatureState | undefined;
  readonly invocation: RuntimeSpellProcedure;
}): readonly (readonly [SpellMetamagicSelection])[] {
  if (
    input.actor?.origin.kind !== "character" ||
    input.actor.origin.metamagic === undefined
  ) {
    return [];
  }
  const distant = input.actor.origin.metamagic.knownOptions.find(
    (application) => application.effectKind === DISTANT_METAMAGIC_EFFECT_KIND,
  );
  if (distant === undefined) {
    return [];
  }
  if (
    !distantSpellProcedureSupportsRangeProjection(input.invocation) ||
    distantSpellRangeModifierFact(input.invocation) === null ||
    metamagicSorceryPointSpendIssue({
      actor: input.actor,
      applications: [distant],
    }) !== null
  ) {
    return [];
  }
  return [[{ effectKind: DISTANT_METAMAGIC_EFFECT_KIND }]];
}

export function discoverExtendedSpellMetamagicSelections(input: {
  readonly actor: BattleCreatureState | undefined;
  readonly invocation: RuntimeSpellProcedure;
}): readonly (readonly [SpellMetamagicSelection])[] {
  if (
    input.actor?.origin.kind !== "character" ||
    input.actor.origin.metamagic === undefined
  ) {
    return [];
  }
  const extended = input.actor.origin.metamagic.knownOptions.find(
    (application) => application.effectKind === EXTENDED_METAMAGIC_EFFECT_KIND,
  );
  if (extended === undefined) {
    return [];
  }
  if (
    !extendedSpellProcedureSupportsDurationProjection(input.invocation) ||
    extendedSpellDurationModifierFact(input.invocation) === null ||
    metamagicSorceryPointSpendIssue({
      actor: input.actor,
      applications: [extended],
    }) !== null
  ) {
    return [];
  }
  return [EXTENDED_SPELL_METAMAGIC_SELECTION];
}

export function discoverSubtleSpellMetamagicSelections(input: {
  readonly actor: BattleCreatureState | undefined;
  readonly invocation: RuntimeSpellProcedure;
  readonly subject: Pick<SpellMetamagicSubject, "tag" | "mode">;
}): readonly (readonly [SpellMetamagicSelection])[] {
  if (
    input.actor?.origin.kind !== "character" ||
    input.actor.origin.metamagic === undefined
  ) {
    return [];
  }
  const subtle = input.actor.origin.metamagic.knownOptions.find(
    (application) => application.effectKind === SUBTLE_METAMAGIC_EFFECT_KIND,
  );
  if (subtle === undefined) {
    return [];
  }
  if (
    subtleSpellComponentProjectionIssue({
      applications: [subtle],
      invocation: input.invocation,
      subject: input.subject,
    }) !== null ||
    metamagicSorceryPointSpendIssue({
      actor: input.actor,
      applications: [subtle],
    }) !== null
  ) {
    return [];
  }
  return [[{ effectKind: SUBTLE_METAMAGIC_EFFECT_KIND }]];
}

export function metamagicActionCostOverride(
  applications: readonly CharacterBattleMetamagicOptionFact[],
): "bonusAction" | undefined {
  return metamagicApplicationsIncludeQuickened(applications)
    ? "bonusAction"
    : undefined;
}

export function discoverSpellMetamagicSelections(input: {
  readonly actor: BattleCreatureState;
  readonly invocation: RuntimeSpellProcedure;
}): readonly (readonly [SpellMetamagicSelection])[] {
  if (
    input.actor.origin.kind !== "character" ||
    input.actor.origin.metamagic === undefined
  ) {
    return [];
  }
  return input.actor.origin.metamagic.knownOptions.flatMap((application) => {
    if (
      application.effectKind !== CAREFUL_METAMAGIC_EFFECT_KIND &&
      application.effectKind !== HEIGHTENED_METAMAGIC_EFFECT_KIND
    ) {
      return [];
    }
    if (
      saveMetamagicSupportIssue({
        effectKinds: new Set([application.effectKind]),
        invocation: input.invocation,
        subject: {
          tag: "actionSpell",
          mode: { tag: "cast" },
        },
      }) !== null
    ) {
      return [];
    }
    return metamagicSorceryPointSpendIssue({
      actor: input.actor,
      applications: [application],
    }) === null
      ? [[{ effectKind: application.effectKind }]]
      : [];
  });
}

/**
 * Each Metamagic option selection the actor could add to a cast of the
 * invocation, one per option (Transmuted once per damage type it can
 * substitute). Quickened Spell is left out: it changes the cast's action, so
 * discovery offers it as its own Bonus Action cast.
 */
export function discoverSpellMetamagicOptionSelections(input: {
  readonly actor: BattleCreatureState;
  readonly invocation: RuntimeSpellProcedure;
}): readonly SpellMetamagicSelection[] {
  return [
    ...discoverSpellMetamagicSelections(input),
    ...discoverTransmutedSpellMetamagicSelections(input),
    ...discoverTwinnedSpellMetamagicSelections(input),
    ...discoverDistantSpellMetamagicSelections(input),
    ...discoverExtendedSpellMetamagicSelections(input),
    ...discoverSubtleSpellMetamagicSelections({
      ...input,
      subject: { tag: "actionSpell", mode: { tag: "cast" } },
    }),
  ].map(([selection]) => selection);
}

export function spellMetamagicApplications(
  actor: BattleCreatureState,
  metamagic: readonly Pick<SpellMetamagicSelection, "effectKind">[],
): readonly SpellMetamagicApplicationFactWithoutSelectionPayload[] {
  if (
    actor.origin.kind !== "character" ||
    actor.origin.metamagic === undefined
  ) {
    return [];
  }
  const knownOptions = actor.origin.metamagic.knownOptions;
  return metamagic.flatMap((selection) =>
    knownOptions.filter(
      (
        option,
      ): option is SpellMetamagicApplicationFactWithoutSelectionPayload =>
        option.effectKind === selection.effectKind &&
        isSpellMetamagicApplicationFactWithoutSelectionPayload(option),
    ),
  );
}

export function transmutedSpellSelectionTargetDamageType(
  metamagic: readonly SpellMetamagicSelection[],
): TransmutedSpellDamageType | undefined {
  const selection = metamagic.find(
    (
      candidate,
    ): candidate is Extract<
      SpellMetamagicSelection,
      { readonly effectKind: typeof TRANSMUTED_METAMAGIC_EFFECT_KIND }
    > => candidate.effectKind === TRANSMUTED_METAMAGIC_EFFECT_KIND,
  );
  return selection?.targetDamageType;
}

/**
 * A spell cast whose casting time is an action: an action spell, or a Bonus
 * Action spell whose action casting time Quickened Spell changed. Options that
 * modify an action-time cast also apply to that Quickened cast.
 */
function isMetamagicActionTimeCast(
  subject: Pick<SpellMetamagicSubject, "tag" | "mode">,
  effectKinds: ReadonlySet<CharacterBattleMetamagicEffectKind>,
): boolean {
  if (subject.mode.tag !== "cast") {
    return false;
  }
  return (
    subject.tag === "actionSpell" ||
    effectKinds.has(QUICKENED_METAMAGIC_EFFECT_KIND)
  );
}

/** The distinct Metamagic option effect kinds among the selected applications. */
export function metamagicEffectKinds(
  applications: readonly Pick<SpellMetamagicApplicationFact, "effectKind">[],
): ReadonlySet<CharacterBattleMetamagicEffectKind> {
  return new Set(applications.map((application) => application.effectKind));
}

export function saveMetamagicSupportIssue(input: {
  readonly effectKinds: ReadonlySet<CharacterBattleMetamagicEffectKind>;
  readonly invocation: RuntimeSpellProcedure;
  readonly subject: Pick<SpellMetamagicSubject, "tag" | "mode">;
}): string | null {
  const saveMetamagicSelected =
    input.effectKinds.has(CAREFUL_METAMAGIC_EFFECT_KIND) ||
    input.effectKinds.has(HEIGHTENED_METAMAGIC_EFFECT_KIND);
  if (!saveMetamagicSelected) {
    return "Selected Metamagic option effect is not supported for this spell procedure.";
  }
  if (!isMetamagicActionTimeCast(input.subject, input.effectKinds)) {
    return "Save-affecting Metamagic is supported only for action-time spell casts.";
  }
  if (input.invocation.procedure === "stagedSaveCondition") {
    return "Save-affecting Metamagic is not supported for hit-point-budget condition target admission because hit-point-budget condition uses a two-stage admission and repeat-save lifecycle.";
  }
  if (!spellInvocationSupportsSaveMetamagic(input.invocation)) {
    return "Selected Metamagic option effect is not supported for this spell procedure.";
  }
  return null;
}

/* v8 ignore start -- @preserve -- Malformed raw Metamagic spend: supported selection requires a character with admitted Metamagic state, its bound point pool, and enough remaining points; actual point spending remains measured. */
export function metamagicSorceryPointSpendIssue(input: {
  readonly actor: BattleCreatureState;
  readonly applications: readonly CharacterBattleMetamagicOptionFact[];
}): string | null {
  if (input.actor.origin.kind !== "character") {
    return "Metamagic selection requires a character with known Metamagic options.";
  }
  const metamagic = input.actor.origin.metamagic;
  if (metamagic === undefined) {
    return "Metamagic selection requires a character with known Metamagic options.";
  }
  const resource = input.actor.origin.resources.find(
    (candidate): candidate is CharacterBattlePointPoolResourceState =>
      candidate.resourcePoolRef === metamagic.sorceryPointResourcePoolRef &&
      characterBattleResourceIsPointPool(candidate),
  );
  if (resource === undefined) {
    return "Metamagic requires its shared Sorcery Point resource.";
  }
  return Number(resource.pointsRemaining) >=
    Number(metamagicSorceryPointCost(input.applications))
    ? null
    : "Metamagic requires enough unexpended Sorcery Points.";
}
/* v8 ignore stop -- @preserve */

export function metamagicSorceryPointCost(
  applications: readonly CharacterBattleMetamagicOptionFact[],
): ResourceCount {
  return resourceCount(
    applications.reduce(
      (total, application) => total + Number(application.sorceryPointCost),
      0,
    ),
  );
}

const SAVE_METAMAGIC_PROCEDURES: ReadonlySet<
  RuntimeSpellProcedure["procedure"]
> = new Set([
  "saveGatedDamage",
  "saveGatedCondition",
  "saveGatedConditionImmunity",
  "saveGatedAttackRollAdvantage",
  "saveGatedConditionWithRepeat",
  "compelledNextTurnBehavior",
  "saveGatedPhantasm",
  "saveGatedShapeShift",
  "persistentAreaSaveCondition",
  "directionalPersistentArea",
]);

function spellInvocationSupportsSaveMetamagic({
  procedure,
}: RuntimeSpellProcedure): boolean {
  return SAVE_METAMAGIC_PROCEDURES.has(procedure);
}

/* v8 ignore start -- @preserve -- Unsupported Transmuted Spell projection: supported selection binds one replacement type to an eligible action-time damage spell and excludes the source type; the projection remains measured. */
export function transmutedSpellDamageTypeSubstitutionIssue(input: {
  readonly applications: readonly SpellMetamagicApplicationFact[];
  readonly invocation: RuntimeSpellProcedure;
  readonly subject: Pick<SpellMetamagicSubject, "tag" | "mode">;
}): string | null {
  if (
    !isMetamagicActionTimeCast(
      input.subject,
      metamagicEffectKinds(input.applications),
    )
  ) {
    return "Transmuted Spell is supported only for action-time spell casts.";
  }
  const targetDamageType = transmutedSpellApplicationTargetDamageType(
    input.applications,
  );
  if (targetDamageType === undefined) {
    return "Transmuted Spell requires one selected replacement damage type.";
  }
  const sourceDamageType = transmutableSpellInvocationDamageType(
    input.invocation,
  );
  if (sourceDamageType === null) {
    return "Transmuted Spell is supported only for spell damage procedures with Acid, Cold, Fire, Lightning, Poison, or Thunder damage.";
  }
  return sourceDamageType === targetDamageType
    ? "Transmuted Spell must change the source damage type to one of the other listed damage types."
    : null;
}
/* v8 ignore stop -- @preserve */

/* v8 ignore start -- @preserve -- Unsupported Distant Spell projection: supported selection binds the option to an action-time procedure with an eligible Touch or fixed-distance range fact; the range projection remains measured. */
export function distantSpellRangeProjectionIssue(input: {
  readonly applications: readonly SpellMetamagicApplicationFact[];
  readonly invocation: RuntimeSpellProcedure;
  readonly subject: Pick<SpellMetamagicSubject, "tag" | "mode">;
}): string | null {
  if (
    !isMetamagicActionTimeCast(
      input.subject,
      metamagicEffectKinds(input.applications),
    )
  ) {
    return "Distant Spell is supported only for action-time spell casts.";
  }
  if (!distantSpellProcedureSupportsRangeProjection(input.invocation)) {
    return "Distant Spell is supported only for spell target procedures that consume a cast-local range fact.";
  }
  return distantSpellRangeModifierFact(input.invocation) === null
    ? "Distant Spell is supported only for spell procedures with a Touch range or a distance range of at least 5 feet."
    : null;
}
/* v8 ignore stop -- @preserve */

export function distantSpellRangeModifierFact(
  invocation: RuntimeSpellProcedure,
): DistantSpellRangeModifierFact | null {
  if (!distantSpellProcedureSupportsRangeProjection(invocation)) return null;
  const range = invocation.spellRuleFacts.range;
  if (range.kind === "touch") {
    return {
      kind: "touchToDistanceRange",
      rangeFeet: movementFeet(30),
    };
  }
  if (!isFixedDistancePointRange(range) || range.feet < 5) {
    return null;
  }
  return {
    kind: "doubleDistanceRange",
    rangeFeet: movementFeet(range.feet * 2),
  };
}

export function distantSpellRangeModifierForApplications(
  applications: readonly SpellMetamagicApplicationFact[] | undefined,
): DistantSpellRangeModifierFact | null {
  return (
    applications?.find(
      (application): application is DistantSpellApplicationFact =>
        application.effectKind === DISTANT_METAMAGIC_EFFECT_KIND,
    )?.rangeModifier ?? null
  );
}

function distantSpellProcedureSupportsRangeProjection(
  invocation: RuntimeSpellProcedure,
): invocation is Extract<
  RuntimeSpellProcedure,
  { readonly procedure: "objectLight" }
> {
  return invocation.procedure === "objectLight";
}

/* v8 ignore start -- @preserve -- Unsupported Extended Spell projection: supported selection binds the option to an action-time duration-bearing procedure with at least a one-minute duration; the duration projection remains measured. */
export function extendedSpellDurationProjectionIssue(input: {
  readonly applications: readonly SpellMetamagicApplicationFact[];
  readonly invocation: RuntimeSpellProcedure;
  readonly subject: Pick<SpellMetamagicSubject, "tag" | "mode">;
}): string | null {
  if (
    !isMetamagicActionTimeCast(
      input.subject,
      metamagicEffectKinds(input.applications),
    )
  ) {
    return "Extended Spell is supported only for action-time spell casts.";
  }
  if (!extendedSpellProcedureSupportsDurationProjection(input.invocation)) {
    return "Extended Spell is supported only for promoted duration-bearing spell procedures that consume a cast-local duration fact.";
  }
  return extendedSpellDurationModifierFact(input.invocation) === null
    ? "Extended Spell is supported only for spells with a timed or Concentration duration of at least 1 minute."
    : null;
}
/* v8 ignore stop -- @preserve */

export function extendedSpellDurationModifierFact(
  invocation: RuntimeSpellProcedure,
): ExtendedSpellDurationModifierFact | null {
  if (!extendedSpellProcedureSupportsDurationProjection(invocation)) {
    return null;
  }
  const duration = invocation.spellRuleFacts.duration;
  const baseDuration =
    duration.kind === "timed"
      ? elapsedTimeTicksFromTimeSpanDuration(duration.value)
      : duration.kind === "concentration"
        ? elapsedTimeTicksFromTimeSpanDuration(duration.upTo)
        : null;
  if (baseDuration === null || Result.isFailure(baseDuration)) {
    return null;
  }
  if (Number(baseDuration.success) < ELAPSED_TIME_TICKS_PER_MINUTE) {
    return null;
  }
  const durationTicks = elapsedTimeTicks(
    Math.min(Number(baseDuration.success) * 2, ELAPSED_TIME_TICKS_PER_DAY),
  );
  return duration.kind === "concentration"
    ? {
        kind: "concentrationDurationDoubledToCap",
        durationTicks,
        concentrationMaintenanceSavingThrowRollMode: "advantage",
      }
    : {
        kind: "timedDurationDoubledToCap",
        durationTicks,
      };
}

export function extendedSpellDurationModifierForApplications(
  applications: readonly SpellMetamagicApplicationFact[] | undefined,
): ExtendedSpellDurationModifierFact | null {
  return (
    applications?.find(
      (application): application is ExtendedSpellApplicationFact =>
        application.effectKind === EXTENDED_METAMAGIC_EFFECT_KIND,
    )?.durationModifier ?? null
  );
}

export function subtleSpellComponentProjectionIssue(input: {
  readonly applications: readonly Pick<
    SpellMetamagicApplicationFact,
    "effectKind"
  >[];
  readonly invocation: RuntimeSpellProcedure;
  readonly subject: Pick<SpellMetamagicSubject, "tag" | "mode">;
}): string | null {
  if (
    !isMetamagicActionTimeCast(
      input.subject,
      metamagicEffectKinds(input.applications),
    )
  ) {
    return "Subtle Spell is supported only for action-time spell casts.";
  }
  // Its Magic actions, components included, are over when the act that could
  // take the option finishes the casting.
  if (
    "spellRuleFacts" in input.invocation &&
    input.invocation.spellRuleFacts.longCastingTime !== undefined
  ) {
    return "Subtle Spell isn't supported for a spell that takes a minute or more to cast.";
  }
  return subtleSpellComponentProjectionFact(input.invocation) === null
    ? "Subtle Spell requires at least one Verbal, Somatic, or Material component to project."
    : null;
}

export function subtleSpellComponentProjectionFact(
  invocation: RuntimeSpellProcedure,
): SubtleSpellComponentProjectionFact | null {
  if (!("spellRuleFacts" in invocation)) return null;
  const components = invocation.spellRuleFacts.components;
  const suppressedComponents = subtleSpellSuppressedComponents(components);
  const preservedComponents = subtleSpellPreservedComponents(components);
  const nonEmptySuppressed = readonlyNonEmptyArray(suppressedComponents);
  if (nonEmptySuppressed !== null) {
    return { suppressedComponents: nonEmptySuppressed, preservedComponents };
  }
  const nonEmptyPreserved = readonlyNonEmptyArray(preservedComponents);
  return nonEmptyPreserved === null
    ? null
    : { suppressedComponents: [], preservedComponents: nonEmptyPreserved };
}

function subtleSpellSuppressedComponents(
  components: Extract<
    RuntimeSpellProcedure,
    { readonly spellRuleFacts: unknown }
  >["spellRuleFacts"]["components"],
): readonly SubtleSpellSuppressedComponentFact[] {
  return [
    ...(components.verbal ? ([{ kind: "verbal" }] as const) : []),
    ...(components.somatic ? ([{ kind: "somatic" }] as const) : []),
    ...(components.hasMaterial && !components.hasPricedOrConsumedMaterial
      ? ([{ kind: "material" }] as const)
      : []),
  ];
}

function subtleSpellPreservedComponents(
  components: Extract<
    RuntimeSpellProcedure,
    { readonly spellRuleFacts: unknown }
  >["spellRuleFacts"]["components"],
): readonly SubtleSpellPreservedComponentFact[] {
  return components.hasMaterial && components.hasPricedOrConsumedMaterial
    ? [{ kind: "material", preservation: "pricedOrConsumed" }]
    : [];
}

export function subtleSpellComponentProjectionForApplications(
  applications: readonly SpellMetamagicApplicationFact[] | undefined,
): SubtleSpellComponentProjectionFact | null {
  return (
    applications?.find(
      (application): application is SubtleSpellApplicationFact =>
        application.effectKind === SUBTLE_METAMAGIC_EFFECT_KIND,
    )?.componentProjection ?? null
  );
}

function readonlyNonEmptyArray<T>(
  values: readonly T[],
): ReadonlyNonEmptyArray<T> | null {
  const [first, ...rest] = values;
  return first === undefined ? null : [first, ...rest];
}

function extendedSpellProcedureSupportsDurationProjection(
  invocation: RuntimeSpellProcedure,
): invocation is Extract<
  RuntimeSpellProcedure,
  {
    readonly procedure: "creatureSizeIncrease" | "creatureSizeDecrease";
  }
> {
  return (
    invocation.procedure === "creatureSizeIncrease" ||
    invocation.procedure === "creatureSizeDecrease"
  );
}

/* v8 ignore start -- @preserve -- Unsupported Twinned Spell projection: supported selection binds a cast-time option only when the next effective level adds exactly one eligible creature target; target-count projection remains measured. */
export function twinnedSpellTargetCountProjectionIssue(input: {
  readonly applications: readonly SpellMetamagicApplicationFact[];
  readonly invocation: RuntimeSpellProcedure;
  readonly subject: Pick<SpellMetamagicSubject, "mode">;
}): string | null {
  if (input.subject.mode.tag !== "cast") {
    return "Twinned Spell is supported only while casting a spell.";
  }
  return twinnedSpellTargetCountInvocation(
    input.invocation,
    input.applications,
  ) === input.invocation
    ? "Twinned Spell is supported only for Spell Slot casts whose target-count profile adds exactly one creature at the next effective spell level."
    : null;
}
/* v8 ignore stop -- @preserve */

/**
 * The level that a casting counts as while it lasts. SRD 5.2.1 classes.md,
 * "Twinned Spell": "increase the spell's effective level by 1."
 */
export function castEffectiveSpellLevel(
  invocation: RuntimeSpellProcedureExecution,
  applications: readonly CharacterBattleMetamagicOptionFact[] | undefined,
): BattleSpellEffectLevel {
  const level = spellInvocationEffectiveSpellLevel(invocation);
  return applications?.some(
    ({ effectKind }) => effectKind === TWINNED_METAMAGIC_EFFECT_KIND,
  ) === true
    ? BattleSpellEffectLevel.make(level + 1)
    : level;
}

export function twinnedSpellTargetCountInvocation<
  I extends RuntimeSpellProcedure,
>(
  invocation: I,
  applications: readonly CharacterBattleMetamagicOptionFact[] | undefined,
): I {
  if (
    applications === undefined ||
    !applications.some(
      (application) => application.effectKind === TWINNED_METAMAGIC_EFFECT_KIND,
    )
  ) {
    return invocation;
  }
  if (!isTargetListSpellInvocation(invocation)) {
    return invocation;
  }
  const maxTargets = twinnedSpellEffectiveTargetCount(invocation);
  if (maxTargets === null) {
    return invocation;
  }
  // `isTargetListSpellInvocation` establishes that this invocation is one of
  // the target-list union members. Replacing only the numeric maxTargets keeps
  // the procedure/targeting pairing intact, but object spread loses that union
  // correlation, so the assertion restates the locally proven union member.
  return {
    ...invocation,
    targeting: {
      ...invocation.targeting,
      maxTargets,
    },
  } as I;
}

export function transmutedSpellDamageInvocation<
  I extends RuntimeSpellProcedure,
>(
  invocation: I,
  applications: readonly SpellMetamagicApplicationFact[] | undefined,
): I {
  const targetDamageType =
    applications === undefined
      ? undefined
      : transmutedSpellApplicationTargetDamageType(applications);
  if (targetDamageType === undefined) {
    return invocation;
  }
  if (
    invocation.procedure === "saveGatedDamage" ||
    invocation.procedure === "spellAttackSequence"
  ) {
    // TypeScript cannot preserve the exact generic invocation subtype through
    // this nested spread. The procedure guard establishes the shape, and the
    // spread changes only the supported damage type field.
    return {
      ...invocation,
      damage: { ...invocation.damage, damageType: targetDamageType },
    } as I;
  }
  if (
    invocation.procedure === "spellAttackDamage" &&
    (invocation.damage.kind === "fixedSpellAttackDamage" ||
      invocation.damage.kind === "selectedSpellAttackDamage")
  ) {
    // TypeScript cannot preserve the exact generic invocation subtype through
    // this nested spread. The procedure and damage-kind guards establish the
    // shape, and the spread changes only the supported damage type field.
    return {
      ...invocation,
      damage: { ...invocation.damage, damageType: targetDamageType },
    } as I;
  }
  return invocation;
}

function transmutableSpellInvocationDamageType(
  invocation: RuntimeSpellProcedure,
): TransmutedSpellDamageType | null {
  if (
    invocation.procedure === "saveGatedDamage" ||
    invocation.procedure === "spellAttackSequence"
  ) {
    return isTransmutedSpellDamageType(invocation.damage.damageType)
      ? invocation.damage.damageType
      : null;
  }
  if (
    invocation.procedure === "spellAttackDamage" &&
    (invocation.damage.kind === "fixedSpellAttackDamage" ||
      invocation.damage.kind === "selectedSpellAttackDamage") &&
    isTransmutedSpellDamageType(invocation.damage.damageType)
  ) {
    return invocation.damage.damageType;
  }
  return null;
}

function transmutedSpellApplicationTargetDamageType(
  applications: readonly SpellMetamagicApplicationFact[],
): TransmutedSpellDamageType | undefined {
  const application = applications.find(
    (candidate): candidate is TransmutedSpellApplicationFact =>
      candidate.effectKind === TRANSMUTED_METAMAGIC_EFFECT_KIND,
  );
  return application?.targetDamageType;
}

export function isSpellMetamagicApplicationFactWithoutSelectionPayload(
  application: CharacterBattleMetamagicOptionFact,
): application is SpellMetamagicApplicationFactWithoutSelectionPayload {
  return (
    application.effectKind !== TRANSMUTED_METAMAGIC_EFFECT_KIND &&
    application.effectKind !== DISTANT_METAMAGIC_EFFECT_KIND &&
    application.effectKind !== EXTENDED_METAMAGIC_EFFECT_KIND &&
    application.effectKind !== SUBTLE_METAMAGIC_EFFECT_KIND
  );
}

function isTransmutedSpellDamageType(
  damageType: DamageType,
): damageType is TransmutedSpellDamageType {
  return TRANSMUTED_SPELL_DAMAGE_TYPES.some(
    (candidate) => candidate === damageType,
  );
}

function twinnedSpellEffectiveTargetCount(
  invocation: RuntimeSpellProcedure,
): number | null {
  const slotLevel = twinnedSpellSlotLevel(invocation);
  if (slotLevel === null) return null;
  const maxTargets = twinnedSpellTargetCount(invocation);
  if (maxTargets === null || !("spellRuleFacts" in invocation)) return null;
  const countByEffectiveLevel = twinnedTargetCountFromExecutionFacts(
    invocation.spellRuleFacts.twinnedTargetCount,
  );
  if (countByEffectiveLevel === null) return null;
  const currentCount = countByEffectiveLevel(slotLevel);
  const nextEffectiveLevel = spellSlotLevel(Number(slotLevel) + 1);
  const nextCount = countByEffectiveLevel(nextEffectiveLevel);
  return currentCount === maxTargets && nextCount === currentCount + 1
    ? nextCount
    : null;
}

function twinnedSpellSlotLevel(
  invocation: RuntimeSpellProcedure,
): ReturnType<typeof spellSlotLevel> | null {
  if (!("resource" in invocation)) return null;
  if (invocation.resource.tag !== "spellSlot") return null;
  return Number(invocation.resource.slotLevel) < 9
    ? invocation.resource.slotLevel
    : null;
}

function twinnedSpellTargetCount(
  invocation: RuntimeSpellProcedure,
): number | null {
  if (!("targeting" in invocation)) return null;
  if (invocation.targeting.kind !== "targetList") return null;
  return typeof invocation.targeting.maxTargets === "number"
    ? invocation.targeting.maxTargets
    : null;
}

function twinnedTargetCountFromExecutionFacts(
  facts: NonNullable<
    Extract<
      RuntimeSpellProcedure,
      { readonly spellRuleFacts: unknown }
    >["spellRuleFacts"]
  >["twinnedTargetCount"],
): ((slotLevel: ReturnType<typeof spellSlotLevel>) => number) | null {
  return facts === null
    ? null
    : (slotLevel) =>
        facts.base + Math.max(0, Number(slotLevel) - facts.baseLevel);
}
