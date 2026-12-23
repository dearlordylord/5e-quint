import { battleCreatureWithSpellActiveEffects } from "../active-effect/lifecycle.ts";
import type {
  BattleCreatureState,
  BattleFill,
  BattleResolutionResult,
  BattleState,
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
