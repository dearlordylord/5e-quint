// What the GM and the players do with magic items between the battles, through
// the MCP tools.
import { Schema } from "effect";
import { expect } from "vitest";

import { testCharacterId } from "../test-support/mcp-acceptance-scenarios.ts";
import type {
  Json,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";

type Surface = (typeof SURFACES)[number];

export const characterIdOf = (id: string) => testCharacterId(`draft:${id}`);

const answered = Schema.decodeUnknownSync(
  Schema.Struct({
    operation: Schema.Struct({
      result: Schema.Struct({
        result: Schema.Record(Schema.String, Schema.Unknown),
      }),
    }),
  }),
);
const inspected = Schema.decodeUnknownSync(
  Schema.Struct({
    operation: Schema.Struct({
      result: Schema.Struct({
        detail: Schema.StructWithRest(
          Schema.Struct({
            build: Schema.StructWithRest(
              Schema.Struct({
                equipment: Schema.StructWithRest(
                  Schema.Struct({
                    owned: Schema.Array(
                      Schema.Record(Schema.String, Schema.Unknown),
                    ),
                  }),
                  [Schema.Record(Schema.String, Schema.Unknown)],
                ),
              }),
              [Schema.Record(Schema.String, Schema.Unknown)],
            ),
          }),
          [Schema.Record(Schema.String, Schema.Unknown)],
        ),
      }),
    }),
  }),
);
const GivenSchema = Schema.Struct({
  tag: Schema.Literal("magicItemGiven"),
  item: Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("itemInstance"),
      instanceId: Schema.String,
    }),
    Schema.Struct({
      kind: Schema.Literal("catalogItem"),
      itemId: Schema.String,
    }),
  ]),
});
export type Given = (typeof GivenSchema.Type)["item"];

/** What the GM and the players do with the items between the battles. */
export function betweenBattles(surface: Surface, table: Table) {
  const attempt = (tool: string, who: string, operation: Json) =>
    table.call(
      surface === "chatgpt" ? tool : "apply_character_session_operation",
      { characterId: characterIdOf(who), operation },
    );
  const does = async (tool: string, who: string, operation: Json) => {
    const { refused, text, json } = await attempt(tool, who, operation);
    expect(refused, text).toBe(false);
    return json;
  };
  const inspects = async (who: string) =>
    (
      await table.call("inspect_character_session", {
        characterId: characterIdOf(who),
      })
    ).json;
  const rest = (kind: string, item: Given) => ({
    kind: "completeShortRest",
    restedTicks: 600,
    attunementFocus: { kind, item },
  });
  return {
    attempt,
    gives: async (who: string, item: Json): Promise<Given> => {
      const given = await does("give_magic_item", who, {
        kind: "giveMagicItem",
        item,
      });
      return Schema.decodeUnknownSync(GivenSchema)(
        answered(given).operation.result.result,
      ).item;
    },
    attunes: (who: string, item: Given) =>
      does("complete_short_rest", who, rest("attune", item)),
    triesToAttune: (who: string, item: Given) =>
      attempt("complete_short_rest", who, rest("attune", item)),
    endsAttunement: (who: string, item: Given) =>
      does("complete_short_rest", who, rest("endAttunement", item)),
    equips: (who: string, loadout: Json) =>
      does("set_equipment_loadout", who, {
        kind: "setEquipmentLoadout",
        loadout,
      }),
    dawns: async (who: string, day: number, fills: readonly Json[]) =>
      answered(await does("pass_dawn", who, dawn(day, fills))).operation.result
        .result,
    sheet: async (who: string) =>
      inspected(await inspects(who)).operation.result.detail,
    owned: async (who: string) =>
      inspected(await inspects(who)).operation.result.detail.build.equipment
        .owned,
  };
}

export const dawn = (day: number, fills: readonly Json[]) => ({
  kind: "passDawn",
  occurrence: {
    occurrenceId: `dawn:${day}`,
    origin: "localDawn",
  },
  fills,
});

export const instanceIdOf = (item: Given): string => {
  if (item.kind !== "itemInstance")
    throw new Error(`Not one item: ${item.itemId}`);
  return item.instanceId;
};
export const itemIdOf = (item: Given): string => {
  if (item.kind !== "catalogItem")
    throw new Error(`Not made by a template: ${item.instanceId}`);
  return item.itemId;
};
