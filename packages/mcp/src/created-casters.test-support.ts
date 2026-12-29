// Casters made through the creation tools, as a table makes them.
import { Schema } from "effect";
import { druidLevelEightKnownFormStatBlockIds } from "../../character-creation-runtime/src/druid-level-path-scenario.test-support.ts";
import { initialProgressionFill } from "../test-support/creation-hole-ids.ts";
import type { Json, Table } from "./damage-reaction-table.test-support.ts";

const ChoicesSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      creationInputs: Schema.Array(
        Schema.Struct({ holeId: Schema.String, fillSchema: Schema.Unknown }),
      ),
    }),
  }),
});
const OptionsSchema = Schema.Struct({
  properties: Schema.Struct({
    optionIds: Schema.Struct({
      minItems: Schema.Number,
      items: Schema.Union([
        Schema.Struct({ enum: Schema.Array(Schema.String) }),
        Schema.Struct({
          anyOf: Schema.Array(
            Schema.Struct({ enum: Schema.Array(Schema.String) }),
          ),
        }),
      ]),
    }),
  }),
});

const AREA_SPELLS = [
  "insect_plague",
  "moonbeam",
  "wind_wall",
  "wall_of_fire",
  "grease",
  "entangle",
  "black_tentacles",
  "cloudkill",
] as const;

/** Each question takes its first options, and these spells where they are. */
function picks(
  holeId: string,
  fillSchema: unknown,
  overrides: Readonly<Record<string, readonly string[]>>,
  chosen: Set<string>,
  spells: readonly string[],
): Json {
  const override = Object.entries(overrides).find(([key]) =>
    holeId.endsWith(key),
  )?.[1];
  if (override !== undefined)
    return { kind: "choice", holeId, optionIds: override };
  const { optionIds } =
    Schema.decodeUnknownSync(OptionsSchema)(fillSchema).properties;
  const offered =
    "enum" in optionIds.items
      ? optionIds.items.enum
      : optionIds.items.anyOf.flatMap((member) => member.enum);
  // A Wizard's spellbook question at each level offers the spells it has.
  const options = holeId.includes("spellbook")
    ? offered.filter((option) => !chosen.has(option))
    : offered;
  const preferred = options.filter((option) =>
    spells.some((spell) => option.includes(spell)),
  );
  const picked = [
    ...preferred,
    ...options.filter((option) => !preferred.includes(option)),
  ].slice(0, optionIds.minItems);
  if (holeId.includes("spellbook"))
    for (const option of picked) chosen.add(option);
  return { kind: "choice", holeId, optionIds: picked };
}

/** A Druid 9 of the Circle of the Land, a Cleric 9, a Wizard 9 or a Wizard 1. */
export const CASTERS = {
  druid: {
    progression: [
      "class_druid",
      ...Array<string>(8).fill("class_druid"),
    ] as const,
    picks: {},
    finalization: {
      druidCircleLand: { land: "polar" },
      druidWildShapeKnownFormStatBlockIds: druidLevelEightKnownFormStatBlockIds,
    },
  },
  cleric: {
    progression: [
      "class_cleric",
      ...Array<string>(8).fill("class_cleric"),
    ] as const,
    picks: {},
    finalization: {},
  },
  wizard9: {
    progression: [
      "class_wizard",
      ...Array<string>(8).fill("class_wizard"),
    ] as const,
    picks: { equipment_purchase: ["weapon_dagger"] },
    finalization: {},
  },
  wizard: {
    progression: ["class_wizard"],
    picks: { equipment_purchase: ["weapon_dagger"] },
    finalization: {},
  },
} as const;

/**
 * Creates the caster through the creation tools, as `name`. It takes the area
 * spells where it can, and the other spells it is told to.
 */
export async function createsCaster(
  table: Table,
  caster: keyof typeof CASTERS,
  {
    name = caster,
    alsoPrefers = [],
    answers = {},
    species = "species_human",
  }: {
    readonly name?: string;
    readonly alsoPrefers?: readonly string[];
    readonly answers?: Readonly<Record<string, readonly string[]>>;
    readonly species?: "species_human" | "species_elf" | "species_dwarf";
  } = {},
): Promise<void> {
  const { progression, picks: defaults, finalization } = CASTERS[caster];
  const overrides = { ...defaults, ...answers };
  const draftId = `draft:${name}`;
  const chosen = new Set<string>();
  await table.call("create_character_draft", { draftId });
  let fills: readonly Json[] = [
    initialProgressionFill(progression),
    {
      kind: "choice",
      holeId: "cc:draft:draft.background",
      optionIds: ["background_sage"],
    },
    {
      kind: "choice",
      holeId: "cc:draft:draft.species",
      optionIds: [species],
    },
    {
      kind: "abilityScores",
      holeId: "cc:draft:draft.abilityScoreGeneration",
      method: "standardArray",
      value: { str: 8, dex: 14, con: 13, int: 10, wis: 15, cha: 12 },
    },
    {
      kind: "choice",
      holeId: "cc:draft:draft.languages",
      optionIds: ["Dwarvish", "Goblin"],
    },
    {
      kind: "choice",
      holeId: "cc:draft:draft.alignment",
      optionIds: ["neutral_good"],
    },
  ];
  for (let revision = 0; fills.length > 0; revision += 1) {
    const { refused, text, json } = await table.call(
      "apply_character_creation_choices",
      { draftId, expectedRevision: revision, fills },
    );
    if (refused) throw new Error(text);
    fills = Schema.decodeUnknownSync(ChoicesSchema)(
      json,
    ).operation.result.creationInputs.map(({ holeId, fillSchema }) =>
      picks(holeId, fillSchema, overrides, chosen, [
        ...AREA_SPELLS,
        ...alsoPrefers,
      ]),
    );
  }
  const { refused, text } = await table.call("finalize_character", {
    draftId,
    ...finalization,
  });
  if (refused || !text.includes('"tag":"ready"')) throw new Error(text);
}
