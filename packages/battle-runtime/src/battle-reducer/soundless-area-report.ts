// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-soundless-area
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SOUNDLESS_AREA
//
// The table reports which creatures are entirely inside a soundless area,
// whenever that changes (ASSUMPTIONS.md A210).
// RAW: .references/srd-5.2.1/spells.md, "Silence" ("creatures have the Deafened
// condition while entirely inside it").
import type {
  BattleInvalidReasonCode,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import {
  soundlessAreas,
  stateWithCreaturesInsideSoundlessArea,
} from "./soundless-area.ts";
import { combatantIsAwayFromBattlefield } from "./away-from-battlefield.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";

type ReportSoundlessAreaOccupantsSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "reportSoundlessAreaOccupants";
  }
>;

type InsideIdsIssue = {
  readonly reason: Extract<
    BattleInvalidReasonCode,
    "unsupportedActOption" | "missingCombatant"
  >;
  readonly message: string;
};

/** Why these can't be the creatures inside a soundless area, or undefined. */
export function soundlessAreaInsideIdsIssue(
  state: BattleState,
  insideIds: readonly CombatantId[],
): InsideIdsIssue | undefined {
  if (new Set(insideIds).size !== insideIds.length) {
    return {
      reason: "unsupportedActOption",
      message: "Report each creature inside a soundless area once.",
    };
  }
  if (!insideIds.every((id) => state.combatants.has(id))) {
    return {
      reason: "missingCombatant",
      message: "The creatures inside a soundless area must be in the battle.",
    };
  }
  return insideIds.some((id) =>
    combatantIsAwayFromBattlefield(state.combatants.get(id)),
  )
    ? {
        reason: "unsupportedActOption",
        message:
          "The creatures inside a soundless area must be on the battlefield.",
      }
    : undefined;
}

/** Record the creatures the table reports entirely inside a soundless area. */
export function resolveSoundlessAreaOccupantsReport(
  input: BattleResolutionInputForSubject<ReportSoundlessAreaOccupantsSubject>,
): BattleResolutionResult {
  if (input.fills.length > 0) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Reporting the creatures inside a soundless area accepts no fills.",
    );
  }
  const { effectOwnerId, effectRef, insideIds } = input.subject;
  const area = soundlessAreas(input.state).find(
    (candidate) =>
      candidate.effectRef === effectRef &&
      candidate.sourceCombatantId === effectOwnerId,
  );
  if (area === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "The reported soundless area is no longer in the battle.",
    );
  }
  const issue = soundlessAreaInsideIdsIssue(input.state, insideIds);
  return issue === undefined
    ? resolvedResult(
        stateWithCreaturesInsideSoundlessArea(input.state, area, insideIds),
      )
    : invalidResult(input.state, issue.reason, issue.message);
}
