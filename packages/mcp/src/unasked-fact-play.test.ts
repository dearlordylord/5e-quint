// The tools refuse a fact that no question asked for, so a host can't hide that a
// question forgot to ask. CONTRIBUTING.md: a play "volunteers no fact that they
// don't ask for".
import { describe, expect, it } from "vitest";
import { casterAndOgre, says } from "./cancelled-battle-action.test-support.ts";
import { castsAt } from "./damage-reaction-answers.test-support.ts";
import {
  OGRE,
  SURFACES,
  Table,
  casts,
} from "./damage-reaction-table.test-support.ts";

describe.each(SURFACES)("on the %s surface", (surface) => {
  it("Hex at a target whose distance nobody asked for is refused, and the question takes its cover", async () => {
    await Table.play(surface, casterAndOgre("class_warlock"), async (table) => {
      const strength = says("abilityChoice", "str");
      await expect(
        table.act(casts("Hex"), [
          strength,
          castsAt(OGRE, undefined, { distanceFeet: 30 }),
        ]),
      ).rejects.toThrow("doesn't ask for spellTarget.distanceFeet");
      await table.settle(await table.played("read_battle_state", {}), [
        castsAt(OGRE, undefined, { cover: "half" }),
        strength,
      ]);
      await table.goesOn();
    });
  });
});
