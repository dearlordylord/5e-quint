// What the MCP tools answer while creatures react to damage, as far as the plays
// read it.
import { Schema } from "effect";

export const JsonSchema = Schema.Record(Schema.String, Schema.Unknown);
const ReadyCallSchema = Schema.Struct({
  tool: Schema.String,
  arguments: JsonSchema,
});
export const ActSchema = Schema.Struct({
  label: Schema.String,
  summary: Schema.String,
  subject: Schema.optionalKey(JsonSchema),
  initialHoles: Schema.optionalKey(Schema.Array(JsonSchema)),
  readyCalls: Schema.optionalKey(Schema.Array(ReadyCallSchema)),
  // What the ChatGPT surface gives for a report, in place of its calls.
  arguments: Schema.optionalKey(JsonSchema),
  routing: Schema.optionalKey(
    Schema.Struct({ tools: Schema.optionalKey(Schema.Array(Schema.String)) }),
  ),
  requiredArguments: Schema.optionalKey(Schema.Array(Schema.String)),
});
export const PlayedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          kind: Schema.String,
          acts: Schema.optionalKey(Schema.Array(ActSchema)),
          replaySubject: Schema.optionalKey(JsonSchema),
          holes: Schema.optionalKey(Schema.Array(JsonSchema)),
          decisionHole: Schema.optionalKey(
            Schema.Struct({
              holeId: Schema.String,
              trigger: Schema.String,
              eligibleResponders: Schema.Array(Schema.String),
            }),
          ),
          choices: Schema.optionalKey(
            Schema.Array(
              Schema.Struct({
                choice: Schema.optionalKey(
                  Schema.Struct({
                    subject: Schema.optionalKey(JsonSchema),
                    modifier: Schema.optionalKey(JsonSchema),
                    initialHoles: Schema.optionalKey(Schema.Array(JsonSchema)),
                  }),
                ),
              }),
            ),
          ),
        }),
        checkpoint: Schema.Struct({
          currentActorId: Schema.String,
          round: Schema.Number,
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              summonerId: Schema.optionalKey(Schema.String),
              mountId: Schema.optionalKey(Schema.String),
              fadesUntilRound: Schema.optionalKey(Schema.Number),
              initiative: Schema.Number,
              hp: Schema.Number,
              conditions: Schema.Array(Schema.String),
              concentrating: Schema.Boolean,
              reactionAvailable: Schema.Boolean,
              movement: Schema.Struct({
                speedFeet: Schema.Number,
                spentFeet: Schema.Number,
              }),
              awayFromBattlefield: Schema.optionalKey(Schema.String),
              origin: Schema.Struct({
                heroicInspiration: Schema.optionalKey(
                  Schema.Struct({ tag: Schema.String }),
                ),
                resources: Schema.optionalKey(Schema.Array(JsonSchema)),
              }),
            }),
          ),
          turn: Schema.Struct({
            weaponMasteryCleaveAttackersUsedThisTurn: Schema.Array(
              Schema.String,
            ),
            huntersPreyHordeBreakerUsedThisTurn: Schema.Array(JsonSchema),
          }),
        }),
      }),
      result: Schema.optionalKey(
        Schema.Struct({
          tag: Schema.String,
          message: Schema.optionalKey(Schema.String),
          objectIgnitions: Schema.optionalKey(Schema.Array(JsonSchema)),
          shovePushes: Schema.optionalKey(Schema.Array(JsonSchema)),
        }),
      ),
    }),
  }),
  chatGptBattleOperations: Schema.optionalKey(
    Schema.Struct({
      acts: Schema.optionalKey(Schema.Array(ActSchema)),
      readyCalls: Schema.optionalKey(Schema.Array(ReadyCallSchema)),
    }),
  ),
});
export type Played = typeof PlayedSchema.Type;
export const TakesReactionSchema = Schema.Struct({
  fill: Schema.Struct({
    value: Schema.Struct({ choice: Schema.Struct({ kind: Schema.String }) }),
  }),
});

/** The Reactions that name their procedure and nothing else. */
export const isTakenByProcedure = Schema.is(
  Schema.Literals([
    "castTriggeredReactionSpell",
    "releaseReadiedSpell",
    "retaliationDamage",
  ]),
);

export const OtherSubjectPendingSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      details: Schema.Struct({ pendingSubject: JsonSchema }),
    }),
  }),
});
