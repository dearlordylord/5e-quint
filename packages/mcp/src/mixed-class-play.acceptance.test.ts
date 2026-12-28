// SRD 5.2.1 character-creation.md "Multiclassing": characters with levels in
// two classes, played through the MCP tools from their creation to the end of
// a battle or the changed sheet.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { SHARED_HOST_TEST_TIMEOUT_MILLISECONDS } from "../../../scripts/shared-host-test-policy.mjs";
import {
  CHARACTER,
  playCharacters,
  shownArmorClass,
  type Player,
} from "./character-play.test-support.ts";
import { attacksFrom, rolls } from "./damage-reaction-answers.test-support.ts";
import {
  hitPointsOf,
  SURFACES,
  type Answer,
  type Json,
} from "./damage-reaction-table.test-support.ts";

const levels = (className: string, count: number) =>
  Array.from({ length: count }, () => `class_${className}`);

const RefusedStartSchema = Schema.Struct({
  details: Schema.Struct({
    issues: Schema.Tuple([Schema.Struct({ message: Schema.String })]),
  }),
});
/** The Armor Class formulas that a refused start_battle names. */
function formulasToChoose(refusal: Json) {
  const [{ message }] =
    Schema.decodeUnknownSync(RefusedStartSchema)(refusal).details.issues;
  const [, shieldUse, formulas] =
    /(with|without) a Shield; choose one of: (.*)\.$/u.exec(message) ?? [];
  return { shieldUse, formulas: formulas?.split(", ") };
}

const armorClassChoice = (formulas: {
  readonly shielded: string;
  readonly unshielded: string;
}) => ({
  armorClassBaseChoices: {
    kind: "byShieldUse",
    shielded: { kind: "class_feature", unitId: formulas.shielded },
    unshielded: { kind: "class_feature", unitId: formulas.unshielded },
  },
});

const rollsGreatclub: Answer = ({ kind }) =>
  kind === "rolledDice" ? { value: [{ results: [7, 8] }] } : undefined;

const DetailSchema = Schema.Struct({
  detail: Schema.Struct({
    build: Schema.Struct({ features: Schema.Array(Schema.Unknown) }),
    sheetProjection: Schema.Struct({
      resources: Schema.Array(Schema.Unknown),
    }),
  }),
});
const inspected = async (player: Player, characterId: string) =>
  Schema.decodeUnknownSync(DetailSchema)(
    await player.call("inspect_character_session", { characterId }),
  ).detail;

describe.each(SURFACES)("a mixed class on the %s surface", (surface) => {
  it(
    "fights as a Barbarian / Monk with the Armor Class it is asked for, and spends both classes' uses",
    () =>
      playCharacters(surface, async (player) => {
        const characterId = await player.create({
          draftId: "draft:barbarian-monk",
          classPath: [...levels("barbarian", 2), ...levels("monk", 3)],
          abilityScores: {
            str: 13,
            dex: 15,
            con: 10,
            int: 8,
            wis: 14,
            cha: 12,
          },
          answers: {
            "draft.background": ["background_soldier"],
            background_ability_score_increase: ["two_and_one:dex:con"],
          },
        });

        const wrongChoices = [
          undefined,
          {
            shielded: "barbarian_unarmored_defense",
            unshielded: "not_a_formula",
          },
          {
            shielded: "barbarian_unarmored_defense",
            unshielded: "sorcerer_draconic_resilience",
          },
        ];
        for (const wrong of wrongChoices) {
          const refused = await player.startBattle(
            characterId,
            wrong === undefined ? {} : armorClassChoice(wrong),
          );
          expect(refused.refused).toBe(true);
          expect(formulasToChoose(refused.result)).toEqual({
            shieldUse: "without",
            formulas: [
              "default_unarmored",
              "barbarian_unarmored_defense",
              "monk_unarmored_defense",
            ],
          });
        }
        const started = await player.startBattle(
          characterId,
          armorClassChoice({
            shielded: "barbarian_unarmored_defense",
            unshielded: "monk_unarmored_defense",
          }),
        );
        // Monk Unarmored Defense: 10 + Dexterity 17's 3 + Wisdom 14's 2.
        expect(shownArmorClass(started.result)).toBe(15);

        const { table } = player;
        const takes = (name: string) =>
          table.act(({ label }) => label === name, []);
        const raging = await takes("Rage");
        await table.endTurn();
        const hit = await table.act(
          ({ summary }) => summary.includes("Greatclub"),
          [attacksFrom(CHARACTER, 5), rolls(15)],
        );
        // Greatclub's 7 + 8 + 4, less Deflect Attacks' 1 + Dexterity's 3 + the 3
        // Monk levels, and then half of it for the Rage's Resistance.
        const deflected = await table.reduces(
          hit,
          "attackDamageReduction",
          CHARACTER,
          [1],
          [rollsGreatclub],
        );
        expect(hitPointsOf(deflected, CHARACTER)).toBe(
          (hitPointsOf(raging, CHARACTER) ?? 0) - 6,
        );
        await table.endTurn();
        await takes("Monk's Focus: Disengage and Dodge");
        // Not extended, the Rage ends with this turn, and the battle can end.
        await table.goesOn();

        const { resources } = (await inspected(player, characterId))
          .sheetProjection;
        expect(resources).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ unitId: "barbarian_rage", expended: 1 }),
            expect.objectContaining({
              unitId: "monk_monks_focus",
              expended: 1,
            }),
          ]),
        );
      }),
    SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
  );

  it(
    "doesn't offer a Paladin 2 the Fighting Style that its Fighter level took, at creation or at a level gain",
    () =>
      playCharacters(surface, async (player) => {
        const plan = {
          abilityScores: {
            str: 15,
            dex: 10,
            con: 13,
            int: 8,
            wis: 12,
            cha: 14,
          },
          answers: {
            "draft.background": ["background_soldier"],
            background_ability_score_increase: ["two_and_one:str:con"],
            "fighter_fighting_style:c:class_feature_feat_choice": ["defense"],
          },
        };
        const otherStyles = [
          "feat_archery",
          "feat_great_weapon_fighting",
          "feat_two_weapon_fighting",
        ];
        await player.create({
          ...plan,
          draftId: "draft:fighter-paladin-created",
          classPath: [...levels("fighter", 1), ...levels("paladin", 2)],
        });
        expect(
          player.offered("paladin_fighting_style:c:class_feature_feat_choice"),
        ).toEqual(otherStyles);

        const characterId = await player.create({
          ...plan,
          draftId: "draft:fighter-paladin-advanced",
          classPath: [...levels("fighter", 1), ...levels("paladin", 1)],
        });
        const level = {
          characterId,
          levelGain: {
            tag: "classLevelGainWithListPreparedSpellcasting",
            classUnitId: "class_paladin",
            hitPointRule: { tag: "fixedHigherLevelGain" },
            preparedSpellcasting: { gainedPreparedSpells: ["cure_wounds"] },
          },
        };
        await player.gainLevel({ ...level, answers: {} }, (open, earlier) =>
          player.answersWrongly(level, open, earlier),
        );
        expect(player.offered("paladin_fighting_style:feat")).toEqual(
          otherStyles,
        );
        expect((await inspected(player, characterId)).build.features).toEqual(
          expect.arrayContaining([
            {
              kind: "selectedClassChoice",
              unitId: "defense",
              selectedFromUnitId: "fighter_fighting_style",
            },
            {
              kind: "selectedClassChoice",
              unitId: "feat_archery",
              selectedFromUnitId: "paladin_fighting_style",
            },
          ]),
        );
      }),
    SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
  );

  it(
    "offers a Ranger 13 an Epic Boon with Fighter level 6, created or gained, and none with Fighter level 4",
    () =>
      playCharacters(surface, async (player) => {
        const boon = "feat_boon_of_combat_prowess";
        const plan = {
          abilityScores: {
            str: 13,
            dex: 14,
            con: 12,
            int: 8,
            wis: 15,
            cha: 10,
          },
          answers: {
            "draft.background": ["background_soldier"],
            "fighter_ability_score_improvement_l4:c:class_feature_ability_score_increase_choice":
              ["ability_score:dex:+2:max20"],
            "ranger_ability_score_improvement_l4:c:class_feature_ability_score_increase_choice":
              ["ability_score:dex:+2:max20"],
          },
        };
        const asi = "fighter_ability_score_improvement_l4";
        const created = await player.create({
          ...plan,
          draftId: "draft:ranger-fighter-created",
          classPath: [...levels("ranger", 13), ...levels("fighter", 6)],
          answers: {
            ...plan.answers,
            [`${asi}:c:class_feature_feat_choice:g:6`]: [boon],
          },
        });
        const characterId = await player.create({
          ...plan,
          draftId: "draft:ranger-fighter-advanced",
          classPath: [...levels("ranger", 13), ...levels("fighter", 5)],
        });
        expect(
          player.offered(`${asi}:c:class_feature_feat_choice`),
        ).not.toContain(boon);
        const level = {
          characterId,
          levelGain: {
            tag: "classLevelGain",
            classUnitId: "class_fighter",
            hitPointRule: { tag: "fixedHigherLevelGain" },
          },
        };
        const answered = await player.gainLevel(
          { ...level, answers: { [`${asi}:feat`]: [boon] } },
          (open, earlier) => player.answersWrongly(level, open, earlier),
        );
        // SRD 5.2.1 feats.md, Boon of Combat Prowess: "Increase one ability
        // score of your choice by 1, to a maximum of 30."
        expect(answered).toEqual([
          {
            kind: "feat",
            featureUnitId: asi,
            grantLevel: 6,
            selectedFeatUnitId: boon,
            abilityScoreIncreaseOptionId: "ability_score:str:+1:max30",
          },
        ]);
        for (const ranger of [created, characterId]) {
          expect(
            (await inspected(player, ranger)).build.features,
          ).toContainEqual({
            kind: "selectedClassChoice",
            unitId: boon,
            selectedFromUnitId: asi,
            selectedFromGrantLevel: 6,
          });
        }
      }),
    SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
  );
});
