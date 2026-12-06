import type {
  BattleHole,
  BattleSpellAreaInputRequest,
} from "@dnd/battle-runtime";
import type { McpOutputSchema } from "../schema-codec.ts";
import {
  isJsonSchemaObject as schemaObject,
  jsonSchemaRecord as record,
  jsonSchemaAlternatives as alternatives,
  jsonSchemaHasKind as hasKind,
} from "../json-schema-sharing.ts";

export function requestedSavingThrowValue(
  schema: McpOutputSchema,
  hole: BattleHole,
  definitions: McpOutputSchema,
): McpOutputSchema {
  if (hole.kind !== "savingThrowOutcome") return schema;
  if (
    "outcomeTargeting" in hole &&
    (hole.outcomeTargeting === "singleTarget" ||
      hole.outcomeTargeting === "targetList")
  ) {
    const values = alternatives(schema, definitions).filter(
      (branch) => !("area" in record(branch.properties)),
    );
    if (values.length === 0)
      throw new Error("The canonical save fill must contain a non-area value.");
    return { anyOf: values };
  }
  if (!("areaInput" in hole) || hole.areaInput === undefined) return schema;
  return requestedAreaValue(schema, hole.areaInput, definitions);
}

function requestedAreaValue(
  schema: McpOutputSchema,
  areaRequest: BattleSpellAreaInputRequest,
  definitions: McpOutputSchema,
): McpOutputSchema {
  const areaKind = areaRequest.kind;
  const values = alternatives(schema, definitions).filter(
    (branch) =>
      schemaObject(branch.properties) && schemaObject(branch.properties.area),
  );
  const narrowed = values.map((branch) => {
    const properties = record(branch.properties);
    const areas = alternatives(record(properties.area), definitions).filter(
      (area) =>
        areaKind === "areaMembership"
          ? !schemaObject(record(area.properties).kind) &&
            !("stagedConditionAutomaticSuccessFacts" in record(area.properties))
          : areaKind === "stagedConditionAreaMembership"
            ? !schemaObject(record(area.properties).kind)
            : hasKind(area, areaKind, definitions),
    );
    if (areas.length === 0)
      throw new Error(
        "The canonical fill must contain its requested area kind.",
      );
    const originAnchorId =
      "originAnchorId" in areaRequest ? areaRequest.originAnchorId : undefined;
    const requestedAreas =
      originAnchorId === undefined
        ? areas
        : areas.map((area) => ({
            ...area,
            properties: {
              ...record(area.properties),
              originAnchorId: { const: originAnchorId },
            },
          }));
    return {
      ...branch,
      properties: { ...properties, area: { anyOf: requestedAreas } },
    };
  });
  if (narrowed.length === 0)
    throw new Error(
      "The canonical save fill must contain the requested area value.",
    );
  return { anyOf: narrowed };
}
