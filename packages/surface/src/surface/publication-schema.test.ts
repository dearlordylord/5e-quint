import { STRICT_OBJECT_PARSE_OPTIONS } from "@dnd/shared/json-schema";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import Ajv2020 from "ajv/dist/2020.js";

import adamantineArmorInput from "../../content/magic_item_adamantine_armor.json";
import bagOfHoldingInput from "../../content/magic_item_bag_of_holding.json";
import cloakOfProtectionInput from "../../content/magic_item_cloak_of_protection.json";
import ammunitionTemplateInput from "../../content/magic_item_ammunition_1_2_or_3.json";
import magicMouthInput from "../../content/magic_mouth.json";
import sentinelShieldInput from "../../content/magic_item_sentinel_shield.json";
import { SRD_SURFACE_PUBLICATION_FILE_NAMES } from "./publication-artifacts.ts";
import {
  AnchoredTriggerMechanicsSchema,
  PassiveMechanicsSchema,
  PublishedSrdSurfaceSchema,
  SrdSurfaceJsonSchema,
  SubclassRecordSchema,
  SrdUnitRecordSchema,
  UNIT_RECORD_MEMBER_SCHEMAS,
  UnitRecordSchema,
  type PublishedSrdSurface,
} from "./schema.ts";

const syntheticMagicItemVariantsInput = {
  id: "synthetic_magic_item_variants",
  name: "Synthetic Variant Item",
  provenance: {
    kind: "synthetic-test",
    section: "publication-schema-test",
  },
  kind: "magic_item",
  defaultAttunement: { requiresAttunement: false },
  variants: [
    {
      id: "synthetic_magic_item_variant",
      name: "Synthetic Variant",
      rarity: "common",
      mechanics: { family: "passive", grants: [] },
      destruction: { kind: "none" },
    },
  ],
};

const authoredUnits = (aggregate: PublishedSrdSurface) =>
  aggregate.units.map(({ rulesExcerpt: _rulesExcerpt, ...unit }) => unit);

const canonicalVariantInputs = (
  aggregate: PublishedSrdSurface,
): ReadonlyArray<unknown> => [
  ...authoredUnits(aggregate),
  bagOfHoldingInput,
  cloakOfProtectionInput,
  syntheticMagicItemVariantsInput,
  adamantineArmorInput,
  sentinelShieldInput,
  ammunitionTemplateInput,
];

const readPublishedAggregate = () => {
  const aggregatePath = fileURLToPath(
    new URL(
      `../../publication/${SRD_SURFACE_PUBLICATION_FILE_NAMES.aggregate}`,
      import.meta.url,
    ),
  );
  return JSON.parse(readFileSync(aggregatePath, "utf8"));
};

describe("committed SRD Surface publication", () => {
  test("publishes generated rules excerpts without canonical descriptions", () => {
    const aggregate = Schema.decodeUnknownSync(
      PublishedSrdSurfaceSchema,
      STRICT_OBJECT_PARSE_OPTIONS,
    )(readPublishedAggregate());

    for (const record of [...aggregate.units, ...aggregate.statBlocks]) {
      expect(record).not.toHaveProperty("description");
      expect(record.rulesExcerpt.trim().length).toBeGreaterThan(0);
    }
  });

  test("gives each spell the rules text of that spell alone", () => {
    const aggregate = Schema.decodeUnknownSync(
      PublishedSrdSurfaceSchema,
      STRICT_OBJECT_PARSE_OPTIONS,
    )(readPublishedAggregate());
    const spells = aggregate.units.filter((unit) => unit.kind === "spell");
    // The line below a spell's name: "_Level 2 Conjuration (Paladin)_".
    const spellHeader = /^_(?:Level \d \w+|\w+ Cantrip) \(.+\)_$/gm;

    expect(spells.length).toBeGreaterThan(0);
    expect(
      spells
        .map((spell) => ({
          id: spell.id,
          spellsInExcerpt: spell.rulesExcerpt.match(spellHeader)?.length ?? 0,
        }))
        .filter(({ spellsInExcerpt }) => spellsInExcerpt !== 1),
    ).toEqual([]);
  });

  test("starts the rules text of each spell and magic item with its own heading", () => {
    const aggregate = Schema.decodeUnknownSync(
      PublishedSrdSurfaceSchema,
      STRICT_OBJECT_PARSE_OPTIONS,
    )(readPublishedAggregate());
    const headed = aggregate.units.filter(({ provenance }) =>
      /^(?:spells|magic-items)\.md#[^;]+$/.test(provenance.section),
    );

    expect(headed.length).toBeGreaterThan(0);
    expect(
      headed
        .filter(
          ({ provenance, rulesExcerpt }) =>
            rulesExcerpt.split("\n", 1)[0]?.replace(/^#+ /, "") !==
            provenance.section.split("#")[1],
        )
        .map(({ id, rulesExcerpt }) => [id, rulesExcerpt.split("\n", 1)[0]]),
    ).toEqual([]);
  });

  test("gives each species trait the rules text of that trait alone", () => {
    const aggregate = Schema.decodeUnknownSync(
      PublishedSrdSurfaceSchema,
      STRICT_OBJECT_PARSE_OPTIONS,
    )(readPublishedAggregate());
    const traits = aggregate.units.filter(
      (unit) => unit.kind === "species_trait",
    );
    // A trait starts with its name: "_Fey Ancestry._ You have Advantage".
    const traitName = /^_([^_]+)\._ /gm;

    expect(traits.length).toBeGreaterThan(0);
    expect(
      traits
        .map(({ id, name, rulesExcerpt }) => ({
          id,
          name: name.replace(/ \(.+\)$/, ""),
          traitsInExcerpt: [...rulesExcerpt.matchAll(traitName)].map(
            ([, trait]) => trait,
          ),
        }))
        .filter(
          ({ name, traitsInExcerpt }) =>
            traitsInExcerpt.length !== 1 || traitsInExcerpt[0] !== name,
        ),
    ).toEqual([]);
  });

  test("gives a class feature no more entries than its section cites", () => {
    const aggregate = Schema.decodeUnknownSync(
      PublishedSrdSurfaceSchema,
      STRICT_OBJECT_PARSE_OPTIONS,
    )(readPublishedAggregate());
    const features = aggregate.units.filter(
      (unit) => unit.kind === "class_feature",
    );
    const featureHeading = /^#### Level \d+: /gm;

    expect(features.length).toBeGreaterThan(0);
    expect(
      features
        .map(({ id, provenance, rulesExcerpt }) => ({
          id,
          cited: provenance.section.split(";").length,
          entries: rulesExcerpt.match(featureHeading)?.length ?? 0,
        }))
        .filter(({ cited, entries }) => entries > cited),
    ).toEqual([]);
  });

  test("ends no rules text with the heading of the next entry", () => {
    const aggregate = Schema.decodeUnknownSync(
      PublishedSrdSurfaceSchema,
      STRICT_OBJECT_PARSE_OPTIONS,
    )(readPublishedAggregate());

    expect(
      [...aggregate.units, ...aggregate.statBlocks]
        .filter(({ rulesExcerpt }) =>
          /^#{1,6} /.test(rulesExcerpt.split("\n").at(-1) ?? ""),
        )
        .map(({ id }) => id),
    ).toEqual([]);
  });

  test("specializes and decodes every canonical concrete UnitRecord member", () => {
    const aggregate = Schema.decodeUnknownSync(
      PublishedSrdSurfaceSchema,
      STRICT_OBJECT_PARSE_OPTIONS,
    )(readPublishedAggregate());
    const inputs = canonicalVariantInputs(aggregate);

    expect(UNIT_RECORD_MEMBER_SCHEMAS).toHaveLength(42);
    for (const [index, memberSchema] of UNIT_RECORD_MEMBER_SCHEMAS.entries()) {
      const input = inputs.find((candidate) =>
        Result.isSuccess(
          Schema.decodeUnknownResult(
            memberSchema,
            STRICT_OBJECT_PARSE_OPTIONS,
          )(candidate),
        ),
      );
      expect(
        input,
        `Missing canonical UnitRecord member ${index}`,
      ).toBeDefined();
      if (input === undefined) continue;

      const record = Schema.decodeUnknownSync(
        UnitRecordSchema,
        STRICT_OBJECT_PARSE_OPTIONS,
      )(input);
      if (record.provenance.kind === "srd-5.2.1") {
        expect(() =>
          Schema.decodeUnknownSync(
            SrdUnitRecordSchema,
            STRICT_OBJECT_PARSE_OPTIONS,
          )(input),
        ).not.toThrow();
      }
    }
  });

  test("retains list-prepared and Pact Magic class progression checks", () => {
    const aggregate = Schema.decodeUnknownSync(
      PublishedSrdSurfaceSchema,
      STRICT_OBJECT_PARSE_OPTIONS,
    )(readPublishedAggregate());
    const listPreparedClass = authoredUnits(aggregate).find(
      (record) =>
        record.kind === "class" &&
        record.className === "bard" &&
        record.spellcasting?.kind ===
          "list_prepared_spellcasting_progression_creation",
    );
    expect(listPreparedClass).toBeDefined();
    if (
      listPreparedClass === undefined ||
      listPreparedClass.kind !== "class" ||
      listPreparedClass.spellcasting?.kind !==
        "list_prepared_spellcasting_progression_creation"
    ) {
      return;
    }

    const invalidListPreparedClass = {
      ...listPreparedClass,
      spellcasting: {
        ...listPreparedClass.spellcasting,
        spellcastingAbility: "wis",
      },
    };
    expect(() =>
      Schema.decodeUnknownSync(
        SrdUnitRecordSchema,
        STRICT_OBJECT_PARSE_OPTIONS,
      )(invalidListPreparedClass),
    ).toThrow();

    const pactMagicClass = authoredUnits(aggregate).find(
      (record) =>
        record.kind === "class" &&
        record.className === "warlock" &&
        record.spellcasting?.kind === "pact_magic_spellcasting_creation",
    );
    expect(pactMagicClass).toBeDefined();
    if (
      pactMagicClass === undefined ||
      pactMagicClass.kind !== "class" ||
      pactMagicClass.spellcasting?.kind !== "pact_magic_spellcasting_creation"
    ) {
      return;
    }

    const invalidPactMagicClass = {
      ...pactMagicClass,
      spellcasting: {
        ...pactMagicClass.spellcasting,
        pactSlotProjection: {
          ...pactMagicClass.spellcasting.pactSlotProjection,
          count: 2,
        },
      },
    };
    expect(() =>
      Schema.decodeUnknownSync(
        SrdUnitRecordSchema,
        STRICT_OBJECT_PARSE_OPTIONS,
      )(invalidPactMagicClass),
    ).toThrow();
  });

  test("allocates fresh arrays for decoding defaults", () => {
    const firstPassive = Schema.decodeUnknownSync(
      PassiveMechanicsSchema,
      STRICT_OBJECT_PARSE_OPTIONS,
    )({
      family: "passive",
    });
    const secondPassive = Schema.decodeUnknownSync(
      PassiveMechanicsSchema,
      STRICT_OBJECT_PARSE_OPTIONS,
    )({
      family: "passive",
    });
    expect(firstPassive.grants).toEqual([]);
    expect(firstPassive.grants).not.toBe(secondPassive.grants);

    const firstSubclass = Schema.decodeUnknownSync(
      SubclassRecordSchema,
      STRICT_OBJECT_PARSE_OPTIONS,
    )({
      id: "synthetic_subclass",
      name: "Synthetic Subclass",
      provenance: {
        kind: "synthetic-test",
        section: "publication-schema-test",
      },
      kind: "subclass",
      className: "barbarian",
    });
    const secondSubclass = Schema.decodeUnknownSync(
      SubclassRecordSchema,
      STRICT_OBJECT_PARSE_OPTIONS,
    )({
      id: "synthetic_subclass",
      name: "Synthetic Subclass",
      provenance: {
        kind: "synthetic-test",
        section: "publication-schema-test",
      },
      kind: "subclass",
      className: "barbarian",
    });
    expect(firstSubclass.featureGrants).toEqual([]);
    expect(firstSubclass.featureGrants).not.toBe(secondSubclass.featureGrants);

    const firstAnchored = Schema.decodeUnknownSync(
      AnchoredTriggerMechanicsSchema,
      STRICT_OBJECT_PARSE_OPTIONS,
    )(magicMouthInput.mechanics);
    const secondAnchored = Schema.decodeUnknownSync(
      AnchoredTriggerMechanicsSchema,
      STRICT_OBJECT_PARSE_OPTIONS,
    )(magicMouthInput.mechanics);
    expect(firstAnchored.filters).toEqual([]);
    expect(firstAnchored.filters).not.toBe(secondAnchored.filters);
  });

  test("round-trips the encoded publication wire shape", () => {
    const encoded = readPublishedAggregate();
    const decoded = Schema.decodeUnknownSync(
      PublishedSrdSurfaceSchema,
      STRICT_OBJECT_PARSE_OPTIONS,
    )(encoded);
    expect(
      Schema.encodeSync(
        PublishedSrdSurfaceSchema,
        STRICT_OBJECT_PARSE_OPTIONS,
      )(decoded),
    ).toEqual(encoded);
  });

  test("validates the encoded aggregate with the generated JSON schema", () => {
    const decoded = Schema.decodeUnknownSync(
      PublishedSrdSurfaceSchema,
      STRICT_OBJECT_PARSE_OPTIONS,
    )(readPublishedAggregate());
    const encoded = Schema.encodeSync(
      PublishedSrdSurfaceSchema,
      STRICT_OBJECT_PARSE_OPTIONS,
    )(decoded);
    const validate = new Ajv2020({
      strict: false,
      inlineRefs: false,
      code: { optimize: 0 },
    }).compile(SrdSurfaceJsonSchema);

    expect(validate(encoded), JSON.stringify(validate.errors)).toBe(true);
  }, 180_000);

  test("compiles and validates with an independent Draft 2020-12 validator", () => {
    const surfacePackagePath = fileURLToPath(new URL("../..", import.meta.url));
    const schemaPath = fileURLToPath(
      new URL(
        `../../publication/${SRD_SURFACE_PUBLICATION_FILE_NAMES.schema}`,
        import.meta.url,
      ),
    );
    const aggregatePath = fileURLToPath(
      new URL(
        `../../publication/${SRD_SURFACE_PUBLICATION_FILE_NAMES.aggregate}`,
        import.meta.url,
      ),
    );
    const result = execFileSync(
      process.execPath,
      [
        "--max-old-space-size=512",
        // Ajv nests an anyOf's members in one another, and V8 parses the result
        // recursively: the 228 EffectAtom members need more than the default
        // 984 KB.
        "--stack-size=2000",
        "--input-type=module",
        "--eval",
        `
          import { readFileSync } from "node:fs";
          import Ajv2020 from "ajv/dist/2020.js";
          const schema = JSON.parse(readFileSync(${JSON.stringify(schemaPath)}, "utf8"));
          const aggregate = JSON.parse(readFileSync(${JSON.stringify(aggregatePath)}, "utf8"));
          // Effect's NonEmptyArray is emitted as a legal Draft 2020-12 tuple
          // (prefixItems plus items) without Ajv's optional strict-tuple
          // warning metadata. The published root collections use minItems(1)
          // directly in the canonical graph; validate the document under the
          // independent Draft 2020-12 implementation without that warning mode.
          const validate = new Ajv2020({ strict: false, inlineRefs: false, code: { optimize: 0 } }).compile(schema);
          if (!validate(aggregate)) {
            console.error(JSON.stringify(validate.errors));
            process.exit(1);
          }
          const withFirstUnit = (change) => ({
            ...aggregate,
            units: [change(aggregate.units[0]), ...aggregate.units.slice(1)],
          });
          const withFirstStatBlock = (change) => ({
            ...aggregate,
            statBlocks: [change(aggregate.statBlocks[0]), ...aggregate.statBlocks.slice(1)],
          });
          const invalidCases = {
            unknownProperty: withFirstUnit((unit) => ({ ...unit, unknownProperty: true })),
            nonSrdProvenance: withFirstUnit((unit) => ({
              ...unit,
              provenance: { ...unit.provenance, kind: "synthetic-test" },
            })),
            emptyCollections: { ...aggregate, units: [], statBlocks: [] },
            statBlockInUnits: { ...aggregate, units: [aggregate.statBlocks[0]] },
            unitInStatBlocks: { ...aggregate, statBlocks: [aggregate.units[0]] },
            emptyImmunities: withFirstStatBlock((statBlock) => ({
              ...statBlock,
              statBlock: { ...statBlock.statBlock, immunities: {} },
            })),
            contradictoryImmunities: withFirstStatBlock((statBlock) => ({
              ...statBlock,
              statBlock: {
                ...statBlock.statBlock,
                immunities: {
                  conditions: ["charmed"],
                  qualifiedConditions: [{ condition: "charmed", qualifier: "from a synthetic source" }],
                },
              },
            })),
          };
          const validMixedImmunities = withFirstStatBlock((statBlock) => ({
            ...statBlock,
            statBlock: {
              ...statBlock.statBlock,
              immunities: {
                damageTypes: ["fire"],
                conditions: ["poisoned"],
                qualifiedConditions: [{ condition: "charmed", qualifier: "from a synthetic source" }],
              },
            },
          }));
          if (!validate(validMixedImmunities)) {
            console.error("distinct mixed immunities were rejected: " + JSON.stringify(validate.errors));
            process.exit(1);
          }
          for (const [name, invalid] of Object.entries(invalidCases)) {
            if (validate(invalid)) {
              console.error(name + " was accepted");
              process.exit(1);
            }
          }
          console.log("valid; rejected " + Object.keys(invalidCases).join(","));
        `,
      ],
      { cwd: surfacePackagePath, encoding: "utf8", timeout: 120_000 },
    );

    expect(result.trim()).toBe(
      "valid; rejected unknownProperty,nonSrdProvenance,emptyCollections,statBlockInUnits,unitInStatBlocks,emptyImmunities,contradictoryImmunities",
    );
  }, 180_000);
});
