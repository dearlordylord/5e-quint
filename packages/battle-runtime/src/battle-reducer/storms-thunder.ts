// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.giant-ancestry-retaliatory-damage
//
// Storm's Thunder deals its damage to the creature that damaged the Goliath:
// the roll, then what changes the roll and what the target resists, then what
// taking damage asks (SRD 5.2.1 character-origins.md, Goliath; ASSUMPTIONS.md
// A224). The creature it damages can react in turn.
import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import { damageAmount as toDamageAmount } from "@dnd/shared/types";
import type {
  BattleCreatureState,
  BattleFill,
  BattleHoleId,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import { sameBattleSubject, type BattleSubject } from "../battle-subjects.ts";
import {
  resourceHasUsesRemaining,
  spendCharacterResourceUse,
} from "../character-battle-resource-execution.ts";
import type { CombatantId } from "../identity.ts";
import { currentInterruptCheckpoint } from "./battle-snapshot.ts";
import {
  applyAvailableSourceDamageRollPenalty,
  applyAvailableSpellDamageReduction,
  applySourceDamageRollPenaltyFromRolls,
  applySpellDamageReductionFromRolls,
  damageAmountByTypeEntriesToMap,
  damageTakenByTarget,
  type DamageTaken,
} from "./damage-helpers.ts";
import {
  damageLifecycleAnswers,
  fillsAnswerDistinctHoles,
} from "./damage-lifecycle-answers.ts";
import { resolveDamageRelationshipApplication } from "./damage-relationship-decisions.ts";
import { openAfterDamageSequenceInterruptWindow } from "./interrupt-execution.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { rolledDiceFillTotal } from "./reaction-modifiers.ts";
import { reactionSpellTargetFactsForAfterDamage } from "./reaction-triggered-spells.ts";
import { invalidResult } from "./result-helpers.ts";
import {
  retaliatoryDamageRollHole,
  retaliatoryDamageWithUse,
} from "./storms-thunder-choices.ts";

type RetaliationDamageSubject = Extract<
  BattleSubject,
  { readonly tag: "runtimeCommand"; readonly command: "retaliationDamage" }
>;
type RolledDiceFill = Extract<BattleFill, { readonly kind: "rolledDice" }>;

type Found = NonNullable<ReturnType<typeof retaliatoryDamageWithUse>>;
type Step<T> =
  | ({ readonly tag: "ok" } & T)
  | { readonly tag: "result"; readonly result: BattleResolutionResult };
type Context = {
  readonly state: BattleState;
  readonly subject: RetaliationDamageSubject;
  readonly fills: readonly BattleFill[];
  readonly found: Found;
  readonly target: BattleCreatureState;
  readonly reactionSpellTargetFacts: Extract<
    NonNullable<ReturnType<typeof currentInterruptCheckpoint>>,
    { readonly trigger: "afterDamage" }
  >["reactionSpellTargetFacts"];
};

export function resolveRetaliationDamage(
  input: BattleResolutionInputForSubject<RetaliationDamageSubject>,
): BattleResolutionResult {
  const result = resolveAnswers(input);
  return result.tag === "needsHoles" &&
    input.fills.some((fill) => changesNoQuestion(input, fill, result))
    ? unexpectedFill(input.state)
    : result;
}

/**
 * Whether the Reaction asks the same without this answer. A transaction would
 * keep such an answer and refuse every right one after it.
 */
function changesNoQuestion(
  input: BattleResolutionInputForSubject<RetaliationDamageSubject>,
  answer: BattleFill,
  asked: Extract<BattleResolutionResult, { readonly tag: "needsHoles" }>,
): boolean {
  const without = resolveAnswers({
    ...input,
    fills: input.fills.filter((fill) => fill !== answer),
  });
  return (
    without.tag === "needsHoles" &&
    canonicalStructuralKey(without.frontier) ===
      canonicalStructuralKey(asked.frontier)
  );
}

function resolveAnswers(
  input: BattleResolutionInputForSubject<RetaliationDamageSubject>,
): BattleResolutionResult {
  const { state, subject, fills } = input;
  const frame = currentInterruptCheckpoint(state);
  const found = retaliatoryDamageWithUse(
    state.combatants.get(subject.reactorId),
    subject.procedureRef,
  );
  const target = state.combatants.get(subject.targetId);
  if (
    frame?.trigger !== "afterDamage" ||
    !checkpointAwaits(frame, subject) ||
    found === null ||
    target === undefined
  ) {
    return invalidResult(
      state,
      "staleSubject",
      "Storm's Thunder answers the damage the Goliath just took from this creature.",
    );
  }
  const context: Context = {
    state,
    subject,
    fills,
    found,
    target,
    reactionSpellTargetFacts: frame.reactionSpellTargetFacts,
  };
  const roll = damageRollOf(context);
  if (roll.tag !== "ok") return roll.result;
  const adjusted = adjustedDamage(context, roll);
  if (adjusted.tag !== "ok") return adjusted.result;
  return appliedDamage(context, roll.damageRoll, adjusted);
}

/** Whether the checkpoint waits for this Reaction to the damage the reactor just took. */
function checkpointAwaits(
  frame: Extract<
    NonNullable<ReturnType<typeof currentInterruptCheckpoint>>,
    { readonly trigger: "afterDamage" }
  >,
  subject: RetaliationDamageSubject,
): boolean {
  const active = frame.activeInterrupt;
  return (
    active !== undefined &&
    active.responderId === subject.reactorId &&
    sameBattleSubject(active.subject, subject) &&
    frame.damagedId === subject.reactorId &&
    frame.damageSourceId === subject.targetId
  );
}

function damageRollOf({ state, subject, fills, found }: Context): Step<{
  readonly damageRoll: RolledDiceFill;
  readonly rolled: number;
  readonly rolls: readonly RolledDiceFill[];
}> {
  const rolls = fills.filter(
    (fill): fill is RolledDiceFill => fill.kind === "rolledDice",
  );
  const hole = retaliatoryDamageRollHole(
    found.execution,
    subject.reactorId,
    subject.targetId,
  );
  const damageRoll = rolls.find((roll) => roll.holeId === hole.holeId);
  if (damageRoll === undefined)
    return { tag: "result", result: needsHolesResult(state, subject, [hole]) };
  const { name, damage } = found.execution;
  const rolled = rolledDiceFillTotal(damageRoll, damage);
  return rolled === null
    ? {
        tag: "result",
        result: invalidResult(
          state,
          "invalidFill",
          `${name} needs one roll of its ${damage.dice}d${damage.dieSize}.`,
        ),
      }
    : { tag: "ok", damageRoll, rolled, rolls };
}

/** The damage the target takes, after what changes the roll and what it resists. */
function adjustedDamage(
  { state, subject, found, target }: Context,
  {
    damageRoll,
    rolled,
    rolls,
  }: {
    readonly damageRoll: RolledDiceFill;
    readonly rolled: number;
    readonly rolls: readonly RolledDiceFill[];
  },
): Step<
  DamageTaken & {
    readonly target: BattleCreatureState;
    readonly holeIds: readonly BattleHoleId[];
  }
> {
  const { roll: penaltyRoll, result: penalized } =
    applySourceDamageRollPenaltyFromRolls(
      found.reactor,
      damageAmountByTypeEntriesToMap([
        { damageType: found.execution.damage.damageType, amount: rolled },
      ]),
      damageRoll.holeId,
      rolls,
    );
  if (penalized.tag !== "ok")
    return { tag: "result", result: changeResult(state, subject, penalized) };
  const { roll: reductionRoll, result: reduced } =
    applySpellDamageReductionFromRolls(target, penalized.damageByType, rolls);
  if (reduced.tag !== "ok")
    return { tag: "result", result: changeResult(state, subject, reduced) };
  return {
    tag: "ok",
    target: reduced.target,
    ...damageTakenByTarget(state, reduced.target, reduced.damageByType),
    holeIds: [
      damageRoll.holeId,
      ...[penaltyRoll, reductionRoll].flatMap((roll) =>
        roll === undefined ? [] : [roll.holeId],
      ),
    ],
  };
}

/** The roll that changes the damage, asked, or a roll its die can't make, refused. */
function changeResult(
  state: BattleState,
  subject: RetaliationDamageSubject,
  change: Exclude<
    ReturnType<
      | typeof applyAvailableSourceDamageRollPenalty
      | typeof applyAvailableSpellDamageReduction
    >,
    { readonly tag: "ok" }
  >,
): BattleResolutionResult {
  return change.tag === "needsHoles"
    ? needsHolesResult(state, subject, change.holes)
    : unexpectedFill(state);
}

function appliedDamage(
  context: Context,
  damageRoll: RolledDiceFill,
  damage: DamageTaken & {
    readonly target: BattleCreatureState;
    readonly holeIds: readonly BattleHoleId[];
  },
): BattleResolutionResult {
  const { state, subject, fills, found } = context;
  const lifecycle = damageLifecycleAnswers({
    state,
    subject,
    fills,
    target: damage.target,
    damageAmount: damage.damageAmount,
    damageRollHoleId: damageRoll.holeId,
    damageSourceId: subject.reactorId,
  });
  if (lifecycle.tag !== "ok") return lifecycle.result;
  const applied = resolveDamageRelationshipApplication({
    application: {
      state: stateWithUseSpent(state, subject.reactorId, found),
      target: damage.target,
      damageAmount: damage.damageAmount,
      damageTypes: damage.damageTypes,
      deathFailuresAtZeroHp: 1,
      damageSourceId: subject.reactorId,
      ...lifecycle.answers,
    },
    damageEventHoleId: damageRoll.holeId,
    fills,
  });
  if (applied.tag === "needsHoles")
    return needsHolesResult(state, subject, applied.holes);
  if (applied.tag === "invalid")
    return invalidResult(state, "invalidFill", applied.message);
  if (
    !fillsAnswerDistinctHoles(fills, [
      ...damage.holeIds,
      ...lifecycle.holeIds,
      ...applied.consumedFills.map((fill) => fill.holeId),
    ])
  ) {
    return unexpectedFill(state);
  }
  return openAfterDamageSequenceInterruptWindow({
    subject,
    state: applied.state,
    events: [
      {
        damageSourceId: subject.reactorId,
        damagedId: subject.targetId,
        damageAmount: toDamageAmount(damage.damageAmount),
        reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
          facts: context.reactionSpellTargetFacts,
          damagedId: subject.targetId,
          damageSourceId: subject.reactorId,
        }),
      },
    ],
    objectDamages: [],
    objectIgnitions: [],
    droppedObjects: [],
    handledInterruptTrigger: undefined,
  });
}

/** The state once the Reaction has spent one use of the benefit's pool. */
function stateWithUseSpent(
  state: BattleState,
  reactorId: CombatantId,
  { reactor, resourcePoolRef }: Found,
): BattleState {
  return {
    ...state,
    combatants: new Map(state.combatants).set(reactorId, {
      ...reactor,
      origin: {
        ...reactor.origin,
        resources: reactor.origin.resources.map((resource) =>
          resource.resourcePoolRef === resourcePoolRef &&
          resourceHasUsesRemaining(resource)
            ? spendCharacterResourceUse(resource)
            : resource,
        ),
      },
    }),
  };
}

function unexpectedFill(state: BattleState): BattleResolutionResult {
  return invalidResult(
    state,
    "invalidFill",
    "Fills must answer the questions of Storm's Thunder's damage.",
  );
}
