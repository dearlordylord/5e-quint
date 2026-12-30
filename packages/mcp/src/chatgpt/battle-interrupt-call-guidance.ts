import {
  battleInterruptDecisionFillSchema,
  interruptChoiceResponderId,
  type BattleInterruptSubject,
  type BattleState,
} from "@dnd/battle-runtime";
import { Match, Result, Schema } from "effect";
import type { battleMechanicsEnvelopeForSession } from "../battle-tool-payloads.ts";
import { chatGptInterruptDecisionExposure } from "./battle-operation-routing.ts";
import {
  CHATGPT_TOOL_NAMES,
  isChatGptInterruptResolutionToolName,
} from "./protocol-operation.ts";
const fillSchema = battleInterruptDecisionFillSchema();
const [declineSchema, resolutionSchema] = fillSchema.fields.value.members;
type ChoiceSchema = (typeof resolutionSchema.fields.choice.members)[number];
function isNestedChoiceSchema(member: ChoiceSchema): member is Exclude<
  ChoiceSchema,
  {
    readonly fields: {
      readonly kind: { readonly literal: "reactionRollOrDamageReduction" };
    };
  }
> {
  return member.fields.kind.literal !== "reactionRollOrDamageReduction";
}
type ResolutionChoice = typeof resolutionSchema.fields.choice;
/** Each nested procedure choice, with its fills left for later. */
type WithoutFills<Choice> = Choice extends { readonly kind: string }
  ? Omit<Choice, "fills"> & { readonly fills: readonly [] }
  : never;
type NestedChoice = WithoutFills<
  Exclude<
    ResolutionChoice["Type"],
    { readonly kind: "reactionRollOrDamageReduction" }
  >
>;
type NestedChoiceEncoded = WithoutFills<
  Exclude<
    ResolutionChoice["Encoded"],
    { readonly kind: "reactionRollOrDamageReduction" }
  >
>;
// Mapping the union's members one at a time gives TypeScript one struct per
// member only in name: it types the result as a struct over the union of their
// fields, which loses a member's optional keys. The declared type keeps them.
const nestedChoiceSchema: Schema.Codec<NestedChoice, NestedChoiceEncoded> =
  resolutionSchema.fields.choice.mapMembers((members) =>
    members
      .filter(isNestedChoiceSchema)
      .map((member) =>
        member.mapFields((fields) => ({ ...fields, fills: Schema.Tuple([]) })),
      ),
  );
const readyResolutionSchema = resolutionSchema.mapFields((fields) => ({
  ...fields,
  choice: nestedChoiceSchema,
}));
export const ReadyBattleInterruptCallSchema = Schema.Union([
  Schema.Struct({
    tool: Schema.Literal("decline_reaction"),
    arguments: Schema.Struct({
      fill: fillSchema.mapFields((fields) => ({
        ...fields,
        value: declineSchema,
      })),
    }),
  }),
  Schema.Struct({
    tool: Schema.Literals(
      CHATGPT_TOOL_NAMES.filter(isChatGptInterruptResolutionToolName),
    ),
    arguments: Schema.Struct({
      fill: fillSchema.mapFields((fields) => ({
        ...fields,
        value: readyResolutionSchema,
      })),
    }),
  }),
]);
type ReadyBattleInterruptCall = typeof ReadyBattleInterruptCallSchema.Type;

function readyNestedSelection(
  subject: BattleInterruptSubject,
): typeof nestedChoiceSchema.Type {
  return Match.value(subject).pipe(
    Match.discriminatorsExhaustive("command")({
      releaseReadiedSpell: ({ command, procedureRef }) => ({
        kind: command,
        procedureRef,
        fills: [] as const,
      }),
      releaseReadiedMovement: ({ command }) => ({
        kind: command,
        fills: [] as const,
      }),
      releaseReadiedAction: ({ command, weaponChange }) => ({
        kind: command,
        ...(weaponChange === undefined ? {} : { weaponChange }),
        fills: [] as const,
      }),
      releaseReadiedAttack: ({
        command,
        procedureRef,
        targetId,
        weaponChange,
      }) => ({
        kind: command,
        procedureRef,
        targetId,
        ...(weaponChange === undefined ? {} : { weaponChange }),
        fills: [] as const,
      }),
      castTriggeredReactionSpell: ({ command, procedureRef }) => ({
        kind: command,
        procedureRef,
        fills: [] as const,
      }),
      opportunityAttack: ({
        command,
        tag: _tag,
        actorId: _actorId,
        reactorId: _reactorId,
        targetId: _targetId,
        distanceFeet: _distanceFeet,
        cover: _cover,
        ...selection
      }) => ({ kind: command, selection, fills: [] as const }),
      retaliationAttack: ({
        command,
        tag: _tag,
        actorId: _actorId,
        reactorId: _reactorId,
        targetId: _targetId,
        ...selection
      }) => ({ kind: command, selection, fills: [] as const }),
      retaliationDamage: ({ command, procedureRef }) => ({
        kind: command,
        procedureRef,
        fills: [] as const,
      }),
    }),
  );
}

type InterruptFrontier = Extract<
  ReturnType<typeof battleMechanicsEnvelopeForSession>["frontier"],
  { readonly kind: "interruptDecision" }
>;

export function readyBattleInterruptCalls(
  state: BattleState,
  frontier: InterruptFrontier,
): readonly ReadyBattleInterruptCall[] {
  const calls: ReadyBattleInterruptCall[] =
    frontier.decisionHole.eligibleResponders.map((responderId) => ({
      tool: "decline_reaction",
      arguments: {
        fill: {
          kind: "interruptDecision",
          holeId: frontier.decisionHole.holeId,
          value: { kind: "decline", responderId },
        },
      },
    }));
  for (const choice of frontier.choices) {
    if (choice.kind !== "nestedProcedure") continue;
    const decision = {
      kind: "resolve",
      responderId: interruptChoiceResponderId(choice),
      choice: readyNestedSelection(choice.subject),
    } as const;
    const route = chatGptInterruptDecisionExposure(
      state,
      choice.subject,
      decision,
    );
    if (Result.isFailure(route)) continue;
    for (const tool of route.success.tools) {
      calls.push({
        tool,
        arguments: {
          fill: {
            kind: "interruptDecision",
            holeId: frontier.decisionHole.holeId,
            value: decision,
          },
        },
      });
    }
  }
  return calls;
}
