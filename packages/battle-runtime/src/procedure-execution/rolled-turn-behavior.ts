// The table a spell has its target roll on at the start of each of its turns,
// and what one roll makes it do. RAW: .references/srd-5.2.1/spells.md,
// "Confusion": the target "must roll 1d10 at the start of each of its turns to
// determine its behavior for that turn, consulting the table below."
import { Schema } from "effect";

const ROLLED_TURN_DIRECTIONS = ["north", "east", "south", "west"] as const;

const RolledTurnDirectionSchema = Schema.Literals(ROLLED_TURN_DIRECTIONS);

const RolledDirectionTableSchema = Schema.Struct({
  roll: Schema.Struct({
    dice: Schema.Literal(1),
    dieSize: Schema.Literal(4),
  }),
  /** The direction for each face, from 1. */
  directions: Schema.Tuple([
    Schema.Literal("north"),
    Schema.Literal("east"),
    Schema.Literal("south"),
    Schema.Literal("west"),
  ]),
});

export type RolledTurnDirection = typeof RolledTurnDirectionSchema.Type;
export type RolledDirectionTable = typeof RolledDirectionTableSchema.Type;

/** The table's rows, each from its lowest roll up to the next row's. */
export const RolledTurnBehaviorTableSchema = Schema.Struct({
  roll: Schema.Struct({
    dice: Schema.Literal(1),
    dieSize: Schema.Literal(10),
  }),
  behaviors: Schema.Tuple([
    Schema.Struct({
      fromRoll: Schema.Literal(1),
      kind: Schema.Literal("moveInRolledDirection"),
      direction: RolledDirectionTableSchema,
    }),
    Schema.Struct({
      fromRoll: Schema.Literal(2),
      kind: Schema.Literal("noMovementOrAction"),
    }),
    Schema.Struct({
      fromRoll: Schema.Literal(7),
      kind: Schema.Literal("oneMeleeAttackAgainstRandomCreature"),
    }),
    Schema.Struct({
      fromRoll: Schema.Literal(9),
      kind: Schema.Literal("creatureChooses"),
    }),
  ]),
});
export type RolledTurnBehaviorTable = typeof RolledTurnBehaviorTableSchema.Type;
export type RolledTurnBehaviorRow =
  RolledTurnBehaviorTable["behaviors"][number];

/** One roll at the start of the turn, and what it is for. */
export const RolledTurnBehaviorRollSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("behavior"),
    expr: RolledTurnBehaviorTableSchema.fields.roll,
  }),
  Schema.Struct({
    kind: Schema.Literal("direction"),
    expr: RolledDirectionTableSchema.fields.roll,
  }),
]);
export type RolledTurnBehaviorRoll = typeof RolledTurnBehaviorRollSchema.Type;

/** What a creature's roll makes it do on the turn it rolled for. */
export const RolledTurnBehaviorSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("moveInRolledDirection"),
    direction: RolledTurnDirectionSchema,
  }),
  Schema.Struct({ kind: Schema.Literal("noMovementOrAction") }),
  Schema.Struct({
    kind: Schema.Literal("oneMeleeAttackAgainstRandomCreature"),
  }),
  Schema.Struct({ kind: Schema.Literal("creatureChooses") }),
]);
export type RolledTurnBehavior = typeof RolledTurnBehaviorSchema.Type;
