import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  attacksFrom,
  castsAt,
  failsSave,
  hits,
  keepsConcentration,
  noting,
  rollsSpellDamage,
  rollsTwos,
  sendsDartsAt,
} from "./damage-reaction-answers.test-support.ts";
import {
  casterAndTwoOgres,
  type ReadiedCantrip,
} from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  CASTER,
  type Json,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";

const EndsReactionIfImpossibleSchema = Schema.Struct({
  spellTargetSpatialFactRequest: Schema.Struct({
    endsReactionIfImpossible: Schema.Literal(true),
  }),
});

const OUT_OF_REACH = [
  ["Fire Bolt", "out of range", { distanceFeet: 130 }],
  ["Fire Bolt", "behind Total Cover", { distanceFeet: 30, cover: "total" }],
  ["Sacred Flame", "out of range", { distanceFeet: 70 }],
  ["Sacred Flame", "behind Total Cover", { cover: "total" }],
] as const;

const isHurt: readonly Answer[] = [rollsTwos, keepsConcentration];

/** The caster readies the cantrip for a hit, and the Ogre whose turn it is hits. */
async function readiesForAHit(
  table: Table,
  spell: ReadiedCantrip | "Magic Missile",
) {
  await table.act(
    ({ summary }) => summary.startsWith(`Ready ${spell} for an attack hit.`),
    [],
  );
  await table.endTurn();
  return ogreHits(table);
}

const ogreHits = (table: Table) =>
  table.act(casts("Greatclub"), [attacksFrom(CASTER, 5), hits]);

const ConcentratingSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              concentrating: Schema.Boolean,
            }),
          ),
        }),
      }),
    }),
  }),
});

async function casterConcentrates(table: Table) {
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(ConcentratingSchema)(
    json,
  ).operation.result.envelope.checkpoint.combatants.some(
    ({ combatantId, concentrating }) => combatantId === CASTER && concentrating,
  );
}

/**
 * The caster still concentrates on the readied spell until its turn starts.
 * Then the turn and the battle end.
 */
async function expectReadiedUntilTheCastersTurn(table: Table) {
  await table.endTurn();
  expect(await casterConcentrates(table)).toBe(true);
  await table.endTurn();
  expect(await casterConcentrates(table)).toBe(false);
  await table.goesOn();
}

// .references/srd-5.2.1/rules-glossary.md:1199 (Ready): "When the trigger
// occurs, you can either take your Reaction right after the trigger finishes or
// ignore the trigger." A spell can't be released at a target it can't reach
// (rules-glossary.md:505: a target with Total Cover "can't be targeted
// directly"), and no battle depends on a false distance.
describe.each(SURFACES)(
  "a readied spell without a possible target on the %s surface",
  (surface) => {
    it.each(OUT_OF_REACH)(
      "%s at a target %s ends the release, and the spell can be released later",
      async (cantrip, _where, place) => {
        await Table.play(surface, casterAndTwoOgres(cantrip), async (table) => {
          const offered = await readiesForAHit(table, cantrip);
          expect(offeredCommands(offered)).toContain("releaseReadiedSpell");

          const questions: Json[] = [];
          const ended = await table.react(offered, "releaseReadiedSpell", [
            noting(questions),
            castsAt(OGRE, undefined, place),
            ...isHurt,
          ]);
          const [target] = questions;
          expect(Schema.is(EndsReactionIfImpossibleSchema)(target)).toBe(true);
          expect(questions.map(({ kind }) => kind)).toEqual([
            "targetChoice",
            "rolledDice",
            "concentrationSavingThrow",
          ]);
          expect(reactionIsAvailable(ended, CASTER)).toBe(true);

          await table.endTurn();
          const offeredAgain = await ogreHits(table);
          const released = await table.react(
            offeredAgain,
            "releaseReadiedSpell",
            [
              castsAt(SECOND_OGRE, undefined, { distanceFeet: 5 }),
              cantrip === "Fire Bolt" ? hits : failsSave(SECOND_OGRE),
              rollsSpellDamage(2, 2),
              rollsTwos,
            ],
          );
          expect(reactionIsAvailable(released, CASTER)).toBe(false);
          expect(hitPointsOf(released, SECOND_OGRE)).toBe(
            (hitPointsOf(offeredAgain, SECOND_OGRE) ?? 0) - 4,
          );
          await table.goesOn();
        });
      },
    );

    it.each(OUT_OF_REACH)(
      "%s at a target %s stays readied until the caster's turn, and the battle ends",
      async (cantrip, _where, place) => {
        await Table.play(surface, casterAndTwoOgres(cantrip), async (table) => {
          const offered = await readiesForAHit(table, cantrip);
          await table.react(offered, "releaseReadiedSpell", [
            castsAt(OGRE, undefined, place),
            ...isHurt,
          ]);
          await expectReadiedUntilTheCastersTurn(table);
        });
      },
    );

    // spells.md:3655 (Magic Missile): "a creature of your choice that you can
    // see within range".
    it("Magic Missile with everybody behind Total Cover ends the release with no darts", async () => {
      await Table.play(
        surface,
        casterAndTwoOgres("Fire Bolt"),
        async (table) => {
          const offered = await readiesForAHit(table, "Magic Missile");
          await expect(
            table.react(offered, "releaseReadiedSpell", [
              sendsDartsAt(OGRE, { cover: "total" }),
            ]),
          ).rejects.toThrow(
            "Total Cover prevents directly targeting this spell target.",
          );

          const open = await table.played("read_battle_state", {});
          expect(reactionIsAvailable(open, CASTER)).toBe(false);
          const questions: Json[] = [];
          const ended = await table.settle(open, [
            noting(questions),
            sendsDartsAt(undefined),
            ...isHurt,
          ]);
          const [target] = questions;
          expect(Schema.is(EndsReactionIfImpossibleSchema)(target)).toBe(true);
          expect(reactionIsAvailable(ended, CASTER)).toBe(true);
          for (const ogre of [OGRE, SECOND_OGRE])
            expect(hitPointsOf(ended, ogre)).toBe(hitPointsOf(open, ogre));

          await table.endTurn();
          const offeredAgain = await ogreHits(table);
          const released = await table.react(
            offeredAgain,
            "releaseReadiedSpell",
            [sendsDartsAt(OGRE), rollsSpellDamage(2, 2, 2), rollsTwos],
          );
          expect(reactionIsAvailable(released, CASTER)).toBe(false);
          expect(hitPointsOf(released, OGRE)).toBeLessThan(
            hitPointsOf(offeredAgain, OGRE) ?? 0,
          );
          await table.goesOn();
        },
      );
    });

    it("a creature that isn't in the battle is refused, and the question stays open", async () => {
      await Table.play(
        surface,
        casterAndTwoOgres("Sacred Flame"),
        async (table) => {
          const offered = await readiesForAHit(table, "Sacred Flame");
          await expect(
            table.react(offered, "releaseReadiedSpell", [
              castsAt("nobody", undefined, { distanceFeet: 70 }),
            ]),
          ).rejects.toThrow();
          const open = await table.played("read_battle_state", {});
          expect(reactionIsAvailable(open, CASTER)).toBe(false);
          const ended = await table.settle(open, [
            castsAt(OGRE, undefined, { distanceFeet: 70 }),
            ...isHurt,
          ]);
          expect(reactionIsAvailable(ended, CASTER)).toBe(true);
          await expectReadiedUntilTheCastersTurn(table);
        },
      );
    });
  },
);
