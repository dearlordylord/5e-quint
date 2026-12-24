// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ATTACH_ON_HIT
// The attachment that a stat block attack's hit makes (ASSUMPTIONS A154).
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Darkmantle, "Crush": "[...] and
// the darkmantle attaches to the target. If the target is a Medium or smaller
// creature and the darkmantle had Advantage on the attack roll, it covers the
// target [...]"
import {
  d20TestRollMode,
  type AttackRollResult,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { NonNegativeInteger } from "@dnd/shared/types";
import type { AttachedMonsterActiveEffect } from "../active-effect/types.ts";
import type {
  StatBlockAttackActionOption,
  StatBlockAttackAttachRider,
} from "../battle-action-options.ts";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import type { CombatantId } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import { creatureSizeIsAtMost } from "../statblock-attack-hit-condition-support.ts";
import { isAttachedMonsterEffect } from "./attachments.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import { combatantEffectiveSize } from "./druid-wild-shape.ts";

/**
 * The battle once a hit has attached the monster to its target. One that is
 * already on the target stays as it is, but a hit with Advantage covers the
 * target if the first one didn't.
 */
export function battleWithStatBlockAttackAttachment(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly attack: StatBlockAttackActionOption;
  readonly attackRoll: AttackRollResult;
}): BattleState {
  const { state, attackerId, targetId, attack } = input;
  const rider = attack.attack.onHit.attachRider;
  const target = state.combatants.get(targetId);
  if (rider === undefined || target === undefined) return state;
  const covering = coveringByHit(state, target, rider, input.attackRoll);
  const attached = target.activeEffects.find(
    (effect) =>
      isAttachedMonsterEffect(effect) &&
      effect.sourceCombatantId === attackerId,
  );
  if (attached !== undefined) {
    return covering === undefined
      ? state
      : battleWithTargetCovered(state, target, covering, attackerId);
  }
  if (!targetSizeAllows(state, target, rider.targetSizePredicate)) {
    return state;
  }
  const { targetSizePredicate: _size, covering: _covering, ...facts } = rider;
  const { owner, effect } = allocateBattleEffectOccurrenceForCreature({
    owner: target,
    effect: {
      ...facts,
      kind: "attachedMonster",
      sourceProcedureRef: attack.procedureRef,
      sourceCombatantId: attackerId,
      ...optionalProperty("covering", covering),
      expiresAt: { kind: "untilDetached" },
    },
  });
  return battleWithCreature(state, {
    ...owner,
    activeEffects: [...owner.activeEffects, effect],
  });
}

type Covering = NonNullable<AttachedMonsterActiveEffect["covering"]>;

function coveringByHit(
  state: BattleState,
  target: BattleCreatureState,
  { covering }: StatBlockAttackAttachRider,
  attackRoll: AttackRollResult,
): Covering | undefined {
  return covering !== undefined &&
    d20TestRollMode(attackRoll.d20TestRoll) === "advantage" &&
    targetSizeAllows(state, target, covering.targetSizePredicate)
    ? {
        condition: covering.condition,
        exhaustionLevelsGained: NonNegativeInteger(0),
      }
    : undefined;
}

function battleWithTargetCovered(
  state: BattleState,
  target: BattleCreatureState,
  covering: Covering,
  attackerId: CombatantId,
): BattleState {
  return battleWithCreature(state, {
    ...target,
    activeEffects: target.activeEffects.map((effect) =>
      isAttachedMonsterEffect(effect) &&
      effect.sourceCombatantId === attackerId &&
      effect.covering === undefined
        ? { ...effect, covering }
        : effect,
    ),
  });
}

function targetSizeAllows(
  state: BattleState,
  target: BattleCreatureState,
  predicate: StatBlockAttackAttachRider["targetSizePredicate"],
): boolean {
  return (
    predicate === undefined ||
    creatureSizeIsAtMost(
      combatantEffectiveSize(state, target),
      predicate.maxCreatureSize,
    )
  );
}
