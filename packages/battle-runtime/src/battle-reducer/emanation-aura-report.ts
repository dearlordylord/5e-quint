// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-holy-aura-emanation-aura spell.invocation-conjure-minor-elementals-emanation-aura
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.EMANATION_AURA_MEMBER_GRANTS
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.EMANATION_AURA_ROLL_ADVANTAGE
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-spirit-guardians-moving-emanation
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MOVING_EMANATION_SAVE_DAMAGE
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.EMANATION_AURA_SAVING_THROW_BONUS
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.emanation-aura
//
// The table reports which creatures besides its origin benefit from an
// Emanation aura, and its origin too when a spell lets its caster choose
// itself (Holy Aura). The battle has no positions, so the table, which knows where
// each creature is, who is whose ally and which aura a creature in several
// chose, reports the members whenever they change; each save reads the members
// last reported (ASSUMPTIONS A97).
// RAW: .references/srd-5.2.1/rules-glossary.md, "Emanation [Area of Effect]"
// ("An Emanation is an area of effect that extends in straight lines from a
// creature or an object in all directions"); classes.md, Paladin, "Aura of
// Protection" ("You and your allies in the aura" and "the creature chooses
// which aura while in them").
import { Match } from "effect";
import { combatantIsAwayFromBattlefield } from "./away-from-battlefield.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type {
  BattleInvalidReasonCode,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  battleEmanationAura,
  emanationAuraAffectsOnlyOrigin,
  emanationAuraOriginReportable,
  type BattleEmanationAuraOccurrence,
} from "./emanation-aura-membership.ts";
import { emanationAuraMembersAfterReport } from "./emanation-aura.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";

type ReportEmanationAuraMembersSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "reportEmanationAuraMembers";
  }
>;

type MemberIdsIssue = {
  readonly reason: Extract<
    BattleInvalidReasonCode,
    "unsupportedActOption" | "missingCombatant"
  >;
  readonly message: string;
};

// A spell's Emanation doesn't affect the creatures its caster designated
// (Spirit Guardians), so they are never its members.
function unaffectedMemberIssue(
  aura: BattleEmanationAuraOccurrence,
  memberIds: readonly CombatantId[],
): MemberIdsIssue | undefined {
  if (
    emanationAuraAffectsOnlyOrigin(aura) &&
    memberIds.some((id) => id !== aura.originId)
  ) {
    return {
      reason: "unsupportedActOption",
      message: "This spell's area affects its caster alone: report no other.",
    };
  }
  const unaffected = Match.value(aura.source).pipe(
    Match.discriminatorsExhaustive("kind")({
      feature: (): readonly CombatantId[] => [],
      spellArea: ({ unaffectedCreatureIds }) => unaffectedCreatureIds,
    }),
  );
  return memberIds.some((id) => unaffected.includes(id))
    ? {
        reason: "unsupportedActOption",
        message:
          "A creature the caster designated to be unaffected by the spell is no member of its Emanation.",
      }
    : undefined;
}

function memberIdsIssue(
  input: BattleResolutionInputForSubject<ReportEmanationAuraMembersSubject>,
  aura: BattleEmanationAuraOccurrence,
): MemberIdsIssue | undefined {
  const { memberIds, originId } = input.subject;
  if (
    new Set(memberIds).size !== memberIds.length ||
    (memberIds.includes(originId) && !emanationAuraOriginReportable(aura))
  ) {
    return {
      reason: "unsupportedActOption",
      message:
        "Report each member of an aura once, without its origin unless it chose itself.",
    };
  }
  const unaffected = unaffectedMemberIssue(aura, memberIds);
  if (unaffected !== undefined) return unaffected;
  if (!memberIds.every((id) => input.state.combatants.has(id))) {
    return {
      reason: "missingCombatant",
      message: "An aura's members must be creatures in the battle.",
    };
  }
  return memberIds.some((id) =>
    combatantIsAwayFromBattlefield(input.state.combatants.get(id)),
  )
    ? {
        reason: "unsupportedActOption",
        message: "An aura's members must be on the battlefield.",
      }
    : undefined;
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
  const aura = battleEmanationAura(input.state, originId, auraRef);
  if (aura === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "The reported aura is no longer in the battle.",
    );
  }
  const issue = memberIdsIssue(input, aura);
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
