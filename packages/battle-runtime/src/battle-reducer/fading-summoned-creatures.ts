// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_SUMMONING
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-summoning
//
// Summoned creatures that fade once their spell is over (ASSUMPTIONS.md A223).
// RAW: .references/srd-5.2.1/spells.md, "Phantom Steed" ("When the spell ends,
// the steed gradually fades, giving the rider 1 minute to dismount. The spell
// ends early if the steed takes any damage.").

import { Round } from "@dnd/shared/types";

import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import { spellOfSummonedCreatureIsOver } from "./summoned-creatures.ts";

/** The battle once damage has ended the spell that keeps the creature there. */
export function battleAfterDamageToSummonedCreature(
  state: BattleState,
  creatureId: CombatantId,
): BattleState {
  const creature = state.combatants.get(creatureId);
  return creature?.summoning?.departure.spellEndsWhenDamaged === true
    ? battleWithCreature(state, {
        ...creature,
        activeEffects: creature.activeEffects.filter(
          ({ kind }) => kind !== "spellBroughtCreature",
        ),
      })
    : state;
}

/**
 * The battle with every creature whose spell is over fading, and those that
 * have faded for as long as their spell says gone.
 */
export function battleWithFadingCreatures(state: BattleState): BattleState {
  return [...state.combatants.values()].reduce((battle, creature) => {
    const faded = creatureAsItFades(creature, state.initiative.round);
    return faded === creature ? battle : battleWithCreature(battle, faded);
  }, state);
}

function creatureAsItFades(
  creature: BattleCreatureState,
  round: Round,
): BattleCreatureState {
  const { summoning } = creature;
  if (summoning === undefined || !spellOfSummonedCreatureIsOver(creature))
    return creature;
  const { fadeTicks } = summoning.departure;
  if (fadeTicks === undefined) return creature;
  const goneInRound = summoning.fading?.goneInRound ?? Round(round + fadeTicks);
  const gone = round >= goneInRound;
  return summoning.fading?.gone === gone
    ? creature
    : {
        ...creature,
        summoning: { ...summoning, fading: { goneInRound, gone } },
      };
}
