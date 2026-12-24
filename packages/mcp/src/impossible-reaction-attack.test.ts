import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import {
  FIREBALL_AREA,
  THUNDERWAVE_AREA,
  attacksFrom,
  declines,
  failsSave,
  hits,
  keepsListedOrder,
  misses,
  noting,
  protectsNobody,
  reportsAsAsked,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  berserkerAndCaster,
  berserkerAndOgre,
  berserkerAndSatyr,
  pikeBarbarianAndSatyr,
  tacticalMasterAndBerserker,
  walksAwayFrom,
} from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  CASTER,
  FIGHTER,
  type Json,
  OGRE,
  SATYR,
  SURFACES,
  Table,
  casts,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";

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

/** The push that comes with the hit, straight away from its attacker. */
const pushed = (distanceFeet: number) => ({
  kind: "pushed",
  distanceFeet,
  destinationId: "pushed-away",
  provokesOpportunityAttacks: false,
});

const satyrPushes = (feet: number) => (): readonly Json[] => [
  {
    kind: "attackForcedMovement",
    attackerId: SATYR,
    targetId: BARBARIAN,
    disposition: pushed(feet),
  },
];

/** The Champion's Heroic Warrior asks at the start of its turn. */
const declinesInspiration: Answer = (hole) =>
  hole.kind === "turnStartHeroicInspirationChoice"
    ? { value: "decline" }
    : undefined;

/** Tactical Master gives the Longsword the Push property for this attack. */
const pushesWithLongsword: readonly Answer[] = [
  attacksFrom(BARBARIAN, 5, (hole) => [
    {
      kind: "weaponMasteryPushDisposition",
      attackerId: FIGHTER,
      targetId: BARBARIAN,
      ...Schema.decodeUnknownSync(
        Schema.Struct({
          attack: Schema.Struct({
            selection: Schema.Record(Schema.String, Schema.Unknown),
          }),
        }),
      )(hole).attack.selection,
      disposition: pushed(10),
    },
  ]),
  (hole) =>
    hole.label === "Tactical Master mastery replacement"
      ? { value: "push" }
      : undefined,
  (hole) => (hole.label === "Use Push" ? { value: "use" } : undefined),
  hits,
  keepsListedOrder,
  rollsTwos,
  declines,
];

// monsters-A-Z.md, Satyr, "Hooves": "If the target is a Medium or smaller
// creature, the satyr pushes the target up to 10 feet straight away from
// itself." equipment.md, Push: "you can push the creature up to 10 feet straight
// away from yourself if it is Large or smaller."
describe.each(SURFACES)("a hit that pushes, on the %s surface", (surface) => {
  const satyrKicks = (table: Table, feet: number) =>
    table.act(
      ({ summary }) => summary.includes("with Hooves"),
      [attacksFrom(BARBARIAN, 5, satyrPushes(feet)), hits, rollsTwos, declines],
    );

  it("offers no Retaliation from 15 feet after the Satyr's Hooves", async () => {
    await Table.play(surface, berserkerAndSatyr(), async (table) => {
      expect(offeredCommands(await satyrKicks(table, 10))).toEqual([]);
      await table.goesOn();
    });
  });

  it("offers no Retaliation from 15 feet after a hit with the Push property", async () => {
    await Table.play(surface, tacticalMasterAndBerserker(), async (table) => {
      await table.act(
        ({ label }) => label === "Start Turn",
        [declinesInspiration],
      );
      const struck = await table.act(
        ({ summary }) => summary.includes("with Longsword"),
        pushesWithLongsword,
      );
      expect(offeredCommands(struck)).toEqual([]);
      await table.goesOn();
    });
  });

  it("offers Retaliation from 10 feet with a Pike, but no Unarmed Strike", async () => {
    await Table.play(surface, pikeBarbarianAndSatyr(), async (table) => {
      const offered = await satyrKicks(table, 5);
      expect(offeredCommands(offered)).toEqual(["retaliationAttack"]);
      const struck = await table.react(offered, "retaliationAttack", [
        attacksFrom(SATYR, 10),
        hits,
        rollsTwos,
        declines,
      ]);
      expect(reactionIsAvailable(struck, BARBARIAN)).toBe(false);
      await table.endTurn();
    });
  });

  it("offers no Retaliation from 15 feet with a Pike either", async () => {
    await Table.play(surface, pikeBarbarianAndSatyr(), async (table) => {
      expect(offeredCommands(await satyrKicks(table, 10))).toEqual([]);
      await table.endTurn();
    });
  });
});
