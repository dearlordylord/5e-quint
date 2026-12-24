import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { discoverSrdStatBlocks } from "../../../../scripts/srd521-stat-block-parity.ts";

import hydraInput from "../../content/stat_block_hydra.json";
import { decodeStatBlockRecordResult } from "./schema.ts";
import { srdStatBlockCollection } from "./stat-block-catalog.ts";

const TRAIT_NAMES = [
  "Bloodied Fury",
  "Bloodied Frenzy",
  "Blood Frenzy",
  "Blurred Form",
  "Sunlight Sensitivity",
  "Sunlight Weakness",
  "Light Sensitivity",
  "Aura of Authority",
  "Agile",
  "Flyby",
  "Reactive",
  "Evasion",
  "Invisibility",
  "Greater Magic Resistance",
] as const;

const EXPECTED_TRAITS = {
  Assassin: {
    name: "Evasion",
    effect: {
      kind: "dexterity_save_for_half_damage_takes_none_or_half_unless_incapacitated",
    },
  },
  Berserker: {
    name: "Bloodied Frenzy",
    effect: { kind: "attack_roll_and_saving_throw_advantage_while_bloodied" },
  },
  Boar: {
    name: "Bloodied Fury",
    effect: { kind: "attack_roll_advantage_while_bloodied" },
  },
  Cloaker: {
    name: "Light Sensitivity",
    effect: { kind: "attack_roll_disadvantage_in_bright_light" },
  },
  Deer: {
    name: "Agile",
    effect: { kind: "movement_does_not_provoke_opportunity_attacks" },
  },
  Drider: {
    name: "Sunlight Sensitivity",
    effect: { kind: "attack_roll_and_ability_check_disadvantage_in_sunlight" },
  },
  "Flying Snake": {
    name: "Flyby",
    effect: { kind: "flying_does_not_provoke_opportunity_attacks" },
  },
  Gargoyle: {
    name: "Flyby",
    effect: { kind: "flying_does_not_provoke_opportunity_attacks" },
  },
  "Giant Boar": {
    name: "Bloodied Fury",
    effect: { kind: "melee_attack_roll_advantage_while_bloodied" },
  },
  "Giant Owl": {
    name: "Flyby",
    effect: { kind: "flying_does_not_provoke_opportunity_attacks" },
  },
  "Giant Wasp": {
    name: "Flyby",
    effect: { kind: "flying_does_not_provoke_opportunity_attacks" },
  },
  Hippogriff: {
    name: "Flyby",
    effect: { kind: "flying_does_not_provoke_opportunity_attacks" },
  },
  "Hobgoblin Captain": {
    name: "Aura of Authority",
    effect: {
      kind: "emanation_attack_roll_and_saving_throw_advantage",
      radiusFeet: 10,
    },
  },
  "Invisible Stalker": {
    name: "Invisibility",
    effect: { kind: "has_invisible_condition" },
  },
  "Kobold Warrior": {
    name: "Sunlight Sensitivity",
    effect: { kind: "attack_roll_and_ability_check_disadvantage_in_sunlight" },
  },
  Marilith: {
    name: "Reactive",
    effect: { kind: "one_reaction_on_every_turn" },
  },
  Owl: {
    name: "Flyby",
    effect: { kind: "flying_does_not_provoke_opportunity_attacks" },
  },
  Pteranodon: {
    name: "Flyby",
    effect: { kind: "flying_does_not_provoke_opportunity_attacks" },
  },
  Rakshasa: {
    name: "Greater Magic Resistance",
    effect: {
      kind: "saving_throw_success_against_magical_effects_and_spell_attack_rolls_miss",
    },
  },
  Rat: {
    name: "Agile",
    effect: { kind: "movement_does_not_provoke_opportunity_attacks" },
  },
  "Sahuagin Warrior": {
    name: "Blood Frenzy",
    effect: {
      kind: "attack_roll_advantage_against_creature_missing_hit_points",
    },
  },
  Shadow: {
    name: "Sunlight Weakness",
    effect: { kind: "d20_test_disadvantage_in_sunlight" },
  },
  Specter: {
    name: "Sunlight Sensitivity",
    effect: { kind: "attack_roll_and_ability_check_disadvantage_in_sunlight" },
  },
  "Steam Mephit": {
    name: "Blurred Form",
    effect: {
      kind: "attack_roll_against_self_disadvantage_unless_incapacitated",
    },
  },
  Wight: {
    name: "Sunlight Sensitivity",
    effect: { kind: "attack_roll_and_ability_check_disadvantage_in_sunlight" },
  },
  Wraith: {
    name: "Sunlight Sensitivity",
    effect: { kind: "attack_roll_and_ability_check_disadvantage_in_sunlight" },
  },
} as const;

const SOURCE_PATHS = [
  ".references/srd-5.2.1/monsters-A-Z.md",
  ".references/srd-5.2.1/animals.md",
] as const;

const TRAIT_LINE = /^\*\*_(.+?)\._\*\* (.+)$/;

const repositoryRoot = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../../../",
);

function isCheckedTraitName(name: string | undefined): boolean {
  return TRAIT_NAMES.some((candidate) => candidate === name);
}

/** The lines of a RAW entry before its actions, which can share a trait's name. */
function linesBeforeActions(entry: readonly string[]): readonly string[] {
  const actions = entry.indexOf("#### Actions");
  return actions === -1 ? entry : entry.slice(0, actions);
}

/** Each creature whose RAW entry has one of the traits, with its text. */
function rawCheckedTraits(): ReadonlyMap<
  string,
  { readonly name: string; readonly description: string }
> {
  return new Map(
    SOURCE_PATHS.flatMap((sourcePath) => {
      const contents = readFileSync(join(repositoryRoot, sourcePath), "utf8");
      const lines = contents.split(/\r?\n/);
      const discovery = discoverSrdStatBlocks([{ sourcePath, contents }]);
      expect(discovery.issues).toEqual([]);
      return discovery.occurrences.flatMap(({ name, anchor }) =>
        linesBeforeActions(
          lines.slice(anchor.lineStart - 1, anchor.lineEnd),
        ).flatMap((line) => {
          const [, traitName, description] = line.match(TRAIT_LINE) ?? [];
          return traitName !== undefined &&
            description !== undefined &&
            isCheckedTraitName(traitName)
            ? [[name, { name: traitName, description }] as const]
            : [];
        }),
      );
    }),
  );
}

describe("Stat Block traits with a typed effect of their own, RAW fidelity", () => {
  test("every RAW creature that has one, and no other, carries its effect", () => {
    const raw = rawCheckedTraits();
    const effectKinds: ReadonlySet<string> = new Set(
      Object.values(EXPECTED_TRAITS).map(({ effect }) => effect.kind),
    );
    const authored = Object.fromEntries(
      srdStatBlockCollection.statBlocks.flatMap(({ name, statBlock }) =>
        (statBlock.traits ?? []).flatMap((trait) =>
          isCheckedTraitName(trait.name) ||
          (trait.effect !== undefined && effectKinds.has(trait.effect.kind))
            ? [[name, trait] as const]
            : [],
        ),
      ),
    );

    expect([...raw.keys()].sort()).toEqual(Object.keys(EXPECTED_TRAITS));
    expect(authored).toEqual(
      Object.fromEntries(
        Object.entries(EXPECTED_TRAITS).map(([name, trait]) => [
          name,
          { ...trait, description: raw.get(name)?.description },
        ]),
      ),
    );
  });
});

describe("the Hydra's heads", () => {
  test("its traits and Multiattack say what the SRD prints", () => {
    const hydra = srdStatBlockCollection.statBlocks.find(
      ({ name }) => name === "Hydra",
    );
    const printed = readFileSync(
      join(repositoryRoot, ".references/srd-5.2.1/monsters-A-Z.md"),
      "utf8",
    );
    const traits = (hydra?.statBlock.traits ?? []).filter(
      ({ effect }) => effect !== undefined,
    );

    expect(traits).toEqual([
      {
        name: "Multiple Heads",
        description: expect.stringMatching(/^The hydra has five heads\./),
        effect: {
          kind: "multiple_heads",
          heads: 5,
          headDiesAtDamageInTurn: 25,
          headsGrownPerDeadHead: 2,
          growthPreventedByDamageType: "fire",
          hitPointsRegainedOnGrowth: 20,
        },
      },
      {
        name: "Reactive Heads",
        description: expect.stringMatching(/^For each head the hydra has/),
        effect: { kind: "opportunity_attack_reaction_per_head_beyond_first" },
      },
    ]);
    for (const { name, description } of traits) {
      expect(printed).toContain(`**_${name}._** ${description}`);
    }
    expect(printed).toContain(
      "**_Multiattack._** The hydra makes as many Bite attacks as it has heads.",
    );
    expect(hydra?.statBlock.actions?.[0]).toMatchObject({
      kind: "executable",
      procedure: {
        kind: "multiattack",
        dispatches: [{ procedureOrdinal: 2, count: { value: 1 } }],
        perLivingHead: true,
      },
    });
  });

  test("what counts heads needs the trait that gives them", () => {
    const traitless = (effectKinds: readonly string[]) => ({
      ...hydraInput,
      statBlock: {
        ...hydraInput.statBlock,
        traits: hydraInput.statBlock.traits.filter(
          (trait) =>
            !("effect" in trait) || !effectKinds.includes(trait.effect.kind),
        ),
      },
    });
    const reactiveHeads = "opportunity_attack_reaction_per_head_beyond_first";
    const decodes = (input: unknown) =>
      Result.isSuccess(decodeStatBlockRecordResult(input));

    expect(decodes(hydraInput)).toBe(true);
    expect(decodes(traitless([reactiveHeads]))).toBe(true);
    expect(decodes(traitless(["multiple_heads"]))).toBe(false);
    // Its Multiattack alone counts heads too.
    expect(decodes(traitless(["multiple_heads", reactiveHeads]))).toBe(false);
  });
});
