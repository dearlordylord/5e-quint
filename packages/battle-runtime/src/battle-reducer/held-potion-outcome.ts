import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { Result } from "effect";
import { battleCreatureWithSpellActiveEffects } from "../active-effect/lifecycle.ts";
import {
  validateRolledDiceFillForDiceExpr,
  type BattleCreatureState,
  type BattleFill,
  type BattleResolutionResult,
  type BattleState,
  type BattleUnitFeatureRollHole,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import {
  allocateBattleEffectOccurrenceForCreature,
  type BattleActiveEffectOccurrenceTemplate,
} from "../effect-execution-ref.ts";
import type { CombatantId } from "../identity.ts";
import { invalidResult } from "./result-helpers.ts";

export type HeldPotionSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "consumeHeldPotion";
  }
>;

/** What a swallowed potion's outcome works on. */
export type PotionOutcomeInput = {
  /** The battle before the potion was used, which an open question keeps. */
  readonly opening: BattleState;
  /** The battle once the potion is used up, which the outcome changes. */
  readonly used: BattleState;
  readonly subject: HeldPotionSubject;
  readonly recipient: BattleCreatureState;
  /** The answers to what the outcome asks. */
  readonly fills: readonly BattleFill[];
  /** The key of one of the outcome's holes. */
  readonly holeKey: (phase: string) => string;
};

export type PotionOutcomeResolution =
  | { readonly tag: "ok"; readonly state: BattleState }
  | { readonly tag: "result"; readonly result: BattleResolutionResult };

type PotionDice = Parameters<typeof validateRolledDiceFillForDiceExpr>[1];
type PotionRoll = Extract<BattleFill, { readonly kind: "rolledDice" }>;

type PotionOutcomePending = Extract<
  PotionOutcomeResolution,
  { readonly tag: "result" }
>;

export function potionOutcomeResult(
  result: BattleResolutionResult,
): PotionOutcomePending {
  return { tag: "result", result };
}

export function invalidPotionFill(
  { opening }: PotionOutcomeInput,
  message: string,
): PotionOutcomePending {
  return potionOutcomeResult(invalidResult(opening, "invalidFill", message));
}

/** Settles an outcome that asks for nothing more than who swallows the potion. */
export function potionWithoutQuestions(
  input: PotionOutcomeInput,
  state: () => BattleState,
): PotionOutcomeResolution {
  return input.fills.length > 0
    ? invalidPotionFill(
        input,
        "This potion asks only for the creature that swallows it.",
      )
    : { tag: "ok", state: state() };
}

/** The hole for dice an outcome rolls. */
export function potionRollHole(
  { holeKey }: PotionOutcomeInput,
  phase: string,
  label: string,
): BattleUnitFeatureRollHole {
  const key = holeKey(phase);
  return {
    kind: "rolledDice",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label,
  };
}

/** The roll that answers the hole with these dice, or why the fill doesn't. */
export function potionRoll(
  fill: BattleFill,
  hole: BattleUnitFeatureRollHole,
  amount: PotionDice,
): Result.Result<PotionRoll, string> {
  if (
    fill.kind !== "rolledDice" ||
    fill.holeId !== hole.holeId ||
    fill.weaponDamageDiceRollChoice !== undefined
  )
    return Result.fail(`The roll does not answer: ${hole.label}.`);
  const issue = validateRolledDiceFillForDiceExpr(fill, amount);
  return issue === null ? Result.succeed(fill) : Result.fail(issue);
}

export function stateWithCreature(
  state: BattleState,
  creatureId: CombatantId,
  creature: BattleCreatureState,
): BattleState {
  return {
    ...state,
    combatants: new Map(state.combatants).set(creatureId, creature),
  };
}

export function creatureWithPotionEffect(
  creature: BattleCreatureState,
  effect: BattleActiveEffectOccurrenceTemplate,
): BattleCreatureState {
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: creature,
    effect,
  });
  return battleCreatureWithSpellActiveEffects(allocation.owner, [
    ...allocation.owner.activeEffects,
    allocation.effect,
  ]);
}
