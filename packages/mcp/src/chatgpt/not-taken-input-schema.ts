import {
  battleHoleAcceptsNotTaken,
  type BattleHole,
} from "@dnd/battle-runtime";
import type { McpOutputSchema } from "../schema-codec.ts";

/** The answer that the asked move or attack isn't taken, where the hole takes it. */
export const notTakenInputSchemas = (
  hole: BattleHole,
): readonly McpOutputSchema[] =>
  battleHoleAcceptsNotTaken(hole)
    ? [
        {
          type: "object",
          properties: {
            kind: { const: "notTaken" },
            holeId: { const: hole.holeId },
          },
          required: ["kind", "holeId"],
          additionalProperties: false,
        },
      ]
    : [];
