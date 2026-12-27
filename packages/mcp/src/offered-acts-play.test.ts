// spells.md:5882 (Warding Bond): "The spell ends if you drop to 0 Hit Points
// or if you and the target become separated by more than 60 feet."
// classes.md (Action Surge): "you can take
// one additional action". spells.md (Slow): "it can take either an action or a
// Bonus Action, not both".
import { describe, expect, it } from "vitest";
import { bonds, standsApart } from "./cancelled-battle-action.test-support.ts";
import {
  attacksFrom,
  hits,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import {
  CLERIC,
  FIGHTER,
  WIZARD,
  bondedAndSlowedFighter,
  failsSlowAgain,
  slowsTheFighter,
  startsEveryOfferedAct,
} from "./offered-acts.test-support.ts";

type Act = Awaited<ReturnType<Table["acts"]>>[number];
const labelled =
  (label: string) =>
  (act: Act): boolean =>
    act.label === label;
const END_BOND = "End Warding Bond";

const offers = async (table: Table, label: string) =>
  (await table.acts()).some(labelled(label));

/** The Skeleton's Shortsword comes to 14 on a 9. */
const rollsFourteen: Answer = (hole) =>
  hole.kind === "attackRoll"
    ? { value: { total: 14, d20TestRoll: { tag: "single", naturalD20: 9 } } }
    : undefined;

describe.each(SURFACES)("acts offered on the %s surface", (surface) => {
  it("can all be started, as Warding Bond's end and Action Surge under Slow are", async () => {
    await Table.play(surface, bondedAndSlowedFighter(), async (table) => {
      await table.act(casts("Warding Bond"), [bonds(FIGHTER)]);
      expect(await offers(table, END_BOND)).toBe(true);
      await table.endTurn();

      await table.act(casts("Slow"), [slowsTheFighter]);
      await table.endTurn();

      // The Skeleton's Shortsword hits the Wizard, whose Shield stops it, and
      // then every act it is offered starts.
      const hit = await table.act(
        ({ summary }) => summary.includes("with Shortsword"),
        [attacksFrom(WIZARD, 5), rollsFourteen],
      );
      const shielded = await table.react(hit, "castTriggeredReactionSpell", []);
      expect(reactionIsAvailable(shielded, WIZARD)).toBe(false);
      expect(hitPointsOf(shielded, WIZARD)).toBe(hitPointsOf(hit, WIZARD));
      expect(await startsEveryOfferedAct(table)).toEqual(
        expect.arrayContaining([
          "Drop Prone: Use Drop Prone. #1",
          "Stand: Use Stand. #1",
        ]),
      );
      await table.endTurn();

      // The bonded Fighter is offered the bond's end and Action Surge. It
      // walked away, so it reports the bond's end itself.
      expect(await offers(table, END_BOND)).toBe(true);
      expect(await offers(table, "Action Surge")).toBe(true);
      const ended = await table.act(labelled(END_BOND), [standsApart(65)]);
      expect(ended.operation.result.result?.tag).toBe("resolved");
      expect(await offers(table, END_BOND)).toBe(false);

      // Then every act it is offered starts. Slow leaves it one action, so
      // Action Surge is offered only until that action is taken.
      expect(await startsEveryOfferedAct(table)).toContain(
        "Dash: Use Dash. #1",
      );
      expect(await offers(table, "Action Surge")).toBe(false);
      await table.act(labelled("End Turn"), [failsSlowAgain]);
      expect(await offers(table, END_BOND)).toBe(false);
      const over = await table.call("end_battle", {});
      expect(over.refused, over.text).toBe(false);
    });
  });

  // A push or a teleport can take the two apart on anybody's turn.
  it("the bond ends on a third creature's turn, and shares no more damage", async () => {
    await Table.play(surface, bondedAndSlowedFighter(), async (table) => {
      await table.act(casts("Warding Bond"), [bonds(FIGHTER)]);
      await table.endTurn();
      await table.endTurn();
      const apart = await table.act(labelled(END_BOND), [standsApart(65)]);
      const hit = await table.act(
        ({ summary }) => summary.includes("with Shortsword"),
        [attacksFrom(FIGHTER, 5), hits, rollsTwos],
      );
      const lost = (id: string) =>
        Number(hitPointsOf(apart, id)) - Number(hitPointsOf(hit, id));
      expect(lost(FIGHTER)).toBeGreaterThan(0);
      expect(lost(CLERIC)).toBe(0);
      await table.goesOn();
    });
  });
});
