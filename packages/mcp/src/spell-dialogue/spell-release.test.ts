import { Result } from "effect";
import { expect, test } from "vitest";
import { unknownFindings } from "./known-gaps.test-support.ts";
import { actsAt, endTurn, type Act } from "./position.test-support.ts";
import { walkAct } from "./round.test-support.ts";
import { SPELLS_IN_BATTLE } from "./spell-battle.test-support.ts";
import { RELEASED, walk } from "./walk.test-support.ts";

const readied = SPELLS_IN_BATTLE.flatMap(({ id, start, readied }) =>
  readied === undefined ? [] : [{ id, start, act: readied }],
);

test("no readied spell drops out of the sweep unseen", () => {
  expect(readied.length).toBeGreaterThanOrEqual(30);
});

/** The Ogre's turn is next, and its Greatclub is what the caster waits for. */
const isGreatclub = ({ presentation }: Act): boolean =>
  presentation.kind === "attack" && presentation.name === "Greatclub";

test.each(readied)(
  "$id, readied and let go at the Ogre's hit: every question has a way on",
  ({ id, start, act }) => {
    const ready = walkAct(start, act);
    const [held] = ready.ends;
    if (held === undefined) throw new Error("The spell isn't held.");
    const ogresTurn = walk(Result.getOrThrow(endTurn(held.position)));
    const [turn] = ogresTurn.ends;
    if (turn === undefined) throw new Error("The Ogre has no turn.");
    const greatclub = actsAt(turn.position).find(isGreatclub);
    if (greatclub === undefined) throw new Error("The Ogre has no Greatclub.");
    const attack = walkAct(turn.position, greatclub);
    const findings = [ready, ogresTurn, attack].flatMap((x) => x.findings);
    expect(unknownFindings(id, findings)).toEqual([]);
    expect(attack.ends.map(({ branch }) => branch)).toContain(`/${RELEASED}`);
  },
);
