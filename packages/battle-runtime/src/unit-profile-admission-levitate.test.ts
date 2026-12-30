import { expectActsDecode } from "./movement-question-facts.test-support.ts";
import { Schema } from "effect";
import { BattleFillSchema } from "./battle-reducer/battle-codecs.ts";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import { parseBattleMovement } from "./battle-reducer/movement-procedures.ts";
import { applyBattleMovement } from "./battle-reducer/battle-movement.ts";
import {
  applyCondition,
  requireResolved,
  testBattleCreatureStateWithConditions,
  testMovementPath,
} from "./battle-runtime.test-support.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-LEVITATE-CREATURE-RUNTIME levitate
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-levitated-creature
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.LEVITATED_CREATURE_LIFECYCLE
import { describe, expect, test } from "vitest";
import { PositiveInteger, spellSlotLevel } from "@dnd/shared/types";
import type { SpellMechanics, SpellRecord } from "@dnd/surface/surface/types";
import {
  spellActivationAttachmentPath,
  spellActivationEffectPath,
  spellActivationPhasePath,
  spellDurationEndingPath,
  spellDurationExtensionPath,
  spellDurationValuePath,
  spellMaterialComponentPath,
  spellMechanicsHeaderPath,
  spellMechanicsRootPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type {
  BattleFill,
  BattleHole,
  BattleState,
  CombatantId,
} from "./index.ts";
import {
  levitateUnitId,
  commandUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  movementFill,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  knownWillingSpellTargetFill,
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  decodeSpellRecordForTest,
  spellAdmissionSource,
  spellRecord,
} from "./unit-profile-admission-spell-record.test-support.ts";
import {
  battleSpellExecutionSourceFromAdmission,
  type BattleControlledVerticalSuspensionMovementFact,
  type BattleSpellAdmissionSource,
} from "./battle-state-execution.ts";
import type { SpellMechanicsAdmissionSource } from "./battle-reducer/spell-procedure-profiles/spell-mechanics-admission.ts";
import { controlledVerticalSuspensionProfile } from "./battle-reducer/spell-procedure-profiles/levitated-creature.ts";
import { spellAdmissionContextFor } from "./battle-reducer/spell-procedure-profiles/admission-context.ts";
import type { SpellAdmissionContext } from "./battle-reducer/spell-procedure-profiles/profile.ts";
import {
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
} from "./battle-runtime.test-support.ts";
import {
  assertBattleSnapshotCodecRoundTripForTest,
  breakBattleConcentration,
  discoverBattleActCandidates,
  elapsedTimeTicks,
  endTurn,
  movementFeet,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";
import { spellProcedureBoundToActiveEffect } from "./battle-reducer/spell-active-effect-binding.ts";
import { withEnclosingBarrier } from "./resilient-sphere.test-support.ts";

type ActivationSpellMechanics = Extract<
  SpellMechanics,
  { readonly family: "activation" }
>;

function levitateMechanics(): ActivationSpellMechanics {
  const mechanics = spellRecord(levitateUnitId).mechanics;
  if (mechanics.family !== "activation")
    throw new Error("Expected Levitate activation mechanics.");
  return mechanics;
}

function syntheticSuspensionRecord(
  mechanics: ActivationSpellMechanics,
  suffix: string,
): SpellRecord {
  return decodeSpellRecordForTest({
    id: `synthetic_vertical_suspension_${suffix}`,
    kind: "spell",
    name: `Synthetic Vertical Suspension ${suffix}`,
    provenance: {
      kind: "synthetic-test",
      section: `synthetic_vertical_suspension_${suffix}`,
    },
    mechanics,
  });
}

function mechanicsSource(
  source: BattleSpellAdmissionSource,
): SpellMechanicsAdmissionSource {
  return {
    mechanics: source.mechanics,
    spellDefinitionRuleFacts: source.spellDefinitionRuleFacts,
  };
}

function malformedSuspensionSource(
  mutate: (mechanics: ActivationSpellMechanics) => void,
): SpellMechanicsAdmissionSource {
  const source = spellAdmissionSource(spellRecord(levitateUnitId));
  const mechanics = structuredClone(levitateMechanics());
  mutate(mechanics);
  return { ...mechanicsSource(source), mechanics };
}

function issueShape(
  result: ReturnType<typeof controlledVerticalSuspensionProfile.admitMechanics>,
) {
  return result.tag === "unsupported"
    ? result.issues.map(({ failedFact, mechanicsPath }) => ({
        failedFact,
        mechanicsPath,
      }))
    : [];
}

describe("controlledVerticalSuspension static mechanics admission", () => {
  test("projects creature execution facts with exact partial-root evidence", () => {
    const source = spellAdmissionSource(spellRecord(levitateUnitId));
    const result = controlledVerticalSuspensionProfile.admitMechanics(
      mechanicsSource(source),
    );

    expect(result.tag).toBe("supported");
    if (result.tag !== "supported") return;
    expect(result.admitted.facts).toMatchObject({
      level: 2,
      rangeFeet: 60,
      duration: {
        kind: "concentration",
        upTo: { amount: 10, unit: "minute" },
      },
      ability: "con",
      dc: { kind: "caster_spell_save_dc" },
      maxInitialRiseFeet: 20,
      maxAltitudeChangeFeet: 20,
    });
    expect(result.admitted.evidence).toEqual({
      consumed: [
        spellMechanicsHeaderPath("level"),
        spellMechanicsHeaderPath("school"),
        spellMechanicsHeaderPath("range"),
        spellMechanicsHeaderPath("components"),
        spellMechanicsHeaderPath("duration"),
        spellMechanicsHeaderPath("castingTime"),
        spellMechanicsHeaderPath("family"),
        spellDurationValuePath(),
        spellActivationPhasePath(PositiveInteger(1)),
        spellActivationEffectPath(PositiveInteger(1), PositiveInteger(1)),
      ],
      unowned: [spellActivationAttachmentPath(PositiveInteger(1))],
    });

    const session = spellBattle({
      preparedSpells: [],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const actor = session.state.combatants.get(spellCasterId);
    if (actor === undefined) throw new Error("Expected the spell caster.");
    const context = spellAdmissionContextFor(actor, session.state);
    if (context === null) throw new Error("Expected spell admission context.");
    const invocations = result.admitted.admit(
      battleSpellExecutionSourceFromAdmission(source),
      {
        ...context,
        castingSource: source.castingSource,
        spellCastOptions: [
          {
            spellLevel: spellSlotLevel(1),
            payment: { tag: "slot", slotPool: "spellcasting" },
          },
          {
            spellLevel: spellSlotLevel(2),
            payment: { tag: "slot", slotPool: "spellcasting" },
          },
        ],
      },
    );
    expect(invocations).toHaveLength(1);
    expect(invocations[0]).toMatchObject({
      procedure: "controlledVerticalSuspension",
      ability: "con",
      rangeFeet: 60,
      maxInitialRiseFeet: 20,
      maxAltitudeChangeFeet: 20,
      activeEffect: {
        kind: "controlledVerticalSuspension",
        expiresAt: { kind: "concentration", durationTicks: 100 },
      },
    });
    expect(invocations[0]?.spell).not.toHaveProperty("mechanics");
  });

  test("recognizes renamed synthetic mechanics without authored identity dispatch", () => {
    const original = spellAdmissionSource(spellRecord(levitateUnitId));
    const renamed = spellAdmissionSource(
      syntheticSuspensionRecord(levitateMechanics(), "renamed"),
    );
    const originalResult = controlledVerticalSuspensionProfile.admitMechanics(
      mechanicsSource(original),
    );
    const renamedResult = controlledVerticalSuspensionProfile.admitMechanics(
      mechanicsSource(renamed),
    );

    expect(originalResult.tag).toBe("supported");
    expect(renamedResult.tag).toBe("supported");
    if (originalResult.tag !== "supported" || renamedResult.tag !== "supported")
      return;
    expect(renamedResult.admitted.facts).toEqual(originalResult.admitted.facts);
    expect(renamedResult.admitted.evidence).toEqual(
      originalResult.admitted.evidence,
    );

    const session = spellBattle({
      preparedSpells: [],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const actor = session.state.combatants.get(spellCasterId);
    if (actor === undefined) throw new Error("Expected the spell caster.");
    const context = spellAdmissionContextFor(actor, session.state);
    if (context === null) throw new Error("Expected spell admission context.");
    const admissionContext: SpellAdmissionContext = {
      ...context,
      castingSource: original.castingSource,
      spellCastOptions: [
        {
          spellLevel: spellSlotLevel(2),
          payment: { tag: "slot", slotPool: "spellcasting" },
        },
      ],
    };
    const originalInvocation = originalResult.admitted.admit(
      battleSpellExecutionSourceFromAdmission(original),
      admissionContext,
    )[0];
    const renamedInvocation = renamedResult.admitted.admit(
      battleSpellExecutionSourceFromAdmission(renamed),
      admissionContext,
    )[0];
    expect(originalInvocation).toBeDefined();
    expect(renamedInvocation).toBeDefined();
    if (originalInvocation === undefined || renamedInvocation === undefined)
      return;
    expect({
      access: renamedInvocation.access,
      resource: renamedInvocation.resource,
      procedure: renamedInvocation.procedure,
      actionCost: renamedInvocation.actionCost,
      ability: renamedInvocation.ability,
      dc: renamedInvocation.dc,
      targeting: renamedInvocation.targeting,
      rangeFeet: renamedInvocation.rangeFeet,
      maxInitialRiseFeet: renamedInvocation.maxInitialRiseFeet,
      maxAltitudeChangeFeet: renamedInvocation.maxAltitudeChangeFeet,
      activeEffect: renamedInvocation.activeEffect,
    }).toEqual({
      access: originalInvocation.access,
      resource: originalInvocation.resource,
      procedure: originalInvocation.procedure,
      actionCost: originalInvocation.actionCost,
      ability: originalInvocation.ability,
      dc: originalInvocation.dc,
      targeting: originalInvocation.targeting,
      rangeFeet: originalInvocation.rangeFeet,
      maxInitialRiseFeet: originalInvocation.maxInitialRiseFeet,
      maxAltitudeChangeFeet: originalInvocation.maxAltitudeChangeFeet,
      activeEffect: originalInvocation.activeEffect,
    });
    expect(renamedInvocation.spell).not.toHaveProperty("mechanics");
  });

  test("does not represent an unrelated activation spell root", () => {
    const source = spellAdmissionSource(spellRecord("command"));
    expect(
      controlledVerticalSuspensionProfile.admitMechanics(
        mechanicsSource(source),
      ),
    ).toEqual({ tag: "notRepresented" });
  });

  test("accumulates independent complete-root and nested branch issues", () => {
    const result = controlledVerticalSuspensionProfile.admitMechanics(
      malformedSuspensionSource((mechanics) => {
        Reflect.set(mechanics, "unexpectedRootFact", true);
        Reflect.set(mechanics.components, "v", false);
        if (mechanics.duration.kind !== "concentration")
          throw new Error("Expected the Levitate concentration duration.");
        Reflect.set(mechanics.duration.upTo, "amount", 9);
        const phase = mechanics.phases[0];
        if (
          phase?.kind !== "save_gate" ||
          phase.attachment.kind !== "hole" ||
          phase.attachment.value.kind !== "target" ||
          phase.onFail.kind !== "levitate_target"
        )
          throw new Error("Expected the Levitate save gate.");
        Reflect.set(phase, "ability", "wis");
        Reflect.set(phase.attachment.value.selection, "mode", "choose_up_to");
        Reflect.set(phase.onFail.targetMovement, "movementMode", "walking");
      }),
    );

    expect(issueShape(result)).toEqual([
      { failedFact: "mechanics", mechanicsPath: spellMechanicsRootPath() },
      {
        failedFact: "components",
        mechanicsPath: spellMechanicsHeaderPath("components"),
      },
      { failedFact: "durationValue", mechanicsPath: spellDurationValuePath() },
      {
        failedFact: "saveAbility",
        mechanicsPath: spellActivationPhasePath(PositiveInteger(1)),
      },
      {
        failedFact: "targetSelection",
        mechanicsPath: spellActivationAttachmentPath(PositiveInteger(1)),
      },
      {
        failedFact: "targetMovement",
        mechanicsPath: spellActivationEffectPath(
          PositiveInteger(1),
          PositiveInteger(1),
        ),
      },
    ]);
  });

  test("reports unsupported material and duration children at their nested paths", () => {
    const result = controlledVerticalSuspensionProfile.admitMechanics(
      malformedSuspensionSource((mechanics) => {
        Reflect.set(mechanics.components, "materialCostGp", 5);
        Reflect.set(mechanics.components, "materialConsumed", true);
        if (mechanics.duration.kind !== "concentration")
          throw new Error("Expected the Levitate concentration duration.");
        Reflect.set(mechanics.duration.upTo, "upcastTiers", [
          { atSlot: 3, amount: 20 },
        ]);
        Reflect.set(mechanics.duration, "earlyEnd", [
          { kind: "target_takes_damage" },
        ]);
      }),
    );

    expect(issueShape(result)).toEqual([
      {
        failedFact: "components",
        mechanicsPath: spellMechanicsHeaderPath("components"),
      },
      {
        failedFact: "components",
        mechanicsPath: spellMaterialComponentPath("cost"),
      },
      {
        failedFact: "components",
        mechanicsPath: spellMaterialComponentPath("consumption"),
      },
      {
        failedFact: "duration",
        mechanicsPath: spellMechanicsHeaderPath("duration"),
      },
      {
        failedFact: "durationValue",
        mechanicsPath: spellDurationValuePath(),
      },
      {
        failedFact: "durationExtension",
        mechanicsPath: spellDurationExtensionPath(PositiveInteger(1)),
      },
      {
        failedFact: "durationEnding",
        mechanicsPath: spellDurationEndingPath(PositiveInteger(1)),
      },
    ]);
  });
});

describe("L12G deterministic Levitate creature admission", () => {
  test("levitate admits the creature branch as a level-2 Magic Action Spell Slot profile", () => {
    const spell = spellRecord(levitateUnitId);
    const session = levitateSpellBattle(spell);
    const act = spellAct({
      session,
      spellId: levitateUnitId,
      slotLevel: 2,
    });

    expect(act).toEqual(
      expect.objectContaining({
        subject: {
          procedureRef: expect.any(String),
          tag: "actionSpell",
          actorId: spellCasterId,
          mode: { tag: "cast" },
        },
      }),
    );
    expect(act.initialHoles).toEqual([
      expect.objectContaining({ kind: "targetChoice" }),
    ]);
  });

  test("known willing creature target receives a concentration-owned suspended altitude projection", () => {
    const cast = castWillingLevitate({ initialRiseFeet: 12 });
    const target = requireCombatant(cast.state, spellTargetId);

    expect(requireLevitatedEffect(cast.state)).toEqual(
      expect.objectContaining({
        kind: "controlledVerticalSuspension",
        sourceProcedureRef: expect.any(String),
        sourceCombatantId: spellCasterId,
        altitudeFeet: movementFeet(12),
        maxAltitudeChangeFeet: movementFeet(20),
        rangeFeet: movementFeet(60),
        expiresAt: {
          kind: "concentration",
          combatantId: spellCasterId,
          durationTicks: elapsedTimeTicks(100),
        },
      }),
    );
    expect(target.activeEffects).toContainEqual(
      expect.objectContaining({
        kind: "controlledVerticalSuspension",
        sourceCombatantId: spellCasterId,
        altitudeFeet: movementFeet(12),
      }),
    );
    expect(target.activeEffects[0]).not.toHaveProperty("rangeFeet");
    expect(target.activeEffects[0]).not.toHaveProperty("maxAltitudeChangeFeet");
  });

  test("unwilling creature save success spends the slot without levitating or starting concentration", () => {
    const spell = spellRecord(levitateUnitId);
    const session = levitateSpellBattle(spell);
    const state = session.state;
    const act = spellAct({
      session,
      spellId: levitateUnitId,
      slotLevel: 2,
    });
    const targetHole = requireHole(act.initialHoles, "targetChoice");
    const needsSave = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetFill(
          targetHole,
          levitateUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });
    expect(needsSave).toMatchObject({ tag: "needsHoles" });
    if (needsSave.tag !== "needsHoles") {
      throw new Error("Expected Levitate save hole.");
    }
    const saveHole = requireHole(
      battleResolutionHolesForTest(needsSave),
      "savingThrowOutcome",
    );
    const saved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetFill(
          targetHole,
          levitateUnitId,
          spellCasterId,
          spellTargetId,
        ),
        savingThrowOutcomeFill(saveHole, [
          {
            targetId: spellTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    });

    expect(saved).toMatchObject({
      tag: "resolved",
      snapshot: {
        turn: { actionResources: [] },
      },
    });
    if (saved.tag !== "resolved") {
      throw new Error("Expected successful Levitate save resolution.");
    }
    expect(
      requireCombatant(saved.state, spellCasterId).concentration,
    ).toBeNull();
    expect(
      requireCombatant(saved.state, spellTargetId).activeEffects.some(
        (effect) => effect.kind === "controlledVerticalSuspension",
      ),
    ).toBe(false);
  });

  test("unwilling creature save success rejects an inert initial-rise fill", () => {
    const spell = spellRecord(levitateUnitId);
    const session = levitateSpellBattle(spell);
    const state = session.state;
    const act = spellAct({
      session,
      spellId: levitateUnitId,
      slotLevel: 2,
    });
    const targetHole = requireHole(act.initialHoles, "targetChoice");
    const needsSave = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetFill(
          targetHole,
          levitateUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });
    expect(needsSave).toMatchObject({ tag: "needsHoles" });
    if (needsSave.tag !== "needsHoles") {
      throw new Error("Expected Levitate save hole.");
    }
    const saveHole = requireHole(
      battleResolutionHolesForTest(needsSave),
      "savingThrowOutcome",
    );
    const needsInitialRise = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetFill(
          targetHole,
          levitateUnitId,
          spellCasterId,
          spellTargetId,
        ),
        savingThrowOutcomeFill(saveHole, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    expect(needsInitialRise).toMatchObject({ tag: "needsHoles" });
    if (needsInitialRise.tag !== "needsHoles") {
      throw new Error("Expected Levitate initial-rise hole.");
    }
    const initialRiseHole = requireHole(
      battleResolutionHolesForTest(needsInitialRise),
      "controlledVerticalSuspensionInitialRise",
    );

    const invalid = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetFill(
          targetHole,
          levitateUnitId,
          spellCasterId,
          spellTargetId,
        ),
        savingThrowOutcomeFill(saveHole, [
          {
            targetId: spellTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
        controlledVerticalSuspensionInitialRiseFill(initialRiseHole, 5),
      ],
    });
    expect(invalid).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Successful ControlledVerticalSuspension creature saves are unaffected and do not use an initial-rise fill.",
    });
  });

  test("levitate creature cast requires a caller-selected initial rise up to 20 feet", () => {
    const spell = spellRecord(levitateUnitId);
    const session = levitateSpellBattle(spell);
    const state = session.state;
    const act = spellAct({
      session,
      spellId: levitateUnitId,
      slotLevel: 2,
    });
    const targetHole = requireHole(act.initialHoles, "targetChoice");
    const needsInitialRise = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          targetHole,
          levitateUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });
    expect(needsInitialRise).toMatchObject({ tag: "needsHoles" });
    if (needsInitialRise.tag !== "needsHoles") {
      throw new Error("Expected Levitate initial-rise hole.");
    }
    const initialRiseHole = requireHole(
      battleResolutionHolesForTest(needsInitialRise),
      "controlledVerticalSuspensionInitialRise",
    );

    const tooHigh = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          targetHole,
          levitateUnitId,
          spellCasterId,
          spellTargetId,
        ),
        controlledVerticalSuspensionInitialRiseFill(initialRiseHole, 25),
      ],
    });
    expect(tooHigh).toMatchObject({ tag: "invalid" });

    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          targetHole,
          levitateUnitId,
          spellCasterId,
          spellTargetId,
        ),
        controlledVerticalSuspensionInitialRiseFill(initialRiseHole, 5),
      ],
    });
    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Levitate with selected initial rise.");
    }
    expect(requireLevitatedEffect(resolved.state).altitudeFeet).toBe(
      movementFeet(5),
    );
  });

  test("a levitated creature in a Resilient Sphere can't change its altitude by rolling it", () => {
    const { state } = requireResolved(
      endTurn({ state: castWillingLevitate().state, actorId: spellCasterId }),
    );
    const enclosed = withEnclosingBarrier(state, spellTargetId);
    const rolled = (
      altitude: Pick<
        BattleControlledVerticalSuspensionMovementFact,
        "altitudeChange"
      >,
    ) => {
      const resolve = (fills: readonly BattleFill[]) =>
        resolveBattleSubject({
          state: enclosed,
          subject: {
            tag: "action",
            actorId: spellTargetId,
            action: "rollEnclosingBarrier",
          },
          fills,
        });
      const hole = requireResultHole(resolve([]), "movement");
      const asked = hole.factRequests.find(
        ({ kind }) => kind === "controlledVerticalSuspensionMovement",
      );
      if (asked?.kind !== "controlledVerticalSuspensionMovement")
        throw new Error("Expected the question about the levitated creature.");
      const { required: _r, maxAltitudeChangeFeet: _m, ...request } = asked;
      return resolve([
        movementFill(hole, {
          path: testMovementPath({ distanceFeet: 5, activity: "climbing" }),
          provokedOpportunityAttacks: [],
          controlledVerticalSuspensionMovement: {
            ...request,
            fixedObjectOrSurfaceWithinReach: true,
            ...altitude,
          },
        }),
      ]);
    };
    expect(rolled({}).tag).toBe("resolved");
    expect(
      rolled({
        altitudeChange: { direction: "down", distanceFeet: movementFeet(5) },
      }),
    ).toMatchObject({
      tag: "invalid",
      message: expect.stringContaining("changes no altitude"),
    });
  });

  test("self Levitate rises in open air as ordinary movement", () => {
    const cast = castWillingLevitate({ targetId: spellCasterId });
    const move = selfAltitudeMove(cast.state, "up", 20);
    expect(
      move,
      move.tag === "invalid" ? move.message : move.tag,
    ).toMatchObject({ tag: "resolved" });
    if (move.tag !== "resolved") throw new Error(JSON.stringify(move));
    expect(requireLevitatedEffect(move.state, spellCasterId).altitudeFeet).toBe(
      40,
    );
    expect(requireCombatant(move.state, spellCasterId).movementSpentFeet).toBe(
      20,
    );
    expect(move.state.currentTurnResources.selfAltitudeMovementSpentFeet).toBe(
      20,
    );
  });

  test("self Levitate sums both directions, refuses 15+10 atomically and permits 15+5", () => {
    const cast = castWillingLevitate({ targetId: spellCasterId });
    const first = selfAltitudeMove(cast.state, "up", 15);
    expect(first).toMatchObject({ tag: "resolved" });
    if (first.tag !== "resolved") throw new Error(JSON.stringify(first));
    const refused = selfAltitudeMove(first.state, "down", 10);
    expect(refused).toMatchObject({ tag: "invalid" });
    expect(refused.snapshot).toEqual(snapshotBattle(first.state));
    expect(first.state.currentTurnResources.selfAltitudeMovementSpentFeet).toBe(
      15,
    );
    const last = selfAltitudeMove(first.state, "down", 5);
    expect(last).toMatchObject({ tag: "resolved" });
    if (last.tag !== "resolved") throw new Error(JSON.stringify(last));
    expect(requireLevitatedEffect(last.state, spellCasterId).altitudeFeet).toBe(
      30,
    );
    expect(requireCombatant(last.state, spellCasterId).movementSpentFeet).toBe(
      20,
    );
    expect(last.state.currentTurnResources.selfAltitudeMovementSpentFeet).toBe(
      20,
    );
  });

  test("self altitude questions and answers survive codecs, and a new turn renews the allowance", () => {
    const cast = castWillingLevitate({ targetId: spellCasterId });
    const attempt = selfAltitudeAttempt(cast.state, "down", 20);
    const hole = attempt.hole;
    expect(hole.factRequests).toMatchObject([
      { selfAltitude: { remainingFeet: 20, altitudeFeet: 20 } },
    ]);
    expectActsDecode(cast.state);
    expect(
      Schema.decodeUnknownSync(BattleFillSchema)(
        Schema.encodeSync(BattleFillSchema)(attempt.fills[0]),
      ),
    ).toEqual(attempt.fills[0]);
    const down = resolveBattleSubject(attempt);
    if (down.tag !== "resolved") throw new Error(JSON.stringify(down));
    expect(requireLevitatedEffect(down.state, spellCasterId).altitudeFeet).toBe(
      0,
    );
    assertBattleSnapshotCodecRoundTripForTest(snapshotBattle(down.state));
    const next = nextCasterTurn(down.state);
    expect(
      next.currentTurnResources.selfAltitudeMovementSpentFeet,
    ).toBeUndefined();
    expect(selfAltitudeMove(next, "up", 20)).toMatchObject({ tag: "resolved" });
  });

  test("replacement self Levitate retains spent allowance and refuses the old occurrence", () => {
    const cast = castWillingLevitate({ targetId: spellCasterId });
    const next = nextCasterTurn(cast.state);
    const moved = selfAltitudeMove(next, "up", 15);
    if (moved.tag !== "resolved") throw new Error(JSON.stringify(moved));
    const old = selfAltitudeAttempt(moved.state, "down", 5).fills[0];
    const recast = castWillingLevitate({
      targetId: spellCasterId,
      state: moved.state,
    });
    expect(
      recast.state.currentTurnResources.selfAltitudeMovementSpentFeet,
    ).toBe(15);
    expect(
      requireLevitatedEffect(recast.state, spellCasterId).effectRef,
    ).not.toBe(requireLevitatedEffect(moved.state, spellCasterId).effectRef);
    const fresh = selfAltitudeAttempt(recast.state, "down", 5);
    expect(resolveBattleSubject({ ...fresh, fills: [old] })).toMatchObject({
      tag: "invalid",
    });
    expect(selfAltitudeMove(recast.state, "down", 10)).toMatchObject({
      tag: "invalid",
    });
    expect(selfAltitudeMove(recast.state, "down", 5)).toMatchObject({
      tag: "resolved",
    });
  });

  test.each([21, 0])(
    "self Levitate refuses illegal distance %s without changing state",
    (distance) => {
      const cast = castWillingLevitate({ targetId: spellCasterId });
      const result = selfAltitudeMove(cast.state, "up", distance);
      expect(result).toMatchObject({ tag: "invalid" });
      expect(result.snapshot).toEqual(snapshotBattle(cast.state));
    },
  );

  test("self altitude codecs reject fractional, missing and mixed-route answers", () => {
    const cast = castWillingLevitate({ targetId: spellCasterId });
    const fill = selfAltitudeAttempt(cast.state, "up", 5).fills[0];
    const encoded = Schema.encodeSync(BattleFillSchema)(fill);
    if (encoded.kind !== "movement")
      throw new Error("Expected encoded movement.");
    for (const witness of [
      {
        ...fill.value.controlledVerticalSuspensionMovement,
        altitudeChange: { direction: "up", distanceFeet: 1.5 },
      },
      {
        ...fill.value.controlledVerticalSuspensionMovement,
        altitudeChange: undefined,
      },
      {
        ...fill.value.controlledVerticalSuspensionMovement,
        fixedObjectOrSurfaceWithinReach: true,
      },
    ]) {
      expect(() =>
        Schema.decodeUnknownSync(BattleFillSchema)({
          ...encoded,
          value: {
            ...encoded.value,
            controlledVerticalSuspensionMovement: witness,
          },
        }),
      ).toThrow();
    }
  });

  test("self Levitate respects Speed, path distance, surface mode and altitude floor", () => {
    const cast = castWillingLevitate({
      targetId: spellCasterId,
      initialRiseFeet: 5,
    });
    expect(selfAltitudeMove(cast.state, "down", 10)).toMatchObject({
      tag: "invalid",
    });
    const attempt = selfAltitudeAttempt(cast.state, "up", 20);
    const fill = attempt.fills[0];
    for (const path of [
      testMovementPath({ distanceFeet: 15 }),
      testMovementPath({ distanceFeet: 20, activity: "climbing" }),
      testMovementPath({ distanceFeet: 20, difficultTerrain: "tableTerrain" }),
    ]) {
      const refused = resolveBattleSubject({
        ...attempt,
        fills: [{ ...fill, value: { ...fill.value, path } }],
      });
      expect(refused).toMatchObject({ tag: "invalid" });
      expect(refused.snapshot).toEqual(snapshotBattle(cast.state));
    }
    const ordinary = movementFill(attempt.hole, {
      distanceFeet: 5,
      provokedOpportunityAttacks: [],
    });
    expect(
      resolveBattleSubject({ ...attempt, fills: [ordinary] }),
    ).toMatchObject({ tag: "invalid" });
  });

  test("a self-altitude discriminator cannot authorize another caster's target or a Reaction move", () => {
    const cast = castWillingLevitate();
    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    if (targetTurn.tag !== "resolved")
      throw new Error(JSON.stringify(targetTurn));
    const attempt = selfAltitudeAttempt(
      targetTurn.state,
      "up",
      5,
      spellTargetId,
    );
    expect(resolveBattleSubject(attempt)).toMatchObject({ tag: "invalid" });
    const self = castWillingLevitate({ targetId: spellCasterId });
    const fill = selfAltitudeAttempt(self.state, "up", 5).fills[0];
    expect(
      parseBattleMovement(self.state, spellCasterId, fill, {
        kind: "budgetedMovement",
        movementBudgetFeet: movementFeet(30),
        spendsTurnMovement: false,
      }),
    ).toMatchObject({ tag: "invalid" });
    expect(
      parseBattleMovement(self.state, spellCasterId, fill, {
        kind: "budgetedMovement",
        movementBudgetFeet: movementFeet(30),
        spendsTurnMovement: true,
      }),
    ).toMatchObject({ tag: "ok" });
  });

  test("Command Approach preserves its surface route without offering the caster's ordinary self-altitude option", () => {
    const session = spellBattle({
      preparedSpells: [spellRecord(levitateUnitId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetPreparedSpells: [spellRecord(commandUnitId)],
    });
    const cast = castWillingLevitate({ targetId: spellCasterId, session });
    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    if (targetTurn.tag !== "resolved")
      throw new Error(JSON.stringify(targetTurn));
    const act = spellAct({
      session: battleRuntimeSessionWithState(session, targetTurn.state),
      spellId: commandUnitId,
      slotLevel: 1,
    });
    const target = spellTargetListFill(
      requireHole(act.initialHoles, "spellTargetList"),
      spellTargetId,
      commandUnitId,
      [spellCasterId],
    );
    const choice: BattleFill = {
      kind: "compelledBehaviorOptionChoice",
      holeId: requireHole(act.initialHoles, "compelledBehaviorOptionChoice")
        .holeId,
      value: "approach",
    };
    const asked = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [target, choice],
    });
    if (asked.tag !== "needsHoles") throw new Error(JSON.stringify(asked));
    const save = savingThrowOutcomeFill(
      requireHole(battleResolutionHolesForTest(asked), "savingThrowOutcome"),
      [{ targetId: spellCasterId, succeeded: false, withoutRoll: true }],
    );
    const commanded = resolveBattleSubject({
      state: targetTurn.state,
      subject: act.subject,
      fills: [target, choice, save],
    });
    if (commanded.tag !== "resolved")
      throw new Error(JSON.stringify(commanded));
    const casterTurn = endTurn({
      state: commanded.state,
      actorId: spellTargetId,
    });
    if (casterTurn.tag !== "resolved")
      throw new Error(JSON.stringify(casterTurn));
    const approach = discoverBattleActCandidates(casterTurn.state).find(
      (candidate) =>
        candidate.subject.tag === "runtimeCommand" &&
        candidate.subject.command === "executeCompelledApproach",
    );
    if (approach === undefined) throw new Error("Expected Command Approach.");
    const question = requireHole(approach.initialHoles, "movement");
    expect(question.factRequests).toMatchObject([
      { kind: "controlledVerticalSuspensionMovement", required: true },
    ]);
    expect(
      question.factRequests.some(
        (request) =>
          request.kind === "controlledVerticalSuspensionMovement" &&
          request.selfAltitude !== undefined,
      ),
    ).toBe(false);
    expectActsDecode(casterTurn.state);
  });

  test("a lost suspension or movement budget before adoption leaves altitude and both budgets untouched", () => {
    const cast = castWillingLevitate({ targetId: spellCasterId });
    const fill = selfAltitudeAttempt(cast.state, "up", 20).fills[0];
    const parsed = parseBattleMovement(cast.state, spellCasterId, fill);
    if (parsed.tag !== "ok") throw new Error(parsed.message);
    const ended = breakBattleConcentration(cast.state, spellCasterId);
    expect(applyBattleMovement(ended, parsed.movement)).toBe(ended);
    const mover = requireCombatant(cast.state, spellCasterId);
    const slowedBudget = {
      ...cast.state,
      combatants: new Map(cast.state.combatants).set(spellCasterId, {
        ...mover,
        movementSpentFeet: movementFeet(15),
      }),
    };
    expect(applyBattleMovement(slowedBudget, parsed.movement)).toBe(
      slowedBudget,
    );
    const prone = {
      ...cast.state,
      combatants: new Map(cast.state.combatants).set(
        spellCasterId,
        testBattleCreatureStateWithConditions(
          mover,
          applyCondition(mover.standaloneConditions, "prone"),
        ),
      ),
    };
    expect(applyBattleMovement(prone, parsed.movement)).toBe(prone);
  });

  test("levitated target movement requires a fixed-object or surface witness and can climb down", () => {
    const cast = castWillingLevitate();
    const targetTurn = endTurn({
      state: cast.state,
      actorId: spellCasterId,
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected caster end turn.");
    }
    const moveAct = discoverBattleActCandidates(targetTurn.state).find(
      (candidate) =>
        candidate.subject.tag === "runtimeCommand" &&
        candidate.subject.command === "move",
    );
    expect(moveAct).toBeDefined();
    if (moveAct === undefined) {
      throw new Error("Expected target move act.");
    }
    const movementHole = requireHole(moveAct.initialHoles, "movement");

    const levitated = requireLevitatedEffect(targetTurn.state);
    expectActsDecode(targetTurn.state);
    expect(movementHole.factRequests).toEqual([
      {
        kind: "controlledVerticalSuspensionMovement",
        required: true,
        effectRef: levitated.effectRef,
        sourceCombatantId: spellCasterId,
        sourceProcedureRef: levitated.sourceProcedureRef,
        maxAltitudeChangeFeet: 20,
      },
    ]);
    const missingWitness = resolveBattleSubject({
      state: targetTurn.state,
      subject: moveAct.subject,
      fills: [
        movementFill(movementHole, {
          distanceFeet: 5,
          provokedOpportunityAttacks: [],
        }),
      ],
    });
    expect(missingWitness).toMatchObject({ tag: "invalid" });

    const ordinaryWalkWhileLevitated = resolveBattleSubject({
      state: targetTurn.state,
      subject: moveAct.subject,
      fills: [
        movementFill(movementHole, {
          distanceFeet: 5,
          provokedOpportunityAttacks: [],
          controlledVerticalSuspensionMovement: {
            kind: "controlledVerticalSuspensionMovement",
            effectRef: requireLevitatedEffect(targetTurn.state).effectRef,
            sourceCombatantId: spellCasterId,
            sourceProcedureRef: requireLevitatedEffect(targetTurn.state)
              .sourceProcedureRef,
            fixedObjectOrSurfaceWithinReach: true,
            altitudeChange: {
              direction: "down",
              distanceFeet: movementFeet(5),
            },
          },
        }),
      ],
    });
    expect(ordinaryWalkWhileLevitated).toMatchObject({
      tag: "invalid",
      message:
        "ControlledVerticalSuspension movement must climb along every segment of its path.",
    });

    // ASSUMPTIONS.md A61: Prone allows only crawling and Levitate only
    // climbing, so a Prone Levitated creature can't move along a path.
    const target = targetTurn.state.combatants.get(moveAct.subject.actorId);
    if (target === undefined) {
      throw new Error("Expected the levitated mover.");
    }
    const proneLevitated = resolveBattleSubject({
      state: {
        ...targetTurn.state,
        combatants: new Map(targetTurn.state.combatants).set(
          target.combatantId,
          testBattleCreatureStateWithConditions(
            target,
            applyCondition(target.standaloneConditions, "prone"),
          ),
        ),
      },
      subject: moveAct.subject,
      fills: [
        movementFill(movementHole, {
          path: testMovementPath({ distanceFeet: 5, activity: "crawling" }),
          provokedOpportunityAttacks: [],
          controlledVerticalSuspensionMovement: {
            kind: "controlledVerticalSuspensionMovement",
            effectRef: requireLevitatedEffect(targetTurn.state).effectRef,
            sourceCombatantId: spellCasterId,
            sourceProcedureRef: requireLevitatedEffect(targetTurn.state)
              .sourceProcedureRef,
            fixedObjectOrSurfaceWithinReach: true,
          },
        }),
      ],
    });
    expect(proneLevitated).toMatchObject({
      tag: "invalid",
      message: expect.stringContaining("A61"),
    });

    const moved = resolveBattleSubject({
      state: targetTurn.state,
      subject: moveAct.subject,
      fills: [
        movementFill(movementHole, {
          path: testMovementPath({ distanceFeet: 5, activity: "climbing" }),
          provokedOpportunityAttacks: [],
          controlledVerticalSuspensionMovement: {
            kind: "controlledVerticalSuspensionMovement",
            effectRef: requireLevitatedEffect(targetTurn.state).effectRef,
            sourceCombatantId: spellCasterId,
            sourceProcedureRef: requireLevitatedEffect(targetTurn.state)
              .sourceProcedureRef,
            fixedObjectOrSurfaceWithinReach: true,
            altitudeChange: {
              direction: "down",
              distanceFeet: movementFeet(5),
            },
          },
        }),
      ],
    });
    expect(moved).toMatchObject({ tag: "resolved" });
    if (moved.tag !== "resolved") {
      throw new Error("Expected witnessed Levitate movement.");
    }
    expect(requireLevitatedEffect(moved.state).altitudeFeet).toBe(
      movementFeet(15),
    );
  });

  test("caster Magic Action altitude control requires range facts and rejects stale acts", () => {
    const cast = castWillingLevitate();
    const targetTurn = endTurn({
      state: cast.state,
      actorId: spellCasterId,
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected caster end turn.");
    }
    const nextCasterTurn = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
    });
    if (nextCasterTurn.tag !== "resolved") {
      throw new Error("Expected target end turn.");
    }
    const altitudeAct = discoverBattleActCandidates(nextCasterTurn.state).find(
      (candidate) =>
        candidate.subject.tag === "runtimeCommand" &&
        candidate.subject.command ===
          "controlledVerticalSuspensionAltitudeControl",
    );
    expect(altitudeAct).toBeDefined();
    if (altitudeAct === undefined) {
      throw new Error("Expected Levitate altitude control act.");
    }
    const hole = requireHole(
      altitudeAct.initialHoles,
      "controlledVerticalSuspensionAltitudeChange",
    );
    const levitated = requireLevitatedEffect(nextCasterTurn.state);
    const witnessedAltitudeChange =
      controlledVerticalSuspensionAltitudeChangeFill(hole, "up", 10, [
        {
          kind: "controlledVerticalSuspensionTargetWithinRange",
          effectRef: levitated.effectRef,
          sourceCombatantId: spellCasterId,
          sourceProcedureRef: levitated.sourceProcedureRef,
          targetId: spellTargetId,
          rangeFeet: movementFeet(60),
        },
      ]);
    const missingFact = resolveBattleSubject({
      state: nextCasterTurn.state,
      subject: altitudeAct.subject,
      fills: [
        controlledVerticalSuspensionAltitudeChangeFill(hole, "up", 10, []),
      ],
    });
    expect(missingFact).toMatchObject({ tag: "invalid" });
    expect(
      resolveBattleSubject({
        state: breakBattleConcentration(nextCasterTurn.state, spellCasterId),
        subject: altitudeAct.subject,
        fills: [witnessedAltitudeChange],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message:
        "ControlledVerticalSuspension altitude control is no longer active for the target.",
    });

    const raised = resolveBattleSubject({
      state: nextCasterTurn.state,
      subject: altitudeAct.subject,
      fills: [witnessedAltitudeChange],
    });
    expect(raised).toMatchObject({
      tag: "resolved",
      snapshot: { turn: { actionResources: [] } },
    });
    if (raised.tag !== "resolved") {
      throw new Error("Expected Levitate altitude control.");
    }
    expect(requireLevitatedEffect(raised.state).altitudeFeet).toBe(
      movementFeet(30),
    );
    expect(
      resolveBattleSubject({
        state: raised.state,
        subject: altitudeAct.subject,
        fills: [witnessedAltitudeChange],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message:
        "Magic action is no longer available for ControlledVerticalSuspension altitude control.",
    });
  });

  test("altitude control mutates only the selected Levitate occurrence", () => {
    const cast = castWillingLevitate();
    const casterTurn = advanceToNextCasterTurn(cast.state);
    const original = requireLevitatedEffect(casterTurn);
    const targetBeforeAllocation = requireCombatant(casterTurn, spellTargetId);
    const casterBeforeAllocation = requireCombatant(casterTurn, spellCasterId);
    const twoOccurrences = battleStateWithAllocatedEffectForTest({
      state: casterTurn,
      ownerId: spellTargetId,
      effect: {
        kind: "controlledVerticalSuspension",
        sourceProcedureRef: original.sourceProcedureRef,
        sourceCombatantId: original.sourceCombatantId,
        altitudeFeet: original.altitudeFeet,
        expiresAt: original.expiresAt,
      },
    });
    const targetAfterAllocation = requireCombatant(
      twoOccurrences,
      spellTargetId,
    );
    const casterAfterAllocation = requireCombatant(
      twoOccurrences,
      spellCasterId,
    );
    const selected = targetAfterAllocation.activeEffects.find(
      (effect) =>
        effect.kind === "controlledVerticalSuspension" &&
        effect.effectRef !== original.effectRef,
    );
    if (selected?.kind !== "controlledVerticalSuspension") {
      throw new Error("Expected a second allocated Levitate occurrence.");
    }
    expect(Number(targetAfterAllocation.nextEffectOrdinal)).toBe(
      Number(targetBeforeAllocation.nextEffectOrdinal) + 1,
    );
    expect(casterAfterAllocation.nextEffectOrdinal).toBe(
      casterBeforeAllocation.nextEffectOrdinal,
    );
    expect(
      casterAfterAllocation.activeEffects.some(
        (effect) => effect.effectRef === selected.effectRef,
      ),
    ).toBe(false);
    const altitudeAct = discoverBattleActCandidates(twoOccurrences).find(
      (candidate) =>
        candidate.subject.tag === "runtimeCommand" &&
        candidate.subject.command ===
          "controlledVerticalSuspensionAltitudeControl" &&
        candidate.subject.effectRef === selected.effectRef,
    );
    if (altitudeAct === undefined) {
      throw new Error("Expected the selected Levitate occurrence control act.");
    }
    const hole = requireHole(
      altitudeAct.initialHoles,
      "controlledVerticalSuspensionAltitudeChange",
    );
    expect(hole.effectRef).toBe(selected.effectRef);
    const awaitingAltitudeChange = resolveBattleSubject({
      state: twoOccurrences,
      subject: altitudeAct.subject,
      fills: [],
    });
    if (awaitingAltitudeChange.tag !== "needsHoles") {
      throw new Error("Expected Levitate altitude-change hole.");
    }
    assertBattleSnapshotCodecRoundTripForTest(awaitingAltitudeChange.snapshot);
    const staleRangeFact = {
      kind: "controlledVerticalSuspensionTargetWithinRange" as const,
      effectRef: original.effectRef,
      sourceCombatantId: spellCasterId,
      sourceProcedureRef: original.sourceProcedureRef,
      targetId: spellTargetId,
      rangeFeet: movementFeet(60),
    };
    expect(
      resolveBattleSubject({
        state: twoOccurrences,
        subject: altitudeAct.subject,
        fills: [
          controlledVerticalSuspensionAltitudeChangeFill(hole, "up", 10, [
            staleRangeFact,
          ]),
        ],
      }),
    ).toMatchObject({ tag: "invalid" });
    const raised = resolveBattleSubject({
      state: twoOccurrences,
      subject: altitudeAct.subject,
      fills: [
        controlledVerticalSuspensionAltitudeChangeFill(hole, "up", 10, [
          {
            kind: "controlledVerticalSuspensionTargetWithinRange",
            effectRef: selected.effectRef,
            sourceCombatantId: spellCasterId,
            sourceProcedureRef: selected.sourceProcedureRef,
            targetId: spellTargetId,
            rangeFeet: movementFeet(60),
          },
        ]),
      ],
    });
    expect(raised).toMatchObject({ tag: "resolved" });
    if (raised.tag !== "resolved") {
      throw new Error("Expected exact-occurrence altitude control to resolve.");
    }
    assertBattleSnapshotCodecRoundTripForTest(raised.snapshot);
    const levitateEffects = requireCombatant(
      raised.state,
      spellTargetId,
    ).activeEffects.filter(
      (effect) => effect.kind === "controlledVerticalSuspension",
    );
    expect(levitateEffects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          effectRef: original.effectRef,
          altitudeFeet: movementFeet(20),
        }),
        expect.objectContaining({
          effectRef: selected.effectRef,
          altitudeFeet: movementFeet(30),
        }),
      ]),
    );
  });

  test("self-target Levitate uses movement, not a caster Magic Action, to change altitude", () => {
    const cast = castWillingLevitate({
      targetId: spellCasterId,
      initialRiseFeet: 10,
    });
    const casterTurn = advanceToNextCasterTurn(cast.state);
    expect(
      discoverBattleActCandidates(casterTurn).some(
        (candidate) =>
          candidate.subject.tag === "runtimeCommand" &&
          candidate.subject.command ===
            "controlledVerticalSuspensionAltitudeControl",
      ),
    ).toBe(false);
    const moveAct = discoverBattleActCandidates(casterTurn).find(
      (candidate) =>
        candidate.subject.tag === "runtimeCommand" &&
        candidate.subject.command === "move",
    );
    expect(moveAct).toBeDefined();
    if (moveAct === undefined) {
      throw new Error("Expected self-target move act.");
    }
    const movementHole = requireHole(moveAct.initialHoles, "movement");
    const moved = resolveBattleSubject({
      state: casterTurn,
      subject: moveAct.subject,
      fills: [
        movementFill(movementHole, {
          path: testMovementPath({ distanceFeet: 5, activity: "climbing" }),
          provokedOpportunityAttacks: [],
          controlledVerticalSuspensionMovement: {
            kind: "controlledVerticalSuspensionMovement",
            effectRef: requireLevitatedEffect(casterTurn, spellCasterId)
              .effectRef,
            sourceCombatantId: spellCasterId,
            sourceProcedureRef: requireLevitatedEffect(
              casterTurn,
              spellCasterId,
            ).sourceProcedureRef,
            fixedObjectOrSurfaceWithinReach: true,
            altitudeChange: {
              direction: "up",
              distanceFeet: movementFeet(5),
            },
          },
        }),
      ],
    });
    expect(moved).toMatchObject({ tag: "resolved" });
    if (moved.tag !== "resolved") {
      throw new Error("Expected self-target Levitate movement.");
    }
    expect(
      requireLevitatedEffect(moved.state, spellCasterId).altitudeFeet,
    ).toBe(movementFeet(15));
  });

  test("concentration and duration cleanup remove the levitated creature projection", () => {
    const cast = castWillingLevitate();
    const concentrationBroken = breakBattleConcentration(
      cast.state,
      spellCasterId,
    );
    expect(
      requireCombatant(concentrationBroken, spellCasterId).concentration,
    ).toBeNull();
    expect(
      requireCombatant(concentrationBroken, spellTargetId).activeEffects.some(
        (effect) => effect.kind === "controlledVerticalSuspension",
      ),
    ).toBe(false);

    const target = requireCombatant(cast.state, spellTargetId);
    const nearlyExpired: BattleState = {
      ...cast.state,
      combatants: new Map(cast.state.combatants).set(spellTargetId, {
        ...target,
        activeEffects: target.activeEffects.map((effect) =>
          effect.kind === "controlledVerticalSuspension" &&
          effect.expiresAt.kind === "concentration"
            ? {
                ...effect,
                expiresAt: {
                  ...effect.expiresAt,
                  durationTicks: elapsedTimeTicks(1),
                },
              }
            : effect,
        ),
      }),
    };
    const expired = advanceToNextCasterTurn(nearlyExpired);
    expect(requireCombatant(expired, spellCasterId).concentration).toBeNull();
    expect(
      requireCombatant(expired, spellTargetId).activeEffects.some(
        (effect) => effect.kind === "controlledVerticalSuspension",
      ),
    ).toBe(false);
  });

  test("Levitate concentration cleanup preserves an unrelated target resistance", () => {
    const cast = castWillingLevitate();
    const unrelatedSource = battleProcedureExecutionRefForTest(
      "synthetic-levitate-unrelated-resistance",
    );
    const state = battleStateWithAllocatedEffectForTest({
      state: cast.state,
      ownerId: spellTargetId,
      effect: {
        kind: "damageResistance" as const,
        sourceProcedureRef: unrelatedSource,
        sourceCombatantId: spellTargetId,
        damageType: "cold" as const,
        expiresAt: {
          kind: "duration" as const,
          durationTicks: elapsedTimeTicks(10),
        },
      },
    });

    const broken = breakBattleConcentration(state, spellCasterId);
    const brokenTarget = requireCombatant(broken, spellTargetId);
    expect(brokenTarget.activeEffects).toContainEqual(
      expect.objectContaining({
        kind: "damageResistance",
        sourceProcedureRef: unrelatedSource,
        damageType: "cold",
      }),
    );
    expect(
      brokenTarget.activeEffects.some(
        (effect) => effect.kind === "controlledVerticalSuspension",
      ),
    ).toBe(false);
  });
});

function selfAltitudeAttempt(
  state: BattleState,
  direction: "up" | "down",
  distanceFeet: number,
  moverId: CombatantId = spellCasterId,
) {
  const act = discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "move" &&
      candidate.subject.actorId === moverId,
  );
  if (act === undefined) throw new Error("Expected move.");
  const hole = requireHole(act.initialHoles, "movement");
  const request = hole.factRequests.find(
    (candidate) => candidate.kind === "controlledVerticalSuspensionMovement",
  );
  if (request === undefined) {
    throw new Error("Expected the movement question's suspension request.");
  }
  return {
    hole,
    state,
    subject: act.subject,
    fills: [
      movementFill(hole, {
        distanceFeet,
        provokedOpportunityAttacks: [],
        controlledVerticalSuspensionMovement: {
          kind: request.kind,
          movementMode: "selfAltitude",
          effectRef: request.effectRef,
          sourceCombatantId: request.sourceCombatantId,
          sourceProcedureRef: request.sourceProcedureRef,
          altitudeChange: {
            direction,
            distanceFeet: movementFeet(distanceFeet),
          },
        },
      }),
    ] as const,
  };
}

function selfAltitudeMove(
  state: BattleState,
  direction: "up" | "down",
  distanceFeet: number,
) {
  return resolveBattleSubject(
    selfAltitudeAttempt(state, direction, distanceFeet),
  );
}

function nextCasterTurn(state: BattleState): BattleState {
  const target = endTurn({ state, actorId: spellCasterId });
  if (target.tag !== "resolved") throw new Error(JSON.stringify(target));
  const caster = endTurn({ state: target.state, actorId: spellTargetId });
  if (caster.tag !== "resolved") throw new Error(JSON.stringify(caster));
  return caster.state;
}

function castWillingLevitate(
  input: {
    readonly initialRiseFeet?: number;
    readonly targetId?: CombatantId;
    readonly state?: BattleState;
    readonly session?: BattleRuntimeSession;
  } = {},
): Extract<
  ReturnType<typeof resolveBattleSubject>,
  { readonly tag: "resolved" }
> {
  const spell = spellRecord(levitateUnitId);
  const originalSession = input.session ?? levitateSpellBattle(spell);
  const session =
    input.state === undefined
      ? originalSession
      : battleRuntimeSessionWithState(originalSession, input.state);
  const state = session.state;
  const act = spellAct({
    session,
    spellId: levitateUnitId,
    slotLevel: 2,
  });
  const targetHole = requireHole(act.initialHoles, "targetChoice");
  const targetId = input.targetId ?? spellTargetId;
  const needsInitialRise = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      knownWillingSpellTargetFill(
        targetHole,
        levitateUnitId,
        spellCasterId,
        targetId,
      ),
    ],
  });
  if (needsInitialRise.tag !== "needsHoles") {
    throw new Error("Expected Levitate initial-rise hole.");
  }
  const initialRiseHole = requireHole(
    battleResolutionHolesForTest(needsInitialRise),
    "controlledVerticalSuspensionInitialRise",
  );
  const resolved = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      knownWillingSpellTargetFill(
        targetHole,
        levitateUnitId,
        spellCasterId,
        targetId,
      ),
      controlledVerticalSuspensionInitialRiseFill(
        initialRiseHole,
        input.initialRiseFeet ?? 20,
      ),
    ],
  });
  if (resolved.tag !== "resolved") {
    throw new Error("Expected Levitate to resolve.");
  }
  return resolved;
}

function levitateSpellBattle(spell: ReturnType<typeof spellRecord>) {
  return spellBattle({
    preparedSpells: [spell],
    spellSlots: [{ spellLevel: 2, count: 2 }],
  });
}

function requireLevitatedEffect(
  state: BattleState,
  targetId: CombatantId = spellTargetId,
) {
  const target = requireCombatant(state, targetId);
  const effect = target.activeEffects.find(
    (candidate) => candidate.kind === "controlledVerticalSuspension",
  );
  if (effect === undefined) {
    throw new Error("Expected Levitate active effect.");
  }
  const facts = spellProcedureBoundToActiveEffect(state, effect);
  if (facts?.procedure !== "controlledVerticalSuspension") {
    throw new Error("Expected bound Levitate procedure facts.");
  }
  return {
    ...effect,
    maxAltitudeChangeFeet: facts.maxAltitudeChangeFeet,
    rangeFeet: facts.rangeFeet,
  };
}

function controlledVerticalSuspensionAltitudeChangeFill(
  hole: Extract<
    BattleHole,
    { readonly kind: "controlledVerticalSuspensionAltitudeChange" }
  >,
  direction: "up" | "down",
  distanceFeet: number,
  spatialFacts: Extract<
    BattleFill,
    { readonly kind: "controlledVerticalSuspensionAltitudeChange" }
  >["spatialFacts"],
): Extract<
  BattleFill,
  { readonly kind: "controlledVerticalSuspensionAltitudeChange" }
> {
  return {
    kind: "controlledVerticalSuspensionAltitudeChange",
    holeId: hole.holeId,
    value: { direction, distanceFeet: movementFeet(distanceFeet) },
    spatialFacts,
  };
}

function controlledVerticalSuspensionInitialRiseFill(
  hole: Extract<
    BattleHole,
    { readonly kind: "controlledVerticalSuspensionInitialRise" }
  >,
  distanceFeet: number,
): Extract<
  BattleFill,
  { readonly kind: "controlledVerticalSuspensionInitialRise" }
> {
  return {
    kind: "controlledVerticalSuspensionInitialRise",
    holeId: hole.holeId,
    value: { distanceFeet: movementFeet(distanceFeet) },
  };
}

function advanceToNextCasterTurn(state: BattleState): BattleState {
  const targetTurn = endTurn({
    state,
    actorId: spellCasterId,
  });
  if (targetTurn.tag !== "resolved") {
    throw new Error("Expected caster end turn.");
  }
  const casterTurn = endTurn({
    state: targetTurn.state,
    actorId: spellTargetId,
  });
  if (casterTurn.tag !== "resolved") {
    throw new Error("Expected target end turn.");
  }
  return casterTurn.state;
}
