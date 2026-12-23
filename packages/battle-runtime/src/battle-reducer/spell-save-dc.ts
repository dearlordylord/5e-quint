import { Option } from "effect";
import {
  creatureRetainedSpellProcedureExecution,
  creatureSpellProcedure,
} from "../creature-spell-procedure.ts";
import type { BattleProcedureExecutionRef } from "../identity.ts";
import { difficultyClass, type DifficultyClass } from "@dnd/shared/types";
import type {
  BattleCreatureState,
  BattleState,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  activeOngoingFeatureOccurrencesForCombatant,
  isCharacterBattleCreatureState,
  ongoingFeatureProfileForSourceKey,
} from "./creature-state-execution.ts";

export function spellSaveDcForCaster(
  state: BattleState,
  casterId: CombatantId,
  sourceProcedureRef?: BattleProcedureExecutionRef,
): DifficultyClass | null {
  const caster = state.combatants.get(casterId);
  if (caster === undefined) return null;
  if (caster.origin.kind === "statBlock") {
    const invocation =
      sourceProcedureRef === undefined
        ? undefined
        : creatureSpellProcedure(caster, sourceProcedureRef);
    return invocation?.spellRuleFacts.castingSource.tag === "statBlock"
      ? Option.getOrNull(invocation.spellRuleFacts.castingSource.spellSaveDc)
      : null;
  }
  return (
    itemPrintedSpellSaveDc(caster, sourceProcedureRef) ??
    classSpellSaveDc(state, caster, caster.origin.spellcasting)
  );
}

function classSpellSaveDc(
  state: BattleState,
  caster: BattleCreatureState,
  spellcasting: CharacterBattleCreatureState["origin"]["spellcasting"],
): DifficultyClass | null {
  if (
    spellcasting === undefined ||
    spellcasting.spellcastingSource.tag !== "classSpellcasting"
  ) {
    return null;
  }
  return difficultyClass(
    8 +
      Number(spellcasting.spellcastingSource.abilityModifier) +
      spellcasting.proficiencyBonus +
      activeOngoingFeatureSpellSaveDcBonus(state, caster),
  );
}

/** The save DC that a magic item prints for the spell this casting is of. */
function itemPrintedSpellSaveDc(
  caster: BattleCreatureState,
  sourceProcedureRef: BattleProcedureExecutionRef | undefined,
): DifficultyClass | undefined {
  if (sourceProcedureRef === undefined) return undefined;
  const execution = creatureRetainedSpellProcedureExecution(
    caster,
    sourceProcedureRef,
  );
  if (execution === undefined || !("spellRuleFacts" in execution))
    return undefined;
  const { castingSource } = execution.spellRuleFacts;
  return castingSource.tag === "spellAccess"
    ? castingSource.printedSaveDc
    : undefined;
}

function activeOngoingFeatureSpellSaveDcBonus(
  state: BattleState,
  caster: BattleCreatureState,
): number {
  if (!isCharacterBattleCreatureState(caster)) {
    return 0;
  }
  const spellcasting = caster.origin.spellcasting;
  if (spellcasting === undefined) {
    return 0;
  }
  return [...activeOngoingFeatureOccurrencesForCombatant(state, caster)].reduce(
    (total, [key]) => {
      const profile = ongoingFeatureProfileForSourceKey(caster, key);
      if (profile === null) {
        return total;
      }
      return (
        total +
        profile.spellModifiers.reduce(
          (modifierTotal, modifier) =>
            spellcasting.spellcastingSource.tag === "classSpellcasting" &&
            modifier.sourceClassName ===
              spellcasting.spellcastingSource.className
              ? modifierTotal + modifier.saveDcBonus
              : modifierTotal,
          0,
        )
      );
    },
    0,
  );
}
