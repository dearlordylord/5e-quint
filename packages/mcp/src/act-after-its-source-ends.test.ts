import { combatantId } from "@dnd/battle-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { describe, expect, it } from "vitest";
import {
  characterSheet,
  levelFiveWizardBuild,
  unitLibrary,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import {
  attacksFrom,
  castsAt,
  dealsOrdinaryDamage,
  declines,
  failsSave,
  hits,
  inTurn,
  losesConcentration,
  misses,
  reportsAsAsked,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  battleOf,
  ogre,
  withHitPoints,
} from "./damage-reaction-battle.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Battle,
  OGRE,
  SURFACES,
  Table,
  WARLOCK,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import {
  WIZARD,
  castsSpell,
  sourceIsNearAndSeen,
  warlock,
} from "./impossible-spell-battle.test-support.ts";
import {
  DRUID,
  SORCERER,
  druid,
  mergesEquipment,
  sorcerer,
} from "./lasting-effects-battle.test-support.ts";

const wizard = (prepared: "haste" | "vampiric_touch" = "vampiric_touch") =>
  characterSheet({
    characterIdText: "character:wizard",
    combatantId: combatantId(WIZARD),
    build: levelFiveWizardBuild({
      preparedSpells: [unitId(prepared)],
    }),
    initiative: 15,
    unitLibrary,
  });

const warlockWithRebuke = () =>
  characterSheet({
    characterIdText: "character:warlock",
    combatantId: combatantId(WARLOCK),
    build: warlock(),
    initiative: 8,
    unitLibrary,
  });

/** The creature and an Ogre, beside a Sorcerer who can ready a Fire Bolt. */
const beside = (creature: ReturnType<typeof characterSheet>): Battle =>
  battleOf({
    battleIdText: "battle:source-ends",
    characters: [sorcerer(), creature],
    monsters: [ogre(OGRE, 5)],
  });

async function untilTurnOf(table: Table, id: string) {
  for (;;) {
    const { operation } = await table.played("read_battle_state", {});
    if (operation.result.envelope.checkpoint.currentActorId === id) return;
    await table.endTurn();
  }
}

/** The Sorcerer's next turn, spent on a Fire Bolt for what comes. */
async function readiesFireBolt(table: Table, trigger: string) {
  await untilTurnOf(table, SORCERER);
  await table.act(
    ({ summary }) => summary.startsWith(`Ready Fire Bolt for ${trigger}.`),
    [],
  );
  await table.endTurn();
}

/** The readied Fire Bolt strikes this creature, and then the act goes on. */
const releasedAt = (
  table: Table,
  offered: Played,
  targetId: string,
  dice: readonly number[],
  act: readonly Answer[],
) =>
  table.react(offered, "releaseReadiedSpell", [
    inTurn(castsAt(targetId, undefined, { distanceFeet: 30 })),
    inTurn(hits),
    inTurn(rollsSpellDamage(...dice)),
    losesConcentration,
    dealsOrdinaryDamage,
    ...act,
  ]);

const lostBetween = (before: Played, after: Played, id: string) =>
  (hitPointsOf(before, id) ?? 0) - (hitPointsOf(after, id) ?? 0);

const atTheOgre = castsAt(OGRE, undefined, { distanceFeet: 5 });

type ActFromAnEffect = {
  readonly act: string;
  readonly creature: string;
  readonly battle: () => Battle;
  /** What the creature does before the act, on an earlier turn or on this one. */
  readonly earlier?: (table: Table) => Promise<unknown>;
  readonly before?: (table: Table) => Promise<unknown>;
  readonly takes: Parameters<Table["act"]>[0];
  readonly answers: readonly Answer[];
  readonly damage: number;
};

const DRUID_SPELLS = [
  "flame_blade",
  "cure_wounds",
  "entangle",
  "faerie_fire",
  "healing_word",
  "thunderwave",
  "moonbeam",
  "barkskin",
] as const;

const moonbeamFar: Answer = (hole) =>
  hole.kind === "spellAreaChoice"
    ? {
        value: {
          kind: "anchoredPointOriginCylinderArea",
          areaId: "moonbeam",
          originAnchor: { kind: "tableSelectedPoint" },
        },
      }
    : undefined;

const BITE: ActFromAnEffect = {
  act: "a Wolf's Bite, from Wild Shape",
  creature: DRUID,
  battle: () => beside(druid()),
  before: (table) =>
    table.act(({ label }) => label === "Wild Shape: Wolf", [mergesEquipment]),
  takes: ({ summary }) => summary.includes("Attack action with Bite"),
  answers: [attacksFrom(OGRE, 5), hits, declines, rollsTwos],
  // 1d6 + 2
  damage: 4,
};

const FROM_CONCENTRATION: readonly ActFromAnEffect[] = [
  {
    act: "an attack with Flame Blade",
    creature: DRUID,
    battle: () => beside(druid(DRUID_SPELLS)),
    before: (table) => table.act(castsSpell("Flame Blade"), []),
    takes: ({ summary }) => summary.includes("Flame Blade attack"),
    answers: [atTheOgre, hits, rollsSpellDamage(2, 2, 2)],
    damage: 6,
  },
  {
    act: "a later attack with Vampiric Touch",
    creature: WIZARD,
    battle: () => beside(wizard()),
    earlier: (table) =>
      table.act(castsSpell("Vampiric Touch"), [
        atTheOgre,
        hits,
        rollsSpellDamage(1, 1, 1),
      ]),
    // Not another casting, for which the Wizard still has a slot.
    takes: (act) =>
      act.summary.includes("Vampiric Touch") &&
      !castsSpell("Vampiric Touch")(act),
    answers: [atTheOgre, hits, rollsSpellDamage(2, 2, 2)],
    damage: 6,
  },
];

// ASSUMPTIONS.md A190. classes.md (Wild Shape): "You stay in that form for a
// number of hours equal to half your Druid level or until you use Wild Shape
// again, have the Incapacitated condition, or die."
describe.each(SURFACES)(
  "an act whose source ends at its hit on the %s surface",
  (surface) => {
    it.each([
      { ...BITE, how: "drops", hitPoints: 1, bolt: [10, 10] },
      ...FROM_CONCENTRATION.flatMap((act) => [
        { ...act, how: "drops", hitPoints: 1, bolt: [10, 10] },
        {
          ...act,
          how: "only loses Concentration",
          hitPoints: 20,
          bolt: [1, 1],
        },
      ]),
    ])(
      "is $act, though its creature $how",
      async ({
        creature,
        battle,
        earlier,
        before,
        takes,
        answers,
        damage,
        hitPoints,
        bolt,
      }) => {
        await Table.play(
          surface,
          withHitPoints(battle(), creature, hitPoints),
          async (table) => {
            if (earlier !== undefined) {
              await untilTurnOf(table, creature);
              await earlier(table);
            }
            await readiesFireBolt(table, "an attack hit");
            await untilTurnOf(table, creature);
            await before?.(table);
            table.opensEveryGame();
            const offered = await table.act(takes, answers);
            const done = await releasedAt(
              table,
              offered,
              creature,
              bolt,
              answers,
            );
            expect(lostBetween(offered, done, OGRE)).toBe(damage);
            expect(done.operation.result.envelope.frontier.kind).toBe("acts");
            expect(
              (await table.acts()).filter(({ summary }) =>
                /Bite|Flame Blade attack|Vampiric Touch/.test(summary),
              ),
            ).toEqual([]);
            await table.goesOn();
          },
        );
      },
    );

    // spells.md, Moonbeam: "On a failed save, a creature takes 2d10 Radiant
    // damage".
    it("burns a creature that failed its save, though the Moonbeam has ended", async () => {
      await Table.play(
        surface,
        withHitPoints(beside(druid(DRUID_SPELLS)), DRUID, 20),
        async (table) => {
          await readiesFireBolt(table, "a failed save");
          await untilTurnOf(table, DRUID);
          await table.act(castsSpell("Moonbeam"), [moonbeamFar]);
          await table.endTurn();
          await untilTurnOf(table, OGRE);
          table.opensEveryGame();
          const burns = [failsSave(OGRE), rollsSpellDamage(4, 5)];
          const offered = await table.act(
            ({ summary }) => summary.includes("Moonbeam"),
            burns,
          );
          const done = await releasedAt(table, offered, DRUID, [1, 1], burns);
          expect(lostBetween(offered, done, OGRE)).toBe(9);
          expect(
            (await table.acts()).filter(({ summary }) =>
              summary.includes("Moonbeam"),
            ),
          ).toEqual([]);
          await table.goesOn();
        },
      );
    });

    // rules-glossary.md (Ready): "hold its energy, which you release with your
    // Reaction when the trigger occurs".
    it.each([
      { how: "drops", hitPoints: 1, bolt: [10, 10] },
      { how: "only loses Concentration", hitPoints: 20, bolt: [1, 1] },
    ])(
      "is the release of a Readied Acid Splash, though its Sorcerer $how",
      async ({ hitPoints, bolt }) => {
        await Table.play(
          surface,
          withHitPoints(beside(wizard()), SORCERER, hitPoints),
          async (table) => {
            await table.act(
              ({ summary }) =>
                summary.startsWith("Ready Acid Splash for an attack hit."),
              [],
            );
            await table.endTurn();
            await table.act(
              ({ summary }) =>
                summary.startsWith("Ready Fire Bolt for a failed save."),
              [],
            );
            await table.endTurn();
            table.opensEveryGame();
            const strike = [attacksFrom(WIZARD, 5), hits, rollsTwos];
            const splash = [
              failsSave(OGRE, {
                originAnchorId: OGRE,
                affectedTargetIds: [OGRE],
              }),
              rollsSpellDamage(2, 2),
            ];
            const struck = await table.act(
              ({ summary }) => summary.includes("Attack action with"),
              strike,
            );
            const splashed = await table.react(
              struck,
              "releaseReadiedSpell",
              splash,
            );
            const done = await releasedAt(table, splashed, SORCERER, bolt, [
              ...splash,
              ...strike,
            ]);
            expect(lostBetween(struck, done, OGRE)).toBe(4);
            expect(lostBetween(struck, done, WIZARD)).toBeGreaterThan(0);
            await table.act(
              ({ label }) => label === "End Turn",
              [
                (hole) =>
                  hole.kind === "deathSavingThrow" ? { value: 12 } : undefined,
              ],
            );
            const ended = await table.call("end_battle", {});
            expect(ended.refused, ended.text).toBe(false);
          },
        );
      },
    );

    // spells.md, Haste: "Until the spell ends, the target ... gains an
    // additional action on each of its turns."
    it("takes Haste's action from a Sorcerer whom Hellish Rebuke drops", async () => {
      await Table.play(
        surface,
        withHitPoints(
          battleOf({
            battleIdText: "battle:source-ends",
            characters: [sorcerer(), warlockWithRebuke()],
            monsters: [ogre(OGRE, 5)],
          }),
          SORCERER,
          1,
        ),
        async (table) => {
          await untilTurnOf(table, SORCERER);
          await table.act(castsSpell("Haste"), [
            castsAt(SORCERER, undefined, { distanceFeet: 0 }),
          ]);
          await table.endTurn();
          await untilTurnOf(table, SORCERER);
          table.opensEveryGame();
          const offered = await table.act(castsSpell("Fire Bolt"), [
            castsAt(WARLOCK, reportsAsAsked, { distanceFeet: 30 }),
            hits,
            rollsSpellDamage(1, 1),
          ]);
          const rebuked = await table.react(
            offered,
            "castTriggeredReactionSpell",
            [
              failsSave(SORCERER),
              rollsSpellDamage(10, 10, 10, 10),
              sourceIsNearAndSeen,
              losesConcentration,
              dealsOrdinaryDamage,
            ],
          );
          expect(hitPointsOf(rebuked, SORCERER)).toBe(0);
          expect((await table.acts()).map(({ label }) => label)).toEqual([
            "End Turn",
          ]);
          await table.goesOn();
        },
      );
    });

    // The same spell: "That action can be used to take only the Attack (one
    // attack only), Dash, Disengage, Hide, or Utilize action."
    it.each([
      { how: "drops", hitPoints: 1, bolt: [10, 10] },
      { how: "only loses Concentration", hitPoints: 20, bolt: [1, 1] },
    ])(
      "finishes an attack with Haste's action, though its Wizard $how",
      async ({ hitPoints, bolt }) => {
        await Table.play(
          surface,
          withHitPoints(beside(wizard("haste")), WIZARD, hitPoints),
          async (table) => {
            await untilTurnOf(table, WIZARD);
            await table.act(castsSpell("Haste"), [
              castsAt(WIZARD, undefined, { distanceFeet: 0 }),
            ]);
            await readiesFireBolt(table, "an attack hit");
            await untilTurnOf(table, WIZARD);
            // The Magic action, which leaves only Haste's. An Evoker's cantrip
            // deals half its damage on a miss.
            await table.act(castsSpell("Ray of Frost"), [
              atTheOgre,
              misses,
              rollsSpellDamage(1, 1),
            ]);
            table.opensEveryGame();
            const strike = [attacksFrom(OGRE, 5), hits, rollsTwos];
            const offered = await table.act(
              ({ summary }) => summary.includes("Attack action with"),
              strike,
            );
            const done = await releasedAt(table, offered, WIZARD, bolt, strike);
            expect(lostBetween(offered, done, OGRE)).toBeGreaterThan(0);
            expect(done.operation.result.envelope.frontier.kind).toBe("acts");
            expect(
              (await table.acts()).filter(({ summary }) =>
                summary.includes("Attack action"),
              ),
            ).toEqual([]);
            await table.goesOn();
          },
        );
      },
    );

    // rules-glossary.md (Incapacitated): "Your Concentration is broken."
    it("leaves no Vampiric Touch to a caster who dropped at its casting and woke", async () => {
      await Table.play(
        surface,
        withHitPoints(beside(wizard()), WIZARD, 1),
        async (table) => {
          await readiesFireBolt(table, "a spell cast");
          await untilTurnOf(table, WIZARD);
          const touch = [atTheOgre, hits, rollsSpellDamage(2, 2, 2)];
          table.opensEveryGame();
          const offered = await table.act(castsSpell("Vampiric Touch"), touch);
          const cast = await releasedAt(
            table,
            offered,
            WIZARD,
            [10, 10],
            touch,
          );
          expect(lostBetween(offered, cast, OGRE)).toBe(6);
          expect(hitPointsOf(cast, WIZARD)).toBe(3);
          await table.endTurn();
          await untilTurnOf(table, WIZARD);
          expect(
            (await table.acts())
              .map(({ summary }) => summary)
              .filter((summary) => summary.includes("Vampiric Touch"))
              .every((summary) => summary.startsWith("Use Vampiric Touch.")),
          ).toBe(true);
          await table.goesOn();
        },
      );
    });
  },
);
