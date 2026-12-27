// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.WOUND_ON_HIT
// The wound a stat block attack's hit leaves: who has one, and what gives and
// closes it.
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Bearded Devil, "Infernal
// Glaive": "While wounded, the target loses 5 (1d10) Hit Points at the start of
// each of its turns. The wound closes after 1 minute, after a spell restores
// Hit Points to the target, or after the target or a creature within 5 feet of
// it takes an action to stanch the wound, doing so by succeeding on a DC 12
// Wisdom (Medicine) check."
import type {
  BattleActiveEffect,
  WoundActiveEffect,
  WoundKind,
} from "../active-effect/types.ts";
import type { StatBlockAttackWound } from "../battle-action-options.ts";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import type {
  BattleStatBlockProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import { applyHpHealing } from "./damage-apply.ts";
import { creatureWithSpellHitPointsToShare } from "./summoner-healing-link.ts";

function isWoundEffect(
  effect: BattleActiveEffect,
): effect is WoundActiveEffect & BattleActiveEffect {
  return effect.kind === "wound";
}

export function woundEffects(
  creature: BattleCreatureState | undefined,
): readonly WoundActiveEffect[] {
  return creature?.activeEffects.filter(isWoundEffect) ?? [];
}

export function creatureHasWound(
  creature: BattleCreatureState,
  woundKind: WoundKind,
): boolean {
  return woundEffects(creature).some((wound) => wound.woundKind === woundKind);
}

/** The wounds a creature can have stanched: a dead one's stay as they are. */
export function stanchableWounds(
  creature: BattleCreatureState | undefined,
): readonly WoundActiveEffect[] {
  return creature === undefined || zeroHpLifecycleIsTerminal(creature)
    ? []
    : woundEffects(creature);
}

/** The battle once a hit has left its wound on the target. */
export function battleWithStatBlockAttackWound(
  state: BattleState,
  target: BattleCreatureState,
  hit: {
    readonly attackerId: CombatantId;
    readonly procedureRef: BattleStatBlockProcedureExecutionRef;
    readonly wound: StatBlockAttackWound;
  },
): BattleState {
  const { woundKind, turnStartHitPointLoss, stanchCheck, durationTicks } =
    hit.wound;
  const { owner, effect } = allocateBattleEffectOccurrenceForCreature({
    owner: target,
    effect: {
      kind: "wound",
      sourceProcedureRef: hit.procedureRef,
      sourceCombatantId: hit.attackerId,
      outlivesSource: true,
      woundKind,
      turnStartHitPointLoss,
      stanchCheck,
      expiresAt: { kind: "duration", durationTicks },
    },
  });
  return battleWithCreature(state, {
    ...owner,
    activeEffects: [...owner.activeEffects, effect],
  });
}

/** The battle once a creature has stanched the wound. */
export function battleWithWoundClosed(
  state: BattleState,
  targetId: CombatantId,
  wound: WoundActiveEffect,
): BattleState {
  const target = state.combatants.get(targetId);
  return target === undefined
    ? state
    : battleWithCreature(state, {
        ...target,
        activeEffects: target.activeEffects.filter(
          ({ effectRef }) => effectRef !== wound.effectRef,
        ),
      });
}

/**
 * The creature after a spell restores Hit Points to it, which closes its
 * wounds. A spell that restores none leaves them open. A creature that shares
 * its summoner's healing gets as much once the spell is done.
 */
export function applySpellHpHealing(
  battle: CombatantConditionsBattle,
  creature: BattleCreatureState,
  healingAmount: number,
): BattleCreatureState {
  const healed = creatureWithSpellHitPointsToShare(
    battle,
    creature,
    applyHpHealing(battle, creature, healingAmount),
  );
  return healed === creature || woundEffects(healed).length === 0
    ? healed
    : {
        ...healed,
        activeEffects: healed.activeEffects.filter(
          (effect) => !isWoundEffect(effect),
        ),
      };
}
