import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vitest";

import { discoverSrdStatBlocks } from "../../../../scripts/srd521-stat-block-parity.ts";

import { srdStatBlockCollection } from "./stat-block-catalog.ts";

const STATE_ROLL_MODE_TRAIT_NAMES = [
  "Bloodied Fury",
  "Bloodied Frenzy",
  "Blood Frenzy",
  "Blurred Form",
  "Sunlight Sensitivity",
  "Sunlight Weakness",
  "Light Sensitivity",
  "Aura of Authority",
] as const;

const EXPECTED_TRAITS = {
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
  Drider: {
    name: "Sunlight Sensitivity",
    effect: { kind: "attack_roll_and_ability_check_disadvantage_in_sunlight" },
  },
  "Giant Boar": {
    name: "Bloodied Fury",
    effect: { kind: "melee_attack_roll_advantage_while_bloodied" },
  },
  "Hobgoblin Captain": {
    name: "Aura of Authority",
    effect: {
      kind: "emanation_attack_roll_and_saving_throw_advantage",
      radiusFeet: 10,
    },
  },
  "Kobold Warrior": {
    name: "Sunlight Sensitivity",
    effect: { kind: "attack_roll_and_ability_check_disadvantage_in_sunlight" },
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

function isStateRollModeTraitName(name: string | undefined): boolean {
  return STATE_ROLL_MODE_TRAIT_NAMES.some((candidate) => candidate === name);
}

/** Each creature whose RAW entry has one of the traits, with its text. */
function rawStateRollModeTraits(): ReadonlyMap<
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
        lines.slice(anchor.lineStart - 1, anchor.lineEnd).flatMap((line) => {
          const [, traitName, description] = line.match(TRAIT_LINE) ?? [];
          return traitName !== undefined &&
            description !== undefined &&
            isStateRollModeTraitName(traitName)
            ? [[name, { name: traitName, description }] as const]
            : [];
        }),
      );
    }),
  );
}

describe("Stat Block traits that change rolls by a creature's state or surroundings, RAW fidelity", () => {
  test("every RAW creature that has one, and no other, carries its effect", () => {
    const raw = rawStateRollModeTraits();
    const effectKinds: ReadonlySet<string> = new Set(
      Object.values(EXPECTED_TRAITS).map(({ effect }) => effect.kind),
    );
    const authored = Object.fromEntries(
      srdStatBlockCollection.statBlocks.flatMap(({ name, statBlock }) =>
        (statBlock.traits ?? []).flatMap((trait) =>
          isStateRollModeTraitName(trait.name) ||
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
