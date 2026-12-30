// .references/srd-5.2.1/classes.md:9747 (Dark One's Blessing): "When you reduce
// an enemy to 0 Hit Points, you gain Temporary Hit Points equal to your Charisma
// modifier plus your Warlock level (minimum of 1 Temporary Hit Point). You also
// gain this benefit if someone else reduces an enemy within 10 feet of you to 0
// Hit Points."
// Here a feature's saving throw drops the enemies: a Dragonborn's Breath Weapon,
// a Land Druid's Land's Aid, or a Cleric's Sear Undead.
import { combatantId } from "@dnd/battle-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { ranger } from "../../character-battle-runtime/src/ranger-hunter-sdk.test-support.ts";
import {
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { inSphere, saves } from "./area-feature-answers.test-support.ts";
import { alsoHurts } from "./attack-facts-answers.test-support.ts";
import { dragonbornFighter } from "./attack-sequence-battle.test-support.ts";
import {
  casterSheet,
  SECOND_CASTER,
} from "./cancelled-battle-action.test-support.ts";
import { conditionsOf } from "./chosen-target-battle.test-support.ts";
import {
  battleOf,
  ogre,
  withHitPoints,
  withTemporaryHitPoints,
} from "./damage-reaction-battle.test-support.ts";
import {
  castsAt,
  failsSave,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  CASTER,
  DRAGONBORN,
  OGRE,
  type Json,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import {
  actsUpTo,
  answersRest,
  cannotCancel,
  openQuestion,
  refusal,
  rollsFor,
} from "./lowering-dice-play.test-support.ts";
import { charms } from "./spell-target-answers.test-support.ts";
import { temporaryHitPointsOf } from "./temporary-hit-points.test-support.ts";

/** Charisma modifier 1 (a score of 12) and Warlock level 5. */
const BLESSING = 6;
const FIRST = "first-enemy";
const SECOND = "second-enemy";

/** Whoever uses the feature, a Fiend Warlock 5, and two of these monsters. */
const warlockAndTwo = (
  user: ReturnType<typeof characterSheet>,
  monster: "rat" | "skeleton",
) =>
  battleOf({
    battleIdText: "battle:blessing-features",
    characters: [user, casterSheet("class_warlock", SECOND_CASTER, 10)],
    monsters: [FIRST, SECOND].map((id, index) =>
      monsterBattleInput(
        combatantId(id),
        5 - index,
        srdStatBlock(statBlockId(`stat_block_${monster}`)),
      ),
    ),
  });

const dragonborn = () =>
  characterSheet({
    characterIdText: "character:dragonborn",
    combatantId: combatantId(DRAGONBORN),
    build: dragonbornFighter(),
    initiative: 20,
    unitLibrary,
  });

/** A Dragonborn Hunter 11, a Fiend Warlock 5, an Ogre and a Rat. */
const dragonbornHunter = () =>
  battleOf({
    battleIdText: "battle:blessing-mark",
    characters: [
      ranger("escape_the_horde", 11, 0, unitId("species_dragonborn")),
      casterSheet("class_warlock", SECOND_CASTER, 10),
    ],
    monsters: [
      ogre(OGRE, 5),
      monsterBattleInput(
        combatantId(FIRST),
        4,
        srdStatBlock(statBlockId("stat_block_rat")),
      ),
    ],
  });

/** A Dragonborn Fighter 5, then a Fiend Warlock 5 and a Druid 5. */
const dragonbornWarlockAndDruid = () =>
  battleOf({
    battleIdText: "battle:breath-on-charmed",
    characters: [
      dragonborn(),
      casterSheet("class_warlock", SECOND_CASTER, 10),
      casterSheet("class_druid", CASTER, 5),
    ],
    monsters: [],
  });
const FEATURES = [
  {
    feature: "Breath Weapon",
    battle: () => warlockAndTwo(dragonborn(), "rat"),
    answers: (outcomes: Readonly<Record<string, boolean>>) => [
      saves(outcomes),
      rollsFor("Area damage replacement (2d10)", [5, 5]),
    ],
  },
  {
    feature: "Land's Aid",
    battle: () => warlockAndTwo(casterSheet("class_druid", CASTER, 20), "rat"),
    answers: (outcomes: Readonly<Record<string, boolean>>) => [
      inSphere(FIRST, SECOND, SECOND_CASTER),
      saves(outcomes),
      rollsFor("Magic Action damage (2d6)", [3, 3]),
      (hole: Json) =>
        hole.kind === "targetChoice" ? { value: SECOND_CASTER } : undefined,
      rollsFor("Magic Action healing (2d6)", [1, 1]),
    ],
  },
  {
    feature: "Turn Undead",
    battle: () => {
      const cleric = casterSheet("class_cleric", CASTER, 20);
      const healthy = warlockAndTwo(cleric, "skeleton");
      return withHitPoints(withHitPoints(healthy, FIRST, 5), SECOND, 5);
    },
    answers: (outcomes: Readonly<Record<string, boolean>>) => [
      saves(outcomes),
      (hole: Json) =>
        hole.kind === "unitFeatureDecision" ? { value: "use" } : undefined,
      rollsFor("Failed-save radiant damage (1d8)", [5]),
    ],
  },
] as const;

const DropSchema = Schema.Struct({
  kind: Schema.Literal("damageRelationshipDecisions"),
  questions: Schema.Tuple([
    Schema.Struct({
      kind: Schema.Literal("enemyZeroHitPointTemporaryHitPoints"),
      questionId: Schema.String,
      beneficiaryId: Schema.Literal(SECOND_CASTER),
      targetId: Schema.String,
      targetWithinFeetOfBeneficiary: Schema.Literal(10),
    }),
  ]),
});
/** Whether this dropped creature is an enemy near the Warlock. */
const isNearbyEnemy =
  (targetId: string, answer: boolean): Answer =>
  (hole) => {
    if (!Schema.is(DropSchema)(hole)) return undefined;
    const [question] = hole.questions;
    return question.targetId === targetId
      ? { answers: [{ questionId: question.questionId, answer }] }
      : undefined;
  };

const choosesTemporaryHitPoints =
  (value: "keepExisting" | "replaceWithGranted"): Answer =>
  (hole) =>
    hole.kind === "temporaryHitPointChoice" ? { value } : undefined;

const CharmSchema = Schema.Struct({
  kind: Schema.Literal("damageRelationshipDecisions"),
  questions: Schema.Tuple([
    Schema.Struct({
      kind: Schema.Literal("targetDamagedByCasterOrAlly"),
      questionId: Schema.String,
    }),
  ]),
});
/** The damage comes from the side of the creature that cast the charm. */
const breaksCharm: Answer = (hole) =>
  Schema.is(CharmSchema)(hole)
    ? {
        answers: [{ questionId: hole.questions[0].questionId, answer: true }],
      }
    : undefined;

const bothFail = { [FIRST]: false, [SECOND]: false };

describe.each(SURFACES)(
  "Dark One's Blessing after a feature on the %s surface",
  (surface) => {
    it.each(FEATURES)(
      "$feature drops one enemy near the Warlock and one far from it",
      async ({ feature, battle, answers }) => {
        await Table.play(surface, battle(), async (table) => {
          const dropped = await table.act(casts(feature), [
            ...answers(bothFail),
            isNearbyEnemy(FIRST, true),
            isNearbyEnemy(SECOND, false),
          ]);
          expect(dropped.operation.result.result?.tag).toBe("resolved");
          expect(hitPointsOf(dropped, FIRST)).toBe(0);
          expect(hitPointsOf(dropped, SECOND)).toBe(0);
          expect(await temporaryHitPointsOf(table, SECOND_CASTER)).toBe(
            BLESSING,
          );
          await table.goesOn();
        });
      },
    );

    // playing-the-game.md:1263: "If you have Temporary Hit Points and receive
    // more of them, you decide whether to keep the ones you have or to gain the
    // new ones."
    describe.each([
      { choice: "keepExisting", kept: 3 },
      { choice: "replaceWithGranted", kept: BLESSING },
    ] as const)("to a Warlock who has 3 and $choice", ({ choice, kept }) => {
      it.each(FEATURES)(
        "$feature drops two enemies nearby",
        async ({ feature, battle, answers }) => {
          const wounded = withTemporaryHitPoints(battle(), SECOND_CASTER, 3);
          await Table.play(surface, wounded, async (table) => {
            await table.act(casts(feature), [
              ...answers(bothFail),
              isNearbyEnemy(FIRST, true),
              isNearbyEnemy(SECOND, true),
              choosesTemporaryHitPoints(choice),
            ]);
            expect(await temporaryHitPointsOf(table, SECOND_CASTER)).toBe(kept);
            await table.goesOn();
          });
        },
      );
    });

    it.each(FEATURES)(
      "$feature refuses wrong answers, and the battle goes on",
      async ({ feature, battle, answers }) => {
        await Table.play(surface, battle(), async (table) => {
          await actsUpTo(table, casts(feature), answers(bothFail));
          expect((await openQuestion(table)).kind).toBe(
            "damageRelationshipDecisions",
          );
          expect(
            await refusal(table, {
              answers: [{ questionId: "another question", answer: true }],
            }),
          ).toBe(
            "Damage relationship decisions must answer every emitted question exactly once.",
          );
          await cannotCancel(table);
          await answersRest(table, [
            isNearbyEnemy(FIRST, false),
            isNearbyEnemy(SECOND, false),
          ]);
          expect(await temporaryHitPointsOf(table, SECOND_CASTER)).toBe(0);
          await table.goesOn();
        });
      },
    );

    // classes.md:6835 (Superior Hunter's Prey): "you can also deal that spell's
    // extra damage to a different creature that you can see within 30 feet of
    // the first creature."
    it("Breath Weapon's mark drops an enemy that the breath doesn't reach", async () => {
      await Table.play(surface, dragonbornHunter(), async (table) => {
        await table.act(casts("Hunter's Mark"), [castsAt(OGRE)]);
        const dropped = await table.act(casts("Breath Weapon"), [
          saves({ [OGRE]: false }),
          rollsFor("Area damage replacement (3d10)", [5, 5, 5]),
          (hole) =>
            hole.label === "Deal the mark’s extra damage to another creature?"
              ? { value: "use" }
              : undefined,
          alsoHurts(FIRST, 30),
          rollsSpellDamage(6),
          isNearbyEnemy(FIRST, true),
        ]);
        expect(hitPointsOf(dropped, FIRST)).toBe(0);
        expect(await temporaryHitPointsOf(table, SECOND_CASTER)).toBe(BLESSING);
        await table.goesOn();
      });
    });

    // spells.md:951 (Charm Person): "The target has the Charmed condition until
    // the spell ends or until you or your allies damage it."
    it("Breath Weapon ends the Charm Person of the Dragonborn's ally", async () => {
      await Table.play(surface, dragonbornWarlockAndDruid(), async (table) => {
        await table.endTurn();
        await table.act(casts("Charm Person"), [
          charms(CASTER),
          failsSave(CASTER),
        ]);
        expect(await conditionsOf(table, CASTER)).toContain("charmed");
        await table.endTurn();
        await table.endTurn();
        await table.act(casts("Breath Weapon"), [
          saves({ [CASTER]: false }),
          rollsFor("Area damage replacement (2d10)", [5, 5]),
          breaksCharm,
        ]);
        expect(await conditionsOf(table, CASTER)).toEqual([]);
        await table.goesOn();
      });
    });

    it("Breath Weapon's question opens again from the saved game", async () => {
      const [{ battle, feature, answers }] = FEATURES;
      await Table.playSaved(surface, battle(), async (table) => {
        await actsUpTo(table, casts(feature), answers(bothFail));
        await table.reopen();
        await answersRest(table, [
          isNearbyEnemy(FIRST, true),
          isNearbyEnemy(SECOND, false),
        ]);
        expect(await temporaryHitPointsOf(table, SECOND_CASTER)).toBe(BLESSING);
        await table.goesOn();
      });
    });
  },
);
