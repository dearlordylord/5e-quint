import type {
  BattleHoleId,
  BattlePendingAttackDamageReduction,
} from "../battle-state-execution.ts";
import {
  attackDamageEventAfterPendingReductions,
  attackDamageEventEntries,
} from "./attack-damage-events.ts";
import {
  damageAmountByTypeEntriesToMap,
  damageAmountByTypeMapEntries,
  spellDamageAfterLoweringDice,
} from "./damage-helpers.ts";

export function spellAttackDamageAfterLoweringDice(
  stage: Parameters<typeof spellDamageAfterLoweringDice>[0] & {
    readonly attackRollHoleId: BattleHoleId;
    readonly hit: boolean;
    readonly pendingAttackDamageReductions:
      | readonly BattlePendingAttackDamageReduction[]
      | undefined;
  },
): ReturnType<typeof spellDamageAfterLoweringDice> {
  return spellDamageAfterLoweringDice({
    ...stage,
    afterPenalty: (penalized) => {
      const complete = stage.afterPenalty?.(penalized) ?? penalized;
      return spellAttackDamageByTypeAfterPendingReductions({
        ...stage,
        spellDamageByType: complete,
      });
    },
  });
}

export function spellAttackDamageByTypeAfterPendingReductions(
  stage: Pick<
    Parameters<typeof spellAttackDamageAfterLoweringDice>[0],
    | "target"
    | "spellDamageByType"
    | "hit"
    | "attackRollHoleId"
    | "pendingAttackDamageReductions"
  >,
): Parameters<typeof spellDamageAfterLoweringDice>[0]["spellDamageByType"] {
  const reduced = attackDamageEventAfterPendingReductions(
    {
      kind: "rolledDamage",
      damageRollByType: damageAmountByTypeMapEntries(stage.spellDamageByType),
    },
    stage.hit
      ? (stage.pendingAttackDamageReductions ?? []).filter(
          (pending) =>
            pending.attackRollHoleId === stage.attackRollHoleId &&
            pending.targetId === stage.target.combatantId,
        )
      : [],
  );
  return damageAmountByTypeEntriesToMap(attackDamageEventEntries(reduced));
}
