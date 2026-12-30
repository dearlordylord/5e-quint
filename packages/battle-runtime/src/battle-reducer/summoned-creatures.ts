// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_SUMMONING
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-summoning
//
// Creatures that a spell brought into the battle, and what ends their stay.
// RAW: .references/srd-5.2.1/spells.md, "Find Steed" ("If you already have a
// steed from this spell, the steed is replaced by the new one. ... The steed
// disappears if it drops to 0 Hit Points or if you die."), "Find Familiar"
// ("When the familiar drops to 0 Hit Points, it disappears.").

import type { StatBlockCombatantTemplate } from "../stat-block-combatant-template.ts";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import {
  sameSpellCombiningKey,
  type SpellCombiningKey,
} from "../procedure-execution/spell-combining-key.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";

type SummoningBattle = Pick<BattleState, "combatants">;
/** What tells whether a creature that a spell brought is still there. */
export type SummonedCreaturesBattle = Pick<
  BattleState,
  "combatants" | "companions"
>;

/**
 * Whether the creature has to leave the battle, because what its spell says
 * ends its stay has happened. It is off the battlefield from then on, and is
 * removed once no procedure is open.
 */
export function summonedCreatureIsLeaving(
  state: SummonedCreaturesBattle,
  creature: BattleCreatureState,
): boolean {
  if (familiarHasDropped(state, creature)) return true;
  if (creature.summoning === undefined) return false;
  const { departure, summonerId } = creature.summoning;
  const summoner = state.combatants.get(summonerId);
  return (
    (departure.atZeroHitPoints && zeroHpLifecycleIsTerminal(creature)) ||
    (departure.whenSummonerDies &&
      summoner !== undefined &&
      zeroHpLifecycleIsTerminal(summoner))
  );
}

/** Whether the creature is a familiar that dropped to 0 Hit Points. */
export function familiarHasDropped(
  { companions }: Pick<BattleState, "companions">,
  { combatantId, hp }: BattleCreatureState,
): boolean {
  return (
    Number(hp) === 0 &&
    [...companions.values()].some(
      (companion) =>
        companion.status === "present" && companion.combatantId === combatantId,
    )
  );
}

/** The creatures that another casting of the summoner's spell replaces. */
export function creaturesReplacedBySummoning(
  state: SummoningBattle,
  summonerId: CombatantId,
  spellCombiningKey: SpellCombiningKey,
): readonly CombatantId[] {
  return [...state.combatants.values()].flatMap(({ combatantId, summoning }) =>
    summoning?.departure.whenSummonedAgain === true &&
    summoning.summonerId === summonerId &&
    sameSpellCombiningKey(summoning.spellCombiningKey, spellCombiningKey)
      ? [combatantId]
      : [],
  );
}

/** Whether a creature in the battle has the id, or a dismissed one returns with it. */
export function combatantIdIsTaken(
  state: Pick<BattleState, "combatants" | "companions">,
  id: CombatantId,
): boolean {
  return (
    state.combatants.has(id) ||
    [...state.companions.values()].some(
      (companion) =>
        companion.status === "temporarilyDismissed" &&
        companion.reappearanceCombatantId === id,
    )
  );
}

/** The creatures the summoner's spell can bring in, in the order of its forms. */
export function summonableCreatureTemplates(
  { origin }: BattleCreatureState,
  procedureRef: BattleProcedureExecutionRef,
): readonly StatBlockCombatantTemplate[] {
  return origin.kind === "character"
    ? (origin.spellcasting?.summonableCreatures?.find(
        (summonable) => summonable.procedureRef === procedureRef,
      )?.templates ?? [])
    : [];
}
