// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ATTACH_ON_HIT
// The monsters attached to creatures: which creature each is on, and what that
// lets it attack (ASSUMPTIONS A154).
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Stirge, "Proboscis": "[...] and
// the stirge attaches to the target."
import { Match } from "effect";
import type {
  AttachedMonsterActiveEffect,
  BattleActiveEffect,
} from "../active-effect/types.ts";
import type { BattleState } from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";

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
