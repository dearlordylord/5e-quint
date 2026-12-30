// What Battle Runtime tells the rule kernel, and what it keeps of the answer.
// Who has which rule is worked out from the battle at every question.
import type {
  BattleInterruptCheckpointInput,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import type { SpellCombiningKey } from "../procedure-execution/spell-combining-key.ts";
import type { RuleBegun, RuleKernel } from "../rule-kernel.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";

/** A Reaction spell, as far as published rules are concerned. */
type ReactionSpell = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly spellCombiningKey?: SpellCombiningKey;
};

type RuleAnswer = {
  readonly spellCombiningKey: SpellCombiningKey;
  readonly begun: readonly RuleBegun<CombatantId>[];
};

export type RuleReactions = {
  /** Whether a published rule, and not Runtime, says when this is cast. */
  readonly publishes: (spell: ReactionSpell) => boolean;
  /** What this creature's casting would begin, if its rule answers the window. */
  readonly answer: (
    frame: BattleInterruptCheckpointInput,
    reactorId: CombatantId,
    spell: ReactionSpell,
  ) => RuleAnswer | undefined;
};

export function ruleReactions(kernel: RuleKernel): RuleReactions {
  return {
    publishes: ({ spellCombiningKey: rule }) =>
      rule !== undefined && kernel.publishes(rule),
    answer(frame, on, { spellCombiningKey }) {
      if (spellCombiningKey === undefined || frame.trigger !== "attackHit")
        return undefined;
      const begun = kernel.answer(
        {
          kind: "attack_hit",
          attacker: frame.attackerId,
          target: frame.targetId,
        },
        { rule: spellCombiningKey, on },
      );
      return begun && { spellCombiningKey, begun };
    },
  };
}

/** Everything a rule has begun, kept as effects that Runtime reads by itself. */
export function stateAfterRuleBegins(
  state: BattleState,
  { spellCombiningKey, begun }: RuleAnswer,
  source: {
    readonly casterId: CombatantId;
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
  },
): BattleState {
  return begun
    .flatMap(({ on, untilStartOfNextTurnOf, states }) =>
      states.map(({ effect }) => ({ on, untilStartOfNextTurnOf, effect })),
    )
    .reduce((current, { on, untilStartOfNextTurnOf, effect }) => {
      const owner = current.combatants.get(on);
      if (owner === undefined) return current;
      const allocation = allocateBattleEffectOccurrenceForCreature({
        owner,
        effect: {
          kind: "spellArmorClassBonus",
          sourceProcedureRef: source.sourceProcedureRef,
          sourceCombatantId: source.casterId,
          spellCombiningKey,
          bonus: effect.bonus,
          negatesRepeatedDamageAllocation: false,
          expiresAt: {
            kind: "startOfTurn",
            combatantId: untilStartOfNextTurnOf,
          },
        },
      });
      return {
        ...current,
        combatants: new Map(current.combatants).set(on, {
          ...allocation.owner,
          activeEffects: [...allocation.owner.activeEffects, allocation.effect],
        }),
      };
    }, state);
}
