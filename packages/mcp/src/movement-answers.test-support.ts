// A creature's move, by the facts that its question asks for.
import { Schema } from "effect";
import type { MOVEMENT_FACT_INSTRUCTIONS } from "./battle-table-fact-instructions.ts";
import type {
  Answer,
  Json,
  Table,
} from "./damage-reaction-table.test-support.ts";

type FactKind = keyof typeof MOVEMENT_FACT_INSTRUCTIONS;

const MovementSchema = Schema.Struct({
  factRequests: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
});

/** Moves over one segment, and states the fact that the question asks for. */
export const movesBy =
  (kind: FactKind, segment: Json, fact: (request: Json) => Json): Answer =>
  (hole) => {
    if (hole.kind !== "movement") return undefined;
    const request = Schema.decodeUnknownSync(MovementSchema)(
      hole,
    ).factRequests.find((candidate) => candidate.kind === kind);
    if (request === undefined)
      throw new Error(`The question doesn't ask for ${kind}.`);
    return {
      value: {
        speedKind: "walk",
        path: [
          {
            distanceFeet: 10,
            activity: "ordinary",
            difficultTerrain: "none",
            movesCloserThroughDirectionalArea: false,
            draggedGrappledTargetIds: [],
            ...segment,
          },
        ],
        provokedOpportunityAttacks: [],
        [kind]: fact(request),
      },
    };
  };

/** The jump ends on ordinary ground. */
export const landsSafely = ({ kind }: Json): Json => ({
  kind,
  landing: { kind: "legalLanding", difficultTerrainAcrobatics: "notRequired" },
});

/** The move goes through the creature's space and ends beyond it. */
export const crossesSpaceOf = (occupantId: string): Json => ({
  kind: "occupiedCreatureSpaceTraversal",
  occupiedSpaces: [{ occupantId, positionId: "crossed" }],
  destination: { kind: "unoccupiedSpace", positionId: "beyond" },
});

export const goesAsDirected = ({ directionId }: Json): Json => ({
  kind: "directedMoveSafestRouteInDirection",
  directionId,
});

const CheckpointSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              movement: Schema.Struct({ spentFeet: Schema.Number }),
            }),
          ),
        }),
      }),
    }),
  }),
});

/** The feet the creature has spent of its movement this turn. */
export async function movementSpentBy(table: Table, id: string) {
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(CheckpointSchema)(
    json,
  ).operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === id,
  )?.movement.spentFeet;
}
