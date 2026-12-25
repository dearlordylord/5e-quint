// The spell that lets a creature fly ends, and the question what happens then
// names who could take a Reaction to the fall.
//
// .references/srd-5.2.1/spells.md, "Feather Fall": "you or a creature you can see
// within 60 feet of you falls"; "Fly": "When the spell ends, the target falls if
// it is still aloft unless it can stop the fall."
import { Schema } from "effect";
import { expect, it } from "vitest";
import { SECOND_CASTER } from "./cancelled-battle-action.test-support.ts";
import { flyingWarlockSorcererAndOgre } from "./caster-battles.test-support.ts";
import {
  castsAtWilling,
  hits,
  losesConcentration,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { tenFeet } from "./damage-reaction-battle.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  CASTER,
  casts,
  OGRE,
  offeredCommands,
  reactionIsAvailable,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";

const FlightEndsSchema = Schema.Struct({
  kind: Schema.Literal("grantedFlightEndDisposition"),
  targetId: Schema.String,
  fallingCreatureReactionRequests: Schema.NonEmptyArray(
    Schema.Struct({
      kind: Schema.String,
      reactorId: Schema.String,
      sourceProcedureRef: Schema.String,
      rangeFeet: Schema.Number,
    }),
  ),
});
/** It falls, and everybody who could react sees it from 30 feet. */
const fallsInSight: Answer = (hole) => {
  if (!Schema.is(FlightEndsSchema)(hole)) return undefined;
  const { targetId: fallingCreatureId, fallingCreatureReactionRequests } = hole;
  // One entry for each level of its Spell Slots.
  for (const { reactorId } of fallingCreatureReactionRequests)
    expect(reactorId).toBe(SECOND_CASTER);
  return {
    value: {
      kind: "cannotStopFall",
      reactionSpellTargetFacts: fallingCreatureReactionRequests.map(
        ({ rangeFeet: _asked, ...entry }) => ({
          ...entry,
          witness: {
            kind: "visibleCreatureFalls",
            fallingCreatureId,
            distanceFeet: 30,
          },
        }),
      ),
    },
  };
};

const fliesAway: Answer = (hole) =>
  hole.kind === "movement"
    ? { value: tenFeet("fly", [{ reactorId: OGRE, distanceFeet: 5 }]) }
    : undefined;

const TargetSchema = Schema.Struct({ targetSpatialFactRequest: JsonSchema });
const slowsTheFaller: Answer = (hole) =>
  hole.kind === "spellTargetList"
    ? {
        value: { targetIds: [CASTER] },
        spatialFacts: [
          {
            ...Schema.decodeUnknownSync(TargetSchema)(hole)
              .targetSpatialFactRequest,
            targetId: CASTER,
          },
        ],
      }
    : undefined;

it.each(SURFACES)(
  "a creature whose Fly ends is slowed by Feather Fall on the %s surface",
  async (surface) => {
    await Table.play(surface, flyingWarlockSorcererAndOgre(), async (table) => {
      await table.act(casts("Use Fly."), [castsAtWilling(CASTER)]);
      const left = await table.act(
        ({ label }) => label === "Move",
        [fliesAway],
      );
      await table.react(left, "opportunityAttack", [
        hits,
        rollsTwos,
        losesConcentration,
      ]);
      const offered = await table.act(() => true, [fallsInSight]);
      expect(offeredCommands(offered)).toContain("castTriggeredReactionSpell");
      const slowed = await table.react(offered, "castTriggeredReactionSpell", [
        slowsTheFaller,
      ]);
      expect(reactionIsAvailable(slowed, SECOND_CASTER)).toBe(false);
      await table.goesOn();
    });
  },
);
