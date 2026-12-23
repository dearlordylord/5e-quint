import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { ClassLevel, PositiveInteger } from "@dnd/shared/types";
import { statBlockId } from "@dnd/shared/game-facts";
import {
  decodeCreatureImmunityDeclarationSync,
  StatBlockGmSpeedChoiceSchema,
  StatBlockProcedureEntrySchema,
  StatBlockProcedureResourceOrdinalSchema,
  StatBlockRecordSchema,
  StatBlockReactionSectionSchema,
} from "@dnd/surface/surface/schema";
import type {
  StatBlockProcedureEntry,
  StatBlockRecord,
} from "@dnd/surface/surface/types";
import { Schema } from "effect";
import * as Result from "effect/Result";
import { describe, expect, test } from "vitest";

import {
  battleAvailableDruidWildShapeKnownForms,
  battleAmmunitionStock,
  battleId,
  battleInitializationIssueMessage,
  combatantId,
  initiativeScore,
  parseSupportedUnitFeatureProfile,
  startBattle,
  wildShapeKnownFormsIssueMessage,
} from "./index.ts";
import {
  monsterMultiattackStatBlock,
  monsterResourceStatBlock,
  isNonSpellExecutableProcedureEntryOfKind,
  statBlockCatalog,
  statBlockRecord,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import { projectAuthoredStatBlock } from "./stat-block-authored-projection.ts";

const decodeProcedure = (input: unknown): StatBlockProcedureEntry =>
  Schema.decodeUnknownSync(StatBlockProcedureEntrySchema)(input);

const decodeReaction = (
  input: unknown,
): NonNullable<StatBlockRecord["statBlock"]["reactions"]>[number] => {
  const entries = Schema.decodeUnknownSync(StatBlockReactionSectionSchema)([
    input,
  ]);
  const entry = entries[0];
  if (entry === undefined) {
    throw new Error("Expected a decoded synthetic reaction procedure.");
  }
  return entry;
};

function requiredProjectionFailure(record: StatBlockRecord) {
  const result = projectAuthoredStatBlock(record);
  expect(Result.isFailure(result)).toBe(true);
  if (Result.isSuccess(result)) {
    throw new Error("Expected the synthetic Stat Block projection to fail.");
  }
  return result.failure;
}

function druidWildShapeKnownFormProfile(level = 2) {
  const profile = parseSupportedUnitFeatureProfile(
    unitLibrary.requireUnit("druid_wild_shape"),
    [{ className: "druid", level: ClassLevel.make(level) }],
  );
  if (profile?.kind !== "druidWildShapeKnownForm") {
    throw new Error("Expected the Druid Wild Shape support profile.");
  }
  return profile;
}

describe("Stat Block projection boundary coverage", () => {
  test("formats a battle-init issue and every projection failure reason", () => {
    const source = statBlockRecord();
    const firstAction = source.statBlock.actions?.[0];
    if (firstAction === undefined) {
      throw new Error("Expected the Stat Block fixture to have an action.");
    }
    const gmSpeedChoice = Schema.decodeUnknownSync(
      StatBlockGmSpeedChoiceSchema,
    )({
      kind: "gm_choice",
      alternatives: [
        { kind: "climb", feet: { kind: "literal", value: 20 } },
        { kind: "fly", feet: { kind: "literal", value: 20 } },
      ],
    });

    const projectionCases = [
      {
        reason: "nonLiteralSize" as const,
        record: {
          ...source,
          statBlock: {
            ...source.statBlock,
            size: { kind: "alternatives", options: ["small", "medium"] },
          },
        },
        message:
          "Stat Block authored projection failed: battle initialization requires a concrete Size.",
      },
      {
        reason: "unresolvedGmSpeedChoice" as const,
        record: {
          ...source,
          statBlock: {
            ...source.statBlock,
            speeds: [source.statBlock.speeds[0], gmSpeedChoice],
          },
        },
        message:
          "Stat Block authored projection failed: battle initialization requires the GM's Table Decision selecting one authored Speed alternative.",
      },
      {
        reason: "unsupportedFormRestrictedSpeed" as const,
        record: {
          ...source,
          statBlock: {
            ...source.statBlock,
            speeds: [
              source.statBlock.speeds[0],
              {
                kind: "fly",
                feet: { kind: "literal", value: PositiveInteger(40) },
                availability: {
                  kind: "forms_only",
                  forms: ["winged hybrid"],
                },
              },
            ],
          },
        },
        message:
          "Stat Block authored projection failed: battle initialization does not own the active form needed to select a form-restricted Speed.",
      },
      {
        reason: "unsupportedQualifiedConditionImmunity" as const,
        record: {
          ...source,
          statBlock: {
            ...source.statBlock,
            immunities: decodeCreatureImmunityDeclarationSync({
              qualifiedConditions: [
                {
                  condition: "charmed",
                  qualifier: "while the synthetic sigil glows",
                },
              ],
            }),
          },
        },
        message:
          "Stat Block authored projection failed: battle initialization cannot apply a qualified condition Immunity without its qualifying state.",
      },
      {
        reason: "unsupportedLairConditionalLegendaryActionUses" as const,
        record: {
          ...source,
          statBlock: {
            ...source.statBlock,
            legendaryActions: {
              uses: {
                kind: "lair_bonus",
                usesOutsideLair: PositiveInteger(3),
                additionalUsesInLair: PositiveInteger(1),
              },
              entries: [firstAction],
            },
          },
        },
        message:
          "Stat Block authored projection failed: battle initialization does not own the lair context needed to select Legendary Action uses.",
      },
    ] as const;

    for (const [index, projectionCase] of projectionCases.entries()) {
      const failure = requiredProjectionFailure(projectionCase.record);
      expect(failure).toEqual({
        tag: "battleStatBlockProjectionFailure",
        reason: projectionCase.reason,
      });

      const initialized = startBattle({
        battleId: battleId(`synthetic-projection-failure-${index}`),
        combatants: [
          {
            combatantId: combatantId(`synthetic-projection-failure-${index}`),
            unitCatalog: unitLibrary,
            statBlock: projectionCase.record,
            initiative: initiativeScore(10),
            ammunitionStocks: [],
            conditions: [],
          },
        ],
      });
      expect(Result.isFailure(initialized)).toBe(true);
      if (Result.isSuccess(initialized)) continue;
      expect(battleInitializationIssueMessage(initialized.failure)).toBe(
        projectionCase.message,
      );
    }

    const battleInit = startBattle({
      battleId: battleId("synthetic-battle-init-issue"),
      combatants: [
        {
          combatantId: combatantId("synthetic-battle-init-issue"),
          unitCatalog: unitLibrary,
          statBlock: {
            ...source,
            statBlock: {
              ...source.statBlock,
              immunities: decodeCreatureImmunityDeclarationSync({
                conditions: ["prone"],
              }),
            },
          },
          initiative: initiativeScore(10),
          ammunitionStocks: [],
          conditions: ["prone"],
        },
      ],
    });
    expect(Result.isFailure(battleInit)).toBe(true);
    if (Result.isSuccess(battleInit)) return;
    expect(battleInitializationIssueMessage(battleInit.failure)).toBe(
      "Stat Block combatant is immune to initial prone condition.",
    );
  });

  test("rejects an unresolved GM Speed choice independently of authored identity", () => {
    const source = statBlockRecord();
    const gmSpeedChoice = Schema.decodeUnknownSync(
      StatBlockGmSpeedChoiceSchema,
    )({
      kind: "gm_choice",
      alternatives: [
        { kind: "climb", feet: { kind: "literal", value: 20 } },
        { kind: "fly", feet: { kind: "literal", value: 20 } },
      ],
    });

    for (const [id, name] of [
      ["stat_block_synthetic_mire_swarm", "Synthetic Mire Swarm"],
      ["stat_block_synthetic_cloud_swarm", "Synthetic Cloud Swarm"],
    ] as const) {
      const failure = requiredProjectionFailure({
        ...source,
        id: statBlockId(id),
        name,
        statBlock: {
          ...source.statBlock,
          speeds: [source.statBlock.speeds[0], gmSpeedChoice],
        },
      });
      expect(failure.reason).toBe("unresolvedGmSpeedChoice");
    }
  });

  test("resolves authored Size choices at battle initialization", () => {
    const source = statBlockRecord();
    const alternativeSizes: StatBlockRecord = {
      ...source,
      id: statBlockId("synthetic-size-selection-stat-block"),
      name: "Synthetic Size Selection Stat Block",
      provenance: {
        kind: "synthetic-test",
        section: "stat-block-projection-boundary-coverage",
      },
      statBlock: {
        ...source.statBlock,
        size: { kind: "alternatives", options: ["small", "medium"] },
      },
    };

    const fixedSizeChoice = startBattle({
      battleId: battleId("synthetic-fixed-size-selection"),
      combatants: [
        {
          combatantId: combatantId("synthetic-fixed-size-selection"),
          unitCatalog: unitLibrary,
          statBlock: source,
          size: "medium",
          initiative: initiativeScore(10),
          ammunitionStocks: [battleAmmunitionStock("arrow", 20)],
          conditions: [],
        },
      ],
    });
    expect(Result.isFailure(fixedSizeChoice)).toBe(true);
    if (Result.isSuccess(fixedSizeChoice)) return;
    expect(fixedSizeChoice.failure).toMatchObject({
      tag: "statBlockProjectionFailure",
      failure: {
        reason: "inapplicableSizeSelection",
        selectedSize: "medium",
        authoredSize: "small",
      },
    });
    expect(battleInitializationIssueMessage(fixedSizeChoice.failure)).toBe(
      "Stat Block authored projection failed: a Size choice is inapplicable because this Stat Block has a fixed Size.",
    );

    const invalidAlternativeChoice = startBattle({
      battleId: battleId("synthetic-invalid-size-selection"),
      combatants: [
        {
          combatantId: combatantId("synthetic-invalid-size-selection"),
          unitCatalog: unitLibrary,
          statBlock: alternativeSizes,
          size: "large",
          initiative: initiativeScore(10),
          ammunitionStocks: [],
          conditions: [],
        },
      ],
    });
    expect(Result.isFailure(invalidAlternativeChoice)).toBe(true);
    if (Result.isSuccess(invalidAlternativeChoice)) return;
    expect(invalidAlternativeChoice.failure).toMatchObject({
      tag: "statBlockProjectionFailure",
      failure: {
        reason: "invalidSizeSelection",
        selectedSize: "large",
        availableSizes: ["small", "medium"],
      },
    });
    expect(
      battleInitializationIssueMessage(invalidAlternativeChoice.failure),
    ).toBe(
      "Stat Block authored projection failed: the selected Size is not authored for this Stat Block; choose one of the exposed authored alternatives.",
    );

    const validAlternativeChoice = startBattle({
      battleId: battleId("synthetic-valid-size-selection"),
      combatants: [
        {
          combatantId: combatantId("synthetic-valid-size-selection"),
          unitCatalog: unitLibrary,
          statBlock: alternativeSizes,
          size: "medium",
          initiative: initiativeScore(10),
          ammunitionStocks: [battleAmmunitionStock("arrow", 20)],
          conditions: [],
        },
      ],
    });
    expect(Result.isSuccess(validAlternativeChoice)).toBe(true);
    if (Result.isFailure(validAlternativeChoice)) return;
    expect(
      validAlternativeChoice.success.state.combatants.get(
        combatantId("synthetic-valid-size-selection"),
      )?.size,
    ).toBe("medium");
  });

  test("preserves source/target condition expiry while rejecting it from execution", () => {
    const source = statBlockRecord();
    const attack = source.statBlock.actions?.find(
      (entry) =>
        entry.kind === "executable" && entry.procedure.kind === "attack_roll",
    );
    if (
      attack === undefined ||
      attack.kind !== "executable" ||
      attack.procedure.kind !== "attack_roll"
    ) {
      throw new Error("Expected the Stat Block fixture to have an attack.");
    }

    for (const expirationKind of [
      "source_next_turn_end",
      "target_next_turn_end",
    ] as const) {
      const timedCondition = {
        kind: "apply_condition",
        condition: "poisoned",
        expiresAt: { kind: expirationKind },
      } as const;
      const timedAttack = decodeProcedure({
        ...attack,
        procedure: {
          ...attack.procedure,
          onHit: [...attack.procedure.onHit, timedCondition],
        },
      });
      expect(timedAttack).toMatchObject({
        procedure: { onHit: expect.arrayContaining([timedCondition]) },
      });

      expect(
        projectAuthoredStatBlock({
          ...source,
          id: statBlockId(`synthetic-${expirationKind}`),
          statBlock: { ...source.statBlock, actions: [timedAttack] },
        }),
      ).toEqual(
        Result.fail({
          tag: "battleStatBlockProjectionFailure",
          reason: "unsupportedProcedureBinding",
          issues: [
            {
              section: "actions",
              procedureOrdinal: attack.procedureOrdinal,
            },
          ],
        }),
      );
    }
  });

  test("rejects non-positive encoded daily limits at the Surface boundary", () => {
    const source = monsterResourceStatBlock();
    const encoded = Schema.encodeSync(StatBlockRecordSchema)(source);
    const resources = encoded.statBlock.resources;
    if (resources === undefined) {
      throw new Error("Expected encoded Stat Block resources.");
    }
    const malformedDaily = {
      ...encoded,
      statBlock: {
        ...encoded.statBlock,
        resources: resources.map((resource) =>
          resource.limit.kind === "daily"
            ? { ...resource, limit: { ...resource.limit, uses: 0 } }
            : resource,
        ),
      },
    };
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(StatBlockRecordSchema)(malformedDaily),
      ),
    ).toBe(true);
  });

  test("retains save proficiencies and admits a form without actions", () => {
    const source = statBlockRecord();
    const {
      actions: _actions,
      bonusActions: _bonusActions,
      reactions: _reactions,
      legendaryActions: _legendaryActions,
      ...statBlockWithoutProcedures
    } = source.statBlock;
    const withSaveProficiency: StatBlockRecord = {
      ...source,
      id: statBlockId("synthetic_save_proficiency_form"),
      provenance: {
        kind: "synthetic-test",
        section: "stat-block-projection-boundary-coverage",
      },
      statBlock: {
        ...statBlockWithoutProcedures,
        saveProficiencies: ["dex"],
      },
    };

    const projected = projectAuthoredStatBlock(withSaveProficiency);
    expect(Result.isSuccess(projected)).toBe(true);
    if (Result.isSuccess(projected)) {
      expect(projected.success.runtime.statBlock.saveProficiencies).toEqual([
        "dex",
      ]);
      expect(projected.success.runtime.procedures).toEqual([]);
    }
  });

  test("rejects misplaced Multiattacks", () => {
    const multiattack = monsterMultiattackStatBlock();
    const multiattackEntry = multiattack.statBlock.actions?.find(
      (entry) =>
        entry.kind === "executable" && entry.procedure.kind === "multiattack",
    );
    if (multiattackEntry === undefined) {
      throw new Error("Expected a synthetic Multiattack procedure.");
    }
    const misplaced: StatBlockRecord = {
      ...multiattack,
      id: statBlockId("synthetic_misplaced_multiattack_form"),
      name: "Synthetic Misplaced Multiattack Form",
      provenance: {
        kind: "synthetic-test",
        section: "stat-block-projection-boundary-coverage",
      },
      statBlock: {
        ...multiattack.statBlock,
        bonusActions: [multiattackEntry],
      },
    };
    expect(projectAuthoredStatBlock(misplaced)).toEqual(
      Result.fail({
        tag: "battleStatBlockProjectionFailure",
        reason: "unsupportedProcedureBinding",
        issues: [
          {
            section: "bonusActions",
            procedureOrdinal: multiattackEntry.procedureOrdinal,
          },
        ],
      }),
    );
  });

  test("rejects a non-positive encoded Multiattack count at the Surface boundary", () => {
    const source = monsterMultiattackStatBlock();
    const multiattack = source.statBlock.actions?.find(
      (entry) =>
        entry.kind === "executable" && entry.procedure.kind === "multiattack",
    );
    if (
      multiattack === undefined ||
      multiattack.kind !== "executable" ||
      multiattack.procedure.kind !== "multiattack"
    ) {
      throw new Error("Expected the synthetic Multiattack procedure.");
    }
    const firstDispatch = multiattack.procedure.dispatches[0];
    if (firstDispatch === undefined) {
      throw new Error("Expected the synthetic Multiattack dispatch.");
    }
    const encoded = Schema.encodeSync(StatBlockRecordSchema)(source);
    const actions = encoded.statBlock.actions;
    if (actions === undefined) {
      throw new Error("Expected encoded synthetic Multiattack actions.");
    }
    const record = {
      ...encoded,
      statBlock: {
        ...encoded.statBlock,
        actions: actions.map((entry) =>
          entry.procedureOrdinal === multiattack.procedureOrdinal &&
          entry.kind === "executable" &&
          entry.procedure.kind === "multiattack"
            ? {
                ...entry,
                procedure: {
                  ...entry.procedure,
                  dispatches: [
                    {
                      ...firstDispatch,
                      count: { kind: "literal", value: 0 },
                    },
                    ...entry.procedure.dispatches.slice(1),
                  ],
                },
              }
            : entry,
        ),
      },
    };

    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(StatBlockRecordSchema)(record),
      ),
    ).toBe(true);
  });

  test("accumulates unsupported executable procedure locations", () => {
    const source = statBlockRecord();
    const unsupportedProcedures: StatBlockRecord["statBlock"] = {
      ...source.statBlock,
      actions: [
        decodeProcedure({
          kind: "executable",
          procedureOrdinal: 1,
          procedure: {
            kind: "save",
            name: "Synthetic Save Procedure",
            ability: "dex",
            dc: { kind: "fixed", dc: 12 },
            target: { kind: "one_creature_in_range", rangeFeet: 5 },
            onFail: {
              kind: "damage",
              damageType: "bludgeoning",
              amount: { kind: "fixed", static: 1 },
            },
            onSuccess: { kind: "half_damage" },
          },
          resourceRefs: { kind: "none" },
        }),
      ],
      bonusActions: [
        decodeProcedure({
          kind: "executable",
          procedureOrdinal: 2,
          procedure: {
            kind: "support",
            name: "Synthetic Support Procedure",
            target: "self",
            effect: {
              kind: "damage",
              damageType: "bludgeoning",
              amount: { kind: "fixed", static: 1 },
            },
          },
          resourceRefs: { kind: "none" },
        }),
      ],
      reactions: [
        decodeReaction({
          kind: "executable",
          procedureOrdinal: 3,
          trigger: { kind: "hit_by_attack_roll" },
          procedure: {
            kind: "spellcasting",
            name: "Synthetic Spellcasting Procedure",
            ability: "int",
            groups: [
              {
                kind: "at_will",
                resourceRefs: { kind: "none" },
                spells: [{ spellId: "unit_spell_synthetic_mending" }],
              },
            ],
          },
          resourceRefs: { kind: "none" },
        }),
      ],
    };
    const record: StatBlockRecord = {
      ...source,
      statBlock: unsupportedProcedures,
    };

    const failure = requiredProjectionFailure(record);
    expect(failure).toEqual({
      tag: "battleStatBlockProjectionFailure",
      reason: "unsupportedProcedureBinding",
      issues: [
        { section: "actions", procedureOrdinal: 1 },
        { section: "bonusActions", procedureOrdinal: 2 },
        { section: "reactions", procedureOrdinal: 3 },
      ],
    });

    const initialized = startBattle({
      battleId: battleId("synthetic-unsupported-procedures"),
      combatants: [
        {
          combatantId: combatantId("synthetic-unsupported-procedures"),
          unitCatalog: unitLibrary,
          statBlock: record,
          initiative: initiativeScore(10),
          ammunitionStocks: [],
          conditions: [],
        },
      ],
    });
    expect(Result.isFailure(initialized)).toBe(true);
    if (Result.isSuccess(initialized)) return;
    expect(battleInitializationIssueMessage(initialized.failure)).toBe(
      "Stat Block authored projection failed in actions procedure 1, bonusActions procedure 2, reactions procedure 3: the procedure binding is not supported by battle execution.",
    );
  });

  test("formats scalar Wild Shape projection failures through the public admission boundary", () => {
    const source = assertStatBlockForTest(
      statBlockCatalog,
      statBlockId("stat_block_rat"),
    );
    const firstAction = source.statBlock.actions?.[0];
    if (firstAction === undefined) {
      throw new Error("Expected the Wild Shape fixture to have an action.");
    }

    const cases = [
      {
        reason: "unsupportedLairConditionalLegendaryActionUses" as const,
        record: {
          ...source,
          statBlock: {
            ...source.statBlock,
            legendaryActions: {
              uses: {
                kind: "lair_bonus",
                usesOutsideLair: PositiveInteger(3),
                additionalUsesInLair: PositiveInteger(1),
              },
              entries: [firstAction],
            },
          },
        },
        message:
          "Druid Wild Shape battle forms cannot select lair-conditional Legendary Action uses without lair context.",
      },
      {
        reason: "unsupportedFormRestrictedSpeed" as const,
        record: {
          ...source,
          statBlock: {
            ...source.statBlock,
            speeds: [
              source.statBlock.speeds[0],
              {
                kind: "climb",
                feet: { kind: "literal", value: PositiveInteger(30) },
                availability: {
                  kind: "forms_only",
                  forms: ["synthetic climbing form"],
                },
              },
            ],
          },
        },
        message:
          "Druid Wild Shape battle forms require an active form before selecting form-restricted Speeds.",
      },
      {
        reason: "unsupportedQualifiedConditionImmunity" as const,
        record: {
          ...source,
          statBlock: {
            ...source.statBlock,
            immunities: decodeCreatureImmunityDeclarationSync({
              qualifiedConditions: [
                {
                  condition: "charmed",
                  qualifier: "while the synthetic sigil glows",
                },
              ],
            }),
          },
        },
        message:
          "Druid Wild Shape battle forms cannot apply a qualified condition Immunity without its qualifying state.",
      },
    ] as const;
    const profile = druidWildShapeKnownFormProfile();

    for (const projectionCase of cases) {
      const result = battleAvailableDruidWildShapeKnownForms({
        profile,
        forms: [projectionCase.record],
      });
      expect(result).toEqual(
        Result.fail({
          tag: "battleDruidWildShapeKnownFormsIssue",
          issues: [
            {
              tag: "battleDruidWildShapeKnownFormIssue",
              statBlockId: projectionCase.record.id,
              reason: projectionCase.reason,
            },
          ],
        }),
      );
      if (Result.isFailure(result)) {
        expect(wildShapeKnownFormsIssueMessage(result.failure.issues)).toBe(
          projectionCase.message,
        );
      }
    }
  });

  test("reports duplicate identities and challenge-rating eligibility at admission", () => {
    const source = assertStatBlockForTest(
      statBlockCatalog,
      statBlockId("stat_block_rat"),
    );
    const profile = druidWildShapeKnownFormProfile();

    const duplicate = battleAvailableDruidWildShapeKnownForms({
      profile,
      forms: [source, source],
    });
    expect(duplicate).toEqual(
      Result.fail({
        tag: "battleDruidWildShapeKnownFormsIssue",
        issues: [
          {
            tag: "battleDruidWildShapeKnownFormIssue",
            statBlockId: source.id,
            reason: "duplicateFormIdentity",
          },
        ],
      }),
    );
    if (Result.isFailure(duplicate)) {
      expect(wildShapeKnownFormsIssueMessage(duplicate.failure.issues)).toBe(
        "Druid Wild Shape battle initialization requires distinct available known forms.",
      );
    }

    const tooDifficult = battleAvailableDruidWildShapeKnownForms({
      profile,
      forms: [{ ...source, challengeRating: 1 }],
    });
    expect(tooDifficult).toEqual(
      Result.fail({
        tag: "battleDruidWildShapeKnownFormsIssue",
        issues: [
          {
            tag: "battleDruidWildShapeKnownFormIssue",
            statBlockId: source.id,
            reason: "ineligible",
            eligibilityIssue: "challengeRating",
          },
        ],
      }),
    );
    if (Result.isFailure(tooDifficult)) {
      expect(wildShapeKnownFormsIssueMessage(tooDifficult.failure.issues)).toBe(
        "Druid Wild Shape battle forms cannot exceed the Druid's maximum Challenge Rating.",
      );
    }
  });

  test("skips unsupported traits and reports prohibited Fly Speed", () => {
    const source = assertStatBlockForTest(
      statBlockCatalog,
      statBlockId("stat_block_rat"),
    );
    const profile = druidWildShapeKnownFormProfile();
    const unsupportedTraitForm: StatBlockRecord = {
      ...source,
      id: statBlockId("synthetic_unsupported_trait_form"),
      name: "Synthetic Unsupported Trait Form",
      provenance: {
        kind: "synthetic-test",
        section: "stat-block-projection-boundary-coverage",
      },
      statBlock: {
        ...source.statBlock,
        traits: [
          {
            name: "Synthetic Unsupported Trait",
            description: "A synthetic unsupported trait.",
            effect: {
              kind: "caster_shared_resistance",
              chosenFrom: "resistances_list",
            },
          },
        ],
      },
    };
    const skipped = battleAvailableDruidWildShapeKnownForms({
      profile,
      forms: [unsupportedTraitForm],
    });
    expect(skipped).toEqual(Result.succeed([]));

    const flyingForm: StatBlockRecord = {
      ...source,
      id: statBlockId("synthetic_flying_form"),
      name: "Synthetic Flying Form",
      provenance: {
        kind: "synthetic-test",
        section: "stat-block-projection-boundary-coverage",
      },
      statBlock: {
        ...source.statBlock,
        speeds: [
          ...source.statBlock.speeds,
          {
            kind: "fly",
            feet: { kind: "literal", value: PositiveInteger(30) },
          },
        ],
      },
    };
    const ineligible = battleAvailableDruidWildShapeKnownForms({
      profile,
      forms: [flyingForm],
    });
    expect(ineligible).toEqual(
      Result.fail({
        tag: "battleDruidWildShapeKnownFormsIssue",
        issues: [
          {
            tag: "battleDruidWildShapeKnownFormIssue",
            statBlockId: flyingForm.id,
            reason: "ineligible",
            eligibilityIssue: "flySpeed",
          },
        ],
      }),
    );
    if (Result.isFailure(ineligible)) {
      expect(wildShapeKnownFormsIssueMessage(ineligible.failure.issues)).toBe(
        "Druid Wild Shape battle forms cannot have a Fly Speed at this Druid level.",
      );
    }

    const gmFlyAlternativeForm: StatBlockRecord = {
      ...source,
      id: statBlockId("synthetic_gm_fly_alternative_form"),
      name: "Synthetic GM Fly Alternative Form",
      provenance: {
        kind: "synthetic-test",
        section: "stat-block-projection-boundary-coverage",
      },
      statBlock: {
        ...source.statBlock,
        speeds: [
          ...source.statBlock.speeds,
          Schema.decodeUnknownSync(StatBlockGmSpeedChoiceSchema)({
            kind: "gm_choice",
            alternatives: [
              { kind: "climb", feet: { kind: "literal", value: 30 } },
              { kind: "fly", feet: { kind: "literal", value: 30 } },
            ],
          }),
        ],
      },
    };
    expect(
      battleAvailableDruidWildShapeKnownForms({
        profile,
        forms: [gmFlyAlternativeForm],
      }),
    ).toEqual(
      Result.fail({
        tag: "battleDruidWildShapeKnownFormsIssue",
        issues: [
          {
            tag: "battleDruidWildShapeKnownFormIssue",
            statBlockId: gmFlyAlternativeForm.id,
            reason: "ineligible",
            eligibilityIssue: "flySpeed",
          },
        ],
      }),
    );

    const unresolved = battleAvailableDruidWildShapeKnownForms({
      profile: druidWildShapeKnownFormProfile(8),
      forms: [gmFlyAlternativeForm],
    });
    expect(unresolved).toEqual(
      Result.fail({
        tag: "battleDruidWildShapeKnownFormsIssue",
        issues: [
          {
            tag: "battleDruidWildShapeKnownFormIssue",
            statBlockId: gmFlyAlternativeForm.id,
            reason: "unresolvedGmSpeedChoice",
          },
        ],
      }),
    );
    if (Result.isFailure(unresolved)) {
      expect(wildShapeKnownFormsIssueMessage(unresolved.failure.issues)).toBe(
        "Druid Wild Shape battle forms require the GM's Table Decision selecting one authored Speed alternative.",
      );
    }
  });

  test("reports a Wild Shape form whose damage type choice is open", () => {
    const source = assertStatBlockForTest(
      statBlockCatalog,
      statBlockId("stat_block_rat"),
    );
    const openChoiceForm: StatBlockRecord = {
      ...source,
      id: statBlockId("synthetic_open_damage_type_form"),
      name: "Synthetic Open Damage Type Form",
      provenance: {
        kind: "synthetic-test",
        section: "stat-block-projection-boundary-coverage",
      },
      statBlock: {
        ...source.statBlock,
        resistances: { kind: "choose_one_from", options: ["acid", "cold"] },
      },
    };
    const result = battleAvailableDruidWildShapeKnownForms({
      profile: druidWildShapeKnownFormProfile(),
      forms: [openChoiceForm],
    });
    expect(result).toEqual(
      Result.fail({
        tag: "battleDruidWildShapeKnownFormsIssue",
        issues: [
          {
            tag: "battleDruidWildShapeKnownFormIssue",
            statBlockId: openChoiceForm.id,
            reason: "unresolvedDamageTypeChoice",
          },
        ],
      }),
    );
    if (Result.isFailure(result)) {
      expect(wildShapeKnownFormsIssueMessage(result.failure.issues)).toBe(
        "Druid Wild Shape battle forms require settled Resistances.",
      );
    }
  });

  test("accumulates independent Wild Shape resource failures across forms", () => {
    const source = monsterResourceStatBlock();
    const resources = source.statBlock.resources;
    const firstAction = source.statBlock.actions?.[0];
    if (
      resources === undefined ||
      firstAction === undefined ||
      !isNonSpellExecutableProcedureEntryOfKind(firstAction, "attack_roll")
    ) {
      throw new Error("Expected synthetic resource-backed form fixture.");
    }
    const duplicateResourceForm: StatBlockRecord = {
      ...source,
      id: statBlockId("synthetic_wild_shape_duplicate_resource_form"),
      statBlock: {
        ...source.statBlock,
        creatureType: "beast",
        resources: [resources[0]!, resources[0]!, resources[1]!] as const,
      },
    };
    const missingOrdinal = Schema.decodeUnknownSync(
      StatBlockProcedureResourceOrdinalSchema,
    )(99);
    const missingResourceForm: StatBlockRecord = {
      ...source,
      id: statBlockId("synthetic_wild_shape_missing_resource_form"),
      statBlock: {
        ...source.statBlock,
        creatureType: "beast",
        actions: [
          {
            ...firstAction,
            resourceRefs: { kind: "some", ordinals: [missingOrdinal] },
          },
          ...(source.statBlock.actions?.slice(1) ?? []),
        ],
      },
    };
    const result = battleAvailableDruidWildShapeKnownForms({
      profile: druidWildShapeKnownFormProfile(),
      forms: [duplicateResourceForm, missingResourceForm],
    });
    expect(result).toEqual(
      Result.fail({
        tag: "battleDruidWildShapeKnownFormsIssue",
        issues: [
          {
            tag: "battleDruidWildShapeKnownFormIssue",
            statBlockId: duplicateResourceForm.id,
            reason: "resourceGraph",
            issues: [
              {
                kind: "duplicateResourceOrdinal",
                ordinal: resources[0]!.ordinal,
              },
            ],
          },
          {
            tag: "battleDruidWildShapeKnownFormIssue",
            statBlockId: missingResourceForm.id,
            reason: "resourceGraph",
            issues: [
              { kind: "missingResourceDeclaration", ordinal: missingOrdinal },
            ],
          },
        ],
      }),
    );
    const initialized = startBattle({
      battleId: battleId("synthetic-resource-graph-issue"),
      combatants: [
        {
          combatantId: combatantId("synthetic-resource-graph-issue"),
          unitCatalog: unitLibrary,
          statBlock: missingResourceForm,
          initiative: initiativeScore(10),
          ammunitionStocks: [],
          conditions: [],
        },
      ],
    });
    expect(Result.isFailure(initialized)).toBe(true);
    if (Result.isFailure(initialized)) {
      expect(battleInitializationIssueMessage(initialized.failure)).toBe(
        "Battle runtime requires Stat Block procedure resource reference 99 to match a declared resource.",
      );
    }
    if (Result.isFailure(result)) {
      expect(wildShapeKnownFormsIssueMessage(result.failure.issues)).toBe(
        "resource declaration ordinal 1 is duplicated; resource reference 99 is missing",
      );
    }
  });
});
