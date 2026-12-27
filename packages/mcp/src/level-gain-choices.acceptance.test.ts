// SRD 5.2.1 classes.md, Paladin and Ranger "Level 2: Fighting Style", and
// character-creation.md "Multiclassing": each level is gained through the MCP
// tools, answering only the choices that they list.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { SHARED_HOST_TEST_TIMEOUT_MILLISECONDS } from "../../../scripts/shared-host-test-policy.mjs";
import {
  CHARACTER,
  gainedChoice,
  playCharacters,
  shownArmorClass,
  wrongAnswers,
  type Answers,
  type Player,
} from "./character-play.test-support.ts";
import {
  attacksFrom,
  rolls,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  hitPointsOf,
  offeredCommands,
  SURFACES,
  type Json,
} from "./damage-reaction-table.test-support.ts";
import type { Surface } from "./surface-connection.test-support.ts";

type StyledClass = "paladin" | "ranger";

const SheetSchema = Schema.Struct({
  detail: Schema.Struct({
    build: Schema.Record(Schema.String, Schema.Unknown),
  }),
});

/** A character created at level 1 with the tools, ready for its next level. */
async function levelOne(
  player: Player,
  className: StyledClass,
  answers: Answers,
) {
  const characterId = await player.create({
    draftId: `draft:level-gain-${className}`,
    classPath: [`class_${className}`],
    abilityScores: { str: 13, dex: 14, con: 10, int: 8, wis: 12, cha: 15 },
    answers: {
      "draft.background": ["background_soldier"],
      background_ability_score_increase: ["one_each"],
      class_equipment_choice: ["option_b"],
      class_prepared_spell_choices: ["cure_wounds", "detect_magic"],
      "class_paladin:c:equipment_purchase": ["armor_chain_mail"],
      ...answers,
    },
  });
  return {
    ...player,
    characterId,
    gain: (levelGain: Json, answers: Answers = {}) =>
      player.gainLevel({ characterId, levelGain, answers }),
    async build() {
      const inspected = await player.call("inspect_character_session", {
        characterId,
      });
      return Schema.decodeUnknownSync(SheetSchema)(inspected).detail.build;
    },
  };
}
const playLevelOne = (
  surface: Surface,
  className: StyledClass,
  game: (character: Awaited<ReturnType<typeof levelOne>>) => Promise<void>,
  answers: Answers = {},
) =>
  playCharacters(surface, async (player) =>
    game(await levelOne(player, className, answers)),
  );
const FIXED_HIT_POINTS = { tag: "fixedHigherLevelGain" };

/** The level's gain with the spell that the refusal of a plain gain asks for. */
const levelTwo = (className: StyledClass) => ({
  tag: "classLevelGainWithListPreparedSpellcasting",
  classUnitId: `class_${className}`,
  hitPointRule: FIXED_HIT_POINTS,
  preparedSpellcasting: {
    gainedPreparedSpells: [className === "paladin" ? "bless" : "goodberry"],
  },
});

describe.each(SURFACES)("a level gained on the %s surface", (surface) => {
  it.each([
    ["paladin", "defense"],
    ["ranger", "feat_archery"],
  ] as const)(
    "gives a %s 2 the Fighting Style feat %s, picked from those listed",
    (className, feat) =>
      playLevelOne(surface, className, async (character) => {
        await expect(
          character.gain({
            tag: "classLevelGain",
            classUnitId: `class_${className}`,
            hitPointRule: FIXED_HIT_POINTS,
          }),
        ).rejects.toThrow(
          /^Prepared spells gained at \w+ level 2: 1\. preparedSpellcasting\.gainedPreparedSpells names 0\.$/u,
        );
        const choices = await character.gain(levelTwo(className), {
          [`${className}_fighting_style:feat`]: [feat],
        });
        expect(choices.slice(-2)).toEqual([
          {
            kind: "unitChoice",
            featureUnitId: `${className}_fighting_style`,
            choiceKey: `${className}_fighting_style`,
            optionIds: ["fighting_style_feat"],
          },
          {
            kind: "feat",
            featureUnitId: `${className}_fighting_style`,
            grantLevel: 2,
            selectedFeatUnitId: feat,
          },
        ]);
        expect((await character.build()).features).toContainEqual({
          kind: "selectedClassChoice",
          unitId: feat,
          selectedFromUnitId: `${className}_fighting_style`,
        });
      }),
    SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
  );

  it(
    "takes a Paladin 2's Defense into a battle, with Shield in the middle, up to its end",
    () =>
      playLevelOne(
        surface,
        "paladin",
        async (paladin) => {
          await paladin.gain(levelTwo("paladin"), {
            "paladin_fighting_style:feat": ["defense"],
          });
          const started = await paladin.startBattle(paladin.characterId);
          // Chain Mail's 16, and SRD 5.2.1 feats.md, Defense: "While you're
          // wearing Light, Medium, or Heavy armor, you gain a +1 bonus to Armor
          // Class."
          expect(shownArmorClass(started.result)).toBe(17);

          const { table } = paladin;
          await table.endTurn();
          const greatclub = (total: number) =>
            table.act(
              ({ summary }) => summary.includes("Greatclub"),
              [attacksFrom(CHARACTER, 5), rolls(total), rollsTwos],
            );
          const offered = await greatclub(21);
          expect(offeredCommands(offered)).toContain(
            "castTriggeredReactionSpell",
          );
          // SRD 5.2.1 spells.md, Shield: "Until the start of your next turn, you
          // have a +5 bonus to AC, including against the triggering attack". The
          // 21 hits an Armor Class of 16 + 5, and misses 17 + 5.
          const missed = await table.react(
            offered,
            "castTriggeredReactionSpell",
            [rollsTwos],
          );
          expect(hitPointsOf(missed, CHARACTER)).toBe(
            hitPointsOf(offered, CHARACTER),
          );
          await table.endTurn();
          await table.goesOn();
          expect((await paladin.build()).features).toContainEqual({
            kind: "selectedClassChoice",
            unitId: "defense",
            selectedFromUnitId: "paladin_fighting_style",
          });
        },
        {
          "draft.background": ["background_sage"],
          origin_feat_magic_initiate_level_one_spell_choice: ["shield"],
        },
      ),
    SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
  );

  it.each([
    ["paladin", "blessed_warrior", ["guidance", "sacred_flame"]],
    ["ranger", "druidic_warrior", ["guidance", "starry_wisp"]],
  ] as const)(
    "gives a %s 2 the cantrips of the %s it picks",
    (className, option, cantrips) =>
      playLevelOne(surface, className, async (character) => {
        await character.gain(levelTwo(className), {
          [`${className}_fighting_style:${className}_fighting_style`]: [option],
          class_cantrip_choices: cantrips,
        });
        expect((await character.build()).spellcasting).toMatchObject({
          sources: [{ sourceUnitId: `class_${className}`, cantrips }],
        });
      }),
    SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
  );

  it.each([
    ["ranger", "a feat", {}, { kind: "feat", grantLevel: 2 }],
    [
      "paladin",
      "cantrips",
      { "paladin_fighting_style:paladin_fighting_style": ["blessed_warrior"] },
      { choiceKey: "class_cantrip_choices" },
    ],
  ] as const)(
    "refuses a %s 2 with %s every wrong answer, lists the choice again, and takes the right one",
    (className, _style, answers, lastAnswer) =>
      playLevelOne(surface, className, async (character) => {
        const level = {
          characterId: character.characterId,
          levelGain: levelTwo(className),
        };
        const before = await character.build();
        const answered: Json[] = [];
        for (;;) {
          const asked = await character.submitLevel(level, answered);
          const [open] = asked?.openChoices ?? [];
          if (open === undefined) break;
          for (const wrong of wrongAnswers(open)) {
            const refused = await character.submitLevel(level, [
              ...answered,
              wrong,
            ]);
            expect(refused?.openChoices, JSON.stringify(wrong)).toContainEqual(
              open,
            );
          }
          expect(await character.build()).toEqual(before);
          answered.push(gainedChoice(open, answers));
        }
        expect(answered.at(-1)).toMatchObject(lastAnswer);
        expect((await character.build()).progression).toMatchObject({
          advancements: [{ classUnitId: `class_${className}` }],
        });
      }),
    SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
  );

  it(
    "gives a Paladin's first Bard level the choices of a new class",
    () =>
      playLevelOne(surface, "paladin", async (character) => {
        const choices = await character.gain({
          tag: "classLevelGain",
          classUnitId: "class_bard",
          hitPointRule: FIXED_HIT_POINTS,
        });
        expect(choices.length).toBeGreaterThan(0);
        expect(await character.build()).toMatchObject({
          progression: {
            startingClass: "class_paladin",
            advancements: [{ classUnitId: "class_bard" }],
          },
          spellcasting: {
            sources: [
              { sourceUnitId: "class_paladin" },
              { sourceUnitId: "class_bard" },
            ],
          },
        });
      }),
    SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
  );
});
