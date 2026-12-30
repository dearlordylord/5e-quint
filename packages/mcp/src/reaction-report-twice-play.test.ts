// spells.md, "Counterspell": "Reaction, which you take when you see a creature
// within 60 feet of yourself casting a spell with Verbal, Somatic, or Material
// components". A refused first answer leaves the act as it was, so the question
// about who sees the casting comes back.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  SECOND_CASTER,
  says,
  seesTheCasting,
  twoSorcerers,
} from "./cancelled-battle-action.test-support.ts";
import { castsAt, misses } from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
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

// ChatGPT lists the question of who sees a cast, but asks it only for Reaction
// spells, and takes Shield without it (#1277). So only the regular surface
// offers Counterspell against a cast.
describe("a Counterspell report sent twice on the regular surface", () => {
  it.each([
    ["alone", [seesTheCastingTwice]],
    ["after the damage type", [fire, seesTheCastingTwice]],
  ])(
    "is refused %s, and sent once Counterspell is offered",
    async (_how, firstAnswers) => {
      await Table.play("regular", twoSorcerers(), async (table) => {
        await expect(table.act(orb, firstAnswers)).rejects.toThrow(
          "Reaction spatial facts must contain at most one witness",
        );
        const offered = await table.act(orb, [
          seesTheCasting,
          fire,
          castsAt(SECOND_CASTER, undefined, { distanceFeet: 30 }),
        ]);
        expect(offeredCommands(offered)).toContain(
          "castTriggeredReactionSpell",
        );
        await table.passes(offered, [misses]);
        await table.goesOn();
      });
    },
  );
});
