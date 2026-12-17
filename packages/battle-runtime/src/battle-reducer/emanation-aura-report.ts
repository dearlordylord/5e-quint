// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.EMANATION_AURA_SAVING_THROW_BONUS
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.emanation-aura
//
// The table reports which creatures besides its origin benefit from an
// Emanation aura. The battle has no positions, so the table, which knows where
// each creature is, who is whose ally and which aura a creature in several
// chose, reports the members whenever they change; each save reads the members
// last reported (ASSUMPTIONS A97).
// RAW: .references/srd-5.2.1/rules-glossary.md, "Emanation [Area of Effect]"
// ("An Emanation is an area of effect that extends in straight lines from a
// creature or an object in all directions"); classes.md, Paladin, "Aura of
// Protection" ("You and your allies in the aura" and "the creature chooses
// which aura while in them").
import type { BattleSubject } from "../battle-subjects.ts";
import type {
  BattleInvalidReasonCode,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
} from "../battle-state-execution.ts";
import { battleEmanationAura } from "./emanation-aura-membership.ts";
import { emanationAuraMembersAfterReport } from "./emanation-aura.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";

type ReportEmanationAuraMembersSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "reportEmanationAuraMembers";
  }
>;

function memberIdsIssue(
  input: BattleResolutionInputForSubject<ReportEmanationAuraMembersSubject>,
):
  | {
      readonly reason: Extract<
        BattleInvalidReasonCode,
        "unsupportedActOption" | "missingCombatant"
      >;
      readonly message: string;
    }
  | undefined {
  const { memberIds, originId } = input.subject;
  if (
    new Set(memberIds).size !== memberIds.length ||
    memberIds.includes(originId)
  ) {
    return {
      reason: "unsupportedActOption",
      message:
        "Report each member of an aura once, without its origin, which is always in its own aura.",
    };
  }
  return memberIds.every((id) => input.state.combatants.has(id))
    ? undefined
    : {
        reason: "missingCombatant",
        message: "An aura's members must be creatures in the battle.",
      };
}

/**
 * Record the members the table reports for an aura, each of which then
 * benefits from no other aura of that feature. Discovery offers the report
 * only between subjects, since it changes the bonuses an offered hole shows;
 * it keeps the battle's turn as it is.
 */
export function resolveEmanationAuraMembersReport(
  input: BattleResolutionInputForSubject<ReportEmanationAuraMembersSubject>,
): BattleResolutionResult {
  if (input.fills.length > 0) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Reporting an aura's members accepts no fills.",
    );
  }
  const { originId, auraRef, memberIds } = input.subject;
  if (battleEmanationAura(input.state, originId, auraRef) === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "The reported aura is no longer in the battle.",
    );
  }
  const issue = memberIdsIssue(input);
  if (issue !== undefined) {
    return invalidResult(input.state, issue.reason, issue.message);
  }
  return resolvedResult({
    ...input.state,
    emanationAuraMembers: emanationAuraMembersAfterReport(input.state, {
      originId,
      auraRef,
      memberIds,
    }),
  });
}
