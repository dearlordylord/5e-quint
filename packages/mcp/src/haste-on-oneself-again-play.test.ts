// A Wizard casts Haste on itself again while the first one runs. The reply has to
// name actions that running effects grant, so a leftover one broke the tool.
import { expect, it } from "vitest";
import { castsAtWilling } from "./damage-reaction-answers.test-support.ts";
import {
  CASTER,
  SURFACES,
  Table,
  casts,
} from "./damage-reaction-table.test-support.ts";
import {
  battle,
  fighter,
  wizard,
} from "./repeated-answers-battle.test-support.ts";

it.each(SURFACES)(
  "casts Haste on itself again on the %s surface, and the table goes on",
  async (surface) => {
    await Table.play(
      surface,
      battle([wizard(CASTER, 20), fighter(10)]),
      async (table) => {
        const hastes = () =>
          table.act(casts("Haste"), [castsAtWilling(CASTER)]);
        await hastes();
        await table.endTurn();
        await table.endTurn();
        const again = await hastes();
        expect(again.operation.result.result?.tag).toBe("resolved");
        await table.goesOn();
      },
    );
  },
);
