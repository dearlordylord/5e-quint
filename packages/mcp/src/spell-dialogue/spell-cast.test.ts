import { expect, test } from "vitest";
import { unknownFindings } from "./known-gaps.test-support.ts";
import { walkAct } from "./round.test-support.ts";
import { SPELLS_IN_BATTLE } from "./spell-battle.test-support.ts";

test("no spell drops out of the sweep unseen", () => {
  expect(SPELLS_IN_BATTLE.length).toBeGreaterThanOrEqual(139);
});

test.each(SPELLS_IN_BATTLE)(
  "$id, cast with the lowest and the highest slot: every question has a way on",
  ({ id, start, casts }) => {
    const chatGpt = { ...start, surface: "chatgpt" as const };
    const walks = casts.map((cast) => walkAct(chatGpt, cast));
    const findings = walks.flatMap((walked) => walked.findings);
    if (findings.length === 0)
      expect(walks.map(({ ends }) => ends)).not.toContainEqual([]);
    expect(unknownFindings(id, findings)).toEqual([]);
  },
);
