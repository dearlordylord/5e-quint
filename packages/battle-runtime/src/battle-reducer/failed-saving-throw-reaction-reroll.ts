// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.failed-saving-throw-reaction-reroll
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.COUNTERCHARM
// A Reaction that has a saving throw that stands failed rerolled, with
// Advantage on the new roll. SRD 5.2.1 classes.md, Bard, Level 7:
// Countercharm: "If you or a creature within 30 feet of you fails a saving
// throw against an effect that applies the Charmed or Frightened condition,
// you can take a Reaction to cause the save to be rerolled, and the new roll
// has Advantage." The saving throw reroll fold (d20-test-outcome-rerolls.ts)
// offers it on a save hole whose effect names the conditions it applies, while
// the save stands failed. Taking it spends the reactor's Reaction once; a
// replay of the subject finds the roll already paid for. The engine has no
// positions, so a reactor that isn't the roller needs the table's word that
// the roller is within range. The new roll stands, whether it succeeds or
// fails (playing-the-game.md, "Advantage and Disadvantage": Advantage and
// Disadvantage on the same roll cancel).

import type { AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { Condition } from "@dnd/shared/game-facts";
import { movementFeet, type ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { Brand } from "effect";

import type {
  BattleD20TestRoll,
  BattleD20TestRollKey,
  BattleFailedSavingThrowReactionRerollDecision,
  BattleFailedSavingThrowReactionRerollOption,
  BattleRolledOutcomeD20TestRerollDecision,
  BattleSavingThrowRerollHoleOptions,
  BattleState,
} from "../battle-state-execution.ts";
import { FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND } from "../battle-state-execution.ts";
import { failedSavingThrowReactionRerollBindings } from "../character-execution-queries.ts";
import type { CombatantId } from "../identity.ts";
import {
  combatantCanTakeReactions,
  isCharacterBattleCreatureState,
} from "./creature-state-execution.ts";
import { d20DieFaceIsValid } from "./d20-test-natural-one-reroll.ts";
import {
  battleStateWithD20TestSourceTaken,
  d20TestSourceTakeOnRoll,
  type D20TestSpendRecord,
  type D20TestSpendScope,
} from "./d20-test-source-spend.ts";
import { barrierSeparates } from "./enclosing-barrier.ts";

const FAILED_SAVING_THROW_REACTION_REROLL_SPEND_RECORD =
  "acceptedFailedSavingThrowReactionRerolls" satisfies D20TestSpendRecord;

export const FAILED_SAVING_THROW_REACTION_REROLL_NOT_FAILED_MESSAGE =
  "A failed saving throw Reaction reroll decides only on a saving throw that stands failed.";
export const FAILED_SAVING_THROW_REACTION_REROLL_UNAVAILABLE_MESSAGE =
  "A failed saving throw Reaction reroll needs a reactor the hole offers it to, with its Reaction, against an effect that applies one of its conditions.";
export const FAILED_SAVING_THROW_REACTION_REROLL_RANGE_MESSAGE =
  "A failed saving throw Reaction reroll by a creature other than the roller must state that the roller is within its range; the roller's own needs no range.";
export const FAILED_SAVING_THROW_REACTION_REROLL_MODE_MESSAGE =
  "A failed saving throw Reaction reroll's new roll must have the mode the hole states: two d20s with Advantage, or one d20 when a Disadvantage on the save cancels it.";

/** What a save hole says about the save the reroll would replace. */
export type FailedSavingThrowReactionRerollContext = {
  /** The conditions the save's effect applies to a creature that fails it. */
  readonly failedSaveConditions: ReadonlyNonEmptyArray<Condition>;
  /** The roller's mode on the save, as the hole states it. */
  readonly rollerRollMode: AttackRollMode | undefined;
  /** Reactors an earlier outcome of the same fill already took the reroll from. */
  readonly committedReactorIds: readonly CombatantId[];
  /**
   * Whether a replayed subject had this answer before its Reaction window. A
   * decline made then stands, whatever the Reaction was spent on since, and so
   * does the new roll, whatever changed the save's roll mode since.
   */
  readonly recorded: boolean;
};

/**
 * The mode of the new roll: Advantage, unless a Disadvantage on the save
 * cancels it. A "normal" projection means both applied.
 */
function newRollMode(
  rollerRollMode: AttackRollMode | undefined,
): BattleFailedSavingThrowReactionRerollOption["newRollMode"] {
  return rollerRollMode === "disadvantage" || rollerRollMode === "normal"
    ? "normal"
    : "advantage";
}

/** The state with the reactor's Reaction for this round taken. */
function stateWithReactionSpent(
  state: BattleState,
  reactorId: CombatantId,
): BattleState {
  const reactor = state.combatants.get(reactorId);
  /* v8 ignore next -- @preserve -- A checked reroll names a reactor the hole offered it to. */
  if (reactor === undefined) return state;
  return {
    ...state,
    combatants: new Map(state.combatants).set(reactorId, {
      ...reactor,
      reactionAvailable: false,
    }),
  };
}

/** The reactor an earlier pass of the subject paid for this roll, if any. */
function reactorTakenOnRoll(
  state: BattleState,
  scope: D20TestSpendScope,
  roll: BattleD20TestRollKey,
): CombatantId | undefined {
  return d20TestSourceTakeOnRoll({
    state,
    scope,
    record: FAILED_SAVING_THROW_REACTION_REROLL_SPEND_RECORD,
    roll,
  })?.reactorId;
}

/**
 * The reactors that could have this failed save rerolled, one option each:
 * creatures whose feature names a condition the save's effect applies, that
 * can take a Reaction (or already paid for this roll on an earlier pass).
 */
export function failedSavingThrowReactionRerollOptions(input: {
  readonly state: BattleState;
  readonly scope: D20TestSpendScope;
  readonly roll: BattleD20TestRollKey;
  readonly context: FailedSavingThrowReactionRerollContext | undefined;
}): readonly BattleFailedSavingThrowReactionRerollOption[] {
  const { state, scope, roll, context } = input;
  if (context === undefined) return [];
  const paidReactorId = reactorTakenOnRoll(state, scope, roll);
  const reactors = [...state.combatants.values()].filter(
    ({ combatantId }) => !barrierSeparates(state, combatantId, roll.rollerId),
  );
  return reactors.flatMap((reactor) => {
    if (!isCharacterBattleCreatureState(reactor)) return [];
    const reactorId = reactor.combatantId;
    const canReact =
      paidReactorId === reactorId ||
      (paidReactorId === undefined &&
        !context.committedReactorIds.includes(reactorId) &&
        combatantCanTakeReactions(state, reactor));
    if (!canReact) return [];
    const binding = failedSavingThrowReactionRerollBindings(
      reactor.origin.execution,
    ).find(({ reroll }) =>
      reroll.againstEffectApplyingAnyOf.some((condition) =>
        context.failedSaveConditions.includes(condition),
      ),
    );
    if (binding === undefined) return [];
    return [
      {
        effectKind: FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND,
        label: "Failed saving throw Reaction reroll",
        reactorId,
        rollerId: roll.rollerId,
        procedureRef: binding.procedureRef,
        rangeFeet: movementFeet(binding.reroll.rangeFeet),
        reactorWithinRangeFact:
          reactorId === roll.rollerId ? "notRequired" : "required",
        newRollMode: newRollMode(context.rollerRollMode),
      },
    ];
  });
}

function newRollHasMode(
  d20TestRoll: BattleD20TestRoll,
  mode: BattleFailedSavingThrowReactionRerollOption["newRollMode"],
): boolean {
  if (mode === "normal")
    return (
      d20TestRoll.tag === "single" &&
      d20DieFaceIsValid(Number(d20TestRoll.naturalD20))
    );
  return (
    d20TestRoll.tag === "multiple" &&
    d20TestRoll.rollMode === "advantage" &&
    d20DieFaceIsValid(Number(d20TestRoll.first)) &&
    d20DieFaceIsValid(Number(d20TestRoll.second))
  );
}

/**
 * The issue with a failed saving throw Reaction reroll decision on the save
 * as it stands, if any.
 */
export function failedSavingThrowReactionRerollIssue(input: {
  readonly options: readonly BattleFailedSavingThrowReactionRerollOption[];
  readonly succeeded: boolean;
  readonly recorded: boolean;
  readonly decision: BattleFailedSavingThrowReactionRerollDecision;
}): string | null {
  const { decision } = input;
  if (input.succeeded)
    return FAILED_SAVING_THROW_REACTION_REROLL_NOT_FAILED_MESSAGE;
  if (decision.kind === "decline")
    return input.recorded || input.options.length > 0
      ? null
      : FAILED_SAVING_THROW_REACTION_REROLL_UNAVAILABLE_MESSAGE;
  return takenRerollIssue({ ...input, decision });
}

/** Why a reactor can't take the reroll so, unless its answer was accepted before. */
function takenRerollIssue({
  options,
  recorded,
  decision,
}: {
  readonly options: readonly BattleFailedSavingThrowReactionRerollOption[];
  readonly recorded: boolean;
  readonly decision: Extract<
    BattleFailedSavingThrowReactionRerollDecision,
    { readonly kind: "reroll" }
  >;
}): string | null {
  const option = options.find(
    (candidate) => candidate.reactorId === decision.reactorId,
  );
  if (option === undefined)
    return FAILED_SAVING_THROW_REACTION_REROLL_UNAVAILABLE_MESSAGE;
  if (recorded) return null;
  const statesRange = decision.reactorWithinRange === true;
  if (statesRange !== (option.reactorWithinRangeFact === "required"))
    return FAILED_SAVING_THROW_REACTION_REROLL_RANGE_MESSAGE;
  return newRollHasMode(decision.replacement.d20TestRoll, option.newRollMode)
    ? null
    : FAILED_SAVING_THROW_REACTION_REROLL_MODE_MESSAGE;
}

/** The reactor of the decision that took the reroll, if one did. */
export function failedSavingThrowReactionRerollReactor(
  decisions: readonly BattleRolledOutcomeD20TestRerollDecision[] | undefined,
): CombatantId | undefined {
  for (const decision of decisions ?? []) {
    if (
      decision.effectKind === FAILED_SAVING_THROW_REACTION_REROLL_EFFECT_KIND &&
      decision.kind === "reroll"
    )
      return decision.reactorId;
  }
  return undefined;
}

/**
 * Whether an admitted roll spends a reactor's Reaction for the reroll. Only
 * {@link failedSavingThrowReactionRerollUseForRoll} makes one, so the spend
 * follows a checked decision.
 */
export type FailedSavingThrowReactionRerollUse = Brand.Branded<
  | { readonly spends: false }
  | {
      readonly spends: true;
      readonly scope: D20TestSpendScope;
      readonly roll: BattleD20TestRollKey;
      readonly reactorId: CombatantId;
    },
  "FailedSavingThrowReactionRerollUse"
>;
const FailedSavingThrowReactionRerollUse =
  Brand.nominal<FailedSavingThrowReactionRerollUse>();

/** A roll that spends no Reaction for a reroll. */
export const NO_FAILED_SAVING_THROW_REACTION_REROLL_USE: FailedSavingThrowReactionRerollUse =
  FailedSavingThrowReactionRerollUse({ spends: false });

/**
 * The Reaction use of a roll whose reroll decisions were checked: it spends
 * when a reactor took the reroll and an earlier pass of the subject hasn't
 * already paid for this roll.
 */
export function failedSavingThrowReactionRerollUseForRoll(input: {
  readonly state: BattleState;
  readonly scope: D20TestSpendScope;
  readonly roll: BattleD20TestRollKey;
  readonly reactorId: CombatantId | undefined;
}): FailedSavingThrowReactionRerollUse {
  return input.reactorId !== undefined &&
    reactorTakenOnRoll(input.state, input.scope, input.roll) === undefined
    ? FailedSavingThrowReactionRerollUse({
        spends: true,
        scope: input.scope,
        roll: input.roll,
        reactorId: input.reactorId,
      })
    : NO_FAILED_SAVING_THROW_REACTION_REROLL_USE;
}

/**
 * Spends the reactor's Reaction for an admitted roll that took the reroll,
 * and records the roll for the rest of the subject. On a replay of the
 * subject the same roll finds it already paid and changes nothing.
 */
export function battleStateAfterFailedSavingThrowReactionReroll(
  state: BattleState,
  use: FailedSavingThrowReactionRerollUse,
): BattleState {
  if (
    !use.spends ||
    reactorTakenOnRoll(state, use.scope, use.roll) !== undefined
  )
    return state;
  return battleStateWithD20TestSourceTaken({
    state: stateWithReactionSpent(state, use.reactorId),
    scope: use.scope,
    record: FAILED_SAVING_THROW_REACTION_REROLL_SPEND_RECORD,
    taken: { ...use.roll, reactorId: use.reactorId },
  });
}

/** The saving throw hole, asked again with the reactors that could have it rerolled. */
export function savingThrowHoleWithFailedSavingThrowReactionRerollOptions<
  T extends BattleSavingThrowRerollHoleOptions,
>(
  hole: T,
  options: ReadonlyNonEmptyArray<BattleFailedSavingThrowReactionRerollOption>,
): T {
  return { ...hole, failedSavingThrowReactionRerolls: options };
}
