// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.OWNED_CONSUMABLE_POISON
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.owned-consumable-poison
import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  validateRolledDiceFillForDiceExpr,
  type BattleCreatureState,
  type BattleFill,
  type BattleHoleId,
  type BattleState,
  type BattleUnitFeatureRollHole,
  type BattleUnitFeatureSavingThrowOutcomeHole,
} from "../battle-state-execution.ts";
import type { HeldConsumableOutcome } from "../held-consumable.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import { savingThrowOutcomesThatStand } from "./d20-test-rolls-that-stand.ts";
import {
  applyAvailableSpellDamageReduction,
  damageAmountByTypeAfterTargetAdjustments,
  damageAmountByTypeEntriesToMap,
  spellDamageReductionRollForTarget,
} from "./damage-helpers.ts";
import {
  damageLifecycleAnswers,
  fillsAnswerDistinctHoles,
  fillsOfKind,
} from "./damage-lifecycle-answers.ts";
import { resolveDamageRelationshipApplication } from "./damage-relationship-decisions.ts";
import {
  rolledDiceFillForHole,
  savingThrowOutcomeFillForHole,
} from "./fill-hole-protocol.ts";
import {
  creatureWithPotionEffect,
  invalidPotionFill,
  potionOutcomeResult,
  stateWithCreature,
  type PotionOutcomeInput,
  type PotionOutcomeResolution,
} from "./held-potion-outcome.ts";
import { MAGIC_ITEM_MAGICAL_EFFECT_SOURCE } from "./magic-suppression-magical-effect-interdiction.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { savingThrowTargetModifiers } from "./saving-throw-modifier-collector.ts";
import { conditionApplicationPreventedByConditionImmunity } from "./spell-condition-effects-helpers.ts";
import { participantIsDead } from "./turn-order-advance.ts";
import {
  stateWithUnitFeatureSavingThrowRelationships,
  unitFeatureSingleTargetSavingThrowProjection,
} from "./unit-feature-saving-throw.ts";

type PoisonOutcome = Extract<HeldConsumableOutcome, { kind: "poison" }>;
type RolledDiceFill = Extract<BattleFill, { readonly kind: "rolledDice" }>;

type PoisonInput = PotionOutcomeInput & {
  readonly outcome: PoisonOutcome;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
};

/** The battle after the poison's damage, and the holes it asked. */
type PoisonDamaged = {
  readonly state: BattleState;
  readonly holeIds: readonly BattleHoleId[];
};

type Resolved<T> =
  | ({ readonly tag: "ok" } & T)
  | Extract<PotionOutcomeResolution, { readonly tag: "result" }>;

/**
 * The poison's damage, then the saving throw against its condition. A creature
 * the damage kills makes no save, and neither does a familiar, which disappears
 * at 0 Hit Points.
 */
export function resolvePotionPoison(
  input: PoisonInput,
): PotionOutcomeResolution {
  const damaged = poisonDamage(input);
  if (damaged.tag !== "ok") return damaged;
  const { combatantId } = input.recipient;
  if (
    damaged.state.combatants.has(combatantId) &&
    !participantIsDead(damaged.state, combatantId)
  )
    return poisonSavingThrow(input, damaged);
  return fillsAnswerDistinctHoles(input.fills, damaged.holeIds)
    ? { tag: "ok", state: damaged.state }
    : unexpectedPoisonFill(input);
}

function poisonDamageRollHole({
  outcome: {
    damage: { amount, damageType },
  },
  holeKey,
}: PoisonInput): BattleUnitFeatureRollHole {
  const key = holeKey("poison-damage");
  return {
    kind: "rolledDice",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `Potion ${damageType} damage (${amount.dice}d${amount.dieSize})`,
  };
}

function poisonDamage(input: PoisonInput): Resolved<PoisonDamaged> {
  const { opening, subject, fills, outcome } = input;
  const rolls = fillsOfKind(fills, "rolledDice");
  const rollHole = poisonDamageRollHole(input);
  const roll = rolledDiceFillForHole(rolls, rollHole);
  if (roll === undefined)
    return potionOutcomeResult(needsHolesResult(opening, subject, [rollHole]));
  if (roll.weaponDamageDiceRollChoice !== undefined)
    return unexpectedPoisonFill(input);
  const issue = validateRolledDiceFillForDiceExpr(roll, outcome.damage.amount);
  if (issue !== null) return invalidPotionFill(input, issue);
  const reduced = reducedPoisonDamage(input, rolls, roll);
  return reduced.tag === "ok"
    ? appliedPoisonDamage(input, reduced, roll)
    : reduced;
}

type ReducedPoisonDamage = {
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  readonly holeIds: readonly BattleHoleId[];
};

/** The damage after a die that reduces it, and after what the creature resists. */
function reducedPoisonDamage(
  input: PoisonInput,
  rolls: readonly RolledDiceFill[],
  roll: RolledDiceFill,
): Resolved<ReducedPoisonDamage> {
  const { opening, used, subject, recipient, outcome } = input;
  const { amount, damageType } = outcome.damage;
  const rolled = damageAmountByTypeEntriesToMap([
    { damageType, amount: rolledDiceTotal(roll.value) + (amount.flat ?? 0) },
  ]);
  const reductionRoll = spellDamageReductionRollForTarget(
    rolls,
    recipient,
    rolled,
  );
  const reduced = applyAvailableSpellDamageReduction(
    recipient,
    rolled,
    reductionRoll,
  );
  if (reduced.tag === "needsHoles")
    return potionOutcomeResult(
      needsHolesResult(opening, subject, reduced.holes),
    );
  if (reduced.tag === "invalid") return unexpectedPoisonFill(input);
  return {
    tag: "ok",
    target: reduced.target,
    damageAmount: damageAmountByTypeAfterTargetAdjustments(
      used,
      reduced.target,
      reduced.damageByType,
    ),
    holeIds: [
      roll.holeId,
      ...(reductionRoll === undefined ? [] : [reductionRoll.holeId]),
    ],
  };
}

/**
 * The creature that gives the poison to another deals its damage. One that
 * drinks it by itself takes damage from no creature (ASSUMPTIONS A138).
 */
function poisonGiver({
  subject,
  recipient,
}: PoisonInput): CombatantId | undefined {
  return subject.actorId === recipient.combatantId
    ? undefined
    : subject.actorId;
}

function appliedPoisonDamage(
  input: PoisonInput,
  { target, damageAmount, holeIds }: ReducedPoisonDamage,
  roll: RolledDiceFill,
): Resolved<PoisonDamaged> {
  const { opening, used, subject, fills } = input;
  const lifecycle = damageLifecycleAnswers({
    state: opening,
    subject,
    fills,
    target,
    damageAmount,
    damageRollHoleId: roll.holeId,
    ...optionalProperty("damageSourceId", poisonGiver(input)),
  });
  if (lifecycle.tag !== "ok") return lifecycle;
  const applied = resolveDamageRelationshipApplication({
    application: {
      state: used,
      target,
      damageAmount,
      deathFailuresAtZeroHp: 1,
      ...optionalProperty("damageSourceId", poisonGiver(input)),
      ...lifecycle.answers,
    },
    damageEventHoleId: roll.holeId,
    fills,
  });
  if (applied.tag === "needsHoles")
    return potionOutcomeResult(
      needsHolesResult(opening, subject, applied.holes),
    );
  if (applied.tag === "invalid")
    return invalidPotionFill(input, applied.message);
  return {
    tag: "ok",
    state: applied.state,
    holeIds: [
      ...holeIds,
      ...lifecycle.holeIds,
      ...applied.consumedFills.map((fill) => fill.holeId),
    ],
  };
}

function poisonSavingThrowHole(
  input: PoisonInput,
  state: BattleState,
): BattleUnitFeatureSavingThrowOutcomeHole {
  const {
    recipient: { combatantId: targetId },
    outcome: { savingThrow, condition },
    holeKey,
  } = input;
  const { ability } = savingThrow;
  const dc = { kind: "fixed", dc: savingThrow.dc } as const;
  const key = holeKey("poison-save");
  const giverId = poisonGiver(input);
  return {
    kind: "savingThrowOutcome",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `Potion ${ability.toUpperCase()} Saving Throw`,
    ...(giverId === undefined
      ? {
          ability,
          dc,
          targetIds: [targetId],
          ...savingThrowTargetModifiers(
            state,
            {
              ability,
              against: MAGIC_ITEM_MAGICAL_EFFECT_SOURCE,
              avoidsConditions: [condition],
            },
            [targetId],
          ),
        }
      : unitFeatureSingleTargetSavingThrowProjection({
          state,
          actorId: giverId,
          targetId,
          ability,
          dc,
          against: MAGIC_ITEM_MAGICAL_EFFECT_SOURCE,
          avoidsConditions: [condition],
        })),
  };
}

function poisonSavingThrow(
  input: PoisonInput,
  damaged: PoisonDamaged,
): PotionOutcomeResolution {
  const { opening, subject, recipient, fills } = input;
  const { state } = damaged;
  const hole = poisonSavingThrowHole(input, state);
  const fill = savingThrowOutcomeFillForHole(
    fillsOfKind(fills, "savingThrowOutcome"),
    hole,
  );
  if (!fillsAnswerDistinctHoles(fills, [...damaged.holeIds, hole.holeId]))
    return unexpectedPoisonFill(input);
  if (fill === undefined)
    return potionOutcomeResult(needsHolesResult(opening, subject, [hole]));
  const [outcome, ...others] = savingThrowOutcomesThatStand(
    fill.value,
  ).outcomes;
  if (outcome?.targetId !== recipient.combatantId || others.length > 0)
    return invalidPotionFill(
      input,
      "The saving throw must be the one of the creature that swallowed the potion.",
    );
  const afterSave = stateAfterForcedSave(input, state, fill);
  if (afterSave === null)
    return invalidPotionFill(
      input,
      "Relationship facts must answer the saving throw's request.",
    );
  return {
    tag: "ok",
    state: outcome.succeeded ? afterSave : poisonedState(input, afterSave),
  };
}

/** The battle once a giver's Rage, or the like, has seen it force the save. */
function stateAfterForcedSave(
  input: PoisonInput,
  state: BattleState,
  savingThrow: Extract<BattleFill, { readonly kind: "savingThrowOutcome" }>,
): BattleState | null {
  const actorId = poisonGiver(input);
  if (actorId === undefined)
    return savingThrow.relationshipFacts === undefined ? state : null;
  return stateWithUnitFeatureSavingThrowRelationships({
    relationshipRequestState: state,
    state,
    actorId,
    targetId: input.recipient.combatantId,
    savingThrow,
  });
}

function poisonedState(
  {
    subject,
    recipient: { combatantId },
    outcome: { condition, durationTicks },
    sourceProcedureRef,
  }: PoisonInput,
  state: BattleState,
): BattleState {
  const creature = state.combatants.get(combatantId);
  if (
    creature === undefined ||
    conditionApplicationPreventedByConditionImmunity(state, creature, condition)
  )
    return state;
  return stateWithCreature(
    state,
    combatantId,
    creatureWithPotionEffect(creature, {
      kind: "condition",
      conditions: [condition],
      end: { kind: "expiry" },
      turnStartDamage: null,
      turnRestriction: null,
      speed: null,
      sourceCombatantId: subject.actorId,
      sourceProcedureRef,
      expiresAt: { kind: "duration", durationTicks },
    }),
  );
}

function unexpectedPoisonFill(
  input: PoisonInput,
): Extract<PotionOutcomeResolution, { readonly tag: "result" }> {
  return invalidPotionFill(
    input,
    "Fills must answer the questions of the potion's damage and saving throw.",
  );
}
