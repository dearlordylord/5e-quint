// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.WORN_THROWN_DETONATION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-thrown-detonation
// RAW: .references/srd-5.2.1/magic-items.md, "Necklace of Fireballs": "The
// necklace has 1d6 + 3 beads." "the bead detonates as a level 3 Fireball (save
// DC 15)."
import { resourceCount } from "@dnd/shared/types";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import fireballInput from "../../surface/content/fireball.json";
import necklaceInput from "../../surface/content/magic_item_necklace_of_fireballs.json";
import { characterBuildEquipmentIssueMessage } from "./character-build-equipment.ts";
import { wornThrownDetonationDefinition } from "./character-build-worn-detonation.ts";
import { characterBuildWornItems } from "./character-build-worn-items.ts";
import {
  decodeStoredCharacterBuild,
  restoreCharacterBuild,
  retainCharacterBuild,
} from "./index.ts";
import { unitCatalogWith } from "./magic-item.test-support.ts";
import { buildFor, unitLibrary } from "./repeated-feat-grants.test-support.ts";
import { ownedWornItem } from "./worn-item.test-support.ts";

const necklaceId = "magic_item_necklace_of_fireballs";

/** The Necklace of Fireballs as published. */
const detonation = {
  throwRangeFeet: 60,
  radiusFeet: 20,
  save: { ability: "dex", dc: 15 },
  damage: {
    damageType: "fire",
    dieSize: 6,
    dice: 8,
    dicePerFurtherCharge: 1,
    maximumDice: 12,
  },
};

/** The necklace with these parts changed, in a catalog with these records. */
function changedDefinition({
  item = {},
  mechanics = {},
  spell,
}: {
  readonly item?: object;
  readonly mechanics?: object;
  readonly spell?: Parameters<typeof decodeUnitRecordSync>[0];
}) {
  const unit = decodeUnitRecordSync({
    ...necklaceInput,
    ...item,
    mechanics: { ...necklaceInput.mechanics, ...mechanics },
  });
  return wornThrownDetonationDefinition(
    unit,
    unitCatalogWith(
      unitLibrary,
      spell === undefined ? [] : [decodeUnitRecordSync(spell)],
    ),
  );
}

describe("what a thrown bead does", () => {
  const { detonation: beadDetonation } = necklaceInput.mechanics;
  const [save, ignition] = fireballInput.mechanics.phases;

  test("comes from Fireball's own record, at the necklace's level and DC", () => {
    expect(changedDefinition({})).toEqual({ cap: 9, detonation });
    expect(
      changedDefinition({
        mechanics: { detonation: { ...beadDetonation, castLevel: 5 } },
      }),
    ).toMatchObject({ detonation: { damage: { dice: 10 } } });
  });

  test("a Unit whose magic works another way has none", () => {
    for (const id of [
      "weapon_longsword",
      "magic_item_cloak_of_protection",
      "fireball",
    ])
      expect(
        wornThrownDetonationDefinition(
          unitLibrary.requireUnit(id),
          unitLibrary,
        ),
      ).toBeUndefined();
  });

  test("a record this can't play in full isn't admitted", () => {
    const spellChanged = (phases: readonly unknown[]) =>
      changedDefinition({
        spell: {
          ...fireballInput,
          mechanics: { ...fireballInput.mechanics, phases },
        },
      });
    expect(spellChanged([save, ignition])).toBeDefined();
    expect(spellChanged([save])).toBeUndefined();
    const { attachment } = ignition ?? {};
    expect(
      spellChanged([
        save,
        { ...ignition, attachment: { ...attachment, label: "elsewhere" } },
      ]),
    ).toBeUndefined();
    for (const spellId of ["magic_missile", "weapon_longsword", "nothing"])
      expect(
        changedDefinition({
          mechanics: { detonation: { ...beadDetonation, spellId } },
        }),
      ).toBeUndefined();
    expect(
      changedDefinition({
        mechanics: { detonation: { ...beadDetonation, castLevel: 2 } },
      }),
    ).toBeUndefined();
    expect(
      changedDefinition({ item: { requiresAttunement: true } }),
    ).toBeUndefined();
    expect(
      changedDefinition({
        item: {
          destruction: { kind: "last_charge_roll", die: 20, destroyOn: 1 },
        },
      }),
    ).toBeUndefined();
  });
});

describe("a Necklace of Fireballs its owner wears", () => {
  const owned = (beads: number) => ({
    ...ownedWornItem("necklace:one", necklaceId),
    remaining: resourceCount(beads),
  });
  const restored = (item: object) => {
    const stored = Result.getOrThrow(
      retainCharacterBuild({ build: buildFor("fighter", 1), unitLibrary }),
    );
    return restoreCharacterBuild({
      retained: Result.getOrThrow(
        decodeStoredCharacterBuild({
          ...stored,
          equipment: {
            ...stored.equipment,
            owned: [...stored.equipment.owned, item],
            loadout: {
              ...stored.equipment.loadout,
              wornItems: ["necklace:one"],
            },
          },
        }),
      ),
      unitLibrary,
    });
  };

  test.each([9, 4, 0])("has %d beads to throw", (beads) => {
    const { equipment } = Result.getOrThrow(restored(owned(beads)));
    expect(
      Result.getOrThrow(characterBuildWornItems({ equipment, unitLibrary })),
    ).toEqual([
      {
        instanceId: "necklace:one",
        unitId: necklaceId,
        benefits: [{ kind: "thrownDetonation", detonation, remaining: beads }],
      },
    ]);
  });

  test("holds at most 9 beads, which never come back", () => {
    const issues = (item: object) => {
      const result = restored(item);
      if (
        Result.isSuccess(result) ||
        result.failure.tag !== "invalidRetainedEquipment"
      )
        throw new Error("Expected refused equipment.");
      return result.failure.causes;
    };
    const causes = issues(owned(10));
    expect(causes).toEqual([
      {
        tag: "ownedItemBalanceAboveCap",
        instanceId: "necklace:one",
        remaining: 10,
        cap: 9,
      },
    ]);
    expect(causes.map(characterBuildEquipmentIssueMessage)).toEqual([
      "Owned item instance necklace:one has 10 charges and its cap is 9.",
    ]);
  });
});
