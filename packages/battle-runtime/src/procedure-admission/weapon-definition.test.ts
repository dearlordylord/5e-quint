import { unitId } from "@dnd/shared/game-facts";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import {
  inspectWeaponMasteryReferenceGraph,
  type UnitCatalog,
} from "@dnd/surface/surface/unit-catalog-core";
import type { UnitRecord, WeaponRecord } from "@dnd/surface/surface/types";
import { Option } from "effect";
import { describe, expect, test } from "vitest";

import { unitLibrary } from "../unit-profile-admission-catalog.test-support.ts";
import {
  admitWeaponDefinition,
  isWeaponDefinitionUnit,
} from "./weapon-definition.ts";

const canonicalWeaponMasteries = [
  {
    weaponUnitId: "weapon_club",
    masteryUnitId: "mastery_slow",
    masteryProperty: "slow",
  },
  {
    weaponUnitId: "weapon_dagger",
    masteryUnitId: "mastery_nick",
    masteryProperty: "nick",
  },
  {
    weaponUnitId: "weapon_greataxe",
    masteryUnitId: "mastery_cleave",
    masteryProperty: "cleave",
  },
  {
    weaponUnitId: "weapon_light_crossbow",
    masteryUnitId: "mastery_slow",
    masteryProperty: "slow",
  },
  {
    weaponUnitId: "weapon_longsword",
    masteryUnitId: "mastery_sap",
    masteryProperty: "sap",
  },
  {
    weaponUnitId: "weapon_spear",
    masteryUnitId: "mastery_sap",
    masteryProperty: "sap",
  },
  {
    weaponUnitId: "weapon_flail",
    masteryUnitId: "mastery_sap",
    masteryProperty: "sap",
  },
  {
    weaponUnitId: "weapon_shortbow",
    masteryUnitId: "mastery_vex",
    masteryProperty: "vex",
  },
  {
    weaponUnitId: "weapon_shortsword",
    masteryUnitId: "mastery_vex",
    masteryProperty: "vex",
  },
  {
    weaponUnitId: "weapon_quarterstaff",
    masteryUnitId: "mastery_topple",
    masteryProperty: "topple",
  },
  {
    weaponUnitId: "weapon_mace",
    masteryUnitId: "mastery_sap",
    masteryProperty: "sap",
  },
  {
    weaponUnitId: "weapon_morningstar",
    masteryUnitId: "mastery_sap",
    masteryProperty: "sap",
  },
  {
    weaponUnitId: "weapon_whip",
    masteryUnitId: "mastery_slow",
    masteryProperty: "slow",
  },
  {
    weaponUnitId: "weapon_sling",
    masteryUnitId: "mastery_slow",
    masteryProperty: "slow",
  },
  {
    weaponUnitId: "weapon_greatclub",
    masteryUnitId: "mastery_push",
    masteryProperty: "push",
  },
  {
    weaponUnitId: "weapon_trident",
    masteryUnitId: "mastery_topple",
    masteryProperty: "topple",
  },
  {
    weaponUnitId: "weapon_war_pick",
    masteryUnitId: "mastery_sap",
    masteryProperty: "sap",
  },
  {
    weaponUnitId: "weapon_battleaxe",
    masteryUnitId: "mastery_topple",
    masteryProperty: "topple",
  },
  {
    weaponUnitId: "weapon_warhammer",
    masteryUnitId: "mastery_push",
    masteryProperty: "push",
  },
  {
    weaponUnitId: "weapon_handaxe",
    masteryUnitId: "mastery_vex",
    masteryProperty: "vex",
  },
  {
    weaponUnitId: "weapon_sickle",
    masteryUnitId: "mastery_nick",
    masteryProperty: "nick",
  },
  {
    weaponUnitId: "weapon_rapier",
    masteryUnitId: "mastery_vex",
    masteryProperty: "vex",
  },
  {
    weaponUnitId: "weapon_javelin",
    masteryUnitId: "mastery_slow",
    masteryProperty: "slow",
  },
  {
    weaponUnitId: "weapon_dart",
    masteryUnitId: "mastery_vex",
    masteryProperty: "vex",
  },
  {
    weaponUnitId: "weapon_light_hammer",
    masteryUnitId: "mastery_nick",
    masteryProperty: "nick",
  },
  {
    weaponUnitId: "weapon_glaive",
    masteryUnitId: "mastery_graze",
    masteryProperty: "graze",
  },
  {
    weaponUnitId: "weapon_greatsword",
    masteryUnitId: "mastery_graze",
    masteryProperty: "graze",
  },
  {
    weaponUnitId: "weapon_halberd",
    masteryUnitId: "mastery_cleave",
    masteryProperty: "cleave",
  },
  {
    weaponUnitId: "weapon_lance",
    masteryUnitId: "mastery_topple",
    masteryProperty: "topple",
  },
  {
    weaponUnitId: "weapon_maul",
    masteryUnitId: "mastery_topple",
    masteryProperty: "topple",
  },
  {
    weaponUnitId: "weapon_pike",
    masteryUnitId: "mastery_push",
    masteryProperty: "push",
  },
  {
    weaponUnitId: "weapon_scimitar",
    masteryUnitId: "mastery_nick",
    masteryProperty: "nick",
  },
  {
    weaponUnitId: "weapon_hand_crossbow",
    masteryUnitId: "mastery_vex",
    masteryProperty: "vex",
  },
  {
    weaponUnitId: "weapon_heavy_crossbow",
    masteryUnitId: "mastery_push",
    masteryProperty: "push",
  },
  {
    weaponUnitId: "weapon_longbow",
    masteryUnitId: "mastery_slow",
    masteryProperty: "slow",
  },
  {
    weaponUnitId: "weapon_musket",
    masteryUnitId: "mastery_slow",
    masteryProperty: "slow",
  },
  {
    weaponUnitId: "weapon_pistol",
    masteryUnitId: "mastery_vex",
    masteryProperty: "vex",
  },
  {
    weaponUnitId: "weapon_blowgun",
    masteryUnitId: "mastery_vex",
    masteryProperty: "vex",
  },
] as const;

const weaponMasteryReferencePath = {
  family: "unit",
  nodes: [
    { kind: "singleton", role: "recordMechanics" },
    { kind: "singleton", role: "reference" },
  ],
} as const;

describe("weapon definition admission", () => {
  test("recognizes only weapon Units as weapon definitions", () => {
    expect(
      isWeaponDefinitionUnit(unitLibrary.requireUnit("weapon_longsword")),
    ).toBe(true);
    expect(isWeaponDefinitionUnit(unitLibrary.requireUnit("mastery_sap"))).toBe(
      false,
    );
  });

  test("admits every published weapon root and reports Nick as the only unsupported mastery", () => {
    const weaponRoots = unitLibrary.listUnits().filter(isWeaponDefinitionUnit);
    const surfaceGraph = inspectWeaponMasteryReferenceGraph({
      weaponRoots,
      unitCatalog: unitLibrary,
    });

    expect(weaponRoots).toHaveLength(canonicalWeaponMasteries.length);
    expect([...weaponRoots.map(({ id }) => id)].sort()).toEqual(
      [
        ...canonicalWeaponMasteries.map(({ weaponUnitId }) => weaponUnitId),
      ].sort(),
    );
    expect(surfaceGraph.issues).toEqual([]);
    expect(surfaceGraph.resolved).toHaveLength(canonicalWeaponMasteries.length);
    expect(
      surfaceGraph.resolved
        .map(({ weapon, mastery }) => ({
          weaponUnitId: weapon.id,
          masteryUnitId: mastery.id,
        }))
        .sort((left, right) =>
          left.weaponUnitId.localeCompare(right.weaponUnitId),
        ),
    ).toEqual(
      [...canonicalWeaponMasteries]
        .map(({ weaponUnitId, masteryUnitId }) => ({
          weaponUnitId,
          masteryUnitId,
        }))
        .sort((left, right) =>
          left.weaponUnitId.localeCompare(right.weaponUnitId),
        ),
    );

    const admissions = weaponRoots.map((weapon) => ({
      weapon,
      admission: admitWeaponDefinition({
        weapon,
        unitCatalog: unitLibrary,
      }),
    }));
    const admitted = admissions.flatMap(({ weapon, admission }) =>
      admission.tag === "admitted" ? [{ weapon, admission }] : [],
    );
    expect(admitted).toHaveLength(canonicalWeaponMasteries.length);
    const supported = admitted.flatMap(({ weapon, admission }) =>
      admission.masterySupport === "supported"
        ? [
            {
              weaponUnitId: weapon.id,
              masteryProperty: admission.facts.masteryProperty,
            },
          ]
        : [],
    );
    const unsupported = admitted.flatMap(({ weapon, admission }) =>
      admission.masterySupport === "unsupported"
        ? [
            {
              weaponUnitId: weapon.id,
              masteryUnitId: admission.resolvedMastery.unit.id,
              issueCount: admission.resolvedMastery.issues.length,
              reason: admission.resolvedMastery.issues[0].reason,
              mechanicsPath: admission.resolvedMastery.issues[0].mechanicsPath,
              hasMasteryProperty: "masteryProperty" in admission.facts,
            },
          ]
        : [],
    );
    const byWeapon = <T extends { readonly weaponUnitId: string }>(
      left: T,
      right: T,
    ) => left.weaponUnitId.localeCompare(right.weaponUnitId);
    expect(supported.sort(byWeapon)).toEqual(
      [...canonicalWeaponMasteries]
        .filter(({ masteryProperty }) =>
          ["cleave", "graze", "push", "sap", "slow", "topple", "vex"].includes(
            masteryProperty,
          ),
        )
        .map(({ weaponUnitId, masteryProperty }) => ({
          weaponUnitId,
          masteryProperty,
        }))
        .sort(byWeapon),
    );
    expect(unsupported.sort(byWeapon)).toEqual(
      [
        { weaponUnitId: "weapon_dagger", masteryUnitId: "mastery_nick" },
        { weaponUnitId: "weapon_light_hammer", masteryUnitId: "mastery_nick" },
        { weaponUnitId: "weapon_scimitar", masteryUnitId: "mastery_nick" },
        { weaponUnitId: "weapon_sickle", masteryUnitId: "mastery_nick" },
      ]
        .map((expected) => ({
          ...expected,
          issueCount: 1,
          reason: "unsupported_mechanics",
          mechanicsPath: weaponMasteryReferencePath,
          hasMasteryProperty: false,
        }))
        .sort(byWeapon),
    );
    for (const { admission } of admitted) {
      expect(admission.facts).not.toHaveProperty("weaponUnitId");
      expect(admission.facts).not.toHaveProperty("masteryUnitId");
    }
  });

  test("the published Rapier admits Finesse and 1d8 Piercing for an ordinary attack", () => {
    const weapon = requireWeapon("weapon_rapier");
    expect(
      admitWeaponDefinition({ weapon, unitCatalog: unitLibrary }),
    ).toMatchObject({
      tag: "admitted",
      masterySupport: "supported",
      facts: {
        category: "martial",
        usage: "melee",
        damage: { kind: "dice", dice: 1, dieSize: 8, damageType: "piercing" },
        properties: [{ kind: "finesse" }],
      },
    });
  });

  test.each([
    {
      weaponUnitId: "weapon_greatsword",
      usage: "melee",
      damage: { kind: "dice", dice: 2, dieSize: 6, damageType: "slashing" },
      properties: [{ kind: "heavy" }, { kind: "two_handed" }],
      masteryProperty: "graze",
    },
    {
      weaponUnitId: "weapon_lance",
      usage: "melee",
      damage: { kind: "dice", dice: 1, dieSize: 10, damageType: "piercing" },
      properties: [
        { kind: "heavy" },
        { kind: "reach" },
        { kind: "two_handed", unless: "mounted" },
      ],
      masteryProperty: "topple",
    },
    {
      weaponUnitId: "weapon_longbow",
      usage: "ranged",
      damage: { kind: "dice", dice: 1, dieSize: 8, damageType: "piercing" },
      properties: [
        {
          kind: "ammunition",
          ammunition: "arrow",
          range: { normal: 150, long: 600 },
        },
        { kind: "heavy" },
        { kind: "two_handed" },
      ],
      masteryProperty: "slow",
    },
    {
      weaponUnitId: "weapon_hand_crossbow",
      usage: "ranged",
      damage: { kind: "dice", dice: 1, dieSize: 6, damageType: "piercing" },
      properties: [
        {
          kind: "ammunition",
          ammunition: "bolt",
          range: { normal: 30, long: 120 },
        },
        { kind: "light" },
        { kind: "loading" },
      ],
      masteryProperty: "vex",
    },
    {
      weaponUnitId: "weapon_pistol",
      usage: "ranged",
      damage: { kind: "dice", dice: 1, dieSize: 10, damageType: "piercing" },
      properties: [
        {
          kind: "ammunition",
          ammunition: "bullet",
          range: { normal: 30, long: 90 },
        },
        { kind: "loading" },
      ],
      masteryProperty: "vex",
    },
    {
      weaponUnitId: "weapon_blowgun",
      usage: "ranged",
      damage: { kind: "flat", amount: 1, damageType: "piercing" },
      properties: [
        {
          kind: "ammunition",
          ammunition: "needle",
          range: { normal: 25, long: 100 },
        },
        { kind: "loading" },
      ],
      masteryProperty: "vex",
    },
  ] as const)(
    "the published $weaponUnitId admits its SRD properties and mastery",
    ({ weaponUnitId, usage, damage, properties, masteryProperty }) => {
      const weapon = requireWeapon(weaponUnitId);
      expect(
        admitWeaponDefinition({ weapon, unitCatalog: unitLibrary }),
      ).toMatchObject({
        tag: "admitted",
        masterySupport: "supported",
        facts: { usage, damage, properties, masteryProperty },
      });
    },
  );

  test("accumulates independent missing, wrong-kind and ambiguous rooted issues", () => {
    const canonicalWeapon = requireWeapon("weapon_longsword");
    const canonicalMastery = unitLibrary.requireUnit("mastery_sap");
    const armor = unitLibrary.requireUnit("armor_chain_mail");
    if (canonicalMastery.kind !== "mastery" || armor.kind !== "armor") {
      throw new Error("Expected canonical mastery and armor fixtures.");
    }

    const missingWeapon = decodeWeapon({
      ...canonicalWeapon,
      id: unitId("synthetic:weapon-missing-mastery"),
      masteryUnitId: unitId("synthetic:mastery-missing"),
    });
    const wrongKindWeapon = decodeWeapon({
      ...canonicalWeapon,
      id: unitId("synthetic:weapon-wrong-kind"),
      masteryUnitId: armor.id,
    });
    const ambiguousWeapon = decodeWeapon({
      ...canonicalWeapon,
      id: unitId("synthetic:weapon-ambiguous-mastery"),
    });
    const duplicateMastery = decodeUnitRecordSync({
      ...canonicalMastery,
      name: "Duplicate Sap Fixture",
    });
    if (duplicateMastery.kind !== "mastery") {
      throw new Error("Expected a mastery duplicate fixture.");
    }

    const cases = [
      { weapon: missingWeapon, unitCatalog: unitLibrary },
      { weapon: wrongKindWeapon, unitCatalog: unitLibrary },
      {
        weapon: ambiguousWeapon,
        unitCatalog: catalogFor([canonicalMastery, duplicateMastery]),
      },
    ] as const;
    const diagnostics = cases.flatMap(({ weapon, unitCatalog }) => {
      const admission = admitWeaponDefinition({ weapon, unitCatalog });
      if (admission.tag === "admitted") {
        throw new Error(`Expected ${weapon.id} to be rejected.`);
      }
      return admission.issues.map((issue) => ({
        root: { kind: "unit" as const, id: weapon.id },
        ...issue,
      }));
    });

    expect(diagnostics).toEqual([
      {
        root: {
          kind: "unit",
          id: "synthetic:weapon-missing-mastery",
        },
        reason: "incomplete_graph",
        mechanicsPath: weaponMasteryReferencePath,
        message:
          "The weapon mastery reference synthetic:mastery-missing is missing from the Unit catalog.",
      },
      {
        root: {
          kind: "unit",
          id: "synthetic:weapon-wrong-kind",
        },
        reason: "unsupported_mechanics",
        mechanicsPath: weaponMasteryReferencePath,
        message:
          "The weapon mastery reference armor_chain_mail resolves to Unit kind armor instead of mastery.",
      },
      {
        root: {
          kind: "unit",
          id: "synthetic:weapon-ambiguous-mastery",
        },
        reason: "ambiguous_mechanics",
        mechanicsPath: weaponMasteryReferencePath,
        message:
          "The weapon mastery reference mastery_sap matches 2 Unit roots.",
      },
    ]);
  });

  test("admits a weapon for ordinary use when Battle doesn't support its mastery", () => {
    const admission = admitWeaponDefinition({
      weapon: requireWeapon("weapon_dagger"),
      unitCatalog: unitLibrary,
    });
    if (
      admission.tag !== "admitted" ||
      admission.masterySupport !== "unsupported"
    ) {
      throw new Error(
        "Expected the Dagger to be admitted without its mastery.",
      );
    }
    expect(admission.facts).not.toHaveProperty("masteryProperty");
    expect(admission.resolvedMastery.issues).toEqual([
      {
        reason: "unsupported_mechanics",
        mechanicsPath: weaponMasteryReferencePath,
        message:
          "The referenced Weapon Mastery procedure is unsupported by Battle: The represented atomic Weapon Mastery procedure is not completely supported by Battle.",
      },
    ]);
  });

  test("keeps execution facts equivalent after renaming weapon and mastery identities", () => {
    const weapon = requireWeapon("weapon_longsword");
    const mastery = unitLibrary.requireUnit("mastery_sap");
    if (mastery.kind !== "mastery") {
      throw new Error("Expected the canonical Sap mastery fixture.");
    }
    const renamedMastery = decodeUnitRecordSync({
      ...mastery,
      id: unitId("synthetic:mastery-hushing-touch"),
      name: "Hushing Touch",
      provenance: {
        kind: "synthetic-test",
        section: "weapon definition renamed equivalence",
      },
    });
    const renamedWeapon = decodeWeapon({
      ...weapon,
      id: unitId("synthetic:weapon-ashen-sabre"),
      name: "Ashen Sabre",
      masteryUnitId: renamedMastery.id,
      provenance: {
        kind: "synthetic-test",
        section: "weapon definition renamed equivalence",
      },
    });

    const canonical = admitWeaponDefinition({
      weapon,
      unitCatalog: unitLibrary,
    });
    const renamed = admitWeaponDefinition({
      weapon: renamedWeapon,
      unitCatalog: catalogFor([renamedWeapon, renamedMastery]),
    });
    if (
      canonical.tag !== "admitted" ||
      renamed.tag !== "admitted" ||
      renamed.masterySupport !== "supported"
    ) {
      throw new Error("Expected canonical and renamed weapons to be admitted.");
    }

    expect(renamedWeapon.id).not.toBe(weapon.id);
    expect(renamedMastery.id).not.toBe(mastery.id);
    expect(renamedWeapon.masteryUnitId).not.toBe(weapon.masteryUnitId);
    expect(renamed.facts).toEqual(canonical.facts);
    expect(renamed.facts.masteryProperty).toBe("sap");
  });
});

function requireWeapon(id: string): WeaponRecord {
  const unit = unitLibrary.requireUnit(id);
  if (!isWeaponDefinitionUnit(unit)) {
    throw new Error(`Expected ${id} to be a weapon definition.`);
  }
  return unit;
}

function decodeWeapon(input: unknown): WeaponRecord {
  const unit = decodeUnitRecordSync(input);
  if (!isWeaponDefinitionUnit(unit)) {
    throw new Error("Expected decoded fixture to be a weapon definition.");
  }
  return unit;
}

function catalogFor(units: readonly UnitRecord[]): UnitCatalog {
  return {
    getUnit: (id) => Option.fromNullishOr(units.find((unit) => unit.id === id)),
    listUnits: () => units,
    requireUnit: (id) => {
      const unit = units.find((candidate) => candidate.id === id);
      if (unit === undefined) {
        throw new Error(`Unknown test Unit: ${id}.`);
      }
      return unit;
    },
  };
}
