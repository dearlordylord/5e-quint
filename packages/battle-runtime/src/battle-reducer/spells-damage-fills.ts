// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.failed-saving-throw-reaction-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-save-protected-creatures
import type { OriginAttachedPersistentAreaDamage } from "../procedure-execution/spell-procedure-execution.ts";
import { spellAttackFactRequests } from "./attack-target-fact-requests.ts";
import { SPELL_MAGICAL_EFFECT_SOURCE } from "./magic-suppression-magical-effect-interdiction.ts";
import type { SpellAnyNumberOfTargetsTargeting } from "../procedure-execution/spell-execution-vocabulary.ts";
import type { HitPointMaximumDecrease } from "../procedure-execution/spell-execution-vocabulary.ts";
import { attackRollOngoingFeatureActivations } from "./attack-roll.ts";
// Spell hole construction, fill validation, and damage application extracted from spells-holes-fills.ts.
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-self-transformation-mode
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-warding-bond-linked-effect
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spell-created-held-object
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-d20-lifecycle
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-size-change
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-damage-penalty
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-careful-save-protection
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-heightened-save-disadvantage
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.metamagic-damage-dice-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spiritual-weapon-attack-proxy
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-slow-active-penalties
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-haste-positive
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.METAMAGIC_CAREFUL_SAVE_PROTECTION BATTLE.FEATURE.METAMAGIC_HEIGHTENED_SAVE_DISADVANTAGE BATTLE.FEATURE.METAMAGIC_EMPOWERED_DAMAGE_DICE_REROLL
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.INDEPENDENT_ATTACK_SEQUENCE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.LINKED_EFFECT_DAMAGE_SHARING
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CONDITION_REMOVAL_AND_PROTECTION
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.RAY_OF_ENFEEBLEMENT_D20_LIFECYCLE BATTLE.SPELL.RAY_OF_ENFEEBLEMENT_DAMAGE_PENALTY
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_SIZE_CHANGE_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SLOW_ACTIVE_PENALTIES_LIFECYCLE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.HASTE_POSITIVE_EFFECTS

import {
  applySaveDamageResult,
  halfDamageSaveResult,
} from "./save-damage-result.ts";
import { stagedSaveConditionTargetAutomaticallySucceeds } from "./staged-save-condition-target-facts.ts";
import { d20RollModifierHoleField } from "./d20-roll-modifier-terms.ts";
import {
  savingThrowTargetModifiers,
  type SavingThrowContext,
  type SavingThrowProcedureSources,
} from "./saving-throw-modifier-collector.ts";
import { saveDcForQuestion } from "./spell-save-dc.ts";
import {
  directTargetCover,
  type DirectTargetCover,
} from "@dnd/shared-algebras/cover-algebra";
import {
  nonEmptyArrayProperty,
  optionalProperty,
} from "../optional-property.ts";
import { Match } from "effect";
import {
  holeId,
  holeInstanceKey,
  type AttackRollMode,
  type RolledDiceGroup,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { validateRolledDiceForDiceExpr } from "@dnd/shared-algebras/runtime-dice-algebra";
import { applySpellHpHealing } from "./wounds.ts";
import {
  type Condition,
  type DieRollResult,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type {
  Ability,
  DamageType,
  DcSource,
  DiceExpr,
} from "@dnd/surface/surface/types";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import {
  scalarBuffTemporaryHitPointsExpression,
  spellBurstDamageExpression,
  spellDamageComponents,
  spellDamageExpression,
  spellHealingExpression,
} from "./spell-effects.ts";
import {
  addDamageAmountForType,
  applySpellDamageReductionConsumption,
  applyAvailableSourceDamageRollPenalty,
  applyAvailableSpellDamageReduction,
  damageAmountByTypeEntriesToMap,
  damageTakenByTarget,
  type DamageTaken,
  damageAmountByTypeMapEntries,
  damageByTypeWithCurseDamage,
  damageRollAdjustmentRefusal,
  type DamageRollAdjustmentInvalid,
  SPELL_DAMAGE_REDUCTION_MISMATCH,
  type SpellDamageReductionConsumption,
} from "./damage-helpers.ts";
import type { SpellCurseDamage } from "./spell-curse-damage.ts";
import {
  applyBattleHitPointDamage,
  type SaveGatedConditionDamageRepeatSaveContext,
  type SharedDamageDispositions,
} from "./damage-apply.ts";
import {
  attackRollMissToHitReplacementHolePayload,
  signedModifier,
} from "./statblock-attacks.ts";
import { ongoingFeatureEnemyRelationshipDecisionRequired } from "./ongoing-feature-relationship.ts";
import { creaturesTheSpellCanAffect } from "./spell-save-protected-creatures.ts";
import { spellDamageTakenReactionRequestsField } from "./damage-taken-reaction-requests.ts";
import { spellTargetHasNonSpatialPrerequisites } from "./spell-target-prerequisites.ts";
import { wornItemsNegateRepeatedDamageAllocation } from "./worn-items.ts";
import {
  savingThrowCoverRuling,
  spellTargetSaveCover,
  type SpellSaveTargetSelection,
} from "./saving-throw-cover.ts";
import {
  attackDamageAbilityModifierChoiceUnsupportedIssue,
  attackDamageDieFloorChoiceUnsupportedIssue,
  ATTACK_DAMAGE_ABILITY_MODIFIER_CHOICE_UNSUPPORTED_DAMAGE_ROLL_OWNER_MESSAGE,
  ATTACK_DAMAGE_DIE_FLOOR_CHOICE_UNSUPPORTED_DAMAGE_ROLL_OWNER_MESSAGE,
  type BattleAttackDamageDisposition,
  type BattleCreatureState,
  type BattleCompelledBehaviorOption,
  type BattleDamageRelationshipDecisions,
  type BattleD20RollModifierSkillFilter,
  type BattleFill,
  type BattleHoleId,
  type BattleSpellTargetListRelationshipFact,
  type BattleSavingThrowBonusProjection,
  type BattleSpellSaveCover,
  type BattleSavingThrowRollModeProjection,
  type BattleSpellAttackRollHole,
  type BattleSpellAbilityChoiceHole,
  type BattleSpellDamageRollHole,
  type BattleAllocatedSpellDamageRollHole,
  type BattleDamageTypeChoiceHole,
  type BattleExecutableSpellInvocation,
  type BattleSpellConditionChoiceHole,
  type BattleSpellHealingRollHole,
  type BattleSpellSavingThrowOutcomeHole,
  type BattleSpellAreaInputRequest,
  type BattleSpellSkillChoiceHole,
  type BattleSpellTargetAbilityChoicesHole,
  type BattleTemporaryAbilityCheckRollModeActiveEffectCountHole,
  type BattleSpellTargetAllocation,
  type BattleSpellTargetListHole,
  type BattleState,
  type BattleOrdinaryHole,
  type BattleNoSpellLeapTargetFactsHole,
  type BattleTargetChoiceHole,
  type BattleTargetSpatialFact,
  spellAttackDamagePayloadIsResolved,
  type SaveDamageResult,
  type ResolvedSpellAttackDamagePayload,
  type SpellTargetDamageRider,
  type SpellTargeting,
  type SpellFailedSaveConditionChoiceEffect,
  type SaveGatedConditionSpellEffect,
  type SupportedDamageSpellInvocation,
  validateRolledDiceFillForDiceExpr,
} from "../battle-state-execution.ts";
import {
  castingSaveDc,
  type SpellRuleExecutionFacts,
} from "../procedure-execution/spell-rule-facts.ts";
import {
  ATTACK_ROLL_HOLE_ID,
  ATTACK_ROLL_HOLE_INSTANCE,
} from "./battle-runtime-protocol.ts";
import {
  spellDamageRerollUnsupportedIssue,
  EMPOWERED_SPELL_REROLL_UNSUPPORTED_DAMAGE_ROLL_OWNER_MESSAGE,
} from "./spell-reroll-issues.ts";
import { spellDamageRollOptionsUnsupportedIssue } from "./spell-damage-roll-ability-modifier.ts";
import type { RuntimeSpellProcedureExecution } from "../character-execution.ts";
import {
  MINOR_WONDER_ACTIVE_ONE_MINUTE_EFFECT_COUNT_HOLE_ID,
  MINOR_WONDER_ACTIVE_ONE_MINUTE_EFFECT_COUNT_HOLE_INSTANCE,
  TEMPORARY_ABILITY_CHECK_ROLL_MODE_MAX_ACTIVE_EFFECTS,
  STAGED_SAVE_CONDITION_AUTHORED_FACTS,
  SAVE_GATED_CONDITION_WITH_REPEAT_AUTHORED_FACTS,
} from "./domain-constants.ts";
import { spellAttackSequencePartName } from "./spells-execution-facts.ts";
import { combatantIdsReachableBy } from "./enclosing-barrier.ts";

type RuntimeSpellProcedure = RuntimeSpellProcedureExecution;
type RuntimeDamageSpellProcedureOf<Procedure> = Procedure extends {
  readonly procedure: SupportedDamageSpellInvocation["procedure"];
}
  ? Procedure
  : never;
type RuntimeDamageSpellProcedureBase =
  RuntimeDamageSpellProcedureOf<RuntimeSpellProcedure>;
type ResolvedRuntimeSpellAttackDamageProcedure<Procedure> = Procedure extends {
  readonly procedure: "spellAttackDamage";
}
  ? Procedure & { readonly damage: ResolvedSpellAttackDamagePayload }
  : never;
export type RuntimeDamageSpellProcedure =
  | Exclude<
      RuntimeDamageSpellProcedureBase,
      { readonly procedure: "spellAttackDamage" }
    >
  | ResolvedRuntimeSpellAttackDamageProcedure<RuntimeDamageSpellProcedureBase>;

type RuntimeExecutableDamageSpellProcedureOf<Procedure> =
  Procedure extends RuntimeDamageSpellProcedure
    ? Procedure & {
        readonly sourceProcedureRef: BattleProcedureExecutionRef;
      }
    : never;

export type RuntimeExecutableDamageSpellProcedure =
  RuntimeExecutableDamageSpellProcedureOf<RuntimeDamageSpellProcedure>;

function runtimeSpellPrimaryDamage(invocation: RuntimeDamageSpellProcedure): {
  readonly expr: DiceExpr;
  readonly damageType: DamageType;
} {
  return invocation.procedure === "objectContactDamageRepeat"
    ? invocation.activeEffect.damage
    : invocation.damage;
}

type SelectedSpellAttackDamageProcedure<
  Invocation extends BattleExecutableSpellInvocation,
> = Invocation extends { readonly procedure: "spellAttackDamage" }
  ? Invocation & { readonly damage: ResolvedSpellAttackDamagePayload }
  : Invocation;

export type SelectedSpellAttackDamageProcedureResult<
  Invocation extends BattleExecutableSpellInvocation,
> =
  | {
      readonly tag: "ok";
      readonly invocation: SelectedSpellAttackDamageProcedure<Invocation>;
    }
  | {
      readonly tag: "needsHoles";
      readonly hole: BattleDamageTypeChoiceHole;
    }
  | { readonly tag: "invalid"; readonly message: string };

export function selectedSpellAttackDamageProcedure<
  Invocation extends BattleExecutableSpellInvocation,
>(
  invocation: Invocation,
  damageTypeChoice:
    | Extract<BattleFill, { readonly kind: "damageTypeChoice" }>
    | undefined,
): SelectedSpellAttackDamageProcedureResult<Invocation>;
export function selectedSpellAttackDamageProcedure(
  invocation: BattleExecutableSpellInvocation,
  damageTypeChoice:
    | Extract<BattleFill, { readonly kind: "damageTypeChoice" }>
    | undefined,
):
  | {
      readonly tag: "ok";
      readonly invocation: BattleExecutableSpellInvocation;
    }
  | {
      readonly tag: "needsHoles";
      readonly hole: BattleDamageTypeChoiceHole;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  if (
    invocation.procedure !== "spellAttackDamage" ||
    invocation.damage.kind !== "spellAttackDamageTypeChoice"
  ) {
    return { tag: "ok", invocation };
  }
  if (damageTypeChoice === undefined) {
    return {
      tag: "needsHoles",
      hole: spellDamageTypeChoiceHole(invocation),
    };
  }
  const selectedDamageType = damageTypeChoice.value;
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!invocation.damage.damageTypeChoices.includes(selectedDamageType)) {
    return {
      tag: "invalid",
      message:
        "Spell attack damage type must be one of the selected spell's choices.",
    };
  }
  /* v8 ignore stop -- @preserve */
  return {
    tag: "ok",
    invocation: {
      ...invocation,
      damage: {
        kind: "selectedSpellAttackDamage",
        expr: invocation.damage.expr,
        damageType: selectedDamageType,
        maxDieAdditionalDiceLimit: invocation.damage.maxDieAdditionalDiceLimit,
      },
    },
  };
}

type CarefulSpellProcedureFacts = {
  readonly procedure: RuntimeSpellProcedure["procedure"];
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly spellRuleFacts: Pick<SpellRuleExecutionFacts, "castingSource">;
};

type SpellAttackDamageInvocationWithMaxDieAdditionalDiceLimit = Extract<
  RuntimeDamageSpellProcedure,
  { readonly procedure: "spellAttackDamage" }
> & {
  readonly damage: {
    readonly kind: "selectedSpellAttackDamage";
    readonly maxDieAdditionalDiceLimit: number;
  };
};

type SpellObjectDamageInvocation =
  | Extract<
      RuntimeSpellProcedure,
      { readonly procedure: "heldLightHurl" | "spellAttackSequence" }
    >
  | Extract<
      RuntimeDamageSpellProcedure,
      { readonly procedure: "saveGatedDamage" | "spellAttackDamage" }
    >;

export function spellAttackRollHole(
  state: BattleState,
  attackerId: CombatantId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure:
          | "attackBurstSaveDamage"
          | "heldLightHurl"
          | "spellCreatedHeldObjectAttack"
          | "spatialMeleeSpellAttackProxy"
          | "spellAttackDamage";
      }
    >
  >,
  rollMode?: AttackRollMode,
): BattleSpellAttackRollHole {
  return {
    ...spellAttackRollHoleBase(state, attackerId, invocation, rollMode),
    ...attackRollMissToHitReplacementHolePayload(state, attackerId),
  };
}

export function spellAttackSequencePartAttackRollHole(
  state: BattleState,
  attackerId: CombatantId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      { readonly procedure: "spellAttackSequence" }
    >
  >,
  partIndex: number,
  rollMode?: AttackRollMode,
): BattleSpellAttackRollHole {
  const protocolId = spellAttackSequencePartAttackRollProtocolId(
    invocation,
    partIndex,
  );
  const partName = spellAttackSequencePartName();
  return {
    kind: "attackRoll",
    holeId: holeId(protocolId),
    holeInstanceKey: holeInstanceKey(protocolId),
    label: `Spell ${partName} ${partIndex + 1} spell attack roll`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    attackBonus: invocation.attackBonus,
    ...optionalProperty("rollMode", rollMode),
    ...nonEmptyArrayProperty(
      "ongoingFeatureActivations",
      attackRollOngoingFeatureActivations(state, attackerId, "spellAttack"),
    ),
    ...d20RollModifierHoleField(state.combatants.get(attackerId), {
      kind: "attack_roll",
    }),
  };
}

export function spellAttackSequencePartAttackRollHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "spellAttackSequence" }
  >,
  partIndex: number,
): BattleHoleId {
  return holeId(
    spellAttackSequencePartAttackRollProtocolId(invocation, partIndex),
  );
}

function spellAttackSequencePartAttackRollProtocolId(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "spellAttackSequence" }
  >,
  partIndex: number,
): string {
  return `battle:spell:attack-sequence-part-attack-roll:${invocation.procedure}:${partIndex}`;
}

export function spellObjectAttackRollHole(
  state: BattleState,
  attackerId: CombatantId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      { readonly procedure: "heldLightHurl" | "spellAttackDamage" }
    >
  >,
  rollMode?: AttackRollMode,
): BattleSpellAttackRollHole {
  return spellAttackRollHoleBase(state, attackerId, invocation, rollMode);
}

function spellAttackRollHoleBase(
  state: BattleState,
  attackerId: CombatantId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure:
          | "attackBurstSaveDamage"
          | "heldLightHurl"
          | "spellCreatedHeldObjectAttack"
          | "spatialMeleeSpellAttackProxy"
          | "spellAttackDamage";
      }
    >
  >,
  rollMode?: AttackRollMode,
): BattleSpellAttackRollHole {
  return {
    kind: "attackRoll",
    holeId: ATTACK_ROLL_HOLE_ID,
    holeInstanceKey: ATTACK_ROLL_HOLE_INSTANCE,
    label: `Spell spell attack roll`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    attackBonus: invocation.attackBonus,
    ...optionalProperty("rollMode", rollMode),
    ...nonEmptyArrayProperty(
      "ongoingFeatureActivations",
      attackRollOngoingFeatureActivations(state, attackerId, "spellAttack"),
    ),
    ...d20RollModifierHoleField(state.combatants.get(attackerId), {
      kind: "attack_roll",
    }),
  };
}

// The procedures whose cast takes the damage type fill (a chained spell
// attack takes its damage type with each leap).
const SPELL_DAMAGE_TYPE_CHOICE_PROCEDURES = [
  "chosenDamageResistance",
  "damageReduction",
  "grantedAreaSaveDamageAction",
  "meleeHitRetaliatoryDamage",
  "selfTransformationMode",
  "spellAttackDamage",
  "spellHostedWeaponAttack",
] as const;

export type SpellDamageTypeChoiceProcedure =
  | Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: (typeof SPELL_DAMAGE_TYPE_CHOICE_PROCEDURES)[number];
      }
    >
  | (Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure: "persistentAreaSaveDamage";
        readonly lifecycle: { readonly kind: "originAttached" };
      }
    > & {
      readonly damage: Extract<
        OriginAttachedPersistentAreaDamage,
        { readonly kind: "castingChoice" }
      >;
    });

const spellDamageTypeChoiceProcedures: ReadonlySet<string> = new Set(
  SPELL_DAMAGE_TYPE_CHOICE_PROCEDURES,
);

function isOriginAttachedPersistentAreaInvocation(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "persistentAreaSaveDamage" }
  >,
): invocation is Extract<
  RuntimeSpellProcedure,
  {
    readonly procedure: "persistentAreaSaveDamage";
    readonly lifecycle: { readonly kind: "originAttached" };
  }
> {
  return invocation.lifecycle.kind === "originAttached";
}

/** Whether the spell's caster picks a damage type at casting. */
export function offersSpellDamageTypeChoice(
  invocation: RuntimeSpellProcedure,
): invocation is SpellDamageTypeChoiceProcedure {
  if (invocation.procedure === "persistentAreaSaveDamage")
    return (
      isOriginAttachedPersistentAreaInvocation(invocation) &&
      invocation.damage.kind === "castingChoice"
    );
  if (invocation.procedure === "spellAttackDamage")
    return invocation.damage.kind === "spellAttackDamageTypeChoice";
  return spellDamageTypeChoiceProcedures.has(invocation.procedure);
}

export function spellDamageTypeChoiceHole(
  invocation: BattleExecutableSpellInvocation<
    | SpellDamageTypeChoiceProcedure
    | Extract<
        RuntimeSpellProcedure,
        { readonly procedure: "chainedSpellAttackDamage" }
      >
  >,
): BattleDamageTypeChoiceHole {
  const protocolId =
    invocation.procedure === "spellHostedWeaponAttack"
      ? `battle:spell:damage-type:${invocation.procedure}:${invocation.componentWeaponObjectId}`
      : `battle:spell:damage-type:${invocation.procedure}`;
  return {
    kind: "damageTypeChoice",
    holeId: holeId(protocolId),
    holeInstanceKey: holeInstanceKey(protocolId),
    label:
      invocation.procedure === "meleeHitRetaliatoryDamage"
        ? "Damage type dealt back to a creature that hits you"
        : "Spell damage type",
    sourceProcedureRef: invocation.sourceProcedureRef,
    choices: spellDamageTypeChoices(invocation),
  };
}

// The damage types the caster picks among at casting.
function spellDamageTypeChoices(
  invocation: Parameters<typeof spellDamageTypeChoiceHole>[0],
): readonly DamageType[] {
  if (invocation.procedure === "persistentAreaSaveDamage")
    return invocation.damage.damageTypeChoices;
  if (invocation.procedure === "meleeHitRetaliatoryDamage")
    return invocation.modes.map(({ damageType }) => damageType);
  return invocation.procedure === "selfTransformationMode"
    ? invocation.naturalWeaponFacts.damage.damageTypeChoices
    : invocation.procedure === "spellAttackDamage"
      ? invocation.damage.kind === "spellAttackDamageTypeChoice"
        ? invocation.damage.damageTypeChoices
        : []
      : invocation.damageTypeChoices;
}

export type SaveGatedConditionChoiceInvocation = Extract<
  RuntimeSpellProcedure,
  { readonly procedure: "saveGatedCondition" }
> & {
  readonly effect: SpellFailedSaveConditionChoiceEffect;
};
export type SpellConditionChoiceInvocation =
  | SaveGatedConditionChoiceInvocation
  | Extract<
      RuntimeSpellProcedure,
      { readonly procedure: "directConditionRemoval" }
    >;

export function saveGatedConditionHasConditionChoice(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "saveGatedCondition" }
  >,
): invocation is SaveGatedConditionChoiceInvocation {
  return invocation.effect.kind === "choice";
}

export function spellInvocationHasConditionChoice(
  invocation: RuntimeSpellProcedure,
): invocation is SpellConditionChoiceInvocation {
  return (
    (invocation.procedure === "saveGatedCondition" &&
      saveGatedConditionHasConditionChoice(invocation)) ||
    invocation.procedure === "directConditionRemoval"
  );
}

export function spellConditionChoices(
  invocation: SpellConditionChoiceInvocation,
): readonly [Condition, ...Condition[]] {
  return invocation.procedure === "saveGatedCondition"
    ? invocation.effect.choices
    : invocation.conditionChoices;
}

export function spellConditionChoiceHole(
  invocation: BattleExecutableSpellInvocation<SpellConditionChoiceInvocation>,
): BattleSpellConditionChoiceHole {
  const protocolId = spellConditionChoiceHoleProtocolId(invocation);
  return {
    kind: "conditionChoice",
    holeId: holeId(protocolId),
    holeInstanceKey: holeInstanceKey(protocolId),
    label: `Spell condition`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    choices: spellConditionChoices(invocation),
  };
}

export function spellConditionChoiceHoleId(
  invocation: SpellConditionChoiceInvocation,
): BattleHoleId {
  return holeId(spellConditionChoiceHoleProtocolId(invocation));
}

function spellConditionChoiceHoleProtocolId(
  invocation: SpellConditionChoiceInvocation,
): string {
  return `battle:spell:condition-choice:${invocation.procedure}`;
}

export function chainedSpellTargetHole(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      { readonly procedure: "chainedSpellAttackDamage" }
    >
  >;
  readonly stepIndex: number;
  readonly targeted: readonly CombatantId[];
}): BattleTargetChoiceHole {
  const protocolId = chainedSpellTargetProtocolId(
    input.invocation,
    input.stepIndex,
  );
  const targeted = new Set(input.targeted);
  const previousTargetId = input.targeted[input.stepIndex - 1];
  const choices = combatantIdsReachableBy(input.state, input.actorId).filter(
    (targetId) =>
      !targeted.has(targetId) &&
      spellTargetHasNonSpatialPrerequisites(
        input.state,
        input.actorId,
        targetId,
        input.invocation,
      ),
  );
  return {
    kind: "targetChoice",
    holeId: holeId(protocolId),
    holeInstanceKey: holeInstanceKey(protocolId),
    label:
      input.stepIndex === 0
        ? `Spell target`
        : `Spell leap target ${input.stepIndex}`,
    requiresTableSpatialFact: true,
    spellTargetSpatialFactRequest: {
      casterId: input.actorId,
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      // Every step's roll turns on the caster's distance. A leap's target only
      // has to be within the leap's range of the previous one, not in this one.
      rangeFeet: input.invocation.rangeFeet,
      visibility: "notSpecifiedByProcedure",
      requiresExactDistance: true,
      requiresEnemyProximityQualification: true,
    },
    ...spellAttackFactRequests(
      input.state,
      input.actorId,
      input.invocation,
      choices,
      { leaps: input.stepIndex > 0 },
    ),
    ...(input.stepIndex === 0
      ? {}
      : previousTargetId === undefined
        ? {}
        : {
            spellLeapTargetSpatialFactRequest: {
              previousTargetId,
              rangeFeet: input.invocation.leapRangeFeet,
            },
          }),
    ...(ongoingFeatureEnemyRelationshipDecisionRequired(
      input.state,
      input.actorId,
      "attackRollAgainstEnemy",
    )
      ? {
          relationshipFactRequest: {
            kind: "attackRollTargetIsEnemy" as const,
            attackerId: input.actorId,
          },
        }
      : {}),
    ...spellDamageTakenReactionRequestsField(input.state, {
      casterId: input.actorId,
      invocation: input.invocation,
      targetIds: choices,
      distanceIsAsked: true,
    }),
    choices,
  };
}

/** The leap's other answer: nobody but the caster is near enough. */
export function noSpellLeapTargetHole(input: {
  readonly actorId: CombatantId;
  readonly invocation: ChainedSpellLeapInvocation;
  readonly stepIndex: number;
  readonly previousTargetId: CombatantId;
}): BattleNoSpellLeapTargetFactsHole {
  const protocolId = noSpellLeapTargetProtocolId(
    input.invocation,
    input.stepIndex,
  );
  return {
    kind: "targetSpatialFacts",
    holeId: holeId(protocolId),
    holeInstanceKey: holeInstanceKey(protocolId),
    label: `Nobody for spell leap ${input.stepIndex}`,
    requiresTableSpatialFact: true,
    noLeapTargetRequest: {
      kind: "noSpellLeapTargetWithinRange",
      casterId: input.actorId,
      previousTargetId: input.previousTargetId,
      sourceProcedureRef: input.invocation.sourceProcedureRef,
      rangeFeet: input.invocation.leapRangeFeet,
    },
  };
}

const NO_SPELL_LEAP_TARGET_HOLE_ID_PREFIX = "battle:spell:chained-no-target:";

function noSpellLeapTargetProtocolId(
  invocation: Pick<ChainedSpellLeapInvocation, "procedure">,
  stepIndex: number,
): string {
  return `${NO_SPELL_LEAP_TARGET_HOLE_ID_PREFIX}${invocation.procedure}:${stepIndex}`;
}

export type NoSpellLeapTargetFill = Extract<
  BattleFill,
  { readonly kind: "targetSpatialFacts" }
>;

export function isNoSpellLeapTargetFill(
  fill: BattleFill,
): fill is NoSpellLeapTargetFill {
  return (
    fill.kind === "targetSpatialFacts" &&
    fill.holeId.startsWith(NO_SPELL_LEAP_TARGET_HOLE_ID_PREFIX)
  );
}

export function chainedSpellAttackRollHole(
  state: BattleState,
  attackerId: CombatantId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      { readonly procedure: "chainedSpellAttackDamage" }
    >
  >,
  stepIndex: number,
  rollMode?: AttackRollMode,
): BattleSpellAttackRollHole {
  const protocolId = chainedSpellAttackRollProtocolId(invocation, stepIndex);
  return {
    kind: "attackRoll",
    holeId: holeId(protocolId),
    holeInstanceKey: holeInstanceKey(protocolId),
    label: `Spell spell attack roll ${stepIndex + 1}`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    attackBonus: invocation.attackBonus,
    ...optionalProperty("rollMode", rollMode),
    ...nonEmptyArrayProperty(
      "ongoingFeatureActivations",
      attackRollOngoingFeatureActivations(state, attackerId, "spellAttack"),
    ),
    ...d20RollModifierHoleField(state.combatants.get(attackerId), {
      kind: "attack_roll",
    }),
    ...attackRollMissToHitReplacementHolePayload(state, attackerId),
  };
}

export function chainedSpellDamageRollHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      { readonly procedure: "chainedSpellAttackDamage" }
    >
  >,
  damageType: DamageType,
  step: { readonly stepIndex: number; readonly critical: boolean },
): BattleSpellDamageRollHole {
  const protocolId = chainedSpellDamageRollProtocolId(
    invocation,
    step.stepIndex,
    step.critical,
  );
  const expr = chainedSpellDamageExpression(
    invocation,
    damageType,
    step.critical,
  );
  return {
    kind: "rolledDice",
    holeId: holeId(protocolId),
    holeInstanceKey: holeInstanceKey(protocolId),
    label: `Spell damage ${step.stepIndex + 1} (${expr})`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    critical: step.critical,
  };
}

export function chainedSpellTargetHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "chainedSpellAttackDamage" }
  >,
  stepIndex: number,
): BattleHoleId {
  return holeId(chainedSpellTargetProtocolId(invocation, stepIndex));
}

export function chainedSpellAttackRollHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "chainedSpellAttackDamage" }
  >,
  stepIndex: number,
): BattleHoleId {
  return holeId(chainedSpellAttackRollProtocolId(invocation, stepIndex));
}

export function chainedSpellDamageRollHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "chainedSpellAttackDamage" }
  >,
  stepIndex: number,
  critical: boolean,
): BattleHoleId {
  return holeId(
    chainedSpellDamageRollProtocolId(invocation, stepIndex, critical),
  );
}

export function chainedSpellTargetProtocolId(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "chainedSpellAttackDamage" }
  >,
  stepIndex: number,
): string {
  return `battle:spell:chained-target:${invocation.procedure}:${stepIndex}`;
}

export function chainedSpellAttackRollProtocolId(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "chainedSpellAttackDamage" }
  >,
  stepIndex: number,
): string {
  return `battle:spell:chained-attack-roll:${invocation.procedure}:${stepIndex}`;
}

export function chainedSpellDamageRollProtocolId(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "chainedSpellAttackDamage" }
  >,
  stepIndex: number,
  critical: boolean,
): string {
  return `battle:spell:chained-damage:${invocation.procedure}:${stepIndex}:${critical ? "critical" : "normal"}`;
}

export function chainedSpellDamageExpression(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "chainedSpellAttackDamage" }
  >,
  damageType: DamageType,
  critical: boolean,
): string {
  const dice = invocation.damage.expr.dice * (critical ? 2 : 1);
  return `${dice}d${invocation.damage.expr.dieSize}${signedModifier(invocation.damage.expr.flat ?? 0)}-${damageType}`;
}

export function chainedSpellLeapTargetAdmission(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      { readonly procedure: "chainedSpellAttackDamage" }
    >
  >,
  previousTargetId: CombatantId | undefined,
  targetId: CombatantId,
  facts: readonly BattleTargetSpatialFact[],
): { readonly cover: DirectTargetCover } | null {
  const leap = chainedSpellLeapFact(
    invocation,
    previousTargetId,
    targetId,
    facts,
  );
  if (leap === undefined) return null;
  const cover = directTargetCover(leap.cover);
  return cover === null ? null : { cover };
}

export function chainedSpellLeapTargetIsLegal(
  ...args: Parameters<typeof chainedSpellLeapTargetAdmission>
): boolean {
  return chainedSpellLeapTargetAdmission(...args) !== null;
}

/** The invocation of a chained Spell Attack whose orb leaps between targets. */
export type ChainedSpellLeapInvocation = BattleExecutableSpellInvocation<
  Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "chainedSpellAttackDamage" }
  >
>;

function chainedSpellLeapFact(
  invocation: ChainedSpellLeapInvocation,
  previousTargetId: CombatantId | undefined,
  targetId: CombatantId,
  facts: readonly BattleTargetSpatialFact[],
):
  | Extract<
      BattleTargetSpatialFact,
      { readonly kind: "spellLeapTargetWithinRange" }
    >
  | undefined {
  if (previousTargetId === undefined || previousTargetId === targetId) {
    return undefined;
  }
  return facts.find(
    (
      fact,
    ): fact is Extract<
      BattleTargetSpatialFact,
      { readonly kind: "spellLeapTargetWithinRange" }
    > =>
      fact.kind === "spellLeapTargetWithinRange" &&
      fact.previousTargetId === previousTargetId &&
      fact.targetId === targetId &&
      fact.sourceProcedureRef === invocation.sourceProcedureRef &&
      fact.rangeFeet === invocation.leapRangeFeet,
  );
}

export function spellDamageTypes(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure:
        | "heldLightHurl"
        | "spellCreatedHeldObjectAttack"
        | "spellAttackSequence"
        | "spatialMeleeSpellAttackProxy"
        | "spellAttackDamage";
    }
  >,
): readonly DamageType[] {
  if (invocation.procedure === "spellAttackDamage") {
    return spellAttackDamagePayloadIsResolved(invocation.damage)
      ? [invocation.damage.damageType]
      : invocation.damage.damageTypeChoices;
  }
  return [invocation.damage.damageType];
}

export function spellDamageHole(
  invocation: RuntimeExecutableDamageSpellProcedure,
  critical = false,
  spellTargetDamageRiders: readonly SpellTargetDamageRider[] = [],
): BattleSpellDamageRollHole {
  const expr = spellDamageExpression(
    invocation,
    critical,
    spellTargetDamageRiders,
  );
  return {
    kind: "rolledDice",
    holeId: spellDamageHoleId(invocation, critical, spellTargetDamageRiders),
    holeInstanceKey: holeInstanceKey(
      `battle:spell:damage-result:${invocation.procedure}:${expr}`,
    ),
    label: `Spell damage (${expr})`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    critical,
    ...nonEmptyArrayProperty(
      "spellTargetDamageRiders",
      spellTargetDamageRiders,
    ),
  };
}

function spellDamageHoleId(
  invocation: RuntimeDamageSpellProcedure,
  critical: boolean,
  spellTargetDamageRiders: readonly SpellTargetDamageRider[],
): BattleHoleId {
  const expr = spellDamageExpression(
    invocation,
    critical,
    spellTargetDamageRiders,
  );
  return holeId(`${spellDamageHoleIdPrefix(invocation)}${expr}`);
}

function spellDamageHoleIdPrefix(
  invocation: Pick<RuntimeDamageSpellProcedure, "procedure">,
): string {
  return `battle:spell:damage-result:${invocation.procedure}:`;
}

/**
 * Whether the hole is one of the spell's damage roll holes, normal or
 * critical, whatever extra damage riders on its hit add: their dice are in
 * the id, and the roll's owner checks the exact hole once it knows them.
 */
export function isSpellDamageHoleIdFor(
  invocation: Pick<RuntimeDamageSpellProcedure, "procedure">,
  id: BattleHoleId,
): boolean {
  return id.startsWith(spellDamageHoleIdPrefix(invocation));
}

export function spellAttackSequencePartDamageHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      { readonly procedure: "spellAttackSequence" }
    >
  >,
  partIndex: number,
  critical = false,
  spellTargetDamageRiders: readonly SpellTargetDamageRider[] = [],
): BattleSpellDamageRollHole {
  const expr = spellDamageExpression(
    invocation,
    critical,
    spellTargetDamageRiders,
  );
  const protocolId = spellAttackSequencePartDamageProtocolId(
    invocation,
    partIndex,
    critical,
  );
  const partName = spellAttackSequencePartName();
  return {
    kind: "rolledDice",
    holeId: holeId(protocolId),
    holeInstanceKey: holeInstanceKey(protocolId),
    label: `Spell ${partName} ${partIndex + 1} damage (${expr})`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    critical,
    ...nonEmptyArrayProperty(
      "spellTargetDamageRiders",
      spellTargetDamageRiders,
    ),
  };
}

export function spellAttackSequencePartDamageHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "spellAttackSequence" }
  >,
  partIndex: number,
  critical: boolean,
): BattleHoleId {
  return holeId(
    spellAttackSequencePartDamageProtocolId(invocation, partIndex, critical),
  );
}

function spellAttackSequencePartDamageProtocolId(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "spellAttackSequence" }
  >,
  partIndex: number,
  critical: boolean,
): string {
  return `battle:spell:attack-sequence-part-damage:${invocation.procedure}:${partIndex}:${critical ? "critical" : "normal"}`;
}

export function spellBurstDamageHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      { readonly procedure: "attackBurstSaveDamage" }
    >
  >,
): BattleSpellDamageRollHole {
  const expr = spellBurstDamageExpression(invocation);
  return {
    kind: "rolledDice",
    holeId: spellBurstDamageHoleId(invocation),
    holeInstanceKey: holeInstanceKey(
      `battle:spell:burst-damage-result:${invocation.procedure}:${expr}`,
    ),
    label: `Spell burst damage (${expr})`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    critical: false,
  };
}

function spellBurstDamageHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "attackBurstSaveDamage" }
  >,
): BattleHoleId {
  const expr = spellBurstDamageExpression(invocation);
  return holeId(
    `battle:spell:burst-damage-result:${invocation.procedure}:${expr}`,
  );
}

export function spellHealingRollHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      { readonly procedure: "directHitPointRestoration" }
    >
  >,
): BattleSpellHealingRollHole {
  const expr = spellHealingExpression(invocation);
  return {
    kind: "rolledDice",
    holeId: spellHealingRollHoleId(invocation),
    holeInstanceKey: holeInstanceKey(
      `battle:spell:healing-result:${invocation.procedure}:${expr}`,
    ),
    label: `Spell healing (${expr})`,
    sourceProcedureRef: invocation.sourceProcedureRef,
  };
}

function spellHealingRollHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "directHitPointRestoration" }
  >,
): BattleHoleId {
  const expr = spellHealingExpression(invocation);
  return holeId(`battle:spell:healing-result:${invocation.procedure}:${expr}`);
}

export function spellScalarBuffRollHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<RuntimeSpellProcedure, { readonly procedure: "scalarBuff" }>
  >,
): BattleSpellHealingRollHole {
  const expr = scalarBuffTemporaryHitPointsExpression(invocation);
  return {
    kind: "rolledDice",
    holeId: spellScalarBuffRollHoleId(invocation),
    holeInstanceKey: holeInstanceKey(
      `battle:spell:scalar-buff-result:${invocation.procedure}:${expr}`,
    ),
    label: `Spell Temporary Hit Points (${expr})`,
    sourceProcedureRef: invocation.sourceProcedureRef,
  };
}

function spellScalarBuffRollHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "scalarBuff" }
  >,
): BattleHoleId {
  const expr = scalarBuffTemporaryHitPointsExpression(invocation);
  return holeId(
    `battle:spell:scalar-buff-result:${invocation.procedure}:${expr}`,
  );
}

export function spellRollModifierSkillChoiceHoleId(
  invocation: RuntimeSpellProcedure,
): BattleHoleId {
  return holeId(`battle:spell:skill-choice:${invocation.procedure}`);
}

export function spellRollModifierSkillChoiceHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<RuntimeSpellProcedure, { readonly procedure: "rollModifier" }>
  >,
  skillFilter: Extract<
    BattleD20RollModifierSkillFilter,
    { readonly kind: "choice" }
  >,
): BattleSpellSkillChoiceHole {
  return {
    kind: "skillChoice",
    holeId: spellRollModifierSkillChoiceHoleId(invocation),
    holeInstanceKey: holeInstanceKey(
      `battle:spell:skill-choice:${invocation.procedure}`,
    ),
    label: `Spell skill`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    choices: skillFilter.options,
  };
}

export function spellRollModifierAbilityChoiceHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "rollModifier" }
  >,
): BattleHoleId {
  return holeId(`battle:spell:ability-choice:${invocation.procedure}`);
}

export function spellRollModifierAbilityChoiceHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<RuntimeSpellProcedure, { readonly procedure: "rollModifier" }>
  >,
): BattleSpellAbilityChoiceHole {
  return {
    kind: "abilityChoice",
    holeId: spellRollModifierAbilityChoiceHoleId(invocation),
    holeInstanceKey: holeInstanceKey(
      `battle:spell:ability-choice:${invocation.procedure}`,
    ),
    label: `Spell ability`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    choices: invocation.abilityChoices ?? [],
  };
}

export function rollModifierUsesTargetAbilityChoices(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "rollModifier" }
  >,
): boolean {
  return (
    invocation.abilityChoices !== null &&
    invocation.abilityChoiceApplication === "perTarget" &&
    invocation.targeting.kind === "targetList" &&
    typeof invocation.targeting.maxTargets === "number" &&
    invocation.targeting.maxTargets > 1
  );
}

export function spellRollModifierTargetAbilityChoicesHoleId(
  invocation: RuntimeSpellProcedure,
): BattleHoleId {
  return holeId(`battle:spell:target-ability-choices:${invocation.procedure}`);
}

export function spellRollModifierTargetAbilityChoicesHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<RuntimeSpellProcedure, { readonly procedure: "rollModifier" }>
  >,
): BattleSpellTargetAbilityChoicesHole {
  return {
    kind: "targetAbilityChoices",
    holeId: spellRollModifierTargetAbilityChoicesHoleId(invocation),
    holeInstanceKey: holeInstanceKey(
      `battle:spell:target-ability-choices:${invocation.procedure}`,
    ),
    label: `Spell abilities by target`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    choices: invocation.abilityChoices ?? [],
  };
}

export function spellAbilityChoiceHoleId(
  invocation: Extract<
    RuntimeSpellProcedure,
    | { readonly procedure: "markedDamageRider"; readonly action: "cast" }
    | { readonly procedure: "saveGatedDamage" }
  >,
): BattleHoleId {
  return holeId(`battle:spell:ability-choice:${invocation.procedure}`);
}

export function spellAbilityChoiceHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      | { readonly procedure: "markedDamageRider"; readonly action: "cast" }
      | { readonly procedure: "saveGatedDamage" }
    >
  >,
): BattleSpellAbilityChoiceHole {
  return {
    kind: "abilityChoice",
    holeId: spellAbilityChoiceHoleId(invocation),
    holeInstanceKey: holeInstanceKey(
      `battle:spell:ability-choice:${invocation.procedure}`,
    ),
    label: `Spell ability`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    choices:
      invocation.procedure === "saveGatedDamage"
        ? (invocation.failedSaveAbilityChoices ?? [])
        : invocation.abilityCheckBehavior.kind === "chosenAbilityDisadvantage"
          ? invocation.abilityCheckBehavior.choices
          : [],
  };
}

export function temporaryAbilityCheckRollModeActiveEffectCountHole(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      { readonly procedure: "temporaryAbilityCheckRollMode" }
    >
  >,
): BattleTemporaryAbilityCheckRollModeActiveEffectCountHole {
  return {
    kind: "temporaryAbilityCheckRollModeActiveEffectCount",
    holeId: MINOR_WONDER_ACTIVE_ONE_MINUTE_EFFECT_COUNT_HOLE_ID,
    holeInstanceKey: MINOR_WONDER_ACTIVE_ONE_MINUTE_EFFECT_COUNT_HOLE_INSTANCE,
    label: `Spell total active 1-minute effects`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    maximumActiveOneMinuteEffects:
      TEMPORARY_ABILITY_CHECK_ROLL_MODE_MAX_ACTIVE_EFFECTS,
    requiresTableSpellEffectCount: true,
  };
}

export function spellSavingThrowOutcomeHoleId(
  invocation: RuntimeSpellProcedure,
): BattleHoleId {
  return holeId(`battle:spell:saving-throw-outcome:${invocation.procedure}`);
}

/**
 * The procedures whose resolver reads what the caster selected for the cast's
 * save (spellSaveSelectionState).
 */
export const SAVE_SELECTION_SPELL_PROCEDURES = [
  "saveGatedDamage",
  "saveGatedCondition",
  "saveGatedConditionImmunity",
  "saveGatedAttackRollAdvantage",
  "saveGatedConditionWithRepeat",
  "saveGatedAreaControl",
  "saveGatedTurnConstraintBundle",
  "saveGatedRolledTurnBehavior",
  "compelledNextTurnBehavior",
  "saveGatedPhantasm",
  "saveGatedShapeShift",
  "persistentAreaSaveCondition",
  "directionalPersistentArea",
] as const satisfies readonly RuntimeSpellProcedure["procedure"][];
export type SaveSelectionSpellProcedure =
  (typeof SAVE_SELECTION_SPELL_PROCEDURES)[number];

type SaveProtectedTargetIds = readonly [] | ReadonlyNonEmptyArray<CombatantId>;

/**
 * What the caster selected for one cast's save: Careful Spell's protected
 * targets (none without Careful Spell), Heightened Spell's target, and the
 * creatures a caster feature protects (Sculpt Spells; none without one). A
 * cast can use several of them.
 */
export type SaveMetamagicSelections = {
  readonly carefulSpellProtectedTargetIds: SaveProtectedTargetIds;
  readonly heightenedSpellTargetId: CombatantId | undefined;
  readonly featureProtectedTargetIds: SaveProtectedTargetIds;
};

/**
 * The creatures that succeed on the cast's save without rolling. One that both
 * Careful Spell and a feature protect is protected once.
 */
export function saveProtectedTargetIds(
  selections: SaveMetamagicSelections,
): readonly CombatantId[] {
  return [
    ...new Set([
      ...selections.carefulSpellProtectedTargetIds,
      ...selections.featureProtectedTargetIds,
    ]),
  ];
}

/** A cast whose caster selected nothing, or a save no selection reaches. */
export const NO_SAVE_METAMAGIC_SELECTIONS: SaveMetamagicSelections = {
  carefulSpellProtectedTargetIds: [],
  heightenedSpellTargetId: undefined,
  featureProtectedTargetIds: [],
};

/** What a cast's save-affecting Metamagic adds to each target's save. */
function saveMetamagicProcedureSources(
  metamagicSelections: SaveMetamagicSelections,
): Pick<
  SavingThrowProcedureSources,
  "rollModes" | "automaticSuccessTargetIds"
> {
  return {
    rollModes: heightenedRollModeProjections(
      metamagicSelections.heightenedSpellTargetId,
    ),
    automaticSuccessTargetIds: saveProtectedTargetIds(metamagicSelections),
  };
}

function spellSaveAutomaticSuccessTargets(
  state: BattleState,
  procedure: RuntimeSpellProcedure["procedure"],
  metamagicTargets: readonly CombatantId[],
): readonly CombatantId[] {
  return procedure === "stagedSaveCondition"
    ? [...state.combatants]
        .filter(([, target]) =>
          stagedSaveConditionTargetAutomaticallySucceeds(state, target),
        )
        .map(([targetId]) => targetId)
    : metamagicTargets;
}

/** The DC of a casting's save, which a magic item may print for its spell. */
function spellSavingThrowDc(
  invocation: Parameters<typeof spellSavingThrowOutcomeHole>[2],
): DcSource {
  return castingSaveDc(
    invocation.spellRuleFacts.castingSource,
    invocation.procedure === "attackBurstSaveDamage"
      ? invocation.burst.dc
      : invocation.procedure === "rollModifier"
        ? (invocation.saveGate?.dc ?? { kind: "caster_spell_save_dc" })
        : invocation.dc,
  );
}

export function spellSavingThrowOutcomeHole(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<
    Extract<
      RuntimeSpellProcedure,
      {
        readonly procedure:
          | "attackBurstSaveDamage"
          | "abilityD20TestRollModeSaveGate"
          | "afterHitSaveGatedCondition"
          | "rollModifier"
          | "creatureSizeIncrease"
          | "creatureSizeDecrease"
          | "controlledVerticalSuspension"
          | "enclosingBarrier"
          | "saveGatedDamage"
          | "saveGatedCondition"
          | "saveGatedConditionImmunity"
          | "saveGatedAttackRollAdvantage"
          | "spellCastInterruptionReaction"
          | "stagedSaveCondition"
          | "saveGatedConditionWithRepeat"
          | "saveGatedAreaControl"
          | "saveGatedTurnConstraintBundle"
          | "saveGatedRolledTurnBehavior"
          | "compelledNextTurnBehavior"
          | "saveGatedCurse"
          | "saveGatedPhantasm"
          | "saveGatedShapeShift"
          | "persistentAreaSaveCondition"
          | "directionalPersistentArea";
      }
    >
  >,
  context: {
    /** The cast's save-affecting Metamagic, which every route states. */
    readonly metamagicSelections: SaveMetamagicSelections;
    readonly relationshipFacts?: readonly BattleSpellTargetListRelationshipFact[];
    /**
     * Complete target evidence for canonical admission, including disposition.
     * Omit it where the save's effect doesn't originate at the caster.
     */
    readonly targetSelection?: SpellSaveTargetSelection | undefined;
    /** Advantage or Disadvantage that only this spell's procedure gives. */
    readonly procedureRollModes?: readonly BattleSavingThrowRollModeProjection[];
    /** The validated command chosen before Command's save. */
    readonly compelledBehaviorOption?: BattleCompelledBehaviorOption;
  },
): BattleSpellSavingThrowOutcomeHole {
  const { relationshipFacts = [] } = context;
  const metamagicSources = saveMetamagicProcedureSources(
    context.metamagicSelections,
  );
  const automaticSuccessTargetIds = spellSaveAutomaticSuccessTargets(
    state,
    invocation.procedure,
    metamagicSources.automaticSuccessTargetIds,
  );
  const holeKey = `battle:spell:saving-throw-outcome:${invocation.procedure}`;
  const ability = spellSavingThrowAbility(invocation);
  const targeting =
    invocation.procedure === "rollModifier"
      ? invocation.targeting
      : spellSavingThrowTargeting(invocation);
  const cover = spellSaveCover({
    state,
    invocation,
    casterId: actorId,
    ability,
    targetSelection: context.targetSelection,
  });
  return {
    kind: "savingThrowOutcome",
    holeId: spellSavingThrowOutcomeHoleId(invocation),
    holeInstanceKey: holeInstanceKey(holeKey),
    label: (() => {
      if (invocation.procedure === "rollModifier") {
        return `Spell Saving Throw outcomes`;
      }
      const targeting = spellSavingThrowTargeting(invocation);
      return targeting.kind === "singleCombatant"
        ? `Spell Saving Throw outcome`
        : targeting.kind === "singleCreatureOrObject"
          ? `Spell Saving Throw outcome`
          : `Spell ${spellAreaTargetingLabel(targeting)} Saving Throw outcomes`;
    })(),
    sourceProcedureRef: invocation.sourceProcedureRef,
    ...(targeting.kind === "singleCombatant" ||
    targeting.kind === "singleCreatureOrObject"
      ? { outcomeTargeting: "singleTarget" as const }
      : targeting.kind === "targetList"
        ? { outcomeTargeting: "targetList" as const }
        : {
            outcomeTargeting: "area" as const,
            areaInput: spellSavingThrowAreaInput(invocation),
            // A target the spell chose was asked about when it was chosen.
            ...spellDamageTakenReactionRequestsField(state, {
              casterId: actorId,
              invocation,
              targetIds: combatantIdsReachableBy(state, actorId),
              distanceIsAsked: false,
            }),
          }),
    ...(ongoingFeatureEnemyRelationshipDecisionRequired(
      state,
      actorId,
      "enemySavingThrow",
    )
      ? {
          relationshipFactRequest: {
            kind: "savingThrowTargetIsEnemy" as const,
            actorId,
          },
        }
      : {}),
    ability,
    dc: saveDcForQuestion(
      state,
      {
        sourceCombatantId: actorId,
        sourceProcedureRef: invocation.sourceProcedureRef,
      },
      spellSavingThrowDc(invocation),
    ),
    areaChoices: [],
    ...savingThrowTargetModifiers(
      state,
      {
        ability,
        against: SPELL_MAGICAL_EFFECT_SOURCE,
        ...spellSaveRollModeContext(
          actorId,
          invocation,
          relationshipFacts,
          context.compelledBehaviorOption,
        ),
        procedureSources: {
          rollModes: [
            ...metamagicSources.rollModes,
            ...(context.procedureRollModes ?? []),
          ],
          automaticSuccessTargetIds,
          bonuses: cover.flatBonuses,
        },
      },
      "everyCombatant",
    ),
    ...cover.fact,
    ...spellFailedSaveConditionsField(invocation),
  };
}

/** The conditions a failed save surely applies (Countercharm's trigger). */
function spellFailedSaveConditionsField(
  invocation: Parameters<typeof spellSavingThrowOutcomeHole>[2],
): { readonly failedSaveConditions?: ReadonlyNonEmptyArray<Condition> } {
  return invocation.procedure === "saveGatedCondition"
    ? nonEmptyArrayProperty(
        "failedSaveConditions",
        fixedFailedSaveConditions(invocation.effect),
      )
    : {};
}

/**
 * The cover facts of a spell's saving throw hole: whether the spell denies the
 * benefit of cover, or which targets keep the cover ruled on their spellTarget
 * fact, with the bonus each ruled degree gives.
 */
function spellSaveCover(input: {
  readonly state: BattleState;
  readonly invocation: Parameters<typeof spellSavingThrowOutcomeHole>[2];
  readonly casterId: CombatantId;
  readonly ability: Ability;
  readonly targetSelection: SpellSaveTargetSelection | undefined;
}): {
  readonly fact: { readonly saveCover?: BattleSpellSaveCover };
  readonly flatBonuses: readonly Extract<
    BattleSavingThrowBonusProjection,
    { readonly kind: "cover" }
  >[];
} {
  if (spellSaveDeniesCoverBenefit(input.invocation)) {
    return { fact: { saveCover: { kind: "denied" } }, flatBonuses: [] };
  }
  const cover = spellTargetSaveCover({
    ruling: savingThrowCoverRuling({ ability: input.ability }),
    state: input.state,
    casterId: input.casterId,
    invocation: input.invocation,
    targetSelection: input.targetSelection,
  });
  const [firstTargetId, ...otherTargetIds] = cover.ruledTargetIds;
  return {
    fact:
      firstTargetId === undefined
        ? {}
        : {
            saveCover: {
              kind: "ruledOnSpellTargets",
              targetIds: [firstTargetId, ...otherTargetIds],
            },
          },
    flatBonuses: cover.flatBonuses,
  };
}

/**
 * Whether the spell gives its targets no benefit from Half Cover or
 * Three-Quarters Cover for this save.
 */
function spellSaveDeniesCoverBenefit(
  invocation: Parameters<typeof spellSavingThrowOutcomeHole>[2],
): boolean {
  return (
    invocation.procedure === "saveGatedDamage" &&
    invocation.saveCoverBenefit === "denied"
  );
}

function spellSavingThrowAreaInput(
  invocation: Parameters<typeof spellSavingThrowOutcomeHole>[2],
): BattleSpellAreaInputRequest {
  const areaMembership = (): BattleSpellAreaInputRequest => ({
    kind: "areaMembership",
  });
  return Match.value(invocation).pipe(
    Match.discriminatorsExhaustive("procedure")({
      saveGatedDamage: (damage) =>
        damage.postSaveAreaEffect === undefined
          ? areaMembership()
          : Match.value(damage.postSaveAreaEffect).pipe(
              Match.discriminatorsExhaustive("kind")({
                areaObjectIgnition: () => ({
                  kind: "pointOriginSphereSaveDamageArea" as const,
                }),
                areaDifficultTerrain: areaMembership,
                areaObjectDamage: () => ({
                  kind: "pointOriginSphereObjectDamageArea" as const,
                }),
                selfOriginCubePush: () => ({
                  kind: "selfOriginCubePushArea" as const,
                }),
              }),
            ),
      saveGatedAttackRollAdvantage: (advantage) =>
        advantage.effect.kind === "saveGatedTargetProjection"
          ? { kind: "saveGatedTargetProjectionArea" as const }
          : areaMembership(),
      saveGatedAreaControl: () => ({
        kind: "saveGatedAreaControlArea" as const,
      }),
      saveGatedTurnConstraintBundle: () => ({
        kind: "saveGatedTurnConstraintBundleArea" as const,
      }),
      persistentAreaSaveCondition: () => ({
        kind: "persistentAreaSaveConditionArea" as const,
      }),
      directionalPersistentArea: () => ({
        kind: "directionalPersistentAreaArea" as const,
      }),
      stagedSaveCondition: () => ({
        kind: "stagedConditionAreaMembership" as const,
      }),
      attackBurstSaveDamage: areaMembership,
      abilityD20TestRollModeSaveGate: areaMembership,
      afterHitSaveGatedCondition: areaMembership,
      rollModifier: areaMembership,
      creatureSizeIncrease: areaMembership,
      creatureSizeDecrease: areaMembership,
      controlledVerticalSuspension: areaMembership,
      enclosingBarrier: areaMembership,
      saveGatedCondition: areaMembership,
      saveGatedConditionImmunity: areaMembership,
      spellCastInterruptionReaction: areaMembership,
      saveGatedConditionWithRepeat: areaMembership,
      saveGatedRolledTurnBehavior: areaMembership,
      compelledNextTurnBehavior: areaMembership,
      saveGatedCurse: areaMembership,
      saveGatedPhantasm: areaMembership,
      saveGatedShapeShift: areaMembership,
    }),
  );
}

function fixedFailedSaveConditions(
  effect: SaveGatedConditionSpellEffect,
): readonly Condition[] {
  // The caster names a choice's condition after the save.
  return effect.kind === "choice" ? [] : [effect.condition];
}

/** The named conditions this particular save avoids, before any later save. */
function spellSaveAvoidedConditions(
  invocation: Parameters<typeof spellSavingThrowOutcomeHole>[2],
  command: BattleCompelledBehaviorOption | undefined,
): readonly Condition[] {
  return Match.value(invocation).pipe(
    Match.discriminatorsExhaustive("procedure")({
      attackBurstSaveDamage: () => [],
      abilityD20TestRollModeSaveGate: () => [],
      afterHitSaveGatedCondition: ({ effect }) =>
        fixedFailedSaveConditions(effect),
      rollModifier: () => [],
      creatureSizeIncrease: () => [],
      creatureSizeDecrease: () => [],
      controlledVerticalSuspension: () => [],
      enclosingBarrier: () => [],
      saveGatedDamage: ({ failedSaveConditionEffects }) =>
        failedSaveConditionEffects.flatMap(fixedFailedSaveConditions),
      saveGatedCondition: ({ effect }) => fixedFailedSaveConditions(effect),
      saveGatedConditionImmunity: () => [],
      saveGatedAttackRollAdvantage: () => [],
      spellCastInterruptionReaction: () => [],
      stagedSaveCondition: () => [
        STAGED_SAVE_CONDITION_AUTHORED_FACTS.phase.failureEffects.condition
          .condition,
      ],
      saveGatedConditionWithRepeat: () => [
        SAVE_GATED_CONDITION_WITH_REPEAT_AUTHORED_FACTS.phase.failureEffects
          .prone.condition,
        SAVE_GATED_CONDITION_WITH_REPEAT_AUTHORED_FACTS.phase.failureEffects
          .incapacitated.condition,
      ],
      // SRD spells.md:3255: while Charmed by the pattern, also Incapacitated.
      saveGatedAreaControl: () => ["charmed", "incapacitated"] as const,
      saveGatedTurnConstraintBundle: () => [],
      saveGatedRolledTurnBehavior: () => [],
      compelledNextTurnBehavior: () =>
        command === "grovel" ? (["prone"] as const) : [],
      saveGatedCurse: () => [],
      saveGatedPhantasm: () => [],
      saveGatedShapeShift: () => [],
      persistentAreaSaveCondition: () => ["prone"] as const,
      directionalPersistentArea: () => [],
    }),
  );
}

// Condition avoidance and the spell's own roll rule are independent sources.
function spellSaveRollModeContext(
  actorId: CombatantId,
  invocation: Parameters<typeof spellSavingThrowOutcomeHole>[2],
  relationshipFacts: readonly BattleSpellTargetListRelationshipFact[],
  command: BattleCompelledBehaviorOption | undefined,
): Omit<SavingThrowContext, "ability" | "against" | "procedureSources"> {
  return {
    ...nonEmptyArrayProperty(
      "avoidsConditions",
      spellSaveAvoidedConditions(invocation, command),
    ),
    ...(invocation.procedure === "saveGatedCondition" ||
    invocation.procedure === "saveGatedDamage"
      ? { spellSaveRollModeRule: { actorId, invocation, relationshipFacts } }
      : {}),
  };
}

function heightenedRollModeProjections(
  heightenedSpellTargetId: CombatantId | undefined,
): readonly BattleSavingThrowRollModeProjection[] {
  return heightenedSpellTargetId === undefined
    ? []
    : [{ targetId: heightenedSpellTargetId, rollMode: "disadvantage" }];
}

export function carefulSpellProtectedTargetsHoleId(invocation: {
  readonly procedure: RuntimeSpellProcedure["procedure"];
}): BattleHoleId {
  return holeId(
    `battle:spell:careful-spell:protected-targets:${invocation.procedure}`,
  );
}

export function carefulSpellProtectedTargetsHole(
  state: BattleState,
  actorId: CombatantId,
  invocation: CarefulSpellProcedureFacts,
): BattleSpellTargetListHole {
  const maxProtectedTargets = Math.max(
    1,
    Number(invocation.spellRuleFacts.castingSource.abilityModifier),
  );
  return {
    kind: "spellTargetList",
    holeId: carefulSpellProtectedTargetsHoleId(invocation),
    holeInstanceKey: holeInstanceKey(
      `battle:spell:careful-spell:protected-targets:${invocation.procedure}`,
    ),
    label: `Spell Careful Spell protected targets`,
    sourceProcedureRef: invocation.sourceProcedureRef,
    minTargets: 1,
    maxTargets: maxProtectedTargets,
    spatialTargeting: { kind: "individualTargets" },
    choices: creaturesTheSpellCanAffect(state, actorId),
    requiresTableSpatialFact: true,
  };
}

const HEIGHTENED_SPELL_TARGET_CHOICE_HOLE_ID_PREFIX =
  "battle:spell:heightened-spell:target:";

export function heightenedSpellTargetChoiceHoleId(
  sourceProcedureRef: BattleProcedureExecutionRef,
): BattleHoleId {
  return holeId(
    `${HEIGHTENED_SPELL_TARGET_CHOICE_HOLE_ID_PREFIX}${sourceProcedureRef}`,
  );
}

export function isHeightenedSpellTargetChoiceHoleId(
  candidate: BattleHoleId,
): boolean {
  return candidate.startsWith(HEIGHTENED_SPELL_TARGET_CHOICE_HOLE_ID_PREFIX);
}

export function heightenedSpellTargetChoiceHole(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<RuntimeSpellProcedure>,
): BattleTargetChoiceHole {
  return {
    kind: "targetChoice",
    holeId: heightenedSpellTargetChoiceHoleId(invocation.sourceProcedureRef),
    holeInstanceKey: holeInstanceKey(
      `${HEIGHTENED_SPELL_TARGET_CHOICE_HOLE_ID_PREFIX}${invocation.sourceProcedureRef}`,
    ),
    label: `Spell Heightened Spell target`,
    procedureRef: invocation.sourceProcedureRef,
    choices: creaturesTheSpellCanAffect(state, actorId),
  };
}

export function spellSavingThrowAbility(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure:
        | "attackBurstSaveDamage"
        | "abilityD20TestRollModeSaveGate"
        | "afterHitSaveGatedCondition"
        | "rollModifier"
        | "saveGatedDamage"
        | "creatureSizeIncrease"
        | "creatureSizeDecrease"
        | "controlledVerticalSuspension"
        | "enclosingBarrier"
        | "saveGatedCondition"
        | "saveGatedConditionImmunity"
        | "saveGatedAttackRollAdvantage"
        | "spellCastInterruptionReaction"
        | "stagedSaveCondition"
        | "saveGatedConditionWithRepeat"
        | "saveGatedAreaControl"
        | "compelledNextTurnBehavior"
        | "saveGatedCurse"
        | "saveGatedPhantasm"
        | "saveGatedShapeShift"
        | "persistentAreaSaveCondition"
        | "directionalPersistentArea"
        | "saveGatedTurnConstraintBundle"
        | "saveGatedRolledTurnBehavior";
    }
  >,
): Ability {
  if (invocation.procedure === "attackBurstSaveDamage") {
    return invocation.burst.ability;
  }
  if (invocation.procedure === "rollModifier") {
    return invocation.saveGate?.ability ?? "cha";
  }
  return invocation.ability;
}

/** Whom a spell's Saving Throws are asked of. */
export type SpellSavingThrowTargeting =
  | SpellTargeting
  | SpellAnyNumberOfTargetsTargeting;

export function spellSavingThrowTargeting(
  invocation: Extract<
    RuntimeSpellProcedure,
    {
      readonly procedure:
        | "attackBurstSaveDamage"
        | "abilityD20TestRollModeSaveGate"
        | "afterHitSaveGatedCondition"
        | "saveGatedDamage"
        | "creatureSizeIncrease"
        | "creatureSizeDecrease"
        | "controlledVerticalSuspension"
        | "enclosingBarrier"
        | "saveGatedCondition"
        | "saveGatedConditionImmunity"
        | "saveGatedAttackRollAdvantage"
        | "spellCastInterruptionReaction"
        | "stagedSaveCondition"
        | "saveGatedConditionWithRepeat"
        | "saveGatedAreaControl"
        | "compelledNextTurnBehavior"
        | "saveGatedCurse"
        | "saveGatedPhantasm"
        | "saveGatedShapeShift"
        | "persistentAreaSaveCondition"
        | "directionalPersistentArea"
        | "saveGatedTurnConstraintBundle"
        | "saveGatedRolledTurnBehavior";
    }
  >,
): SpellSavingThrowTargeting {
  return invocation.procedure === "spellCastInterruptionReaction"
    ? { kind: "singleCombatant" }
    : invocation.procedure === "attackBurstSaveDamage"
      ? invocation.burst.targeting
      : invocation.targeting;
}

export function spellAreaTargetingLabel(
  targeting: Exclude<
    SpellSavingThrowTargeting,
    { readonly kind: "singleCombatant" | "singleCreatureOrObject" }
  >,
): string {
  return Match.value(targeting).pipe(
    Match.when({ kind: "pointOriginSphere" }, () => "point-origin Sphere"),
    Match.when(
      { kind: "pointOrObjectOriginSphere" },
      () => "point- or object-origin Sphere",
    ),
    Match.when(
      { kind: "pointOriginSphereDiameter" },
      () => "point-origin Sphere",
    ),
    Match.when(
      { kind: "pointOriginCubeExcludingCaster" },
      () => "point-origin Cube",
    ),
    Match.when({ kind: "pointOriginCube" }, () => "point-origin Cube"),
    Match.when(
      { kind: "pointOriginGroundSquare" },
      () => "point-origin ground square",
    ),
    Match.when({ kind: "pointOriginWall" }, () => "point-origin wall"),
    Match.when(
      { kind: "pointOriginDeflectingWall" },
      () => "point-origin deflecting wall",
    ),
    Match.when({ kind: "selfOriginCube" }, () => "self-origin Cube"),
    Match.when({ kind: "selfOriginCone" }, () => "self-origin Cone"),
    Match.when({ kind: "selfOriginLine" }, () => "self-origin Line"),
    Match.when({ kind: "selfOriginEmanation" }, () => "self-origin Emanation"),
    Match.when(
      { kind: "unoccupiedSpaceOriginEmanation" },
      () => "unoccupied-space-origin Emanation",
    ),
    Match.when(
      { kind: "primaryTargetOriginEmanation" },
      () => "primary-target-origin Emanation",
    ),
    Match.when({ kind: "pointOriginCylinder" }, () => "point-origin Cylinder"),
    Match.when(
      { kind: "creatureTypeWardedCylinder" },
      () => "point-origin Cylinder",
    ),
    Match.when({ kind: "visibleSpotCube" }, () => "visible-spot Cube"),
    Match.when({ kind: "targetList" }, () => "target-list"),
    Match.exhaustive,
  );
}

/**
 * Why a spell damage roll fill names options its owner doesn't check: a spell
 * attack's owner checks its Empowered Spell reroll and ability modifiers;
 * Spiritual Weapon's offers no reroll, and its owner checks the ability
 * modifiers; any other spell's damage roll checked here offers neither.
 */
function spellDamageRollOwnerOptionsIssue(
  fill: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  invocation: RuntimeDamageSpellProcedure,
): string | null {
  if (invocation.procedure === "spellAttackDamage") return null;
  if (invocation.procedure === "spatialMeleeSpellAttackProxy") {
    return spellDamageRerollUnsupportedIssue(fill);
  }
  const spellDamageRollOptionsIssue =
    spellDamageRollOptionsUnsupportedIssue(fill);
  /* v8 ignore start -- @preserve -- Malformed spell-damage fill: non-attack damage discovery never offers the Empowered Spell reroll, and an owner that offers ability modifiers consumes that field before this shared check, so any reported choice issue contradicts the discovered hole. */
  if (spellDamageRollOptionsIssue !== null) {
    return spellDamageRollOptionsIssue;
  }
  /* v8 ignore stop -- @preserve */
  return null;
}

export function validateSpellDamageFill(
  fill: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  invocation: RuntimeDamageSpellProcedure,
  critical: boolean,
  spellTargetDamageRiders: readonly SpellTargetDamageRider[] = [],
): string | null {
  const attackDamageChoiceIssue = attackDamageChoiceUnsupportedIssue(fill);
  if (attackDamageChoiceIssue !== null) {
    return attackDamageChoiceIssue;
  }
  const spellDamageRollOptionsIssue = spellDamageRollOwnerOptionsIssue(
    fill,
    invocation,
  );
  if (spellDamageRollOptionsIssue !== null) {
    return spellDamageRollOptionsIssue;
  }
  /* v8 ignore start -- @preserve -- Malformed spell-damage fill: the rolled-dice fill is keyed by the exact normal or critical damage hole discovered for this invocation. */
  if (
    fill.holeId !==
    spellDamageHoleId(invocation, critical, spellTargetDamageRiders)
  ) {
    return critical
      ? "Critical hit spell damage must use the critical spell damage hole."
      : "Spell damage must use the selected action-time spell act damage hole.";
  }
  /* v8 ignore stop -- @preserve */
  const usesComponentDamageGroups =
    spellTargetDamageRiders.length > 0 ||
    (invocation.procedure === "saveGatedDamage" &&
      invocation.additionalDamageComponents.length > 0);
  if (usesComponentDamageGroups) {
    const spellDamageRerollIssue = spellDamageRerollUnsupportedIssue(fill);
    /* v8 ignore start -- @preserve -- Malformed component-damage fill: component discovery does not offer whole-roll spell rerolls, so a reroll choice cannot accompany this hole. */
    if (spellDamageRerollIssue !== null) {
      return spellDamageRerollIssue;
    }
    /* v8 ignore stop -- @preserve */
    const components = spellDamageComponents(
      invocation,
      critical,
      spellTargetDamageRiders,
    );
    /* v8 ignore start -- @preserve -- Malformed component-damage fill: discovery publishes one rolled-dice group per computed damage component. */
    if (fill.value.length !== components.length) {
      return "filled spell damage groups do not match current spell damage";
    }
    /* v8 ignore stop -- @preserve */
    for (const [index, component] of components.entries()) {
      const group = fill.value[index];
      /* v8 ignore start -- @preserve -- Malformed sparse raw fill: JSON-authored rolled-dice groups are dense, and the preceding cardinality check fixes the index range. */
      if (group === undefined) {
        return "filled spell damage groups do not match current spell damage";
      }
      /* v8 ignore stop -- @preserve */
      if (index === 0 && hasMaxDieAdditionalDiceLimit(invocation)) {
        const validation = validateMaxDieAdditionalDiceFill(
          { ...fill, value: [group] },
          invocation,
          critical,
        );
        /* v8 ignore start -- @preserve -- Malformed max-die component: the rolled group must satisfy the die expression and the discovered additional-die sequence. */
        if (validation !== null) {
          return validation;
        }
        /* v8 ignore stop -- @preserve */
      } else {
        const validation = validateRolledDiceForDiceExpr(
          [group],
          component.expr,
        );
        /* v8 ignore start -- @preserve -- Malformed component roll: each discovered component fixes the count and size of its submitted dice. */
        if (validation !== null) {
          return validation.reason;
        }
        /* v8 ignore stop -- @preserve */
      }
    }
    return null;
  }
  const explodingError = hasMaxDieAdditionalDiceLimit(invocation)
    ? validateMaxDieAdditionalDiceFill(fill, invocation, critical)
    : null;
  if (explodingError !== null) {
    return explodingError;
  }
  if (
    invocation.procedure === "spellAttackDamage" &&
    invocation.damage.kind === "selectedSpellAttackDamage"
  ) {
    return null;
  }
  const damage = runtimeSpellPrimaryDamage(invocation);
  const validation = validateRolledDiceForDiceExpr(fill.value, {
    dice:
      damage.expr.dice *
      (invocation.procedure === "repeatedDamageAllocation"
        ? invocation.targeting.repeatedEffectCount
        : 1) *
      (critical ? 2 : 1),
    dieSize: damage.expr.dieSize,
  });
  return validation?.reason ?? null;
}

function validateMaxDieAdditionalDiceFill(
  fill: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  invocation: SpellAttackDamageInvocationWithMaxDieAdditionalDiceLimit,
  critical: boolean,
): string | null {
  const baseDice = invocation.damage.expr.dice * (critical ? 2 : 1);
  const rolledResults = fill.value.flatMap((group: RolledDiceGroup): number[] =>
    group.results.map((result: DieRollResult): number => Number(result)),
  );
  const rolledDiceCount = rolledResults.length;
  const additionalDice = rolledDiceCount - baseDice;
  /* v8 ignore start -- @preserve -- Malformed max-die fill: discovery always requests at least the spell's fixed base dice. */
  if (additionalDice < 0) {
    return "filled dice count is below the spell's base damage dice";
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed max-die fill: discovery caps submitted additional dice at the invocation's typed spellcasting limit. */
  if (additionalDice > invocation.damage.maxDieAdditionalDiceLimit) {
    return "filled additional max-die damage dice exceed this caster's spellcasting ability modifier.";
  }
  /* v8 ignore stop -- @preserve */
  const validation = validateRolledDiceForDiceExpr(fill.value, {
    dice: rolledDiceCount,
    dieSize: invocation.damage.expr.dieSize,
  });
  /* v8 ignore start -- @preserve -- Malformed max-die fill: every submitted result is parsed against the spell's fixed die size before resolution. */
  if (validation !== null) {
    return validation.reason;
  }
  /* v8 ignore stop -- @preserve */
  const authorizationError = validateMaxDieAdditionalDiceSequence(
    rolledResults,
    baseDice,
    invocation.damage.expr.dieSize,
    additionalDice,
  );
  /* v8 ignore start -- @preserve -- Malformed exploding-die sequence: each additional die is admitted only after an earlier maximum result authorizes it. */
  if (authorizationError !== null) {
    return authorizationError;
  }
  /* v8 ignore stop -- @preserve */
  return null;
}

function hasMaxDieAdditionalDiceLimit(
  invocation: RuntimeDamageSpellProcedure,
): invocation is SpellAttackDamageInvocationWithMaxDieAdditionalDiceLimit {
  return (
    invocation.procedure === "spellAttackDamage" &&
    invocation.damage.kind === "selectedSpellAttackDamage"
  );
}

function validateMaxDieAdditionalDiceSequence(
  rolledResults: readonly number[],
  baseDice: number,
  dieSize: number,
  additionalDice: number,
): string | null {
  for (
    let additionalDieIndex = 0;
    additionalDieIndex < additionalDice;
    additionalDieIndex += 1
  ) {
    const currentRollIndex = baseDice + additionalDieIndex;
    const priorMaxDieResults = rolledResults
      .slice(0, currentRollIndex)
      .filter((result): boolean => result === dieSize).length;
    if (additionalDieIndex >= priorMaxDieResults) {
      return "filled additional max-die damage dice require a rolled maximum on a prior spell damage die.";
    }
  }
  return null;
}

/* v8 ignore start -- @preserve -- Malformed rolled-dice validator: discovery fixes the sequence part, critical-hole identity, damage groups, and die expressions; supported damage execution is measured after this boundary. */
export function validateSpellAttackSequencePartDamageFill(
  fill: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "spellAttackSequence" }
  >,
  partIndex: number,
  critical: boolean,
  spellTargetDamageRiders: readonly SpellTargetDamageRider[] = [],
): string | null {
  const attackDamageChoiceIssue = attackDamageChoiceUnsupportedIssue(fill);
  if (attackDamageChoiceIssue !== null) {
    return attackDamageChoiceIssue;
  }
  const spellDamageRollOptionsIssue =
    spellDamageRollOptionsUnsupportedIssue(fill);
  if (spellDamageRollOptionsIssue !== null) {
    return spellDamageRollOptionsIssue;
  }
  if (
    fill.holeId !==
    spellAttackSequencePartDamageHoleId(invocation, partIndex, critical)
  ) {
    return critical
      ? "Critical hit spell attack sequence damage must use the critical damage hole."
      : "Spell attack sequence damage must use the selected damage hole.";
  }
  if (spellTargetDamageRiders.length > 0) {
    const components = spellDamageComponents(
      invocation,
      critical,
      spellTargetDamageRiders,
    );
    if (fill.value.length !== components.length) {
      return "filled spell damage groups do not match current spell damage";
    }
    for (const [index, component] of components.entries()) {
      const group = fill.value[index];
      if (group === undefined) {
        return "filled spell damage groups do not match current spell damage";
      }
      const validation = validateRolledDiceForDiceExpr([group], component.expr);
      if (validation !== null) {
        return validation.reason;
      }
    }
    return null;
  }
  const validation = validateRolledDiceForDiceExpr(fill.value, {
    dice: invocation.damage.expr.dice * (critical ? 2 : 1),
    dieSize: invocation.damage.expr.dieSize,
  });
  return validation?.reason ?? null;
}
/* v8 ignore stop -- @preserve */

export function validateSpellHealingFill(
  fill: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "directHitPointRestoration" }
  >,
): string | null {
  if (fill.holeId !== spellHealingRollHoleId(invocation)) {
    return "Spell healing must use the selected spell act healing hole.";
  }
  return validateRolledDiceFillForDiceExpr(fill, {
    dice: invocation.healing.expr.dice,
    dieSize: invocation.healing.expr.dieSize,
  });
}

/* v8 ignore start -- @preserve -- Malformed scalar-buff fill: temporary-Hit-Point discovery fixes the eligible effect kind, rolled-dice hole, and dice expression. */
export function validateScalarBuffTemporaryHitPointsFill(
  fill: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "scalarBuff" }
  >,
): string | null {
  if (invocation.effect.kind !== "temporaryHitPoints") {
    return "Scalar buff dice are only valid for Temporary Hit Points effects.";
  }
  if (fill.holeId !== spellScalarBuffRollHoleId(invocation)) {
    return "Temporary Hit Points must use the selected scalar buff spell hole.";
  }
  return validateRolledDiceFillForDiceExpr(fill, {
    dice: invocation.effect.amount.expr.dice,
    dieSize: invocation.effect.amount.expr.dieSize,
  });
}
/* v8 ignore stop -- @preserve */

export function validateSpellBurstDamageFill(
  fill: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "attackBurstSaveDamage" }
  >,
): string | null {
  if (fill.holeId !== spellBurstDamageHoleId(invocation)) {
    return "attack-burst damage burst damage must use the burst damage hole.";
  }
  return validateRolledDiceFillForDiceExpr(fill, {
    dice: invocation.burst.damage.expr.dice,
    dieSize: invocation.burst.damage.expr.dieSize,
  });
}

export const ALLOCATED_SPELL_DAMAGE_CHOICE_REJECTION_PRIORITY = [
  {
    field: "attackDamageDieFloorChoice",
    message:
      ATTACK_DAMAGE_DIE_FLOOR_CHOICE_UNSUPPORTED_DAMAGE_ROLL_OWNER_MESSAGE,
  },
  {
    field: "attackDamageAbilityModifierChoice",
    message:
      ATTACK_DAMAGE_ABILITY_MODIFIER_CHOICE_UNSUPPORTED_DAMAGE_ROLL_OWNER_MESSAGE,
  },
  {
    field: "spellDamageReroll",
    message: EMPOWERED_SPELL_REROLL_UNSUPPORTED_DAMAGE_ROLL_OWNER_MESSAGE,
  },
] as const satisfies readonly {
  readonly field: keyof Extract<BattleFill, { readonly kind: "rolledDice" }>;
  readonly message: string;
}[];

export function validatePreparedSlotSpellDamageGroups(
  fill: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  request: BattleAllocatedSpellDamageRollHole["allocatedDamageDice"],
): string | null {
  const unsupportedChoice =
    ALLOCATED_SPELL_DAMAGE_CHOICE_REJECTION_PRIORITY.find(
      ({ field }) => fill[field] !== undefined,
    );
  /* v8 ignore start -- @preserve -- Malformed repeated-damage fill: allocation discovery offers neither attack-only damage choices nor whole-roll spell rerolls. */
  if (unsupportedChoice !== undefined) {
    return unsupportedChoice.message;
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed repeated-damage fill: discovery publishes exactly one damage group for each admitted target allocation. */
  if (fill.value.length !== request.groups.length) {
    return "Repeated spell damage dice groups must match the target allocation entries.";
  }
  /* v8 ignore stop -- @preserve */
  const mismatched = request.groups.find(
    (group, index) => fill.value[index]?.results.length !== group.dice,
  );
  /* v8 ignore start -- @preserve -- Malformed repeated-damage group: each allocation count fixes the number of dice in its corresponding dense group. */
  return mismatched === undefined
    ? null
    : "Each repeated spell damage dice group must match that target's allocated effect count.";
  /* v8 ignore stop -- @preserve */
}

export function allocatedSpellDamageDice(
  allocations: readonly BattleSpellTargetAllocation[],
  damage: Pick<DiceExpr, "dieSize">,
): BattleAllocatedSpellDamageRollHole["allocatedDamageDice"] {
  return {
    groups: allocations.map(({ targetId, count }) => ({
      targetId,
      dice: count,
      dieSize: damage.dieSize,
    })),
  };
}

function attackDamageChoiceUnsupportedIssue(
  fill: Extract<BattleFill, { readonly kind: "rolledDice" }>,
): string | null {
  const attackDamageDieFloorChoiceIssue =
    attackDamageDieFloorChoiceUnsupportedIssue(fill);
  if (attackDamageDieFloorChoiceIssue !== null) {
    return attackDamageDieFloorChoiceIssue;
  }
  return attackDamageAbilityModifierChoiceUnsupportedIssue(fill);
}

type ResolvedSpellDamageContext = {
  readonly concentrationSavingThrow?:
    | Extract<BattleFill, { readonly kind: "concentrationSavingThrow" }>
    | undefined;
  readonly linkedDefenseResistanceDamageShareConcentrationSavingThrows?:
    | readonly Extract<
        BattleFill,
        { readonly kind: "concentrationSavingThrow" }
      >[]
    | undefined;
  readonly saveGatedConditionDamageRepeatSave: SaveGatedConditionDamageRepeatSaveContext;
  readonly damageDisposition?: BattleAttackDamageDisposition | undefined;
  readonly sharedDamageDispositions?: SharedDamageDispositions;
  readonly damageSourceId?: CombatantId | undefined;
  readonly spatialFacts: readonly BattleTargetSpatialFact[];
  readonly relationshipDecisions?: BattleDamageRelationshipDecisions;
  readonly hitPointMaximumDecrease?: HitPointMaximumDecrease | undefined;
};

type SpellDamageContext = ResolvedSpellDamageContext & {
  readonly saveDamageResult?: SaveDamageResult | undefined;
  readonly spellTargetDamageRiders?:
    | readonly SpellTargetDamageRider[]
    | undefined;
  /** The target's curse damage, read apart from a roll without a hit. */
  readonly curseDamage?: readonly SpellCurseDamage[] | undefined;
  readonly spellDamageReductionRoll?:
    | Extract<BattleFill, { readonly kind: "rolledDice" }>
    | undefined;
  readonly spellDamageReductionRollHoleForReduction?:
    | Parameters<typeof applyAvailableSpellDamageReduction>[3]
    | undefined;
  readonly sourceDamageRollPenaltyRoll?:
    | Extract<BattleFill, { readonly kind: "rolledDice" }>
    | undefined;
  readonly sourcePenaltyDamageByType?:
    | ReadonlyMap<DamageType, number>
    | undefined;
};

/**
 * A spell's damage to one target, or the die still to ask for it, or why a die
 * is refused. A missing die is a question, never no damage.
 */
export type SpellDamageApplicationResult =
  | {
      readonly tag: "ok";
      readonly application: Parameters<typeof applyBattleHitPointDamage>[0];
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>;
    }
  | { readonly tag: "invalid"; readonly message: string }
  | { readonly tag: "noTarget" };

type ResolvedSpellDamage = DamageTaken & {
  readonly targetId: BattleCreatureState["combatantId"];
  readonly spellDamageReductionConsumption: SpellDamageReductionConsumption;
};

export function applyResolvedSpellDamage(
  state: BattleState,
  resolved: ResolvedSpellDamage,
  critical: boolean,
  context: ResolvedSpellDamageContext,
): BattleState {
  return applyBattleHitPointDamage(
    resolvedSpellDamageApplication(state, resolved, critical, context),
  );
}

export function resolvedSpellDamageApplication(
  state: BattleState,
  resolved: ResolvedSpellDamage,
  critical: boolean,
  context: ResolvedSpellDamageContext,
): Parameters<typeof applyBattleHitPointDamage>[0] {
  const {
    concentrationSavingThrow,
    linkedDefenseResistanceDamageShareConcentrationSavingThrows,
    saveGatedConditionDamageRepeatSave,
    damageDisposition = { kind: "ordinaryDamage" },
    sharedDamageDispositions,
    damageSourceId,
    spatialFacts,
    relationshipDecisions,
    hitPointMaximumDecrease,
  } = context;
  const liveTarget = state.combatants.get(resolved.targetId);
  if (liveTarget == null) {
    throw new Error(
      "A resolved spell damage target must remain in the battle state during application.",
    );
  }
  const target = applySpellDamageReductionConsumption(
    liveTarget,
    resolved.spellDamageReductionConsumption,
  );
  return {
    state,
    target,
    damageAmount: resolved.damageAmount,
    damageTypes: resolved.damageTypes,
    ...optionalProperty(
      "hitPointMaximumDecrease",
      hitPointMaximumDecrease && {
        floor: hitPointMaximumDecrease.floor,
        damageTaken: resolved.damageAmount,
      },
    ),
    deathFailuresAtZeroHp: critical ? 2 : 1,
    damageDisposition,
    ...optionalProperty("sharedDamageDispositions", sharedDamageDispositions),
    damageSourceId,
    spatialFacts,
    ...optionalProperty("relationshipDecisions", relationshipDecisions),
    concentrationSavingThrow,
    ...optionalProperty(
      "linkedDefenseResistanceDamageShareConcentrationSavingThrows",
      linkedDefenseResistanceDamageShareConcentrationSavingThrows,
    ),
    saveGatedConditionDamageRepeatSave,
  };
}

export function applyLinkedSpellSelfHealing(
  state: BattleState,
  healing: { readonly casterId: CombatantId; readonly dealtDamage: number },
): BattleState {
  const caster = state.combatants.get(healing.casterId);
  if (caster === undefined) return state;
  const healed = applySpellHpHealing(
    state,
    caster,
    Math.floor(healing.dealtDamage / 2),
  );
  return healed === caster
    ? state
    : {
        ...state,
        combatants: new Map(state.combatants).set(healing.casterId, healed),
      };
}

export function applySpellDamage(
  state: BattleState,
  targetId: CombatantId,
  invocation: RuntimeDamageSpellProcedure,
  damageRoll: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  critical: boolean,
  context: SpellDamageContext,
): BattleState {
  const application = spellDamageApplication(
    state,
    targetId,
    invocation,
    damageRoll,
    critical,
    context,
  );
  if (application.tag === "needsHoles" || application.tag === "invalid")
    throw new Error(`Spell damage is not ready: ${application.tag}.`);
  return application.tag === "ok"
    ? applyBattleHitPointDamage(application.application)
    : state;
}

/** The spell's damage after a penalty on its caster's damage rolls. */
function sourcePenalizedSpellDamage(
  state: BattleState,
  spellDamageByType: ReturnType<typeof spellDamageByTypeForTarget>,
  damageRoll: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  {
    saveDamageResult = "full",
    sourceDamageRollPenaltyRoll,
    sourcePenaltyDamageByType,
    damageSourceId,
  }: SpellDamageContext,
) {
  return sourcePenaltyDamageByType === undefined
    ? applyAvailableSourceDamageRollPenalty(
        damageSourceId === undefined
          ? undefined
          : state.combatants.get(damageSourceId),
        spellDamageByType,
        damageRoll.holeId,
        sourceDamageRollPenaltyRoll,
      )
    : {
        tag: "ok" as const,
        damageByType: damageAmountByTypeAfterSaveDamageResult(
          sourcePenaltyDamageByType,
          saveDamageResult,
        ),
      };
}

/** A die still to ask for, or why a die sent is refused. */
function refusedDamageRollAdjustment(
  issue:
    | {
        readonly tag: "needsHoles";
        readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>;
      }
    | DamageRollAdjustmentInvalid,
  fallback: string,
): Exclude<SpellDamageApplicationResult, { readonly tag: "ok" | "noTarget" }> {
  return issue.tag === "needsHoles"
    ? issue
    : { tag: "invalid", message: damageRollAdjustmentRefusal(issue, fallback) };
}

export function spellDamageApplication(
  state: BattleState,
  targetId: CombatantId,
  invocation: RuntimeDamageSpellProcedure,
  damageRoll: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  critical: boolean,
  context: SpellDamageContext,
): SpellDamageApplicationResult {
  const target = state.combatants.get(targetId);
  if (target == null) {
    return { tag: "noTarget" };
  }
  const {
    saveDamageResult = "full",
    spellTargetDamageRiders = [],
    curseDamage = [],
    spellDamageReductionRoll,
    spellDamageReductionRollHoleForReduction,
  } = context;
  const spellDamageByType = spellDamageByTypeForTarget(
    state,
    invocation,
    damageRoll,
    saveDamageResult,
    spellTargetDamageRiders,
    critical,
  );
  const sourcePenalty = sourcePenalizedSpellDamage(
    state,
    spellDamageByType,
    damageRoll,
    context,
  );
  if (sourcePenalty.tag !== "ok")
    return refusedDamageRollAdjustment(
      sourcePenalty,
      "Source damage roll penalty does not match an active source-side damage penalty.",
    );
  const reduction = applyAvailableSpellDamageReduction(
    target,
    damageByTypeWithCurseDamage(state, sourcePenalty.damageByType, curseDamage),
    spellDamageReductionRoll,
    spellDamageReductionRollHoleForReduction,
  );
  if (reduction.tag !== "ok")
    return refusedDamageRollAdjustment(
      reduction,
      SPELL_DAMAGE_REDUCTION_MISMATCH,
    );
  return {
    tag: "ok",
    application: resolvedSpellDamageApplication(
      state,
      {
        ...damageTakenByTarget(state, reduction.target, reduction.damageByType),
        targetId,
        spellDamageReductionConsumption: reduction.consumption,
      },
      critical,
      context,
    ),
  };
}

type PreparedSlotSpellDamageContext = ResolvedSpellDamageContext;

export function applyPreparedSlotSpellDamage(
  state: BattleState,
  targetId: CombatantId,
  damage: DamageTaken & {
    readonly spellDamageReductionConsumption?: SpellDamageReductionConsumption;
  },
  context: PreparedSlotSpellDamageContext,
): BattleState {
  const target = state.combatants.get(targetId);
  if (target == null) {
    return state;
  }
  return applyResolvedSpellDamage(
    state,
    {
      ...damage,
      targetId,
      spellDamageReductionConsumption:
        damage.spellDamageReductionConsumption ?? {
          kind: "none",
        },
    },
    false,
    context,
  );
}

export function spellDamageByTypeForTarget(
  state: BattleState,
  invocation: RuntimeDamageSpellProcedure,
  damageRoll: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  saveDamageResult: SaveDamageResult = "full",
  spellTargetDamageRiders: readonly SpellTargetDamageRider[] = [],
  critical = false,
): ReadonlyMap<DamageType, number> {
  if (
    spellTargetDamageRiders.length > 0 ||
    (invocation.procedure === "saveGatedDamage" &&
      invocation.additionalDamageComponents.length > 0)
  ) {
    const components = spellDamageComponents(
      invocation,
      critical,
      spellTargetDamageRiders,
    );
    const curseDamage: SpellCurseDamage[] = [];
    const damageByType = damageRoll.value.reduce<
      ReadonlyMap<DamageType, number>
    >((totals, group, index) => {
      const component = components[index];
      if (component === undefined) {
        return totals;
      }
      const diceTotal = group.results.reduce(
        (groupTotal: number, dieResult: DieRollResult): number =>
          groupTotal + Number(dieResult),
        0,
      );
      const unadjusted = diceTotal + component.flat;
      if (component.curseDamageTo !== undefined) {
        curseDamage.push({
          targetId: component.curseDamageTo,
          damageType: component.damageType,
          amount: unadjusted,
        });
        return totals;
      }
      return addDamageAmountForType(
        totals,
        component.damageType,
        applySaveDamageResult(unadjusted, saveDamageResult),
      );
    }, new Map());
    return damageByTypeWithCurseDamage(state, damageByType, curseDamage);
  }
  const diceTotal = damageRoll.value.reduce(
    (total: number, group: RolledDiceGroup): number =>
      total +
      group.results.reduce(
        (groupTotal: number, dieResult: DieRollResult): number =>
          groupTotal + Number(dieResult),
        0,
      ),
    0,
  );
  const damage = runtimeSpellPrimaryDamage(invocation);
  const flat =
    (damage.expr.flat ?? 0) *
    (invocation.procedure === "repeatedDamageAllocation"
      ? invocation.targeting.repeatedEffectCount
      : 1);
  const saveAdjustedDamage = applySaveDamageResult(
    diceTotal + flat,
    saveDamageResult,
  );
  return addDamageAmountForType(
    new Map(),
    damage.damageType,
    saveAdjustedDamage,
  );
}

export function spellBurstDamageByType(
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "attackBurstSaveDamage" }
  >,
  damageRoll: Extract<BattleFill, { readonly kind: "rolledDice" }>,
  saveDamageResult: SaveDamageResult,
): ReadonlyMap<DamageType, number> {
  const diceTotal = damageRoll.value.reduce(
    (total: number, group: RolledDiceGroup): number =>
      total +
      group.results.reduce(
        (groupTotal: number, dieResult: DieRollResult): number =>
          groupTotal + Number(dieResult),
        0,
      ),
    0,
  );
  const flat = invocation.burst.damage.expr.flat ?? 0;
  return addDamageAmountForType(
    new Map(),
    invocation.burst.damage.damageType,
    applySaveDamageResult(diceTotal + flat, saveDamageResult),
  );
}

export function damageAmountByTypeAfterSaveDamageResult(
  damageByType: ReadonlyMap<DamageType, number>,
  saveDamageResult: SaveDamageResult,
): ReadonlyMap<DamageType, number> {
  return damageAmountByTypeEntriesToMap(
    damageAmountByTypeMapEntries(damageByType).map((entry) => ({
      ...entry,
      amount: applySaveDamageResult(entry.amount, saveDamageResult),
    })),
  );
}

export function spellObjectDamageByType(
  invocation: SpellObjectDamageInvocation,
  damageRoll: Extract<BattleFill, { readonly kind: "rolledDice" }>,
): ReadonlyMap<DamageType, number> {
  return addDamageAmountForType(
    new Map(),
    invocation.damage.damageType,
    spellObjectRolledDamage(invocation, damageRoll),
  );
}

export function spellObjectRolledDamage(
  invocation: SpellObjectDamageInvocation,
  damageRoll: Extract<BattleFill, { readonly kind: "rolledDice" }>,
): number {
  const diceTotal = damageRoll.value.reduce(
    (total: number, group: RolledDiceGroup): number =>
      total +
      group.results.reduce(
        (groupTotal: number, dieResult: DieRollResult): number =>
          groupTotal + Number(dieResult),
        0,
      ),
    0,
  );
  return diceTotal + spellObjectDamageFlat(invocation);
}

/**
 * The flat bonuses of the spell's damage rolls that an object takes: every
 * roll of an area save spell, such as an ability modifier added to Ice
 * Storm's Bludgeoning roll.
 */
function spellObjectDamageFlat(
  invocation: SpellObjectDamageInvocation,
): number {
  const additionalFlat =
    invocation.procedure === "saveGatedDamage"
      ? invocation.additionalDamageComponents.reduce(
          (total, component) => total + (component.expr.flat ?? 0),
          0,
        )
      : 0;
  return (invocation.damage.expr.flat ?? 0) + additionalFlat;
}

/**
 * Whether the target takes no damage from a spell whose damage the caster
 * allocates (Magic Missile): the Shield spell or a worn Brooch of Shielding.
 */
export function repeatedDamageAllocationNegatedForTarget(
  state: BattleState,
  target: BattleCreatureState,
): boolean {
  return (
    target.activeEffects.some(
      (effect) =>
        effect.kind === "spellArmorClassBonus" &&
        effect.negatesRepeatedDamageAllocation,
    ) || wornItemsNegateRepeatedDamageAllocation(state, target)
  );
}

export function saveGateDamageResultForOutcome(
  state: BattleState,
  targetId: CombatantId,
  invocation: Extract<
    RuntimeSpellProcedure,
    { readonly procedure: "saveGatedDamage" }
  >,
  savingThrowSucceeded: boolean,
  protectedTargetIds: readonly CombatantId[] = [],
): SaveDamageResult {
  if (
    savingThrowSucceeded &&
    invocation.successDamage === "half" &&
    protectedTargetIds.includes(targetId)
  ) {
    return "none";
  }
  const target = state.combatants.get(targetId);
  return target !== undefined && invocation.successDamage === "half"
    ? halfDamageSaveResult({
        state,
        target,
        ability: invocation.ability,
        savingThrowSucceeded,
      })
    : savingThrowSucceeded
      ? invocation.successDamage
      : "full";
}
