// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_SUMMONING
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-summoning
//
// Creatures that a spell brought into the battle, and what ends their stay.
// RAW: .references/srd-5.2.1/spells.md, "Find Steed" ("If you already have a
// steed from this spell, the steed is replaced by the new one. ... The steed
// disappears if it drops to 0 Hit Points or if you die."), and "Giant Insect"
// ("The creature disappears when it drops to 0 Hit Points or when the spell
// ends.").

import { activeEffectOutlivesSource } from "../active-effect/source.ts";
import type { SpellBroughtCreatureEffect } from "../active-effect/types.ts";
import type { StatBlockCombatantTemplate } from "../stat-block-combatant-template.ts";
import type {
  BattleCreatureState,
  BattleCreatureSummoning,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import {
  sameSpellCombiningKey,
  type SpellCombiningKey,
} from "../procedure-execution/spell-combining-key.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";

type SummoningBattle = Pick<BattleState, "combatants">;

/**
 * Whether the creature has to leave the battle, because what its spell says
 * ends its stay has happened. It is off the battlefield from then on, and is
 * removed once no procedure is open.
 */
export function summonedCreatureIsLeaving(
  state: SummoningBattle,
  creature: BattleCreatureState,
): boolean {
  if (creature.summoning === undefined) return false;
  const { departure, summonerId } = creature.summoning;
  const summoner = state.combatants.get(summonerId);
  return (
    (departure.atZeroHitPoints && zeroHpLifecycleIsTerminal(creature)) ||
    (departure.whenSummonerDies &&
      summoner !== undefined &&
      zeroHpLifecycleIsTerminal(summoner)) ||
    hasDisappearedWithItsSpell(creature, creature.summoning)
  );
}

/** At once, or when it has faded. */
function hasDisappearedWithItsSpell(
  creature: BattleCreatureState,
  { departure, fading }: BattleCreatureSummoning,
): boolean {
  return departure.fadeTicks === undefined
    ? spellOfSummonedCreatureIsOver(creature)
    : fading?.gone === true;
}

/** Whether the spell that has to last for the creature to stay has ended. */
export function spellOfSummonedCreatureIsOver(
  creature: BattleCreatureState,
): boolean {
  return (
    creature.summoning?.departure.whenSpellEnds === true &&
    spellBroughtCreatureEffect(creature) === undefined
  );
}

/** The spell that keeps the creature in the battle, while it lasts. */
function spellBroughtCreatureEffect({
  activeEffects,
}: BattleCreatureState): SpellBroughtCreatureEffect | undefined {
  return activeEffects.find((effect) => effect.kind === "spellBroughtCreature");
}

/**
 * The creatures that stay no longer than spells whose effects end when their
 * casters leave the battle, for the casters who leave.
 */
export function creaturesLeavingWithSummoners(
  state: SummoningBattle,
  summonerIds: ReadonlySet<CombatantId>,
): readonly CombatantId[] {
  return [...state.combatants.values()].flatMap((creature) => {
    const spell = spellBroughtCreatureEffect(creature);
    return spell !== undefined &&
      summonerIds.has(spell.sourceCombatantId) &&
      !activeEffectOutlivesSource(spell)
      ? [creature.combatantId]
      : [];
  });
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
