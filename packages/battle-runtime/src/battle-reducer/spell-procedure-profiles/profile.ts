// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.class-cantrip-damage-modifier
import { characterAbilityScores } from "../../character-creature-execution-facts.ts";
import type { CombatantConditionsBattle } from "../combatant-conditions.ts";
import {
  admittedCantripCastingFacts,
  admittedLeveledCastingFacts,
  type CantripSpellInvocationScalingFacts,
  type AuthoredCantripCastingFacts,
  type AuthoredLeveledCastingFacts,
} from "../../procedure-execution/spell-invocation-casting-facts.ts";
export {
  admittedSpellInvocationCastingFacts,
  admittedCantripCastingFacts,
  admittedLeveledCastingFacts,
  type CantripSpellInvocationScalingFacts,
  type AuthoredCantripCastingFacts,
  type AuthoredLeveledCastingFacts,
} from "../../procedure-execution/spell-invocation-casting-facts.ts";
import type { SpellCasterRequirements } from "./spell-caster-requirements.ts";
import type { BattleSpellAdmissionSource } from "../../battle-state-execution.ts";
// A Spell Procedure Declaration bundles every layer the runtime needs to handle
// one class of spell behavior — admission, discovery, dispatch, codec, and
// classification — into a single procedure-keyed source. Registry views narrow
// that declaration for authored admission traversal or authored-free execution.
// Today each declaration is
// scattered across ~11 modules (predicates in spells-profiles-support.ts,
// resolvers in spells-resolve-support-effects.ts, applyEffect in
// spells-active-effects.ts, codec in battle-codecs.ts, discovery branches in
// spells-discovery.ts, classification in spells-invocation-guards.ts,
// metamagic flags in metamagic.ts, etc). Invocation references deliberately
// stay in the outer presentation join because they retain authored spell
// identity. Consolidating each mechanical profile behind this type localises change: adding
// a new profile is one file; changing how an existing profile behaves opens
// exactly that file.

import type { ClassName, UnitId } from "@dnd/shared/game-facts";
import { Array as Arr, Option } from "effect";
import {
  attackBonus,
  DistanceFeet,
  type AttackBonus,
  type DifficultyClass,
  type ReadonlyNonEmptyArray,
  type ResourceCount,
} from "@dnd/shared/types";
import { currentActing } from "@dnd/shared-algebras/initiative-algebra";
import { spellSlotLevel } from "@dnd/shared/types";
import {
  isFixedDistancePointRange,
  isThresholdTierPointRange,
  type Range,
} from "@dnd/surface/surface/types";
import type { SpellLevel } from "@dnd/surface/surface/types";
import type { SpellSlotLevel, SpellSlotPool } from "@dnd/shared/types";
import type { SpellCreatureSummoning } from "../../procedure-execution/spell-execution-vocabulary.ts";
import type { CantripHitPush } from "../../procedure-execution/spell-procedure-execution.ts";
import type {
  BattleMagicSuppressionOngoingSpellEffectRef,
  BattleCreatureState,
  BattleState,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
export { SpellRuleExecutionFactsSchema } from "../../procedure-execution/spell-rule-facts.ts";
import type {
  BattleResourcePoolExecutionRef,
  CombatantId,
} from "../../identity.ts";
import type { CharacterBattleSpellcastingExecutionState } from "../../character-battle-resource-execution.ts";
import type {
  CantripSpellAccess,
  SpellAccessInvocationResource,
  SpellSlotInvocationResource,
  StatBlockSpellInvocationResource,
} from "../../procedure-execution/spell-invocation-vocabulary.ts";
import type { BattleSpellProcedureKey } from "../../character-execution.ts";
import {
  leveledSpellAccessForCastingSource,
  cantripSpellAccessForCastingSource,
} from "../../procedure-execution/spell-invocation-vocabulary.ts";
import {
  magicSuppressionOngoingSpellEffectKeys,
  ongoingSpellEffectRefKey,
} from "../magic-suppression-ongoing-effect.ts";
import { characterBattleLevel } from "../../character-class-level.ts";
import {
  classCantripModifierBindings,
  type ClassCantripModifier,
} from "../../character-execution-queries.ts";
import { scoreModifier } from "../domain-helpers.ts";
import { cantripInvocationFeatures } from "../cantrip-invocation-features.ts";
import {
  characterCastingSaveDc,
  spellDefinitionRuleFactsAtSlotLevel,
} from "../../procedure-execution/spell-rule-facts.ts";
import { findCharacterClassLevel } from "../../character-class-level.ts";
import type { SpellProcedureExecutionDeclaration } from "./execution-profile.ts";
import type {
  SpellProcedureAdmissionIssue,
  SpellProcedureMechanicsFacts,
  SpellProcedureMechanicsAdmissionDeclaration,
} from "./spell-mechanics-admission.ts";
export * from "./execution-profile.ts";
export * from "./spell-mechanics-admission.ts";

// Context handed to a supported static admission's bound closure at discovery
// time. Profiles use only what they need, with character actor facts kept
// canonical on `actor`.
export type CharacterSpellAdmissionActor = BattleCreatureState & {
  readonly origin: Extract<
    BattleCreatureState["origin"],
    { readonly kind: "character" }
  > & {
    readonly spellcasting: CharacterBattleSpellcastingExecutionState & {
      readonly canCastSpells: true;
    };
  };
};
export type StatBlockSpellAdmissionActor = BattleCreatureState & {
  readonly origin: Extract<
    BattleCreatureState["origin"],
    { readonly kind: "statBlock" }
  >;
};
export type SpellAdmissionActor =
  | CharacterSpellAdmissionActor
  | StatBlockSpellAdmissionActor;
export type SpellAdmissionBattleTurn = {
  readonly currentActorId: CombatantId;
  readonly round: BattleState["initiative"]["round"];
};

export type SpellAdmissionBattleProjection = {
  readonly turn: SpellAdmissionBattleTurn;
  readonly suppressedOngoingSpellEffectKeys: ReadonlySet<string>;
  // The battle facts a combatant's conditions read: the auras that make it
  // immune to some.
  readonly conditionFacts: CombatantConditionsBattle;
};

type SpellAdmissionBattleContext = {
  readonly battle: SpellAdmissionBattleProjection | undefined;
};
/** What spell admission reads of a Stat Block that a spell names, by its id. */
export type SummonableStatBlockFacts = Pick<
  SpellCreatureSummoning["forms"][number],
  "creatureType" | "size"
>;
export type CharacterSpellAdmissionContext = SpellAdmissionBattleContext & {
  readonly kind: "character";
  readonly spellCastOptions: readonly CharacterSpellAdmissionCastOption[];
  /** The Stat Blocks the battle was given for the creatures of its spells. */
  readonly summonableStatBlocks?: ReadonlyMap<string, SummonableStatBlockFacts>;
  /** Whether the battle was given forms that the character's spells can give. */
  readonly canGiveShapeShiftForms?: boolean;
  readonly actor: CharacterSpellAdmissionActor;
  readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").CharacterSpellCastingSource;
};
export type StatBlockSpellAdmissionContext = SpellAdmissionBattleContext & {
  readonly kind: "statBlock";
  readonly actor: StatBlockSpellAdmissionActor;
  readonly targetLimit?: "self";
  readonly castingSource: import("../../procedure-execution/spell-rule-facts.ts").StatBlockSpellCastingSource;
  readonly payment:
    | { readonly kind: "atWill"; readonly castLevel: SpellLevel }
    | {
        readonly kind: "limited";
        readonly castLevel: SpellLevel;
        readonly resourcePoolRef: BattleResourcePoolExecutionRef;
      };
};
export type SpellAdmissionContext =
  | CharacterSpellAdmissionContext
  | StatBlockSpellAdmissionContext;

export function cantripSpellInvocationScalingFacts<
  S extends Pick<
    BattleSpellAdmissionSource,
    "id" | "castingSource" | "spellDefinitionRuleFacts"
  >,
>(
  spell: S,
  ctx: SpellAdmissionContext,
): CantripSpellInvocationScalingFacts<S> | null {
  if (ctx.kind === "statBlock") {
    const candidate = {
      spell: { ...spell, castingSource: ctx.castingSource },
      access: {
        tag: "statBlockCantrip" as const,
        invocationRef: ctx.castingSource.invocationRef,
      },
      resource: cantripSpellInvocationResource(ctx),
    };
    return admittedCantripCastingFacts(candidate)
      ? { ...candidate, cantripScaling: { kind: "noCharacterLevel" } }
      : null;
  }
  const candidate = {
    spell: { ...spell, castingSource: ctx.castingSource },
    access:
      ctx.castingSource.tag === "classSpellcasting"
        ? { tag: "classCantrip" as const }
        : { tag: "spellAccessCantrip" as const },
    resource: { tag: "none" as const },
  };
  return admittedCantripCastingFacts(candidate)
    ? {
        ...candidate,
        cantripScaling: {
          kind: "characterLevel",
          level: characterBattleLevel(ctx.actor.origin.classLevels),
          classCantripDamageBonus: classCantripDamageBonus(ctx, spell.id),
        },
      }
    : null;
}

/**
 * The push a hit of this cantrip offers when the caster casts it as a spell of
 * the class whose invocation names it (Repelling Blast).
 */
export function cantripHitPushFacts(
  spell: Pick<BattleSpellAdmissionSource, "id">,
  ctx: SpellAdmissionContext,
): { readonly hitPush?: CantripHitPush } {
  if (ctx.kind !== "character") return {};
  const [push] = cantripInvocationFeatures({
    invocationFeatures: ctx.actor.origin.invocationFeatures,
    spellId: spell.id,
    castingSource: ctx.castingSource,
    tag: "cantripHitPush",
  });
  return push === undefined
    ? {}
    : {
        hitPush: {
          largestTargetSize: push.largestTargetSize,
          upToFeet: push.upToFeet,
        },
      };
}

function classCantripModifiersFor(
  actor: CharacterSpellAdmissionActor,
  className: ClassName,
): readonly ClassCantripModifier[] {
  return classCantripModifierBindings(actor.origin.execution, className).map(
    ({ modifier }) => modifier,
  );
}

/**
 * The ability modifiers the caster's features add to the damage of a cantrip
 * cast through their spellcasting for a class: "Add your Wisdom modifier to the
 * damage you deal with any Cleric cantrip" (SRD 5.2.1 classes.md: Potent
 * Spellcasting). Only the cantrip's own damage rolls take it, not a weapon
 * attack the cantrip changes (ASSUMPTIONS.md A91).
 */
function classCantripDamageBonus(
  ctx: CharacterSpellAdmissionContext,
  spellId: UnitId,
): number {
  const source = ctx.castingSource;
  if (source.tag !== "classSpellcasting") return 0;
  const abilityScores = characterAbilityScores(ctx.actor.origin);
  const featureBonus = classCantripModifiersFor(
    ctx.actor,
    source.className,
  ).reduce(
    (bonus, modifier) => bonus + scoreModifier(abilityScores[modifier.ability]),
    0,
  );
  return cantripInvocationFeatures({
    invocationFeatures: ctx.actor.origin.invocationFeatures,
    spellId,
    castingSource: source,
    tag: "cantripDamageAbilityModifier",
  }).reduce(
    (bonus, { ability }) =>
      bonus + chosenAbilityModifierBonus(abilityScores[ability]),
    featureBonus,
  );
}

/**
 * Agonizing Blast says "You can add your Charisma modifier": a caster adds a
 * modifier that raises the damage and leaves out one that would lower it
 * (ASSUMPTIONS.md A191).
 */
function chosenAbilityModifierBonus(score: number): number {
  return Math.max(0, scoreModifier(score));
}

/**
 * The spell with its range increased by the caster's features when it is cast
 * as a cantrip of their class: "When you cast a Druid cantrip with a range of
 * 10 feet or greater, the spell's range increases by 300 feet" (SRD 5.2.1
 * classes.md: Improved Elemental Fury), and "its range increases by a number
 * of feet equal to 30 times your Warlock level" for the cantrip Eldritch Spear
 * names. A range that grows with level grows at every tier. The increased
 * range is the spell's range for every procedure that admits it.
 */
export function classCantripRangeIncreasedSpell<
  S extends Pick<
    BattleSpellAdmissionSource,
    "id" | "castingSource" | "mechanics" | "spellDefinitionRuleFacts"
  >,
>(spell: S, actor: CharacterSpellAdmissionActor): S {
  if (
    spell.mechanics.level !== 0 ||
    spell.castingSource.tag !== "classSpellcasting"
  ) {
    return spell;
  }
  const className = spell.castingSource.className;
  const increases = activeClassCantripRangeIncreases(actor, className);
  const invocationIncreaseFeet = cantripInvocationRangeIncreaseFeet(
    actor,
    spell,
  );
  if (increases.length === 0 && invocationIncreaseFeet === 0) return spell;
  const range = increasedPointRange(spell.mechanics.range, (feet) =>
    DistanceFeet.make(
      increases.reduce<number>(
        (increased, increase) =>
          feet >= increase.minimumRangeFeet
            ? increased + increase.rangeIncreaseFeet
            : increased,
        feet,
      ) + invocationIncreaseFeet,
    ),
  );
  if (range === null) return spell;
  const mechanics = { ...spell.mechanics, range };
  return {
    ...spell,
    mechanics,
    authoredRange: spell.mechanics.range,
    spellDefinitionRuleFacts: { ...spell.spellDefinitionRuleFacts, range },
  };
}

/** The point range with each of its distances increased; null for any other range. */
function increasedPointRange(
  range: Range,
  increased: (feet: DistanceFeet) => DistanceFeet,
): Range | null {
  if (isFixedDistancePointRange(range)) {
    return { kind: "point", feet: increased(range.feet) };
  }
  if (isThresholdTierPointRange(range)) {
    return { ...range, feet: increasedThresholdTiers(range.feet, increased) };
  }
  return null;
}

/** The tiered distance with its base and every tier increased. */
function increasedThresholdTiers<
  Feet extends {
    readonly base: DistanceFeet;
    readonly tiers: ReadonlyNonEmptyArray<{ readonly value: DistanceFeet }>;
  },
>(feet: Feet, increased: (feet: DistanceFeet) => DistanceFeet): Feet {
  return {
    ...feet,
    base: increased(feet.base),
    tiers: Arr.map(feet.tiers, (tier) => ({
      ...tier,
      value: increased(tier.value),
    })),
  };
}

/** The feet Eldritch Spear adds to this cantrip: its feet per level times the class level. */
function cantripInvocationRangeIncreaseFeet(
  actor: CharacterSpellAdmissionActor,
  spell: Pick<BattleSpellAdmissionSource, "id" | "castingSource">,
): number {
  return cantripInvocationFeatures({
    invocationFeatures: actor.origin.invocationFeatures,
    spellId: spell.id,
    castingSource: spell.castingSource,
    tag: "cantripRangeIncreasePerClassLevel",
  }).reduce(
    (feet, feature) =>
      feet +
      feature.feetPerClassLevel *
        (findCharacterClassLevel(actor.origin.classLevels, feature.className) ??
          0),
    0,
  );
}

/** The range increases that apply at the caster's level in the class. */
function activeClassCantripRangeIncreases(
  actor: CharacterSpellAdmissionActor,
  className: ClassName,
): readonly Extract<
  NonNullable<ClassCantripModifier["improvement"]>,
  { readonly kind: "rangeIncrease" }
>[] {
  const classLevel =
    findCharacterClassLevel(actor.origin.classLevels, className) ?? 0;
  return classCantripModifiersFor(actor, className).flatMap(
    ({ improvement }) =>
      improvement?.kind === "rangeIncrease" &&
      classLevel >= improvement.atClassLevel
        ? [improvement]
        : [],
  );
}

export function cantripSpellInvocationFacts<
  S extends Pick<
    BattleSpellAdmissionSource,
    "castingSource" | "id" | "spellDefinitionRuleFacts"
  >,
>(spell: S, ctx: SpellAdmissionContext): AuthoredCantripCastingFacts<S> | null {
  const admission = cantripSpellInvocationScalingFacts(spell, ctx);
  if (admission === null) return null;
  const { cantripScaling: _scaling, ...castingFacts } = admission;
  return castingFacts;
}

export function leveledSpellInvocationOptions<
  S extends Pick<
    BattleSpellAdmissionSource,
    "castingSource" | "spellDefinitionRuleFacts"
  >,
>(
  spell: S,
  ctx: SpellAdmissionContext,
): readonly {
  readonly spellLevel: SpellSlotLevel;
  readonly facts: AuthoredLeveledCastingFacts<S>;
}[] {
  return spellAdmissionCastOptions(ctx).flatMap(
    (
      option,
    ): readonly {
      readonly spellLevel: SpellSlotLevel;
      readonly facts: AuthoredLeveledCastingFacts<S>;
    }[] => {
      const resource = spellInvocationResourceForCastOption(option);
      const candidate = {
        spell: {
          ...spell,
          castingSource: ctx.castingSource,
          spellDefinitionRuleFacts: spellDefinitionRuleFactsAtSlotLevel(
            spell.spellDefinitionRuleFacts,
            option.spellLevel,
          ),
        },
        access: leveledSpellAccessForCastingSource(ctx.castingSource),
        resource,
      };
      return admittedLeveledCastingFacts(candidate)
        ? [{ spellLevel: option.spellLevel, facts: candidate }]
        : [];
    },
  );
}

export function cantripSpellInvocationResource(
  ctx: SpellAdmissionContext,
): import("../../procedure-execution/spell-invocation-vocabulary.ts").CantripSpellInvocationResource {
  if (ctx.kind === "character") return { tag: "none" };
  return ctx.payment.kind === "atWill"
    ? { tag: "statBlockAtWill", castLevel: 0 }
    : {
        tag: "statBlockLimited",
        castLevel: 0,
        resourcePoolRef: ctx.payment.resourcePoolRef,
      };
}

export type CharacterSpellAdmissionCastOption = {
  readonly spellLevel: SpellSlotLevel;
  readonly payment:
    | { readonly tag: "slot"; readonly slotPool: SpellSlotPool }
    | {
        readonly tag: "spellAccessFreeCast";
        readonly resourcePoolRef: BattleResourcePoolExecutionRef;
      }
    | {
        readonly tag: "heldItemCharges";
        readonly chargeCost: ResourceCount;
      };
};
export type SpellAdmissionCastOption =
  | CharacterSpellAdmissionCastOption
  | {
      readonly spellLevel: SpellSlotLevel;
      readonly payment:
        | { readonly tag: "statBlockAtWill" }
        | {
            readonly tag: "statBlockLimited";
            readonly resourcePoolRef: BattleResourcePoolExecutionRef;
          };
    };
export function spellAdmissionCastOptions(
  ctx: SpellAdmissionContext,
): readonly SpellAdmissionCastOption[] {
  if (ctx.kind === "character") return ctx.spellCastOptions;
  if (ctx.payment.castLevel === 0) return [];
  return [
    {
      spellLevel: spellSlotLevel(ctx.payment.castLevel),
      payment:
        ctx.payment.kind === "atWill"
          ? { tag: "statBlockAtWill" }
          : {
              tag: "statBlockLimited",
              resourcePoolRef: ctx.payment.resourcePoolRef,
            },
    },
  ];
}

export function cantripSpellAccessFor(
  castingSource: BattleSpellAdmissionSource["castingSource"],
): CantripSpellAccess {
  return cantripSpellAccessForCastingSource(castingSource);
}

export function spellInvocationResourceForCastOption(
  option: SpellAdmissionCastOption,
):
  | SpellSlotInvocationResource
  | SpellAccessInvocationResource
  | StatBlockSpellInvocationResource<SpellSlotLevel> {
  if (option.payment.tag === "statBlockAtWill")
    return { tag: "statBlockAtWill", castLevel: option.spellLevel };
  if (option.payment.tag === "statBlockLimited")
    return {
      tag: "statBlockLimited",
      castLevel: option.spellLevel,
      resourcePoolRef: option.payment.resourcePoolRef,
    };
  if (option.payment.tag === "heldItemCharges")
    return {
      tag: "heldItemCharges",
      castLevel: option.spellLevel,
      chargeCost: option.payment.chargeCost,
    };
  return option.payment.tag === "slot"
    ? {
        tag: "spellSlot",
        slotPool: option.payment.slotPool,
        slotLevel: option.spellLevel,
      }
    : {
        tag: "spellAccessFreeCast",
        castLevel: option.spellLevel,
        resourcePoolRef: option.payment.resourcePoolRef,
      };
}

export function spellAdmissionBattleTurn(
  ctx: SpellAdmissionContext,
): SpellAdmissionBattleTurn | undefined {
  return ctx.battle?.turn;
}

export function spellAdmissionOngoingSpellEffectSuppressed(
  ctx: SpellAdmissionContext,
  effect: BattleMagicSuppressionOngoingSpellEffectRef,
): boolean {
  return (
    ctx.battle?.suppressedOngoingSpellEffectKeys.has(
      ongoingSpellEffectRefKey(effect),
    ) ?? false
  );
}

export function spellAdmissionBattleProjection(
  state: BattleState | undefined,
): SpellAdmissionBattleProjection | undefined {
  return state === undefined
    ? undefined
    : {
        turn: {
          currentActorId: currentActing(state.initiative),
          round: state.initiative.round,
        },
        suppressedOngoingSpellEffectKeys:
          magicSuppressionOngoingSpellEffectKeys(state),
        conditionFacts: state,
      };
}

export type SpellInvocationAdmittedByRegisteredProcedure<
  P extends BattleSpellProcedureKey,
> = {
  readonly [I in SupportedSpellInvocation as I["procedure"]]: P extends I["procedure"]
    ? I
    : never;
}[SupportedSpellInvocation["procedure"]];

// One profile per spell-procedure registration. Generic in the registered
// procedure literal and the narrowed invocation/input types so admit/resolve
// stay type-checked against the right shape. Most profiles register the same
// literal their invocation carries; a combined profile may register one literal
// while accepting an invocation whose procedure field admits that literal.
export type AdmittedSpellFacts<
  Admission extends (
    source: import("./spell-mechanics-admission.ts").SpellMechanicsAdmissionSource,
  ) => import("./spell-mechanics-admission.ts").SpellMechanicsInspectionView,
> = Extract<
  ReturnType<Admission>,
  { readonly tag: "supported" }
>["admitted"]["facts"];

export type SpellProcedureAdmissionDeclaration<
  P extends BattleSpellProcedureKey,
  I extends SpellInvocationAdmittedByRegisteredProcedure<P>,
  Facts extends object = SpellProcedureMechanicsFacts,
  Issue extends SpellProcedureAdmissionIssue<P> =
    SpellProcedureAdmissionIssue<P>,
> = {
  readonly casterRequirements: (facts: Facts) => SpellCasterRequirements;
  /**
   * Static authored-mechanics admission.  This is required at the declaration
   * boundary so every authored profile must migrate before the canonical
   * static view can claim complete/partial roots. Contextual admission is
   * bound by the supported result and therefore consumes correlated facts and
   * a mechanics-free execution source.
   */
  readonly admitMechanics: SpellProcedureMechanicsAdmissionDeclaration<
    P,
    Facts,
    I,
    Issue
  >["admitMechanics"];
};

export type SpellProcedureDeclaration<
  P extends BattleSpellProcedureKey,
  I extends SpellInvocationAdmittedByRegisteredProcedure<P>,
  Facts extends object = SpellProcedureMechanicsFacts,
  Issue extends SpellProcedureAdmissionIssue<P> =
    SpellProcedureAdmissionIssue<P>,
> = SpellProcedureAdmissionDeclaration<P, I, Facts, Issue> &
  SpellProcedureExecutionDeclaration<P>;

export type SynthesizedSpellProcedureDeclaration<
  P extends BattleSpellProcedureKey,
> = {
  readonly admission: "synthesized";
} & SpellProcedureExecutionDeclaration<P>;

export function spellAdmissionAttackBonus(
  ctx: SpellAdmissionContext,
): AttackBonus | null {
  if (ctx.kind === "statBlock")
    return Option.getOrNull(ctx.castingSource.spellAttackBonus);
  return ctx.actor.origin.kind === "character" &&
    ctx.actor.origin.spellcasting !== undefined
    ? attackBonus(
        Number(ctx.castingSource.abilityModifier) +
          Number(ctx.actor.origin.spellcasting.proficiencyBonus),
      )
    : null;
}

/** The caster's spell save DC, before what raises it for a while in battle. */
export function spellAdmissionSaveDc(
  ctx: SpellAdmissionContext,
): DifficultyClass | null {
  if (ctx.kind === "statBlock")
    return Option.getOrNull(ctx.castingSource.spellSaveDc);
  return ctx.actor.origin.kind === "character"
    ? characterCastingSaveDc(
        ctx.castingSource,
        ctx.actor.origin.spellcasting?.proficiencyBonus,
      )
    : null;
}

export function spellAdmissionActionCost<
  Cost extends "magicAction" | "bonusAction",
>(ctx: CharacterSpellAdmissionContext, nativeCost: Cost): Cost;
export function spellAdmissionActionCost(
  ctx: SpellAdmissionContext,
  nativeCost: "magicAction" | "bonusAction",
): "magicAction" | "bonusAction";
export function spellAdmissionActionCost(
  ctx: SpellAdmissionContext,
  nativeCost: "magicAction" | "bonusAction",
): "magicAction" | "bonusAction" {
  if (ctx.kind === "character") return nativeCost;
  return ctx.castingSource.castingTime.kind === "minutes" ||
    ctx.castingSource.castingTime.kind === "hours"
    ? "magicAction"
    : ctx.castingSource.actionCost;
}
