import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import {
  attacksFrom,
  BARBARIAN,
  berserkerAndCaster,
  berserkerAndOgre,
  CASTER,
  casts,
  declines,
  failsSave,
  FIREBALL_AREA,
  hits,
  misses,
  noting,
  offeredCommands,
  OGRE,
  protectsNobody,
  reactionIsAvailable,
  reportsAsAsked,
  rollsSpellDamage,
  rollsTwos,
  SURFACES,
  Table,
  THUNDERWAVE_AREA,
  walksAwayFrom,
  type Answer,
  type Json,
} from "./damage-reaction-battle.test-support.ts";

const EndsReactionIfImpossibleSchema = Schema.Struct({
  attack: Schema.Struct({ endsReactionIfImpossible: Schema.Literal(true) }),
});

// .references/srd-5.2.1/classes.md:365 (Retaliation): the damage comes from a
// creature within 5 feet, but a push can come with it, or a wall stands between
// them (rules-glossary.md:505: a target with Total Cover "can't be targeted
// directly"). The Reaction's own question gets the true facts, and no
// battle depends on false ones.
describe.each(SURFACES)(
  "an impossible Reaction attack on the %s surface",
  (surface) => {
    it("ends without an attack or the Reaction after Thunderwave's push", async () => {
      const battle = berserkerAndCaster(wizardLevelPathScenario);
      await Table.play(surface, battle, async (table) => {
        const pushes: Answer = (hole) => {
          const answer = failsSave(BARBARIAN, THUNDERWAVE_AREA)(hole);
          return answer && { ...answer, spatialFacts: reportsAsAsked(hole) };
        };
        const offered = await table.act(casts("Thunderwave"), [
          protectsNobody,
          pushes,
          rollsSpellDamage(2, 2),
        ]);
        expect(offeredCommands(offered)).toContain("retaliationAttack");

        const questions: Json[] = [];
        const ended = await table.react(offered, "retaliationAttack", [
          noting(questions),
          attacksFrom(CASTER, 15),
        ]);
        const [target] = questions;
        expect(Schema.is(EndsReactionIfImpossibleSchema)(target)).toBe(true);
        expect(questions).toHaveLength(1);
        expect(reactionIsAvailable(ended, BARBARIAN)).toBe(true);
        await table.goesOn();
      });
    });

    it("ends without an attack against a source behind Total Cover", async () => {
      const battle = berserkerAndCaster(wizardLevelPathScenario);
      await Table.play(surface, battle, async (table) => {
        const burns: Answer = (hole) => {
          const answer = failsSave(BARBARIAN, FIREBALL_AREA)(hole);
          return answer && { ...answer, spatialFacts: reportsAsAsked(hole) };
        };
        const offered = await table.act(casts("Fireball"), [
          protectsNobody,
          burns,
          rollsSpellDamage(2, 2, 2, 2, 2, 2, 2, 2),
        ]);
        const ended = await table.react(offered, "retaliationAttack", [
          attacksFrom(CASTER, { distanceFeet: 5, cover: "total" }),
        ]);
        expect(reactionIsAvailable(ended, BARBARIAN)).toBe(true);
        await table.goesOn();
      });
    });

    // classes.md:274 and 308: no attack roll was made, so the first one of the
    // turn is still to come.
    it("leaves Reckless Attack and Brutal Strike for the Barbarian's own turn", async () => {
      await Table.play(
        surface,
        berserkerAndOgre("barbarian"),
        async (table) => {
          const provoked = await table.act(
            ({ label }) => label === "Move",
            [walksAwayFrom(OGRE)],
          );
          const hit = await table.react(provoked, "opportunityAttack", [
            attacksFrom(BARBARIAN, 5),
            hits,
            rollsTwos,
            declines,
          ]);
          const ended = await table.react(hit, "retaliationAttack", [
            attacksFrom(OGRE, 10),
          ]);
          expect(reactionIsAvailable(ended, BARBARIAN)).toBe(true);

          const questions: Json[] = [];
          await table.act(
            ({ summary }) => summary.includes("with Longsword"),
            [noting(questions), attacksFrom(OGRE, 5), misses, declines],
          );
          expect(questions.map(({ label }) => label)).toContain(
            "Use Brutal Strike",
          );
          expect(
            questions.find(({ kind }) => kind === "attackRoll"),
          ).toHaveProperty("ongoingFeatureActivations");
          await table.goesOn();
        },
      );
    });
  },
);
