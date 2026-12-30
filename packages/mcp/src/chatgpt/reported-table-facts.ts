import {
  BattleFallingCreatureMitigationTriggerFactSchema,
  CombatantId,
  SameSpellAreaMembershipSchema,
  sameSpellAreaRivals,
  type BattleState,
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
        "Combatant ids of every creature besides its owner that the aura reaches now, of every creature inside the warded area now, or of every creature entirely inside the soundless area now, for both areas the caster included; or of every creature that sees through the illusion, those already reported included, the caster not; [] when there are none.",
    }),
  ),
  inLight: Schema.optionalKey(
    Schema.Boolean.annotate({
      description:
        "Whether the creature the Act names is in the light it names now.",
    }),
  ),
  sameSpellAreaMembership: Schema.optionalKey(
    SameSpellAreaMembershipSchema.annotate({
      description:
        "One entry for each of the Act's otherCastings: its effectRef, and holdsSaver, whether its area holds the creature now. For an Emanation whose caster must see the creature, add that caster's casterSightFacts.",
    }),
  ),
});
type ReportedTableFacts = typeof ReportedTableFactsSchema.Type;

export const REPORTED_TABLE_FACT_NAMES = [
  "reactionSpellTargetFacts",
  "memberIds",
  "inLight",
  "sameSpellAreaMembership",
] as const satisfies readonly (keyof ReportedTableFacts)[];
type ReportedTableFactName = (typeof REPORTED_TABLE_FACT_NAMES)[number];

const REPORTED_TABLE_FACT_BY_TOOL: Partial<
  Record<ChatGptToolName, ReportedTableFactName>
> = {
  report_creature_fall: "reactionSpellTargetFacts",
  report_aura_members: "memberIds",
  report_revealed_illusion: "memberIds",
  report_light_exposure: "inLight",
};

/** The table fact the tool's report needs, if it takes one. */
export function reportedTableFactOf(
  tool: ChatGptToolName,
): ReportedTableFactName | undefined {
  return REPORTED_TABLE_FACT_BY_TOOL[tool];
}

/** A table fact the tool takes beside the key of only some of its Acts. */
export function occasionalReportedTableFactOf(
  tool: ChatGptToolName,
): ReportedTableFactName | undefined {
  return tool === "resolve_spell_save" ? "sameSpellAreaMembership" : undefined;
}

/** The other castings of the spell over the creature that a save asks about. */
export function sameSpellAreaRivalsOf(
  state: BattleState,
  subject: BattleSubject,
): ReturnType<typeof sameSpellAreaRivals> {
  return subject.tag === "runtimeCommand" &&
    subject.command === "persistentAreaSaveDamageSave"
    ? sameSpellAreaRivals(state, {
        effectRef: subject.areaMembershipTrigger.effectRef,
        saverId: subject.actorId,
      })
    : [];
}

/** The table fact that the tool needs beside this Act's key, if any. */
export function reportedTableFactFor(
  tool: ChatGptToolName,
  state: BattleState,
  subject: BattleSubject,
): ReportedTableFactName | undefined {
  const occasional = occasionalReportedTableFactOf(tool);
  return (
    reportedTableFactOf(tool) ??
    (occasional === "sameSpellAreaMembership" &&
    sameSpellAreaRivalsOf(state, subject).length > 0
      ? occasional
      : undefined)
  );
}

/** The offered subject with the table's report in place of the last one. */
export function subjectWithReportedFacts(
  tool: ChatGptToolName,
  offered: BattleSubject,
  facts: ReportedTableFacts,
  needed: ReportedTableFactName | undefined,
): Result.Result<BattleSubject, ToolError> {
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
  return Result.succeed(
    offered.tag === "runtimeCommand"
      ? commandWithReportedFacts(offered, facts)
      : offered,
  );
}

function commandWithReportedFacts(
  offered: Extract<BattleSubject, { readonly tag: "runtimeCommand" }>,
  { memberIds, inLight, sameSpellAreaMembership }: ReportedTableFacts,
): BattleSubject {
  if (
    offered.command === "persistentAreaSaveDamageSave" &&
    sameSpellAreaMembership !== undefined
  )
    return { ...offered, sameSpellAreaMembership };
  if (memberIds !== undefined) return subjectWithMembers(offered, memberIds);
  return offered.command === "reportLightExposure" && inLight !== undefined
    ? { ...offered, inLight }
    : offered;
}

/** Each report names the creatures in it differently. */
function subjectWithMembers(
  offered: Extract<BattleSubject, { readonly tag: "runtimeCommand" }>,
  memberIds: NonNullable<ReportedTableFacts["memberIds"]>,
): BattleSubject {
  if (offered.command === "reportEmanationAuraMembers")
    return { ...offered, memberIds };
  if (offered.command === "reportIllusoryImageDiscerners")
    return { ...offered, discernedByIds: memberIds };
  return offered.command === "reportCreatureTypeWardedAreaOccupants" ||
    offered.command === "reportSoundlessAreaOccupants"
    ? { ...offered, insideIds: memberIds }
    : offered;
}
