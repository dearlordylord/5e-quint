import { expect, test } from "vitest";
import { closedGaps, unknownFindings } from "./known-gaps.test-support.ts";
import { usualActs, walkAct, walkRound } from "./round.test-support.ts";
import { SPELLS_IN_BATTLE } from "./spell-battle.test-support.ts";

test.each(SPELLS_IN_BATTLE)(
  "$id, cast and played on for a round: every question has a way on",
  ({ id, start, casts: [cast] }) => {
    const { findings, ends } = walkAct(start, cast);
    if (findings.length === 0) expect(ends).not.toEqual([]);
    const usual = usualActs(start);
    const all = [
      ...findings,
      // The regular tools ask all first questions of the spell at once. ChatGPT
      // has selected an act before its first question, so it can be stuck there.
      ...ends.flatMap(({ position }) =>
        walkRound({ ...position, surface: "chatgpt" }, usual),
      ),
    ];
    expect(unknownFindings(id, all)).toEqual([]);
    expect(closedGaps(id, all)).toEqual([]);
  },
);
