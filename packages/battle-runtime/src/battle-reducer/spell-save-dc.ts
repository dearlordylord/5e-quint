import { Option } from "effect";
import type { ClassName } from "@dnd/surface/surface/types";
import {
  creatureRetainedSpellProcedureExecution,
  creatureSpellProcedure,
} from "../creature-spell-procedure.ts";
import {
  classSpellcastingFor,
  classSpellcastingSource,
  soleClassSpellcasting,
} from "../character-battle-resource-execution.ts";
import type { CharacterSpellCastingSource } from "../procedure-execution/spell-rule-facts.ts";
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

/**
 * The caster's spell save DC for the procedure that asks for the save: a
 * spell's own casting source, or the Spellcasting of the class whose feature
 * uses it. Without a procedure that names one, it is that of the character's
 * only spellcasting class; a character with several has no single DC.
 */
export function spellSaveDcForCaster(
  state: BattleState,
  casterId: CombatantId,
  sourceProcedureRef?: BattleProcedureExecutionRef,
): DifficultyClass | null {
  const caster = state.combatants.get(casterId);
  if (caster === undefined) return null;
  return isCharacterBattleCreatureState(caster)
    ? characterSpellSaveDc(state, caster, sourceProcedureRef)
    : statBlockSpellSaveDc(caster, sourceProcedureRef);
}

function statBlockSpellSaveDc(
  caster: BattleCreatureState,
  sourceProcedureRef: BattleProcedureExecutionRef | undefined,
): DifficultyClass | null {
  const invocation =
    sourceProcedureRef === undefined
      ? undefined
      : creatureSpellProcedure(caster, sourceProcedureRef);
  return invocation?.spellRuleFacts.castingSource.tag === "statBlock"
    ? Option.getOrNull(invocation.spellRuleFacts.castingSource.spellSaveDc)
    : null;
}

function characterSpellSaveDc(
  state: BattleState,
  caster: CharacterBattleCreatureState,
  sourceProcedureRef: BattleProcedureExecutionRef | undefined,
): DifficultyClass | null {
  const spellcasting = caster.origin.spellcasting;
  const source = characterCastingSourceForProcedure(caster, sourceProcedureRef);
  if (source?.tag === "spellAccess" && source.printedSaveDc !== undefined)
    return source.printedSaveDc;
  if (spellcasting === undefined || source === undefined) return null;
  return difficultyClass(
    8 +
      Number(source.abilityModifier) +
      spellcasting.proficiencyBonus +
      (source.tag === "classSpellcasting"
        ? activeOngoingFeatureSpellSaveDcBonus(state, caster, source.className)
        : 0),
  );
}

/**
 * What a character casts a procedure's spell through, or whose spell save DC
 * its class feature uses. A spent or superseded casting still names its source.
 */
export function characterCastingSourceForProcedure(
  caster: CharacterBattleCreatureState,
  sourceProcedureRef: BattleProcedureExecutionRef | undefined,
): CharacterSpellCastingSource | undefined {
  const spell =
    sourceProcedureRef === undefined
      ? undefined
      : (creatureRetainedSpellProcedureExecution(caster, sourceProcedureRef) ??
        creatureSpellProcedure(caster, sourceProcedureRef));
  if (spell !== undefined && "spellRuleFacts" in spell) {
    const { castingSource } = spell.spellRuleFacts;
    return castingSource.tag === "statBlock" ? undefined : castingSource;
  }
  return classCastingSource(
    caster,
    spellSaveDcFeatureClassName(caster, sourceProcedureRef),
  );
}

/** A class's Spellcasting, or the only one when no class is named. */
function classCastingSource(
  caster: CharacterBattleCreatureState,
  className: ClassName | undefined,
): CharacterSpellCastingSource | undefined {
  const classSpellcastings =
    caster.origin.spellcasting?.classSpellcastings ?? [];
  const source =
    className === undefined
      ? soleClassSpellcasting(classSpellcastings)
      : classSpellcastingFor(classSpellcastings, className);
  return source === undefined ? undefined : classSpellcastingSource(source);
}

function spellSaveDcFeatureClassName(
  caster: CharacterBattleCreatureState,
  procedureRef: BattleProcedureExecutionRef | undefined,
): ClassName | undefined {
  const procedure = caster.origin.execution.procedureBindings.find(
    (binding) => binding.procedureRef === procedureRef,
  )?.procedure;
  if (procedure?.kind !== "unitFeature") return undefined;
  const { execution } = procedure;
  if (execution.kind === "magicActionAreaSaveDamageHealing")
    return execution.damageHealing.save.dc.className;
  if (execution.kind === "magicActionSaveGatedCondition")
    return execution.condition.save.dc.className;
  return undefined;
}

function activeOngoingFeatureSpellSaveDcBonus(
  state: BattleState,
  caster: CharacterBattleCreatureState,
  sourceClassName: ClassName,
): number {
  return [...activeOngoingFeatureOccurrencesForCombatant(state, caster)]
    .flatMap(
      ([key]) =>
        ongoingFeatureProfileForSourceKey(caster, key)?.spellModifiers ?? [],
    )
    .filter((modifier) => modifier.sourceClassName === sourceClassName)
    .reduce((total, modifier) => total + modifier.saveDcBonus, 0);
}
