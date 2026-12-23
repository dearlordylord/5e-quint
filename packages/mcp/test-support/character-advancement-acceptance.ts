import assert from "node:assert/strict";

import type { Client } from "@modelcontextprotocol/sdk/client/index.js";

import {
  callTool,
  expectToolError,
  get,
  isJsonObject,
  jsonObjectArrayAt,
  testCharacterId,
  type JsonObject,
} from "./mcp-acceptance-scenarios.ts";

export async function inspectCharacter(client: Client, characterId: string) {
  const inspected = await callTool(client, "inspect_character_session", {
    characterId,
  });
  return get(inspected, "detail") as JsonObject;
}

export async function advanceAfterRejection(
  client: Client,
  characterId: string,
  gains: {
    readonly rejected: JsonObject;
    readonly reason: RegExp;
    readonly accepted: JsonObject;
  },
) {
  const before = await inspectCharacter(client, characterId);
  const advance = (levelGain: JsonObject) => ({
    characterId,
    operation: { kind: "advanceClassLevel", levelGain },
  });
  const rejection = await expectToolError(
    client,
    "apply_character_session_operation",
    advance(gains.rejected),
  );
  assert.match(JSON.stringify(rejection), gains.reason);
  assert.deepEqual(await inspectCharacter(client, characterId), before);
  await callTool(
    client,
    "apply_character_session_operation",
    advance(gains.accepted),
  );
}

export async function expectMatchesDirectCreation(
  client: Client,
  characterId: string,
  direct: {
    readonly draftId: string;
    readonly create: (client: Client, draftId: string) => Promise<JsonObject>;
  },
) {
  const created = await direct.create(client, direct.draftId);
  assert.equal(get(created, "finalization.tag"), "ready");
  assert.deepEqual(
    comparableSheet(await inspectCharacter(client, characterId)),
    comparableSheet(
      await inspectCharacter(client, testCharacterId(direct.draftId)),
    ),
  );
}

/**
 * The sheet facts both paths must share. Ignored: the order of every array, and
 * `build.development`, the history of which level made each choice.
 */
function comparableSheet(detail: JsonObject) {
  return withSortedArrays({
    build: { ...(detail.build as JsonObject), development: undefined },
    hitPointMaximum: get(detail, "sheetProjection.hitPointMaximum"),
    hitDice: get(detail, "sheetProjection.hitDice"),
    resources: jsonObjectArrayAt(detail, "sheetProjection.resources").map(
      ({ unitId, count }) => ({ unitId, count }),
    ),
  });
}

function withSortedArrays(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value
      .map(withSortedArrays)
      .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  }
  if (!isJsonObject(value)) return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, entry]) => [key, withSortedArrays(entry)]),
  );
}
