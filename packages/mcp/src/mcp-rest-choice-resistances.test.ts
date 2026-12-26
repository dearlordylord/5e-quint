// The Resistance a rest chooses, from a character made with the tools to the
// end of its battles: Nature's Ward (SRD 5.2.1 classes.md:4544) and Fiendish
// Resilience (classes.md:9790).
import { ELAPSED_TIME_TICKS_PER_HOUR } from "@dnd/shared/elapsed-time";
import { describe, expect, test } from "vitest";
import { Schema } from "effect";

import {
  accepted,
  createsCharacter,
  defensesOf,
} from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  failsSave,
  hits,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Json,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

type Surface = (typeof SURFACES)[number];

const DRUID = "druid";
const WARLOCK = "warlock";
const AZER = "azer";
const CENTIPEDE = "centipede";

const path = (
  classUnitId: string,
  level = 8,
): readonly [string, ...string[]] => [
  classUnitId,
  ...Array<string>(level - 1).fill(classUnitId),
];
const SOLDIER = "background_soldier";

/** A Dwarf Druid 8 of the arid land. */
const landDruid = (table: Table) =>
  createsCharacter(table, {
    name: DRUID,
    classPath: path("class_druid"),
    abilityScores: { str: 12, dex: 14, con: 13, int: 10, wis: 15, cha: 8 },
    options: [
      SOLDIER,
      "species_dwarf",
      "subclass_druid_circle_of_the_land",
      "druidcraft",
      "produce_flame",
      "starry_wisp",
      // Gold instead of the class's and the background's equipment.
      "option_b",
      "feat_ability_score_improvement",
    ],
    finalize: {
      druidCircleLand: { land: "arid" },
      druidWildShapeKnownFormStatBlockIds: [
        "brown_bear",
        "dire_wolf",
        "giant_spider",
        "ape",
        "wolf",
        "rat",
        "cat",
        "frog",
      ].map((form) => `stat_block_${form}`),
    },
  });

/** A Fiend Warlock with Hellish Rebuke. */
const fiendWarlock = (table: Table, level = 8, name = WARLOCK) =>
  createsCharacter(table, {
    name,
    classPath: path("class_warlock", level),
    abilityScores: { str: 8, dex: 14, con: 13, int: 10, wis: 12, cha: 15 },
    options: [
      SOLDIER,
      "species_human",
      "subclass_warlock_fiend_patron",
      "feat_ability_score_improvement",
      "hellish_rebuke",
      "hex",
      "charm_person",
      "hold_person",
      "invisibility",
      "misty_step",
      "fly",
      "vampiric_touch",
      "banishment",
      "eldritch_blast",
      "chill_touch",
      "poison_spray",
      "armor_of_shadows",
      "eldritch_mind",
      "fiendish_vigor",
      "mask_of_many_faces",
      "misty_visions",
      "agonizing_blast",
      ...(level >= 9 ? ["hold_monster", "devils_sight"] : []),
      ...(level >= 10 ? ["mage_hand"] : []),
    ],
    ...(level >= 10
      ? { finalize: { fiendishResilience: { damageType: "cold" } } }
      : {}),
  });

const lowDruid = (table: Table, level: number, name = DRUID) =>
  createsCharacter(table, {
    name,
    classPath: ["class_druid", ...Array<string>(level - 1).fill("class_druid")],
    abilityScores: { str: 12, dex: 14, con: 13, int: 10, wis: 15, cha: 8 },
    options: [
      SOLDIER,
      "species_dwarf",
      "subclass_druid_circle_of_the_land",
      "druidcraft",
      "produce_flame",
      ...(level >= 4 ? ["starry_wisp"] : []),
      "option_b",
      "feat_ability_score_improvement",
      ...[
        "cure_wounds",
        "entangle",
        "healing_word",
        "thunderwave",
        "detect_magic",
        "moonbeam",
      ].slice(0, level + 3),
    ],
    finalize: {
      ...(level >= 3 ? { druidCircleLand: { land: "arid" } } : {}),
      ...(level >= 2
        ? {
            druidWildShapeKnownFormStatBlockIds: [
              "rat",
              "cat",
              "frog",
              "weasel",
              "wolf",
              "ape",
            ]
              .slice(0, level >= 4 ? 6 : 4)
              .map((form) => `stat_block_${form}`),
          }
        : {}),
    },
  });

const HIT_POINTS = { hitPointRule: { tag: "fixedHigherLevelGain" } };
const druidGain = (spells: readonly string[], cantrips: readonly string[]) => ({
  tag: "classLevelGainWithListPreparedSpellcasting",
  classUnitId: "class_druid",
  ...HIT_POINTS,
  preparedSpellcasting: {
    gainedPreparedSpells: spells,
    ...(cantrips.length === 0 ? {} : { gainedCantrips: cantrips }),
  },
});
const warlockGain = (
  spells: readonly string[],
  cantrips: readonly string[],
  invocations: readonly string[],
) => ({
  tag: "warlockLevelGain",
  classUnitId: "class_warlock",
  ...HIT_POINTS,
  pactMagic: { gainedCantrips: cantrips, gainedPreparedSpells: spells },
  eldritchInvocations: {
    gainedInvocations: invocations.map((invocationId) => ({
      kind: "nonRepeatable",
      invocationId,
    })),
  },
});

const sheetProjection = async (table: Table, characterId: string) =>
  Schema.decodeUnknownSync(
    Schema.Struct({
      detail: Schema.Struct({
        sheetProjection: Schema.StructWithRest(
          Schema.Struct({
            currentHp: Schema.Number,
            resources: Schema.Array(Schema.Unknown),
            pactSlots: Schema.optionalKey(Schema.Unknown),
          }),
          [Schema.Record(Schema.String, Schema.Unknown)],
        ),
      }),
    }),
  )(await accepted(table, "inspect_character_session", { characterId })).detail
    .sheetProjection;

const sheetTool = (surface: Surface, tool: string) =>
  surface === "chatgpt" ? tool : "apply_character_session_operation";

const gainsLevel = (
  surface: Surface,
  table: Table,
  characterId: string,
  levelGain: Json,
  choices: Json = {},
) =>
  accepted(table, sheetTool(surface, "advance_class_level"), {
    characterId,
    operation: { kind: "advanceClassLevel", levelGain, ...choices },
  });

/** What the tools answer to a rest that ends with this choice. */
const rests =
  (surface: Surface, table: Table) =>
  (characterId: string, rest: "short" | "long", choice: Json) =>
    table.call(
      sheetTool(
        surface,
        rest === "short" ? "complete_short_rest" : "complete_long_rest",
      ),
      {
        characterId,
        operation:
          rest === "short"
            ? {
                kind: "completeShortRest",
                restedTicks: ELAPSED_TIME_TICKS_PER_HOUR,
                ...choice,
              }
            : {
                kind: "completeLongRest",
                timing: { tag: "noPriorLongRest" },
                restedTicks: ELAPSED_TIME_TICKS_PER_HOUR * 8,
                ...choice,
              },
      },
    );

const statBlock = (combatantId: string, name: string, initiative: number) => ({
  kind: "statBlock",
  statBlockId: `stat_block_${name}`,
  combatantId,
  initiative,
  ammunitionStocks: [],
  admissionSource: { kind: "encounterParticipant" },
});
const hero = (
  combatantId: string,
  characterId: string,
  initiative: number,
) => ({
  kind: "characterSession",
  characterId,
  combatantId,
  initiative,
  ammunitionStocks: [],
});

const startsBattle = (
  table: Table,
  name: string,
  initialCombatants: readonly Json[],
) =>
  accepted(table, "start_battle", {
    battleId: `battle:${name}`,
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants,
  });

/** Every damage die shows a 4. */
const rollsFours: Answer = (hole) => {
  const { damageDice } = hole as {
    readonly damageDice?: {
      readonly groups: readonly { readonly dice: number }[];
    };
  };
  return hole.kind === "rolledDice" && damageDice !== undefined
    ? {
        value: damageDice.groups.map(({ dice }) => ({
          results: Array<number>(dice).fill(4),
        })),
      }
    : undefined;
};

/** Where the question asks who can answer the damage, the target can. */
const seenBy =
  (targetId: string) =>
  (hole: Json): readonly Json[] =>
    (
      (hole.damageTakenReactionRequests ?? []) as readonly {
        readonly reactorId: string;
        readonly requiresVisibleSource?: boolean;
      }[]
    )
      .filter(({ reactorId }) => reactorId === targetId)
      .map(({ requiresVisibleSource: _asked, ...fact }) => ({
        ...fact,
        reactorCanSeeSource: true,
      }));

/** The monster whose turn it is hits this target with this attack. */
const strikes = (table: Table, attack: string, targetId: string) =>
  table.act(casts(attack), [
    attacksFrom(targetId, 5, seenBy(targetId)),
    hits,
    rollsFours,
  ]);

const hitPointsNow = async (table: Table, id: string): Promise<number> => {
  const now = hitPointsOf(await table.played("discover_battle_acts", {}), id);
  if (now === undefined) throw new Error(`${id} isn't in the battle.`);
  return now;
};

const endsTurns = async (table: Table, turns: number) => {
  for (let turn = 0; turn < turns; turn += 1) await table.endTurn();
};

/** 1d10 + 3 Bludgeoning and 1d6 Fire, each die a 4: 7 and 4. */
const HAMMER = "Burning Hammer";

describe.each(SURFACES)("a rest's Resistance on the %s surface", (surface) => {
  test(
    "a Land Druid 10 takes half the damage of its land's type, moves the Resistance with a Long Rest and can't be Poisoned",
    { timeout: 120_000 },
    () =>
      Table.openSaved(surface, async (table) => {
        const rest = rests(surface, table);
        const druid = await landDruid(table);
        await gainsLevel(
          surface,
          table,
          druid,
          druidGain(["mass_cure_wounds", "contagion"], []),
        );
        // Dwarven Resilience, SRD 5.2.1 character-origins.md:172.
        const unwardedSheet = await defensesOf(table, druid);
        expect(unwardedSheet).toMatchObject({
          damageResistances: ["poison"],
          conditionImmunities: [],
        });
        await gainsLevel(
          surface,
          table,
          druid,
          druidGain(["insect_plague"], ["mending"]),
        );
        const wardedSheet = await defensesOf(table, druid);
        expect(wardedSheet).toEqual({
          damageResistances: ["poison", "fire"],
          damageImmunities: [],
          conditionImmunities: ["poisoned"],
        });
        table.shows({
          unitId: "druid_natures_ward",
          place: "sheet",
          withRecord: wardedSheet,
          withoutRecord: unwardedSheet,
        });

        const foes = [
          hero(DRUID, druid, 10),
          statBlock(AZER, "azer_sentinel", 20),
          statBlock(CENTIPEDE, "giant_centipede", 5),
        ];
        await startsBattle(table, "arid", foes);
        const unhurt = await hitPointsNow(table, DRUID);
        const burnt = await strikes(table, HAMMER, DRUID);
        expect(hitPointsOf(burnt, DRUID)).toBe(unhurt - 7 - 2);
        await table.reopen();
        await endsTurns(table, 2);
        const bitten = await strikes(table, "Bite", DRUID);
        expect(
          bitten.operation.result.envelope.checkpoint.combatants,
        ).toContainEqual(
          expect.objectContaining({ combatantId: DRUID, conditions: [] }),
        );
        await table.goesOn();

        const refusals = [
          await rest(druid, "long", {}),
          await rest(druid, "long", { druidCircleLandChoice: "swamp" }),
        ];
        expect(refusals.map(({ refused }) => refused)).toEqual([true, true]);
        expect(refusals[0]?.text).toContain(
          "Circle of the Land requires a Long Rest land choice.",
        );
        const moved = await rest(druid, "long", {
          druidCircleLandChoice: "polar",
        });
        expect(moved.refused).toBe(false);
        expect(await defensesOf(table, druid)).toMatchObject({
          damageResistances: ["poison", "cold"],
        });
        await startsBattle(table, "polar", foes);
        const rested = await hitPointsNow(table, DRUID);
        const unwarded = await strikes(table, HAMMER, DRUID);
        const hurt = hitPointsOf(unwarded, DRUID) ?? rested;
        expect(hurt).toBe(rested - 7 - 4);
        table.shows({
          unitId: "druid_natures_ward",
          place: "battle",
          profileIds: [
            "character-sheet.passive-defense-projection",
            "unit-feature.passive-damage-resistance",
          ],
          withRecord: `${unhurt - Number(hitPointsOf(burnt, DRUID))} damage`,
          withoutRecord: `${rested - hurt} damage`,
        });
        await table.goesOn();
      }),
  );

  test(
    "a Druid chooses new forms and its first land at the level gain",
    { timeout: 120_000 },
    () =>
      Table.openSaved(surface, async (table) => {
        const druid = await lowDruid(table, 1);
        const forms = ["rat", "cat", "frog", "weasel"].map(
          (form) => `stat_block_${form}`,
        );
        const gain = druidGain(["detect_magic"], []);
        const limits =
          "all 4 distinct beast forms that the Druid knows from this level on. Each has Challenge Rating at most 0.25; Fly Speed is forbidden.";
        const withForm = (form: string) => ({
          druidWildShapeKnownFormStatBlockIds: [form, ...forms.slice(1)],
        });
        for (const [choices, says] of [
          [{}, [limits]],
          [{ druidWildShapeKnownFormStatBlockIds: [] }, [limits]],
          [
            withForm("stat_block_unknown"),
            ["stat_block_unknown: ", "require available Stat Blocks", limits],
          ],
          [
            withForm("stat_block_brown_bear"),
            ["stat_block_brown_bear: ", "maximum Challenge Rating", limits],
          ],
          [
            withForm("stat_block_owl"),
            ["stat_block_owl: ", "Fly Speed at this Druid level", limits],
          ],
          [
            withForm("stat_block_ogre"),
            ["stat_block_ogre: ", "eligible Beast Stat Blocks", limits],
          ],
          [
            { ...withForm("stat_block_rat"), druidCircleLandChoice: "arid" },
            ["Circle of the Land at the level gain only when the feature is"],
          ],
        ] as const) {
          const result = await table.call(
            sheetTool(surface, "advance_class_level"),
            {
              characterId: druid,
              operation: {
                kind: "advanceClassLevel",
                levelGain: gain,
                ...choices,
              },
            },
          );
          expect(result.refused).toBe(true);
          for (const part of says) expect(result.text).toContain(part);
        }
        await gainsLevel(surface, table, druid, gain, {
          druidWildShapeKnownFormStatBlockIds: forms,
        });
        const thirdLevel = {
          ...druidGain(["moonbeam"], []),
          gainedChoices: [
            {
              kind: "unitChoice",
              featureUnitId: "class_druid",
              choiceKey: "class_subclass_choice",
              optionIds: ["subclass_druid_circle_of_the_land"],
            },
          ],
        };
        const missingLand = await table.call(
          sheetTool(surface, "advance_class_level"),
          {
            characterId: druid,
            operation: { kind: "advanceClassLevel", levelGain: thirdLevel },
          },
        );
        expect(missingLand.refused).toBe(true);
        expect(missingLand.text).toContain(
          "druidCircleLandChoice at the level gain when Circle of the Land is gained: arid, polar, temperate, tropical.",
        );
        const formsAgain = await table.call(
          sheetTool(surface, "advance_class_level"),
          {
            characterId: druid,
            operation: {
              kind: "advanceClassLevel",
              levelGain: thirdLevel,
              druidCircleLandChoice: "polar",
              druidWildShapeKnownFormStatBlockIds: forms,
            },
          },
        );
        expect(formsAgain.refused).toBe(true);
        expect(formsAgain.text).toContain(
          "only when the known-form count increases",
        );
        const unknownLand = await table.call(
          sheetTool(surface, "advance_class_level"),
          {
            characterId: druid,
            operation: {
              kind: "advanceClassLevel",
              levelGain: thirdLevel,
              druidCircleLandChoice: "swamp",
            },
          },
        );
        expect(unknownLand.refused).toBe(true);
        await gainsLevel(surface, table, druid, thirdLevel, {
          druidCircleLandChoice: "polar",
        });
        expect(
          (
            await rests(surface, table)(druid, "long", {
              druidCircleLandChoice: "arid",
            })
          ).refused,
        ).toBe(false);
        await table.reopen();
        const direct = await lowDruid(table, 3, "direct-druid");
        const advanced = await sheetProjection(table, druid);
        expect(advanced.druidCircleLand).toMatchObject({ land: "arid" });
        expect(advanced).toEqual(await sheetProjection(table, direct));
        const query = { kind: "knownForms" };
        const advancedForms = await accepted(
          table,
          surface === "chatgpt"
            ? "query_known_forms"
            : "query_character_session",
          { characterId: druid, query },
        );
        const createdForms = await accepted(
          table,
          surface === "chatgpt"
            ? "query_known_forms"
            : "query_character_session",
          { characterId: direct, query },
        );
        expect(advancedForms.query).toEqual(createdForms.query);
      }),
  );

  test.each([3, 7])(
    "a Druid adds forms at level %i without replacing its old forms",
    { timeout: 120_000 },
    (level) =>
      Table.openSaved(surface, async (table) => {
        const druid = await lowDruid(table, level);
        await accepted(table, sheetTool(surface, "spend_limited_use"), {
          characterId: druid,
          operation: {
            kind: "spendLimitedUse",
            unitId: "species_dwarf_stonecunning",
          },
        });
        await accepted(table, sheetTool(surface, "complete_short_rest"), {
          characterId: druid,
          operation: {
            kind: "completeShortRest",
            restedTicks: ELAPSED_TIME_TICKS_PER_HOUR,
            spendHitDice: [{ classUnitId: "class_druid", roll: 1 }],
          },
        });
        const spent = await sheetProjection(table, druid);
        expect(spent.resources).toContainEqual(
          expect.objectContaining({
            unitId: "species_dwarf_stonecunning",
            expended: 1,
          }),
        );
        const forms = [
          "rat",
          "cat",
          "frog",
          "weasel",
          "wolf",
          "ape",
          "brown_bear",
          "dire_wolf",
        ]
          .slice(0, level === 3 ? 6 : 8)
          .map((form) => `stat_block_${form}`);
        const gain = {
          ...druidGain(
            [level === 3 ? "barkskin" : "stone_shape"],
            level === 3 ? ["starry_wisp"] : [],
          ),
          gainedChoices: [
            {
              kind: "feat",
              featureUnitId: "druid_ability_score_improvement_l4",
              grantLevel: level + 1,
              selectedFeatUnitId: "feat_ability_score_improvement",
              abilityScoreIncreaseOptionId: "ability_score:wis:+2:max20",
            },
          ],
        };
        const missing = await table.call(
          sheetTool(surface, "advance_class_level"),
          {
            characterId: druid,
            operation: { kind: "advanceClassLevel", levelGain: gain },
          },
        );
        expect(missing.refused).toBe(true);
        const limits = `all ${forms.length} distinct beast forms that the Druid knows from this level on, ${forms.slice(0, level === 3 ? 4 : 6).join(", ")} among them. Each has Challenge Rating at most ${level === 3 ? 0.5 : 1}; Fly Speed is ${level === 3 ? "forbidden" : "allowed"}.`;
        expect(missing.text).toContain(limits);
        const swapped = await table.call(
          sheetTool(surface, "advance_class_level"),
          {
            characterId: druid,
            operation: {
              kind: "advanceClassLevel",
              levelGain: gain,
              druidWildShapeKnownFormStatBlockIds: [
                ...forms.slice(1),
                "stat_block_crab",
              ],
            },
          },
        );
        expect(swapped.refused).toBe(true);
        expect(swapped.text).toContain("A level gain replaces no known form.");
        const movedLand = await table.call(
          sheetTool(surface, "advance_class_level"),
          {
            characterId: druid,
            operation: {
              kind: "advanceClassLevel",
              levelGain: gain,
              druidWildShapeKnownFormStatBlockIds: forms,
              druidCircleLandChoice: "polar",
            },
          },
        );
        expect(movedLand.refused).toBe(true);
        expect(movedLand.text).toContain("later changes require a Long Rest");
        await gainsLevel(surface, table, druid, gain, {
          druidWildShapeKnownFormStatBlockIds: forms,
        });
        const known = await accepted(
          table,
          surface === "chatgpt"
            ? "query_known_forms"
            : "query_character_session",
          { characterId: druid, query: { kind: "knownForms" } },
        );
        expect(known.query).toMatchObject({
          projection: { statBlockIds: forms },
        });
        const after = await sheetProjection(table, druid);
        expect(after.currentHp).toBe(spent.currentHp);
        expect(spent.hitDice).toContainEqual(
          expect.objectContaining({ classUnitId: "class_druid", spent: 1 }),
        );
        expect(after.hitDice).toContainEqual(
          expect.objectContaining({ classUnitId: "class_druid", spent: 1 }),
        );
        expect(after.resources).toContainEqual(
          expect.objectContaining({
            unitId: "species_dwarf_stonecunning",
            expended: 1,
          }),
        );
      }),
  );

  test(
    "a Fiend Warlock 10 chooses at the level gain, takes half of that damage, answers the hit with Hellish Rebuke and chooses again",
    { timeout: 120_000 },
    () =>
      Table.openSaved(surface, async (table) => {
        const rest = rests(surface, table);
        const warlock = await fiendWarlock(table);
        await gainsLevel(
          surface,
          table,
          warlock,
          warlockGain(["hold_monster"], [], ["devils_sight"]),
        );
        await startsBattle(table, "before-level-gain", [
          hero(WARLOCK, warlock, 10),
          statBlock(AZER, "azer_sentinel", 20),
        ]);
        const wounded = await strikes(table, HAMMER, WARLOCK);
        await table.react(wounded, "castTriggeredReactionSpell", [
          failsSave(AZER),
          rollsSpellDamage(4, 4, 4, 4, 4, 4),
        ]);
        await table.goesOn();
        const spentBeforeGain = await sheetProjection(table, warlock);
        expect(spentBeforeGain.pactSlots).toMatchObject({ expended: 1 });
        const none = { damageResistances: [], conditionImmunities: [] };
        const unchosen = await defensesOf(table, warlock);
        expect(unchosen).toMatchObject(none);
        for (const [wrong, says] of [
          [
            {},
            "Fiendish Resilience is gained: acid, bludgeoning, cold, fire, lightning, necrotic, piercing, poison, psychic, radiant, slashing, thunder.",
          ],
          [{ fiendishResilienceDamageType: "force" }, "Fiendish Resilience"],
          [
            { fiendishResilienceDamageType: "slime" },
            "fiendishResilienceDamageType",
          ],
        ] as const) {
          const refused = await table.call(
            sheetTool(surface, "advance_class_level"),
            {
              characterId: warlock,
              operation: {
                kind: "advanceClassLevel",
                levelGain: warlockGain([], ["mage_hand"], []),
                ...wrong,
              },
            },
          );
          expect(refused.refused).toBe(true);
          expect(refused.text).toContain(says);
        }
        await gainsLevel(
          surface,
          table,
          warlock,
          warlockGain([], ["mage_hand"], []),
          { fiendishResilienceDamageType: "cold" },
        );
        expect(await defensesOf(table, warlock)).toMatchObject({
          damageResistances: ["cold"],
        });
        const afterGain = await sheetProjection(table, warlock);
        expect(afterGain.currentHp).toBe(spentBeforeGain.currentHp);
        expect(afterGain.pactSlots).toEqual(spentBeforeGain.pactSlots);
        const direct = await fiendWarlock(table, 10, "direct-warlock");
        const directProjection = await sheetProjection(table, direct);
        expect(afterGain).toEqual({
          ...directProjection,
          currentHp: spentBeforeGain.currentHp,
          pactSlots: spentBeforeGain.pactSlots,
        });
        const chosen = await rest(warlock, "short", {
          fiendishResilienceDamageType: "fire",
        });
        expect(chosen.refused).toBe(false);
        const resilient = await defensesOf(table, warlock);
        expect(resilient).toMatchObject({ damageResistances: ["fire"] });
        table.shows({
          unitId: "warlock_fiendish_resilience",
          place: "sheet",
          withRecord: resilient,
          withoutRecord: unchosen,
        });

        const foes = [
          hero(WARLOCK, warlock, 10),
          statBlock(AZER, "azer_sentinel", 20),
        ];
        await startsBattle(table, "fire", foes);
        const unhurt = await hitPointsNow(table, WARLOCK);
        const burnt = await strikes(table, HAMMER, WARLOCK);
        const rebuked = await table.react(burnt, "castTriggeredReactionSpell", [
          failsSave(AZER),
          rollsSpellDamage(4, 4, 4, 4, 4, 4),
        ]);
        expect(hitPointsOf(rebuked, WARLOCK)).toBe(unhurt - 7 - 2);
        expect(reactionIsAvailable(rebuked, WARLOCK)).toBe(false);
        await table.goesOn();

        const again = await rest(warlock, "long", {
          fiendishResilienceDamageType: "bludgeoning",
        });
        expect(again.refused).toBe(false);
        await startsBattle(table, "bludgeoning", foes);
        const rested = await hitPointsNow(table, WARLOCK);
        const beaten = await table.passes(
          await strikes(table, HAMMER, WARLOCK),
          [],
        );
        expect(hitPointsOf(beaten, WARLOCK)).toBe(rested - 3 - 4);
        await table.goesOn();
      }),
  );
});

playsGoOnRecord(import.meta.filename);
