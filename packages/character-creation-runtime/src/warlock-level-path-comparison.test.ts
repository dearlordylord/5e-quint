import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { classFeaturePreparedSpellAccessesForBuild } from "./class-feature-prepared-spells.ts";
import {
  advanceClassLevelPathBuild,
  createClassLevelPathBuild,
  expectClassLevelPathsAgree,
  expectInvalidDecisionRejected,
} from "./class-level-path-comparison.test-support.ts";
import type { CharacterBuild } from "./index.ts";
import { unitLibrary } from "./repeated-feat-grants.test-support.ts";
import {
  warlockCantrips as cantrips,
  warlockInvocations as invocations,
  warlockLevelPathScenario as warlock,
  warlockPreparedSpells as preparedSpells,
} from "./warlock-level-path-scenario.test-support.ts";

const alwaysPrepared = (build: CharacterBuild) =>
  classFeaturePreparedSpellAccessesForBuild({ build, unitLibrary }).flatMap(
    ({ spellIds }) => spellIds,
  );
const invocationIds = (build: CharacterBuild) =>
  build.features.flatMap((feature) =>
    feature.kind === "selectedEldritchInvocation"
      ? [feature.selection.invocationId]
      : [],
  );
// Contact Patron (classes.md:9010-9012) and the level 9 Fiend Spells
// (classes.md:9777).
const levelNineAlwaysPrepared = [
  "contact_other_plane",
  "geas",
  "insect_plague",
];

describe("Fiend Patron Warlock 9 and 10: direct creation matches advancing from 8", () => {
  test("both paths agree with each other and the class table, before and after retain/restore", () => {
    expectClassLevelPathsAgree(warlock, unitLibrary);
  });

  test("both paths hold the table's 7 invocations at 9 and 10, 6 at 8", () => {
    const eight = createClassLevelPathBuild(warlock, unitLibrary, 8);
    expect(invocationIds(eight)).toHaveLength(6);
    const nine = Result.getOrThrow(
      advanceClassLevelPathBuild(warlock, unitLibrary, eight, 9),
    );
    const ten = Result.getOrThrow(
      advanceClassLevelPathBuild(warlock, unitLibrary, nine, 10),
    );
    for (const build of [
      nine,
      ten,
      createClassLevelPathBuild(warlock, unitLibrary, 9),
      createClassLevelPathBuild(warlock, unitLibrary, 10),
    ]) {
      expect(invocationIds(build)).toHaveLength(7);
      expect(invocationIds(build)).toContain("visions_of_distant_realms");
    }
  });

  test("Contact Other Plane, Geas and Insect Plague are always prepared from 9 on both paths, not at 8", () => {
    const eight = createClassLevelPathBuild(warlock, unitLibrary, 8);
    for (const spellId of levelNineAlwaysPrepared)
      expect(alwaysPrepared(eight)).not.toContain(spellId);

    const nine = Result.getOrThrow(
      advanceClassLevelPathBuild(warlock, unitLibrary, eight, 9),
    );
    for (const build of [
      nine,
      createClassLevelPathBuild(warlock, unitLibrary, 9),
      createClassLevelPathBuild(warlock, unitLibrary, 10),
    ])
      expect(alwaysPrepared(build)).toEqual(
        expect.arrayContaining(levelNineAlwaysPrepared),
      );
  });

  test("both paths reject a spell outside the Warlock list, keep the level-8 sheet, and accept a retry", () => {
    expectInvalidDecisionRejected(warlock, unitLibrary, {
      level: 9,
      decision: preparedSpells(["cure_wounds"]),
      failure: {
        code: "invalidWarlockPactMagicPreparedSpellChoice",
        spellId: "cure_wounds",
      },
      creationFailure: { tag: "illegalFill", code: "invalidChoice" },
    });
  });

  test("both paths reject a Level 15+ invocation at 9, keep the level-8 sheet, and accept a retry", () => {
    expectInvalidDecisionRejected(warlock, unitLibrary, {
      level: 9,
      decision: invocations(["witch_sight"]),
      failure: {
        code: "unmetEldritchInvocationPrerequisite",
        invocationId: "witch_sight",
      },
      creationFailure: { tag: "illegalFill", code: "invalidChoice" },
    });
  });

  test("both paths reject a Warlock cantrip learned again at 10, keep the level-9 sheet, and accept a retry", () => {
    expectInvalidDecisionRejected(warlock, unitLibrary, {
      level: 10,
      decision: cantrips(["eldritch_blast"]),
      failure: {
        code: "duplicateWarlockPactMagicCantrip",
        cantripId: "eldritch_blast",
      },
      creationFailure: { tag: "illegalFill", code: "invalidChoice" },
    });
  });
});
