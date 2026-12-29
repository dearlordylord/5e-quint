import { describe, expect, it } from "vitest";
import {
  attacksFrom,
  hits,
  keepsConcentration,
  rollsSpellDamage,
  rollsTwos,
  sendsDartsAt,
} from "./damage-reaction-answers.test-support.ts";
import { casterAndTwoOgres } from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  CASTER,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell } from "./impossible-spell-battle.test-support.ts";

// Public admission already refuses a completed save before native transaction
// settlement. This guards that boundary; the native interrupted-Ray regression
// separately proves the repaired transaction retry, including batched answers.
describe.each(SURFACES)("a completed Concentration save on %s", (surface) => {
  it("cannot replace a later damage answer, which remains answerable", async () => {
    await Table.play(surface, casterAndTwoOgres("Fire Bolt"), async (table) => {
      let completedSave: Json | undefined;
      const remembersSave: Answer = (hole) => {
        const answer = keepsConcentration(hole);
        if (answer !== undefined)
          completedSave = { kind: hole.kind, holeId: hole.holeId, ...answer };
        return answer;
      };
      await table.act(
        ({ summary }) =>
          summary.startsWith("Ready Fire Bolt for an attack hit."),
        [],
      );
      await table.endTurn();
      const offered = await table.act(casts("Greatclub"), [
        attacksFrom(CASTER, 5),
        hits,
      ]);
      await table.passes(offered, [rollsTwos, remembersSave]);
      if (completedSave === undefined) throw new Error("No save was answered.");
      await table.endTurn();
      await table.endTurn();

      const act = (await table.acts()).find(castsSpell("Magic Missile"));
      if (act === undefined) throw new Error("Magic Missile is not offered.");
      const ready = act.readyCalls?.[0];
      if (surface === "chatgpt" && ready === undefined)
        throw new Error("Magic Missile has no public call.");
      const started =
        surface === "chatgpt" && ready !== undefined
          ? await table.played(ready.tool, ready.arguments)
          : await table.played("resolve_battle_act", { subject: act.subject });
      const frontier = started.operation.result.envelope.frontier;
      const allocation = frontier.holes?.find(
        ({ kind }) => kind === "spellTargetAllocation",
      );
      if (frontier.kind !== "holes" || allocation === undefined)
        throw new Error("Magic Missile did not ask for its targets.");
      const answer = sendsDartsAt(OGRE)(allocation);
      if (answer === undefined) throw new Error("No allocation answer.");
      const pending = await table.answer(
        frontier.replaySubject ?? act.subject,
        {
          kind: allocation.kind,
          holeId: allocation.holeId,
          ...answer,
        },
      );
      expect(pending.operation.result.envelope.frontier.holes).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ kind: "rolledDice" }),
        ]),
      );
      const before = await table.played("read_battle_state", {});
      const refused = await table.tries(completedSave);
      expect(refused.refused).toBe(true);
      expect(refused.text).toContain("BATTLE_FILL_HOLE_MISMATCH");
      const after = await table.played("read_battle_state", {});
      expect(after.operation.result.envelope).toEqual(
        before.operation.result.envelope,
      );
      const finished = await table.settle(pending, [rollsSpellDamage(2, 2, 2)]);
      expect(hitPointsOf(finished, OGRE)).toBe(68 - 9);
      await table.goesOn();
    });
  });
});
