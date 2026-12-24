import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { statBlockId } from "@dnd/shared/game-facts";
import * as Result from "effect/Result";
import { describe, expect, test } from "vitest";
import { ClassLevel, PositiveInteger } from "@dnd/shared/types";
import type { StatBlockRecord } from "@dnd/surface/surface/types";

import {
  statBlockCatalog,
  statBlockRecord,
} from "./battle-runtime.test-support.ts";
import {
  projectAuthoredStatBlock,
  projectAuthoredStatBlockWithCreatureType,
} from "./stat-block-authored-projection.ts";
import { wildShapeFormActionSurfaceInventory } from "./statblock-action-support.ts";
import type { BattleDruidWildShapeKnownFormSupportProfile } from "./druid-wild-shape-support-execution.ts";

const allBeastFormsProfile = {
  kind: "druidWildShapeKnownForm",
  classLevel: ClassLevel.make(20),
  knownFormRoster: {
    creatureType: "beast",
    count: 100,
    maxChallengeRating: 30,
    flySpeed: "allowed",
  },
} as const satisfies BattleDruidWildShapeKnownFormSupportProfile;

describe("extracted Stat Block parity branches", () => {
  test("reports a valid authored size choice at the projection boundary", () => {
    const source = statBlockRecord();
    const result = projectAuthoredStatBlock({
      ...source,
      statBlock: {
        ...source.statBlock,
        size: { kind: "alternatives", options: ["small", "medium"] },
      },
    });

    expect(result).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "battleStatBlockProjectionFailure",
        reason: "nonLiteralSize",
      },
    });
  });

  test("projects optional defenses, resources, senses, and authored prose", () => {
    const skeleton = projectAuthoredStatBlock(
      assertStatBlockForTest(
        statBlockCatalog,
        statBlockId("stat_block_skeleton"),
      ),
    );
    const sphinx = projectAuthoredStatBlock(
      assertStatBlockForTest(
        statBlockCatalog,
        statBlockId("stat_block_sphinx_of_wonder"),
      ),
    );

    expect(Result.isSuccess(skeleton)).toBe(true);
    expect(Result.isSuccess(sphinx)).toBe(true);
    if (Result.isFailure(skeleton) || Result.isFailure(sphinx)) return;

    expect(skeleton.success.runtime.statBlock).toMatchObject({
      savingThrowModifiers: expect.any(Array),
      vulnerabilities: { kind: "fixed", damageTypes: ["bludgeoning"] },
      immunities: {
        conditions: ["exhaustion", "poisoned"],
        damageTypes: ["poison"],
      },
    });
    expect(sphinx.success.runtime).toMatchObject({
      resources: [
        { ordinal: 1, ownership: "shared", limit: { kind: "daily", uses: 2 } },
      ],
    });
    expect(sphinx.success.presentation.orderedProcedures).toContainEqual({
      section: "reactions",
      procedureOrdinal: 1,
      name: "Burst of Ingenuity",
      description: expect.stringContaining("Trigger:"),
      kind: "textOnly",
      reason: "unsupported_procedure_family",
      resourceRefs: [1],
    });
  });

  test("projects hover, qualified darkvision, and a creature-type override", () => {
    const source = statBlockRecord();
    const record: StatBlockRecord = {
      ...source,
      statBlock: {
        ...source.statBlock,
        speeds: [
          {
            kind: "walk",
            feet: { kind: "literal", value: PositiveInteger(30) },
          },
          {
            kind: "fly",
            feet: { kind: "literal", value: PositiveInteger(60) },
            hover: true,
          },
        ],
        senses: [
          {
            kind: "darkvision",
            rangeFeet: PositiveInteger(120),
            qualifier: "unimpeded_by_magical_darkness",
          },
        ],
      },
    };

    const result = projectAuthoredStatBlockWithCreatureType(record, "fey");
    expect(Result.isSuccess(result)).toBe(true);
    if (Result.isFailure(result)) return;
    expect(result.success.runtime.statBlock).toMatchObject({
      creatureType: "fey",
      speeds: [
        { kind: "walk", feet: { kind: "literal", value: 30 } },
        { kind: "fly", feet: { kind: "literal", value: 60 }, hover: true },
      ],
      senses: [
        {
          kind: "darkvision",
          rangeFeet: 120,
          qualifier: "unimpeded_by_magical_darkness",
        },
      ],
    });
  });

  test("classifies the executable and closed Beast action-surface families", () => {
    const inventory = wildShapeFormActionSurfaceInventory({
      forms: statBlockCatalog.listStatBlocks(),
      profile: allBeastFormsProfile,
    });
    const categories = inventory.map(({ category }) => category);

    expect(categories).toEqual(
      expect.arrayContaining([
        "simpleLiteralAttackSingleDamage",
        "multiDamageComponentsOnHit",
        "traitDerivedConditionalAttackRollAdvantage",
        "printedConditionalAttackRollAdvantage",
        "attackHitTargetSizeConditionRider",
        "attackHitStraightMovementRider",
        "attackHitTimedConditionRider",
        "alternativeDamageOnHit",
        "tableOrProseOnlyTrait",
      ]),
    );
    expect(
      inventory
        .filter((entry) => "closedBoundary" in entry)
        .every((entry) => entry.closedBoundary.owner.length > 0),
    ).toBe(true);
  });

  test.each([
    {
      effect: {
        kind: "choose_success_on_failed_saving_throw",
        uses: { kind: "fixed", uses: PositiveInteger(1) },
      },
      category: "traitDerivedFailedSavingThrowSuccess",
      owner: "battle-runtime Stat Block trait failed-saving-throw success",
    },
    {
      effect: { kind: "one_reaction_on_every_turn" },
      category: "traitDerivedReactionOnEveryTurn",
      owner: "battle-runtime Stat Block trait Reaction on every turn",
    },
    {
      effect: {
        kind: "dexterity_save_for_half_damage_takes_none_or_half_unless_incapacitated",
      },
      category: "traitDerivedSaveDamageReplacement",
      owner: "battle-runtime Stat Block trait save damage replacement",
    },
    {
      effect: { kind: "has_invisible_condition" },
      category: "traitDerivedConstantCondition",
      owner: "battle-runtime Stat Block trait constant condition",
    },
    {
      effect: {
        kind: "saving_throw_success_against_magical_effects_and_spell_attack_rolls_miss",
      },
      category: "traitDerivedAutomaticMagicDefense",
      owner: "battle-runtime Stat Block trait automatic magic defense",
    },
    {
      effect: {
        kind: "multiple_heads",
        heads: PositiveInteger(5),
        headDiesAtDamageInTurn: PositiveInteger(25),
        headsGrownPerDeadHead: PositiveInteger(2),
        growthPreventedByDamageType: "fire",
        hitPointsRegainedOnGrowth: PositiveInteger(20),
      },
      category: "traitDerivedMultipleHeads",
      owner: "battle-runtime Stat Block trait multiple heads",
    },
    {
      effect: { kind: "opportunity_attack_reaction_per_head_beyond_first" },
      category: "traitDerivedOpportunityAttackReactionPerExtraHead",
      owner: "battle-runtime Stat Block trait Opportunity Attack Reactions",
    },
    {
      effect: {
        kind: "emanation_attack_roll_and_saving_throw_advantage",
        radiusFeet: PositiveInteger(10),
      },
      category: "traitDerivedEmanationAura",
      owner: "battle-runtime Stat Block trait Emanation aura",
    },
  ] as const)("closes a form's $effect.kind trait", (closed) => {
    const rat = assertStatBlockForTest(
      statBlockCatalog,
      statBlockId("stat_block_rat"),
    );
    const inventory = wildShapeFormActionSurfaceInventory({
      forms: [
        {
          ...rat,
          statBlock: {
            ...rat.statBlock,
            traits: [
              {
                name: "Synthetic Trait",
                description: "A synthetic trait description.",
                effect: closed.effect,
              },
            ],
          },
        },
      ],
      profile: allBeastFormsProfile,
    });

    expect(inventory).toContainEqual(
      expect.objectContaining({
        category: closed.category,
        closedBoundary: expect.objectContaining({ owner: closed.owner }),
      }),
    );
  });
});
