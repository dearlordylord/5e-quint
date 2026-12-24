// RAW-COVERAGE: verification-owner:runtime-test RAW-STAT-BLOCK-SPELLCASTING-PROCEDURE-001
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test stat-block.spellcasting.procedure
// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.SPELLCASTING_PROCEDURE
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import * as Result from "effect/Result";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { statBlockId } from "@dnd/shared/game-facts";
import { PositiveInteger } from "@dnd/shared/types";
import {
  StatBlockProcedureOrdinalSchema,
  StatBlockRecordSchema,
  StatBlockProcedureResourceOrdinalSchema,
} from "@dnd/surface/surface/schema";
import type {
  StatBlockProcedureEntry,
  StandaloneStatBlock,
  StatBlockRecord,
} from "@dnd/surface/surface/types";

import {
  battleAmmunitionStock,
  battleInitializationIssueMessage,
  battleExecutionScopeOrdinal,
  battleId,
  combatantId,
  discoverBattleActsWithStatBlockProjectionIssues,
  initiativeScore,
  projectAuthoredStatBlock,
  startBattle,
} from "./index.ts";
import {
  unitLibrary,
  admittedStatBlockSource,
  nonSpellExecutableProcedureEntry,
  isNonSpellExecutableProcedureEntryOfKind,
  statBlockCatalog,
  monsterMultiattackStatBlock,
  statBlockRecord,
} from "./battle-runtime.test-support.ts";
import { syntheticSpellcastingProcedureEntry } from "./stat-block-spellcasting-procedure.test-support.ts";
import { statBlockExecutionAdmissionCohort } from "./stat-block-execution.ts";
import { statBlockAttackActionOptions } from "./stat-block-execution-state.ts";
import { attackExecutionSelectionForOption } from "./battle-action-options.ts";
import { statBlockAttackDamageSelectionUsesOnlyComponentNotation } from "./stat-block-attack-damage-selection.ts";
import {
  statBlockTraitSavingThrowRollModes,
  statBlockTraitStateAttackRollModes,
} from "./statblock-action-execution-support.ts";
import {
  statBlockTraitsAreSupported,
  supportedStatBlockTraitAttackRollModes,
} from "./statblock-action-support.ts";

const authoredOrdinal = (value: number) =>
  Schema.decodeUnknownSync(StatBlockProcedureOrdinalSchema)(value);
const authoredResourceOrdinal = (value: number) =>
  Schema.decodeUnknownSync(StatBlockProcedureResourceOrdinalSchema)(value);

function initializedStatBlock(source: StatBlockRecord) {
  return {
    combatantId: combatantId("stat-block-projection-actor"),
    unitCatalog: unitLibrary,
    statBlock: source,
    initiative: initiativeScore(10),
    ammunitionStocks: [battleAmmunitionStock("arrow", 20)],
    conditions: [],
  };
}

function startedStatBlock(source: StatBlockRecord) {
  const started = startBattle({
    battleId: battleId("stat-block-projection"),
    combatants: [initializedStatBlock(source)],
  });
  if (Result.isFailure(started)) {
    throw new Error(
      `Expected Stat Block battle start: ${battleInitializationIssueMessage(started.failure)}`,
    );
  }
  return started.success;
}

function mechanicalActs(session: ReturnType<typeof startedStatBlock>) {
  return discoverBattleActsWithStatBlockProjectionIssues(session).acts.map(
    ({ subject, initialHoles }) => ({ subject, initialHoles }),
  );
}

function mechanicalProjection(session: ReturnType<typeof startedStatBlock>) {
  const actor = session.state.combatants.get(
    combatantId("stat-block-projection-actor"),
  );
  if (actor === undefined || actor.origin.kind !== "statBlock") {
    throw new Error("Expected a Stat Block projection actor.");
  }
  return {
    maxHp: actor.maxHp,
    armorClass: actor.armorClass,
    size: actor.size,
    mechanics: actor.origin.mechanics,
    execution: actor.origin.execution,
  };
}

describe("generic Stat Block projection", () => {
  test("admits authored mechanics and presentation as one operation", () => {
    const source = statBlockRecord();
    const actorId = combatantId("authored-stat-block");
    const started = startBattle({
      battleId: battleId("authored-stat-block"),
      combatants: [
        {
          combatantId: combatantId("authored-stat-block"),
          unitCatalog: unitLibrary,
          statBlock: source,
          initiative: initiativeScore(10),
          ammunitionStocks: [battleAmmunitionStock("arrow", 20)],
          conditions: [],
        },
      ],
    });

    expect(
      Result.isSuccess(started),
      Result.isFailure(started)
        ? battleInitializationIssueMessage(started.failure)
        : undefined,
    ).toBe(true);
    if (Result.isFailure(started)) return;
    const actor = started.success.state.combatants.get(actorId);
    expect(actor?.origin.kind).toBe("statBlock");
    if (actor?.origin.kind !== "statBlock") return;
    expect(actor.origin.execution.procedureBindings).not.toHaveLength(0);
    expect(started.success.context.statBlocks.get(actorId)?.displayName).toBe(
      source.name,
    );
  });

  test("keeps authored projection failure distinct from battle init failure", () => {
    const source = statBlockRecord();
    const started = startBattle({
      battleId: battleId("nonliteral-authored-stat-block"),
      combatants: [
        {
          combatantId: combatantId("nonliteral-authored-stat-block"),
          unitCatalog: unitLibrary,
          statBlock: {
            ...source,
            statBlock: {
              ...source.statBlock,
              size: { kind: "alternatives", options: ["small", "medium"] },
            },
          },
          initiative: initiativeScore(10),
          ammunitionStocks: [],
          conditions: [],
        },
      ],
    });

    expect(started).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "statBlockProjectionFailure",
        combatantId: "nonliteral-authored-stat-block",
        ownerPath: ["initialCombatants", 0],
        failure: { reason: "nonLiteralSize" },
      },
    });
  });

  test("retains mandatory authored presentation at initialization", () => {
    const source = statBlockRecord();
    const actorId = combatantId("stat-block-with-presentation");
    const started = startBattle({
      battleId: battleId("stat-block-with-presentation"),
      combatants: [
        {
          combatantId: actorId,
          unitCatalog: unitLibrary,
          statBlock: source,
          initiative: initiativeScore(10),
          ammunitionStocks: [battleAmmunitionStock("arrow", 20)],
          conditions: [],
        },
      ],
    });
    expect(Result.isSuccess(started)).toBe(true);
    if (Result.isFailure(started)) return;
    expect(started.success.context.statBlocks.get(actorId)?.displayName).toBe(
      source.name,
    );
  });

  test("keeps text-only traits separate from typed trait support", () => {
    const untyped = [
      {
        name: "Coordinated Strike",
        description:
          "The form has Advantage on attack rolls against a creature if an ally is next to the creature.",
      },
    ] satisfies NonNullable<StandaloneStatBlock["traits"]>;
    const typed = [
      {
        ...untyped[0],
        effect: {
          kind: "attack_roll_advantage_when_non_incapacitated_ally_within_5_feet_of_target" as const,
        },
      },
    ] satisfies NonNullable<StandaloneStatBlock["traits"]>;
    const unsupported = [
      {
        ...untyped[0],
        effect: {
          kind: "caster_shared_resistance" as const,
          chosenFrom: "resistances_list" as const,
        },
      },
    ] satisfies NonNullable<StandaloneStatBlock["traits"]>;

    const typedSavingThrow = [
      {
        name: "Warded Mind",
        description:
          "The form has Advantage on saving throws against spells and other magical effects.",
        effect: {
          kind: "saving_throw_advantage_against_spell_or_other_magical_effect" as const,
        },
      },
    ] satisfies NonNullable<StandaloneStatBlock["traits"]>;

    const typedBloodied = [
      {
        name: "Bloodied Frenzy",
        description:
          "While Bloodied, the form has Advantage on attack rolls and saving throws.",
        effect: {
          kind: "attack_roll_and_saving_throw_advantage_while_bloodied" as const,
        },
      },
    ] satisfies NonNullable<StandaloneStatBlock["traits"]>;

    expect(statBlockTraitsAreSupported(typedBloodied)).toBe(true);
    expect(
      supportedStatBlockTraitAttackRollModes(typedBloodied),
    ).toBeUndefined();
    expect(statBlockTraitStateAttackRollModes(typedBloodied)).toEqual([
      { mode: "advantage", predicate: "whileBloodied", attackRolls: "any" },
    ]);
    expect(statBlockTraitSavingThrowRollModes(typedBloodied)).toEqual([
      { mode: "advantage", predicate: "whileBloodied" },
    ]);
    expect(statBlockTraitStateAttackRollModes(typedSavingThrow)).toEqual([]);
    expect(statBlockTraitStateAttackRollModes(undefined)).toEqual([]);
    expect(statBlockTraitsAreSupported(typedSavingThrow)).toBe(true);
    expect(
      supportedStatBlockTraitAttackRollModes(typedSavingThrow),
    ).toBeUndefined();
    expect(statBlockTraitSavingThrowRollModes(typedSavingThrow)).toEqual([
      { mode: "advantage", predicate: "againstSpellOrOtherMagicalEffect" },
    ]);
    expect(statBlockTraitSavingThrowRollModes(typed)).toEqual([]);
    expect(statBlockTraitSavingThrowRollModes(undefined)).toEqual([]);
    expect(statBlockTraitsAreSupported(untyped)).toBe(true);
    expect(statBlockTraitsAreSupported(typed)).toBe(true);
    expect(statBlockTraitsAreSupported(unsupported)).toBe(false);
    expect(supportedStatBlockTraitAttackRollModes(untyped)).toBeUndefined();
    expect(supportedStatBlockTraitAttackRollModes(typed)).toEqual([
      {
        mode: "advantage",
        predicate: "nonIncapacitatedAllyWithin5FeetOfTarget",
      },
    ]);
    expect(supportedStatBlockTraitAttackRollModes(unsupported)).toBeUndefined();
  });

  test("admits a static-only authored damage amount as a static attack option", () => {
    const cat = assertStatBlockForTest(
      statBlockCatalog,
      statBlockId("stat_block_cat"),
    );
    const projected = projectAuthoredStatBlock(cat);
    expect(Result.isSuccess(projected)).toBe(true);
    if (Result.isFailure(projected)) return;

    const [admission] = statBlockExecutionAdmissionCohort(
      battleId("static-only-authored-damage"),
      combatantId("static-only-authored-damage"),
      [admittedStatBlockSource(cat)],
      battleExecutionScopeOrdinal(0),
    ).admissions;
    const scratchBinding = admission.execution.procedureBindings.find(
      (binding) =>
        binding.procedure.kind === "attack" &&
        binding.procedure.procedureOrdinal === 1,
    );
    expect(scratchBinding).toBeDefined();
    if (scratchBinding === undefined) return;
    const scratch = statBlockAttackActionOptions(admission.execution).find(
      (option) =>
        option.procedureRef === scratchBinding.procedureRef &&
        statBlockAttackDamageSelectionUsesOnlyComponentNotation(
          attackExecutionSelectionForOption(option).statBlockDamageSelection,
          "static",
        ),
    );

    expect(scratch).toMatchObject({
      kind: "statBlockAttack",
      attack: {
        onHit: {
          damage: {
            baseComponents: [
              {
                kind: "fixed",
                amount: 1,
              },
            ],
          },
        },
      },
    });
  });

  test("rejects an authored Multiattack targeting a text-only action", () => {
    const source = statBlockRecord();
    const attack = source.statBlock.actions?.[0];
    if (
      attack === undefined ||
      !isNonSpellExecutableProcedureEntryOfKind(attack, "attack_roll")
    ) {
      throw new Error("Expected an authored action attack.");
    }
    const withUnsupportedDispatch: StatBlockRecord = {
      ...source,
      id: statBlockId("synthetic-multiattack-unsupported-target"),
      name: "Synthetic Multiattacker",
      statBlock: {
        ...source.statBlock,
        actions: [
          attack,
          {
            kind: "textOnly",
            procedureOrdinal: authoredOrdinal(2),
            name: "Unresolved Action",
            description: "The creature uses an unresolved action.",
            reason: "required_table_adjudication",
            resourceRefs: { kind: "none" },
          },
          {
            kind: "executable",
            procedureOrdinal: authoredOrdinal(3),
            procedure: {
              kind: "multiattack",
              name: "Synthetic Routine",
              dispatches: [
                {
                  procedureOrdinal: authoredOrdinal(2),
                  count: { kind: "literal", value: PositiveInteger(1) },
                },
              ],
            },
            resourceRefs: { kind: "none" },
          },
        ],
      },
    };

    const projected = projectAuthoredStatBlock(withUnsupportedDispatch);
    expect(Result.isFailure(projected)).toBe(true);
    if (Result.isSuccess(projected)) return;
    expect(projected.failure).toEqual({
      tag: "battleStatBlockProjectionFailure",
      reason: "unsupportedProcedureBinding",
      issues: [{ section: "actions", procedureOrdinal: authoredOrdinal(3) }],
    });
  });

  test("rejects an authored Multiattack targeting an unsupported executable attack", () => {
    const source = statBlockRecord();
    const attack = source.statBlock.actions?.[0];
    if (
      attack === undefined ||
      !isNonSpellExecutableProcedureEntryOfKind(attack, "attack_roll")
    ) {
      throw new Error("Expected an authored action attack.");
    }
    const unsupportedAttack = {
      ...attack,
      procedure: {
        ...attack.procedure,
        multiattackCount: {
          kind: "literal" as const,
          value: PositiveInteger(2),
        },
      },
    };
    const multiattack = nonSpellExecutableProcedureEntry(3, {
      kind: "multiattack",
      name: "Synthetic Routine",
      dispatches: [
        {
          procedureOrdinal: attack.procedureOrdinal,
          count: { kind: "literal", value: PositiveInteger(1) },
        },
      ],
    });
    const projected = projectAuthoredStatBlock({
      ...source,
      id: statBlockId("synthetic-multiattack-unsupported-attack"),
      statBlock: {
        ...source.statBlock,
        actions: [unsupportedAttack, multiattack],
      },
    });
    expect(Result.isFailure(projected)).toBe(true);
    if (Result.isSuccess(projected)) return;
    expect(projected.failure).toEqual({
      tag: "battleStatBlockProjectionFailure",
      reason: "unsupportedProcedureBinding",
      issues: [
        { section: "actions", procedureOrdinal: attack.procedureOrdinal },
        {
          section: "actions",
          procedureOrdinal: multiattack.procedureOrdinal,
        },
      ],
    });
  });

  test("rejects an encoded Multiattack with a non-positive dispatch count", () => {
    const encoded = Schema.encodeSync(StatBlockRecordSchema)(
      monsterMultiattackStatBlock(),
    );
    const actions = encoded.statBlock.actions;
    if (actions === undefined) {
      throw new Error("Expected encoded synthetic Multiattack actions.");
    }
    const malformed = {
      ...encoded,
      statBlock: {
        ...encoded.statBlock,
        actions: actions.map((entry) =>
          entry.kind === "executable" && entry.procedure.kind === "multiattack"
            ? {
                ...entry,
                procedure: {
                  ...entry.procedure,
                  dispatches: entry.procedure.dispatches.map((dispatch) => ({
                    ...dispatch,
                    count: { kind: "literal" as const, value: 0 },
                  })),
                },
              }
            : entry,
        ),
      },
    };

    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(StatBlockRecordSchema)(malformed),
      ),
    ).toBe(true);
  });

  test("renamed equivalent mechanics project to the same creature facts and Acts", () => {
    const source = statBlockRecord();
    const renamed = {
      ...source,
      id: statBlockId("synthetic-stat-block-projection"),
      name: "Synthetic Projection Shape",
      statBlock: {
        ...source.statBlock,
        displayName: "Synthetic Projection Shape",
      },
    };

    const originalSession = startedStatBlock(source);
    const renamedSession = startedStatBlock(renamed);

    expect(mechanicalProjection(originalSession)).toEqual(
      mechanicalProjection(renamedSession),
    );
    expect(mechanicalActs(originalSession)).toEqual(
      mechanicalActs(renamedSession),
    );
    expect(
      discoverBattleActsWithStatBlockProjectionIssues(originalSession)
        .statBlockProjectionIssues,
    ).toEqual([]);
    expect(
      discoverBattleActsWithStatBlockProjectionIssues(renamedSession)
        .statBlockProjectionIssues,
    ).toEqual([]);
  });

  test("rejects every unsupported executable section binding", () => {
    const source = statBlockRecord();
    const actionAttack = source.statBlock.actions?.find(
      (entry) =>
        entry.kind === "executable" && entry.procedure.kind === "attack_roll",
    );
    if (actionAttack === undefined) {
      throw new Error("Expected a fixture action attack.");
    }
    const reusedAcrossSections: StatBlockRecord = {
      ...source,
      id: statBlockId("synthetic-reused-action-attack"),
      statBlock: {
        ...source.statBlock,
        bonusActions: [
          actionAttack,
          {
            kind: "executable",
            procedureOrdinal: authoredOrdinal(2),
            procedure: {
              kind: "action_option",
              name: "Synthetic Unsupported Bonus Action",
              options: ["dash"],
            },
            resourceRefs: { kind: "none" },
          },
        ],
      },
    };

    const projected = projectAuthoredStatBlock(reusedAcrossSections);
    expect(Result.isFailure(projected)).toBe(true);
    if (Result.isSuccess(projected)) return;
    expect(projected.failure.reason).toBe("unsupportedProcedureBinding");
    if (projected.failure.reason !== "unsupportedProcedureBinding") return;
    expect(projected.failure.issues).toEqual([
      {
        section: "bonusActions",
        procedureOrdinal: actionAttack.procedureOrdinal,
      },
      {
        section: "bonusActions",
        procedureOrdinal: authoredOrdinal(2),
      },
    ]);
  });

  test("keeps text-only procedures in presentation without runtime admission failure", () => {
    const source = statBlockRecord();
    const textOnly: Extract<
      StatBlockProcedureEntry,
      { readonly kind: "textOnly" }
    > = {
      kind: "textOnly",
      procedureOrdinal: authoredOrdinal(99),
      name: "Synthetic Unresolved Action",
      description: "The creature uses an unresolved action.",
      reason: "required_table_adjudication",
      resourceRefs: { kind: "none" },
    };
    const projected = projectAuthoredStatBlock({
      ...source,
      statBlock: {
        ...source.statBlock,
        actions: [...(source.statBlock.actions ?? []), textOnly],
      },
    });
    expect(Result.isSuccess(projected)).toBe(true);
    if (Result.isFailure(projected)) return;
    expect(projected.success.runtime.procedures).not.toContainEqual(
      expect.objectContaining({ procedureOrdinal: textOnly.procedureOrdinal }),
    );
    expect(projected.success.presentation.orderedProcedures).toContainEqual({
      section: "actions",
      procedureOrdinal: textOnly.procedureOrdinal,
      name: textOnly.name,
      description: textOnly.description,
      kind: "textOnly",
      reason: textOnly.reason,
      resourceRefs: [],
    });
  });

  test("projects supported attack, Multiattack, and Bonus Action paths", () => {
    const source = monsterMultiattackStatBlock();
    const supportedBonusAction: Extract<
      StatBlockProcedureEntry,
      { readonly kind: "executable" }
    > = {
      kind: "executable",
      procedureOrdinal: authoredOrdinal(4),
      procedure: {
        kind: "action_option",
        name: "Synthetic Disengage",
        options: ["disengage"],
      },
      resourceRefs: { kind: "none" },
    };
    const projected = projectAuthoredStatBlock({
      ...source,
      statBlock: {
        ...source.statBlock,
        bonusActions: [supportedBonusAction],
      },
    });
    expect(Result.isSuccess(projected)).toBe(true);
    if (Result.isFailure(projected)) return;
    expect(projected.success.runtime.procedures).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "attack" }),
        expect.objectContaining({ kind: "multiattack" }),
        expect.objectContaining({
          kind: "bonusActionOption",
          procedureOrdinal: supportedBonusAction.procedureOrdinal,
          standardActions: ["disengage"],
        }),
      ]),
    );
  });

  test("projects generic spellcasting without selecting child invocations", () => {
    const source = statBlockRecord();
    const spellcasting = syntheticSpellcastingProcedureEntry();
    const projected = projectAuthoredStatBlock({
      ...source,
      statBlock: {
        ...source.statBlock,
        actions: [...(source.statBlock.actions ?? []), spellcasting],
        resources: [
          ...(source.statBlock.resources ?? []),
          {
            ordinal: authoredResourceOrdinal(1),
            ownership: "each",
            limit: { kind: "daily", uses: PositiveInteger(2) },
          },
        ],
      },
    });

    expect(Result.isSuccess(projected)).toBe(true);
    if (Result.isFailure(projected)) return;
    const runtimeProcedure = projected.success.runtime.procedures.find(
      (procedure) => procedure.kind === "spellcasting",
    );
    expect(runtimeProcedure).toEqual({
      kind: "spellcasting",
      section: "actions",
      procedureOrdinal: spellcasting.procedureOrdinal,
      ability: "int",
      spellSaveDc: 13,
      spellAttackBonus: 5,
      components: { v: true, s: true, m: "notRequired" },
      resourceRefs: [],
      groups: [
        {
          kind: "at_will",
          groupOrdinal: 0,
          resourceRefs: [],
          invocations: [
            { kind: "unrestricted", invocationOrdinal: 0 },
            {
              kind: "restricted",
              invocationOrdinal: 1,
              deltas: [
                {
                  kind: "temporary_hit_points",
                  maintenanceRequirement: "not_required",
                  spellGrant: "none",
                },
              ],
            },
          ],
        },
        {
          kind: "limited",
          groupOrdinal: 1,
          resourceOwnership: "each",
          resourceRefs: [1],
          invocations: [{ kind: "unrestricted", invocationOrdinal: 0 }],
        },
      ],
    });
    expect(JSON.stringify(runtimeProcedure)).not.toContain("synthetic_spell");
    expect(JSON.stringify(runtimeProcedure)).not.toContain(
      "synthetic restriction",
    );
  });

  test("takes renamed spellcasting shapes through the same runtime route", () => {
    const source = statBlockRecord();
    const originalEntry = syntheticSpellcastingProcedureEntry();
    const renamedEntry = syntheticSpellcastingProcedureEntry({
      name: "Different Procedure Label",
      unrestrictedSpellId: "another_synthetic_spell",
      restrictedSpellId: "yet_another_synthetic_spell",
      restrictionExpression: "A different protected expression.",
    });
    const project = (entry: StatBlockProcedureEntry) =>
      projectAuthoredStatBlock({
        ...source,
        statBlock: {
          ...source.statBlock,
          actions: [...(source.statBlock.actions ?? []), entry],
          resources: [
            ...(source.statBlock.resources ?? []),
            {
              ordinal: authoredResourceOrdinal(1),
              ownership: "each",
              limit: { kind: "daily", uses: PositiveInteger(2) },
            },
          ],
        },
      });
    const original = project(originalEntry);
    const renamed = project(renamedEntry);

    expect(Result.isSuccess(original)).toBe(true);
    expect(Result.isSuccess(renamed)).toBe(true);
    if (Result.isFailure(original) || Result.isFailure(renamed)) return;
    const originalRuntime = original.success.runtime.procedures.find(
      (procedure) => procedure.kind === "spellcasting",
    );
    const renamedRuntime = renamed.success.runtime.procedures.find(
      (procedure) => procedure.kind === "spellcasting",
    );
    expect(originalRuntime).toEqual(renamedRuntime);
  });

  test("retains an explicit unsupported state for spellcasting outside action sections", () => {
    const source = statBlockRecord();
    const spellcasting = syntheticSpellcastingProcedureEntry();
    const reactionSpellcasting = {
      ...spellcasting,
      trigger: {
        kind: "creature_casts_spell" as const,
        components: ["V"] as const,
      },
    };
    const projected = projectAuthoredStatBlock({
      ...source,
      statBlock: {
        ...source.statBlock,
        reactions: [reactionSpellcasting],
      },
    });

    expect(Result.isFailure(projected)).toBe(true);
    if (Result.isSuccess(projected)) return;
    expect(projected.failure).toEqual({
      tag: "battleStatBlockProjectionFailure",
      reason: "unsupportedProcedureBinding",
      issues: [
        {
          section: "reactions",
          procedureOrdinal: spellcasting.procedureOrdinal,
        },
      ],
    });
  });
});
