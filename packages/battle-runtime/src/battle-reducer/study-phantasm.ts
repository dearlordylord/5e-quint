// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.PHANTASM
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-phantasm
//
// RAW anchor: SRD 5.2.1, spells.md, Phantasmal Force: the target can take a
// Study action to make an Intelligence (Investigation) check against the
// caster's spell save DC, and on a success the spell ends.
import { spendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { Result } from "effect";

import type {
  BattleResolutionResult,
  StudyPhantasmBattleResolutionInput,
} from "../battle-state-execution.ts";
import { abilityCheckFill } from "./attack-resolution.ts";
import { breakBattleConcentration } from "./damage-apply.ts";
import { studyPhantasmSkillCheck } from "./hole-helpers.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { perceivedPhantasms } from "./phantasm.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";

/** The target's Study action to see through a phantasm, which ends the spell. */
export function resolveStudyPhantasm(
  input: StudyPhantasmBattleResolutionInput,
): BattleResolutionResult {
  const { state, subject, fills } = input;
  const { actorId, effectRef } = subject;
  const phantasm = perceivedPhantasms(
    state,
    state.combatants.get(actorId),
  ).find((candidate) => candidate.effectRef === effectRef);
  if (phantasm === undefined) {
    return invalidResult(
      state,
      "staleSubject",
      "The creature no longer perceives the phantasm.",
    );
  }
  const { hole, stateAfterCheck } = studyPhantasmSkillCheck(
    state,
    actorId,
    phantasm,
  );
  const check = abilityCheckFill(input, fills, hole.holeId, "Study phantasm");
  if (check.tag === "invalid")
    return invalidResult(state, "invalidFill", check.message);
  if (check.value === undefined)
    return needsHolesResult(state, subject, [hole]);
  const spent = spendAction(state.currentTurnResources, "study");
  if (Result.isFailure(spent)) {
    return invalidResult(
      state,
      "staleSubject",
      "The Study action is no longer available for the current actor.",
    );
  }
  const studied = { ...stateAfterCheck, currentTurnResources: spent.success };
  return resolvedResult(
    check.value.value.total >= hole.dc
      ? breakBattleConcentration(studied, phantasm.sourceCombatantId)
      : studied,
  );
}
