import { describe, expect, it } from "vitest";
import { says } from "./cancelled-battle-action.test-support.ts";
import {
  CASTER,
  OGRE,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";
import {
  casterAgainst,
  withFamiliarOf,
} from "./impossible-spell-battle.test-support.ts";

// .references/srd-5.2.1/spells.md, "Find Familiar": "as a Bonus Action, you can
// see through the familiar's eyes and hear what it hears until the start of your
// next turn, gaining the benefits of any special senses that the familiar has."
// monsters-A-Z.md, "Imp": "Darkvision 120 ft. (unimpeded by magical Darkness)".
describe.each(SURFACES)(
  "a game saved while a caster shares a familiar's senses on the %s surface",
  (surface) => {
    it.each(["cat", "imp"] as const)(
      "opens again with those of its %s",
      async (familiar) => {
        const battle = withFamiliarOf(
          CASTER,
          casterAgainst("warlock", [OGRE]),
          familiar,
        );
        await Table.playSaved(surface, battle, async (table) => {
          await table.act(
            ({ label, summary }) => /senses/iu.test(`${label} ${summary}`),
            [says("spawnedCompanionConnection", { withinRange: true })],
          );
          await table.reopen();
          const { refused } = await table.call("read_battle_state", {});
          expect(refused).toBe(false);
          await table.goesOn();
        });
      },
    );
  },
);
