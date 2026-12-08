import { Result } from "effect";
import { expect, test, vi } from "vitest";

import * as resourceFeatures from "../../battle-runtime/src/procedure-admission/resource-feature-admission.ts";
import { parseCharacterBattleClassLevels } from "@dnd/battle-runtime";
import { characterBattleSupportAdmission } from "./battle-support-profiles.ts";
import {
  legalFighterBuild,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

test("support admission inspects each Second Wind resource feature once", () => {
  const build = legalFighterBuild(4);
  const classLevels = Result.getOrThrow(
    parseCharacterBattleClassLevels([{ className: "fighter", level: 4 }]),
  );
  const admission = vi.spyOn(resourceFeatures, "admitResourceFeature");
  try {
    const result = characterBattleSupportAdmission(
      build,
      unitLibrary,
      undefined,
      classLevels,
    );
    expect(Result.isSuccess(result)).toBe(true);
    expect(
      admission.mock.calls.filter(
        ([unit]) => unit.id === "fighter_second_wind",
      ),
    ).toHaveLength(1);
  } finally {
    admission.mockRestore();
  }
});
