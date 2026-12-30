import { spellTargetRefusal } from "./spells-targeting.ts";
import { spellAttackRollHits } from "./spell-attack-roll-hits.ts";
import { attackBurstProgressIssue } from "./attack-burst-progress.ts";
import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import { subjectContinuationPhaseFor } from "./subject-continuation-phase.ts";
import { battleResubmittedFillKeepsAcceptedFill } from "./battle-fill-equality.ts";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
import {
  SINGLE_ATTACK_KEY,
  spellHitTargetDamageRiders,
} from "./spell-emanation-target-damage.ts";
import type { SpellCurseDamageRider } from "../active-effect/types.ts";
import {
  resolveSpellDamageRollWithCurses,
  type SpellCurseDamage,
  spellCurseDamageRidersForTargets,
  spellCurseDamageTo,
  withSpellCurseDamageRiders,
} from "./spell-curse-damage.ts";
import { prepareAttackRollInput } from "./attack-roll-admission.ts";
import * as Result from "effect/Result";
import { isReadonlyArrayNonEmpty } from "effect/Array";
// Attack-burst save-damage spell resolution, currently Ice Knife.
// Extracted from spells-resolve.ts as a procedure-local resolver slice.
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-ray-of-enfeeblement-damage-penalty
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-natural-one-reroll
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.INDEPENDENT_ATTACK_SEQUENCE
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MIRROR_IMAGE_HIT_INTERCEPTION

import { optionalProperty } from "../optional-property.ts";
import { attackRollResultIsValid } from "@dnd/shared-algebras/attack-roll-algebra";
import type { AttackRollResult } from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  damageAmount as toDamageAmount,
  type DamageType,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import {
  type ActionSpellBattleResolutionInput,
  type BattleAfterDamageEvent,
  type BattleCreatureState,
  type BattleFill,
  type BattleHoleId,
  type BattleRolledDiceFill,
  type BattleOrdinaryHole,
  type BattleResolutionResult,
  type BattleState,
  type BonusActionSpellBattleResolutionInput,
  type BattleExecutableSpellInvocation,
} from "../battle-state-execution.ts";
import type { SpellTargetDamageRider } from "../battle-state-execution.ts";
import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import {
  ATTACK_ROLL_HOLE_ID,
  ATTACK_TARGET_HOLE_ID,
} from "./battle-runtime-protocol.ts";
import {
  attackRollIsCriticalHit,
  spellAttackRollHitIsCritical,
} from "./attack-resolution.ts";
import {
  maybeOpenInterruptWindow,
  maybeOpenSpellCastInterruptWindow,
  maybeOpenAttackHitReactionWindow,
  openAfterDamageSequenceInterruptWindow,
} from "./interrupt-execution.ts";
import { spellReplayContinuation } from "./spell-reaction-continuation.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { spellAttackRerollUnsupportedIssue } from "./spell-reroll-issues.ts";
import type { CombatantId } from "../identity.ts";
import {
  damageDispositionFillFor,
  damageDispositionFillsValidation,
  damageDispositionForTarget,
  attackBurstDamageDispositionHoleKey,
  zeroHitPointReplacementDispositionHole,
} from "./attack-damage-apply.ts";
import {
  attackRollModeStands,
  attackRollRerollMode,
  consumeHelpAttackForAttackRoll,
  recordAttackRollOngoingFeatures,
  requiredSpellAttackRollMode,
} from "./attack-roll.ts";
import { armorClassAgainstAttack } from "./armor-class-collector.ts";
import {
  concentrationSavingThrowFillForDamagedTarget,
  damageLifecycleConcentrationSavingThrowHoles,
  damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck,
  damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles,
  fillsMatchingHoleIds,
} from "./damage-apply.ts";
import {
  resolveDamageRelationshipSequence,
  pendingDamageRelationshipResult,
  damageRelationshipFillBelongsToEvent,
} from "./damage-relationship-decisions.ts";
import {
  damageRollAdjustmentRefusal,
  applyAvailableSourceDamageRollPenalty,
  damageAmountByTypeAfterTargetAdjustments,
  spellDamageAfterLoweringDice,
  sourceDamageRollPenaltyRollHoleForDamageRoll,
  sourceDamageRollPenaltyRollForDamageRoll,
  unexpectedSourceDamageRollPenaltyRoll,
  damageByTypeWithCurseDamage,
  damageTakenByTarget,
  isSpellDamageReductionRollFill,
  spellDamageReductionRollChecks,
  type SpellDamageReductionConsumption,
  type DamageTaken,
} from "./damage-helpers.ts";
import {
  spellAttackRollAfterRollDecisions,
  attackRollHoleAskedAfterRoll,
  battleStateAfterAttackRollAfterRollUses,
} from "./attack-roll-after-roll-decisions.ts";

import { needsHolesResult } from "./needs-holes-result.ts";
import { combatantSenses } from "./observer-senses.ts";
import {
  duplicateHitInterceptionCheck,
  duplicateHitInterceptionRollIsUnasked,
  isDuplicateHitInterceptionDuplicateRollFill,
} from "./duplicate-hit-interception.ts";
import { invalidResult } from "./result-helpers.ts";
import { resolveAnyAttackHitUsesForSubject } from "./attack-hit-uses.ts";
import {
  spellAttackMeleeHit,
  type MeleeHitOnCreature,
} from "./melee-hit-on-creature.ts";
import { reactionSpellTargetFactsForAfterDamage } from "./reaction-triggered-spells.ts";
import {
  targetingSaveInterdictionCheck,
  fillsWithMovedTarget,
  targetChoiceFillAfterAttackRedirectionWardAttackRollReplacement,
} from "./targeting-save-interdiction.ts";
import { spellCastInterruptFrame } from "./spell-cast-interrupt-frame.ts";
import {
  resolvedSpellDamageApplication,
  spellDamageApplication,
  type SpellDamageApplicationResult,
  spellAttackRollHole,
  spellBurstDamageByType,
  spellBurstDamageHole,
  spellDamageByTypeForTarget,
  spellDamageHole,
  NO_SAVE_METAMAGIC_SELECTIONS,
  spellSavingThrowOutcomeHole,
  spellTargetHole,
  spellTargetInterdictionRequests,
  spellTargetAdmission,
  storedSpellTargetCover,
  validateSpellBurstDamageFill,
  validateSpellDamageFill,
} from "./spells-holes-fills.ts";
import { spellAttackKindForRedirect } from "../procedure-execution/spell-attack-kind.ts";
import { spellAttackOutcomeFacts } from "./statblock-attacks.ts";
import {
  recordAttackRollMissToHitReplacementUsed,
  selectedAttackRollMissToHitReplacement,
} from "./statblock-attacks.ts";
import {
  spellCastingTimeResourceForSpellCast,
  spendSpellCastResources,
} from "./spells-resolve-resources.ts";
import { resolveSavingThrowOutcomes } from "./spells-resolve-save-gates.ts";
import { failedSavingThrowTargetIds } from "./saving-throw-outcomes.ts";
import { concentrationSavingThrowFillFor } from "./spells-resolve-fill-helpers.ts";
import { spellFillSet, type SpellFillSet } from "./spells-resolve-fill-set.ts";
import {
  type BattleSpellDamageRollAbilityModifierOption,
  spellDamageRollAbilityModifierOptions,
  spellDamageRollAbilityModifierOptionsNotTaken,
  spellDamageRollAbilityModifierResolution,
  spellDamageRollWithAbilityModifiers,
  type SpellDamageRollAbilityModifierAddition,
  withSpellDamageRollAbilityModifierOptions,
} from "./spell-damage-roll-ability-modifier.ts";
import {
  spellAttackRiderDamageRollAbilityModifierOptions,
  spellOwnDamageGroupCount,
  spellTargetDamageRidersWithAbilityModifiers,
  stateWithSpellAttackRiderDamageRollAbilityModifierUses,
  withSpellAttackRiderDamageRollAbilityModifierOptions,
} from "./spell-attack-rider-damage-roll-ability-modifier.ts";
import { saveGatedConditionDamageOccurrenceKeyForHole } from "./staged-condition-repeat-save.ts";
function resolveOrdinaryAttackBurstSaveDamageSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "attackBurstSaveDamage" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly actionCostOverride?: "magicAction" | "bonusAction";
  readonly metamagicApplications?: readonly import("./metamagic-support.ts").SpellMetamagicApplicationFact[];
}): BattleResolutionResult {
  return resolveAttackBurstSaveDamageSpellAct({
    ...input,
    release: { kind: "ordinaryCast" },
  });
}

export { resolveOrdinaryAttackBurstSaveDamageSpellAct as resolveAttackBurstSaveDamageSpellAct };

export function resolveStoredGlyphAttackBurstSaveDamageSpellRelease(input: {
  readonly input: ActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "attackBurstSaveDamage" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly triggeringTargetId: CombatantId;
}): BattleResolutionResult {
  return resolveAttackBurstSaveDamageSpellAct({
    ...input,
    release: {
      kind: "storedGlyphRelease",
      triggeringTargetId: input.triggeringTargetId,
    },
  });
}

function attackBurstFillShapeIsValid(
  fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>,
): boolean {
  return (
    fillSet.targetList === undefined &&
    fillSet.skillChoice === undefined &&
    fillSet.targetAbilityChoices === undefined
  );
}

function storedGlyphTargetMatches(input: {
  readonly release:
    | { readonly kind: "ordinaryCast" }
    | {
        readonly kind: "storedGlyphRelease";
        readonly triggeringTargetId: CombatantId;
      };
  readonly targetId: CombatantId | undefined;
}): boolean {
  return (
    input.release.kind === "ordinaryCast" ||
    input.targetId === input.release.triggeringTargetId
  );
}

function admitAttackBurstTarget(
  target: BattleCreatureState | undefined,
  input: {
    readonly state: BattleState;
    readonly actorId: CombatantId;
    readonly invocation: Extract<
      BattleExecutableSpellInvocation,
      { readonly procedure: "attackBurstSaveDamage" }
    >;
    readonly releaseKind: "ordinaryCast" | "storedGlyphRelease";
    readonly spatialFacts: Extract<
      SpellFillSet,
      { readonly tag: "ok" }
    >["targetSpatialFacts"];
  },
): {
  readonly target: BattleCreatureState;
  readonly cover: import("@dnd/shared-algebras/cover-algebra").DirectTargetCover;
} | null {
  if (target === undefined) return null;
  const cover =
    input.releaseKind === "storedGlyphRelease"
      ? storedSpellTargetCover(
          input.spatialFacts,
          input.actorId,
          target.combatantId,
          input.invocation,
        )
      : (spellTargetAdmission(
          input.state,
          input.actorId,
          target.combatantId,
          input.invocation,
          input.spatialFacts,
        )?.cover ?? null);
  return cover === null ? null : { target, cover };
}

type AttackBurstInvocation = Extract<
  BattleExecutableSpellInvocation,
  { readonly procedure: "attackBurstSaveDamage" }
>;

type AttackBurstDamageRollResolution =
  | { readonly tag: "invalid"; readonly message: string }
  | {
      readonly tag: "resolved";
      readonly invocation: AttackBurstInvocation;
      readonly additions: readonly SpellDamageRollAbilityModifierAddition[];
    };

/** The spell's damage types: its attack's and its burst's. */
function attackBurstSpellDamageTypes(
  invocation: AttackBurstInvocation,
): readonly DamageType[] {
  return [invocation.damage.damageType, invocation.burst.damage.damageType];
}

/**
 * The ability modifiers the caster can add to the attack's damage roll: the
 * spell deals both rolls' types, so either roll can take a feature's
 * modifier ("one damage roll of that spell").
 */
function attackBurstAttackRollAbilityModifierOptions(
  caster: BattleCreatureState | undefined,
  invocation: AttackBurstInvocation,
): ReturnType<typeof spellDamageRollAbilityModifierOptions> {
  return spellDamageRollAbilityModifierOptions(
    caster,
    invocation.spellRuleFacts,
    [invocation.damage.damageType],
    attackBurstSpellDamageTypes(invocation),
  );
}

/** The burst's modifiers, less any the attack's damage roll took. */
function attackBurstBurstRollAbilityModifierOptions(
  caster: BattleCreatureState | undefined,
  invocation: AttackBurstInvocation,
  attackDamageRoll: BattleRolledDiceFill | undefined,
): ReturnType<typeof spellDamageRollAbilityModifierOptions> {
  return spellDamageRollAbilityModifierOptionsNotTaken(
    spellDamageRollAbilityModifierOptions(
      caster,
      invocation.spellRuleFacts,
      [invocation.burst.damage.damageType],
      attackBurstSpellDamageTypes(invocation),
    ),
    [attackDamageRoll],
  );
}

type AttackBurstAttackDamageRollInput = {
  readonly caster: BattleCreatureState | undefined;
  readonly invocation: AttackBurstInvocation;
  readonly critical: boolean;
  readonly spellTargetDamageRiders: readonly SpellTargetDamageRider[];
  /** What the hit's riders' rolls offer, as their castings' uses. */
  readonly riderModifierOptions: readonly BattleSpellDamageRollAbilityModifierOption[];
};

/** The attack's damage roll's options: the spell's, then its riders'. */
function attackBurstAttackDamageRollOptions(
  input: AttackBurstAttackDamageRollInput,
): ReturnType<typeof spellDamageRollAbilityModifierOptions> {
  return withSpellAttackRiderDamageRollAbilityModifierOptions(
    attackBurstAttackRollAbilityModifierOptions(input.caster, input.invocation),
    input.riderModifierOptions,
  );
}

function attackBurstAttackDamageHole(
  input: AttackBurstAttackDamageRollInput,
): ReturnType<typeof spellDamageHole> {
  const hole = spellDamageHole(
    input.invocation,
    input.critical,
    input.spellTargetDamageRiders,
  );
  return withSpellDamageRollAbilityModifierOptions(
    hole,
    attackBurstAttackDamageRollOptions(input),
  );
}

function attackBurstBurstDamageHole(input: {
  readonly caster: BattleCreatureState | undefined;
  readonly invocation: AttackBurstInvocation;
  readonly attackDamageRoll: BattleRolledDiceFill | undefined;
  readonly curseRiders: readonly SpellCurseDamageRider[];
}): ReturnType<typeof spellBurstDamageHole> {
  const hole = spellBurstDamageHole(input.invocation);
  const modifiers = attackBurstBurstRollAbilityModifierOptions(
    input.caster,
    input.invocation,
    input.attackDamageRoll,
  );
  return withSpellCurseDamageRiders(
    withSpellDamageRollAbilityModifierOptions(hole, modifiers),
    input.curseRiders,
  );
}

/**
 * The spell with the modifiers the caster added to the attack's damage roll,
 * or why that fill doesn't match its hole. No roll leaves it unchanged.
 */
function attackBurstAttackDamageRollResolution(
  input: AttackBurstAttackDamageRollInput & {
    readonly damageRoll: BattleRolledDiceFill | undefined;
  },
): AttackBurstDamageRollResolution {
  if (input.damageRoll === undefined) {
    return { tag: "resolved", invocation: input.invocation, additions: [] };
  }
  return spellDamageRollAbilityModifierResolution({
    offered: attackBurstAttackDamageRollOptions(input) ?? [],
    damageRoll: input.damageRoll,
    invocation: input.invocation,
    validateRolledDamage: (rolledDamage) =>
      validateSpellDamageFill(
        rolledDamage,
        input.invocation,
        input.critical,
        input.spellTargetDamageRiders,
      ),
  });
}

/**
 * The spell with the added modifiers' amounts on its burst's damage roll, the
 * one roll group its hole offers.
 */
function attackBurstWithBurstRollAbilityModifiers(
  invocation: AttackBurstInvocation,
  additions: readonly SpellDamageRollAbilityModifierAddition[],
): AttackBurstInvocation {
  return {
    ...invocation,
    burst: {
      ...invocation.burst,
      damage: spellDamageRollWithAbilityModifiers(
        invocation.burst.damage,
        additions,
        0,
      ),
    },
  };
}

/**
 * The spell with the modifiers the caster added to the burst's damage roll
 * (which the attack's roll didn't take), or why that fill doesn't match its
 * hole. No roll leaves it unchanged.
 */
function attackBurstBurstDamageRollResolution(input: {
  readonly caster: BattleCreatureState | undefined;
  readonly invocation: AttackBurstInvocation;
  readonly attackDamageRoll: BattleRolledDiceFill | undefined;
  readonly damageRoll: BattleRolledDiceFill | undefined;
  readonly curseRiders: readonly SpellCurseDamageRider[];
}):
  | Extract<AttackBurstDamageRollResolution, { readonly tag: "invalid" }>
  | (Extract<AttackBurstDamageRollResolution, { readonly tag: "resolved" }> & {
      readonly ownRoll: BattleRolledDiceFill | undefined;
      readonly curseDamage: readonly SpellCurseDamage[];
    }) {
  if (input.damageRoll === undefined) {
    return {
      tag: "resolved",
      invocation: input.invocation,
      additions: [],
      ownRoll: undefined,
      curseDamage: [],
    };
  }
  return resolveSpellDamageRollWithCurses(
    input.damageRoll,
    input.curseRiders,
    (ownRoll) =>
      spellDamageRollAbilityModifierResolution({
        offered:
          attackBurstBurstRollAbilityModifierOptions(
            input.caster,
            input.invocation,
            input.attackDamageRoll,
          ) ?? [],
        damageRoll: ownRoll,
        invocation: input.invocation,
        validateRolledDamage: (rolledDamage) =>
          validateSpellBurstDamageFill(rolledDamage, input.invocation),
        applyAdditions: attackBurstWithBurstRollAbilityModifiers,
      }),
  );
}

/**
 * A burst's melee spell attack's hit on its target, or null when the roll
 * missed or a duplicate took the hit instead of the target.
 */
function burstMeleeHit(
  hitTarget: boolean,
  hit: Parameters<typeof spellAttackMeleeHit>[0],
): MeleeHitOnCreature | null {
  return hitTarget ? spellAttackMeleeHit(hit) : null;
}

/**
 * Whether a burst's attack hit is a Critical Hit against what it struck. A
 * duplicate that took the hit has none of the target's conditions, so only the
 * roll itself counts.
 */
function burstHitIsCritical(
  hitTarget: boolean,
  criticalAgainstTarget: boolean,
  roll: AttackRollResult,
): boolean {
  return hitTarget ? criticalAgainstTarget : attackRollIsCriticalHit(roll);
}

/**
 * Whether a replay follows the Reactions to the attack's hit. One from the
 * Reactions to the burst's save does too, and both follow the Reactions to the
 * casting, so no earlier window opens again.
 */
function burstHitReactionsAreDone(
  handledInterruptTrigger: BattleInterruptTrigger | undefined,
): boolean {
  return (
    handledInterruptTrigger === "attackHit" ||
    handledInterruptTrigger === "saveFailed"
  );
}

function attackBurstTargetRefusal(
  input: Parameters<typeof resolveAttackBurstSaveDamageSpellAct>[0],
  targetId: CombatantId,
): string {
  return input.release.kind === "storedGlyphRelease"
    ? "Spell target must be a combatant within the selected spell's supported range."
    : spellTargetRefusal(
        "Spell target must be a combatant within the selected spell's supported range.",
        input.input.state,
        input.actorId,
        targetId,
        input.invocation,
        input.fillSet.targetSpatialFacts,
      );
}

/**
 * The hit's damage after the caster's Ray of Enfeeblement 1d8 (spells.md:4499)
 * and the target's Resistance die (spells.md:4632), else the die to ask for.
 */
function attackBurstHitDamage(stage: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly target: BattleCreatureState;
  readonly damageByType: ReadonlyMap<DamageType, number> | undefined;
  readonly damageRoll:
    | Extract<BattleFill, { readonly kind: "rolledDice" }>
    | undefined;
  readonly fillSet: {
    readonly sourceDamageRollPenaltyRolls: readonly Extract<
      BattleFill,
      { readonly kind: "rolledDice" }
    >[];
    readonly spellDamageReductionRolls: readonly Extract<
      BattleFill,
      { readonly kind: "rolledDice" }
    >[];
  };
}):
  | {
      readonly tag: "ok";
      readonly damageAmount: number;
      readonly reductionRoll:
        | Extract<BattleFill, { readonly kind: "rolledDice" }>
        | undefined;
    }
  | { readonly tag: "result"; readonly result: BattleResolutionResult } {
  const { damageByType, damageRoll } = stage;
  if (damageByType === undefined || damageRoll === undefined)
    return { tag: "ok", damageAmount: 0, reductionRoll: undefined };
  const source = stage.state.combatants.get(stage.actorId);
  const reduction = spellDamageAfterLoweringDice({
    damageSource: source,
    target: stage.target,
    spellDamageByType: damageByType,
    damageRollHoleId: damageRoll.holeId,
    sourceDamageRollPenaltyRoll: sourceDamageRollPenaltyRollForDamageRoll(
      stage.fillSet.sourceDamageRollPenaltyRolls,
      source,
      damageByType,
      damageRoll.holeId,
    ),
    spellDamageReductionRolls: stage.fillSet.spellDamageReductionRolls,
    laterDamageChecksTheRest: true,
  });
  if (reduction.tag === "needsHoles")
    return {
      tag: "result",
      result: needsHolesResult(stage.input.state, stage.input.subject, [
        ...reduction.holes,
      ]),
    };
  if (reduction.tag === "invalid")
    return {
      tag: "result",
      result: invalidResult(
        stage.input.state,
        "invalidFill",
        reduction.message,
      ),
    };
  return {
    tag: "ok",
    damageAmount: damageAmountByTypeAfterTargetAdjustments(
      stage.state,
      reduction.target,
      reduction.damageByType,
    ),
    reductionRoll: reduction.roll,
  };
}
function resolveAttackBurstSaveDamageSpellAct(input: {
  readonly input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput;
  readonly actorId: CombatantId;
  readonly invocation: Extract<
    BattleExecutableSpellInvocation,
    { readonly procedure: "attackBurstSaveDamage" }
  >;
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  readonly actionCostOverride?: "magicAction" | "bonusAction";
  readonly metamagicApplications?: readonly import("./metamagic-support.ts").SpellMetamagicApplicationFact[];
  readonly release:
    | { readonly kind: "ordinaryCast" }
    | {
        readonly kind: "storedGlyphRelease";
        readonly triggeringTargetId: CombatantId;
      };
}): BattleResolutionResult {
  // Each answer replays the whole spell from the state its question returned,
  // so every question from the attack's damage roll on waits on the battle the
  // spell began this resolution from. One asked with the damage applied would
  // deal it again.
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!attackBurstFillShapeIsValid(input.fillSet)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Attack-burst save damage spells use one target and burst Saving Throw fills.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: stored Glyph release prepends the canonical triggering creature as the target fill. */
  if (
    !storedGlyphTargetMatches({
      release: input.release,
      targetId: input.fillSet.targetId,
    })
  ) {
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Stored Glyph spell target must be the creature that triggered the glyph.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const completedAttack = subjectContinuationPhaseFor(
    input.input.state,
    input.input.subject,
  ).acceptedAttackBurstAttack;
  if (completedAttack !== undefined)
    return resolveAttackBurstBurstStage(input, input.input.state);
  if (input.fillSet.targetId === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      spellTargetHole(input.input.state, input.actorId, input.invocation),
    ]);
  }
  const targetAdmission = admitAttackBurstTarget(
    input.input.state.combatants.get(input.fillSet.targetId),
    {
      state: input.input.state,
      actorId: input.actorId,
      invocation: input.invocation,
      releaseKind: input.release.kind,
      spatialFacts: input.fillSet.targetSpatialFacts,
    },
  );
  if (targetAdmission === null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      attackBurstTargetRefusal(input, input.fillSet.targetId),
    );
  }
  /* v8 ignore stop -- @preserve */
  const { target } = targetAdmission;

  if (input.release.kind === "ordinaryCast") {
    const originalTargetHole = spellTargetHole(
      input.input.state,
      input.actorId,
      input.invocation,
    );
    const interdictionCheck = targetingSaveInterdictionCheck({
      state: input.input.state,
      triggeringProcedureRef: input.invocation.sourceProcedureRef,
      triggeringCombatantId: input.actorId,
      wardedCombatantId: target.combatantId,
      triggeringTargetEventId: ATTACK_TARGET_HOLE_ID,
      ...spellTargetInterdictionRequests(originalTargetHole),
      replacementTargetKind: "attackRoll",
      fills: input.input.fills,
    });
    if (interdictionCheck.tag === "needsHoles") {
      return needsHolesResult(input.input.state, input.input.subject, [
        interdictionCheck.hole,
      ]);
    }
    /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
    if (interdictionCheck.tag === "invalid") {
      /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
      return invalidResult(
        input.input.state,
        "invalidFill",
        interdictionCheck.message,
      );
    }
    /* v8 ignore stop -- @preserve */
    if (interdictionCheck.tag === "lost") {
      return spendSpellCastResources({
        state: input.input.state,
        actorId: input.actorId,
        invocation: input.invocation,
        errorState: input.input.state,
        ...optionalProperty("actionCostOverride", input.actionCostOverride),
        ...optionalProperty(
          "metamagicApplications",
          input.metamagicApplications,
        ),
      });
    }
    if (interdictionCheck.tag === "newTarget") {
      const replacementTarget = input.input.state.combatants.get(
        interdictionCheck.targetId,
      );
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (
        admitAttackBurstTarget(replacementTarget, {
          state: input.input.state,
          actorId: input.actorId,
          invocation: input.invocation,
          releaseKind: "ordinaryCast",
          spatialFacts: interdictionCheck.spatialFacts,
        }) === null
      ) {
        /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
        return invalidResult(
          input.input.state,
          "invalidFill",
          "attack-redirection ward replacement attack-burst damage target must be legal for the selected spell.",
        );
      }
      /* v8 ignore stop -- @preserve */
      const originalTargetFill = input.input.fills.find(
        (
          fill,
        ): fill is Extract<BattleFill, { readonly kind: "targetChoice" }> =>
          fill.kind === "targetChoice" && fill.value === target.combatantId,
      );
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (originalTargetFill === undefined) {
        /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
        return invalidResult(
          input.input.state,
          "invalidFill",
          "attack-redirection ward replacement requires the original attack-burst damage target fill.",
        );
      }
      /* v8 ignore stop -- @preserve */
      const replacementTargetFill =
        targetChoiceFillAfterAttackRedirectionWardAttackRollReplacement({
          fill: originalTargetFill,
          replacement: interdictionCheck,
        });

      const fills = fillsWithMovedTarget({
        fills: input.input.fills,
        originalFill: originalTargetFill,
        movedFill: replacementTargetFill,
      });
      const fillSet = spellFillSet(
        fills,
        input.invocation,
        input.invocation.sourceProcedureRef,
        input.actorId,
        input.input.state,
      );
      /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
      if (fillSet.tag === "invalid") {
        /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
        return invalidResult(input.input.state, "invalidFill", fillSet.message);
      }
      /* v8 ignore stop -- @preserve */
      return resolveAttackBurstSaveDamageSpellAct({
        ...input,
        input: { ...input.input, fills },
        fillSet,
      });
    }
  }

  const hitReactionsAreDone = burstHitReactionsAreDone(
    input.input.handledInterruptTrigger,
  );
  if (input.release.kind === "ordinaryCast" && !hitReactionsAreDone) {
    const spellCastReactionWindow = maybeOpenSpellCastInterruptWindow(
      input.input.state,
      spellCastInterruptFrame({
        casterId: input.actorId,
        invocation: input.invocation,
        targetIds: [target.combatantId],
        reactionSpellTargetFacts: input.fillSet.reactionSpellTargetFacts,
        castingResource: spellCastingTimeResourceForSpellCast({
          invocation: input.invocation,
          actionCostOverride: input.actionCostOverride,
        }),
        continuation: spellReplayContinuation(input.input),
      }),
      input.input,
    );
    if (spellCastReactionWindow !== null) {
      return spellCastReactionWindow;
    }
  }

  const calculatedRollMode = requiredSpellAttackRollMode(
    input.input.state,
    input.actorId,
    target,
    input.invocation,
    input.fillSet.targetSpatialFacts,
    input.fillSet.targetEnemyProximity,
    input.input.battleObserverSenses,
  );
  const rollInput = prepareAttackRollInput({
    errorState: input.input.state,
    requiredRollMode: calculatedRollMode,
    attackRoll: input.fillSet.attackRoll,
    requestRoll: (requiredRollMode) =>
      needsHolesResult(input.input.state, input.input.subject, [
        spellAttackRollHole(
          input.input.state,
          input.actorId,
          input.invocation,
          requiredRollMode,
        ),
      ]),
  });
  if (rollInput.tag === "result") return rollInput.result;
  const { attackRoll } = rollInput;
  const judgedRoll = {
    roll: attackRoll,
    requiredMode: rollInput.requiredRollMode,
    hitReactionsAreDone,
  };
  const requiredRollMode = attackRollRerollMode(judgedRoll);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!attackRollResultIsValid(attackRoll)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Spell attack roll result is outside the d20 attack-roll protocol.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const spellAttackRerollIssue = spellAttackRerollUnsupportedIssue(attackRoll);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (spellAttackRerollIssue !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      spellAttackRerollIssue,
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!attackRollModeStands(judgedRoll)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Spell attack roll mode does not match the current attack-roll rule.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const targetArmorClass = armorClassAgainstAttack(
    input.input.state,
    target,
    targetAdmission.cover,
  );
  const afterRoll = spellAttackRollAfterRollDecisions({
    replayingAcceptedOpeningRoll: hitReactionsAreDone,
    state: input.input.state,
    subject: input.input.subject,
    attackerId: input.actorId,
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    attackRoll: attackRoll,
    requiredRollMode,
    misses: (roll) => !spellAttackRollHits(target, roll, targetArmorClass),
  });
  if (afterRoll.tag === "decisionsRequired") {
    return needsHolesResult(input.input.state, input.input.subject, [
      attackRollHoleAskedAfterRoll(
        spellAttackRollHole(
          input.input.state,
          input.actorId,
          input.invocation,
          requiredRollMode,
        ),
        afterRoll.ask,
      ),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (afterRoll.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(input.input.state, "invalidFill", afterRoll.issue);
  }
  /* v8 ignore stop -- @preserve */
  const effectiveAttackRoll = afterRoll.roll;
  const ordinaryHit = spellAttackRollHits(
    target,
    effectiveAttackRoll,
    targetArmorClass,
  );
  const missToHitReplacement = selectedAttackRollMissToHitReplacement({
    state: input.input.state,
    subject: input.input.subject,
    attackerId: input.actorId,
    targetId: target.combatantId,
    attackRoll: effectiveAttackRoll,
    ordinaryHit,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    attackRoll.missToHitReplacementProcedureRef !== undefined &&
    missToHitReplacement === null
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      ordinaryHit
        ? "Attack-roll miss-to-hit replacement can only be selected after a miss."
        : "Attack-roll miss-to-hit replacement is not available for this spell attack roll.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const hit = ordinaryHit || missToHitReplacement !== null;
  const critical = spellAttackRollHitIsCritical({
    battle: input.input.state,
    roll: effectiveAttackRoll,
    hit,
    attackerId: input.actorId,
    target,
    invocation: input.invocation,
    targetSpatialFacts: input.fillSet.targetSpatialFacts,
  });
  const attackRolledState = recordAttackRollMissToHitReplacementUsed(
    consumeHelpAttackForAttackRoll(
      recordAttackRollOngoingFeatures(
        battleStateAfterAttackRollAfterRollUses(
          input.input.state,
          afterRoll.uses,
        ),
        input.actorId,
        target.combatantId,
        afterRoll.activation,
        input.fillSet.targetRelationshipFacts,
        hit,
      ),
      input.actorId,
      target.combatantId,
    ),
    input.actorId,
    missToHitReplacement,
    {
      subject: input.input.subject,
      targetId: target.combatantId,
      attackRoll: effectiveAttackRoll,
    },
  );

  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    duplicateHitInterceptionRollIsUnasked({
      hit,
      hitReactionsAreDone,
      roll: input.fillSet.duplicateHitInterceptionRoll,
    })
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "duplicate-hit interception duplicate roll is only valid after a hit.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const duplicateInterceptionAttacker = hit
    ? attackRolledState.combatants.get(input.actorId)
    : undefined;
  const duplicateInterceptionCheck =
    hit && duplicateInterceptionAttacker !== undefined
      ? duplicateHitInterceptionCheck({
          state: attackRolledState,
          attacker: duplicateInterceptionAttacker,
          target,
          attackerSenses: combatantSenses(
            attackRolledState,
            input.actorId,
            input.input.battleObserverSenses,
          ),
          triggeringAttackRollHoleId: ATTACK_ROLL_HOLE_ID,
          fill: input.fillSet.duplicateHitInterceptionRoll,
        })
      : { tag: "notAvailable" as const };
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (hit && duplicateInterceptionAttacker === undefined) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "duplicate-hit interception attacker is no longer present.",
    );
  }
  /* v8 ignore stop -- @preserve */
  if (duplicateInterceptionCheck.tag === "needsHoles") {
    return needsHolesResult(input.input.state, input.input.subject, [
      duplicateInterceptionCheck.hole,
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (duplicateInterceptionCheck.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      duplicateInterceptionCheck.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  const hitTarget = hit && duplicateInterceptionCheck.tag !== "hitDuplicate";
  const attackResolvedState =
    duplicateInterceptionCheck.tag === "hitDuplicate"
      ? duplicateInterceptionCheck.state
      : attackRolledState;
  const targetDamage = spellHitTargetDamageRiders({
    resolution: input.input,
    state: attackResolvedState,
    attackerId: input.actorId,
    targetId: target.combatantId,
    hit: hitTarget,
    attackKey: SINGLE_ATTACK_KEY,
  });
  if (targetDamage.tag === "result") return targetDamage.result;
  const spellTargetDamageRiders = targetDamage.riders;

  if (hitTarget && !hitReactionsAreDone) {
    const reactionWindow = maybeOpenAttackHitReactionWindow({
      stateBeforeRoll: input.input.state,
      stateAfterRoll: attackResolvedState,
      frame: {
        trigger: "attackHit",
        attackRollHoleId: ATTACK_ROLL_HOLE_ID,
        attackRollDependentFillHoleIds: input.input.fills
          .filter(
            (fill) =>
              (fill.kind === "rolledDice" &&
                !isDuplicateHitInterceptionDuplicateRollFill(fill)) ||
              fill.kind === "concentrationSavingThrow",
          )
          .map((fill) => fill.holeId),
        attackerId: input.actorId,
        targetId: target.combatantId,
        attackRoll: effectiveAttackRoll,
        attackKind: spellAttackKindForRedirect(input.invocation.attackKind),
        attackOutcomeFacts: spellAttackOutcomeFacts(
          attackResolvedState,
          input.actorId,
          input.invocation.attackKind,
        ),
        damageTypes: [
          ...new Set([
            input.invocation.damage.damageType,
            ...spellTargetDamageRiders.map((rider) => rider.damage.damageType),
          ]),
        ],
        continuation: spellReplayContinuation(input.input),
      },
      handledInterruptTrigger: input.input.handledInterruptTrigger,
      battleObserverSenses: input.input.battleObserverSenses,
    });
    if (reactionWindow !== null) {
      return reactionWindow;
    }
  }

  const hitUses = resolveAnyAttackHitUsesForSubject({
    state: attackResolvedState,
    beforeDuplicateDestroyed: attackRolledState,
    subject: input.input.subject,
    invalidFillState: attackRolledState,
    actorId: input.actorId,
    attackRollHoleId: ATTACK_ROLL_HOLE_ID,
    hit,
    criticalHit: burstHitIsCritical(hitTarget, critical, effectiveAttackRoll),
    fills: input.fillSet.triggeredUseFills,
    meleeHit: burstMeleeHit(hitTarget, {
      attackKind: input.invocation.attackKind,
      casterId: input.actorId,
      targetId: target.combatantId,
      targetSpatialFacts: input.fillSet.targetSpatialFacts,
    }),
  });
  if (hitUses.tag === "result") return hitUses.result;
  const postAttackHitUsesState = hitUses.state;

  const caster = postAttackHitUsesState.combatants.get(input.actorId);
  const attackDamageRollInput: AttackBurstAttackDamageRollInput = {
    caster,
    invocation: input.invocation,
    critical,
    spellTargetDamageRiders,
    riderModifierOptions: spellAttackRiderDamageRollAbilityModifierOptions(
      postAttackHitUsesState,
      spellOwnDamageGroupCount(input.invocation),
      spellTargetDamageRiders,
    ),
  };
  if (hitTarget && input.fillSet.attackBurstDamageRoll === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      attackBurstAttackDamageHole(attackDamageRollInput),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (!hitTarget && input.fillSet.attackBurstDamageRoll !== undefined) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "attack-burst damage attack damage can only be filled after a hit.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const attackDamageRollResolution = attackBurstAttackDamageRollResolution({
    ...attackDamageRollInput,
    damageRoll: hitTarget ? input.fillSet.attackBurstDamageRoll : undefined,
  });
  if (attackDamageRollResolution.tag === "invalid") {
    return invalidResult(
      input.input.state,
      "invalidFill",
      attackDamageRollResolution.message,
    );
  }
  const attackDamageInvocation = attackDamageRollResolution.invocation;
  // The riders' damage with their castings' modifiers added.
  const attackDamageRiders = spellTargetDamageRidersWithAbilityModifiers(
    spellOwnDamageGroupCount(input.invocation),
    spellTargetDamageRiders,
    attackDamageRollResolution.additions,
  );

  const attackDamageByType =
    hitTarget && input.fillSet.attackBurstDamageRoll !== undefined
      ? spellDamageByTypeForTarget(
          postAttackHitUsesState,
          attackDamageInvocation,
          input.fillSet.attackBurstDamageRoll,
          "full",
          attackDamageRiders,
          critical,
        )
      : undefined;
  const attackExpectedSourcePenaltyHole =
    attackDamageByType === undefined ||
    input.fillSet.attackBurstDamageRoll === undefined
      ? null
      : sourceDamageRollPenaltyRollHoleForDamageRoll(
          postAttackHitUsesState.combatants.get(input.actorId),
          attackDamageByType,
          input.fillSet.attackBurstDamageRoll.holeId,
        );
  const attackHit = attackBurstHitDamage({
    input: input.input,
    state: postAttackHitUsesState,
    actorId: input.actorId,
    target,
    damageByType: attackDamageByType,
    damageRoll: input.fillSet.attackBurstDamageRoll,
    fillSet: input.fillSet,
  });
  if (attackHit.tag === "result") return attackHit.result;
  const attackDamageAmount = attackHit.damageAmount;
  const attackDamageEventKey = saveGatedConditionDamageOccurrenceKeyForHole(
    attackBurstDamageDispositionHoleKey("attack", target.combatantId).holeId,
  );
  const attackDamageDispositionHole =
    attackDamageAmount > 0
      ? zeroHitPointReplacementDispositionHole({
          state: postAttackHitUsesState,
          damageSourceId: input.actorId,
          target,
          damageAmount: attackDamageAmount,
          holeKey: attackBurstDamageDispositionHoleKey(
            "attack",
            target.combatantId,
          ),
        })
      : null;
  const attackDamageDispositionHoles =
    attackDamageDispositionHole === null ? [] : [attackDamageDispositionHole];
  const attackDamageDispositionHoleIds = new Set<BattleHoleId>(
    attackDamageDispositionHoles.map((hole) => hole.holeId),
  );
  const attackDamageDispositionFills = input.fillSet.damageDispositions.filter(
    (fill) => attackDamageDispositionHoleIds.has(fill.holeId),
  );
  const attackDamageDispositionValidation = damageDispositionFillsValidation({
    holes: attackDamageDispositionHoles,
    fills: attackDamageDispositionFills,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (attackDamageDispositionValidation !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      attackDamageDispositionValidation,
    );
  }
  /* v8 ignore stop -- @preserve */
  const missingAttackDamageDispositionHoles =
    attackDamageDispositionHoles.filter(
      (hole) =>
        damageDispositionFillFor(input.fillSet.damageDispositions, hole) ===
        undefined,
    );
  if (isReadonlyArrayNonEmpty(missingAttackDamageDispositionHoles)) {
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      missingAttackDamageDispositionHoles,
    );
  }
  const attackStagedConditionSaveHoles =
    damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles({
      state: postAttackHitUsesState,
      target,
      damageAmount: attackDamageAmount,
      damageOccurrenceKey: attackDamageEventKey,
    });
  const attackStagedConditionSaveCheck =
    damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck({
      state: postAttackHitUsesState,
      target,
      damageAmount: attackDamageAmount,
      fills: fillsMatchingHoleIds(
        input.fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
        attackStagedConditionSaveHoles,
      ),
      damageOccurrenceKey: attackDamageEventKey,
    });
  if (attackStagedConditionSaveCheck.tag === "needsHoles") {
    return needsHolesResult(input.input.state, input.input.subject, [
      ...attackStagedConditionSaveCheck.holes,
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (attackStagedConditionSaveCheck.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      attackStagedConditionSaveCheck.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  const attackConcentrationLifecycleHoles =
    damageLifecycleConcentrationSavingThrowHoles({
      state: postAttackHitUsesState,
      target,
      damageAmount: attackDamageAmount,
    });
  const attackConcentrationLifecycleFills = fillsMatchingHoleIds(
    input.fillSet.concentrationSavingThrows,
    attackConcentrationLifecycleHoles,
  );
  const attackStagedConditionLifecycleFills = fillsMatchingHoleIds(
    input.fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
    attackStagedConditionSaveHoles,
  );

  const missingAttackConcentration = attackConcentrationLifecycleHoles.filter(
    (hole) =>
      concentrationSavingThrowFillFor(
        input.fillSet.concentrationSavingThrows,
        hole,
      ) === undefined,
  );
  if (isReadonlyArrayNonEmpty(missingAttackConcentration))
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      missingAttackConcentration,
    );
  const attackDamageDisposition = damageDispositionForTarget(
    attackDamageDispositionHoles,
    input.fillSet.damageDispositions,
    target.combatantId,
  );
  const primaryAttackConcentration = attackConcentrationLifecycleHoles.find(
    (hole) => hole.combatantId === target.combatantId,
  );
  const attackApplication =
    hitTarget && input.fillSet.attackBurstDamageRoll !== undefined
      ? spellDamageApplication(
          postAttackHitUsesState,
          target.combatantId,
          attackDamageInvocation,
          input.fillSet.attackBurstDamageRoll,
          critical,
          {
            concentrationSavingThrow:
              primaryAttackConcentration === undefined
                ? undefined
                : concentrationSavingThrowFillFor(
                    input.fillSet.concentrationSavingThrows,
                    primaryAttackConcentration,
                  ),
            linkedDefenseResistanceDamageShareConcentrationSavingThrows:
              attackConcentrationLifecycleFills,
            damageDisposition: attackDamageDisposition,
            spellTargetDamageRiders: attackDamageRiders,
            saveGatedConditionDamageRepeatSave: {
              kind: "repeatSave",
              fills: attackStagedConditionLifecycleFills,
              occurrenceKey: attackDamageEventKey,
            },
            sourceDamageRollPenaltyRoll:
              sourceDamageRollPenaltyRollForDamageRoll(
                input.fillSet.sourceDamageRollPenaltyRolls,
                postAttackHitUsesState.combatants.get(input.actorId),
                spellDamageByTypeForTarget(
                  postAttackHitUsesState,
                  attackDamageInvocation,
                  input.fillSet.attackBurstDamageRoll,
                  "full",
                  attackDamageRiders,
                  critical,
                ),
                input.fillSet.attackBurstDamageRoll.holeId,
              ),
            spellDamageReductionRoll: attackHit.reductionRoll,
            damageSourceId: input.actorId,
            spatialFacts: input.fillSet.targetSpatialFacts,
          },
        )
      : undefined;
  const attackDealt = attackBurstHitApplication(input.input, attackApplication);
  if (attackDealt.tag === "result") return attackDealt.result;
  const attackRelated = resolveDamageRelationshipSequence({
    state: postAttackHitUsesState,
    items: [attackDealt.application],
    application: (_state, application) => application,
    damageEventHoleId:
      input.fillSet.attackBurstDamageRoll?.holeId ?? ATTACK_ROLL_HOLE_ID,
    fills: input.fillSet.damageRelationshipDecisions.receivedFills(),
    scope: undefined,
  });
  if (attackRelated.tag !== "ok")
    return pendingDamageRelationshipResult(attackRelated, {
      errorState: input.input.state,
      awaitState: input.input.state,
      subject: input.input.subject,
    });
  const settledAttack = stateWithSpellAttackRiderDamageRollAbilityModifierUses(
    attackRelated.state,
    spellOwnDamageGroupCount(input.invocation),
    spellTargetDamageRiders,
    input.fillSet.attackBurstDamageRoll,
  );
  const paid =
    input.release.kind === "ordinaryCast"
      ? spendSpellCastResources({
          state: settledAttack,
          actorId: input.actorId,
          invocation: input.invocation,
          errorState: input.input.state,
          ...optionalProperty("actionCostOverride", input.actionCostOverride),
          ...optionalProperty(
            "metamagicApplications",
            input.metamagicApplications,
          ),
        })
      : { tag: "resolved" as const, state: settledAttack };
  if (paid.tag !== "resolved") return paid;
  if (!isReadonlyArrayNonEmpty(input.input.fills))
    return invalidResult(
      input.input.state,
      "invalidFill",
      "The settled attack must retain its accepted answers.",
    );
  const completedLifecycleFillHoleIds = [
    ...attackConcentrationLifecycleFills,
    ...attackStagedConditionLifecycleFills,
    ...fillsMatchingHoleIds(
      input.fillSet.damageDispositions,
      attackDamageDispositionHoles,
    ),
    ...input.fillSet.sourceDamageRollPenaltyRolls.filter(
      (fill) => fill.holeId === attackExpectedSourcePenaltyHole?.holeId,
    ),
    ...[attackHit.reductionRoll].filter((roll) => roll !== undefined),
  ].map((fill) => fill.holeId);
  const attackProgress = {
    sourceProcedureRef: input.invocation.sourceProcedureRef,
    resource: input.invocation.resource,
    actorId: input.actorId,
    targetId: target.combatantId,
    attackOutcome: hitTarget
      ? {
          kind: "hit" as const,
          damageRoll: structuredClone(input.fillSet.attackBurstDamageRoll!),
        }
      : { kind: "missedOrIntercepted" as const },
    completedLifecycleFillHoleIds,
    castResourcesSpent: input.release.kind === "ordinaryCast",
    paidMetamagicApplications: structuredClone(
      input.metamagicApplications ?? [],
    ),
    fills: structuredClone(
      fillsWithoutBurstReductionDice(
        input.input.fills,
        attackHit.reductionRoll,
      ),
    ),
  };
  const settledState: BattleState = {
    ...paid.state,
    subjectResolutionPhase: {
      ...subjectContinuationPhaseFor(paid.state, input.input.subject),
      acceptedAttackBurstAttack: attackProgress,
    },
  };
  const attackEvents: BattleAfterDamageEvent[] =
    attackDamageAmount > 0
      ? [
          {
            damageSourceId: input.actorId,
            damagedId: target.combatantId,
            damageAmount: toDamageAmount(attackDamageAmount),
            reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
              facts: input.fillSet.targetSpatialFacts,
              damagedId: target.combatantId,
              damageSourceId: input.actorId,
            }),
          },
        ]
      : [];
  const afterAttack = openAfterDamageSequenceInterruptWindow({
    state: settledState,
    subject: input.input.subject,
    events: attackEvents,
    resumeSpellFills: attackProgress.fills,
    ...optionalProperty(
      "resumeGlyphStoredSpellReleaseReplay",
      spellReplayContinuation(input.input).glyphStoredSpellReleaseReplay,
    ),
    objectDamages: [],
    objectIgnitions: [],
    droppedObjects: [],
    handledInterruptTrigger: undefined,
  });
  if (afterAttack.tag !== "resolved") return afterAttack;
  return resolveAttackBurstBurstStage(input, afterAttack.state);
}

type AttackBurstActInput = Parameters<
  typeof resolveAttackBurstSaveDamageSpellAct
>[0];

/** A die that isn't the hit's waits for the burst, which checks it again. */
function fillsWithoutBurstReductionDice(
  fills: ReadonlyNonEmptyArray<BattleFill>,
  hitRoll: BattleFill | undefined,
): ReadonlyNonEmptyArray<BattleFill> {
  const kept = fills.filter(
    (fill) =>
      fill.kind !== "rolledDice" ||
      !isSpellDamageReductionRollFill(fill) ||
      fill === hitRoll,
  );
  return isReadonlyArrayNonEmpty(kept) ? kept : fills;
}

function resolveAttackBurstBurstStage(
  original: AttackBurstActInput,
  state: BattleState,
): BattleResolutionResult {
  const prepared = prepareAttackBurstContinuation(original, state);
  if (prepared.tag !== "continue") return prepared;
  const saves = resolveAttackBurstSaves(prepared);
  if (saves.tag !== "continue") return saves;
  const roll = resolveAttackBurstDamageRoll(saves);
  if (roll.tag !== "continue") return roll;
  const penalty = resolveAttackBurstSourcePenalty(roll);
  if (penalty.tag !== "continue") return penalty;
  return resolveAttackBurstDamageLifecycle(penalty);
}

function resolveAttackBurstDamageLifecycle(
  context: Extract<
    ReturnType<typeof resolveAttackBurstSourcePenalty>,
    { tag: "continue" }
  >,
): BattleResolutionResult {
  const reduced = resolveAttackBurstReductions(context);
  if (reduced.tag !== "continue") return reduced;
  const dispositions = resolveAttackBurstDispositions(reduced);
  if (dispositions.tag !== "continue") return dispositions;
  const concentration = resolveAttackBurstConcentration(dispositions);
  if (concentration.tag !== "continue") return concentration;
  const repeat = resolveAttackBurstRepeatSaves(concentration);
  if (repeat.tag !== "continue") return repeat;
  const damage = applyAttackBurstDamage(repeat);
  if (damage.tag !== "continue") return damage;
  return finishAttackBurstDamage(damage);
}

function prepareAttackBurstContinuation(
  original: AttackBurstActInput,
  state: BattleState,
) {
  const progress = subjectContinuationPhaseFor(
    state,
    original.input.subject,
  ).acceptedAttackBurstAttack;
  if (progress === undefined || !attackBurstProgressMatches(original, progress))
    return invalidResult(
      state,
      "staleSubject",
      "Attack-burst continuation does not match its settled attack.",
    );
  const issue = attackBurstProgressIssue(
    state,
    original.input.subject,
    progress,
  );
  if (issue !== null) return invalidResult(state, "staleSubject", issue);
  const input = burstInputAfterAttack(
    original,
    state,
    progress.completedLifecycleFillHoleIds,
  );
  const damagedByAttack = state;
  const caster = state.combatants.get(input.actorId);
  // The burst is an emanation from the primary target, so the cover ruled
  // between the caster and that target for the attack isn't cover against the
  // burst: each target's cover against the burst comes on its outcome.
  return {
    tag: "continue" as const,
    original,
    state,
    input,
    damagedByAttack,
    targetId: progress.targetId,
    caster,
  };
}

function resolveAttackBurstSaves(
  context: Extract<
    ReturnType<typeof prepareAttackBurstContinuation>,
    { tag: "continue" }
  >,
) {
  const { input, damagedByAttack, targetId } = context;
  const savingThrowHole = spellSavingThrowOutcomeHole(
    damagedByAttack,
    input.actorId,
    input.invocation,
    { metamagicSelections: NO_SAVE_METAMAGIC_SELECTIONS },
  );
  if (input.fillSet.savingThrowOutcomes === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      savingThrowHole,
    ]);
  }
  const savingThrowValidation = resolveSavingThrowOutcomes({
    metamagicSelections: NO_SAVE_METAMAGIC_SELECTIONS,
    value: input.fillSet.savingThrowOutcomes,
    invocation: input.invocation,
    state: damagedByAttack,
    actorId: input.actorId,
    targetId,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (Result.isFailure(savingThrowValidation)) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      savingThrowValidation.failure,
    );
  }
  /* v8 ignore stop -- @preserve */

  const failedTargets = failedSavingThrowTargetIds(
    savingThrowValidation.success.outcomes,
  );
  if (failedTargets.length > 0) {
    const saveFailedReactionWindow = maybeOpenInterruptWindow(
      damagedByAttack,
      {
        trigger: "saveFailed",
        targetId: failedTargets[0]!,
        sourceProcedureRef: input.invocation.sourceProcedureRef,
        continuation: spellReplayContinuation(input.input),
      },
      input.input.handledInterruptTrigger,
    );
    if (saveFailedReactionWindow !== null) {
      return saveFailedReactionWindow;
    }
  }

  return { ...context, failedTargets };
}

function resolveAttackBurstDamageRoll(
  context: Extract<
    ReturnType<typeof resolveAttackBurstSaves>,
    { tag: "continue" }
  >,
) {
  const { input, caster, failedTargets, damagedByAttack } = context;
  // The burst is a second damage roll of the spell, so a creature the attack
  // and the burst both damage takes the curse's extra damage from each.
  const burstCurseRiders = spellCurseDamageRidersForTargets(
    damagedByAttack,
    input.actorId,
    failedTargets,
  );
  if (failedTargets.length > 0 && input.fillSet.damageRoll === undefined) {
    return needsHolesResult(input.input.state, input.input.subject, [
      attackBurstBurstDamageHole({
        caster,
        invocation: input.invocation,
        attackDamageRoll: input.fillSet.attackBurstDamageRoll,
        curseRiders: burstCurseRiders,
      }),
    ]);
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (failedTargets.length === 0 && input.fillSet.damageRoll !== undefined) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "attack-burst damage burst damage can only be filled when at least one target fails the Dexterity Saving Throw.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const burstDamageRollResolution = attackBurstBurstDamageRollResolution({
    caster,
    invocation: input.invocation,
    attackDamageRoll: input.fillSet.attackBurstDamageRoll,
    damageRoll: input.fillSet.damageRoll,
    curseRiders: burstCurseRiders,
  });
  if (burstDamageRollResolution.tag === "invalid") {
    return invalidResult(
      input.input.state,
      "invalidFill",
      burstDamageRollResolution.message,
    );
  }
  const burstDamageByType =
    failedTargets.length > 0 && burstDamageRollResolution.ownRoll !== undefined
      ? spellBurstDamageByType(
          burstDamageRollResolution.invocation,
          burstDamageRollResolution.ownRoll,
          "full",
        )
      : undefined;
  return { ...context, burstDamageByType, burstDamageRollResolution };
}

function resolveAttackBurstSourcePenalty(
  context: Extract<
    ReturnType<typeof resolveAttackBurstDamageRoll>,
    { tag: "continue" }
  >,
) {
  const { input, damagedByAttack, burstDamageByType } = context;
  const burstExpectedSourcePenaltyHole =
    burstDamageByType === undefined || input.fillSet.damageRoll === undefined
      ? null
      : sourceDamageRollPenaltyRollHoleForDamageRoll(
          damagedByAttack.combatants.get(input.actorId),
          burstDamageByType,
          input.fillSet.damageRoll.holeId,
        );
  const expectedSourcePenaltyHoles = [burstExpectedSourcePenaltyHole].filter(
    (hole) => hole !== null,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    unexpectedSourceDamageRollPenaltyRoll(
      input.fillSet.sourceDamageRollPenaltyRolls,
      expectedSourcePenaltyHoles,
    ) !== undefined
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Source damage roll penalty does not match an active source-side damage penalty.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const burstSourcePenalty =
    burstDamageByType !== undefined && input.fillSet.damageRoll !== undefined
      ? applyAvailableSourceDamageRollPenalty(
          damagedByAttack.combatants.get(input.actorId),
          burstDamageByType,
          input.fillSet.damageRoll.holeId,
          sourceDamageRollPenaltyRollForDamageRoll(
            input.fillSet.sourceDamageRollPenaltyRolls,
            damagedByAttack.combatants.get(input.actorId),
            burstDamageByType,
            input.fillSet.damageRoll.holeId,
          ),
        )
      : ({ tag: "ok", damageByType: new Map() } as const);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (burstSourcePenalty.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      damageRollAdjustmentRefusal(
        burstSourcePenalty,
        "Source damage roll penalty does not match an active source-side damage penalty.",
      ),
    );
  }
  /* v8 ignore stop -- @preserve */
  if (burstSourcePenalty.tag === "needsHoles") {
    return needsHolesResult(input.input.state, input.input.subject, [
      ...burstSourcePenalty.holes,
    ]);
  }

  return { ...context, burstSourcePenalty };
}

/** Each failed target's Resistance die against the burst (spells.md:4632). */
function resolveAttackBurstReductions(
  context: Extract<
    ReturnType<typeof resolveAttackBurstSourcePenalty>,
    { tag: "continue" }
  >,
) {
  const {
    input,
    damagedByAttack,
    failedTargets,
    burstSourcePenalty,
    burstDamageRollResolution,
  } = context;
  const reduction = spellDamageReductionRollChecks(
    failedTargets.flatMap((targetId) => {
      const target = damagedByAttack.combatants.get(targetId);
      /* v8 ignore start -- @preserve -- Internal replay invariant: validated Ice Knife save outcomes name roster targets, and a failed save reaches this projection only after the burst damage roll is filled. */
      if (target === undefined || input.fillSet.damageRoll === undefined) {
        return [];
      }
      /* v8 ignore stop -- @preserve */
      return [
        {
          target,
          damageByType: damageByTypeWithCurseDamage(
            damagedByAttack,
            burstSourcePenalty.damageByType,
            spellCurseDamageTo(burstDamageRollResolution.curseDamage, targetId),
          ),
        },
      ];
    }),
    input.fillSet.spellDamageReductionRolls,
  );
  if (reduction.tag === "invalid")
    return invalidResult(input.input.state, "invalidFill", reduction.message);
  if (reduction.tag === "needsHoles")
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      reduction.holes,
    );
  return {
    ...context,
    burstReductionByTargetId: new Map(
      reduction.reductions.map((reduced) => [
        reduced.target.combatantId,
        reduced,
      ]),
    ),
  };
}

function resolveAttackBurstDispositions(
  context: Extract<
    ReturnType<typeof resolveAttackBurstReductions>,
    { tag: "continue" }
  >,
) {
  const { input, damagedByAttack, burstReductionByTargetId } = context;
  const burstDamageByTargetId = new Map(
    Array.from(
      burstReductionByTargetId,
      ([targetId, { target, damageByType, consumption }]): readonly [
        CombatantId,
        DamageTaken & {
          readonly spellDamageReductionConsumption: SpellDamageReductionConsumption;
        },
      ] => [
        targetId,
        {
          ...damageTakenByTarget(damagedByAttack, target, damageByType),
          spellDamageReductionConsumption: consumption,
        },
      ],
    ),
  );
  const burstDamageDispositionHoles = Array.from(
    burstDamageByTargetId,
    ([targetId, { damageAmount }]) => {
      const burstTarget = damagedByAttack.combatants.get(targetId);
      /* v8 ignore start -- @preserve -- Internal replay invariant: burstDamageByTargetId contains only targets retained from the immediately preceding validated roster projection. */
      if (burstTarget === undefined) {
        return null;
      }
      /* v8 ignore stop -- @preserve */
      return zeroHitPointReplacementDispositionHole({
        state: damagedByAttack,
        damageSourceId: input.actorId,
        target: burstTarget,
        damageAmount,
        holeKey: attackBurstDamageDispositionHoleKey("burst", targetId),
      });
    },
  ).flatMap((hole) => (hole === null ? [] : [hole]));
  const damageDispositionHoles = burstDamageDispositionHoles;
  const damageDispositionValidation = damageDispositionFillsValidation({
    holes: damageDispositionHoles,
    fills: input.fillSet.damageDispositions,
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (damageDispositionValidation !== null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      damageDispositionValidation,
    );
  }
  /* v8 ignore stop -- @preserve */
  const missingBurstDamageDispositionHoles = burstDamageDispositionHoles.filter(
    (hole) =>
      damageDispositionFillFor(input.fillSet.damageDispositions, hole) ===
      undefined,
  );
  if (isReadonlyArrayNonEmpty(missingBurstDamageDispositionHoles)) {
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      missingBurstDamageDispositionHoles,
    );
  }
  return { ...context, burstDamageByTargetId, burstDamageDispositionHoles };
}

function resolveAttackBurstConcentration(
  context: Extract<
    ReturnType<typeof resolveAttackBurstDispositions>,
    { tag: "continue" }
  >,
) {
  const { input, damagedByAttack, burstDamageByTargetId } = context;
  const concentrationDamageByTargetId = burstDamageByTargetId;
  const concentrationSaves = Array.from(
    concentrationDamageByTargetId,
    ([targetId, { damageAmount }]) => {
      const damagedTarget = damagedByAttack.combatants.get(targetId);
      /* v8 ignore start -- @preserve -- Internal replay invariant: concentrationDamageByTargetId contains only this burst occurrence's validated damaged targets. */
      if (damagedTarget === undefined) {
        return [];
      }
      /* v8 ignore stop -- @preserve */
      return damageLifecycleConcentrationSavingThrowHoles({
        state: damagedByAttack,
        target: damagedTarget,
        damageAmount,
      }).map(burstConcentrationHole);
    },
  ).flat();
  const missingConcentrationSaves = concentrationSaves.filter(
    (concentrationSave) =>
      concentrationSavingThrowFillFor(
        input.fillSet.concentrationSavingThrows,
        concentrationSave,
      ) === undefined,
  );
  if (isReadonlyArrayNonEmpty(missingConcentrationSaves)) {
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      missingConcentrationSaves,
    );
  }
  const concentrationSaveIds = new Set<BattleHoleId>(
    concentrationSaves.map((concentrationSave) => concentrationSave.holeId),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.concentrationSavingThrows.some(
      (fill) => !concentrationSaveIds.has(fill.holeId),
    )
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "Concentration Saving Throw fill is only valid for a concentrating damaged target.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return {
    ...context,
    concentrationDamageByTargetId,
  };
}

function resolveAttackBurstRepeatSaves(
  context: Extract<
    ReturnType<typeof resolveAttackBurstConcentration>,
    { tag: "continue" }
  >,
) {
  const { input, damagedByAttack, failedTargets, burstDamageByTargetId } =
    context;
  const burstStagedConditionSaveChecks = failedTargets.map((targetId) => {
    const damagedTarget = damagedByAttack.combatants.get(targetId);
    const damageAmount = burstDamageByTargetId.get(targetId)?.damageAmount ?? 0;
    const burstDamageEventKey = saveGatedConditionDamageOccurrenceKeyForHole(
      attackBurstDamageDispositionHoleKey("burst", targetId).holeId,
    );
    /* v8 ignore start -- @preserve -- Internal replay invariant: failedTargets was validated against the battle roster, and attack damage application preserves those combatants. */
    if (damagedTarget === undefined) {
      return { tag: "ok" as const, holes: [] };
    }
    /* v8 ignore stop -- @preserve */
    const holes =
      damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles({
        state: damagedByAttack,
        target: damagedTarget,
        damageAmount,
        damageOccurrenceKey: burstDamageEventKey,
      });
    return damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveFillCheck(
      {
        state: damagedByAttack,
        target: damagedTarget,
        damageAmount,
        fills: fillsMatchingHoleIds(
          input.fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
          holes,
        ),
        damageOccurrenceKey: burstDamageEventKey,
      },
    );
  });
  const invalidBurstStagedConditionSaveCheck =
    burstStagedConditionSaveChecks.find((check) => check.tag === "invalid");
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (invalidBurstStagedConditionSaveCheck?.tag === "invalid") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      invalidBurstStagedConditionSaveCheck.message,
    );
  }
  /* v8 ignore stop -- @preserve */
  const missingBurstStagedConditionSaveHoles: BattleOrdinaryHole[] =
    burstStagedConditionSaveChecks.flatMap((check) =>
      check.tag === "needsHoles"
        ? check.holes.map((hole): BattleOrdinaryHole => hole)
        : [],
    );
  if (isReadonlyArrayNonEmpty(missingBurstStagedConditionSaveHoles)) {
    return needsHolesResult(
      input.input.state,
      input.input.subject,
      missingBurstStagedConditionSaveHoles,
    );
  }
  const stagedConditionSaveHoleIds = new Set<BattleHoleId>(
    [
      ...burstStagedConditionSaveChecks.flatMap((check) =>
        check.tag === "invalid" ? [] : check.holes,
      ),
    ].map((hole) => hole.holeId),
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    input.fillSet.saveGatedConditionWithRepeatDamageRepeatSaves.some(
      (fill) => !stagedConditionSaveHoleIds.has(fill.holeId),
    )
  ) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      input.input.state,
      "invalidFill",
      "damage-triggered repeat-save condition damage repeat save fill must match a requested damaged target.",
    );
  }
  /* v8 ignore stop -- @preserve */

  return context;
}

function applyAttackBurstDamage(
  context: Extract<
    ReturnType<typeof resolveAttackBurstRepeatSaves>,
    { tag: "continue" }
  >,
) {
  const {
    input,
    damagedByAttack,
    failedTargets,
    burstDamageByTargetId,
    burstDamageDispositionHoles,
    concentrationDamageByTargetId,
  } = context;
  const burstEvent = input.fillSet.damageRoll?.holeId;
  const burstRelated =
    burstEvent === undefined
      ? { tag: "ok" as const, state: damagedByAttack }
      : resolveDamageRelationshipSequence({
          state: damagedByAttack,
          items: failedTargets,
          application: (state, targetId) => {
            const damage = burstDamageByTargetId.get(targetId);
            const damagedTarget = state.combatants.get(targetId);
            /* v8 ignore start -- @preserve -- Internal replay invariant: every failed Ice Knife save target is retained in burstDamageByTargetId with its roster combatant before burst application. */
            if (damage === undefined || damagedTarget === undefined) {
              return undefined;
            }
            /* v8 ignore stop -- @preserve */
            const { damageAmount } = damage;
            const concentrationLifecycleHoles =
              damageLifecycleConcentrationSavingThrowHoles({
                state,
                target: damagedTarget,
                damageAmount:
                  concentrationDamageByTargetId.get(targetId)?.damageAmount ??
                  damageAmount,
              });
            const concentrationLifecycleFills = fillsMatchingHoleIds(
              input.fillSet.concentrationSavingThrows,
              concentrationLifecycleHoles.map(burstConcentrationHole),
            ).map(legacyConcentrationFill);
            const burstDamageEventKey =
              saveGatedConditionDamageOccurrenceKeyForHole(
                attackBurstDamageDispositionHoleKey("burst", targetId).holeId,
              );
            const stagedConditionLifecycleFills = fillsMatchingHoleIds(
              input.fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
              damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles({
                state,
                target: damagedTarget,
                damageAmount,
                damageOccurrenceKey: burstDamageEventKey,
              }),
            );

            return resolvedSpellDamageApplication(
              state,
              { ...damage, targetId },
              false,
              {
                concentrationSavingThrow:
                  concentrationSavingThrowFillForDamagedTarget(
                    concentrationLifecycleFills,
                    concentrationLifecycleHoles,
                    targetId,
                  ),
                linkedDefenseResistanceDamageShareConcentrationSavingThrows:
                  concentrationLifecycleFills,
                damageDisposition: damageDispositionForTarget(
                  burstDamageDispositionHoles,
                  input.fillSet.damageDispositions,
                  targetId,
                ),
                saveGatedConditionDamageRepeatSave: {
                  kind: "repeatSave",
                  fills: stagedConditionLifecycleFills,
                  occurrenceKey: burstDamageEventKey,
                },
                damageSourceId: input.actorId,
                spatialFacts: input.fillSet.targetSpatialFacts,
              },
            );
          },
          damageEventHoleId: burstEvent,
          fills: input.fillSet.damageRelationshipDecisions
            .receivedFills()
            .filter(
              (fill) =>
                input.fillSet.attackBurstDamageRoll === undefined ||
                !damageRelationshipFillBelongsToEvent(
                  fill,
                  input.fillSet.attackBurstDamageRoll.holeId,
                ),
            ),
          scope: { kind: "targets", targetIds: failedTargets },
        });
  if (burstRelated.tag !== "ok")
    return pendingDamageRelationshipResult(burstRelated, {
      errorState: input.input.state,
      awaitState: input.input.state,
      subject: input.input.subject,
    });
  const damagedByBurst = burstRelated.state;

  return { ...context, damagedByBurst };
}

function finishAttackBurstDamage(
  context: Extract<
    ReturnType<typeof applyAttackBurstDamage>,
    { tag: "continue" }
  >,
): BattleResolutionResult {
  const { input, failedTargets, burstDamageByTargetId, damagedByBurst } =
    context;
  const afterResources = damagedByBurst;

  const afterDamageEvents: BattleAfterDamageEvent[] = [
    ...failedTargets.flatMap((targetId): readonly BattleAfterDamageEvent[] => {
      const damageAmount = burstDamageByTargetId.get(targetId)?.damageAmount;
      return damageAmount === undefined || damageAmount <= 0
        ? []
        : [
            {
              damageSourceId: input.actorId,
              damagedId: targetId,
              damageAmount: toDamageAmount(damageAmount),
              reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
                facts: input.fillSet.targetSpatialFacts,
                damagedId: targetId,
                damageSourceId: input.actorId,
              }),
            },
          ];
    }),
  ];
  const afterDamageReactionWindow = openAfterDamageSequenceInterruptWindow({
    state: afterResources,
    subject: input.input.subject,
    events: afterDamageEvents,
    objectDamages: [],
    objectIgnitions: [],
    droppedObjects: [],
    // The explosion is a new damage occurrence after the hit's Reactions.
    handledInterruptTrigger: undefined,
  });
  if (afterDamageReactionWindow.tag === "needsHoles") {
    return afterDamageReactionWindow;
  }

  return {
    tag: "resolved",
    state: afterResources,
    snapshot: snapshotBattle(afterResources),
  };
}

function attackBurstProgressMatches(
  input: AttackBurstActInput,
  progress: NonNullable<
    import("../battle-state-execution.ts").BattleAcceptedSubjectReplayEvidence["acceptedAttackBurstAttack"]
  >,
): boolean {
  return (
    progress.castResourcesSpent === (input.release.kind === "ordinaryCast") &&
    progress.sourceProcedureRef === input.invocation.sourceProcedureRef &&
    canonicalStructuralKey(progress.resource) ===
      canonicalStructuralKey(input.invocation.resource) &&
    progress.actorId === input.actorId &&
    progress.targetId === input.fillSet.targetId &&
    progress.fills.some(
      (fill) =>
        fill.kind === "attackRoll" &&
        fill.holeId === ATTACK_ROLL_HOLE_ID &&
        canonicalStructuralKey(fill.value) ===
          canonicalStructuralKey(input.fillSet.attackRoll),
    ) &&
    progress.fills.some((fill) => fill.kind === "targetChoice") &&
    progress.fills.every((accepted) =>
      input.input.fills.some((fill) =>
        battleResubmittedFillKeepsAcceptedFill(accepted, fill),
      ),
    )
  );
}

function burstInputAfterAttack(
  input: AttackBurstActInput,
  state: BattleState,
  completed: readonly BattleHoleId[],
): AttackBurstActInput {
  const completedIds = new Set(completed);
  return {
    ...input,
    input: { ...input.input, state },
    fillSet: {
      ...input.fillSet,
      concentrationSavingThrows: input.fillSet.concentrationSavingThrows.filter(
        (fill) => !completedIds.has(fill.holeId),
      ),
      damageDispositions: input.fillSet.damageDispositions.filter(
        (fill) => !completedIds.has(fill.holeId),
      ),
      sourceDamageRollPenaltyRolls:
        input.fillSet.sourceDamageRollPenaltyRolls.filter(
          (fill) => !completedIds.has(fill.holeId),
        ),
      spellDamageReductionRolls: input.fillSet.spellDamageReductionRolls.filter(
        (fill) => !completedIds.has(fill.holeId),
      ),
      saveGatedConditionWithRepeatDamageRepeatSaves:
        input.fillSet.saveGatedConditionWithRepeatDamageRepeatSaves.filter(
          (fill) => !completedIds.has(fill.holeId),
        ),
    },
  };
}

function burstConcentrationHole(
  base: import("../battle-state-execution.ts").BattleConcentrationSavingThrowHole,
): import("../battle-state-execution.ts").BattleConcentrationSavingThrowHole {
  const id = `battle:spell:attack-burst-burst:${base.holeId}`;
  return { ...base, holeId: holeId(id), holeInstanceKey: holeInstanceKey(id) };
}
function legacyConcentrationFill(
  fill: Extract<BattleFill, { kind: "concentrationSavingThrow" }>,
): Extract<BattleFill, { kind: "concentrationSavingThrow" }> {
  return {
    ...fill,
    holeId: holeId(
      String(fill.holeId).replace(/^battle:spell:attack-burst-burst:/, ""),
    ),
  };
}

/** The hit's damage to apply, if any, else the die it asks for or a refusal. */
function attackBurstHitApplication(
  input:
    | ActionSpellBattleResolutionInput
    | BonusActionSpellBattleResolutionInput,
  result: SpellDamageApplicationResult | undefined,
):
  | {
      readonly tag: "ok";
      readonly application:
        | Extract<
            SpellDamageApplicationResult,
            { readonly tag: "ok" }
          >["application"]
        | undefined;
    }
  | { readonly tag: "result"; readonly result: BattleResolutionResult } {
  if (result === undefined || result.tag === "noTarget")
    return { tag: "ok", application: undefined };
  if (result.tag === "ok") return result;
  return {
    tag: "result",
    result:
      result.tag === "needsHoles"
        ? needsHolesResult(input.state, input.subject, [...result.holes])
        : invalidResult(input.state, "invalidFill", result.message),
  };
}
