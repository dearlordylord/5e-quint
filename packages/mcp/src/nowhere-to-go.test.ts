import { describe, expect, it } from "vitest";
import {
  castsAt,
  failsSave,
  hits,
  noting,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  CASTER,
  type Json,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import {
  AWAY,
  casterAgainst,
  goes,
  holdsNothing,
  isTurned,
  MONSTER,
  notTaken,
  orders,
  placesFog,
  placesForce,
  reportsWind,
  SECOND_MONSTER,
  staysFrightened,
} from "./nowhere-to-go-battle.test-support.ts";

type Played = Awaited<ReturnType<Table["act"]>>;

const currentActorOf = (played: Played) =>
  played.operation.result.envelope.checkpoint.currentActorId;

const labelled = (label: string) => (act: { readonly label: string }) =>
  act.label === label;

/** What the creature may do before it has followed the order or the fear. */
async function onlyFlees(table: Table) {
  const labels = (await table.acts()).map(({ label }) => label);
  expect(labels.filter((label) => /Flee/.test(label))).toHaveLength(1);
  expect(labels).not.toContain("End Turn");
  expect(labels).not.toContain("Move");
  expect(labels.filter((label) => /Attack/.test(label))).toEqual([]);
}

const flees = casts("Flee");

async function monsterIsOrdered(table: Table, order: "approach" | "flee") {
  await table.act(labelled("Command"), [orders(order), failsSave(MONSTER)]);
  await table.endTurn();
}

describe.each(SURFACES)("nowhere to go on the %s surface", (surface) => {
  // spells.md:1066: "The target spends its turn moving away from you by the
  // fastest available means."
  describe("Command, Flee", () => {
    it("ends its route at a wall when the table says so", async () => {
      await Table.play(
        surface,
        casterAgainst("Cleric", "ogre"),
        async (table) => {
          await monsterIsOrdered(table, "flee");
          await onlyFlees(table);
          const questions: Json[] = [];
          await expect(
            table.act(flees, [
              noting(questions),
              goes(10, { compelledFlee: AWAY }),
            ]),
          ).rejects.toThrow("compelledFlee.canGoNoFarther");
          expect(questions[0]).toMatchObject({
            compelledRoute: { sourceId: CASTER, fact: "compelledFlee" },
            acceptsNotTaken: true,
          });
          const fled = await table.settle(
            await table.played("read_battle_state", {}),
            [goes(10, { compelledFlee: { ...AWAY, canGoNoFarther: true } })],
          );
          expect(currentActorOf(fled)).toBe(CASTER);
          await table.goesOn();
        },
      );
    });

    it("leaves a cornered creature where it is, and its turn ends", async () => {
      await Table.play(
        surface,
        casterAgainst("Cleric", "ogre"),
        async (table) => {
          await monsterIsOrdered(table, "flee");
          const stayed = await table.act(flees, [notTaken("movement")]);
          expect(currentActorOf(stayed)).toBe(CASTER);
          await table.goesOn();
        },
      );
    });

    it("provokes an Opportunity Attack on a shortened route", async () => {
      await Table.play(
        surface,
        casterAgainst("Cleric", "ogre", "ogre"),
        async (table) => {
          await monsterIsOrdered(table, "flee");
          const offered = await table.act(flees, [
            goes(10, {
              compelledFlee: { ...AWAY, canGoNoFarther: true },
              provokedOpportunityAttacks: [
                { reactorId: SECOND_MONSTER, distanceFeet: 5 },
              ],
            }),
          ]);
          expect(offeredCommands(offered)).toContain("opportunityAttack");
          const fled = await table.react(offered, "opportunityAttack", [
            hits,
            rollsTwos,
          ]);
          expect(hitPointsOf(fled, MONSTER)).toBeLessThan(68);
          expect(currentActorOf(fled)).toBe(SECOND_MONSTER);
          await table.goesOn();
        },
      );
    });
  });

  // spells.md:1062: "The target moves toward you by the shortest and most
  // direct route, ending its turn if it moves within 5 feet of you."
  it("Command, Approach, has nothing left to do beside the caster", async () => {
    await Table.play(
      surface,
      casterAgainst("Cleric", "ogre"),
      async (table) => {
        await monsterIsOrdered(table, "approach");
        const questions: Json[] = [];
        const stayed = await table.act(casts("Approach"), [
          noting(questions),
          notTaken("movement"),
        ]);
        expect(questions[0]).toMatchObject({
          compelledRoute: { sourceId: CASTER, fact: "compelledApproach" },
          acceptsNotTaken: true,
        });
        expect(currentActorOf(stayed)).toBe(MONSTER);
        await table.goesOn();
      },
    );
  });

  // classes.md:2225: "it tries to move as far from you as it can on its turns."
  describe("Turn Undead", () => {
    const turnsTheGhoul = async (table: Table) => {
      await table.act(casts("Turn Undead"), [
        (hole) =>
          hole.kind === "unitFeatureDecision"
            ? { value: "decline" }
            : undefined,
        isTurned,
      ]);
      await table.endTurn();
    };

    it("asks for the route, names its field, and ends the turn", async () => {
      await Table.play(
        surface,
        casterAgainst("Cleric", "ghoul"),
        async (table) => {
          await turnsTheGhoul(table);
          await onlyFlees(table);
          const questions: Json[] = [];
          await expect(
            table.act(flees, [noting(questions), goes(30)]),
          ).rejects.toThrow("value.compelledFlee");
          expect(questions[0]).toMatchObject({
            kind: "movement",
            compelledRoute: { sourceId: CASTER, fact: "compelledFlee" },
          });
          const fled = await table.settle(
            await table.played("read_battle_state", {}),
            [goes(30, { compelledFlee: AWAY })],
          );
          expect(currentActorOf(fled)).toBe(CASTER);
          await table.goesOn();
        },
      );
    });

    it("leaves a cornered Undead where it is, and its turn ends", async () => {
      await Table.play(
        surface,
        casterAgainst("Cleric", "ghoul"),
        async (table) => {
          await turnsTheGhoul(table);
          const stayed = await table.act(flees, [notTaken("movement")]);
          expect(currentActorOf(stayed)).toBe(CASTER);
          await table.goesOn();
        },
      );
    });

    // "This effect ends early on the creature if it takes any damage", and the
    // Dire Wolf's Bite knocks it Prone (ASSUMPTIONS.md A96, A160).
    it("leaves an Undead whom an Opportunity Attack frees and knocks down where it is, on its own turn", async () => {
      await Table.play(
        surface,
        casterAgainst("Cleric", "ghoul", "dire_wolf"),
        async (table) => {
          await turnsTheGhoul(table);
          table.opensEveryGame();
          const offered = await table.act(flees, [
            goes(30, {
              compelledFlee: AWAY,
              provokedOpportunityAttacks: [
                { reactorId: SECOND_MONSTER, distanceFeet: 5 },
              ],
            }),
          ]);
          const bitten = await table.react(offered, "opportunityAttack", [
            hits,
            rollsTwos,
          ]);
          expect(hitPointsOf(bitten, MONSTER)).toBeLessThan(
            hitPointsOf(offered, MONSTER) ?? 0,
          );
          expect(currentActorOf(bitten)).toBe(MONSTER);
          const labels = (await table.acts()).map(({ label }) => label);
          expect(labels).toContain("End Turn");
          expect(labels.filter((label) => label.includes("Flee"))).toEqual([]);
          await table.goesOn();
        },
      );
    });
  });

  // spells.md:2267: "takes the Dash action and moves away from you by the
  // safest route on each of its turns unless there is nowhere to move."
  it.each([
    ["flees with a Dash", goes(60, { compelledFlee: AWAY }), false],
    ["keeps its action with nowhere to move", notTaken("movement"), true],
  ] as const)("Fear: the creature %s", async (_what, route, keepsAction) => {
    await Table.play(surface, casterAgainst("Bard", "ogre"), async (table) => {
      await table.act(labelled("Fear"), [
        failsSave(MONSTER, {
          originAnchorId: CASTER,
          affectedTargetIds: [MONSTER],
        }),
        holdsNothing,
      ]);
      await table.endTurn();
      await onlyFlees(table);
      const questions: Json[] = [];
      const fled = await table.act(flees, [noting(questions), route]);
      expect(questions[0]).toMatchObject({
        compelledRoute: { sourceId: CASTER, fact: "compelledFlee" },
        acceptsNotTaken: true,
      });
      expect(currentActorOf(fled)).toBe(MONSTER);
      expect((await table.acts()).some(casts("Greatclub"))).toBe(keepsAction);

      await table.act(labelled("End Turn"), [staysFrightened]);
      await table.act(casts("End Concentration"), []);
      await table.goesOn();
    });
  });

  // spells.md:1845: "must immediately use its Reaction, if available, to move
  // as far away from you as it can".
  it("Dissonant Whispers spends the Reaction of a creature with nowhere to go", async () => {
    await Table.play(surface, casterAgainst("Bard", "ogre"), async (table) => {
      const questions: Json[] = [];
      const cast = await table.act(labelled("Dissonant Whispers"), [
        noting(questions),
        castsAt(MONSTER, undefined, { distanceFeet: 30 }),
        failsSave(MONSTER),
        rollsSpellDamage(2, 2, 2),
        notTaken("movement"),
      ]);
      expect(questions.at(-1)).toMatchObject({
        kind: "movement",
        acceptsNotTaken: true,
      });
      expect(reactionIsAvailable(cast, MONSTER)).toBe(false);
      expect(hitPointsOf(cast, MONSTER)).toBe(68 - 6);
      await table.goesOn();
    });
  });

  // spells.md:5173 and :5175: "you can immediately make one melee spell
  // attack", "you can move the force up to 20 feet and repeat the attack".
  it("Spiritual Weapon appears and moves without an attack", async () => {
    await Table.play(
      surface,
      casterAgainst("Cleric", "ogre"),
      async (table) => {
        const questions: Json[] = [];
        const withoutAttack = [
          noting(questions),
          placesForce("above-the-altar"),
          notTaken("targetChoice"),
        ];
        await table.act(labelled("Spiritual Weapon"), withoutAttack);
        expect(
          questions.find(({ kind }) => kind === "targetChoice"),
        ).toMatchObject({ acceptsNotTaken: true });
        const repeats = casts("Spiritual Weapon");
        expect((await table.acts()).some(repeats)).toBe(false);

        await table.endTurn();
        await table.endTurn();
        const moved = await table.act(repeats, withoutAttack);
        expect(hitPointsOf(moved, MONSTER)).toBe(68);
        expect((await table.acts()).some(repeats)).toBe(false);
        await table.act(casts("End Concentration"), []);
        await table.goesOn();
      },
    );
  });

  // spells.md:1032: "until strong wind ... disperses it".
  it("Cloudkill stays in a wind that isn't strong", async () => {
    await Table.play(
      surface,
      casterAgainst("Wizard", "ogre"),
      async (table) => {
        const disperses = labelled("Disperse Cloudkill");
        await table.act(labelled("Cloudkill"), [placesFog]);
        await table.act(disperses, [reportsWind("notStrong")]);
        expect((await table.acts()).some(disperses)).toBe(true);
        await table.act(disperses, [reportsWind("strong")]);
        expect((await table.acts()).some(disperses)).toBe(false);
        await table.goesOn();
      },
    );
  });
});
