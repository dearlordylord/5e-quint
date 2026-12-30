// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ATTACH_ON_HIT
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SMOTHERING_GRAPPLE
// What a monster that holds on to a creature does to it for as long as it
// does: one attached to it (ASSUMPTIONS A154), or one smothering it in a
// grapple (ASSUMPTIONS A158). When a hold ends without anyone ending it is
// here too.
import { NonNegativeInteger } from "@dnd/shared/types";

import type {
  AttachedMonsterActiveEffect,
  BattleActiveEffect,
  SmotheringGrappleActiveEffect,
} from "../active-effect/types.ts";
import type {
  StatBlockAttackActionOption,
  StatBlockAttackSmothering,
} from "../battle-action-options.ts";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import {
  isBattleStatBlockProcedureExecutionRef,
  type CombatantId,
} from "../identity.ts";
import { statBlockProcedureBinding } from "../stat-block-execution-state.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import { isAttachedMonsterEffect } from "./attachments.ts";
import { combatantIsAwayFromBattlefield } from "./away-from-battlefield.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import { barrierSeparates } from "./enclosing-barrier.ts";
import { reducedExhaustionLevel } from "./exhaustion.ts";

type MonsterHoldEffect = (
  | AttachedMonsterActiveEffect
  | SmotheringGrappleActiveEffect
) &
  BattleActiveEffect;

/** A monster's hold, with the creature it is on. */
export type BattleMonsterHold = {
  readonly hostId: CombatantId;
  readonly effect: MonsterHoldEffect;
};

function isMonsterHoldEffect(
  effect: BattleActiveEffect,
): effect is MonsterHoldEffect {
  return isAttachedMonsterEffect(effect) || effect.kind === "smotheringGrapple";
}

function battleMonsterHolds({
  combatants,
}: Pick<BattleState, "combatants">): readonly BattleMonsterHold[] {
  return [...combatants.values()].flatMap(({ combatantId, activeEffects }) =>
    activeEffects
      .filter(isMonsterHoldEffect)
      .map((effect) => ({ hostId: combatantId, effect })),
  );
}

/**
 * The creatures that take the damage this monster takes: "the cloaker halves
 * the damage it takes (round down), and the target takes the same amount of
 * damage", and the same for the rug that smothers its target. One that has
 * died takes none, even before the hold is cleared away.
 */
export function heldCreaturesSharingDamage(
  state: Pick<BattleState, "combatants">,
  monsterId: CombatantId,
): readonly CombatantId[] {
  return battleMonsterHolds(state)
    .filter(
      ({ hostId, effect }) =>
        effect.sourceCombatantId === monsterId &&
        (effect.kind === "smotheringGrapple" ||
          effect.halvesDamageAndTargetTakesTheSame === true) &&
        isAliveInBattle(state, hostId),
    )
    .map(({ hostId }) => hostId);
}

/** The battle once the grapple that has just taken hold smothers its target. */
export function battleWithSmotheredCreature(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly target: BattleCreatureState;
  readonly attack: StatBlockAttackActionOption;
  readonly smothering: StatBlockAttackSmothering;
}): BattleState {
  const { state, attack, smothering } = input;
  const { owner, effect } = allocateBattleEffectOccurrenceForCreature({
    owner: input.target,
    effect: {
      kind: "smotheringGrapple",
      sourceProcedureRef: attack.procedureRef,
      sourceCombatantId: input.attackerId,
      covering: {
        condition: smothering.condition,
        exhaustionLevelsGained: NonNegativeInteger(0),
      },
      turnStartDamage: smothering.turnStartDamage,
      expiresAt: { kind: "untilGrappleEnds" },
    },
  });
  return battleWithCreature(state, {
    ...owner,
    activeEffects: [...owner.activeEffects, effect],
  });
}

/** Whether the creature is in the battle and not dead: a dead one is an object. */
function isAliveInBattle(
  { combatants }: Pick<BattleState, "combatants">,
  creatureId: CombatantId,
): boolean {
  const creature = combatants.get(creatureId);
  return creature !== undefined && !zeroHpLifecycleIsTerminal(creature);
}

type CoveringEffect = MonsterHoldEffect & {
  readonly covering: NonNullable<MonsterHoldEffect["covering"]>;
};

/** Whether this is a monster that covers the creature, which suffocates it. */
export function isCoveringEffect(
  effect: BattleActiveEffect,
): effect is CoveringEffect {
  return isMonsterHoldEffect(effect) && effect.covering !== undefined;
}

/** The effect once suffocating under it has given its creature more levels. */
export function withExhaustionLevelsGained(
  effect: CoveringEffect,
  levels: number,
): CoveringEffect {
  const { covering } = effect;
  return {
    ...effect,
    covering: {
      ...covering,
      exhaustionLevelsGained: NonNegativeInteger(
        covering.exhaustionLevelsGained + levels,
      ),
    },
  };
}

/** The battle once this hold has ended. */
export function battleWithoutMonsterHold(
  state: BattleState,
  { hostId, effect: ended }: BattleMonsterHold,
): BattleState {
  const host = state.combatants.get(hostId);
  return host === undefined
    ? state
    : battleWithCreature(state, creatureWithoutMonsterHold(host, ended));
}

/**
 * The creature once a monster is off it. One that nothing covers any more "can
 * breathe again, it removes all levels of Exhaustion it gained from
 * suffocating" (rules-glossary.md, "Suffocation"); under another monster that
 * covers it, it keeps them. One that has died loses them too: if it is brought
 * back, nothing covers it.
 */
function creatureWithoutMonsterHold(
  host: BattleCreatureState,
  ended: MonsterHoldEffect,
): BattleCreatureState {
  const activeEffects = host.activeEffects.filter(
    ({ effectRef }) => effectRef !== ended.effectRef,
  );
  const gained =
    ended.covering?.exhaustionLevelsGained ?? NonNegativeInteger(0);
  const stillCovering = activeEffects.find(isCoveringEffect);
  return stillCovering === undefined
    ? {
        ...host,
        exhaustionLevel: reducedExhaustionLevel(host.exhaustionLevel, gained),
        activeEffects,
      }
    : {
        ...host,
        activeEffects: activeEffects.map((effect) =>
          effect === stillCovering
            ? withExhaustionLevelsGained(stillCovering, gained)
            : effect,
        ),
      };
}

/** The creature once no monster holds on to it any more. */
export function creatureWithoutMonsterHolds(
  creature: BattleCreatureState,
): BattleCreatureState {
  const hold = creature.activeEffects.find(isMonsterHoldEffect);
  return hold === undefined
    ? creature
    : creatureWithoutMonsterHolds(creatureWithoutMonsterHold(creature, hold));
}

/**
 * The battle without the attachments whose monster, or the creature it is on,
 * is dead, gone, off the battlefield or behind a barrier, or whose monster is
 * in a form without the attack that attached it, and without the
 * smothering whose grapple has ended. Ended grapples must be cleared away
 * first.
 */
export function normalizeBattleMonsterHolds(state: BattleState): BattleState {
  return battleWithoutMonsterHoldsWhere(state, ({ hostId, effect }) =>
    effect.kind === "smotheringGrapple"
      ? !state.grapples.some(
          (link) =>
            "attackProcedureRef" in link &&
            link.attackProcedureRef === effect.sourceProcedureRef &&
            link.grapplerId === effect.sourceCombatantId &&
            link.targetId === hostId,
        )
      : barrierSeparates(state, hostId, effect.sourceCombatantId) ||
        monsterIsInFormWithoutAttack(state, effect) ||
        [hostId, effect.sourceCombatantId].some(
          (id) =>
            !isAliveInBattle(state, id) ||
            combatantIsAwayFromBattlefield(state.combatants.get(id)),
        ),
  );
}

/** Whether a spell's form took the attack that attached the monster. */
function monsterIsInFormWithoutAttack(
  state: BattleState,
  { sourceCombatantId, sourceProcedureRef }: MonsterHoldEffect,
): boolean {
  const monster = state.combatants.get(sourceCombatantId);
  return (
    monster?.trueForm !== undefined &&
    !(
      monster.origin.kind === "statBlock" &&
      isBattleStatBlockProcedureExecutionRef(sourceProcedureRef) &&
      statBlockProcedureBinding(
        monster.origin.execution,
        sourceProcedureRef,
      ) !== undefined
    )
  );
}

/** The battle once these holds have ended. */
export function battleWithoutMonsterHoldsWhere(
  state: BattleState,
  hasEnded: (hold: BattleMonsterHold) => boolean,
): BattleState {
  return battleMonsterHolds(state)
    .filter(hasEnded)
    .reduce(battleWithoutMonsterHold, state);
}
