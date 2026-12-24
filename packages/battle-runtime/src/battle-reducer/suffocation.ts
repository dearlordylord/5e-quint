// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ATTACH_ON_HIT
// Suffocating under a monster that covers the creature (ASSUMPTIONS A154).
// RAW: .references/srd-5.2.1/rules-glossary.md, "Suffocation [Hazard]": "[...]
// gains 1 Exhaustion level at the end of each of its turns. When a creature can
// breathe again, it removes all levels of Exhaustion it gained from
// suffocating." "Exhaustion [Condition]": "You die if your Exhaustion level is
// 6."
import type { BattleState } from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import {
  isCoveringEffect,
  withExhaustionLevelsGained,
} from "./monster-holds.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import { battleAfterCreatureDies } from "./damage-apply.ts";
import { exhaustionLevelAfterOneMore } from "./exhaustion.ts";
import { creatureIsImmuneToExhaustion } from "./staged-save-condition-target-facts.ts";

/**
 * The battle once a creature that suffocates has ended its turn: it gains one
 * level, however many monsters cover it. The sixth kills it, unless Death Ward
 * negates that: the creature then stays at five.
 */
export function battleAfterTurnSuffocating(
  state: BattleState,
  creatureId: CombatantId,
): BattleState {
  const creature = state.combatants.get(creatureId);
  const suffocation = creature?.activeEffects.find(isCoveringEffect);
  if (
    creature === undefined ||
    suffocation === undefined ||
    zeroHpLifecycleIsTerminal(creature) ||
    creatureIsImmuneToExhaustion(state, creature)
  ) {
    return state;
  }
  const exhaustionLevel = exhaustionLevelAfterOneMore(creature.exhaustionLevel);
  return exhaustionLevel === undefined
    ? battleAfterCreatureDies(state, creature)
    : battleWithCreature(state, {
        ...creature,
        exhaustionLevel,
        activeEffects: creature.activeEffects.map((effect) =>
          effect === suffocation
            ? withExhaustionLevelsGained(suffocation, 1)
            : effect,
        ),
      });
}
