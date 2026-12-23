import { describe, test } from "vitest";

import { expectClassLevelPathsAgree } from "./class-level-path-comparison.test-support.ts";
import { monkLevelPathScenario } from "./monk-level-path-scenario.test-support.ts";
import { unitLibrary } from "./repeated-feat-grants.test-support.ts";

describe("Monk 9 and 10: direct creation matches advancing from 8", () => {
  test("both paths agree with each other and the class table, before and after retain/restore", () => {
    expectClassLevelPathsAgree(monkLevelPathScenario, unitLibrary);
  });
});
