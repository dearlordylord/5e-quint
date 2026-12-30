// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-melee-hit-retaliatory-damage
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MELEE_HIT_RETALIATORY_DAMAGE
//
// One damage roll that a lasting spell makes on its own against one creature,
// with no attack and no save: asked, checked, changed by what the caster and
// the creature have, and dealt.
import { damageAmount as toDamageAmount } from "@dnd/shared/types";
import type {
  BattleAfterDamageEvent,
  BattleCreatureState,
  BattleFill,
  BattleHoleId,
  BattleOrdinaryHole,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import {
  damageRollAdjustmentRefusal,
  applyAvailableSourceDamageRollPenalty,
  applyAvailableSpellDamageReduction,
  damageAmountByTypeEntriesToMap,
  damageByTypeWithCurseDamage,
  damageTakenByTarget,
  type DamageTaken,
  applySourceDamageRollPenaltyFromRolls,
  applySpellDamageReductionFromRolls,
} from "./damage-helpers.ts";
import {
  damageLifecycleAnswers,
  fillsAnswerDistinctHoles,
} from "./damage-lifecycle-answers.ts";
import { resolveDamageRelationshipApplication } from "./damage-relationship-decisions.ts";
import { openAfterDamageSequenceInterruptWindow } from "./interrupt-execution.ts";
import {
  type LaterSpellDamageRoll,
  laterSpellDamageRollIssue,
  laterSpellRolledDamage,
} from "./later-spell-damage.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import {
  type LaterSpellDamageRollSource,
  stateWithLaterSpellDamageRollAbilityModifierUses,
} from "./spell-damage-roll-ability-modifier-uses.ts";

/** A lasting spell's later damage roll against one creature. */
export type LaterSpellDamageRollOnCreature = LaterSpellDamageRoll & {
  readonly source: LaterSpellDamageRollSource;
  readonly targetIds: readonly [CombatantId];
};

type LaterSpellDamageInput = {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly damageRoll: LaterSpellDamageRollOnCreature;
  readonly rollHole: Extract<
    BattleOrdinaryHole,
    { readonly kind: "rolledDice" }
  >;
  /** The state the damage changes, once it has every answer. */
  readonly stateToDamage: BattleState;
  /** The holes that the caller has read already. */
  readonly answeredHoleIds: readonly BattleHoleId[];
  readonly reactionSpellTargetFacts: BattleAfterDamageEvent["reactionSpellTargetFacts"];
  readonly unexpectedFillMessage: string;
};

type RolledDiceFill = Extract<BattleFill, { readonly kind: "rolledDice" }>;

/** Asks for the damage roll and what the damage brings, then deals it. */
export function resolveLaterSpellDamageRoll(
  input: LaterSpellDamageInput,
): BattleResolutionResult {
  const { state, subject, fills, damageRoll, rollHole } = input;
  const target = input.stateToDamage.combatants.get(damageRoll.targetIds[0]);
  /* v8 ignore start -- @preserve -- Malformed internal state: a creature stays in the battle once it is in it, so the creature the spell damages is still present. */
  if (target === undefined) {
    return invalidResult(
      state,
      "missingCombatant",
      "The creature that takes the damage is no longer in the battle.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const rolls = fills.filter(
    (fill): fill is RolledDiceFill => fill.kind === "rolledDice",
  );
  const roll = rolls.find(({ holeId }) => holeId === rollHole.holeId);
  if (roll === undefined) return needsHolesResult(state, subject, [rollHole]);
  const rollIssue = laterSpellDamageRollIssue(state, damageRoll, roll);
  if (rollIssue !== null) return invalidResult(state, "invalidFill", rollIssue);
  const adjusted = adjustedDamage(input, target, rolls, roll);
  return adjusted.tag === "ok"
    ? applyLaterSpellDamage(input, { ...adjusted, roll })
    : adjusted.result;
}

type AdjustedDamage = DamageTaken & {
  readonly target: BattleCreatureState;
  /** The holes of the rolls that changed the damage. */
  readonly holeIds: readonly BattleHoleId[];
};

/** The damage the creature takes, after what changes the roll and what it resists. */
function adjustedDamage(
  input: LaterSpellDamageInput,
  target: BattleCreatureState,
  rolls: readonly RolledDiceFill[],
  roll: RolledDiceFill,
):
  | ({ readonly tag: "ok" } & AdjustedDamage)
  | { readonly tag: "result"; readonly result: BattleResolutionResult } {
  const { state, damageRoll } = input;
  const source = state.combatants.get(damageRoll.source.sourceCombatantId);
  const { rolledDamage, curseDamage } = laterSpellRolledDamage(
    state,
    damageRoll,
    roll,
  );
  const rolled = damageAmountByTypeEntriesToMap([
    { damageType: damageRoll.damage.damageType, amount: rolledDamage },
  ]);
  const { roll: penaltyRoll, result: penalized } =
    applySourceDamageRollPenaltyFromRolls(source, rolled, roll.holeId, rolls);
  if (penalized.tag !== "ok")
    return { tag: "result", result: damageChangeResult(input, penalized) };
  const withCurses = damageByTypeWithCurseDamage(
    state,
    penalized.damageByType,
    curseDamage,
  );
  const { roll: reductionRoll, result: reduced } =
    applySpellDamageReductionFromRolls(target, withCurses, rolls);
  if (reduced.tag !== "ok")
    return { tag: "result", result: damageChangeResult(input, reduced) };
  return {
    tag: "ok",
    target: reduced.target,
    ...damageTakenByTarget(state, reduced.target, reduced.damageByType),
    holeIds: [penaltyRoll, reductionRoll].flatMap((change) =>
      change === undefined ? [] : [change.holeId],
    ),
  };
}

/** The roll that changes the damage, asked, or a roll its die can't make, refused. */
function damageChangeResult(
  input: LaterSpellDamageInput,
  change: Exclude<
    ReturnType<
      | typeof applyAvailableSourceDamageRollPenalty
      | typeof applyAvailableSpellDamageReduction
    >,
    { readonly tag: "ok" }
  >,
): BattleResolutionResult {
  return change.tag === "needsHoles"
    ? needsHolesResult(input.state, input.subject, change.holes)
    : invalidResult(
        input.state,
        "invalidFill",
        damageRollAdjustmentRefusal(change, input.unexpectedFillMessage),
      );
}

function applyLaterSpellDamage(
  input: LaterSpellDamageInput,
  damage: AdjustedDamage & { readonly roll: RolledDiceFill },
): BattleResolutionResult {
  const { state, subject, fills } = input;
  const { source } = input.damageRoll;
  const { target, damageAmount, damageTypes, roll } = damage;
  const lifecycle = damageLifecycleAnswers({
    state,
    subject,
    fills,
    target,
    damageAmount,
    damageRollHoleId: roll.holeId,
    damageSourceId: source.sourceCombatantId,
  });
  if (lifecycle.tag !== "ok") return lifecycle.result;
  const applied = resolveDamageRelationshipApplication({
    application: {
      state: stateWithLaterSpellDamageRollAbilityModifierUses(
        input.stateToDamage,
        source,
        roll,
      ),
      target,
      damageAmount,
      damageTypes,
      deathFailuresAtZeroHp: 1,
      damageSourceId: source.sourceCombatantId,
      ...lifecycle.answers,
    },
    damageEventHoleId: roll.holeId,
    fills,
  });
  if (applied.tag === "needsHoles")
    return needsHolesResult(state, subject, applied.holes);
  if (applied.tag === "invalid")
    return invalidResult(state, "invalidFill", applied.message);
  if (
    !fillsAnswerDistinctHoles(fills, [
      ...input.answeredHoleIds,
      roll.holeId,
      ...damage.holeIds,
      ...lifecycle.holeIds,
      ...applied.consumedFills.map((fill) => fill.holeId),
    ])
  ) {
    return unexpectedFill(input);
  }
  return openAfterDamageSequenceInterruptWindow({
    subject,
    state: applied.state,
    events: [
      {
        damageSourceId: source.sourceCombatantId,
        damagedId: target.combatantId,
        damageAmount: toDamageAmount(damageAmount),
        reactionSpellTargetFacts: input.reactionSpellTargetFacts,
      },
    ],
    objectDamages: [],
    objectIgnitions: [],
    droppedObjects: [],
    handledInterruptTrigger: undefined,
  });
}

function unexpectedFill(input: LaterSpellDamageInput): BattleResolutionResult {
  return invalidResult(input.state, "invalidFill", input.unexpectedFillMessage);
}
