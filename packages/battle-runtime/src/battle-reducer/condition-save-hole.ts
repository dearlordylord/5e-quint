import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";

import type { ConditionActiveEffectEndingBy } from "../active-effect/types.ts";
import type {
  BattleActiveEffect,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { savingThrowTargetModifiersWhenStateKnown } from "./saving-throw-modifier-collector.ts";
import { saveDcForQuestion } from "./spell-save-dc.ts";

type ConditionRepeatSaveEffect = Pick<BattleActiveEffect, "effectRef"> &
  ConditionActiveEffectEndingBy<"endTurnSave" | "directedMoveSave">;

/**
 * What the holes for a repeat save against a spell's condition share: their
 * identity, their label, and the save with its modifiers. Each hole adds the
 * facts of its own occasion.
 */
export function conditionSaveHoleFields(input: {
  readonly state: BattleState | undefined;
  readonly targetId: CombatantId;
  readonly effect: ConditionRepeatSaveEffect;
  readonly keyPrefix: string;
  /** What the save is called after the conditions, such as "end-turn save". */
  readonly occasion: string;
}) {
  const { state, targetId, effect, keyPrefix, occasion } = input;
  const { save, heightenedSpellTargetDisadvantage } = effect.end;
  const key = [
    keyPrefix,
    targetId,
    effect.sourceCombatantId,
    effect.sourceProcedureRef,
    effect.conditions.join("+"),
    effect.effectRef,
  ]
    .map(String)
    .join(":");
  return {
    kind: "savingThrowOutcome" as const,
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `${effect.conditions.join(" and ")} ${occasion}`,
    ability: save.ability,
    dc: saveDcForQuestion(state, effect, save.dc),
    areaChoices: [] as const,
    ...savingThrowTargetModifiersWhenStateKnown(
      state,
      {
        ability: save.ability,
        against: { kind: "activeEffect", effect },
        avoidsConditions: effect.conditions,
        procedureSources: {
          rollModes:
            heightenedSpellTargetDisadvantage === null
              ? []
              : [{ targetId, rollMode: "disadvantage" }],
          automaticSuccessTargetIds: [],
          bonuses: [],
        },
      },
      [targetId],
    ),
  };
}
