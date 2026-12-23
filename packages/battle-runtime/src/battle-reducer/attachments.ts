// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ATTACH_ON_HIT
// The monsters attached to creatures: which creature each is on, and when an
// attachment ends without anyone detaching the monster (ASSUMPTIONS A154).
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Stirge, "Proboscis": "[...] and
// the stirge attaches to the target."
import { Match } from "effect";
import type {
  AttachedMonsterActiveEffect,
  BattleActiveEffect,
} from "../active-effect/types.ts";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import { combatantIsAwayFromBattlefield } from "./away-from-battlefield.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import { exhaustionLevelAfterLosing } from "./exhaustion.ts";

type AttachmentBattle = Pick<BattleState, "combatants">;

/** A monster's attachment, with the creature it is on. */
export type BattleAttachment = {
  readonly hostId: CombatantId;
  readonly effect: AttachedMonsterActiveEffect & BattleActiveEffect;
};

export function isAttachedMonsterEffect(
  effect: BattleActiveEffect,
): effect is AttachedMonsterActiveEffect & BattleActiveEffect {
  return effect.kind === "attachedMonster";
}

/** What this monster is attached to. */
export function attachmentsOf(
  state: AttachmentBattle,
  monsterId: CombatantId,
): readonly BattleAttachment[] {
  return battleAttachments(state).filter(
    ({ effect }) => effect.sourceCombatantId === monsterId,
  );
}

/** Every attachment in the battle. */
export function battleAttachments(
  state: AttachmentBattle,
): readonly BattleAttachment[] {
  return [...state.combatants.values()].flatMap(
    ({ combatantId, activeEffects }) =>
      activeEffects
        .filter(isAttachedMonsterEffect)
        .map((effect) => ({ hostId: combatantId, effect })),
  );
}

/**
 * Whether the attacker's own attachments let it attack the creature. The
 * attack that attached it is its `procedureRef`: the Stirge can't make it
 * again, and the Cloaker can only make it against its target. The Darkmantle
 * can attack only its target, with any attack.
 */
export function attachmentsLetAttackTarget(input: {
  readonly state: AttachmentBattle;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef | undefined;
}): boolean {
  const { state, attackerId, targetId, procedureRef } = input;
  return attachmentsOf(state, attackerId).every(({ hostId, effect }) => {
    const attachedByAttack = effect.sourceProcedureRef === procedureRef;
    return Match.value(effect.sourceAttacks).pipe(
      Match.when("cannot_repeat_this_attack", () => !attachedByAttack),
      Match.when(
        "repeats_this_attack_only_against_target",
        () => !attachedByAttack || targetId === hostId,
      ),
      Match.when(
        "attacks_only_target_with_advantage",
        () => targetId === hostId,
      ),
      Match.exhaustive,
    );
  });
}

/** Whether being attached to the creature gives the attacker Advantage on it. */
export function attachmentGivesAttackRollAdvantage(
  state: AttachmentBattle,
  attackerId: CombatantId,
  targetId: CombatantId,
): boolean {
  return attachmentsOf(state, attackerId).some(
    ({ hostId, effect }) =>
      hostId === targetId &&
      effect.sourceAttacks === "attacks_only_target_with_advantage",
  );
}

/**
 * The creatures that take the damage this monster takes (the Cloaker's). One
 * that has died takes none, even before its attachment is cleared away.
 */
export function attachmentHostsSharingDamage(
  state: AttachmentBattle,
  monsterId: CombatantId,
): readonly CombatantId[] {
  return attachmentsOf(state, monsterId)
    .filter(
      ({ hostId, effect }) =>
        effect.halvesDamageAndTargetTakesTheSame === true &&
        isAliveInBattle(state, hostId),
    )
    .map(({ hostId }) => hostId);
}

/** Whether the creature is in the battle and not dead: a dead one is an object. */
function isAliveInBattle(
  { combatants }: AttachmentBattle,
  creatureId: CombatantId,
): boolean {
  const creature = combatants.get(creatureId);
  return creature !== undefined && !zeroHpLifecycleIsTerminal(creature);
}

/** The battle once this attachment has ended. */
export function battleWithoutAttachment(
  state: BattleState,
  { hostId, effect: ended }: BattleAttachment,
): BattleState {
  const host = state.combatants.get(hostId);
  return host === undefined
    ? state
    : battleWithCreature(state, creatureWithoutAttachment(host, ended));
}

/**
 * The creature once a monster is off it. One that nothing covers any more "can
 * breathe again, it removes all levels of Exhaustion it gained from
 * suffocating" (rules-glossary.md, "Suffocation"); under another monster that
 * covers it, it keeps them. One that has died loses them too: if it is brought
 * back, nothing covers it.
 */
function creatureWithoutAttachment(
  host: BattleCreatureState,
  ended: AttachedMonsterActiveEffect,
): BattleCreatureState {
  const activeEffects = host.activeEffects.filter(
    ({ effectRef }) => effectRef !== ended.effectRef,
  );
  const gained = ended.covering?.exhaustionLevelsGained ?? 0;
  const stillCovering = activeEffects.find(isCoveringEffect);
  return stillCovering === undefined
    ? {
        ...host,
        exhaustionLevel: exhaustionLevelAfterLosing(
          host.exhaustionLevel,
          gained,
        ),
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

type CoveringEffect = AttachedMonsterActiveEffect &
  BattleActiveEffect & {
    readonly covering: NonNullable<AttachedMonsterActiveEffect["covering"]>;
  };

/** Whether this is a monster that covers the creature, which suffocates it. */
export function isCoveringEffect(
  effect: BattleActiveEffect,
): effect is CoveringEffect {
  return isAttachedMonsterEffect(effect) && effect.covering !== undefined;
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
      exhaustionLevelsGained: covering.exhaustionLevelsGained + levels,
    },
  };
}

/**
 * The battle without the attachments whose monster, or the creature it is on,
 * is dead, gone or off the battlefield.
 */
export function normalizeBattleAttachments(state: BattleState): BattleState {
  return battleWithoutAttachmentsWhere(state, ({ hostId, effect }) =>
    [hostId, effect.sourceCombatantId].some(
      (id) =>
        !isAliveInBattle(state, id) ||
        combatantIsAwayFromBattlefield(state.combatants.get(id)),
    ),
  );
}

/** The battle once these attachments have ended. */
export function battleWithoutAttachmentsWhere(
  state: BattleState,
  hasEnded: (attachment: BattleAttachment) => boolean,
): BattleState {
  return battleAttachments(state)
    .filter(hasEnded)
    .reduce(battleWithoutAttachment, state);
}
