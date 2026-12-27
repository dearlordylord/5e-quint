import { describe, expect, it } from "vitest";
import {
  requireHole,
  resolveBattleSubject,
  type BattleRuntimeSession,
} from "../../../battle-runtime/src/battle-runtime.test-support.ts";
import { barbarianBattle } from "../../../battle-runtime/src/primal-knowledge.test-support.ts";
import {
  barbarianId,
  raging,
} from "../../../battle-runtime/src/rage-strength-advantage.test-support.ts";
import { battleInputGuidance } from "./battle-input-guidance.ts";

function hideInstructions({ state }: BattleRuntimeSession): string {
  const check = requireHole(
    resolveBattleSubject({
      state,
      subject: { tag: "action", actorId: barbarianId, action: "hide" },
      fills: [],
    }),
    "abilityCheck",
  );
  const [guidance] = battleInputGuidance(check);
  if (guidance === undefined) throw new Error("Expected check guidance.");
  return guidance.instructions.join(" ");
}

describe("guidance for a check another ability can make", () => {
  it("says which modifier and roll mode Primal Knowledge's Strength takes", () => {
    expect(hideInstructions(raging(barbarianBattle()))).toContain(
      "add the str modifier, keep the same skill's Proficiency Bonus or Expertise, and use the advantage roll mode",
    );
  });

  it("says nothing without Rage", () => {
    expect(hideInstructions(barbarianBattle())).not.toContain("str modifier");
  });
});
