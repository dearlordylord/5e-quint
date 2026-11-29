import {
  characterClassLevel,
  unitId as authoredUnitId,
} from "@dnd/shared/game-facts";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { describe, expect, test } from "vitest";
import {
  createCharacterDraft,
  creationFillFact,
  creationHoleFact,
  decodeCreationFillFact,
  decodeCreationHoleFact,
  discoverCreationHoles,
  fillCreationHoles,
} from "./index.ts";
import { CHARACTER_CREATION_SUPPORT_PROFILE } from "./support-gates.ts";
import {
  choiceFill,
  progressionFill,
} from "./supported-progression-fill.test-support.ts";

const catalogResult = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalogResult.tag !== "ok") {
  throw new Error("SRD Unit catalog test fixture must build successfully.");
}
const unitLibrary = catalogResult.catalog;
const profile = CHARACTER_CREATION_SUPPORT_PROFILE;
const fighter = authoredUnitId("class_fighter");
const wizard = authoredUnitId("class_wizard");
const absentClass = authoredUnitId("synthetic_missing_class");
const background = authoredUnitId("background_soldier");

describe("guided class paths", () => {
  test("discovers class labels and capabilities limited to class references in the catalog", () => {
    const draft = createCharacterDraft({ unitLibrary });
    const unresolvableGains = [
      { startingClassUnitId: absentClass, gainedClassUnitId: fighter },
      { startingClassUnitId: wizard, gainedClassUnitId: background },
    ];
    const hole = discoverCreationHoles({
      draft,
      unitLibrary,
      supportProfile: {
        ...profile,
        progressionCapabilities: {
          singleClassLevelFrontiers: [
            ...profile.progressionCapabilities.singleClassLevelFrontiers,
            {
              classUnitId: absentClass,
              throughClassLevel: characterClassLevel(1),
            },
          ],
          firstMulticlassLevelGains: [
            ...profile.progressionCapabilities.firstMulticlassLevelGains,
            ...unresolvableGains,
          ],
        },
      },
    }).find((hole) => hole.kind === "progression");

    expect(hole).toMatchObject({
      capabilities: profile.progressionCapabilities,
      classes: expect.arrayContaining([
        { classUnitId: fighter, label: "Fighter" },
        { classUnitId: wizard, label: "Wizard" },
      ]),
    });
    expect(hole?.classes.map(({ classUnitId }) => classUnitId)).not.toContain(
      background,
    );
    expect(hole?.classes.map(({ classUnitId }) => classUnitId)).not.toContain(
      absentClass,
    );
  });

  test("keeps progression required when the support profile has no paths", () => {
    const draft = createCharacterDraft({ unitLibrary });
    expect(
      discoverCreationHoles({
        draft,
        unitLibrary,
        supportProfile: {
          ...profile,
          progressionCapabilities: {
            singleClassLevelFrontiers: [],
            firstMulticlassLevelGains: [],
          },
        },
      }).find((hole) => hole.kind === "progression"),
    ).toMatchObject({
      classes: [],
      capabilities: {
        singleClassLevelFrontiers: [],
        firstMulticlassLevelGains: [],
      },
    });
  });

  test("rejects invalid references and unsupported paths without consuming the draft or sibling fills", () => {
    const draft = createCharacterDraft({ unitLibrary });
    const submit = (classPath: Parameters<typeof progressionFill>[0]) =>
      fillCreationHoles({
        draft,
        unitLibrary,
        expectedRevision: draft.revision,
        fills: [
          choiceFill("cc:draft:draft.background", background),
          progressionFill(classPath),
        ],
      });

    const invalidReference = submit([absentClass, background]);
    expect(invalidReference.draft).toBe(draft);
    expect(invalidReference).toMatchObject({
      tag: "rejected",
      issues: [
        {
          code: "invalidClassReference",
          fillIndex: 1,
          message:
            "Character level 1 references unknown class unit synthetic_missing_class.",
        },
        {
          code: "invalidClassReference",
          fillIndex: 1,
          message:
            "Character level 2 references background_soldier, a background unit.",
        },
      ],
    });
    const unsupported = submit([fighter, wizard, fighter]);
    expect(unsupported.draft).toBe(draft);
    expect(unsupported).toMatchObject({
      tag: "rejected",
      issues: [{ code: "unsupportedClassPath", fillIndex: 1 }],
    });

    const accepted = submit([wizard, fighter]);
    expect(accepted).toMatchObject({
      tag: "accepted",
      draft: {
        revision: draft.revision + 1,
        selections: {
          background,
          progression: {
            startingClass: wizard,
            advancements: [
              {
                classUnitId: fighter,
                hitPointRule: { tag: "fixedHigherLevelGain" },
              },
            ],
          },
        },
      },
    });
    expect(accepted.holes.some((hole) => hole.kind === "progression")).toBe(
      false,
    );
  });

  test("round-trips progression protocol facts and rejects an empty or malformed path", () => {
    const draft = createCharacterDraft({ unitLibrary });
    const hole = discoverCreationHoles({ draft, unitLibrary }).find(
      (hole) => hole.kind === "progression",
    );
    if (hole === undefined)
      throw new Error("Expected a guided progression hole.");
    const holeFact = creationHoleFact(hole);
    const decodedHole = decodeCreationHoleFact(holeFact);
    expect(decodedHole).toHaveProperty("_tag", "Success");
    expect(holeFact).toEqual({
      kind: "progression",
      holeId: hole.holeId,
      source: hole.source,
      capabilities: hole.capabilities,
      classes: hole.classes.map(({ classUnitId }) => ({ classUnitId })),
    });
    const fact = creationFillFact(progressionFill([fighter, wizard]));
    expect(decodeCreationFillFact(fact)).toMatchObject({
      _tag: "Success",
      success: { kind: "progression", classPath: [fighter, wizard] },
    });
    for (const classPath of [[], fighter, [""], [1]]) {
      expect(decodeCreationFillFact({ ...fact, classPath })).toHaveProperty(
        "_tag",
        "Failure",
      );
    }
  });
});
