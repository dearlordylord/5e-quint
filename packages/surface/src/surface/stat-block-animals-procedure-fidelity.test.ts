import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { Schema } from "effect";
import { describe, expect, test } from "vitest";

import { statBlockId } from "@dnd/shared/game-facts";

import { srdStatBlockCollection } from "./stat-block-catalog.ts";
import { projectAuthoredStatBlocks } from "./stat-block-raw-projection.test-support.ts";
import { SrdStatBlockRecordSchema } from "./schema.ts";
import { multiattackDispatchProcedureOrdinals } from "./stat-block-types.ts";

const animalRecords = srdStatBlockCollection.statBlocks.filter((record) =>
  record.provenance.section.startsWith("animals.md:"),
);
const animalRecordsById = new Map(
  animalRecords.map((record) => [record.id, record]),
);
const decodeSrdStatBlockRecord = Schema.decodeUnknownSync(
  SrdStatBlockRecordSchema,
);
const animalsSourceText = readFileSync(
  join(
    dirname(fileURLToPath(import.meta.url)),
    "../../../../.references/srd-5.2.1/animals.md",
  ),
  "utf8",
);

const PROCEDURE_SECTIONS = ["actions", "bonusActions", "reactions"] as const;
type ProcedureSection = (typeof PROCEDURE_SECTIONS)[number];

const requireAnimal = (id: string) => {
  const record = animalRecordsById.get(statBlockId(id));
  expect(record, `Expected installed Animals record ${id}.`).toBeDefined();
  if (record === undefined) throw new Error(`Missing Animals record ${id}.`);
  return record;
};

const requireEntry = (id: string, section: ProcedureSection, name: string) => {
  const entry = requireAnimal(id).statBlock[section]?.find((candidate) =>
    candidate.kind === "executable"
      ? candidate.procedure.name === name
      : candidate.name === name,
  );
  expect(entry, `Expected ${id} ${section} entry ${name}.`).toBeDefined();
  if (entry === undefined)
    throw new Error(`Missing ${id} ${section} entry ${name}.`);
  return entry;
};

const expectLimitedUse = (
  id: string,
  section: ProcedureSection,
  name: string,
  limit:
    | { readonly kind: "daily"; readonly uses: number }
    | { readonly kind: "recharge"; readonly minimumRoll: number },
) => {
  expect(requireAnimal(id).statBlock.resources).toEqual([
    { ordinal: 1, ownership: "shared", limit },
  ]);
  const entry = requireEntry(id, section, name);
  const refs =
    entry.kind === "executable" && entry.procedure.kind === "spellcasting"
      ? entry.procedure.groups.find((group) => group.kind === "limited")
          ?.resourceRefs
      : entry.resourceRefs;
  expect(refs).toEqual({
    kind: "some",
    ordinals: [1],
  });
};

describe("Animals Stat Block procedure fidelity", () => {
  test("preserves the Swarm of Insects GM-selected Speed alternative", () => {
    expect(animalsSourceText).toContain(
      "**Speed** 20 ft., Climb or Fly 20 ft. (GM's choice)",
    );
    const swarm = requireAnimal("stat_block_swarm_of_insects");
    expect(
      projectAuthoredStatBlocks([swarm], "")[0]?.generalFacts.speeds,
    ).toEqual([
      { kind: "walk", feet: { kind: "literal", value: 20 } },
      {
        kind: "gm_choice",
        alternatives: [
          { kind: "climb", feet: { kind: "literal", value: 20 } },
          { kind: "fly", feet: { kind: "literal", value: 20 } },
        ],
      },
    ]);
  });

  test("preserves both Giant Wolf Spider senses from its explicit Animals anchor", () => {
    const giantWolfSpider = requireAnimal("stat_block_giant_wolf_spider");
    const sourceLines = animalsSourceText.split("\n");
    const anchor = giantWolfSpider.provenance.section.match(
      /^animals\.md:(\d+)-(\d+)$/,
    );
    expect(anchor).not.toBeNull();
    if (anchor === null) return;
    const sourceSpan = sourceLines
      .slice(Number(anchor[1]) - 1, Number(anchor[2]))
      .join("\n");

    expect(giantWolfSpider.provenance.section).toBe("animals.md:3707-3779");
    expect(sourceSpan).toContain("## Giant Wolf Spider");
    expect(sourceSpan).toContain(
      "**Senses** Blindsight 10 ft., Darkvision 60 ft.; Passive Perception 13",
    );
    expect(giantWolfSpider.statBlock.senses).toEqual([
      { kind: "blindsight", rangeFeet: 10 },
      { kind: "darkvision", rangeFeet: 60 },
    ]);
  });

  test("admits only fully typed attacks and executable Multiattack children", () => {
    for (const record of animalRecords) {
      for (const section of PROCEDURE_SECTIONS) {
        const entries = record.statBlock[section] ?? [];
        const entriesByOrdinal = new Map(
          entries.map((entry) => [entry.procedureOrdinal, entry]),
        );

        for (const entry of entries) {
          if (entry.kind !== "executable") continue;
          if (entry.procedure.kind === "multiattack") {
            for (const procedureOrdinal of entry.procedure.dispatches.flatMap(
              multiattackDispatchProcedureOrdinals,
            )) {
              expect(
                entriesByOrdinal.get(procedureOrdinal)?.kind,
                `${record.id} Multiattack dispatches a non-executable child.`,
              ).toBe("executable");
            }
          }
        }
      }
    }
  });

  test("types every authored Pack Tactics trait", () => {
    const packTacticsTraits = animalRecords.flatMap(
      (record) =>
        record.statBlock.traits?.filter(
          (trait) => trait.name === "Pack Tactics",
        ) ?? [],
    );

    expect(packTacticsTraits).not.toHaveLength(0);
    for (const trait of packTacticsTraits) {
      expect(trait.effect).toEqual({
        kind: "attack_roll_advantage_when_non_incapacitated_ally_within_5_feet_of_target",
      });
    }
  });

  test("separates spoken languages from understanding-only languages", () => {
    for (const [id, additionallyUnderstood] of [
      ["stat_block_giant_eagle", ["Common", "Primordial (Auran)"]],
      ["stat_block_giant_elk", ["Common", "Elvish", "Sylvan"]],
      ["stat_block_giant_owl", ["Common", "Elvish", "Sylvan"]],
    ] as const) {
      expect(requireAnimal(id).statBlock.communication).toEqual({
        kind: "spoken_and_understood",
        languages: { kind: "named", languages: ["Celestial"] },
        additionallyUnderstoodButCannotSpeak: {
          kind: "named",
          languages: additionallyUnderstood,
        },
      });
    }

    expect(
      requireAnimal("stat_block_giant_vulture").statBlock.communication,
    ).toEqual({
      kind: "understood_but_cannot_speak",
      languages: { kind: "named", languages: ["Common"] },
    });
  });

  test("distinguishes executable damage from unsupported attack conditions", () => {
    expect(requireEntry("stat_block_badger", "actions", "Bite")).toMatchObject({
      kind: "executable",
      procedure: { kind: "attack_roll" },
    });
    expect(requireEntry("stat_block_crab", "actions", "Claw")).toMatchObject({
      kind: "executable",
      procedure: { attackAbility: "dex", kind: "attack_roll" },
    });
    expect(
      requireEntry("stat_block_giant_fire_beetle", "actions", "Bite"),
    ).toMatchObject({
      kind: "executable",
      procedure: {
        kind: "attack_roll",
        onHit: [
          {
            amount: { kind: "fixed", static: 1 },
            damageType: "fire",
            kind: "damage",
          },
        ],
      },
    });
    expect(requireEntry("stat_block_piranha", "actions", "Bite")).toMatchObject(
      {
        kind: "executable",
        procedure: {
          kind: "attack_roll",
          advantageWhen: "target_is_missing_hit_points",
        },
      },
    );
  });

  test("retains complete typed attack damage and condition riders", () => {
    expect(
      requireEntry("stat_block_ankylosaurus", "actions", "Tail"),
    ).toMatchObject({
      kind: "executable",
      procedure: {
        onHit: expect.arrayContaining([
          {
            condition: "prone",
            kind: "apply_condition_if_target_size_at_most",
            maxCreatureSize: "huge",
          },
        ]),
      },
    });
    expect(
      requireEntry("stat_block_giant_vulture", "actions", "Gouge"),
    ).toMatchObject({
      kind: "executable",
      procedure: {
        onHit: expect.arrayContaining([
          {
            condition: "poisoned",
            expiresAt: { kind: "target_next_turn_end" },
            kind: "apply_condition",
          },
        ]),
      },
    });
    expect(
      requireEntry("stat_block_flying_snake", "actions", "Bite"),
    ).toMatchObject({
      kind: "executable",
      procedure: {
        attackAbility: "dex",
        onHit: [
          { damageType: "piercing", kind: "damage" },
          { damageType: "poison", kind: "damage" },
        ],
      },
    });
    expect(
      requireEntry("stat_block_giant_scorpion", "actions", "Sting"),
    ).toMatchObject({
      kind: "executable",
      procedure: {
        onHit: [
          { damageType: "piercing", kind: "damage" },
          { damageType: "poison", kind: "damage" },
        ],
      },
    });
    expect(requireEntry("stat_block_eagle", "actions", "Talons")).toMatchObject(
      {
        kind: "executable",
        procedure: { attackAbility: "dex", reachFeet: 5 },
      },
    );
    expect(
      requireEntry("stat_block_giant_rat", "actions", "Bite"),
    ).toMatchObject({
      kind: "executable",
      procedure: { attackAbility: "dex", reachFeet: 5 },
    });
  });

  test("retains RAW limited-use ownership and complete textual spell lists", () => {
    expectLimitedUse("stat_block_ape", "actions", "Rock", {
      kind: "recharge",
      minimumRoll: 6,
    });
    expectLimitedUse("stat_block_giant_ape", "actions", "Boulder Toss", {
      kind: "recharge",
      minimumRoll: 6,
    });
    expectLimitedUse("stat_block_giant_hyena", "bonusActions", "Rampage", {
      kind: "daily",
      uses: 1,
    });
    expectLimitedUse("stat_block_giant_octopus", "reactions", "Ink Cloud", {
      kind: "daily",
      uses: 1,
    });
    expectLimitedUse("stat_block_giant_owl", "actions", "Spellcasting", {
      kind: "daily",
      uses: 1,
    });
    expectLimitedUse("stat_block_giant_spider", "actions", "Web", {
      kind: "recharge",
      minimumRoll: 5,
    });
    expectLimitedUse("stat_block_swarm_of_ravens", "actions", "Cacophony", {
      kind: "recharge",
      minimumRoll: 6,
    });

    expect(
      requireEntry("stat_block_giant_owl", "actions", "Spellcasting"),
    ).toMatchObject({
      kind: "executable",
      procedure: {
        kind: "spellcasting",
        ability: "wis",
        components: { v: false, s: false, m: false },
      },
    });
  });

  test("detects a declared resource mutation in structurally parsed prose", () => {
    const giantOwl = requireAnimal("stat_block_giant_owl");
    const dailyResource = giantOwl.statBlock.resources?.find(
      (resource) => resource.limit.kind === "daily",
    );
    if (dailyResource?.limit.kind !== "daily") {
      throw new Error("Giant Owl resource mutation requires the daily fixture");
    }
    const canonicalProjection = projectAuthoredStatBlocks([giantOwl], "");
    const mutated = decodeSrdStatBlockRecord({
      ...giantOwl,
      statBlock: {
        ...giantOwl.statBlock,
        resources: giantOwl.statBlock.resources?.map((resource) =>
          resource === dailyResource
            ? { ...resource, limit: { ...dailyResource.limit, uses: 2 } }
            : resource,
        ),
      },
    });
    const mutatedProjection = projectAuthoredStatBlocks([mutated], "");

    expect(mutatedProjection).not.toEqual(canonicalProjection);
    expect(mutatedProjection[0]?.resources).toContainEqual({
      kind: "daily",
      uses: 2,
      ownership: "shared",
    });
    expect(
      mutatedProjection[0]?.procedures.find(
        (procedure) => procedure.name === "Spellcasting",
      ),
    ).toMatchObject({
      kind: "spellcasting",
      groups: expect.arrayContaining([
        expect.objectContaining({
          resourceLimits: [{ kind: "daily", uses: 2, ownership: "shared" }],
        }),
      ]),
    });
  });

  test("publishes every omitted bonus action and reaction in its RAW section", () => {
    expect(
      requireEntry("stat_block_elephant", "bonusActions", "Trample"),
    ).toMatchObject({ kind: "textOnly", reason: "unsupported_action_shape" });
    expect(
      requireEntry("stat_block_giant_ape", "bonusActions", "Leap"),
    ).toMatchObject({ kind: "textOnly" });
    expect(
      requireEntry("stat_block_giant_seahorse", "bonusActions", "Bubble Dash"),
    ).toMatchObject({ kind: "textOnly" });
    expect(
      requireEntry("stat_block_mammoth", "bonusActions", "Trample"),
    ).toMatchObject({ kind: "textOnly", reason: "unsupported_action_shape" });

    for (const id of [
      "stat_block_panther",
      "stat_block_saber_toothed_tiger",
      "stat_block_tiger",
    ]) {
      expect(requireEntry(id, "bonusActions", "Nimble Escape")).toMatchObject({
        kind: "executable",
        procedure: {
          kind: "action_option",
          options: ["disengage", "hide"],
        },
      });
    }
  });
});
