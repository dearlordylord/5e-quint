import { finiteConcentrationForTest } from "./finite-concentration.test-support.ts";
import { withDerivedConditions } from "./condition-ledger.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CREATURE_TYPE_PROTECTION_AND_CONDITION_PREVENTION
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV60A protection_from_evil_and_good
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.creature-type-protection-and-charm
import {
  battleStateWithAllocatedEffectOccurrencesForTest,
  requireCharacterSpellProcedureRefForTest,
} from "./battle-runtime.test-support.ts";
import { describe, expect, test } from "vitest";
import { resourceCount } from "@dnd/shared/types";
import type { SpellMechanicsAdmissionSource } from "./battle-reducer/spell-procedure-profiles/spell-mechanics-admission.ts";
import { creatureTypeProtectionProfile } from "./battle-reducer/spell-procedure-profiles/creature-type-protection.ts";
import {
  charmPersonUnitId,
  protectionFromEvilAndGoodUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackTargetFill,
  requireCombatant,
  requireHole,
  requireResultHole,
  statBlockAttackAct,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  knownWillingSpellTargetFill,
  spellAct,
  spellActInvocation,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  decodeSpellRecordForTest,
  spellAdmissionSource,
  spellRecord,
} from "./unit-profile-admission-spell-record.test-support.ts";
import {
  applyFailedSaveSpellConditionEffects,
  breakBattleConcentration,
  combatantId,
  conditionApplicationPreventedByCreatureTypeProtection,
  endTurn,
  resolveBattlePossessionAttempt,
  resolveBattleSubject,
  selectFailedSaveConditionEffect,
  spellSavingThrowOutcomeHole,
  spellSlotInvocationRef,
} from "./unit-profile-admission.test-support.ts";
import { NO_SAVE_METAMAGIC_SELECTIONS } from "./battle-reducer/spells-damage-fills.ts";
import type {
  BattleSelectedSpellInvocation,
  BattleState,
  SupportedSpellInvocation,
} from "./battle-state-execution.ts";

function protectionMechanicsSource(
  spell: ReturnType<typeof spellAdmissionSource>,
): SpellMechanicsAdmissionSource {
  return {
    mechanics: spell.mechanics,
    spellDefinitionRuleFacts: spell.spellDefinitionRuleFacts,
  };
}

describe("creature-type protection activation static admission", () => {
  test("recognizes identical mechanics independently of authored identity", () => {
    const shipped = spellAdmissionSource(
      spellRecord(protectionFromEvilAndGoodUnitId),
    );
    const renamed = spellAdmissionSource(
      decodeSpellRecordForTest({
        ...spellRecord(protectionFromEvilAndGoodUnitId),
        id: "synthetic_creature_guard",
        name: "Synthetic Creature Guard",
        provenance: {
          kind: "synthetic-test",
          section: "synthetic_creature_guard",
        },
      }),
    );
    const shippedResult = creatureTypeProtectionProfile.admitMechanics(
      protectionMechanicsSource(shipped),
    );
    const renamedResult = creatureTypeProtectionProfile.admitMechanics(
      protectionMechanicsSource(renamed),
    );

    expect(shippedResult.tag).toBe("supported");
    expect(renamedResult.tag).toBe("supported");
    if (shippedResult.tag !== "supported" || renamedResult.tag !== "supported")
      return;
    expect(renamedResult.admitted.facts).toEqual(shippedResult.admitted.facts);
    expect(renamedResult.admitted.evidence).toEqual(
      shippedResult.admitted.evidence,
    );
    expect(shippedResult.admitted.evidence.unowned).toEqual([]);
  });

  test("accumulates independent unsupported header and range facts", () => {
    const record = spellRecord(protectionFromEvilAndGoodUnitId);
    if (record.mechanics.family !== "activation")
      throw new Error("Expected activation mechanics.");
    const synthetic = spellAdmissionSource(
      decodeSpellRecordForTest({
        ...record,
        id: "synthetic_malformed_creature_guard",
        name: "Synthetic Malformed Creature Guard",
        provenance: {
          kind: "synthetic-test",
          section: "synthetic_malformed_creature_guard",
        },
        mechanics: {
          ...record.mechanics,
          castingTime: { kind: "bonus_action" },
          range: { kind: "self" },
        },
      }),
    );
    const result = creatureTypeProtectionProfile.admitMechanics(
      protectionMechanicsSource(synthetic),
    );

    expect(result.tag).toBe("unsupported");
    if (result.tag !== "unsupported") return;
    expect(result.issues.map(({ failedFact }) => failedFact)).toEqual([
      "castingTime",
      "range",
    ]);
  });
});

function selectedFixedConditionEffect(
  invocation: Extract<
    SupportedSpellInvocation | BattleSelectedSpellInvocation,
    { readonly procedure: "saveGatedCondition" }
  >,
) {
  const selected = selectFailedSaveConditionEffect(invocation.effect, null);
  if (selected.tag !== "selected") {
    throw new Error("Expected a fixed failed-save condition effect.");
  }
  return selected.effect;
}

describe("SRDINV30C deterministic Protection from Evil and Good admission", () => {
  test("possession attempts report unknown source and target combatants", () => {
    const missingSourceId = combatantId("missing-possession-source");
    const missingTargetId = combatantId("missing-possession-target");
    const session = spellBattle({});

    expect(
      resolveBattlePossessionAttempt({
        state: session.state,
        sourceCombatantId: missingSourceId,
        targetId: spellTargetId,
      }),
    ).toEqual({
      tag: "invalid",
      reason: "unknownSourceCombatant",
      sourceCombatantId: missingSourceId,
      targetId: spellTargetId,
    });
    expect(
      resolveBattlePossessionAttempt({
        state: session.state,
        sourceCombatantId: spellCasterId,
        targetId: missingTargetId,
      }),
    ).toEqual({
      tag: "invalid",
      reason: "unknownTargetCombatant",
      sourceCombatantId: spellCasterId,
      targetId: missingTargetId,
    });

    expect(
      resolveBattleSubject({
        state: session.state,
        subject: {
          tag: "runtimeCommand",
          actorId: spellCasterId,
          command: "creatureTypeProtectionPossessionAttempt",
          sourceCombatantId: missingSourceId,
        },
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message:
        "Creature Type Protection possession attempt requires known source and target creature types.",
    });
  });

  test("protection from evil and good imposes attack Disadvantage only for scoped creature types", () => {
    const spell = spellRecord(protectionFromEvilAndGoodUnitId);
    const undeadId = combatantId("unit-profile-protection-undead");
    const humanoidId = combatantId("unit-profile-protection-humanoid");
    const session = spellBattle({
      preparedSpells: [spell],
      statBlockTargets: [
        {
          combatantId: undeadId,
          statBlock: statBlockWithCreatureType("undead"),
          initiative: 19,
        },
        {
          combatantId: humanoidId,
          statBlock: statBlockWithCreatureType("humanoid"),
          initiative: 18,
        },
      ],
    });
    const state = session.state;
    const act = spellAct({
      session,
      spellId: protectionFromEvilAndGoodUnitId,
    });
    const targetHole = requireHole(act.initialHoles, "targetChoice");
    expect(targetHole.choices).toContain(spellTargetId);
    expect(
      resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [
          spellTargetFill(
            targetHole,
            protectionFromEvilAndGoodUnitId,
            spellCasterId,
            spellTargetId,
          ),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          targetHole,
          protectionFromEvilAndGoodUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Protection from Evil and Good to resolve.");
    }
    expect(
      resolved.state.combatants.get(spellTargetId)?.activeEffects,
    ).toContainEqual(
      expect.objectContaining({
        kind: "creatureTypeProtection",
        sourceProcedureRef: expect.any(String),
        sourceCombatantId: spellCasterId,
        creatureTypes: [
          "aberration",
          "celestial",
          "elemental",
          "fey",
          "fiend",
          "undead",
        ],
        protections: [
          { kind: "attack_rolls_against_target", mode: "disadvantage" },
          {
            kind: "relevant_effect_protection",
            conditions: ["charmed", "frightened"],
            possession: "included",
            outcomes: [
              { kind: "new_applications", result: "prevented" },
              {
                kind: "new_saves_against_existing_effects",
                mode: "advantage",
              },
            ],
          },
        ],
        expiresAt: finiteConcentrationForTest(spellCasterId, {
          unit: "minute",
          amount: 10,
        }),
      }),
    );
    expect(resolved.routeEvents).toEqual(
      expect.arrayContaining([
        {
          kind: "resolveBattleSubject",
          subject: "protectionCharmActiveEffect",
          fill: "targetChoice",
          holes: [],
          owner: "battleTargetSelection",
        },
        {
          kind: "resolveBattleSubjectWithoutFill",
          subject: "protectionCharmActiveEffect",
          holes: [],
          owner: "battleActiveEffect",
        },
        {
          kind: "resolveBattleSubjectWithoutFill",
          subject: "protectionCharmActiveEffect",
          holes: [],
          owner: "battleConcentration",
        },
      ]),
    );

    const undeadTurn = endTurn({
      state: resolved.state,
      actorId: spellCasterId,
    });
    expect(undeadTurn).toMatchObject({ tag: "resolved" });
    if (undeadTurn.tag !== "resolved") {
      throw new Error("Expected to advance to undead attacker turn.");
    }

    const undeadAttack = statBlockAttackAct(
      battleRuntimeSessionForTest({ ...session, state: undeadTurn.state }),
      undeadId,
      "Scimitar",
    );
    const undeadTarget = requireResultHole(
      resolveBattleSubject({
        state: undeadTurn.state,
        subject: undeadAttack.subject,
        fills: [],
      }),
      "targetChoice",
    );
    const undeadTargetResult = resolveBattleSubject({
      state: undeadTurn.state,
      subject: undeadAttack.subject,
      fills: [attackTargetFill(undeadTarget, undeadId, spellTargetId)],
    });
    const undeadRoll = requireResultHole(undeadTargetResult, "attackRoll");
    expect(undeadRoll.rollMode).toBe("disadvantage");
    expect(undeadTargetResult).toMatchObject({
      routeEvents: expect.arrayContaining([
        {
          kind: "discoverBattleActs",
          subject: "protectionCharmActiveEffect",
          holes: [],
          owner: "battleActiveEffect",
        },
        {
          kind: "resolveBattleSubjectWithoutFill",
          subject: "protectionCharmActiveEffect",
          holes: [],
          owner: "battleAttackRoll",
        },
      ]),
    });

    const humanoidTurn = endTurn({
      state: undeadTurn.state,
      actorId: undeadId,
    });
    expect(humanoidTurn).toMatchObject({ tag: "resolved" });
    if (humanoidTurn.tag !== "resolved") {
      throw new Error("Expected to advance to humanoid attacker turn.");
    }
    const humanoidAttack = statBlockAttackAct(
      battleRuntimeSessionForTest({ ...session, state: humanoidTurn.state }),
      humanoidId,
      "Scimitar",
    );
    const humanoidTarget = requireResultHole(
      resolveBattleSubject({
        state: humanoidTurn.state,
        subject: humanoidAttack.subject,
        fills: [],
      }),
      "targetChoice",
    );
    const humanoidRoll = requireResultHole(
      resolveBattleSubject({
        state: humanoidTurn.state,
        subject: humanoidAttack.subject,
        fills: [attackTargetFill(humanoidTarget, humanoidId, spellTargetId)],
      }),
      "attackRoll",
    );
    expect(humanoidRoll.rollMode).toBeUndefined();
  });
  test("protection from evil and good prevents new Charmed or Frightened from scoped creature types only", () => {
    const protection = spellRecord(protectionFromEvilAndGoodUnitId);
    const charmPerson = spellRecord(charmPersonUnitId);
    const feySourceId = combatantId("unit-profile-protection-fey-source");
    const session = spellBattle({
      preparedSpells: [protection, charmPerson],
      statBlockTargets: [
        {
          combatantId: feySourceId,
          statBlock: statBlockWithCreatureType("fey"),
          initiative: 9,
        },
      ],
    });
    const state = session.state;
    const protectionAct = spellAct({
      session,
      spellId: protectionFromEvilAndGoodUnitId,
    });
    const protectionTarget = requireHole(
      protectionAct.initialHoles,
      "targetChoice",
    );
    const protectedResult = resolveBattleSubject({
      state,
      subject: protectionAct.subject,
      fills: [
        knownWillingSpellTargetFill(
          protectionTarget,
          protectionFromEvilAndGoodUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });
    expect(protectedResult).toMatchObject({ tag: "resolved" });
    if (protectedResult.tag !== "resolved") {
      throw new Error("Expected Protection from Evil and Good to resolve.");
    }

    const charmAct = spellAct({ session, spellId: charmPersonUnitId });
    const charmInvocation = spellActInvocation(session, charmAct);
    if (charmInvocation.procedure !== "saveGatedCondition") {
      throw new Error("Expected Charm Person to be a save-gated condition.");
    }
    const executableCharmInvocation = {
      ...charmInvocation,
      sourceProcedureRef: charmAct.subject.procedureRef,
    };
    const charmEffect = selectedFixedConditionEffect(charmInvocation);
    const targetTurn = endTurn({
      state: protectedResult.state,
      actorId: spellCasterId,
    });
    expect(targetTurn).toMatchObject({ tag: "resolved" });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected to advance to the protected target turn.");
    }
    const protectedTarget = requireCombatant(targetTurn.state, spellTargetId);
    if (protectedTarget.positiveHpUnconscious !== null) {
      throw new Error("Expected conscious Protection target.");
    }
    expect(
      conditionApplicationPreventedByCreatureTypeProtection(
        protectedResult.state,
        feySourceId,
        protectedTarget,
        "frightened",
      ),
    ).toBe(true);
    const conditionAttempt = resolveBattleSubject({
      state: targetTurn.state,
      subject: {
        tag: "runtimeCommand",
        actorId: spellTargetId,
        command: "creatureTypeProtectionConditionAttempt",
        sourceCombatantId: feySourceId,
        condition: "frightened",
      },
      fills: [],
    });
    if (conditionAttempt.tag === "invalid") {
      throw new Error(
        `Expected protected condition attempt to resolve: ${conditionAttempt.reason}: ${conditionAttempt.message}`,
      );
    }
    expect(conditionAttempt).toMatchObject({
      tag: "resolved",
      routeEvents: expect.arrayContaining([
        {
          kind: "discoverBattleActs",
          subject: "protectionCharmActiveEffect",
          holes: [],
          owner: "battleActiveEffect",
        },
        {
          kind: "resolveBattleSubjectWithoutFill",
          subject: "protectionCharmActiveEffect",
          holes: [],
          owner: "battleConditionLifecycle",
        },
      ]),
    });
    expect(
      resolveBattlePossessionAttempt({
        state: protectedResult.state,
        sourceCombatantId: feySourceId,
        targetId: spellTargetId,
      }),
    ).toEqual({
      tag: "prevented",
      prevention: "creatureTypeProtection",
      sourceCombatantId: feySourceId,
      targetId: spellTargetId,
    });
    const possessionAttempt = resolveBattleSubject({
      state: targetTurn.state,
      subject: {
        tag: "runtimeCommand",
        actorId: spellTargetId,
        command: "creatureTypeProtectionPossessionAttempt",
        sourceCombatantId: feySourceId,
      },
      fills: [],
    });
    if (possessionAttempt.tag === "invalid") {
      throw new Error(
        `Expected protected possession attempt to resolve: ${possessionAttempt.reason}: ${possessionAttempt.message}`,
      );
    }
    expect(possessionAttempt).toMatchObject({
      tag: "resolved",
      routeEvents: expect.arrayContaining([
        {
          kind: "discoverBattleActs",
          subject: "protectionCharmActiveEffect",
          holes: [],
          owner: "battleActiveEffect",
        },
        {
          kind: "resolveBattleSubjectWithoutFill",
          subject: "protectionCharmActiveEffect",
          holes: [],
          owner: "battleCreatureState",
        },
      ]),
    });
    expect(
      resolveBattlePossessionAttempt({
        state: protectedResult.state,
        sourceCombatantId: spellCasterId,
        targetId: spellTargetId,
      }),
    ).toEqual({
      tag: "unprevented",
      sourceCombatantId: spellCasterId,
      targetId: spellTargetId,
    });
    expect(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: {
          tag: "runtimeCommand",
          actorId: spellTargetId,
          command: "creatureTypeProtectionPossessionAttempt",
          sourceCombatantId: spellCasterId,
        },
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message:
        "Creature Type Protection possession attempt requires scoped possession prevention.",
    });

    const scopedSourceApplied = applyFailedSaveSpellConditionEffects(
      protectedResult.state,
      feySourceId,
      [spellTargetId],
      executableCharmInvocation,
      charmEffect,
    );
    expect(
      withDerivedConditions(
        requireCombatant(scopedSourceApplied, spellTargetId),
      ),
    ).toMatchObject({
      conditions: expect.not.objectContaining({ charmed: true }),
      activeEffects: expect.not.arrayContaining([
        expect.objectContaining({
          kind: "condition",
          condition: "charmed",
        }),
      ]),
    });

    const unscopedSourceApplied = applyFailedSaveSpellConditionEffects(
      protectedResult.state,
      spellCasterId,
      [spellTargetId],
      executableCharmInvocation,
      charmEffect,
    );
    expect(
      withDerivedConditions(
        requireCombatant(unscopedSourceApplied, spellTargetId),
      ),
    ).toMatchObject({
      conditions: expect.objectContaining({ charmed: true }),
      activeEffects: expect.arrayContaining([
        expect.objectContaining({
          kind: "condition",
          sourceCombatantId: spellCasterId,
          conditions: ["charmed"],
        }),
      ]),
    });

    expect(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: {
          tag: "runtimeCommand",
          actorId: spellTargetId,
          command: "creatureTypeProtectionConditionAttempt",
          sourceCombatantId: spellCasterId,
          condition: "frightened",
        },
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message:
        "Creature Type Protection condition attempt requires a scoped protected condition.",
    });
  });
  test("protection from evil and good condition prevention ends with Concentration", () => {
    const protection = spellRecord(protectionFromEvilAndGoodUnitId);
    const charmPerson = spellRecord(charmPersonUnitId);
    const undeadSourceId = combatantId("unit-profile-protection-undead-source");
    const session = spellBattle({
      preparedSpells: [protection, charmPerson],
      statBlockTargets: [
        {
          combatantId: undeadSourceId,
          statBlock: statBlockWithCreatureType("undead"),
          initiative: 9,
        },
      ],
    });
    const state = session.state;
    const protectionAct = spellAct({
      session,
      spellId: protectionFromEvilAndGoodUnitId,
    });
    const targetHole = requireHole(protectionAct.initialHoles, "targetChoice");
    const protectedResult = resolveBattleSubject({
      state,
      subject: protectionAct.subject,
      fills: [
        knownWillingSpellTargetFill(
          targetHole,
          protectionFromEvilAndGoodUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });
    if (protectedResult.tag !== "resolved") {
      throw new Error("Expected Protection from Evil and Good to resolve.");
    }
    const charmAct = spellAct({ session, spellId: charmPersonUnitId });
    const charmInvocation = spellActInvocation(session, charmAct);
    if (charmInvocation.procedure !== "saveGatedCondition") {
      throw new Error("Expected Charm Person to be a save-gated condition.");
    }
    const executableCharmInvocation = {
      ...charmInvocation,
      sourceProcedureRef: charmAct.subject.procedureRef,
    };
    const charmEffect = selectedFixedConditionEffect(charmInvocation);

    const concentrationBroken = breakBattleConcentration(
      protectedResult.state,
      spellCasterId,
    );
    expect(
      requireCombatant(concentrationBroken, spellTargetId).activeEffects,
    ).toEqual(
      expect.not.arrayContaining([
        expect.objectContaining({ kind: "creatureTypeProtection" }),
      ]),
    );
    expect(
      resolveBattlePossessionAttempt({
        state: concentrationBroken,
        sourceCombatantId: undeadSourceId,
        targetId: spellTargetId,
      }),
    ).toEqual({
      tag: "unprevented",
      sourceCombatantId: undeadSourceId,
      targetId: spellTargetId,
    });

    const afterScopedSource = applyFailedSaveSpellConditionEffects(
      concentrationBroken,
      undeadSourceId,
      [spellTargetId],
      executableCharmInvocation,
      charmEffect,
    );
    expect(
      withDerivedConditions(requireCombatant(afterScopedSource, spellTargetId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ charmed: true }),
      activeEffects: expect.arrayContaining([
        expect.objectContaining({
          kind: "condition",
          sourceCombatantId: undeadSourceId,
          conditions: ["charmed"],
        }),
      ]),
    });
  });
  test("protection from evil and good does not project Advantage onto fresh spell-cast saves", () => {
    const protection = spellRecord(protectionFromEvilAndGoodUnitId);
    const charmPerson = spellRecord(charmPersonUnitId);
    const feySourceId = combatantId(
      "unit-profile-protection-save-hole-fey-source",
    );
    const session = spellBattle({
      preparedSpells: [protection, charmPerson],
      statBlockTargets: [
        {
          combatantId: feySourceId,
          statBlock: statBlockWithCreatureType("fey"),
          initiative: 9,
        },
      ],
    });
    const state = session.state;
    const protectionAct = spellAct({
      session,
      spellId: protectionFromEvilAndGoodUnitId,
    });
    const targetHole = requireHole(protectionAct.initialHoles, "targetChoice");
    const protectedResult = resolveBattleSubject({
      state,
      subject: protectionAct.subject,
      fills: [
        knownWillingSpellTargetFill(
          targetHole,
          protectionFromEvilAndGoodUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });
    if (protectedResult.tag !== "resolved") {
      throw new Error("Expected Protection from Evil and Good to resolve.");
    }

    const charmAct = spellAct({ session, spellId: charmPersonUnitId });
    const charmInvocation = spellActInvocation(session, charmAct);
    if (charmInvocation.procedure !== "saveGatedCondition") {
      throw new Error("Expected Charm Person to be a save-gated condition.");
    }
    const executableCharmInvocation = {
      ...charmInvocation,
      sourceProcedureRef: charmAct.subject.procedureRef,
    };
    expect(
      spellSavingThrowOutcomeHole(
        protectedResult.state,
        feySourceId,
        executableCharmInvocation,
        { metamagicSelections: NO_SAVE_METAMAGIC_SELECTIONS },
      ).targetRollModes.filter(
        (projection) => projection.targetId === spellTargetId,
      ),
    ).toEqual([]);
  });
  test("protection from evil and good recast replaces only its own creature-type protection", () => {
    const spell = spellRecord(protectionFromEvilAndGoodUnitId);
    const base = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 1, count: 2 }],
      targetPreparedSpells: [spell],
    });
    const act = spellAct({
      session: base,
      spellId: protectionFromEvilAndGoodUnitId,
    });
    const targetHole = requireHole(act.initialHoles, "targetChoice");
    const unrelatedSource = requireCharacterSpellProcedureRefForTest(
      base,
      spellTargetId,
      spellSlotInvocationRef(
        protectionFromEvilAndGoodUnitId,
        1,
        "creatureTypeProtection",
      ),
    );
    const priorCaster = requireCombatant(base.state, spellCasterId);
    const unrelatedCaster = requireCombatant(base.state, spellTargetId);
    if (
      priorCaster.origin.kind !== "character" ||
      priorCaster.origin.spellcasting == null ||
      unrelatedCaster.origin.kind !== "character" ||
      unrelatedCaster.origin.spellcasting == null
    ) {
      throw new Error("Expected admitted Protection spell sources.");
    }
    const priorSpellcasting = priorCaster.origin.spellcasting;
    const unrelatedSpellcasting = unrelatedCaster.origin.spellcasting;
    const concentratingState: BattleState = {
      ...base.state,
      combatants: new Map(base.state.combatants)
        .set(spellCasterId, {
          ...priorCaster,
          origin: {
            ...priorCaster.origin,
            spellcasting: {
              ...priorSpellcasting,
              spellSlots: priorSpellcasting.spellSlots.map((slot) => ({
                ...slot,
                expended: resourceCount(1),
              })),
            },
          },
          concentration: {
            sourceProcedureRef: act.subject.procedureRef,
            effectKind: "spellEffect",
          },
        })
        .set(spellTargetId, {
          ...unrelatedCaster,
          origin: {
            ...unrelatedCaster.origin,
            spellcasting: {
              ...unrelatedSpellcasting,
              spellSlots: unrelatedSpellcasting.spellSlots.map((slot) => ({
                ...slot,
                expended: resourceCount(1),
              })),
            },
          },
          concentration: {
            sourceProcedureRef: unrelatedSource,
            effectKind: "spellEffect",
          },
        }),
    };
    const allocation = battleStateWithAllocatedEffectOccurrencesForTest({
      state: concentratingState,
      occurrences: [
        {
          kind: "activeEffect",
          ownerId: spellTargetId,
          effect: {
            kind: "creatureTypeProtection" as const,
            sourceProcedureRef: act.subject.procedureRef,
            sourceCombatantId: spellCasterId,
            creatureTypes: [
              "aberration",
              "celestial",
              "elemental",
              "fey",
              "fiend",
              "undead",
            ] as const,
            protections: [
              {
                kind: "attack_rolls_against_target" as const,
                mode: "disadvantage" as const,
              },
              {
                kind: "relevant_effect_protection" as const,
                conditions: ["charmed", "frightened"] as const,
                possession: "included" as const,
                outcomes: [
                  {
                    kind: "new_applications" as const,
                    result: "prevented" as const,
                  },
                  {
                    kind: "new_saves_against_existing_effects" as const,
                    mode: "advantage" as const,
                  },
                ],
              },
            ] as const,
            expiresAt: finiteConcentrationForTest(spellCasterId, {
              unit: "minute",
              amount: 10,
            }),
          },
        },
        {
          kind: "activeEffect",
          ownerId: spellTargetId,
          effect: {
            kind: "creatureTypeProtection" as const,
            sourceProcedureRef: unrelatedSource,
            sourceCombatantId: spellTargetId,
            creatureTypes: [
              "aberration",
              "celestial",
              "elemental",
              "fey",
              "fiend",
              "undead",
            ] as const,
            protections: [
              {
                kind: "attack_rolls_against_target" as const,
                mode: "disadvantage" as const,
              },
              {
                kind: "relevant_effect_protection" as const,
                conditions: ["charmed", "frightened"] as const,
                possession: "included" as const,
                outcomes: [
                  {
                    kind: "new_applications" as const,
                    result: "prevented" as const,
                  },
                  {
                    kind: "new_saves_against_existing_effects" as const,
                    mode: "advantage" as const,
                  },
                ],
              },
            ] as const,
            expiresAt: finiteConcentrationForTest(spellTargetId, {
              unit: "minute",
              amount: 10,
            }),
          },
        },
      ],
    });
    const [priorOccurrence, unrelatedOccurrence] = allocation.occurrences;
    if (
      priorOccurrence?.kind !== "activeEffect" ||
      priorOccurrence.effect.kind !== "creatureTypeProtection" ||
      unrelatedOccurrence?.kind !== "activeEffect" ||
      unrelatedOccurrence.effect.kind !== "creatureTypeProtection"
    ) {
      throw new Error("Expected allocated creature-protection occurrences.");
    }
    const state = allocation.state;
    const targetBeforeRecast = requireCombatant(state, spellTargetId);
    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          targetHole,
          protectionFromEvilAndGoodUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });
    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error(
        "Expected Protection from Evil and Good recast to resolve.",
      );
    }
    const targetAfterRecast = requireCombatant(resolved.state, spellTargetId);
    const effects = targetAfterRecast.activeEffects;
    expect(effects).toHaveLength(2);
    expect(effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "creatureTypeProtection",
          sourceProcedureRef: unrelatedSource,
          creatureTypes: [
            "aberration",
            "celestial",
            "elemental",
            "fey",
            "fiend",
            "undead",
          ],
        }),
        expect.objectContaining({
          kind: "creatureTypeProtection",
          sourceProcedureRef: act.subject.procedureRef,
          creatureTypes: [
            "aberration",
            "celestial",
            "elemental",
            "fey",
            "fiend",
            "undead",
          ],
        }),
      ]),
    );
    expect(effects).toContainEqual(unrelatedOccurrence.effect);
    expect(
      effects.some(
        (effect) => effect.effectRef === priorOccurrence.effect.effectRef,
      ),
    ).toBe(false);
    const replacement = effects.find(
      (effect) =>
        effect.kind === "creatureTypeProtection" &&
        effect.sourceProcedureRef === act.subject.procedureRef,
    );
    expect(replacement?.effectRef).not.toBe(priorOccurrence.effect.effectRef);
    expect(Number(targetAfterRecast.nextEffectOrdinal)).toBe(
      Number(targetBeforeRecast.nextEffectOrdinal) + 1,
    );
  });
});
