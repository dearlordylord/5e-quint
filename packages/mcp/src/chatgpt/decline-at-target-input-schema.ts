import type { BattleHole } from "@dnd/battle-runtime";
import {
  jsonSchemaAlternatives as alternatives,
  jsonSchemaHasKind as hasKind,
  jsonSchemaRecord as record,
} from "../json-schema-sharing.ts";
import type { McpOutputSchema } from "../schema-codec.ts";
import { targetQuestionAcceptsDecline } from "./table-fact-input-instructions.ts";

/** The fill that declines a chosen use at its target question, where that is an answer. */
export function declineAlternatives(
  hole: BattleHole,
  canonical: McpOutputSchema,
  definitions: McpOutputSchema,
): readonly McpOutputSchema[] {
  if (!targetQuestionAcceptsDecline(hole)) return [];
  return alternatives(canonical, definitions)
    .filter((branch) => hasKind(branch, "unitFeatureDecision", definitions))
    .map((branch) => ({
      ...branch,
      properties: {
        ...record(branch.properties),
        kind: { const: "unitFeatureDecision" },
        holeId: { const: hole.holeId },
        value: { const: "decline" },
      },
    }));
}
