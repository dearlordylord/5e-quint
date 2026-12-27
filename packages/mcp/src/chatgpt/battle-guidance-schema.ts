import { BattleActKeySchema } from "./battle-act-selection.ts";
import {
  BattleAreaId,
  BattleEffectExecutionRef,
  BattleHoleIdSchema,
  BattleSubjectSchema,
  BattleInterruptProcedureChoiceSchema,
} from "@dnd/battle-runtime";
import { Schema } from "effect";
import { ReadyBattleInterruptCallSchema } from "./battle-interrupt-call-guidance.ts";
import { CHATGPT_TOOL_NAMES } from "./protocol-operation.ts";
import { REPORTED_TABLE_FACT_NAMES } from "./reported-table-facts.ts";
import type { ChatGptToolName } from "./tool-catalog.ts";
import { BattleActionCancellationGuidanceSchema } from "../battle-action-cancellation-guidance.ts";
import { BattleInputGuidanceSchema } from "./battle-input-guidance.ts";

export const INITIAL_INITIATIVE_GUIDANCE_TOOLS = [
  "apply_initiative_swap",
  "finalize_initial_initiative_setup",
  "read_battle_state",
] as const satisfies readonly ChatGptToolName[];

function withoutInitialHoles<
  Fields extends { readonly initialHoles: unknown },
>({ initialHoles: _initialHoles, ...selection }: Fields) {
  return selection;
}

// Navigation selects a canonical choice; the Battle frontier owns its initial holes.
// Naming each member, rather than mapping over them, keeps its optional keys in the type.
export const ChatGptReactionSelectionSchema =
  BattleInterruptProcedureChoiceSchema.mapMembers(
    ([nestedProcedure, reactionModifier]) => [
      nestedProcedure.mapFields(withoutInitialHoles),
      reactionModifier.mapFields(withoutInitialHoles),
    ],
  );

const RoutingSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("available"),
    tools: Schema.Array(Schema.Literals(CHATGPT_TOOL_NAMES)),
  }),
  Schema.Struct({
    kind: Schema.Literal("unavailable"),
    issue: Schema.Struct({
      content: Schema.Tuple([
        Schema.Struct({ type: Schema.Literal("text"), text: Schema.String }),
      ]),
      isError: Schema.Literal(true),
    }),
  }),
]);

export const ChatGptBattleGuidanceSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("noBattle") }),
  Schema.Struct({
    kind: Schema.Literal("initialInitiativeSetup"),
    tools: Schema.Tuple([
      Schema.Literal(INITIAL_INITIATIVE_GUIDANCE_TOOLS[0]),
      Schema.Literal(INITIAL_INITIATIVE_GUIDANCE_TOOLS[1]),
      Schema.Literal(INITIAL_INITIATIVE_GUIDANCE_TOOLS[2]),
    ]),
  }),
  Schema.Struct({
    kind: Schema.Literal("acts"),
    acts: Schema.Array(
      Schema.Union([
        Schema.Struct({
          kind: Schema.Literal("ready"),
          label: Schema.String,
          summary: Schema.String,
          readyCalls: Schema.NonEmptyArray(
            Schema.Struct({
              tool: Schema.Literals(CHATGPT_TOOL_NAMES),
              arguments: Schema.Struct({ actKey: BattleActKeySchema }),
            }),
          ),
        }),
        Schema.Struct({
          kind: Schema.Literal("tableFactsRequired"),
          label: Schema.String,
          summary: Schema.String,
          arguments: Schema.Struct({ actKey: BattleActKeySchema }),
          routing: RoutingSchema.members[0],
          requiredArguments: Schema.Tuple([
            Schema.Literals(REPORTED_TABLE_FACT_NAMES),
          ]),
          /** The castings that sameSpellAreaMembership speaks to, one entry each. */
          otherCastings: Schema.optionalKey(
            Schema.Array(
              Schema.Struct({
                areaId: BattleAreaId,
                effectRef: BattleEffectExecutionRef,
              }),
            ),
          ),
        }),
        Schema.Struct({
          kind: Schema.Literal("unavailable"),
          label: Schema.String,
          summary: Schema.String,
          subject: BattleSubjectSchema,
          issue: RoutingSchema.members[1].fields.issue,
        }),
      ]),
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal("ordinaryContinuation"),
    inputs: Schema.Array(BattleInputGuidanceSchema),
    movementInputs: Schema.Array(
      Schema.Struct({
        example: Schema.Struct({
          kind: Schema.Literal("movement"),
          holeId: BattleHoleIdSchema,
          value: Schema.Struct({
            speedKind: Schema.Literal("walk"),
            path: Schema.Tuple([
              Schema.Struct({
                distanceFeet: Schema.Literal(5),
                activity: Schema.Literal("ordinary"),
                difficultTerrain: Schema.Literal("none"),
                movesCloserThroughDirectionalArea: Schema.Literal(false),
                draggedGrappledTargetIds: Schema.Tuple([]),
              }),
            ]),
            provokedOpportunityAttacks: Schema.Tuple([]),
          }),
        }),
        instructions: Schema.Array(Schema.String),
      }),
    ),
    cancellation: BattleActionCancellationGuidanceSchema,
    subject: BattleSubjectSchema,
    routing: RoutingSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("reactionDecision"),
    declineTool: Schema.Literal("decline_reaction"),
    readyCalls: Schema.Array(ReadyBattleInterruptCallSchema),
    choices: Schema.Array(
      Schema.Struct({
        selection: ChatGptReactionSelectionSchema,
        routing: RoutingSchema,
      }),
    ),
  }),
]);
export type ChatGptBattleGuidance = Schema.Schema.Type<
  typeof ChatGptBattleGuidanceSchema
>;
