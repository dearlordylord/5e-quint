import {
  BattleFallingCreatureMitigationTriggerFactSchema,
  CombatantId,
  type BattleSubject,
} from "@dnd/battle-runtime";
import { Result, Schema } from "effect";
import type { ToolError } from "../schema-codec.ts";
import { errorContent } from "../tool-content.ts";
import type { ChatGptToolName } from "./operation-tool-plan.ts";

/** What the table reports beside an Act's key, which holds only the last report. */
export const ReportedTableFactsSchema = Schema.Struct({
  reactionSpellTargetFacts: Schema.optionalKey(
    Schema.Array(BattleFallingCreatureMitigationTriggerFactSchema),
  ),
  memberIds: Schema.optionalKey(
    Schema.Array(CombatantId).annotate({
      description:
        "Combatant ids of every creature besides its owner that the aura reaches now; [] when it reaches none.",
    }),
  ),
  inLight: Schema.optionalKey(
    Schema.Boolean.annotate({
      description:
        "Whether the creature the Act names is in the light it names now.",
    }),
  ),
});
type ReportedTableFacts = typeof ReportedTableFactsSchema.Type;

export const REPORTED_TABLE_FACT_NAMES = [
  "reactionSpellTargetFacts",
  "memberIds",
  "inLight",
] as const satisfies readonly (keyof ReportedTableFacts)[];
type ReportedTableFactName = (typeof REPORTED_TABLE_FACT_NAMES)[number];

const REPORTED_TABLE_FACT_BY_TOOL: Partial<
  Record<ChatGptToolName, ReportedTableFactName>
> = {
  report_creature_fall: "reactionSpellTargetFacts",
  report_aura_members: "memberIds",
  report_light_exposure: "inLight",
};

/** The table fact the tool's report needs, if it takes one. */
export function reportedTableFactOf(
  tool: ChatGptToolName,
): ReportedTableFactName | undefined {
  return REPORTED_TABLE_FACT_BY_TOOL[tool];
}

/** The offered subject with the table's report in place of the last one. */
export function subjectWithReportedFacts(
  tool: ChatGptToolName,
  offered: BattleSubject,
  facts: ReportedTableFacts,
): Result.Result<BattleSubject, ToolError> {
  const needed = reportedTableFactOf(tool);
  if (
    REPORTED_TABLE_FACT_NAMES.some(
      (name) => (facts[name] !== undefined) !== (name === needed),
    )
  )
    return Result.fail(
      errorContent(`${tool} expects valid arguments.`, {
        code: "INVALID_ARGUMENTS",
        message:
          needed === undefined
            ? `${tool} takes no reported table fact.`
            : `${tool} takes ${needed} beside actKey, and no other table fact.`,
      }),
    );
  if (offered.tag !== "runtimeCommand") return Result.succeed(offered);
  const { memberIds, inLight } = facts;
  if (
    offered.command === "reportEmanationAuraMembers" &&
    memberIds !== undefined
  )
    return Result.succeed({ ...offered, memberIds });
  return Result.succeed(
    offered.command === "reportLightExposure" && inLight !== undefined
      ? { ...offered, inLight }
      : offered,
  );
}
