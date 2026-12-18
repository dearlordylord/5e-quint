// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.druid-wild-shape-known-form
// Spell invocation predicates and lightweight projections keep narrowing logic
// close to the spell invocation vocabulary.

import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import type {
  BattleCreatureState,
  BattleState,
  DamageSpellSource,
  PreparedDamageSpellSource,
  ScalarBuffSpellTargeting,
  SupportedSpellInvocation,
  TargetListSpellInvocation,
} from "../battle-state-execution.ts";
import type { RuntimeSpellProcedureExecution } from "../character-execution.ts";

type RuntimeSpellProcedure =
  | SupportedSpellInvocation
  | RuntimeSpellProcedureExecution;
import {
  activeOngoingFeatureOccurrencesForCombatant,
  ongoingFeatureProfileForSourceKey,
} from "./creature-state-execution.ts";
import { activeDruidWildShapeEffect } from "./druid-wild-shape.ts";
import {
  DRUID_WILD_SHAPE_PROCEDURE_QUERY,
  characterUnitProcedure,
} from "../character-execution-queries.ts";
import { spellInvocationIsSpellcasting } from "./spell-turn-resources.ts";
import {
  DRUID_BEAST_SPELLS_CLASS_LEVEL,
  DRUID_WILD_SHAPE_KNOWN_FORM_SUPPORT_PROFILE,
  type BattleDruidWildShapeKnownFormSupportProfile,
} from "../druid-wild-shape-support-execution.ts";

export function isPreparedDamageSpellSource(
  source: DamageSpellSource,
): source is PreparedDamageSpellSource {
  return (
    source.access.tag === "prepared" || source.access.tag === "statBlockLeveled"
  );
}

export function damageSpellSource(
  source: DamageSpellSource,
): DamageSpellSource {
  return isPreparedDamageSpellSource(source)
    ? { access: source.access, resource: source.resource }
    : { access: source.access, resource: source.resource };
}

export function isScalarBuffTargetListInvocation(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "scalarBuff" }
  >,
): invocation is Extract<
  RuntimeSpellProcedure,
  { readonly procedure: "scalarBuff" }
> & {
  readonly targeting: Extract<
    ScalarBuffSpellTargeting,
    { readonly kind: "targetList" }
  >;
} {
  return invocation.targeting.kind === "targetList";
}

export function isTargetListSpellInvocation<
  Invocation extends RuntimeSpellProcedure,
>(
  invocation: Invocation,
): invocation is Invocation & {
  readonly targeting: {
    readonly kind: TargetListSpellInvocation["targeting"]["kind"];
  };
} {
  return (
    "targeting" in invocation &&
    (invocation.targeting.kind === "targetList" ||
      invocation.targeting.kind === "pointOriginSphereTargetList" ||
      invocation.targeting.kind === "selfAndChosenLegalTargets")
  );
}

export function activeOngoingFeaturesPreventSpellInvocation(
  state: BattleState,
  actor: BattleCreatureState,
  invocation: RuntimeSpellProcedure,
): boolean {
  if (!spellInvocationIsSpellcasting(invocation)) {
    return false;
  }
  const activeWildShape = activeDruidWildShapeEffect(state, actor);
  return (
    (activeWildShape !== null &&
      !druidBeastSpellsAllowsInvocation(state, actor, invocation)) ||
    activeOngoingNonWildShapeFeaturesPreventSpellcasting(state, actor)
  );
}

function activeOngoingNonWildShapeFeaturesPreventSpellcasting(
  state: BattleState,
  actor: BattleCreatureState,
): boolean {
  return [...activeOngoingFeatureOccurrencesForCombatant(state, actor)].some(
    ([key]) =>
      ongoingFeatureProfileForSourceKey(
        actor,
        key,
      )?.actionRestrictions.includes("spellcasting") === true,
  );
}

function druidBeastSpellsAllowsInvocation(
  state: CombatantConditionsBattle,
  actor: BattleCreatureState,
  invocation: RuntimeSpellProcedure,
): boolean {
  if (actor.origin.kind !== "character") {
    return false;
  }
  const profile = activeDruidWildShapeSupportProfile(
    state,
    actor,
    actor.origin,
  );
  return (
    profile !== null &&
    Number(profile.classLevel) >= DRUID_BEAST_SPELLS_CLASS_LEVEL &&
    !("spellRuleFacts" in invocation
      ? invocation.spellRuleFacts.components.hasPricedOrConsumedMaterial
      : invocation.spell.spellDefinitionRuleFacts.components
          .hasPricedOrConsumedMaterial)
  );
}

function activeDruidWildShapeSupportProfile(
  state: CombatantConditionsBattle,
  actor: BattleCreatureState,
  origin: Extract<
    BattleCreatureState["origin"],
    { readonly kind: "character" }
  >,
): BattleDruidWildShapeKnownFormSupportProfile | null {
  const activeWildShape = activeDruidWildShapeEffect(state, actor);
  if (activeWildShape === null) {
    return null;
  }
  const procedure = characterUnitProcedure(
    origin.execution,
    activeWildShape.sourceProcedureRef,
    DRUID_WILD_SHAPE_PROCEDURE_QUERY,
  );
  if (procedure?.kind === "unitFeature") {
    return procedure.execution.kind ===
      DRUID_WILD_SHAPE_KNOWN_FORM_SUPPORT_PROFILE
      ? procedure.execution
      : null;
  }
  if (procedure?.kind !== "unitSupportProfile") return null;
  const execution = procedure.execution;
  return typeof execution === "object" &&
    execution.kind === DRUID_WILD_SHAPE_KNOWN_FORM_SUPPORT_PROFILE
    ? execution
    : null;
}
