// The choice of an attack that an offered Opportunity Attack leaves to its reactor.
import { isDeepStrictEqual } from "node:util";
import { Schema } from "effect";
import type { Played } from "./damage-reaction-played.test-support.ts";
import type {
  Answer,
  Json,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";

const OfferedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          trigger: Schema.Literal("opportunityAttack"),
          decisionHole: Schema.Struct({
            holeId: Schema.String,
            eligibleResponders: Schema.Array(Schema.String),
          }),
          choices: Schema.Array(
            Schema.Struct({
              choice: Schema.Struct({
                subject: Schema.Record(Schema.String, Schema.Unknown),
              }),
              presentation: Schema.Struct({ name: Schema.String }),
            }),
          ),
        }),
      }),
    }),
  }),
  chatGptBattleOperations: Schema.optionalKey(
    Schema.Struct({
      readyCalls: Schema.Array(
        Schema.Struct({
          tool: Schema.String,
          arguments: Schema.Record(Schema.String, Schema.Unknown),
        }),
      ),
    }),
  ),
});

/** The Opportunity Attack the tools offer, as the table reads it. */
export async function offer(table: Table) {
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(OfferedSchema)(json);
}

/** The names of the attacks the reactor can choose from. */
export const attackNames = (offered: typeof OfferedSchema.Type) => [
  ...new Set(
    offered.operation.result.envelope.frontier.choices.map(
      ({ presentation }) => presentation.name,
    ),
  ),
];

const SelectionSchema = Schema.Struct({
  fill: Schema.Struct({
    value: Schema.Struct({
      choice: Schema.Struct({ selection: Schema.Unknown }),
    }),
  }),
});

/**
 * The reactor takes its Opportunity Attack with the first offered attack of
 * this name, and the table answers what follows. Only a regular host can send
 * `fills` with the decision.
 */
export async function takesWith(
  table: Table,
  surface: (typeof SURFACES)[number],
  name: string,
  answers: readonly Answer[],
  fills: readonly Json[] = [],
): Promise<Played> {
  const offered = await offer(table);
  const { decisionHole, choices } = offered.operation.result.envelope.frontier;
  const chosen = choices.find(({ presentation }) => presentation.name === name);
  if (chosen === undefined)
    throw new Error(`${name} isn't among ${attackNames(offered).join(", ")}`);
  const {
    tag: _tag,
    actorId: _actorId,
    command: _command,
    reactorId,
    targetId: _targetId,
    distanceFeet: _distanceFeet,
    cover: _cover,
    ...selection
  } = chosen.choice.subject;
  if (surface === "chatgpt") {
    const ready = offered.chatGptBattleOperations?.readyCalls.find(
      ({ arguments: args }) =>
        Schema.is(SelectionSchema)(args) &&
        isDeepStrictEqual(args.fill.value.choice.selection, selection),
    );
    if (ready === undefined) throw new Error(`${name} has no call.`);
    return table.settle(
      await table.played(ready.tool, ready.arguments),
      answers,
    );
  }
  const { replaySubject } = (await table.played("read_battle_state", {}))
    .operation.result.envelope.frontier;
  return table.settle(
    await table.answer(replaySubject, {
      kind: "interruptDecision",
      holeId: decisionHole.holeId,
      value: {
        kind: "resolve",
        responderId: reactorId,
        choice: { kind: "opportunityAttack", selection, fills },
      },
    }),
    answers,
  );
}
