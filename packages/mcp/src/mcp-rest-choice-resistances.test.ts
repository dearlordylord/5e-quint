// The Resistance a rest chooses, from a character made with the tools to the
// end of its battles: Nature's Ward (SRD 5.2.1 classes.md:4544) and Fiendish
// Resilience (classes.md:9790).
import { ELAPSED_TIME_TICKS_PER_HOUR } from "@dnd/shared/elapsed-time";
import { describe, expect, test } from "vitest";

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

const path = (classUnitId: string): readonly [string, ...string[]] => [
  classUnitId,
  ...Array<string>(7).fill(classUnitId),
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

/** A Fiend Warlock 8 with Hellish Rebuke. */
const fiendWarlock = (table: Table) =>
  createsCharacter(table, {
    name: WARLOCK,
    classPath: path("class_warlock"),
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
    ],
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

const sheetTool = (surface: Surface, tool: string) =>
  surface === "chatgpt" ? tool : "apply_character_session_operation";

const gainsLevel = (
  surface: Surface,
  table: Table,
  characterId: string,
  levelGain: Json,
) =>
  accepted(table, sheetTool(surface, "advance_class_level"), {
    characterId,
    operation: { kind: "advanceClassLevel", levelGain },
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
    failsSave(targetId),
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
    "a Fiend Warlock 10 chooses at its first rest, takes half of that damage, answers the hit with Hellish Rebuke and chooses again",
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
        await gainsLevel(
          surface,
          table,
          warlock,
          warlockGain([], ["mage_hand"], []),
        );
        // SRD 5.2.1 classes.md:9790: chosen "whenever you finish a Short or
        // Long Rest".
        const none = { damageResistances: [], conditionImmunities: [] };
        const unchosen = await defensesOf(table, warlock);
        expect(unchosen).toMatchObject(none);
        for (const wrong of [
          {},
          { fiendishResilienceDamageType: "force" },
          { fiendishResilienceDamageType: "slime" },
        ])
          expect((await rest(warlock, "short", wrong)).refused).toBe(true);
        expect(await defensesOf(table, warlock)).toMatchObject(none);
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
