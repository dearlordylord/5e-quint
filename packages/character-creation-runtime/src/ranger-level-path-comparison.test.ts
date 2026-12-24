import { describe, expect, test } from "vitest";

import {
  expectClassLevelPathsAgree,
  expectInvalidDecisionRejected,
} from "./class-level-path-comparison.test-support.ts";
import {
  rangerLevelNineExpertise,
  rangerLevelPathScenario as ranger,
} from "./ranger-level-path-scenario.test-support.ts";
import { unitLibrary } from "./repeated-feat-grants.test-support.ts";

describe("Ranger 9 and 10: direct creation matches advancing from 8", () => {
  test("both paths agree with each other and the class table, before and after retain/restore", () => {
    expectClassLevelPathsAgree(ranger, unitLibrary);
  });

  test("Expertise in an unproficient skill is rejected by advancement and direct creation, the level-8 sheet is unchanged, and a valid retry matches direct creation", () => {
    expectInvalidDecisionRejected(ranger, unitLibrary, {
      level: 9,
      decision: {
        ...rangerLevelNineExpertise,
        optionIds: ["perception", "arcana"],
      },
      failure: {
        code: "invalidClassLevelChoices",
        message: expect.stringContaining("legal distinct selections"),
      },
      creationFailure: { tag: "illegalFill", code: "invalidChoice" },
    });
  });
});
