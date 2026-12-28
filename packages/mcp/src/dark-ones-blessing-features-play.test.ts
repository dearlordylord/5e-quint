// .references/srd-5.2.1/classes.md:9747 (Dark One's Blessing): "When you reduce
// an enemy to 0 Hit Points, you gain Temporary Hit Points equal to your Charisma
// modifier plus your Warlock level (minimum of 1 Temporary Hit Point). You also
// gain this benefit if someone else reduces an enemy within 10 feet of you to 0
// Hit Points."
// Here a feature's saving throw drops the enemies: a Dragonborn's Breath Weapon,
// a Land Druid's Land's Aid, or a Cleric's Sear Undead.
import { combatantId } from "@dnd/battle-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { inSphere, saves } from "./area-feature-answers.test-support.ts";
import { dragonbornFighter } from "./attack-sequence-battle.test-support.ts";
import {
  casterSheet,
  SECOND_CASTER,
} from "./cancelled-battle-action.test-support.ts";
import {
  battleOf,
  withHitPoints,
} from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  CASTER,
  DRAGONBORN,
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
  rollsFor,
} from "./lowering-dice-play.test-support.ts";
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

/** The Warlock keeps the better of its old and new Temporary Hit Points. */
const choosesTemporaryHitPoints =
  (value: "keepExisting" | "replaceWithGranted"): Answer =>
  (hole) =>
    hole.kind === "temporaryHitPointChoice" ? { value } : undefined;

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

    it.each(FEATURES)(
      "$feature drops two enemies near the Warlock, who keeps its Temporary Hit Points",
      async ({ feature, battle, answers }) => {
        await Table.play(surface, battle(), async (table) => {
          await table.act(casts(feature), [
            ...answers(bothFail),
            isNearbyEnemy(FIRST, true),
            isNearbyEnemy(SECOND, true),
            choosesTemporaryHitPoints("keepExisting"),
          ]);
          expect(await temporaryHitPointsOf(table, SECOND_CASTER)).toBe(
            BLESSING,
          );
          await table.goesOn();
        });
      },
    );

    it.each(FEATURES)(
      "$feature refuses wrong answers, and the battle goes on",
      async ({ feature, battle, answers }) => {
        await Table.play(surface, battle(), async (table) => {
          await actsUpTo(table, casts(feature), answers(bothFail));
          const { kind, holeId } = await openQuestion(table);
          expect(kind).toBe("damageRelationshipDecisions");
          for (const wrong of [
            [],
            [{ questionId: "another question", answer: true }],
          ]) {
            const { json } = await table.tries({
              kind,
              holeId,
              answers: wrong,
            });
            expect(JSON.stringify(json)).toContain("Damage");
            expect((await openQuestion(table)).holeId).toBe(holeId);
          }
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
