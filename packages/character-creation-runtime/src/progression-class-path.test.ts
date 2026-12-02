import {
  characterClassLevel,
  unitId as authoredUnitId,
} from "@dnd/shared/game-facts";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { describe, expect, test } from "vitest";
import { DieRollResult } from "@dnd/shared/types";
import {
  characterBuildHitPoints,
  classUnitId,
  createCharacterDraft,
  creationFillFact,
  creationHoleFact,
  decodeCreationFillFact,
  decodeCreationHoleFact,
  discoverCreationHoles,
  fillCreationHoles,
  finalizeCharacterDraft,
  parseCharacterDraft,
} from "./index.ts";
import { CHARACTER_CREATION_SUPPORT_PROFILE } from "./support-gates.ts";
import {
  choiceFill,
  completeSupportedProgressionDraft,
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
        { classUnitId: fighter, label: "Fighter", hitPointDie: 10 },
        { classUnitId: wizard, label: "Wizard", hitPointDie: 6 },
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

  test("checks a rolled Hit Die against the gained class and leaves the draft available for retry", () => {
    const draft = createCharacterDraft({ unitLibrary });
    const submit = (hitDieResult: number) =>
      fillCreationHoles({
        draft,
        unitLibrary,
        expectedRevision: draft.revision,
        fills: [
          progressionFill([
            fighter,
            {
              classUnitId: wizard,
              hitPointRule: {
                tag: "rolledHigherLevelGain",
                hitDieResult: DieRollResult(hitDieResult),
              },
            },
          ]),
        ],
      });

    const rejected = submit(7);
    expect(rejected.draft).toBe(draft);
    expect(rejected).toMatchObject({
      tag: "rejected",
      issues: [
        {
          code: "rolledHitDieResultAboveHitDie",
          message:
            "Character level 2: Rolled Hit Die result 7 exceeds the d6 Hit Die of class class_wizard.",
        },
      ],
      holes: expect.arrayContaining([
        expect.objectContaining({ kind: "progression" }),
      ]),
    });
    expect(submit(6)).toMatchObject({
      tag: "accepted",
      draft: {
        selections: {
          progression: {
            startingClass: fighter,
            advancements: [
              {
                classUnitId: wizard,
                hitPointRule: { tag: "rolledHigherLevelGain", hitDieResult: 6 },
              },
            ],
          },
        },
      },
    });
  });

  test.for([
    { includeFixedLevel: false, maximum: 23 },
    { includeFixedLevel: true, maximum: 31 },
  ])(
    "finalizes guided Hit Point rules after reopening a draft ($maximum HP)",
    ({ includeFixedLevel, maximum }) => {
      const fighterClassId = classUnitId(fighter);
      const levelTwo = {
        classUnitId: fighterClassId,
        hitPointRule: {
          tag: "rolledHigherLevelGain",
          hitDieResult: DieRollResult(9),
        },
      } as const;
      const levelThree = {
        classUnitId: fighterClassId,
        hitPointRule: { tag: "fixedHigherLevelGain" },
      } as const;
      const advancements = includeFixedLevel
        ? [levelTwo, levelThree]
        : [levelTwo];
      const draft = completeSupportedProgressionDraft({
        draftId: "draft:guided-hit-points",
        unitLibrary,
        progression: { startingClass: fighterClassId, advancements },
        standardArrayAssignment: {
          str: 15,
          dex: 13,
          con: 14,
          int: 8,
          wis: 12,
          cha: 10,
        },
      });
      const reopened = parseCharacterDraft(JSON.parse(JSON.stringify(draft)));
      expect(reopened).toMatchObject({ _tag: "Success", success: draft });
      if (reopened._tag !== "Success")
        expect.fail("The guided draft must reopen.");
      const ready = finalizeCharacterDraft({
        draft: reopened.success,
        unitLibrary,
      });
      if (ready.tag !== "ready") expect.fail(JSON.stringify(ready));
      expect(
        ready.build.progression.advancements.map(
          ({ hitPointRule }) => hitPointRule,
        ),
      ).toEqual(advancements.map(({ hitPointRule }) => hitPointRule));
      expect(characterBuildHitPoints(ready.build, unitLibrary)).toMatchObject({
        _tag: "Success",
        success: { maximum },
      });
    },
  );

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
      classes: hole.classes.map(({ classUnitId, hitPointDie }) => ({
        classUnitId,
        hitPointDie,
      })),
    });
    const fact = creationFillFact(progressionFill([fighter, wizard]));
    expect(decodeCreationFillFact(fact)).toMatchObject({
      _tag: "Success",
      success: { kind: "progression", classPath: [fighter, wizard] },
    });
    const invalidRoll = {
      classUnitId: wizard,
      hitPointRule: { tag: "rolledHigherLevelGain", hitDieResult: 0 },
    };
    for (const classPath of [[], fighter, [""], [1], [fighter, invalidRoll]]) {
      expect(decodeCreationFillFact({ ...fact, classPath })).toHaveProperty(
        "_tag",
        "Failure",
      );
    }
  });
});
