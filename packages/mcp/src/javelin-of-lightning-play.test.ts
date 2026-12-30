// A Javelin of Lightning played through the MCP tools, from the act they offer
// to the sheet the battle leaves.
import { combatantId } from "@dnd/battle-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { expect, test } from "vitest";

import { SHARED_HOST_TEST_TIMEOUT_MILLISECONDS } from "../../../scripts/shared-host-test-policy.mjs";
import {
  characterSheet,
  levelFiveLegalFighterBuild,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import {
  equipmentItemIdForTest,
  ownedWeapon,
} from "../../character-creation-runtime/src/magic-item.test-support.ts";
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
import {
  cancellationOf,
  cancels,
  casterSheet,
  SECOND_CASTER,
  says,
} from "./cancelled-battle-action.test-support.ts";
import { battleOf } from "./damage-reaction-battle.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  FIGHTER,
  hitPointsOf,
  type Json,
  offeredCommands,
  OGRE,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";
import { stateOf } from "./open-battle.test-support.ts";

const RAKSHASA = "rakshasa";
const CHARACTER = "character:javelin-thrower";
const JAVELIN = equipmentItemIdForTest(
  "main",
  "weapon_javelin",
  "magic_item_javelin_of_lightning",
);
const BOLT = `Throw ${JAVELIN} as a bolt.`;
const SPENT_STAB = "Take the Attack action with Javelin (magic, bolt spent).";
const SPENT_LIGHTNING_STAB =
  "Take the Attack action with Javelin (magic, bolt spent, lightning).";
const OGRE_HIT_POINTS = 68;
const STRENGTH_MODIFIER = 4;

/** A Fighter 5 with a Javelin of Lightning in hand, who acts first. */
function thrower(javelins = 1) {
  const build = levelFiveLegalFighterBuild();
  return characterSheet({
    characterIdText: CHARACTER,
    combatantId: combatantId(FIGHTER),
    initiative: 20,
    build: {
      ...build,
      equipment: {
        ...build.equipment,
        owned: [ownedWeapon(JAVELIN, javelins)],
        loadout: { weapon: { itemId: JAVELIN, grip: "one_handed" } },
      },
    },
  });
}

const javelinAnd = (
  monsterId: typeof OGRE | typeof RAKSHASA,
  javelins?: number,
) =>
  battleOf({
    battleIdText: "battle:javelin",
    characters: [thrower(javelins)],
    monsters: [
      monsterBattleInput(
        combatantId(monsterId),
        1,
        srdStatBlock(statBlockId(`stat_block_${monsterId}`)),
      ),
    ],
  });

/** The thrower, and a Warlock 5 who knows Hellish Rebuke. */
const javelinAndWarlock = () =>
  battleOf({
    battleIdText: "battle:javelin",
    characters: [thrower(), casterSheet("class_warlock", SECOND_CASTER, 1)],
    monsters: [],
  });

const InspectedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      detail: Schema.Struct({
        build: Schema.Struct({ equipment: JsonSchema }),
      }),
    }),
  }),
});

const lineTo = (...affectedTargetIds: readonly string[]) => ({
  originAnchorId: FIGHTER,
  affectedTargetIds,
});

const bolts = ({ summary }: { readonly summary: string }) => summary === BOLT;

const accepted = async (table: Table, name: string, args: Json) => {
  const response = await table.call(name, args);
  expect(response.refused, response.text).toBe(false);
  return response;
};

/** The equipment on the thrower's sheet, once its battle is over. */
const equipmentOf = async (table: Table) =>
  Schema.decodeUnknownSync(InspectedSchema)(
    (
      await accepted(table, "inspect_character_session", {
        characterId: CHARACTER,
      })
    ).json,
  ).operation.result.detail.build.equipment;

const usesSpent = async (table: Table) =>
  (await equipmentOf(table)).weaponDawnUses;

test.each(SURFACES)(
  "%s: a javelin becomes a bolt once, and deals Lightning damage after it",
  async (surface) => {
    await Table.play(surface, javelinAnd(OGRE), async (table) => {
      const taken = (wanted: string, ...answers: Parameters<Table["act"]>[1]) =>
        table.act(({ summary }) => summary === wanted, answers);
      const offered = async () =>
        (await table.acts()).map(({ summary }) => summary);

      const boltQuestions: Json[] = [];
      const afterBolt = await taken(
        BOLT,
        noting(boltQuestions),
        failsSave(OGRE, lineTo(OGRE)),
        rollsSpellDamage(1, 2, 3, 4),
      );
      expect(boltQuestions).toMatchObject([
        {
          ability: "dex",
          dc: { kind: "fixed", dc: 13 },
          areaInput: { lineToTarget: { targetRangeFeet: 120, widthFeet: 5 } },
        },
        { label: "Thrown weapon bolt damage (4d6 lightning)" },
      ]);
      expect(hitPointsOf(afterBolt, OGRE)).toBe(OGRE_HIT_POINTS - 10);

      // The javelin is back in hand for a level 5 Fighter's other attack.
      const afterwards = await offered();
      expect(afterwards).toEqual(
        expect.arrayContaining([SPENT_STAB, SPENT_LIGHTNING_STAB]),
      );
      expect(afterwards).not.toContain(BOLT);
      const stabQuestions: Json[] = [];
      const afterStab = await taken(
        SPENT_LIGHTNING_STAB,
        noting(stabQuestions),
        attacksFrom(OGRE, 5),
        hits,
        declines,
        rollsTwos,
      );
      expect(stabQuestions).toContainEqual(
        expect.objectContaining({
          label: "weapon_javelin damage (1d6+4-lightning)",
        }),
      );
      expect(hitPointsOf(afterStab, OGRE)).toBe(
        OGRE_HIT_POINTS - 10 - 2 - STRENGTH_MODIFIER,
      );

      await accepted(table, "end_battle", {});
      expect(await equipmentOf(table)).toMatchObject({
        owned: [{ itemId: JAVELIN, quantity: 1 }],
        weaponDawnUses: [{ itemId: JAVELIN, spentCopies: 1 }],
      });

      // No dawn has passed when the next battle starts from that sheet.
      await accepted(table, "start_battle", {
        battleId: "battle:before-dawn",
        initiativeMode: "direct",
        companionAdmissions: [],
        initialCombatants: [
          {
            kind: "characterSession",
            characterId: CHARACTER,
            combatantId: FIGHTER,
            ammunitionStocks: [],
            initiative: 20,
          },
          {
            kind: "statBlock",
            statBlockId: "stat_block_ogre",
            combatantId: OGRE,
            ammunitionStocks: [],
            initiative: 1,
            admissionSource: { kind: "encounterParticipant" },
          },
        ],
      });
      const beforeDawn = await offered();
      expect(beforeDawn).toContain(SPENT_LIGHTNING_STAB);
      expect(beforeDawn).not.toContain(BOLT);
      await table.goesOn();
    });
  },
  SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
);

test.each(SURFACES)(
  "%s: a javelin whose bolt is spent is told apart from one that has it",
  async (surface) => {
    await Table.play(surface, javelinAnd(OGRE, 2), async (table) => {
      const offered = async () => {
        const acts = (await table.acts()).map(({ summary }) => summary);
        expect(new Set(acts).size).toBe(acts.length);
        return acts;
      };
      const SECOND_BOLT = `Throw ${JAVELIN}#2 as a bolt.`;
      expect(await offered()).toEqual(
        expect.arrayContaining([BOLT, SECOND_BOLT]),
      );
      await table.act(bolts, [
        failsSave(OGRE, lineTo(OGRE)),
        rollsSpellDamage(1, 2, 3, 4),
      ]);
      const after = await offered();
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
    });
  },
  SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
);

// .references/srd-5.2.1/spells.md, "Hellish Rebuke": "Reaction, which you take
// in response to taking damage from a creature that you can see within 60 feet
// of yourself".
test.each(SURFACES)(
  "%s: a Warlock the bolt hits is asked about, and answers with Hellish Rebuke",
  async (surface) => {
    await Table.play(surface, javelinAndWarlock(), async (table) => {
      const saves = failsSave(SECOND_CASTER, lineTo(SECOND_CASTER));
      const offered = await table.act(bolts, [
        (hole) => {
          const fill = saves(hole);
          return fill && { ...fill, spatialFacts: reportsAsAsked(hole) };
        },
        rollsSpellDamage(1, 2, 3, 4),
      ]);
      expect(offeredCommands(offered)).toContain("castTriggeredReactionSpell");
      const before = Number(hitPointsOf(offered, FIGHTER));

      // The Warlock casts it at level 3, for 4d10.
      const rebuked = await table.react(offered, "castTriggeredReactionSpell", [
        failsSave(FIGHTER),
        rollsSpellDamage(1, 2, 3, 4),
      ]);
      expect(hitPointsOf(rebuked, FIGHTER)).toBe(before - 10);
      expect((await table.acts()).filter(bolts)).toEqual([]);
      await table.goesOn();
      expect(await usesSpent(table)).toMatchObject([{ spentCopies: 1 }]);
    });
  },
  SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
);

// Greater Magic Resistance (.references/srd-5.2.1/monsters-a-z.md, "Rakshasa"):
// it "automatically succeeds on saving throws against spells and other magical
// effects".
test.each(SURFACES)(
  "%s: a Rakshasa in the Line succeeds without a roll",
  async (surface) => {
    await Table.play(surface, javelinAnd(RAKSHASA), async (table) => {
      const questions: Json[] = [];
      const before = hitPointsOf(
        await table.played("discover_battle_acts", {}),
        RAKSHASA,
      );
      const thrown = await table.act(bolts, [
        noting(questions),
        says("savingThrowOutcome", {
          area: lineTo(RAKSHASA),
          outcomes: [
            { targetId: RAKSHASA, succeeded: true, withoutRoll: true },
          ],
        }),
        rollsSpellDamage(1, 2, 3, 4),
      ]);
      expect(questions[0]).toMatchObject({
        targetAutomaticSuccesses: [RAKSHASA],
      });
      expect(hitPointsOf(thrown, RAKSHASA)).toBe(Number(before) - 5);
      await table.goesOn();
    });
  },
  SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
);

const outcome = (targetId: string) => ({
  targetId,
  succeeded: false,
  withoutRoll: true,
});
const saved = (area: Json, ...outcomes: readonly Json[]) =>
  says("savingThrowOutcome", { area, outcomes });
const rightSave = saved(lineTo(OGRE), outcome(OGRE));

const NEEDS_LINE = "A bolt needs the creatures in the Line";
const NEEDS_CREATURE = "A bolt is thrown at a creature";
const ONCE_FROM_LIST = "Name each creature in the area once";
const EACH_SAVES = "Every creature in the area makes one saving throw";
/** Answers that no Line gives, and why each is refused. */
const WRONG_SAVES: readonly (readonly [wrong: Answer, reason: string])[] = [
  [saved({ ...lineTo(OGRE), originAnchorId: OGRE }, outcome(OGRE)), NEEDS_LINE],
  [saved(lineTo()), NEEDS_CREATURE],
  [saved(lineTo(), outcome(OGRE)), NEEDS_CREATURE],
  [
    saved(lineTo(OGRE, FIGHTER), outcome(OGRE), outcome(FIGHTER)),
    ONCE_FROM_LIST,
  ],
  [saved(lineTo("nobody"), outcome("nobody")), ONCE_FROM_LIST],
  [saved(lineTo(OGRE, OGRE), outcome(OGRE)), ONCE_FROM_LIST],
  [saved(lineTo(OGRE)), EACH_SAVES],
];
/** Three dice, and a face that no d6 has. */
const WRONG_DICE = [rollsSpellDamage(1, 2, 3), rollsSpellDamage(1, 2, 3, 7)];

test.each(SURFACES)(
  "%s: no wrong answer to the bolt's questions is taken, or holds up the battle, also after the game was saved",
  async (surface) => {
    await Table.playSaved(surface, javelinAnd(OGRE), async (table) => {
      const untouched = await stateOf(table);
      for (const [wrong, reason] of WRONG_SAVES) {
        await expect(table.act(bolts, [wrong])).rejects.toThrow(reason);
        await cancels(table, untouched);
      }

      // The saves are rolled, so the act can't be cancelled after them.
      await expect(table.act(bolts, [rightSave])).rejects.toThrow(
        "Nobody answers",
      );
      await table.reopen();
      const open = await table.played("read_battle_state", {});
      for (const wrong of WRONG_DICE)
        await expect(table.settle(open, [wrong])).rejects.toThrow("filled di");
      expect(await cancellationOf(table)).not.toMatchObject({
        kind: "available",
      });
      const thrown = await table.settle(open, [rollsSpellDamage(1, 2, 3, 4)]);
      expect(hitPointsOf(thrown, OGRE)).toBe(OGRE_HIT_POINTS - 10);
      await table.goesOn();
      expect(await usesSpent(table)).toMatchObject([{ spentCopies: 1 }]);
    });
  },
  SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
);
