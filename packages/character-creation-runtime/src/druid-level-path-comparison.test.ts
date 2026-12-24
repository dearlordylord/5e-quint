import { describe, test } from "vitest";

import {
  expectClassLevelPathsAgree,
  expectInvalidDecisionRejected,
} from "./class-level-path-comparison.test-support.ts";
import {
  druidCantrips as cantrips,
  druidLevelPathScenario as druid,
  druidPreparedSpells as preparedSpells,
} from "./druid-level-path-scenario.test-support.ts";
import { unitLibrary } from "./repeated-feat-grants.test-support.ts";

describe("Magician Druid of the Land 9 and 10: direct creation matches advancing from 8", () => {
  test("both paths agree with each other and the class table, before and after retain/restore", () => {
    expectClassLevelPathsAgree(druid, unitLibrary);
  });

  test("both paths reject a spell outside the Druid list at 9, keep the level-8 sheet, and accept a retry", () => {
    expectInvalidDecisionRejected(druid, unitLibrary, {
      level: 9,
      decision: preparedSpells(["mass_cure_wounds", "shield"]),
      failure: {
        code: "invalidListPreparedSpellChoice",
        spellId: "shield",
      },
      creationFailure: { tag: "illegalFill", code: "invalidChoice" },
    });
  });

  test.each([
    {
      gain: "no cantrip",
      optionIds: [],
      failure: {
        code: "invalidListPreparedCantripGainCount",
        expectedGains: 1,
        actualGains: 0,
      },
      creationCode: "tooFewChoices",
    },
    {
      gain: "a cantrip it already knows",
      optionIds: ["produce_flame"],
      failure: {
        code: "duplicateListPreparedCantripSelection",
        cantripId: "produce_flame",
      },
      creationCode: "invalidChoice",
    },
    {
      gain: "a cantrip outside the Druid list",
      optionIds: ["eldritch_blast"],
      failure: {
        code: "invalidListPreparedCantripChoice",
        cantripId: "eldritch_blast",
      },
      creationCode: "invalidChoice",
    },
  ])(
    "both paths reject $gain at 10, keep the level-9 sheet, and accept a retry",
    ({ optionIds, failure, creationCode }) => {
      expectInvalidDecisionRejected(druid, unitLibrary, {
        level: 10,
        decision: cantrips(optionIds),
        failure,
        creationFailure: { tag: "illegalFill", code: creationCode },
      });
    },
  );

  // Direct creation can't be asked this: once the class takes Guidance, the
  // Magician choice no longer offers it.
  test("advancing to 10 rejects the cantrip Magician gave, keeps the level-9 sheet, and accepts a retry", () => {
    expectInvalidDecisionRejected(druid, unitLibrary, {
      level: 10,
      decision: cantrips(["guidance"]),
      failure: {
        code: "duplicateListPreparedCantripSelection",
        cantripId: "guidance",
      },
    });
  });
});
