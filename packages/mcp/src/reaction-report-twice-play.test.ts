// spells.md, "Counterspell": "Reaction, which you take when you see a creature
// within 60 feet of yourself casting a spell with Verbal, Somatic, or Material
// components". A refused first answer leaves the act as it was, so the question
// about who sees the casting comes back.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  paladinSorcererAndOgre,
  SECOND_CASTER,
  says,
  seesTheCasting,
  twoSorcerers,
} from "./cancelled-battle-action.test-support.ts";
import {
  attacksFrom,
  castsAt,
  declines,
  inTurn,
  misses,
  rolls,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  OGRE,
  SURFACES,
  Table,
  offeredCommands,
  type Answer,
} from "./damage-reaction-table.test-support.ts";

/** The host sends the entry of the creature near the casting twice. */
const seesTheCastingTwice: Answer = (hole) => {
  const { spatialFacts, ...fill } = seesTheCasting(hole) ?? {};
  if (spatialFacts === undefined) return undefined;
  const facts = Schema.decodeUnknownSync(Schema.Array(JsonSchema))(
    spatialFacts,
  );
  return { ...fill, spatialFacts: [...facts, ...facts] };
};

const orb: Parameters<Table["act"]>[0] = ({ label, summary }) =>
  label === "Chromatic Orb" && !summary.startsWith("Ready");

const fire = says("damageTypeChoice", "fire");

const TWICE = "Reaction spatial facts must contain at most one witness";

// A ChatGPT host begins an act with no answers, and the begun act doesn't ask
// who sees the cast (#1277). So only the regular surface offers Counterspell
// against a cast that is an act.
describe("a Counterspell report on the regular surface", () => {
  const isOfferedAfter = async (
    table: Table,
    refusedFirst: readonly Answer[],
    refusal: string,
  ) => {
    await expect(table.act(orb, refusedFirst)).rejects.toThrow(refusal);
    const offered = await table.act(orb, [
      seesTheCasting,
      fire,
      castsAt(SECOND_CASTER, undefined, { distanceFeet: 30 }),
    ]);
    expect(offeredCommands(offered)).toContain("castTriggeredReactionSpell");
    await table.passes(offered, [misses]);
    await table.goesOn();
  };

  it("is refused twice, and sent once Counterspell is offered", async () => {
    await Table.play("regular", twoSorcerers(), (table) =>
      isOfferedAfter(table, [seesTheCastingTwice], TWICE),
    );
  });

  // The host answers one question at a time, and answers this one first.
  it("is asked for again after a wrong damage type sent first", async () => {
    await Table.play("regular", twoSorcerers(), (table) =>
      isOfferedAfter(
        table,
        [says("damageTypeChoice", "force")],
        "Chained spell damage type must be one of the selected spell's choices.",
      ),
    );
  });
});

// A spell that a hit casts asks who sees the cast on both surfaces.
describe.each(SURFACES)(
  "a Divine Smite report sent twice on the %s surface",
  (surface) => {
    it("is refused, and sent once Counterspell is offered", async () => {
      await Table.play(surface, paladinSorcererAndOgre(), async (table) => {
        const takesSmite: Answer = (hole) =>
          hole.kind === "triggeredUseDecision" ? { value: "use" } : undefined;
        await expect(
          table.act(
            ({ summary }) => summary === "Take the Attack action with Dagger.",
            [
              attacksFrom(OGRE, 5),
              rolls(25),
              // The Paladin's Savage Attacker is asked first.
              inTurn(declines, takesSmite),
              seesTheCastingTwice,
              declines,
            ],
          ),
        ).rejects.toThrow(TWICE);
        const smites = await table.settle(
          await table.played("read_battle_state", {}),
          [seesTheCasting],
        );
        expect(offeredCommands(smites)).toContain("castTriggeredReactionSpell");
        await table.passes(smites, [rollsTwos]);
        await table.goesOn();
      });
    });
  },
);
