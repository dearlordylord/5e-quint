// The tools refuse a fact that no question asked for, so a host can't hide that a
// question forgot to ask. CONTRIBUTING.md: a play "volunteers no fact that they
// don't ask for".
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  casterAndOgre,
  SECOND_CASTER,
  says,
  seesTheCasting,
  twoSorcerers,
} from "./cancelled-battle-action.test-support.ts";
import { castsAt, misses } from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  OGRE,
  SURFACES,
  Table,
  casts,
  offeredCommands,
  type Answer,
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

// ChatGPT asks the question about the casting only for Reaction spells.
it("a wrong copy of Counterspell's range is refused on the regular surface, and the right one is offered", async () => {
  await Table.play("regular", twoSorcerers(), async (table) => {
    const wrongRange: Answer = (hole) => {
      const { spatialFacts, ...fill } = seesTheCasting(hole) ?? {};
      return spatialFacts === undefined
        ? undefined
        : {
            ...fill,
            spatialFacts: Schema.decodeUnknownSync(Schema.Array(JsonSchema))(
              spatialFacts,
            ).map((fact) => ({ ...fact, rangeFeet: 90 })),
          };
    };
    await expect(
      table.act(
        ({ label, summary }) =>
          label === "Chromatic Orb" && !summary.startsWith("Ready"),
        [wrongRange],
      ),
    ).rejects.toThrow("copies none of its entries");
    const offered = await table.settle(
      await table.played("read_battle_state", {}),
      [
        seesTheCasting,
        says("damageTypeChoice", "fire"),
        castsAt(SECOND_CASTER, undefined, { distanceFeet: 30 }),
      ],
    );
    expect(offeredCommands(offered)).toContain("castTriggeredReactionSpell");
    await table.passes(offered, [misses]);
    await table.goesOn();
  });
});
