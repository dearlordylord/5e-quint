// SRD 5.2.1 magic-items.md, "Javelin of Lightning": "Each time you make an attack
// roll with this magic weapon and hit, you can have it deal Lightning damage
// instead of Piercing damage." "When you throw this weapon at a target no farther
// than 120 feet from you, you can forgo making a ranged attack roll and instead
// turn the weapon into a bolt of lightning." "This property can't be used again
// until the next dawn."
import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { SHARED_HOST_TEST_TIMEOUT_MILLISECONDS } from "../../../scripts/shared-host-test-policy.mjs";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  declines,
  failsSave,
  hits,
  noting,
  reportsAsAsked,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { cancelsAction } from "./cancelled-action.test-support.ts";
import { says } from "./cancelled-battle-action.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  hitPointsOf,
  type Json,
  offeredCommands,
  OGRE,
  SURFACES,
  Table,
  WARLOCK,
} from "./damage-reaction-table.test-support.ts";
import {
  battleWaits,
  createsEnemy,
  fights,
  levelFiveFighter,
  RAKSHASA,
} from "./item-fight.test-support.ts";
import { cannotCancel } from "./lowering-dice-play.test-support.ts";
import {
  betweenBattles,
  characterIdOf,
  dawn,
  itemIdOf,
} from "./magic-items-between-battles.test-support.ts";
import { stateOf } from "./open-battle.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

type Surface = (typeof SURFACES)[number];

const THROWER = "thrower";
const JAVELIN = "main:weapon_javelin+magic_item_javelin_of_lightning";
const BOLT = `Throw ${JAVELIN} as a bolt.`;
const STAB = "Take the Attack action with Javelin (magic, lightning).";
const SPENT_STAB = "Take the Attack action with Javelin (magic, bolt spent).";
const SPENT_LIGHTNING_STAB =
  "Take the Attack action with Javelin (magic, bolt spent, lightning).";
const STRENGTH_MODIFIER = 4;

/** The tools make a Fighter, and the GM gives them this many javelins to hold. */
async function armsThrower(surface: Surface, table: Table, javelins = 1) {
  const items = betweenBattles(surface, table);
  await createsCharacter(table, levelFiveFighter(THROWER));
  for (let given = 0; given < javelins; given += 1) {
    const javelin = await items.gives(THROWER, {
      kind: "catalogItem",
      unitId: "weapon_javelin",
      magicVariantId: "magic_item_javelin_of_lightning",
    });
    expect(itemIdOf(javelin)).toBe(JAVELIN);
  }
  await items.equips(THROWER, {
    weapon: { itemId: JAVELIN, grip: "one_handed" },
  });
  return items;
}

/** The thrower acts first in a battle against the enemy. */
const javelinAgainst =
  (
    surface: Surface,
    enemy: Parameters<typeof fights>[1]["enemy"],
    game: (table: Table) => Promise<void>,
    javelins?: number,
  ) =>
  async (table: Table) => {
    await armsThrower(surface, table, javelins);
    await createsEnemy(table, enemy);
    await fights(table, { battleId: "battle:javelin", who: THROWER, enemy });
    await game(table);
  };

const lineTo = (...affectedTargetIds: readonly string[]) => ({
  originAnchorId: THROWER,
  affectedTargetIds,
});

const bolts = ({ summary }: { readonly summary: string }) => summary === BOLT;
const offered = async (table: Table) =>
  (await table.acts()).map(({ summary }) => summary);
const hitPoints = async (table: Table, id: string) =>
  Number(hitPointsOf(await table.played("discover_battle_acts", {}), id));

const InspectedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      detail: Schema.Struct({
        build: Schema.Struct({ equipment: JsonSchema }),
      }),
    }),
  }),
});

/** The uses spent on the thrower's sheet. */
async function usesSpent(table: Table) {
  const { json } = await table.call("inspect_character_session", {
    characterId: characterIdOf(THROWER),
  });
  return Schema.decodeUnknownSync(InspectedSchema)(json).operation.result.detail
    .build.equipment.weaponDawnUses;
}

const outcome = (targetId: string) => ({
  targetId,
  succeeded: false,
  withoutRoll: true,
});
const saved = (area: Json, ...outcomes: readonly Json[]) =>
  says("savingThrowOutcome", { area, outcomes });
const rightSave = saved(lineTo(OGRE), outcome(OGRE));

const NEEDS_LINE = "A bolt needs the creatures in the Line";
const ONCE_FROM_LIST = "Name each creature in the area once";
const EACH_SAVES = "Every creature in the area makes one saving throw";
/** Answers that no Line gives, and why each is refused. */
const WRONG_SAVES: readonly (readonly [wrong: Answer, reason: string])[] = [
  [saved({ ...lineTo(OGRE), originAnchorId: OGRE }, outcome(OGRE)), NEEDS_LINE],
  [saved(lineTo(), outcome(OGRE)), EACH_SAVES],
  [
    saved(lineTo(OGRE, THROWER), outcome(OGRE), outcome(THROWER)),
    ONCE_FROM_LIST,
  ],
  [saved(lineTo("nobody"), outcome("nobody")), ONCE_FROM_LIST],
  [saved(lineTo(OGRE, OGRE), outcome(OGRE)), ONCE_FROM_LIST],
  [saved(lineTo(OGRE)), EACH_SAVES],
];
/** Three dice, and a face that no d6 has. */
const WRONG_DICE = [rollsSpellDamage(1, 2, 3), rollsSpellDamage(1, 2, 3, 7)];

describe.each(SURFACES)(
  "a Javelin of Lightning on the %s surface",
  (surface) => {
    it("becomes a bolt once, and again after a dawn", () =>
      Table.open(surface, async (table) => {
        const items = await armsThrower(surface, table);
        const battle = (battleId: string) =>
          fights(table, { battleId, who: THROWER, enemy: OGRE });
        const asked: Json[] = [];
        const throwsBolt = () =>
          table.act(bolts, [
            noting(asked),
            failsSave(OGRE, lineTo(OGRE)),
            rollsSpellDamage(1, 2, 3, 4),
          ]);

        await battle("battle:first");
        expect(await offered(table)).toEqual(
          expect.arrayContaining([BOLT, STAB]),
        );
        const before = await hitPoints(table, OGRE);
        expect(hitPointsOf(await throwsBolt(), OGRE)).toBe(before - 10);
        expect(asked).toMatchObject([
          {
            ability: "dex",
            dc: { kind: "fixed", dc: 13 },
            areaInput: {
              lineToTarget: { targetRangeFeet: 120, widthFeet: 5 },
            },
          },
          { label: "Thrown weapon bolt damage (4d6 lightning)" },
        ]);

        // The javelin is back in hand for a level 5 Fighter's other attack.
        const afterwards = await offered(table);
        expect(afterwards).toEqual(
          expect.arrayContaining([SPENT_STAB, SPENT_LIGHTNING_STAB]),
        );
        expect(afterwards).not.toContain(BOLT);
        const stabQuestions: Json[] = [];
        const stabbed = await table.act(
          ({ summary }) => summary === SPENT_LIGHTNING_STAB,
          [
            noting(stabQuestions),
            attacksFrom(OGRE, 5),
            hits,
            declines,
            rollsTwos,
          ],
        );
        expect(stabQuestions).toContainEqual(
          expect.objectContaining({
            label: `weapon_javelin damage (1d6+${STRENGTH_MODIFIER}-lightning)`,
          }),
        );
        expect(hitPointsOf(stabbed, OGRE)).toBe(
          before - 10 - 2 - STRENGTH_MODIFIER,
        );
        await table.goesOn();
        expect(await usesSpent(table)).toMatchObject([
          { itemId: JAVELIN, spentCopies: 1 },
        ]);

        await battle("battle:before-dawn");
        const beforeDawn = await offered(table);
        expect(beforeDawn).toContain(SPENT_LIGHTNING_STAB);
        expect(beforeDawn).not.toContain(BOLT);
        await table.goesOn();

        // No die is rolled for it.
        expect(await items.dawns(THROWER, 1, [])).toEqual({
          tag: "dawnPassed",
          recharged: [{ itemId: JAVELIN, readyCopies: 1 }],
        });
        await battle("battle:after-dawn");
        const fresh = await hitPoints(table, OGRE);
        expect(hitPointsOf(await throwsBolt(), OGRE)).toBe(fresh - 10);
        await table.goesOn();

        // The same dawn doesn't come twice.
        const sameDawn = await items.attempt("pass_dawn", THROWER, dawn(1, []));
        expect(sameDawn.refused).toBe(true);
        expect(sameDawn.text).toContain("has already recharged");
        expect(await usesSpent(table)).toMatchObject([{ spentCopies: 1 }]);
      }));

    // playing-the-game.md, "Making an Attack": "Pick a target within your
    // attack's range: a creature, an object, or a location."
    it("is thrown at a place where nobody is, and is spent until dawn", () =>
      Table.open(
        surface,
        javelinAgainst(surface, OGRE, async (table) => {
          const before = await hitPoints(table, OGRE);
          const asked: Json[] = [];
          const thrown = await table.act(bolts, [
            noting(asked),
            saved(lineTo()),
          ]);
          // No damage is asked for.
          expect(asked).toHaveLength(1);
          expect(hitPointsOf(thrown, OGRE)).toBe(before);
          const afterwards = await offered(table);
          expect(afterwards).toContain(SPENT_STAB);
          expect(afterwards).not.toContain(BOLT);
          await table.goesOn();
          expect(await usesSpent(table)).toMatchObject([
            { itemId: JAVELIN, spentCopies: 1 },
          ]);
        }),
      ));

    it("is told apart from another one whose bolt is spent", () =>
      Table.open(
        surface,
        javelinAgainst(
          surface,
          OGRE,
          async (table) => {
            const eachOnce = async () => {
              const acts = await offered(table);
              expect(new Set(acts).size).toBe(acts.length);
              return acts;
            };
            const SECOND_BOLT = `Throw ${JAVELIN}#2 as a bolt.`;
            expect(await eachOnce()).toEqual(
              expect.arrayContaining([BOLT, SECOND_BOLT]),
            );
            await table.act(bolts, [
              failsSave(OGRE, lineTo(OGRE)),
              rollsSpellDamage(1, 2, 3, 4),
            ]);
            const after = await eachOnce();
            expect(after).toEqual(
              expect.arrayContaining([
                SECOND_BOLT,
                "Take the Attack action by throwing Javelin (magic, bolt spent, lightning) (held weapon).",
                "Take the Attack action by throwing Javelin (magic, lightning) (another carried copy).",
              ]),
            );
            expect(after).not.toContain(BOLT);
            await table.goesOn();
            expect(await usesSpent(table)).toMatchObject([{ spentCopies: 1 }]);
          },
          2,
        ),
      ));

    // spells.md, "Hellish Rebuke": a Reaction "which you take in response to
    // taking damage from a creature that you can see within 60 feet of yourself".
    it.each(["takes", "passes"] as const)(
      "a Warlock whom the bolt hurts %s Hellish Rebuke, and the battle goes on",
      (choice) =>
        Table.open(
          surface,
          javelinAgainst(surface, WARLOCK, async (table) => {
            const saves = failsSave(WARLOCK, lineTo(WARLOCK));
            const before = await hitPoints(table, THROWER);
            const hurt = await table.act(bolts, [
              (hole) => {
                const fill = saves(hole);
                return fill && { ...fill, spatialFacts: reportsAsAsked(hole) };
              },
              rollsSpellDamage(1, 2, 3, 4),
            ]);
            expect(offeredCommands(hurt)).toContain(
              "castTriggeredReactionSpell",
            );
            // The level 3 slot of a level 5 Warlock makes it 4d10.
            const after =
              choice === "takes"
                ? await table.react(hurt, "castTriggeredReactionSpell", [
                    failsSave(THROWER),
                    rollsSpellDamage(1, 2, 3, 4),
                  ])
                : await table.passes(hurt, []);
            expect(before - Number(hitPointsOf(after, THROWER))).toBe(
              choice === "takes" ? 10 : 0,
            );
            expect((await table.acts()).filter(bolts)).toEqual([]);
            await table.goesOn();
            expect(await usesSpent(table)).toMatchObject([{ spentCopies: 1 }]);
          }),
        ),
    );

    // monsters-A-Z.md, "Rakshasa", Greater Magic Resistance: "The rakshasa
    // automatically succeeds on saving throws against spells and other magical
    // effects".
    it("a Rakshasa in the Line saves without a roll", () =>
      Table.open(
        surface,
        javelinAgainst(surface, RAKSHASA, async (table) => {
          const asked: Json[] = [];
          const before = await hitPoints(table, RAKSHASA);
          const thrown = await table.act(bolts, [
            noting(asked),
            says("savingThrowOutcome", {
              area: lineTo(RAKSHASA),
              outcomes: [
                { targetId: RAKSHASA, succeeded: true, withoutRoll: true },
              ],
            }),
            rollsSpellDamage(1, 2, 3, 4),
          ]);
          expect(asked[0]).toMatchObject({
            targetAutomaticSuccesses: [RAKSHASA],
          });
          expect(hitPointsOf(thrown, RAKSHASA)).toBe(before - 5);
          await table.goesOn();
        }),
      ));

    it("refuses each wrong answer, and never leaves the battle stuck, also once the game was saved", () =>
      Table.openSaved(
        surface,
        javelinAgainst(surface, OGRE, async (table) => {
          const endTurn = (await table.acts()).find(
            ({ label }) => label === "End Turn",
          );
          const waits = () => battleWaits(surface, table, endTurn);
          const before = await hitPoints(table, OGRE);
          const untouched = await stateOf(table);
          for (const [wrong, reason] of WRONG_SAVES) {
            await expect(table.act(bolts, [wrong])).rejects.toThrow(reason);
            await waits();
            await cancelsAction(table);
            expect(await stateOf(table)).toEqual(untouched);
          }

          // The saves are rolled, so the act can't be cancelled after them.
          await expect(table.act(bolts, [rightSave])).rejects.toThrow(
            "Nobody answers",
          );
          await table.reopen();
          const open = await table.played("read_battle_state", {});
          for (const wrong of WRONG_DICE)
            await expect(table.settle(open, [wrong])).rejects.toThrow(
              "filled di",
            );
          await cannotCancel(table);
          await waits();
          const thrown = await table.settle(open, [
            rollsSpellDamage(1, 2, 3, 4),
          ]);
          expect(hitPointsOf(thrown, OGRE)).toBe(before - 10);
          await table.goesOn();
          expect(await usesSpent(table)).toMatchObject([{ spentCopies: 1 }]);
        }),
      ));
  },
  SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
);

playsGoOnRecord(import.meta.filename);
