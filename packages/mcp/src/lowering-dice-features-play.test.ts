// spells.md:4632, Resistance: "When the creature takes damage of the chosen type
// before the spell ends, the creature reduces the total damage taken by 1d4."
// spells.md:4499, Ray of Enfeeblement: "it also subtracts 1d8 from all its damage
// rolls".
// A Cleric casts Resistance on a creature, and a feature then deals it damage
// of that type: a Dragonborn's Breath Weapon, a Land Druid's Land's Aid, or the
// damage that a Monk's Deflect Attacks sends back. A Cleric under a Wizard's
// Ray of Enfeeblement sears Undead with Turn Undead. The table answers only
// what the tools ask, to end_battle.
import { combatantId } from "@dnd/battle-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { clericLevelPathScenario } from "../../character-creation-runtime/src/cleric-level-path-scenario.test-support.ts";
import {
  type ClassLevelPathScenario,
  createClassLevelPathBuild,
} from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import {
  druidLevelEightKnownFormStatBlockIds,
  druidLevelPathScenario,
} from "../../character-creation-runtime/src/druid-level-path-scenario.test-support.ts";
import {
  classUnitId,
  finalizeCharacterDraft,
} from "../../character-creation-runtime/src/index.ts";
import { monkLevelPathScenario } from "../../character-creation-runtime/src/monk-level-path-scenario.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import {
  attacksFrom,
  declines,
  hits,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  battleOf,
  longswordFighterScenario,
  ogre,
} from "./damage-reaction-battle.test-support.ts";
import {
  castsAtOnly,
  castsAtWilling,
  redirectsAt,
} from "./spell-target-answers.test-support.ts";
import {
  type Answer,
  DRAGONBORN,
  FIGHTER,
  type Json,
  MONK,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";

const CLERIC = "cleric";

const cleric = (initiative: number) =>
  characterSheet({
    characterIdText: "character:cleric",
    combatantId: combatantId(CLERIC),
    build: createClassLevelPathBuild(clericLevelPathScenario, unitLibrary, 8),
    initiative,
    unitLibrary,
  });

const monk = (initiative: number) =>
  characterSheet({
    characterIdText: "character:monk",
    combatantId: combatantId(MONK),
    build: createClassLevelPathBuild(monkLevelPathScenario, unitLibrary, 10),
    initiative,
    unitLibrary,
  });

/** The scenario at level 8, with one option picked in place of another. */
const swapping = (
  scenario: ClassLevelPathScenario,
  from: string,
  to: string,
): ClassLevelPathScenario => ({
  ...scenario,
  levels: {
    ...scenario.levels,
    8: {
      choices: scenario.levels[8].choices.map((choice) => ({
        ...choice,
        optionIds: choice.optionIds.map((id) => (id === from ? to : id)),
      })),
    },
  },
});

const DRUID = "druid";
const druid = (initiative: number) =>
  characterSheet({
    characterIdText: "character:druid",
    combatantId: combatantId(DRUID),
    build: createClassLevelPathBuild(
      swapping(druidLevelPathScenario, "guidance", "resistance"),
      unitLibrary,
      8,
    ),
    initiative,
    unitLibrary,
    druidCircleLand: { land: "arid" },
    druidWildShapeKnownFormStatBlockIds: druidLevelEightKnownFormStatBlockIds,
  });

const WIZARD = "wizard";
const wizard = (initiative: number) =>
  characterSheet({
    characterIdText: "character:wizard",
    combatantId: combatantId(WIZARD),
    build: createClassLevelPathBuild(
      swapping(
        wizardLevelPathScenario,
        "ray_of_sickness",
        "ray_of_enfeeblement",
      ),
      unitLibrary,
      8,
    ),
    initiative,
    unitLibrary,
  });

const fighter = (initiative: number) =>
  characterSheet({
    characterIdText: "character:fighter",
    combatantId: combatantId(FIGHTER),
    build: createClassLevelPathBuild(longswordFighterScenario, unitLibrary, 10),
    initiative,
    unitLibrary,
  });

const ZOMBIE = "zombie";
const SECOND_ZOMBIE = "second-zombie";
const zombie = (id: string, initiative: number) =>
  monsterBattleInput(
    combatantId(id),
    initiative,
    srdStatBlock(statBlockId("stat_block_zombie")),
  );

function dragonbornFighter() {
  const finalized = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: "draft:dragonborn-fighter",
      unitLibrary,
      fixtureOptionIds: manifestFixtureOptionIds,
      progression: testProgression(
        unitLibrary,
        classUnitId(unitId("class_fighter")),
        5,
      ),
      speciesUnitId: unitId("species_dragonborn"),
    }),
    unitLibrary,
  });
  if (finalized.tag !== "ready") throw new Error("Expected a legal Fighter.");
  return finalized.build;
}

/** Casts Resistance on the willing creature, against this damage type. */
const wards = (targetId: string, damageType: string): readonly Answer[] => [
  castsAtWilling(targetId),
  (hole) =>
    hole.kind === "damageTypeChoice" ? { value: damageType } : undefined,
];

const RESISTANCE_DIE = "Resistance damage reduction (1d4)";
const RAY_DIE = "Source damage roll penalty (1d8)";
/** Each time this question is asked, its dice roll the next of these. */
const rollsFor =
  (label: string, ...rolls: (readonly number[])[]): Answer =>
  (hole) => {
    if (hole.kind !== "rolledDice" || hole.label !== label) return undefined;
    const results = rolls.shift();
    return results === undefined ? undefined : { value: [{ results }] };
  };

const ReductionSchema = Schema.Struct({
  kind: Schema.Literal("rolledDice"),
  spellDamageReduction: Schema.Struct({ targetId: Schema.String }),
});
/** The Resistance die of this creature rolls these. */
const lowersDamageOf =
  (targetId: string, results: readonly number[]): Answer =>
  (hole) =>
    Schema.is(ReductionSchema)(hole) &&
    hole.spellDamageReduction.targetId === targetId
      ? { value: [{ results }] }
      : undefined;

const AreaInputSchema = Schema.Struct({
  areaInput: Schema.Struct({ originAnchorId: Schema.String }),
});
const InRangeSchema = Schema.Struct({
  targetSpatialFactRequest: Schema.Record(Schema.String, Schema.Unknown),
});
const RerollsSchema = Schema.Struct({
  failedSavingThrowRerolls: Schema.Array(
    Schema.Struct({ effectKind: Schema.String, rollerId: Schema.String }),
  ),
});
/** The rerolls the question offers to this creature, all declined. */
const declinedRerolls = (hole: Json, targetId: string) =>
  Schema.is(RerollsSchema)(hole)
    ? hole.failedSavingThrowRerolls
        .filter(({ rollerId }) => rollerId === targetId)
        .map(({ effectKind }) => ({ kind: "decline", effectKind }))
    : [];

/**
 * The creatures fail or succeed on their saves as listed, and take no reroll.
 * They are in the area or the range that the question asks about.
 */
const saves =
  (outcomes: Readonly<Record<string, boolean>>): Answer =>
  (hole) => {
    if (hole.kind !== "savingThrowOutcome") return undefined;
    const targetIds = Object.keys(outcomes);
    const value = {
      outcomes: Object.entries(outcomes).map(([targetId, succeeded]) => {
        const rerolls = declinedRerolls(hole, targetId);
        return {
          targetId,
          succeeded,
          d20TestRoll: { tag: "single", naturalD20: succeeded ? 18 : 2 },
          ...(rerolls.length === 0 ? {} : { d20TestRerolls: rerolls }),
        };
      }),
    };
    if (Schema.is(AreaInputSchema)(hole))
      return {
        value: {
          ...value,
          area: {
            originAnchorId: hole.areaInput.originAnchorId,
            affectedTargetIds: targetIds,
          },
        },
      };
    if (Schema.is(InRangeSchema)(hole))
      return {
        value,
        spatialFacts: targetIds.map((targetId) => ({
          ...hole.targetSpatialFactRequest,
          targetId,
        })),
      };
    return { value };
  };

const SphereSchema = Schema.Struct({
  sphereFactRequest: Schema.Record(Schema.String, Schema.Unknown),
});
/** These creatures are in the feature's Sphere. */
const inSphere =
  (...targetIds: readonly string[]): Answer =>
  (hole) =>
    Schema.is(SphereSchema)(hole)
      ? { spatialFacts: [{ ...hole.sphereFactRequest, targetIds }] }
      : undefined;

const redirects: Answer = (hole) =>
  hole.label === "Spend a Focus Point to redirect the reduced attack damage?"
    ? { value: "use" }
    : undefined;
const QuestionSchema = Schema.Struct({
  kind: Schema.String,
  holeId: Schema.String,
  label: Schema.String,
});
const OpenSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          holes: Schema.NonEmptyArray(QuestionSchema),
        }),
      }),
    }),
  }),
});
const RefusedSchema = Schema.Union([
  Schema.Struct({
    operation: Schema.Struct({
      result: Schema.Struct({
        result: Schema.Struct({
          tag: Schema.Literal("invalid"),
          message: Schema.String,
        }),
      }),
    }),
  }),
  Schema.Struct({
    operation: Schema.Struct({
      result: Schema.Struct({
        details: Schema.Struct({ message: Schema.String }),
      }),
    }),
  }),
]);

async function openQuestion(table: Table) {
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(OpenSchema)(json).operation.result.envelope
    .frontier.holes[0];
}

/** The play gives answers that leave a question open; returns its label. */
async function leavesOpen(
  table: Table,
  played: Promise<unknown>,
): Promise<string> {
  await expect(played).rejects.toThrow("Nobody answers");
  return (await openQuestion(table)).label;
}

const actsUpTo = (
  table: Table,
  match: Parameters<Table["act"]>[0],
  answers: readonly Answer[],
) => leavesOpen(table, table.act(match, answers));

/** Gives each wrong dice roll to the open question. It stays open. */
async function refusals(
  table: Table,
  wrong: readonly (readonly number[])[],
): Promise<readonly string[]> {
  const messages: string[] = [];
  for (const results of wrong) {
    const { kind, holeId } = await openQuestion(table);
    const { json } = await table.tries({
      kind,
      holeId,
      value: [{ results }],
    });
    const refused =
      Schema.decodeUnknownSync(RefusedSchema)(json).operation.result;
    messages.push(
      "result" in refused ? refused.result.message : refused.details.message,
    );
    expect((await openQuestion(table)).holeId).toBe(holeId);
  }
  return messages;
}

const CancellationSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({ actionCancellation: Schema.Unknown }),
  }),
});

/**
 * The open question comes after the dice and saves were taken, or within a
 * Reaction, so the act can't be cancelled; the table answers it to go on.
 */
async function cannotCancel(
  table: Table,
  reason: "acceptedOutcome" | "checkpointProgress" = "acceptedOutcome",
) {
  const { json } = await table.call("read_battle_state", {});
  expect(
    Schema.decodeUnknownSync(CancellationSchema)(json).operation.result
      .actionCancellation,
  ).toEqual({ kind: "unavailable", reason });
}

/** Answers the open question and what follows it, until the act is resolved. */
const answersRest = async (table: Table, answers: readonly Answer[]) =>
  table.settle(await table.played("read_battle_state", {}), answers);

const MISMATCH = "A die that lowers the damage doesn't match its question.";
const WRONG_D4 = [[5], [1, 2]] as const;
const WRONG_D8 = [[9], [1, 2]] as const;

describe.each(SURFACES)(
  "dice that lower damage on the %s surface",
  (surface) => {
    it("Breath Weapon asks for the Resistance die of the Monk that fails", async () => {
      const battle = battleOf({
        battleIdText: "battle:lowered-breath",
        characters: [
          cleric(20),
          characterSheet({
            characterIdText: "character:dragonborn",
            combatantId: combatantId(DRAGONBORN),
            build: dragonbornFighter(),
            initiative: 15,
            unitLibrary,
          }),
          monk(10),
        ],
        monsters: [ogre(OGRE, 5)],
      });
      await Table.play(surface, battle, async (table) => {
        await table.act(casts("Resistance"), wards(MONK, "acid"));
        table.volunteered("resistance");
        await table.endTurn();
        expect(
          await actsUpTo(table, casts("Breath Weapon"), [
            saves({ [MONK]: false, [OGRE]: false }),
            rollsFor("Area damage replacement (2d10)", [5, 5]),
          ]),
        ).toBe(RESISTANCE_DIE);
        expect(await refusals(table, WRONG_D4)).toEqual([MISMATCH, MISMATCH]);
        await cannotCancel(table);
        const breathed = await answersRest(table, [
          rollsFor(RESISTANCE_DIE, [3]),
        ]);
        // 10 acid, halved by Evasion to 5, less 3.
        expect(hitPointsOf(breathed, MONK)).toBe(71);
        expect(hitPointsOf(breathed, OGRE)).toBe(58);
        await table.goesOn();
      });
    }, 120_000);

    it("Land's Aid asks for a Resistance die for each creature it protects", async () => {
      const battle = battleOf({
        battleIdText: "battle:lowered-lands-aid",
        characters: [druid(20), cleric(15), monk(10)],
        monsters: [ogre(OGRE, 5)],
      });
      await Table.play(surface, battle, async (table) => {
        await table.act(casts("Resistance"), wards(CLERIC, "necrotic"));
        await table.endTurn();
        await table.act(casts("Resistance"), wards(MONK, "necrotic"));
        table.volunteered("resistance");
        await table.endTurn();
        await table.endTurn();
        await table.endTurn();
        expect(
          await actsUpTo(table, casts("Land's Aid"), [
            saves({ [CLERIC]: false, [MONK]: false, [OGRE]: true }),
            rollsFor("Magic Action damage (2d6)", [3, 3]),
            inSphere(CLERIC, MONK, OGRE),
            (hole) =>
              hole.kind === "targetChoice" ? { value: CLERIC } : undefined,
            rollsFor("Magic Action healing (2d6)", [1, 1]),
          ]),
        ).toBe(RESISTANCE_DIE);
        expect(await refusals(table, WRONG_D4)).toEqual([MISMATCH, MISMATCH]);
        await cannotCancel(table);
        const aided = await answersRest(table, [
          lowersDamageOf(CLERIC, [3]),
          lowersDamageOf(MONK, [2]),
        ]);
        // 6 necrotic, less 3 and healed by 2.
        expect(hitPointsOf(aided, CLERIC)).toBe(58);
        // 6 necrotic, less 2.
        expect(hitPointsOf(aided, MONK)).toBe(69);
        // Half of 6 on a successful save; it has no Resistance.
        expect(hitPointsOf(aided, OGRE)).toBe(65);
        await table.goesOn();
      });
    }, 120_000);
    it("Sear Undead asks once for the Cleric's Ray of Enfeeblement die", async () => {
      const battle = battleOf({
        battleIdText: "battle:lowered-sear-undead",
        characters: [wizard(20), cleric(15)],
        monsters: [zombie(ZOMBIE, 10), zombie(SECOND_ZOMBIE, 5)],
      });
      await Table.play(surface, battle, async (table) => {
        await table.act(casts("Ray of Enfeeblement"), [
          castsAtOnly(CLERIC),
          saves({ [CLERIC]: false }),
        ]);
        await table.endTurn();
        expect(
          await actsUpTo(table, casts("Turn Undead"), [
            saves({ [ZOMBIE]: false, [SECOND_ZOMBIE]: false }),
            (hole) =>
              hole.kind === "unitFeatureDecision"
                ? { value: "use" }
                : undefined,
            rollsFor("Failed-save radiant damage (3d8)", [2, 3, 4]),
          ]),
        ).toBe(RAY_DIE);
        expect(await refusals(table, WRONG_D8)).toEqual([MISMATCH, MISMATCH]);
        await cannotCancel(table);
        const seared = await answersRest(table, [rollsFor(RAY_DIE, [4])]);
        // 9 radiant less 4, for each Zombie that fails.
        expect(hitPointsOf(seared, ZOMBIE)).toBe(10);
        expect(hitPointsOf(seared, SECOND_ZOMBIE)).toBe(10);
        await table.act(
          ({ label }) => label === "End Turn",
          [saves({ [CLERIC]: false })],
        );
        // The Turned Zombie may only flee; the table ends the battle there.
        expect((await table.call("end_battle", {})).refused).toBe(false);
      });
    }, 120_000);
    it("Deflect Attacks asks for the Monk's Ray die and the Fighter's Resistance die", async () => {
      const battle = battleOf({
        battleIdText: "battle:lowered-deflect",
        characters: [wizard(25), cleric(20), fighter(15), monk(10)],
        monsters: [],
      });
      await Table.play(surface, battle, async (table) => {
        await table.act(casts("Ray of Enfeeblement"), [
          castsAtOnly(MONK),
          saves({ [MONK]: false }),
        ]);
        await table.endTurn();
        await table.act(casts("Resistance"), wards(FIGHTER, "slashing"));
        table.volunteered("resistance");
        // The Champion's turn starts, and it takes no Heroic Inspiration.
        await table.act(
          ({ label }) => label === "End Turn",
          [
            (hole) =>
              hole.kind === "turnStartHeroicInspirationChoice"
                ? { value: "decline" }
                : undefined,
          ],
        );
        const struck = await table.act(
          ({ summary }) => summary.includes("with Longsword"),
          [attacksFrom(MONK, 5), hits, declines],
        );
        const fighterHp = hitPointsOf(struck, FIGHTER) ?? 0;
        expect(
          await leavesOpen(
            table,
            table.reduces(
              struck,
              "attackDamageReduction",
              MONK,
              [10],
              [
                redirects,
                // The tools don't ask whether the Fighter is within 5 feet (#1319).
                redirectsAt(MONK, FIGHTER),
                saves({ [FIGHTER]: false }),
                rollsFor("Attack damage reduction redirected damage", [2, 2]),
                (hole) => ("damageDice" in hole ? rollsTwos(hole) : undefined),
                declines,
              ],
            ),
          ),
        ).toBe(RAY_DIE);
        expect(await refusals(table, WRONG_D8)).toEqual([MISMATCH, MISMATCH]);
        await cannotCancel(table, "checkpointProgress");
        expect(
          await leavesOpen(table, answersRest(table, [rollsFor(RAY_DIE, [3])])),
        ).toBe(RESISTANCE_DIE);
        expect(await refusals(table, WRONG_D4)).toEqual([MISMATCH, MISMATCH]);
        await cannotCancel(table, "checkpointProgress");
        const deflected = await answersRest(table, [
          rollsFor(RESISTANCE_DIE, [1]),
        ]);
        // 2 + 2 and the Monk's Dexterity modifier of 3, less 3, then less 1.
        expect(fighterHp - (hitPointsOf(deflected, FIGHTER) ?? 0)).toBe(3);
        await table.goesOn();
      });
    }, 120_000);
  },
);
