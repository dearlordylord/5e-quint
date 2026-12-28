// KERNEL-COVERAGE: runtime-owner BATTLE.CONDITION.PETRIFIED_DEFENSES
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.GRADED_SAVING_THROW_ON_HIT
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.EMANATION_AURA_CONDITION_IMMUNITY
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.emanation-aura-member-grant
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.ONGOING_CONDITION_IMMUNITY
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.ongoing-feature-condition-immunity
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.MARKED_CREATURE_DISCLOSURE
// UNIT-PROFILE-COVERAGE: runtime-owner table-caller.marked-creature-defenses
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_TYPE_PROTECTION_AND_CONDITION_PREVENTION
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CONDITION_REMOVAL_AND_PROTECTION

import {
  givesCondition,
  isConditionActiveEffectEndingBy,
  isConditionActiveEffect,
} from "../active-effect/condition-ledger.ts";
import { combatantIsAwayFromBattlefield } from "./away-from-battlefield.ts";
import {
  characterFeatureConditionImmunities,
  combatantConditions,
} from "./combatant-conditions.ts";
import type {
  ConditionActiveEffect,
  ConditionActiveEffectEndingBy,
  ConditionEffectShakerReach,
} from "../active-effect/types.ts";
import { savingThrowTargetModifiers } from "./saving-throw-modifier-collector.ts";
import { saveDcForQuestion } from "./spell-save-dc.ts";
import {
  hasCondition,
  removeCondition,
} from "@dnd/shared-algebras/conditions-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import type { CreatureType } from "@dnd/shared/game-facts";
import type { Condition } from "@dnd/shared/types";
import { isReadonlyArrayNonEmpty } from "effect/Array";
import { emanationAuraConditionImmunities } from "./emanation-aura-membership.ts";
import { conditionApplicationPreventedByOngoingFeatureImmunity } from "./ongoing-feature-augment.ts";
import { wornItemConditionImmunitiesInEffect } from "./worn-items.ts";
import { Match } from "effect";
import {
  creatureTypeProtectionGrantsExistingEffectSaveAdvantage,
  creatureTypeProtectionPreventsNewApplication,
  type CreatureTypeProtectionRelevantEffect,
} from "../active-effect/creature-type-protection.ts";
import type { CombatantId } from "../identity.ts";
import type {
  BattleEffectExecutionRef,
  BattleProcedureExecutionRef,
} from "../identity.ts";
import { spellActiveEffectExecutionRef } from "../effect-execution-ref.ts";
import type {
  BattleActiveEffect,
  BattleActiveEffectExpiration,
  BattleCreatureState,
  BattlePossessionAttemptDisposition,
  BattleProtectionRelevantEffectSavingThrowOutcomeHole,
  BattleSavingThrowOutcomeValue,
  BattleState,
  CreatureTypeProtectionPreventedCondition,
} from "../battle-state-execution.ts";
import { creatureTypeWardedAreaProtectsTarget } from "./creature-type-warded-area.ts";
import { battleCreatureType } from "./domain-helpers.ts";

import { battleCreatureStateWithKnockOutPreservedConditions } from "./creature-hit-point-state.ts";
import { combatantsReachableBy } from "./enclosing-barrier.ts";
type ProtectionRelevantCondition = CreatureTypeProtectionPreventedCondition;
type ProtectionRelevantEffect =
  | ConditionActiveEffectEndingBy<"repeatSave">
  | Extract<BattleActiveEffect, { readonly kind: "possession" }>;
type ProtectionRelevantEffectKind = ProtectionRelevantCondition | "possession";

type ShakeEndedConditionEffect = ConditionActiveEffectEndingBy<"shake">;
export type SpellConcentrationEffectSource = {
  readonly sourceCombatantId: CombatantId;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
};

export function spellConcentrationEffectSourceFromEffect(
  effect: BattleActiveEffect,
): SpellConcentrationEffectSource | null {
  return "sourceProcedureRef" in effect
    ? {
        sourceCombatantId: effect.sourceCombatantId,
        sourceProcedureRef: effect.sourceProcedureRef,
      }
    : null;
}

export type BattlePossessionAttemptInput = {
  readonly state: BattleState;
  readonly sourceCombatantId: CombatantId;
  readonly targetId: CombatantId;
};

export function battleCreatureAfterConditionRemoval(
  combatant: BattleCreatureState,
  condition: Condition,
): BattleCreatureState {
  return battleCreatureStateWithKnockOutPreservedConditions(
    {
      ...combatant,
      activeEffects: combatant.activeEffects.filter(
        (effect) => !activeEffectDirectlyAppliesCondition(effect, condition),
      ),
    },
    removeCondition(combatant.standaloneConditions, condition),
  );
}

export function battleAfterConditionRemoval(
  state: BattleState,
  targetId: CombatantId,
  condition: Condition,
): BattleState {
  const target = state.combatants.get(targetId);
  if (target === undefined) {
    return state;
  }
  const sources = concentrationSpellEffectSourcesDirectlyApplyingCondition(
    target,
    condition,
  );
  const combatants: ReadonlyMap<CombatantId, BattleCreatureState> = new Map(
    state.combatants,
  ).set(targetId, battleCreatureAfterConditionRemoval(target, condition));
  return {
    ...state,
    combatants: sources.reduce(
      combatantsAfterConcentrationSpellEffectsEndedIfNoEffects,
      combatants,
    ),
  };
}

export function battleAfterEndingConditionContributions(
  state: BattleState,
  targetId: CombatantId,
  conditions: readonly Condition[],
): BattleState {
  const target = state.combatants.get(targetId);
  if (target === undefined || conditions.length === 0) return state;

  const sourceEffects = conditions.flatMap((condition) =>
    concentrationSpellEffectSourcesDirectlyApplyingCondition(target, condition),
  );
  const remainingEffects = target.activeEffects.flatMap(
    (effect): readonly BattleActiveEffect[] => {
      if (!isConditionActiveEffect(effect)) return [effect];
      const remaining = effect.conditions.filter(
        (condition) => !conditions.includes(condition),
      );
      if (remaining.length === effect.conditions.length) return [effect];
      if (isConditionActiveEffectEndingBy(effect, DEPENDENT_CONDITION_END)) {
        return conditions.includes(effect.conditions[0])
          ? []
          : [withoutDependentCondition(effect)];
      }
      if (
        !isReadonlyArrayNonEmpty(remaining) ||
        isConditionActiveEffectEndingBy(effect, "repeatSave")
      )
        return [];
      return [
        {
          ...effect,
          conditions: remaining,
          speed: remaining.includes("charmed") ? effect.speed : null,
        },
      ];
    },
  );
  const nextTarget = battleCreatureStateWithKnockOutPreservedConditions(
    { ...target, activeEffects: remainingEffects },
    conditions.reduce(removeCondition, target.standaloneConditions),
  );
  const combatants: ReadonlyMap<CombatantId, BattleCreatureState> = new Map(
    state.combatants,
  ).set(targetId, nextTarget);
  return {
    ...state,
    combatants: sourceEffects.reduce(
      combatantsAfterConcentrationSpellEffectsEndedIfNoEffects,
      combatants,
    ),
  };
}

const DEPENDENT_CONDITION_END = "dependentConditionEndsOnDamage";

/** The effect once its dependent condition has ended and its first remains. */
function withoutDependentCondition(
  effect: ConditionActiveEffectEndingBy<typeof DEPENDENT_CONDITION_END>,
): BattleActiveEffect {
  return {
    ...effect,
    conditions: [effect.conditions[0]],
    end: { kind: "expiry" },
  };
}

/**
 * The battle once damage to the creature has ended the conditions that depend
 * on another: "While Poisoned, the target has the Unconscious condition, which
 * ends early if the target takes any damage".
 */
export function battleAfterDamageEndsDependentConditions(
  state: BattleState,
  targetId: CombatantId,
): BattleState {
  const target = state.combatants.get(targetId);
  if (
    target === undefined ||
    !target.activeEffects.some((effect) =>
      isConditionActiveEffectEndingBy(effect, DEPENDENT_CONDITION_END),
    )
  ) {
    return state;
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(targetId, {
      ...target,
      activeEffects: target.activeEffects.map((effect) =>
        isConditionActiveEffectEndingBy(effect, DEPENDENT_CONDITION_END)
          ? withoutDependentCondition(effect)
          : effect,
      ),
    }),
  };
}

export function concentrationSpellEffectSourcesDirectlyApplyingCondition(
  combatant: BattleCreatureState,
  condition: Condition,
): readonly SpellConcentrationEffectSource[] {
  const sources: SpellConcentrationEffectSource[] = [];
  for (const effect of combatant.activeEffects) {
    if (
      !isConcentrationSpellEffectDirectlyApplyingCondition(effect, condition)
    ) {
      continue;
    }
    const source = {
      sourceCombatantId: effect.sourceCombatantId,
      sourceProcedureRef: effect.sourceProcedureRef,
    };
    if (
      sources.some(
        (existing) =>
          existing.sourceCombatantId === source.sourceCombatantId &&
          existing.sourceProcedureRef === source.sourceProcedureRef,
      )
    ) {
      continue;
    }
    sources.push(source);
  }
  return sources;
}

export function conditionApplicationPreventedByCreatureTypeProtection(
  state: BattleState,
  sourceCombatantId: CombatantId,
  target: BattleCreatureState,
  condition: Condition,
): boolean {
  const sourceCreatureType = battleCreatureTypeForCombatant(
    state,
    sourceCombatantId,
  );
  return (
    sourceCreatureType !== null &&
    (target.activeEffects.some(
      (effect) =>
        effect.kind === "creatureTypeProtection" &&
        creatureTypeProtectionPreventsNewApplication(
          effect,
          sourceCreatureType,
          { kind: "condition", condition },
        ),
    ) ||
      ((condition === "charmed" || condition === "frightened") &&
        creatureTypeWardedAreaProtectsTarget(
          state,
          sourceCombatantId,
          target.combatantId,
        )))
  );
}

export function combatantActiveConditionImmunities(
  target: BattleCreatureState,
): readonly Condition[] {
  return target.activeEffects.flatMap((effect) =>
    effect.kind === "conditionImmunity" ? [effect.condition] : [],
  );
}

/**
 * Whether a feature's, a worn magic item's or a condition's Immunity keeps the
 * condition from the creature: a feature it has, an active Ongoing Feature
 * augment, an Emanation aura the creature benefits from, an item it wears, or
 * Petrified, which gives Immunity to Poisoned. Immunity means the condition "doesn't affect you in any
 * way", so it is never stored; one the creature already had is suppressed by the
 * condition ledger instead.
 */
export function conditionApplicationPreventedByFeatureOrItemImmunity(
  state: BattleState,
  target: BattleCreatureState,
  condition: Condition,
): boolean {
  return (
    (condition === "poisoned" &&
      hasCondition(combatantConditions(state, target), "petrified")) ||
    characterFeatureConditionImmunities(target).includes(condition) ||
    conditionApplicationPreventedByOngoingFeatureImmunity(
      state,
      target,
      condition,
    ) ||
    emanationAuraConditionImmunities(state, target.combatantId).includes(
      condition,
    ) ||
    wornItemConditionImmunitiesInEffect(state, target).some(
      (immunity) => immunity === condition,
    )
  );
}

/**
 * Whether something keeps this source's condition from the creature: an
 * Immunity, or a protection from the source's creature type.
 */
export function conditionIsKeptFromCreature(
  state: BattleState,
  sourceCombatantId: CombatantId,
  target: BattleCreatureState,
  condition: Condition,
): boolean {
  return (
    conditionApplicationPreventedByConditionImmunity(
      state,
      target,
      condition,
    ) ||
    conditionApplicationPreventedByCreatureTypeProtection(
      state,
      sourceCombatantId,
      target,
      condition,
    )
  );
}

export function conditionApplicationPreventedByConditionImmunity(
  state: BattleState,
  target: BattleCreatureState,
  condition: Condition,
): boolean {
  return (
    conditionApplicationPreventedByFeatureOrItemImmunity(
      state,
      target,
      condition,
    ) ||
    combatantActiveConditionImmunities(target).includes(condition) ||
    (target.origin.kind === "statBlock" &&
      target.origin.mechanics.immunities.conditions.includes(condition))
  );
}

export function resolveBattlePossessionAttempt({
  state,
  sourceCombatantId,
  targetId,
}: BattlePossessionAttemptInput): BattlePossessionAttemptDisposition {
  const source = state.combatants.get(sourceCombatantId);
  if (source === undefined) {
    return {
      tag: "invalid",
      reason: "unknownSourceCombatant",
      sourceCombatantId,
      targetId,
    };
  }
  const target = state.combatants.get(targetId);
  if (target === undefined) {
    return {
      tag: "invalid",
      reason: "unknownTargetCombatant",
      sourceCombatantId,
      targetId,
    };
  }

  const sourceCreatureType = battleCreatureType(source);
  /* v8 ignore start -- @preserve -- Battle-state admission rejects an unresolved cast-time creature-type choice before creating a Stat Block combatant, while character combatants are canonically Humanoid. */
  if (sourceCreatureType === null) {
    return {
      tag: "invalid",
      reason: "unknownSourceCreatureType",
      sourceCombatantId,
      targetId,
    };
  }
  /* v8 ignore stop -- @preserve */

  if (
    possessionApplicationPreventedByCreatureTypeProtection(
      sourceCreatureType,
      target,
    ) ||
    creatureTypeWardedAreaProtectsTarget(state, sourceCombatantId, targetId)
  ) {
    return {
      tag: "prevented",
      prevention: "creatureTypeProtection",
      sourceCombatantId,
      targetId,
    };
  }
  return { tag: "unprevented", sourceCombatantId, targetId };
}

export function protectionRelevantEffectSavingThrowOutcomeHole(
  state: BattleState,
  targetId: CombatantId,
  effect: ProtectionRelevantEffect,
): BattleProtectionRelevantEffectSavingThrowOutcomeHole {
  const relevantEffect = protectionRelevantEffectKind(effect);
  const save = protectionRelevantEffectRepeatSave(effect);
  const key = [
    "battle:protection-relevant-effect-save:",
    targetId,
    spellActiveEffectExecutionRef(effect),
    effect.sourceCombatantId,
    effect.sourceProcedureRef,
    relevantEffect,
  ]
    .map(String)
    .join(":");
  return {
    kind: "savingThrowOutcome",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `${relevantEffect} save`,
    protectionRelevantEffectSave: {
      targetId,
      effectRef: spellActiveEffectExecutionRef(effect),
      sourceProcedureRef: effect.sourceProcedureRef,
      sourceCombatantId: effect.sourceCombatantId,
      relevantEffect,
      save,
    },
    ability: save.ability,
    dc: saveDcForQuestion(state, effect, save.dc),
    areaChoices: [],
    ...savingThrowTargetModifiers(
      state,
      {
        ability: save.ability,
        against: { kind: "activeEffect", effect },
        procedureSources: {
          rollModes: targetHasProtectionRelevantEffectSaveAdvantage(
            state,
            targetId,
            effect,
          )
            ? [{ targetId, rollMode: "advantage" }]
            : [],
          automaticSuccessTargetIds: [],
          bonuses: [],
        },
      },
      [targetId],
    ),
  };
}

export function protectionRelevantEffects(
  combatant: BattleCreatureState,
): readonly ProtectionRelevantEffect[] {
  return combatant.activeEffects.filter(isProtectionRelevantEffect);
}

export function protectionRelevantEffectsForTarget(
  state: BattleState,
  targetId: CombatantId,
): readonly ProtectionRelevantEffect[] {
  const target = state.combatants.get(targetId);
  return target === undefined ? [] : protectionRelevantEffects(target);
}

export function applyProtectionRelevantEffectSaveOutcome(
  state: BattleState,
  targetId: CombatantId,
  effect: ProtectionRelevantEffect,
  succeeded: boolean,
): BattleState {
  if (!succeeded) {
    return state;
  }
  return effect.kind === "condition"
    ? removeConditionEffect(state, targetId, effect)
    : removePossessionEffect(state, targetId, effect);
}

export function validateProtectionRelevantEffectSavingThrowOutcome(
  value: BattleSavingThrowOutcomeValue,
  targetId: CombatantId,
): string | null {
  if ("area" in value) {
    return "creature-type protection relevant-effect save must not include area facts.";
  }
  return value.outcomes.length === 1 && value.outcomes[0]?.targetId === targetId
    ? null
    : "creature-type protection relevant-effect save must match the affected target exactly once.";
}

function isProtectionRelevantEffect(
  effect: BattleActiveEffect,
): effect is ProtectionRelevantEffect {
  return (
    isConditionActiveEffectEndingBy(effect, "repeatSave") ||
    effect.kind === "possession"
  );
}

function protectionRelevantEffectKind(
  effect: ProtectionRelevantEffect,
): ProtectionRelevantEffectKind {
  return effect.kind === "condition" ? effect.conditions[0] : effect.kind;
}

function targetHasProtectionRelevantEffectSaveAdvantage(
  state: BattleState,
  targetId: CombatantId,
  effect: ProtectionRelevantEffect,
): boolean {
  const target = state.combatants.get(targetId);
  const sourceCreatureType = battleCreatureTypeForCombatant(
    state,
    effect.sourceCombatantId,
  );
  return (
    target !== undefined &&
    sourceCreatureType !== null &&
    target.activeEffects.includes(effect) &&
    target.activeEffects.some(
      (candidate) =>
        candidate.kind === "creatureTypeProtection" &&
        creatureTypeProtectionGrantsExistingEffectSaveAdvantage(
          candidate,
          sourceCreatureType,
          protectionRelevantEffectQuery(effect),
        ),
    )
  );
}

function removePossessionEffect(
  state: BattleState,
  targetId: CombatantId,
  effect: Extract<BattleActiveEffect, { readonly kind: "possession" }>,
): BattleState {
  const target = state.combatants.get(targetId);
  if (target === undefined) {
    return state;
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(targetId, {
      ...target,
      activeEffects: target.activeEffects.filter(
        (candidate) => candidate !== effect,
      ),
    }),
  };
}

function battleCreatureTypeForCombatant(
  state: BattleState,
  combatantId: CombatantId,
): CreatureType | null {
  const combatant = state.combatants.get(combatantId);
  return combatant === undefined ? null : battleCreatureType(combatant);
}

function possessionApplicationPreventedByCreatureTypeProtection(
  sourceCreatureType: CreatureType,
  target: BattleCreatureState,
): boolean {
  return target.activeEffects.some(
    (effect) =>
      effect.kind === "creatureTypeProtection" &&
      creatureTypeProtectionPreventsNewApplication(effect, sourceCreatureType, {
        kind: "possession",
      }),
  );
}

/** The repeated save that can end a protection-relevant effect. */
function protectionRelevantEffectRepeatSave(
  effect: ProtectionRelevantEffect,
): ConditionActiveEffectEndingBy<"repeatSave">["end"]["save"] {
  return Match.value(effect).pipe(
    Match.discriminatorsExhaustive("kind")({
      possession: ({ save }) => save,
      condition: ({ end }) => end.save,
    }),
  );
}

function protectionRelevantEffectQuery(
  effect: ProtectionRelevantEffect,
): CreatureTypeProtectionRelevantEffect {
  return Match.value(effect).pipe(
    Match.discriminatorsExhaustive("kind")({
      possession: () => ({ kind: "possession" as const }),
      condition: ({ conditions: [condition] }) => ({
        kind: "condition" as const,
        condition,
      }),
    }),
  );
}

function activeEffectDirectlyAppliesCondition(
  effect: BattleActiveEffect,
  condition: Condition,
): boolean {
  return isConditionActiveEffect(effect) && givesCondition(effect, condition);
}

function isConcentrationSpellEffectDirectlyApplyingCondition(
  effect: BattleActiveEffect,
  condition: Condition,
): effect is BattleActiveEffect &
  SpellConcentrationEffectSource & {
    readonly expiresAt: Extract<
      BattleActiveEffectExpiration,
      { readonly kind: "concentration" }
    >;
  } {
  return (
    activeEffectDirectlyAppliesCondition(effect, condition) &&
    "sourceProcedureRef" in effect &&
    "sourceCombatantId" in effect &&
    "expiresAt" in effect &&
    effect.expiresAt.kind === "concentration"
  );
}

/** A condition effect that the creature, or another, can escape. */
export type EscapableConditionEffect = ConditionActiveEffectEndingBy<"escape">;

/**
 * The spell restraints a creature on the battlefield can be freed from: nobody
 * reaches one that a spell took off it.
 */
export function spellRestraintEffects(
  state: BattleState,
  combatantId: CombatantId,
): readonly EscapableConditionEffect[] {
  const combatant = state.combatants.get(combatantId);
  if (
    combatant === undefined ||
    combatantIsAwayFromBattlefield(combatant) ||
    !hasCondition(combatantConditions(state, combatant), "restrained")
  ) {
    return [];
  }
  return combatant.activeEffects.filter(
    (effect): effect is BattleActiveEffect & EscapableConditionEffect =>
      isConditionActiveEffectEndingBy(effect, "escape") &&
      givesCondition(effect, "restrained"),
  );
}

export type SpellRestraintEffectEntry = {
  readonly targetId: CombatantId;
  readonly effect: EscapableConditionEffect;
};

export function spellRestraintEffectEntries(
  state: BattleState,
): readonly SpellRestraintEffectEntry[] {
  return [...state.combatants.keys()].flatMap((targetId) =>
    spellRestraintEffects(state, targetId).map((effect) => ({
      targetId,
      effect,
    })),
  );
}

export function spellRestraintEffectFor(
  state: BattleState,
  combatantId: CombatantId,
  effectRef: BattleEffectExecutionRef,
): EscapableConditionEffect | undefined {
  return spellRestraintEffects(state, combatantId).find(
    (effect) => spellActiveEffectExecutionRef(effect) === effectRef,
  );
}

export function removeConditionEffect(
  state: BattleState,
  combatantId: CombatantId,
  effect: ConditionActiveEffect,
): BattleState {
  const combatant = state.combatants.get(combatantId);
  if (combatant === undefined) {
    return state;
  }
  const activeEffects = combatant.activeEffects.filter(
    (candidate) => candidate !== effect,
  );
  const nextCombatant: BattleCreatureState = { ...combatant, activeEffects };
  return {
    ...state,
    combatants: new Map(state.combatants).set(combatantId, nextCombatant),
  };
}

/**
 * The creatures another creature can shake out of a condition effect that
 * needs its shaker to be where this reach says.
 */
export function conditionShakeTargetChoices(
  state: BattleState,
  actorId: CombatantId,
  shakerReach: ConditionEffectShakerReach,
): readonly CombatantId[] {
  return combatantsReachableBy(state, actorId)
    .filter(
      (combatant) =>
        combatant.combatantId !== actorId &&
        combatant.activeEffects.some(
          (effect) =>
            isShakeEndedConditionEffect(effect) &&
            effect.end.shakerReach === shakerReach,
        ),
    )
    .map(({ combatantId }) => combatantId);
}

/**
 * Ends the condition effects a creature is shaken out of: those that need
 * their shaker to be where this reach says, or every one that a shake or
 * damage ends when the creature takes damage.
 */
export function removeShakeEndedConditionEffectsFromTarget(
  state: BattleState,
  targetId: CombatantId,
  ending: ConditionEffectShakerReach | "damage",
): BattleState {
  const target = state.combatants.get(targetId);
  if (target === undefined) {
    return state;
  }
  const expiring = target.activeEffects.filter(
    (effect): effect is BattleActiveEffect & ShakeEndedConditionEffect =>
      isShakeEndedConditionEffect(effect) &&
      (ending === "damage" || effect.end.shakerReach === ending),
  );
  if (expiring.length === 0) {
    return state;
  }
  const activeEffects = target.activeEffects.filter(
    (effect) => !expiring.some((expired) => expired === effect),
  );
  const nextCombatant: BattleCreatureState = { ...target, activeEffects };
  let combatants: ReadonlyMap<CombatantId, BattleCreatureState> = new Map(
    state.combatants,
  ).set(targetId, nextCombatant);
  for (const effect of expiring) {
    combatants = combatantsAfterConcentrationSpellEffectsEndedIfNoEffects(
      combatants,
      {
        sourceCombatantId: effect.sourceCombatantId,
        sourceProcedureRef: effect.sourceProcedureRef,
      },
    );
  }
  return {
    ...state,
    combatants,
  };
}

/** Ends one condition effect on a target; the spell's concentration ends with its last effect. */
export function removeConditionEffectFromTarget(
  state: BattleState,
  targetId: CombatantId,
  effectRef: BattleEffectExecutionRef,
): BattleState {
  const target = state.combatants.get(targetId);
  const expiringEffect = target?.activeEffects
    .filter(isConditionActiveEffect)
    .find((effect) => effect.effectRef === effectRef);
  if (target === undefined || expiringEffect === undefined) {
    return state;
  }
  const activeEffects = target.activeEffects.filter(
    (effect) => effect.effectRef !== effectRef,
  );
  const nextCombatant: BattleCreatureState = { ...target, activeEffects };
  const combatants = new Map(state.combatants).set(targetId, nextCombatant);
  return {
    ...state,
    combatants: combatantsAfterConcentrationSpellEffectsEndedIfNoEffects(
      combatants,
      expiringEffect,
    ),
  };
}

export function combatantsAfterConcentrationSpellEffectsEndedIfNoEffects(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  source: SpellConcentrationEffectSource,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  return combatantsAfterMatchingConcentrationSpellEffectsEndedIfNoEffects(
    combatants,
    source,
    sameConcentrationSpellEffectSource,
  );
}

function combatantsAfterMatchingConcentrationSpellEffectsEndedIfNoEffects<
  Source extends SpellConcentrationEffectSource,
>(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  source: Source,
  matchesSource: (effect: BattleActiveEffect, source: Source) => boolean,
): ReadonlyMap<CombatantId, BattleCreatureState> {
  const spellStillActive = [...combatants.values()].some((combatant) =>
    combatant.activeEffects.some((effect) => matchesSource(effect, source)),
  );
  if (spellStillActive) {
    return combatants;
  }
  const sourceCombatant = combatants.get(source.sourceCombatantId);
  if (
    sourceCombatant === undefined ||
    sourceCombatant.concentration?.effectKind !== "spellEffect" ||
    sourceCombatant.concentration.sourceProcedureRef !==
      source.sourceProcedureRef
  ) {
    return combatants;
  }
  return new Map(combatants).set(source.sourceCombatantId, {
    ...sourceCombatant,
    concentration: null,
  });
}

export function combatantsAfterConcentrationSpellEffectsEndedIfNoEffectsForSources(
  combatants: ReadonlyMap<CombatantId, BattleCreatureState>,
  sources: readonly SpellConcentrationEffectSource[],
): ReadonlyMap<CombatantId, BattleCreatureState> {
  const uniqueSources = [
    ...new Map(
      sources.map((source) => [
        `${source.sourceCombatantId}\u0000${source.sourceProcedureRef}`,
        source,
      ]),
    ).values(),
  ];
  return uniqueSources.reduce(
    (nextCombatants, source) =>
      combatantsAfterConcentrationSpellEffectsEndedIfNoEffects(
        nextCombatants,
        source,
      ),
    combatants,
  );
}

function isShakeEndedConditionEffect(
  effect: BattleActiveEffect,
): effect is BattleActiveEffect & ShakeEndedConditionEffect {
  return isConditionActiveEffectEndingBy(effect, "shake");
}

function sameConcentrationSpellEffectSource(
  effect: BattleActiveEffect,
  source: SpellConcentrationEffectSource,
): boolean {
  return (
    effect.sourceCombatantId === source.sourceCombatantId &&
    "sourceProcedureRef" in effect &&
    effect.sourceProcedureRef === source.sourceProcedureRef &&
    "expiresAt" in effect &&
    effect.expiresAt.kind === "concentration"
  );
}
