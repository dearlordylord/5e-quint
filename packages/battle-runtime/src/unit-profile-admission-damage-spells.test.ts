import { DistanceFeet } from "@dnd/shared/types";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { PositiveInteger, spellSlotLevel } from "@dnd/shared/types";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection QMBT14 acid_splash magic_missile ray_of_frost
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV28B inflict_wounds poison_spray sacred_flame
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV89A chill_touch
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV28D guiding_bolt ray_of_sickness shocking_grasp vicious_mockery
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV29A burning_hands
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV54 fireball
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV55 shatter
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-SPELL-MIND-SPIKE mind_spike
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L3-SPELL-LIGHTNING-BOLT-RUNTIME-SURVEY lightning_bolt
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-ACID-ARROW-DELAYED-RUNTIME-SUPPORT acid_arrow
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L19E-01-L5-AREA-SAVE-DAMAGE cone_of_cold flame_strike
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-damage-save-or-attack spell.invocation-acid-arrow-attack-timing
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.ACID_ARROW_ATTACK_TIMING
// KERNEL-COVERAGE: parity-witness BATTLE.DAMAGE.SPELL_SAVE_ATTACK_BRANCHES
// KERNEL-COVERAGE: parity-witness BATTLE.DAMAGE.SPELL_SAVE_ATTACK_BRANCHES
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import type { SpellMechanics, SpellRecord } from "@dnd/surface/surface/types";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import {
  spellActivationAttachmentPath,
  spellActivationEffectPath,
  spellActivationPhasePath,
  spellMechanicsHeaderPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import { decodeCreatureImmunityDeclarationSync } from "@dnd/surface/surface/schema";
import fc from "fast-check";
import { spellAdmissionIdentity } from "./procedure-execution/spell-combining-key.ts";
import { describe, expect, test } from "vitest";
import {
  acidArrowUnitId,
  acidSplashUnitId,
  burningHandsUnitId,
  chillTouchUnitId,
  coneOfColdUnitId,
  fireballUnitId,
  flameStrikeUnitId,
  guidingBoltUnitId,
  saveGatedConditionWithRepeatUnitId,
  saveGatedConditionWithRepeatDurationTicks,
  inflictWoundsUnitId,
  lightningBoltUnitId,
  magicMissileUnitId,
  mindSpikeDurationTicks,
  mindSpikeUnitId,
  poisonSprayUnitId,
  rayOfFrostUnitId,
  rayOfSicknessUnitId,
  sacredFlameUnitId,
  shockingGraspUnitId,
  shatterUnitId,
  spellCasterId,
  spellTargetId,
  viciousMockeryUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  maybeSpellAct,
  savingThrowOutcomeFill,
  spellAct,
  spellActInvocation,
  spellHoleInvocation,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { characterSpellProcedure } from "./character-execution-admission.ts";
import {
  decodeSpellRecordForTest,
  spellAdmissionSource,
  spellRecord,
} from "./unit-profile-admission-spell-record.test-support.ts";
import {
  battleObjectId,
  cantripSpellInvocationRef,
  combatantId,
  endTurn,
  Hp,
  resolveBattleSubject,
  inspectRegisteredSpellMechanicsForTest,
  snapshotBattle,
  spellId,
  spellSlotInvocationRef,
} from "./unit-profile-admission.test-support.ts";
import type {
  ActivationPhase,
  BattleFill,
  BattleHole,
  BattleObjectDamageDisposition,
  BattleObjectIgnitionDisposition,
  BattleRuntimeSession,
  BattleState,
  CombatantId,
  EffectAtom,
} from "./unit-profile-admission.test-support.ts";
import { tickDurationEffects } from "./battle-reducer/turn-boundary-lifecycle.ts";
import {
  repeatedDamageAllocationActionKind,
  repeatedDamageAllocationInvocationFacts,
  repeatedDamageAllocationInvocationResourceFacts,
} from "./battle-reducer/spell-procedure-profiles/repeated-damage-allocation-facts.ts";
import {
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  requireCharacterSpellProcedureRefForTest,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { projectSpellDefinitionRuleFacts } from "./procedure-admission/spell-definition-rule-facts.ts";
import {
  battleSpellExecutionSourceFromAdmission,
  type BattleSpellAdmissionSource,
} from "./battle-state-execution.ts";
import { spellAdmissionContextFor } from "./battle-reducer/spell-procedure-profiles/admission-context.ts";
import { repeatedDamageAllocationProfile } from "./battle-reducer/spell-procedure-profiles/repeated-damage-allocation.ts";
import type { SpellMechanicsAdmissionSource } from "./battle-reducer/spell-procedure-profiles/spell-mechanics-admission.ts";

const fireballObjectId = battleObjectId("unit-profile-fireball-object");

function repeatedDamageMechanicsSource(
  source: BattleSpellAdmissionSource,
): SpellMechanicsAdmissionSource {
  return {
    mechanics: source.mechanics,
    spellDefinitionRuleFacts: source.spellDefinitionRuleFacts,
  };
}

type RepeatedDamageAllocationFailedFact = Extract<
  ReturnType<typeof repeatedDamageAllocationProfile.admitMechanics>,
  { readonly tag: "unsupported" }
>["issues"][number]["failedFact"];

function expectUnsupportedRepeatedDamageMechanics(
  mechanics: SpellMechanics,
  failedFact: RepeatedDamageAllocationFailedFact,
  mechanicsPath: UnitMechanicsPath,
): void {
  const result = repeatedDamageAllocationProfile.admitMechanics({
    mechanics,
    spellDefinitionRuleFacts: projectSpellDefinitionRuleFacts(mechanics),
  });
  expect(result.tag).toBe("unsupported");
  if (result.tag !== "unsupported") return;
  expect(result.issues).toEqual([
    expect.objectContaining({ failedFact, mechanicsPath }),
  ]);
}

describe("repeatedDamageAllocation static admission", () => {
  test("projects the complete repeated-damage root and binds slot-scaled execution facts", () => {
    const source = spellAdmissionSource(spellRecord(magicMissileUnitId));
    const result = repeatedDamageAllocationProfile.admitMechanics(
      repeatedDamageMechanicsSource(source),
    );

    expect(result.tag).toBe("supported");
    if (result.tag !== "supported") return;
    expect(result.admitted.facts).toMatchObject({
      level: 1,
      rangeFeet: 120,
      repeatedEffectCount: {
        base: 3,
        baseLevel: 1,
        perSlotAboveBase: 1,
      },
      damage: {
        expr: { dice: 1, dieSize: 4, flat: 1 },
        damageType: "force",
      },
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
        spellActivationPhasePath(PositiveInteger(1)),
        spellActivationAttachmentPath(PositiveInteger(1)),
        spellActivationEffectPath(PositiveInteger(1), PositiveInteger(1)),
      ],
      unowned: [],
    });

    const session = spellBattle({ preparedSpells: [] });
    const actor = session.state.combatants.get(spellCasterId);
    if (actor === undefined) throw new Error("Expected spell caster fixture.");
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
            spellLevel: spellSlotLevel(3),
            payment: { tag: "slot", slotPool: "spellcasting" },
          },
        ],
      },
    );
    expect(invocations.map((invocation) => invocation.targeting)).toEqual([
      { kind: "repeatedEffectTargetAllocation", repeatedEffectCount: 3 },
      { kind: "repeatedEffectTargetAllocation", repeatedEffectCount: 5 },
    ]);
    expect(
      invocations.every((invocation) => !("mechanics" in invocation.spell)),
    ).toBe(true);
  });

  test("recognizes the same mechanics after authored identity changes", () => {
    const original = spellRecord(magicMissileUnitId);
    const renamed = {
      ...original,
      id: parseSharedUnitId("synthetic_repeated_force_darts"),
      name: "Synthetic Repeated Force Darts",
      provenance: {
        kind: "synthetic-test" as const,
        section: "battle-runtime/synthetic-repeated-force-darts",
      },
    };
    const originalResult = repeatedDamageAllocationProfile.admitMechanics(
      repeatedDamageMechanicsSource(spellAdmissionSource(original)),
    );
    const renamedResult = repeatedDamageAllocationProfile.admitMechanics(
      repeatedDamageMechanicsSource(spellAdmissionSource(renamed)),
    );

    expect(originalResult.tag).toBe("supported");
    expect(renamedResult.tag).toBe("supported");
    if (originalResult.tag !== "supported" || renamedResult.tag !== "supported")
      return;
    expect(renamedResult.admitted.facts).toEqual(originalResult.admitted.facts);
    expect(renamedResult.admitted.evidence).toEqual(
      originalResult.admitted.evidence,
    );
  });

  test.each([rayOfFrostUnitId, fireballUnitId] as const)(
    "does not claim unsupported %s mechanics",
    (unitId) => {
      const result = repeatedDamageAllocationProfile.admitMechanics(
        repeatedDamageMechanicsSource(
          spellAdmissionSource(spellRecord(unitId)),
        ),
      );
      expect(result).toEqual({ tag: "notRepresented" });
    },
  );

  test("rejects represented invalid range at the exact header path", () => {
    const source = spellAdmissionSource(spellRecord(magicMissileUnitId));
    if (source.mechanics.family !== "activation")
      throw new Error("Expected Magic Missile activation mechanics.");
    expectUnsupportedRepeatedDamageMechanics(
      {
        ...source.mechanics,
        range: { kind: "point", feet: DistanceFeet.make(90) },
      },
      "range",
      spellMechanicsHeaderPath("range"),
    );
  });

  test("rejects represented invalid allocation scaling at the exact attachment path", () => {
    const source = spellAdmissionSource(spellRecord(magicMissileUnitId));
    if (source.mechanics.family !== "activation")
      throw new Error("Expected activation mechanics.");
    const phase = source.mechanics.phases[0];
    if (
      phase?.kind !== "direct" ||
      phase.attachment.kind !== "hole" ||
      phase.attachment.value.kind !== "target" ||
      phase.attachment.value.selection.mode !== "choose_up_to"
    )
      throw new Error("Expected repeated target allocation mechanics.");
    const count = phase.attachment.value.selection.count;
    if (typeof count !== "object" || count.kind !== "linear")
      throw new Error("Expected linearly scaled target count.");
    const invalid = decodeSpellRecordForTest({
      ...spellRecord(magicMissileUnitId),
      mechanics: {
        ...source.mechanics,
        phases: [
          {
            ...phase,
            attachment: {
              ...phase.attachment,
              value: {
                ...phase.attachment.value,
                selection: {
                  ...phase.attachment.value.selection,
                  count: { ...count, perSlotAboveBase: 2 },
                },
              },
            },
          },
        ],
      },
    });
    expectUnsupportedRepeatedDamageMechanics(
      invalid.mechanics,
      "repeatedEffectCount",
      spellActivationAttachmentPath(PositiveInteger(1)),
    );
  });

  test("reports only damageEffect when the damage effect has an extra key", () => {
    const source = spellAdmissionSource(spellRecord(magicMissileUnitId));
    if (source.mechanics.family !== "activation")
      throw new Error("Expected activation mechanics.");
    const phase = source.mechanics.phases[0];
    const effect = phase?.kind === "direct" ? phase.effects?.[0] : undefined;
    if (phase?.kind !== "direct" || effect?.kind !== "damage")
      throw new Error("Expected direct damage mechanics.");
    const effectWithExtraKey = { ...effect, unexpectedProcedureFact: true };
    expectUnsupportedRepeatedDamageMechanics(
      {
        ...source.mechanics,
        phases: [{ ...phase, effects: [effectWithExtraKey] }],
      },
      "damageEffect",
      spellActivationEffectPath(PositiveInteger(1), PositiveInteger(1)),
    );
  });
});

function spellExecutionForAct(
  session: BattleRuntimeSession,
  act: ReturnType<typeof spellAct>,
) {
  const actor = session.state.combatants.get(act.subject.actorId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected character spell caster.");
  }
  const execution = characterSpellProcedure(
    actor.origin.execution,
    act.subject.procedureRef,
  );
  if (execution === undefined) {
    throw new Error("Expected admitted mechanical spell execution.");
  }
  return execution;
}

function resolveAcidArrowHit(
  session: BattleRuntimeSession,
  targetId: CombatantId,
): BattleState {
  return resolveAcidArrow(session, targetId, {
    attackRoll: { total: 18, naturalD20: 12 },
    damageDice: [1, 1, 1, 1],
  });
}

function resolveAcidArrow(
  session: BattleRuntimeSession,
  targetId: CombatantId,
  rolls: {
    readonly attackRoll: {
      readonly total: number;
      readonly naturalD20: number;
    };
    readonly damageDice: readonly number[];
  },
): BattleState {
  const act = spellAct({
    session,
    spellId: acidArrowUnitId,
    slotLevel: 2,
  });
  const target = requireHole(act.initialHoles, "targetChoice");
  const targetSelection = spellTargetFill(
    target,
    acidArrowUnitId,
    act.subject.actorId,
    targetId,
  );
  const attack = requireResultHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targetSelection],
    }),
    "attackRoll",
  );
  const attackSelection = attackRollFill(attack, rolls.attackRoll);
  const damage = requireResultHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targetSelection, attackSelection],
    }),
    "rolledDice",
  );
  const resolved = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [
      targetSelection,
      attackSelection,
      damageRollFillWithGroups(damage, [rolls.damageDice]),
    ],
  });
  if (resolved.tag !== "resolved") {
    throw new Error("Expected Acid Arrow to resolve.");
  }
  return resolved.state;
}

describe("QMBT14 deterministic damage Spell Unit admission", () => {
  test("magic_missile is admitted through catalog spell access and projected as a prepared slot spell", () => {
    const spell = spellRecord(magicMissileUnitId);
    const state = spellBattle({ preparedSpells: [spell] });
    const act = spellAct({
      session: state,
      spellId: magicMissileUnitId,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: spellSlotInvocationRef(
        "magic_missile",
        1,
        "repeatedDamageAllocation",
      ),
      mode: { tag: "cast" },
    });
    const invocation = spellExecutionForAct(state, act);
    expect(invocation).toEqual(
      expect.objectContaining({
        procedure: "repeatedDamageAllocation",
        spellRuleFacts: expect.objectContaining({
          level: spell.mechanics.level,
        }),
        resource: { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 1 },
        targeting: {
          kind: "repeatedEffectTargetAllocation",
          repeatedEffectCount: 3,
        },
        damage: {
          expr: { dice: 1, dieSize: 4, flat: 1 },
          damageType: "force",
        },
        rangeFeet: 120,
      }),
    );
    if (invocation.procedure !== "repeatedDamageAllocation") {
      throw new Error("Expected repeated-damage-allocation invocation.");
    }
    const resourceFacts = repeatedDamageAllocationInvocationResourceFacts(
      repeatedDamageAllocationInvocationFacts({
        invocation,
        targetCount: 1,
        targetsAreValid: true,
      }),
    );
    expect(resourceFacts).toMatchObject({
      invocationAction: "magicAction",
      hasSpellAccess: true,
      selectedSlotLevel: 1,
      slotSpend: { tag: "spellSlot", minimumSlotLevel: 1 },
      targetCount: 1,
      targetCardinality: {
        tag: "bounded",
        minimumTargetCount: 1,
        maximumTargetCount: 3,
      },
      targetsAreValid: true,
    });
    expect(repeatedDamageAllocationActionKind(resourceFacts)).toBe("magic");
    expect(act.initialHoles).toEqual([
      expect.objectContaining({
        kind: "spellTargetAllocation",
        allocationCount: 3,
        choices: [spellCasterId, spellTargetId],
      }),
    ]);
  });
  test("ray_of_frost is admitted through catalog spell access and projected as a cantrip spell attack", () => {
    const spell = spellRecord(rayOfFrostUnitId);
    const state = spellBattle({ cantrips: [spell] });
    const act = spellAct({
      session: state,
      spellId: rayOfFrostUnitId,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: cantripSpellInvocationRef(
        "ray_of_frost",
        "spellAttackDamage",
      ),
      mode: { tag: "cast" },
    });
    expect(spell.mechanics.family).toBe("activation");
    expect(spell.mechanics.level).toBe(0);
    expect(act.initialHoles).toEqual([
      expect.objectContaining({
        kind: "targetChoice",
        choices: [spellCasterId, spellTargetId],
      }),
    ]);
  });
  test("synthetic spell identity does not select the procedure, while mechanics facts change execution", () => {
    const syntheticRay = (input: {
      readonly id: string;
      readonly name: string;
      readonly provenanceSection: string;
      readonly damageType: "cold" | "fire";
    }): SpellRecord => {
      const source = spellRecord(rayOfFrostUnitId);
      if (source.mechanics.family !== "activation") {
        throw new Error("Expected an activation spell fixture.");
      }
      const phase = source.mechanics.phases[0];
      if (phase?.kind !== "attack_roll") {
        throw new Error("Expected an attack-roll spell fixture.");
      }
      const [firstHitEffect, ...remainingHitEffects] = phase.onHit;
      if (firstHitEffect?.kind !== "damage") {
        throw new Error("Expected the first hit effect to deal damage.");
      }
      return {
        ...source,
        id: parseSharedUnitId(input.id),
        name: input.name,
        provenance: {
          kind: "synthetic-test" as const,
          section: input.provenanceSection,
        },
        mechanics: {
          ...source.mechanics,
          phases: [
            {
              ...phase,
              onHit: [
                { ...firstHitEffect, damageType: input.damageType },
                ...remainingHitEffects,
              ],
            },
          ],
        },
      };
    };
    const admittedInvocation = (
      spell: ReturnType<typeof syntheticRay>,
    ): Extract<
      ReturnType<typeof spellActInvocation>,
      { readonly procedure: "spellAttackDamage" }
    > => {
      const state = spellBattle({ cantrips: [spell] });
      const act = spellAct({ session: state, spellId: spell.id });
      const targetHole = requireHole(act.initialHoles, "targetChoice");
      const attackRoll = requireResultHole(
        resolveBattleSubject({
          state: state.state,
          subject: act.subject,
          fills: [
            spellTargetFill(targetHole, spell.id, spellCasterId, spellTargetId),
          ],
        }),
        "attackRoll",
      );
      const invocation = spellHoleInvocation(state, [attackRoll]);
      if (invocation.procedure !== "spellAttackDamage") {
        throw new Error("Expected synthetic spell attack procedure.");
      }
      return invocation;
    };
    // The spell's identity reaches execution only as its combining key, which
    // castings of one spell compare for equality (Combining Spell Effects).
    const executionFactsBesideIdentity = (spell: SpellRecord) => {
      const { spellCombiningKey, ...facts } = admittedInvocation(spell);
      expect(spellCombiningKey).toBe(
        spellAdmissionIdentity(spell).spellCombiningKey,
      );
      return facts;
    };
    const identityArbitrary = fc.record({
      id: fc.constantFrom(
        "synthetic_frost_beam_a",
        "synthetic_frost_beam_b",
        "synthetic_frost_beam_c",
      ),
      name: fc.constantFrom(
        "Synthetic Frost Beam",
        "Synthetic Ice Ray",
        "Synthetic Winter Lance",
      ),
      provenanceSection: fc.constantFrom(
        "battle-runtime/synthetic-spell-procedure-a",
        "battle-runtime/synthetic-spell-procedure-b",
        "battle-runtime/synthetic-spell-procedure-c",
      ),
    });

    const coldA = syntheticRay({
      id: "synthetic_frost_beam_a",
      name: "Synthetic Frost Beam",
      provenanceSection: "battle-runtime/synthetic-spell-procedure-a",
      damageType: "cold",
    });
    const coldB = syntheticRay({
      id: "synthetic_frost_beam_b",
      name: "Synthetic Ice Ray",
      provenanceSection: "battle-runtime/synthetic-spell-procedure-b",
      damageType: "cold",
    });
    const coldInvocationA = executionFactsBesideIdentity(coldA);
    const coldInvocationB = executionFactsBesideIdentity(coldB);

    expect(coldInvocationA).toEqual(coldInvocationB);
    expect(coldInvocationA).toEqual(
      expect.objectContaining({
        procedure: "spellAttackDamage",
        damage: expect.objectContaining({ damageType: "cold" }),
      }),
    );

    const baselineFacts = coldInvocationA;
    fc.assert(
      fc.property(identityArbitrary, (identity) => {
        expect(
          executionFactsBesideIdentity(
            syntheticRay({ ...identity, damageType: "cold" }),
          ),
        ).toEqual(baselineFacts);
      }),
      { numRuns: 20 },
    );

    const stableIdentity = {
      id: "synthetic_stable_frost_beam",
      name: "Synthetic Stable Frost Beam",
      provenanceSection: "battle-runtime/synthetic-stable-spell-procedure",
    } as const;
    const coldStableIdentity = syntheticRay({
      ...stableIdentity,
      damageType: "cold",
    });
    const fireStableIdentity = syntheticRay({
      ...stableIdentity,
      damageType: "fire",
    });
    const coldStableInvocation = admittedInvocation(coldStableIdentity);
    const fireStableInvocation = admittedInvocation(fireStableIdentity);

    expect(coldStableInvocation.procedure).toBe("spellAttackDamage");
    expect(fireStableInvocation.procedure).toBe("spellAttackDamage");
    expect(coldStableInvocation.damage).toEqual(
      expect.objectContaining({ damageType: "cold" }),
    );
    expect(fireStableInvocation.damage).toEqual(
      expect.objectContaining({ damageType: "fire" }),
    );

    const coldResistantTarget = (() => {
      const target = statBlockWithCreatureType("humanoid");
      return {
        ...target,
        statBlock: {
          ...target.statBlock,
          resistances: {
            kind: "fixed" as const,
            damageTypes: ["cold"] as const,
          },
        },
      };
    })();
    const resolveAgainstColdResistance = (spell: SpellRecord) => {
      const state = spellBattle({
        cantrips: [spell],
        targetStatBlock: coldResistantTarget,
      });
      const act = spellAct({ session: state, spellId: spell.id });
      const targetFill = spellTargetFill(
        requireHole(act.initialHoles, "targetChoice"),
        spell.id,
        spellCasterId,
        spellTargetId,
      );
      const attackRoll = requireResultHole(
        resolveBattleSubject({
          state: state.state,
          subject: act.subject,
          fills: [targetFill],
        }),
        "attackRoll",
      );
      const pendingDamage = resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [
          targetFill,
          attackRollFill(attackRoll, { total: 20, naturalD20: 15 }),
        ],
      });
      const damageRoll = requireResultHole(pendingDamage, "rolledDice");
      const resolved = resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [
          targetFill,
          attackRollFill(attackRoll, { total: 20, naturalD20: 15 }),
          damageRollFillWithGroups(damageRoll, [[2]]),
        ],
      });
      expect(resolved.tag).toBe("resolved");
      if (resolved.tag !== "resolved") {
        throw new Error("Expected synthetic spell attack to resolve.");
      }
      return requireCombatant(resolved.state, spellTargetId).hp;
    };
    const initialTargetHp = requireCombatant(
      spellBattle({
        cantrips: [coldStableIdentity],
        targetStatBlock: coldResistantTarget,
      }).state,
      spellTargetId,
    ).hp;

    expect(resolveAgainstColdResistance(coldStableIdentity)).toBe(
      Hp(Number(initialTargetHp) - 1),
    );
    expect(resolveAgainstColdResistance(fireStableIdentity)).toBe(
      Hp(Number(initialTargetHp) - 2),
    );
  });
  test("acid_splash is admitted through catalog spell access and projected as a save-gated cantrip", () => {
    const spell = spellRecord(acidSplashUnitId);
    const state = spellBattle({ cantrips: [spell] });
    const act = spellAct({
      session: state,
      spellId: acidSplashUnitId,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: cantripSpellInvocationRef("acid_splash", "saveGatedDamage"),
      mode: { tag: "cast" },
    });
    expect(spellExecutionForAct(state, act)).toEqual(
      expect.objectContaining({
        procedure: "saveGatedDamage",
        spellRuleFacts: expect.objectContaining({
          level: spell.mechanics.level,
        }),
        ability: "dex",
        targeting: {
          kind: "pointOriginSphere",
          radiusFeet: 5,
        },
        damage: {
          expr: { dice: 1, dieSize: 6 },
          damageType: "acid",
        },
        successDamage: "none",
        rangeFeet: 60,
      }),
    );
    expect(act.initialHoles).toEqual([
      expect.objectContaining({
        kind: "savingThrowOutcome",
        areaChoices: [],
        targetRollModes: [],
      }),
    ]);
  });
  test("acid_arrow is admitted as ranged spell attack with hit-later and miss-half damage", () => {
    const spell = spellRecord(acidArrowUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const act = spellAct({
      session: state,
      spellId: acidArrowUnitId,
      slotLevel: 2,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        state,
        spellCasterId,
        spellSlotInvocationRef("acid_arrow", 2, "spellAttackDamage"),
      ),
      mode: { tag: "cast" },
    });
    const attackRoll = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [
          spellTargetFill(
            requireHole(act.initialHoles, "targetChoice"),
            acidArrowUnitId,
            spellCasterId,
            spellTargetId,
          ),
        ],
      }),
      "attackRoll",
    );
    expect(spellHoleInvocation(state, [attackRoll])).toEqual(
      expect.objectContaining({
        procedure: "spellAttackDamage",
        attackKind: "ranged_spell_attack",
        damage: {
          kind: "fixedSpellAttackDamage",
          expr: { dice: 4, dieSize: 4 },
          damageType: "acid",
        },
        missDamage: "halfInitialOnly",
        laterDamage: {
          expr: { dice: 2, dieSize: 4 },
          damageType: "acid",
        },
        rangeFeet: 90,
        postDamageRiders: [],
      }),
    );
  });
  test("acid_arrow hit applies initial damage and target-end later damage; miss applies half initial only", () => {
    const spell = spellRecord(acidArrowUnitId);
    const hitState = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 2 }],
      targetHp: 30,
      targetMaxHp: 30,
    });
    const hitAct = spellAct({
      session: hitState,
      spellId: acidArrowUnitId,
      slotLevel: 2,
    });
    const hitTargetHole = requireHole(hitAct.initialHoles, "targetChoice");
    const hitAttackRoll = requireResultHole(
      resolveBattleSubject({
        state: hitState.state,
        subject: hitAct.subject,
        fills: [
          spellTargetFill(
            hitTargetHole,
            acidArrowUnitId,
            spellCasterId,
            spellTargetId,
          ),
        ],
      }),
      "attackRoll",
    );
    const hitDamage = requireResultHole(
      resolveBattleSubject({
        state: hitState.state,
        subject: hitAct.subject,
        fills: [
          spellTargetFill(
            hitTargetHole,
            acidArrowUnitId,
            spellCasterId,
            spellTargetId,
          ),
          attackRollFill(hitAttackRoll, { total: 18, naturalD20: 12 }),
        ],
      }),
      "rolledDice",
    );
    const hitResolved = resolveBattleSubject({
      state: hitState.state,
      subject: hitAct.subject,
      fills: [
        spellTargetFill(
          hitTargetHole,
          acidArrowUnitId,
          spellCasterId,
          spellTargetId,
        ),
        attackRollFill(hitAttackRoll, { total: 18, naturalD20: 12 }),
        damageRollFillWithGroups(hitDamage, [[4, 4, 4, 4]]),
      ],
    });
    expect(hitResolved.tag).toBe("resolved");
    if (hitResolved.tag !== "resolved") return;
    expect(requireCombatant(hitResolved.state, spellTargetId).hp).toBe(Hp(14));
    expect(
      requireCombatant(hitResolved.state, spellTargetId).activeEffects,
    ).toContainEqual(
      expect.objectContaining({
        kind: "spellTurnEndDamage",
        sourceProcedureRef: hitAct.subject.procedureRef,
        damage: { expr: { dice: 2, dieSize: 4 }, damageType: "acid" },
      }),
    );

    const targetTurn = endTurn({
      state: hitResolved.state,
      actorId: spellCasterId,
    });
    expect(targetTurn.tag).toBe("resolved");
    if (targetTurn.tag !== "resolved") return;
    const laterRequest = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
    });
    const laterDamage = requireResultHole(laterRequest, "rolledDice");
    expect(laterDamage).toMatchObject({
      spellTurnEndDamage: {
        targetId: spellTargetId,
        sourceProcedureRef: hitAct.subject.procedureRef,
        damage: { expr: { dice: 2, dieSize: 4 }, damageType: "acid" },
      },
    });
    const laterResolved = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
      fills: [damageRollFillWithGroups(laterDamage, [[2, 2]])],
    });
    expect(laterResolved.tag).toBe("resolved");
    if (laterResolved.tag !== "resolved") return;
    expect(requireCombatant(laterResolved.state, spellTargetId).hp).toBe(
      Hp(10),
    );
    expect(
      requireCombatant(laterResolved.state, spellTargetId).activeEffects.some(
        (effect) => effect.kind === "spellTurnEndDamage",
      ),
    ).toBe(false);

    const missState = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetHp: 30,
      targetMaxHp: 30,
    });
    const missAct = spellAct({
      session: missState,
      spellId: acidArrowUnitId,
      slotLevel: 2,
    });
    const missTargetHole = requireHole(missAct.initialHoles, "targetChoice");
    const missAttackRoll = requireResultHole(
      resolveBattleSubject({
        state: missState.state,
        subject: missAct.subject,
        fills: [
          spellTargetFill(
            missTargetHole,
            acidArrowUnitId,
            spellCasterId,
            spellTargetId,
          ),
        ],
      }),
      "attackRoll",
    );
    const missDamage = requireResultHole(
      resolveBattleSubject({
        state: missState.state,
        subject: missAct.subject,
        fills: [
          spellTargetFill(
            missTargetHole,
            acidArrowUnitId,
            spellCasterId,
            spellTargetId,
          ),
          attackRollFill(missAttackRoll, { total: 1, naturalD20: 1 }),
        ],
      }),
      "rolledDice",
    );
    const missResolved = resolveBattleSubject({
      state: missState.state,
      subject: missAct.subject,
      fills: [
        spellTargetFill(
          missTargetHole,
          acidArrowUnitId,
          spellCasterId,
          spellTargetId,
        ),
        attackRollFill(missAttackRoll, { total: 1, naturalD20: 1 }),
        damageRollFillWithGroups(missDamage, [[4, 4, 4, 4]]),
      ],
    });
    expect(missResolved.tag).toBe("resolved");
    if (missResolved.tag !== "resolved") return;
    expect(requireCombatant(missResolved.state, spellTargetId).hp).toBe(Hp(22));
    expect(
      requireCombatant(missResolved.state, spellTargetId).activeEffects.some(
        (effect) => effect.kind === "spellTurnEndDamage",
      ),
    ).toBe(false);
  });

  test.each([
    { dice: [1, 1, 1, 2], remainingHp: 28 },
    { dice: [1, 1, 1, 3], remainingHp: 27 },
  ])(
    "acid_arrow miss with dice $dice rounds half damage down and leaves $remainingHp HP",
    ({ dice, remainingHp }) => {
      const session = spellBattle({
        preparedSpells: [spellRecord(acidArrowUnitId)],
        spellSlots: [{ spellLevel: 2, count: 1 }],
        targetHp: 30,
        targetMaxHp: 30,
      });
      const missed = resolveAcidArrow(session, spellTargetId, {
        attackRoll: { total: 1, naturalD20: 1 },
        damageDice: dice,
      });
      expect(requireCombatant(missed, spellTargetId).hp).toBe(Hp(remainingHp));

      const targetTurn = endTurn({ state: missed, actorId: spellCasterId });
      if (targetTurn.tag !== "resolved") {
        throw new Error("Expected the Acid Arrow caster End Turn to resolve.");
      }
      const afterTargetTurn = endTurn({
        state: targetTurn.state,
        actorId: spellTargetId,
      });
      if (afterTargetTurn.tag !== "resolved") {
        throw new Error("Expected the target End Turn to ask for no damage.");
      }
      expect(requireCombatant(afterTargetTurn.state, spellTargetId).hp).toBe(
        Hp(remainingHp),
      );
    },
  );

  test("concurrent Acid Arrow effects expose the next unfilled delayed-damage roll", () => {
    const spell = spellRecord(acidArrowUnitId);
    const sharedTargetId = combatantId("unit-profile-acid-arrow-shared-target");
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetSpellcasting: wizardSpellcasting({
        preparedSpells: [spell],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      }),
      extraTargetIds: [sharedTargetId],
      extraTargetHp: 40,
      extraTargetMaxHp: 40,
    });
    const firstCast = resolveAcidArrowHit(session, sharedTargetId);
    const secondCasterTurn = endTurn({
      state: firstCast,
      actorId: spellCasterId,
    });
    if (secondCasterTurn.tag !== "resolved") {
      throw new Error("Expected first Acid Arrow caster End Turn to resolve.");
    }
    const secondCast = resolveAcidArrowHit(
      battleRuntimeSessionForTest({
        state: secondCasterTurn.state,
        context: session.context,
      }),
      sharedTargetId,
    );
    const sharedTargetTurn = endTurn({
      state: secondCast,
      actorId: spellTargetId,
    });
    if (sharedTargetTurn.tag !== "resolved") {
      throw new Error("Expected second Acid Arrow caster End Turn to resolve.");
    }
    const request = endTurn({
      state: sharedTargetTurn.state,
      actorId: sharedTargetId,
    });
    if (request.tag !== "needsHoles") {
      throw new Error("Expected two delayed-damage rolls.");
    }
    const delayedDamageHoles = battleResolutionHolesForTest(request).filter(
      (hole) => hole.kind === "rolledDice",
    );
    expect(delayedDamageHoles).toHaveLength(2);
    const [firstDelayedDamage, secondDelayedDamage] = delayedDamageHoles;
    if (firstDelayedDamage === undefined || secondDelayedDamage === undefined) {
      throw new Error("Expected both delayed-damage roll holes.");
    }

    expect(
      resolveBattleSubject({
        state: sharedTargetTurn.state,
        subject: {
          tag: "runtimeCommand",
          actorId: sharedTargetId,
          command: "endTurn",
        },
        fills: [damageRollFillWithGroups(firstDelayedDamage, [[2, 2]])],
      }),
    ).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [
          expect.objectContaining({ holeId: secondDelayedDamage.holeId }),
        ],
      },
    });
  });

  test("poison_spray is admitted through catalog spell access and projected as a pure damage cantrip spell attack", () => {
    const spell = spellRecord(poisonSprayUnitId);
    const state = spellBattle({ cantrips: [spell] });
    const act = spellAct({
      session: state,
      spellId: poisonSprayUnitId,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: cantripSpellInvocationRef(
        "poison_spray",
        "spellAttackDamage",
      ),
      mode: { tag: "cast" },
    });
    const attackRoll = requireResultHole(
      resolveBattleSubject({
        state: spellBattle({ cantrips: [spell] }).state,
        subject: act.subject,
        fills: [
          spellTargetFill(
            requireHole(act.initialHoles, "targetChoice"),
            poisonSprayUnitId,
            spellCasterId,
            spellTargetId,
          ),
        ],
      }),
      "attackRoll",
    );
    expect(spellHoleInvocation(state, [attackRoll])).toEqual(
      expect.objectContaining({
        procedure: "spellAttackDamage",
        targeting: { kind: "singleCombatant" },
        damage: {
          kind: "fixedSpellAttackDamage",
          expr: { dice: 1, dieSize: 12 },
          damageType: "poison",
        },
        rangeFeet: 30,
        postDamageRiders: [],
      }),
    );
    expect(act.initialHoles).toEqual([
      expect.objectContaining({
        kind: "targetChoice",
        choices: [spellCasterId, spellTargetId],
      }),
    ]);
  });
  test("chill_touch is admitted as creature-or-object melee spell attack with Hit Point regain prevention rider", () => {
    const spell = spellRecord(chillTouchUnitId);
    const state = spellBattle({ cantrips: [spell] });
    const act = spellAct({
      session: state,
      spellId: chillTouchUnitId,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: cantripSpellInvocationRef("chill_touch", "spellAttackDamage"),
      mode: { tag: "cast" },
    });
    const attackRoll = requireResultHole(
      resolveBattleSubject({
        state: spellBattle({ cantrips: [spell] }).state,
        subject: act.subject,
        fills: [
          spellTargetFill(
            requireHole(act.initialHoles, "targetChoice"),
            chillTouchUnitId,
            spellCasterId,
            spellTargetId,
          ),
        ],
      }),
      "attackRoll",
    );
    expect(spellHoleInvocation(state, [attackRoll])).toEqual(
      expect.objectContaining({
        procedure: "spellAttackDamage",
        targeting: { kind: "singleCreatureOrObject" },
        damage: {
          kind: "fixedSpellAttackDamage",
          expr: { dice: 1, dieSize: 10 },
          damageType: "necrotic",
        },
        rangeFeet: 5,
        attackKind: "melee_spell_attack",
        postDamageRiders: [
          {
            kind: "hitPointRegainPrevented",
            expiresAt: "endOfCasterNextTurn",
          },
        ],
        objectHitEffect: { kind: "none" },
      }),
    );
    expect(act.initialHoles).toEqual([
      expect.objectContaining({
        kind: "targetChoice",
        choices: [spellCasterId, spellTargetId],
      }),
      expect.objectContaining({
        kind: "objectTargetChoice",
        requiresTableSpatialFact: true,
      }),
    ]);
  });
  test("shocking_grasp is admitted as melee spell attack with Opportunity Attack denial rider", () => {
    const spell = spellRecord(shockingGraspUnitId);
    const state = spellBattle({ cantrips: [spell] });
    const act = spellAct({
      session: state,
      spellId: shockingGraspUnitId,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: cantripSpellInvocationRef(
        "shocking_grasp",
        "spellAttackDamage",
      ),
      mode: { tag: "cast" },
    });
    const attackRoll = requireResultHole(
      resolveBattleSubject({
        state: spellBattle({ cantrips: [spell] }).state,
        subject: act.subject,
        fills: [
          spellTargetFill(
            requireHole(act.initialHoles, "targetChoice"),
            shockingGraspUnitId,
            spellCasterId,
            spellTargetId,
          ),
        ],
      }),
      "attackRoll",
    );
    expect(spellHoleInvocation(state, [attackRoll])).toEqual(
      expect.objectContaining({
        procedure: "spellAttackDamage",
        attackKind: "melee_spell_attack",
        damage: {
          kind: "fixedSpellAttackDamage",
          expr: { dice: 1, dieSize: 8 },
          damageType: "lightning",
        },
        postDamageRiders: [
          {
            kind: "opportunityAttackDenied",
            expiresAt: "startOfTargetNextTurn",
          },
        ],
      }),
    );
  });
  test("guiding_bolt is admitted as ranged spell attack with next attack Advantage rider", () => {
    const spell = spellRecord(guidingBoltUnitId);
    const state = spellBattle({ preparedSpells: [spell] });
    const act = spellAct({
      session: state,
      spellId: guidingBoltUnitId,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: spellSlotInvocationRef(
        "guiding_bolt",
        1,
        "spellAttackDamage",
      ),
      mode: { tag: "cast" },
    });
    const attackRoll = requireResultHole(
      resolveBattleSubject({
        state: spellBattle({ preparedSpells: [spell] }).state,
        subject: act.subject,
        fills: [
          spellTargetFill(
            requireHole(act.initialHoles, "targetChoice"),
            guidingBoltUnitId,
            spellCasterId,
            spellTargetId,
          ),
        ],
      }),
      "attackRoll",
    );
    expect(spellHoleInvocation(state, [attackRoll])).toEqual(
      expect.objectContaining({
        procedure: "spellAttackDamage",
        attackKind: "ranged_spell_attack",
        damage: {
          kind: "fixedSpellAttackDamage",
          expr: { dice: 4, dieSize: 6 },
          damageType: "radiant",
        },
        postDamageRiders: [
          {
            kind: "nextAttackRollAgainstTarget",
            mode: "advantage",
            expiresAt: "endOfCasterNextTurn",
          },
        ],
      }),
    );
  });
  test("ray_of_sickness is admitted as ranged spell attack with Poisoned rider", () => {
    const spell = spellRecord(rayOfSicknessUnitId);
    const state = spellBattle({ preparedSpells: [spell] });
    const act = spellAct({
      session: state,
      spellId: rayOfSicknessUnitId,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: spellSlotInvocationRef(
        "ray_of_sickness",
        1,
        "spellAttackDamage",
      ),
      mode: { tag: "cast" },
    });
    const attackRoll = requireResultHole(
      resolveBattleSubject({
        state: spellBattle({ preparedSpells: [spell] }).state,
        subject: act.subject,
        fills: [
          spellTargetFill(
            requireHole(act.initialHoles, "targetChoice"),
            rayOfSicknessUnitId,
            spellCasterId,
            spellTargetId,
          ),
        ],
      }),
      "attackRoll",
    );
    expect(spellHoleInvocation(state, [attackRoll])).toEqual(
      expect.objectContaining({
        procedure: "spellAttackDamage",
        attackKind: "ranged_spell_attack",
        damage: {
          kind: "fixedSpellAttackDamage",
          expr: { dice: 2, dieSize: 8 },
          damageType: "poison",
        },
        postDamageRiders: [
          {
            kind: "condition",
            condition: "poisoned",
            expiresAt: "endOfCasterNextTurn",
          },
        ],
      }),
    );
  });
  test("vicious_mockery is admitted as save-gated cantrip with next attack Disadvantage rider", () => {
    const spell = spellRecord(viciousMockeryUnitId);
    const state = spellBattle({ cantrips: [spell] });
    const act = spellAct({
      session: state,
      spellId: viciousMockeryUnitId,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: cantripSpellInvocationRef(
        "vicious_mockery",
        "saveGatedDamage",
      ),
      mode: { tag: "cast" },
    });
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: spellBattle({ cantrips: [spell] }).state,
        subject: act.subject,
        fills: [
          spellTargetFill(
            requireHole(act.initialHoles, "targetChoice"),
            viciousMockeryUnitId,
            spellCasterId,
            spellTargetId,
          ),
        ],
      }),
      "savingThrowOutcome",
    );
    expect(spellHoleInvocation(state, [savingThrow])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedDamage",
        ability: "wis",
        targeting: { kind: "singleCombatant" },
        damage: {
          expr: { dice: 1, dieSize: 6 },
          damageType: "psychic",
        },
        successDamage: "none",
        failedSavePostDamageRiders: [
          {
            kind: "nextAttackRollByTarget",
            mode: "disadvantage",
            expiresAt: "endOfTargetNextTurn",
          },
        ],
      }),
    );
  });
  test("spell rider timing is admitted by effect shape, not authored identity", () => {
    const genericPoisonRay = {
      ...spellRecord(rayOfSicknessUnitId),
      id: parseSharedUnitId("generic_poison_ray"),
      name: "Generic Poison Ray",
      provenance: {
        kind: "srd-5.2.1" as const,
        section: "Spells/Descriptions-Q-R#Generic Poison Ray",
      },
    };
    const genericOpportunityAttackDenial = {
      ...spellRecord(shockingGraspUnitId),
      id: parseSharedUnitId("generic_opportunity_attack_denial"),
      name: "Generic Opportunity Attack Denial",
      provenance: {
        kind: "srd-5.2.1" as const,
        section: "Spells/Descriptions-S-Z#Generic Opportunity Attack Denial",
      },
    };
    const genericNextAttackAdvantage = {
      ...spellRecord(guidingBoltUnitId),
      id: parseSharedUnitId("generic_next_attack_advantage"),
      name: "Generic Next Attack Advantage",
      provenance: {
        kind: "srd-5.2.1" as const,
        section: "Spells/Descriptions-E-L#Generic Next Attack Advantage",
      },
    };
    const mockery = spellRecord(viciousMockeryUnitId);
    if (mockery.mechanics.family !== "activation") {
      throw new Error("Expected Vicious Mockery activation fixture.");
    }
    const mockeryPhase = mockery.mechanics.phases[0];
    if (
      mockeryPhase?.kind !== "save_gate" ||
      mockeryPhase.onFail.kind !== "composite"
    ) {
      throw new Error("Expected Vicious Mockery save-gate composite fixture.");
    }
    const [incomingAttackDisadvantageFirst, ...incomingAttackDisadvantageRest] =
      mockeryPhase.onFail.effects.map(
        (effect): EffectAtom =>
          effect.kind === "modify_roll_advantage"
            ? { ...effect, affects: "rolls_against_self" }
            : effect,
      );
    if (incomingAttackDisadvantageFirst === undefined) {
      throw new Error("Expected Vicious Mockery failed-save effects.");
    }
    const incomingAttackDisadvantageEffects = [
      incomingAttackDisadvantageFirst,
      ...incomingAttackDisadvantageRest,
    ] as const;
    const incomingAttackDisadvantagePhase = {
      ...mockeryPhase,
      onFail: {
        ...mockeryPhase.onFail,
        effects: incomingAttackDisadvantageEffects,
      },
    } satisfies ActivationPhase;
    const genericIncomingAttackDisadvantage = {
      ...mockery,
      id: parseSharedUnitId("generic_incoming_attack_disadvantage"),
      mechanics: {
        ...mockery.mechanics,
        phases: [incomingAttackDisadvantagePhase] as const,
      },
    };

    expect(
      maybeSpellAct({
        session: spellBattle({ preparedSpells: [genericPoisonRay] }),
        spellId: genericPoisonRay.id,
      }),
    ).toBeDefined();
    expect(
      maybeSpellAct({
        session: spellBattle({ cantrips: [genericOpportunityAttackDenial] }),
        spellId: genericOpportunityAttackDenial.id,
      }),
    ).toBeDefined();
    expect(
      maybeSpellAct({
        session: spellBattle({ preparedSpells: [genericNextAttackAdvantage] }),
        spellId: genericNextAttackAdvantage.id,
      }),
    ).toBeDefined();
    expect(
      inspectRegisteredSpellMechanicsForTest(genericIncomingAttackDisadvantage)
        .tag,
    ).toBe("rejected");
  });
  test("sacred_flame is admitted through catalog spell access and projected as single-target save-gated cantrip damage", () => {
    const spell = spellRecord(sacredFlameUnitId);
    const state = spellBattle({ cantrips: [spell] });
    const act = spellAct({
      session: state,
      spellId: sacredFlameUnitId,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: cantripSpellInvocationRef("sacred_flame", "saveGatedDamage"),
      mode: { tag: "cast" },
    });
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: spellBattle({ cantrips: [spell] }).state,
        subject: act.subject,
        fills: [
          spellTargetFill(
            requireHole(act.initialHoles, "targetChoice"),
            sacredFlameUnitId,
            spellCasterId,
            spellTargetId,
          ),
        ],
      }),
      "savingThrowOutcome",
    );
    expect(spellHoleInvocation(state, [savingThrow])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedDamage",
        ability: "dex",
        targeting: { kind: "singleCombatant" },
        damage: {
          expr: { dice: 1, dieSize: 8 },
          damageType: "radiant",
        },
        successDamage: "none",
        rangeFeet: 60,
      }),
    );
    expect(act.initialHoles).toEqual([
      expect.objectContaining({
        kind: "targetChoice",
        choices: [spellCasterId, spellTargetId],
      }),
    ]);
  });
  test("sacred_flame successful saves resolve without Potent Cantrip damage", () => {
    const spell = spellRecord(sacredFlameUnitId);
    const session = spellBattle({
      cantrips: [spell],
      casterClassLevels: [{ className: "cleric", level: 1 }],
    });
    const initialTargetHp = Number(
      requireCombatant(session.state, spellTargetId).hp,
    );
    const act = spellAct({
      session,
      spellId: sacredFlameUnitId,
    });
    const targetFill = spellTargetFill(
      requireHole(act.initialHoles, "targetChoice"),
      sacredFlameUnitId,
      spellCasterId,
      spellTargetId,
    );
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );
    const resolved = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        savingThrowOutcomeFill(savingThrow, [
          {
            targetId: spellTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Sacred Flame successful save to resolve.");
    }
    expect(Number(requireCombatant(resolved.state, spellTargetId).hp)).toBe(
      initialTargetHp,
    );
  });
  test("inflict_wounds is admitted through prepared spell access and projected as single-target save-gated slot damage", () => {
    const spell = spellRecord(inflictWoundsUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 3, count: 1 }],
    });
    const act = spellAct({
      session: state,
      spellId: inflictWoundsUnitId,
      slotLevel: 3,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: spellSlotInvocationRef(
        "inflict_wounds",
        3,
        "saveGatedDamage",
      ),
      mode: { tag: "cast" },
    });
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: spellBattle({
          preparedSpells: [spell],
          spellSlots: [{ spellLevel: 3, count: 1 }],
        }).state,
        subject: act.subject,
        fills: [
          spellTargetFill(
            requireHole(act.initialHoles, "targetChoice"),
            inflictWoundsUnitId,
            spellCasterId,
            spellTargetId,
          ),
        ],
      }),
      "savingThrowOutcome",
    );
    expect(spellHoleInvocation(state, [savingThrow])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedDamage",
        resource: { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 3 },
        ability: "con",
        targeting: { kind: "singleCombatant" },
        damage: {
          expr: { dice: 4, dieSize: 10 },
          damageType: "necrotic",
        },
        successDamage: "half",
        rangeFeet: 5,
      }),
    );
    expect(act.initialHoles).toEqual([
      expect.objectContaining({
        kind: "targetChoice",
        choices: [spellCasterId, spellTargetId],
      }),
    ]);
  });
  test("mind_spike is admitted as single-target Wisdom save Psychic slot damage", () => {
    const spell = spellRecord(mindSpikeUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 3, count: 1 }],
    });
    const act = spellAct({
      session: state,
      spellId: mindSpikeUnitId,
      slotLevel: 3,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: spellSlotInvocationRef(mindSpikeUnitId, 3, "saveGatedDamage"),
      mode: { tag: "cast" },
    });
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: spellBattle({
          preparedSpells: [spell],
          spellSlots: [{ spellLevel: 3, count: 1 }],
        }).state,
        subject: act.subject,
        fills: [
          spellTargetFill(
            requireHole(act.initialHoles, "targetChoice"),
            mindSpikeUnitId,
            spellCasterId,
            spellTargetId,
          ),
        ],
      }),
      "savingThrowOutcome",
    );
    expect(spellHoleInvocation(state, [savingThrow])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedDamage",
        resource: { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 3 },
        ability: "wis",
        targeting: { kind: "singleCombatant" },
        damage: {
          expr: { dice: 4, dieSize: 8 },
          damageType: "psychic",
        },
        successDamage: "half",
        rangeFeet: 120,
        failedSavePostDamageRiders: [],
      }),
    );
    expect(act.initialHoles).toEqual([
      expect.objectContaining({
        kind: "targetChoice",
        choices: [spellCasterId, spellTargetId],
      }),
    ]);
  });
  test("mind_spike failed save applies Psychic damage and owns Concentration without duplicate location state", () => {
    const spell = spellRecord(mindSpikeUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetHp: 30,
      targetMaxHp: 30,
    });
    const act = spellAct({
      session: state,
      spellId: mindSpikeUnitId,
      slotLevel: 2,
    });
    const targetFill = spellTargetFill(
      requireHole(act.initialHoles, "targetChoice"),
      mindSpikeUnitId,
      spellCasterId,
      spellTargetId,
    );
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );
    const saveFill = savingThrowOutcomeFill(savingThrow, [
      { targetId: spellTargetId, succeeded: false, withoutRoll: true as const },
    ]);
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [targetFill, saveFill],
      }),
      "rolledDice",
    );

    const resolved = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        targetFill,
        saveFill,
        damageRollFillWithGroups(damageRoll, [[4, 4, 4]]),
      ],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Mind Spike to resolve.");
    }
    expect(Number(requireCombatant(resolved.state, spellTargetId).hp)).toBe(18);
    expect(
      requireCombatant(resolved.state, spellTargetId).activeEffects,
    ).toEqual([]);
    expect(
      requireCombatant(resolved.state, spellCasterId).concentration,
    ).toEqual({
      sourceProcedureRef: act.subject.procedureRef,
      effectKind: "spellEffect",
    });
    expect(
      requireCombatant(resolved.state, spellCasterId).activeEffects,
    ).toEqual([
      expect.objectContaining({
        kind: "spellConcentrationDuration",
        effectRef: expect.any(String),
        sourceCombatantId: spellCasterId,
        sourceProcedureRef: act.subject.procedureRef,
        expiresAt: {
          kind: "concentration",
          combatantId: spellCasterId,
          durationTicks: mindSpikeDurationTicks,
        },
      }),
    ]);
    expect(
      snapshotBattle(resolved.state).combatants.find(
        (combatant) => combatant.combatantId === spellCasterId,
      )?.origin,
    ).toEqual(
      expect.objectContaining({
        spellcasting: expect.objectContaining({
          spellSlots: expect.arrayContaining([
            expect.objectContaining({ spellLevel: 2, expended: 1 }),
          ]),
        }),
      }),
    );
  });
  test("mind_spike failed-save Concentration expires after its one-hour maximum", () => {
    const spell = spellRecord(mindSpikeUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetHp: 30,
      targetMaxHp: 30,
    });
    const act = spellAct({
      session: state,
      spellId: mindSpikeUnitId,
      slotLevel: 2,
    });
    const targetFill = spellTargetFill(
      requireHole(act.initialHoles, "targetChoice"),
      mindSpikeUnitId,
      spellCasterId,
      spellTargetId,
    );
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );
    const saveFill = savingThrowOutcomeFill(savingThrow, [
      { targetId: spellTargetId, succeeded: false, withoutRoll: true as const },
    ]);
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [targetFill, saveFill],
      }),
      "rolledDice",
    );

    const resolved = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        targetFill,
        saveFill,
        damageRollFillWithGroups(damageRoll, [[4, 4, 4]]),
      ],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Mind Spike to resolve.");
    }

    const caster = requireCombatant(resolved.state, spellCasterId);
    const nearlyExpiredCombatants = new Map(resolved.state.combatants).set(
      spellCasterId,
      {
        ...caster,
        activeEffects: caster.activeEffects.map((effect) =>
          effect.kind === "spellConcentrationDuration" &&
          effect.sourceCombatantId === spellCasterId &&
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
      },
    );
    const expiredCombatants = tickDurationEffects(
      nearlyExpiredCombatants,
    ).value;

    expect(expiredCombatants.get(spellCasterId)?.concentration).toBeNull();
    expect(expiredCombatants.get(spellCasterId)?.activeEffects).toEqual([]);
    expect(expiredCombatants.get(spellTargetId)?.activeEffects).toEqual([]);
  });
  test("mind_spike self-target breaks prior Concentration before damage can request a save", () => {
    const spell = spellRecord(mindSpikeUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const caster = requireCombatant(state.state, spellCasterId);
    const concentratingSession = battleRuntimeSessionForTest({
      ...state,
      state: {
        ...state.state,
        combatants: new Map(state.state.combatants).set(spellCasterId, {
          ...caster,
          concentration: {
            sourceProcedureRef: battleProcedureExecutionRefForTest(
              String(spellId("synthetic_prior_concentration")),
            ),
            effectKind: "spellEffect",
          },
        }),
      },
    });
    const act = spellAct({
      session: concentratingSession,
      spellId: mindSpikeUnitId,
      slotLevel: 2,
    });
    const targetFill = spellTargetFill(
      requireHole(act.initialHoles, "targetChoice"),
      mindSpikeUnitId,
      spellCasterId,
      spellCasterId,
    );
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: concentratingSession.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );
    const saveFill = savingThrowOutcomeFill(savingThrow, [
      { targetId: spellCasterId, succeeded: false, withoutRoll: true as const },
    ]);
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: concentratingSession.state,
        subject: act.subject,
        fills: [targetFill, saveFill],
      }),
      "rolledDice",
    );

    const resolved = resolveBattleSubject({
      state: concentratingSession.state,
      subject: act.subject,
      fills: [
        targetFill,
        saveFill,
        damageRollFillWithGroups(damageRoll, [[1, 1, 1]]),
      ],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected self-targeted Mind Spike to resolve.");
    }
    expect(
      requireCombatant(resolved.state, spellCasterId).concentration,
    ).toEqual({
      sourceProcedureRef: act.subject.procedureRef,
      effectKind: "spellEffect",
    });
    expect(
      requireCombatant(resolved.state, spellCasterId).activeEffects,
    ).toEqual([
      expect.objectContaining({
        kind: "spellConcentrationDuration",
        effectRef: expect.any(String),
        sourceCombatantId: spellCasterId,
        sourceProcedureRef: act.subject.procedureRef,
        expiresAt: {
          kind: "concentration",
          combatantId: spellCasterId,
          durationTicks: mindSpikeDurationTicks,
        },
      }),
    ]);
  });
  test("mind_spike successful save applies half damage and breaks prior Concentration without starting Mind Spike", () => {
    const spell = spellRecord(mindSpikeUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetHp: 30,
      targetMaxHp: 30,
    });
    const caster = requireCombatant(state.state, spellCasterId);
    const concentratingSession = battleRuntimeSessionForTest({
      ...state,
      state: {
        ...state.state,
        combatants: new Map(state.state.combatants).set(spellCasterId, {
          ...caster,
          concentration: {
            sourceProcedureRef: battleProcedureExecutionRefForTest(
              String(spellId("synthetic_prior_concentration")),
            ),
            effectKind: "spellEffect",
          },
        }),
      },
    });
    const act = spellAct({
      session: concentratingSession,
      spellId: mindSpikeUnitId,
      slotLevel: 2,
    });
    const targetFill = spellTargetFill(
      requireHole(act.initialHoles, "targetChoice"),
      mindSpikeUnitId,
      spellCasterId,
      spellTargetId,
    );
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: concentratingSession.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );
    const saveFill = savingThrowOutcomeFill(savingThrow, [
      { targetId: spellTargetId, succeeded: true, withoutRoll: true as const },
    ]);
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: concentratingSession.state,
        subject: act.subject,
        fills: [targetFill, saveFill],
      }),
      "rolledDice",
    );

    const resolved = resolveBattleSubject({
      state: concentratingSession.state,
      subject: act.subject,
      fills: [
        targetFill,
        saveFill,
        damageRollFillWithGroups(damageRoll, [[4, 4, 4]]),
      ],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Mind Spike to resolve.");
    }
    expect(Number(requireCombatant(resolved.state, spellTargetId).hp)).toBe(24);
    expect(
      requireCombatant(resolved.state, spellCasterId).concentration,
    ).toBeNull();
    expect(
      requireCombatant(resolved.state, spellCasterId).activeEffects,
    ).toEqual([]);
  });
  test("burning_hands is admitted as a self-origin Cone save-gated slot damage spell", () => {
    const spell = spellRecord(burningHandsUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const act = spellAct({
      session: state,
      spellId: burningHandsUnitId,
      slotLevel: 2,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: spellSlotInvocationRef("burning_hands", 2, "saveGatedDamage"),
      mode: { tag: "cast" },
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    expect(savingThrow).toEqual(
      expect.objectContaining({
        label: "Spell self-origin Cone Saving Throw outcomes",
        ability: "dex",
        dc: { kind: "fixed", dc: 13 },
      }),
    );
    expect(spellHoleInvocation(state, [savingThrow])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedDamage",
        resource: { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 2 },
        ability: "dex",
        targeting: { kind: "selfOriginCone", lengthFeet: 15 },
        damage: {
          expr: { dice: 4, dieSize: 6 },
          damageType: "fire",
        },
        successDamage: "half",
        rangeFeet: 0,
      }),
    );
    expect(act.initialHoles).toEqual([
      expect.objectContaining({
        kind: "savingThrowOutcome",
        areaChoices: [],
      }),
    ]);
  });
  test("lightning_bolt is admitted as a self-origin Line save-gated slot damage spell", () => {
    const spell = spellRecord(lightningBoltUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 4, count: 1 }],
    });
    const act = spellAct({
      session: state,
      spellId: lightningBoltUnitId,
      slotLevel: 4,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: spellSlotInvocationRef(
        lightningBoltUnitId,
        4,
        "saveGatedDamage",
      ),
      mode: { tag: "cast" },
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    expect(savingThrow).toEqual(
      expect.objectContaining({
        label: "Spell self-origin Line Saving Throw outcomes",
        ability: "dex",
        dc: { kind: "fixed", dc: 13 },
      }),
    );
    expect(spellHoleInvocation(state, [savingThrow])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedDamage",
        resource: { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 4 },
        ability: "dex",
        targeting: { kind: "selfOriginLine", lengthFeet: 100, widthFeet: 5 },
        damage: {
          expr: { dice: 9, dieSize: 6 },
          damageType: "lightning",
        },
        successDamage: "half",
        rangeFeet: 0,
        failedSavePostDamageRiders: [],
      }),
    );
    expect(act.initialHoles).toEqual([
      expect.objectContaining({
        kind: "savingThrowOutcome",
        areaChoices: [],
      }),
    ]);
  });
  test("cone_of_cold is admitted as a level-5 self-origin Cone save-gated slot damage spell", () => {
    const spell = spellRecord(coneOfColdUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 5, count: 1 }],
    });
    const act = spellAct({
      session: state,
      spellId: coneOfColdUnitId,
      slotLevel: 5,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: spellSlotInvocationRef(
        coneOfColdUnitId,
        5,
        "saveGatedDamage",
      ),
      mode: { tag: "cast" },
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    expect(savingThrow).toEqual(
      expect.objectContaining({
        label: "Spell self-origin Cone Saving Throw outcomes",
        ability: "con",
        dc: { kind: "fixed", dc: 13 },
      }),
    );
    expect(spellHoleInvocation(state, [savingThrow])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedDamage",
        resource: { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 5 },
        ability: "con",
        targeting: { kind: "selfOriginCone", lengthFeet: 60 },
        damage: {
          expr: { dice: 8, dieSize: 8 },
          damageType: "cold",
        },
        successDamage: "half",
        rangeFeet: 0,
        failedSavePostDamageRiders: [],
      }),
    );
    expect(act.initialHoles).toEqual([
      expect.objectContaining({
        kind: "savingThrowOutcome",
        areaChoices: [],
      }),
    ]);
  });
  test("flame_strike is admitted as point-origin Cylinder save-gated slot damage with fire and radiant components", () => {
    const spell = spellRecord(flameStrikeUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 5, count: 1 }],
    });
    const act = spellAct({
      session: state,
      spellId: flameStrikeUnitId,
      slotLevel: 5,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: spellSlotInvocationRef(
        flameStrikeUnitId,
        5,
        "saveGatedDamage",
      ),
      mode: { tag: "cast" },
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    expect(savingThrow).toEqual(
      expect.objectContaining({
        label: "Spell point-origin Cylinder Saving Throw outcomes",
        ability: "dex",
        dc: { kind: "fixed", dc: 13 },
      }),
    );
    expect(spellHoleInvocation(state, [savingThrow])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedDamage",
        resource: { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 5 },
        ability: "dex",
        targeting: {
          kind: "pointOriginCylinder",
          radiusFeet: 10,
          heightFeet: 40,
        },
        damage: {
          expr: { dice: 5, dieSize: 6 },
          damageType: "fire",
        },
        additionalDamageComponents: [
          {
            expr: { dice: 5, dieSize: 6 },
            damageType: "radiant",
          },
        ],
        successDamage: "half",
        rangeFeet: 60,
        failedSavePostDamageRiders: [],
      }),
    );
  });
  test("flame_strike applies full and half damage for each damage component in the Cylinder", () => {
    const secondTargetId = combatantId("unit-profile-flame-strike-target-2");
    const spell = spellRecord(flameStrikeUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 5, count: 1 }],
      targetHp: 40,
      targetMaxHp: 40,
      extraTargetIds: [secondTargetId],
      extraTargetHp: 40,
      extraTargetMaxHp: 40,
    });
    const act = spellAct({
      session: state,
      spellId: flameStrikeUnitId,
      slotLevel: 5,
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    const saveFill = savingThrowOutcomeFill(savingThrow, [
      { targetId: spellTargetId, succeeded: false, withoutRoll: true as const },
      { targetId: secondTargetId, succeeded: true, withoutRoll: true as const },
    ]);
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [saveFill],
      }),
      "rolledDice",
    );

    const resolved = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        saveFill,
        damageRollFillWithGroups(damageRoll, [
          [1, 1, 1, 1, 1],
          [2, 2, 2, 2, 2],
        ]),
      ],
    });

    if (resolved.tag !== "resolved") {
      throw new Error(
        `Expected Flame Strike to resolve: ${JSON.stringify(resolved)}`,
      );
    }
    expect(Number(requireCombatant(resolved.state, spellTargetId).hp)).toBe(25);
    expect(Number(requireCombatant(resolved.state, secondTargetId).hp)).toBe(
      33,
    );
    expect(
      snapshotBattle(resolved.state).combatants.find(
        (combatant) => combatant.combatantId === spellCasterId,
      )?.origin,
    ).toEqual(
      expect.objectContaining({
        spellcasting: expect.objectContaining({
          spellSlots: expect.arrayContaining([
            expect.objectContaining({ spellLevel: 5, expended: 1 }),
          ]),
        }),
      }),
    );
  });
  test("lightning_bolt resolves caller-supplied Line targets with full and half damage", () => {
    const secondTargetId = combatantId("unit-profile-lightning-bolt-target-2");
    const spell = spellRecord(lightningBoltUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 3, count: 1 }],
      targetHp: 30,
      targetMaxHp: 30,
      extraTargetIds: [secondTargetId],
    });
    const act = spellAct({
      session: state,
      spellId: lightningBoltUnitId,
      slotLevel: 3,
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    const saveFill = savingThrowOutcomeFill(savingThrow, [
      { targetId: spellTargetId, succeeded: false, withoutRoll: true as const },
      { targetId: secondTargetId, succeeded: true, withoutRoll: true as const },
    ]);
    expect(saveFill).toMatchObject({
      value: {
        area: {
          originAnchorId: spellCasterId,
          affectedTargetIds: [spellTargetId, secondTargetId],
        },
      },
    });
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [saveFill],
      }),
      "rolledDice",
    );

    const resolved = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        saveFill,
        damageRollFillWithGroups(damageRoll, [[1, 1, 1, 1, 1, 1, 1, 1]]),
      ],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Lightning Bolt to resolve.");
    }
    expect(Number(requireCombatant(resolved.state, spellTargetId).hp)).toBe(22);
    expect(Number(requireCombatant(resolved.state, secondTargetId).hp)).toBe(8);
    expect(
      snapshotBattle(resolved.state).combatants.find(
        (combatant) => combatant.combatantId === spellCasterId,
      )?.origin,
    ).toEqual(
      expect.objectContaining({
        spellcasting: expect.objectContaining({
          spellSlots: expect.arrayContaining([
            expect.objectContaining({ spellLevel: 3, expended: 1 }),
          ]),
        }),
      }),
    );
  });
  test("fireball is admitted as point-origin Sphere save damage with object ignition facts", () => {
    const spell = spellRecord(fireballUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 4, count: 1 }],
    });
    const act = spellAct({
      session: state,
      spellId: fireballUnitId,
      slotLevel: 4,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: spellSlotInvocationRef(fireballUnitId, 4, "saveGatedDamage"),
      mode: { tag: "cast" },
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    expect(savingThrow).toEqual(
      expect.objectContaining({
        label: "Spell point-origin Sphere Saving Throw outcomes",
        ability: "dex",
        dc: { kind: "fixed", dc: 13 },
      }),
    );
    expect(spellHoleInvocation(state, [savingThrow])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedDamage",
        resource: { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 4 },
        ability: "dex",
        targeting: { kind: "pointOriginSphere", radiusFeet: 20 },
        damage: {
          expr: { dice: 9, dieSize: 6 },
          damageType: "fire",
        },
        successDamage: "half",
        rangeFeet: 150,
        failedSavePostDamageRiders: [],
        postSaveAreaEffect: { kind: "areaObjectIgnition" },
      }),
    );
  });
  test("save-gated damage replays a missing Hideous Laughter damage repeat save", () => {
    const spell = spellRecord(fireballUnitId);
    const baseSession = spellBattle({
      preparedSpells: [spell, spellRecord(saveGatedConditionWithRepeatUnitId)],
      spellSlots: [
        { spellLevel: 1, count: 1 },
        { spellLevel: 3, count: 1 },
      ],
      casterClassLevels: [{ className: "wizard", level: 5 }],
      targetHp: 50,
      targetMaxHp: 50,
    });
    const baseCaster = requireCombatant(baseSession.state, spellCasterId);
    const saveGatedConditionWithRepeatProcedureRef =
      requireCharacterSpellProcedureRefForTest(
        baseSession,
        spellCasterId,
        spellSlotInvocationRef(
          saveGatedConditionWithRepeatUnitId,
          1,
          "saveGatedConditionWithRepeat",
        ),
      );
    const saveGatedConditionWithRepeat = {
      kind: "condition" as const,
      sourceProcedureRef: saveGatedConditionWithRepeatProcedureRef,
      sourceCombatantId: spellCasterId,
      expiresAt: {
        kind: "concentration" as const,
        combatantId: spellCasterId,
        durationTicks: saveGatedConditionWithRepeatDurationTicks,
      },
      conditions: ["prone", "incapacitated"] as const,
      end: {
        kind: "endTurnSave" as const,
        save: {
          ability: "wis" as const,
          dc: { kind: "caster_spell_save_dc" as const },
        },
        heightenedSpellTargetDisadvantage: null,
        damageSave: { rollMode: "advantage" as const },
      },
      turnStartDamage: null,
      turnRestriction: { kind: "cannotEndProneOnItself" as const },
      speed: null,
    } as const;
    const concentratingState: BattleState = {
      ...baseSession.state,
      combatants: new Map(baseSession.state.combatants).set(spellCasterId, {
        ...baseCaster,
        concentration: {
          sourceProcedureRef: saveGatedConditionWithRepeatProcedureRef,
          effectKind: "spellEffect" as const,
        },
      }),
    };
    const enrichedState = battleStateWithAllocatedEffectForTest({
      state: concentratingState,
      ownerId: spellTargetId,
      effect: saveGatedConditionWithRepeat,
    });
    const session = battleRuntimeSessionForTest({
      ...baseSession,
      state: enrichedState,
    });
    const act = spellAct({
      session,
      spellId: fireballUnitId,
      slotLevel: 3,
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    const saveFill = fireballSavingThrowOutcomeFill(
      savingThrow,
      [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
      ],
      [],
    );
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: enrichedState,
        subject: act.subject,
        fills: [saveFill],
      }),
      "rolledDice",
    );
    const awaitingRepeatSave = resolveBattleSubject({
      state: enrichedState,
      subject: act.subject,
      fills: [
        saveFill,
        damageRollFillWithGroups(damageRoll, [[4, 4, 4, 4, 4, 4, 4, 4]]),
      ],
    });

    expect(awaitingRepeatSave).toMatchObject({ tag: "needsHoles" });
    if (awaitingRepeatSave.tag !== "needsHoles") {
      throw new Error("Expected a Hideous Laughter repeat-save hole.");
    }
    const repeatSaveHole = battleResolutionHolesForTest(
      awaitingRepeatSave,
    ).find((hole) => "saveGatedConditionRepeatSave" in hole);
    expect(repeatSaveHole).toBeDefined();
    expect(repeatSaveHole).toMatchObject({
      kind: "savingThrowOutcome",
      saveGatedConditionRepeatSave: expect.objectContaining({
        targetId: spellTargetId,
      }),
    });
  });

  test("fireball applies area save damage and emits unattended flammable object ignitions", () => {
    const spell = spellRecord(fireballUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 3, count: 1 }],
      targetHp: 50,
      targetMaxHp: 50,
    });
    const act = spellAct({
      session: state,
      spellId: fireballUnitId,
      slotLevel: 3,
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    expect(savingThrow).toMatchObject({
      outcomeTargeting: "area",
      areaInput: { kind: "pointOriginSphereSaveDamageArea" },
    });
    const saveFill = fireballSavingThrowOutcomeFill(
      savingThrow,
      [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
      ],
      [
        {
          objectId: fireballObjectId,
          disposition: { kind: "flammableUnattended" },
        },
      ],
    );
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [saveFill],
      }),
      "rolledDice",
    );

    const resolved = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        saveFill,
        damageRollFillWithGroups(damageRoll, [[4, 4, 4, 4, 4, 4, 4, 4]]),
      ],
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      objectIgnitions: [
        {
          kind: "startsBurning",
          objectId: fireballObjectId,
          sourceCombatantId: spellCasterId,
          sourceProcedureRef: act.subject.procedureRef,
        },
      ],
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Fireball to resolve.");
    }
    expect(Number(requireCombatant(resolved.state, spellTargetId).hp)).toBe(18);
    expect(
      snapshotBattle(resolved.state).combatants.find(
        (combatant) => combatant.combatantId === spellCasterId,
      )?.origin,
    ).toEqual(
      expect.objectContaining({
        spellcasting: expect.objectContaining({
          spellSlots: expect.arrayContaining([
            expect.objectContaining({ spellLevel: 3, expended: 1 }),
          ]),
        }),
      }),
    );

    const immuneState = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 3, count: 1 }],
      targetHp: 50,
      targetMaxHp: 50,
      targetStatBlock: fireImmuneHumanoidStatBlock(),
    });
    const immuneInitialHp = Number(
      requireCombatant(immuneState.state, spellTargetId).hp,
    );
    const immuneAct = spellAct({
      session: immuneState,
      spellId: fireballUnitId,
      slotLevel: 3,
    });
    const immuneSavingThrow = requireHole(
      immuneAct.initialHoles,
      "savingThrowOutcome",
    );
    const immuneSaveFill = fireballSavingThrowOutcomeFill(
      immuneSavingThrow,
      [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
      ],
      [],
    );
    const immuneDamageRoll = requireResultHole(
      resolveBattleSubject({
        state: immuneState.state,
        subject: immuneAct.subject,
        fills: [immuneSaveFill],
      }),
      "rolledDice",
    );
    const immuneResolved = resolveBattleSubject({
      state: immuneState.state,
      subject: immuneAct.subject,
      fills: [
        immuneSaveFill,
        damageRollFillWithGroups(immuneDamageRoll, [[4, 4, 4, 4, 4, 4, 4, 4]]),
      ],
    });

    expect(immuneResolved).toMatchObject({ tag: "resolved" });
    if (immuneResolved.tag !== "resolved") {
      throw new Error("Expected Fireball immunity case to resolve.");
    }
    expect(
      Number(requireCombatant(immuneResolved.state, spellTargetId).hp),
    ).toBe(immuneInitialHp);
    expect("objectIgnitions" in immuneResolved).toBe(false);
    expect(
      snapshotBattle(immuneResolved.state).combatants.find(
        (combatant) => combatant.combatantId === spellCasterId,
      )?.origin,
    ).toEqual(
      expect.objectContaining({
        spellcasting: expect.objectContaining({
          spellSlots: expect.arrayContaining([
            expect.objectContaining({ spellLevel: 3, expended: 1 }),
          ]),
        }),
      }),
    );
  });
  test("fireball can ignite unattended flammable objects when no creature is caught in the area", () => {
    const spell = spellRecord(fireballUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 3, count: 1 }],
    });
    const act = spellAct({
      session: state,
      spellId: fireballUnitId,
      slotLevel: 3,
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");

    const resolved = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        fireballSavingThrowOutcomeFill(
          savingThrow,
          [],
          [
            {
              objectId: fireballObjectId,
              disposition: { kind: "flammableUnattended" },
            },
            {
              objectId: battleObjectId("unit-profile-fireball-not-flammable"),
              disposition: { kind: "notFlammable" },
            },
            {
              objectId: battleObjectId("unit-profile-fireball-worn-object"),
              disposition: { kind: "wornOrCarried" },
            },
          ],
        ),
      ],
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      objectIgnitions: [
        {
          kind: "startsBurning",
          objectId: fireballObjectId,
          sourceCombatantId: spellCasterId,
          sourceProcedureRef: act.subject.procedureRef,
        },
      ],
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Fireball to resolve.");
    }
    expect(Number(requireCombatant(resolved.state, spellTargetId).hp)).toBe(12);
  });
  test("fireball requires explicit object ignition area facts", () => {
    const spell = spellRecord(fireballUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 3, count: 1 }],
    });
    const act = spellAct({
      session: state,
      spellId: fireballUnitId,
      slotLevel: 3,
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");

    expect(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [
          savingThrowOutcomeFill(savingThrow, [
            {
              targetId: spellTargetId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "object-igniting spherical burst requires caller-supplied object ignition area facts.",
    });
  });
  test("fireball rejects the reported four-target area fragment and accepts explicit empty ignition facts", () => {
    const targetIds = ["g1", "g2", "g3", "g4"].map(combatantId);
    const session = spellBattle({
      preparedSpells: [spellRecord(fireballUnitId)],
      casterClassLevels: [{ className: "wizard", level: 5 }],
      spellSlots: [{ spellLevel: 3, count: 1 }],
      extraTargetIds: targetIds,
      extraTargetHp: 50,
      extraTargetMaxHp: 50,
    });
    const act = spellAct({
      session,
      spellId: fireballUnitId,
      slotLevel: 3,
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    const area = {
      originAnchorId: combatantId("g1"),
      affectedTargetIds: targetIds,
    };
    const saveFill = savingThrowOutcomeFill(
      savingThrow,
      targetIds.map((targetId) => ({
        targetId,
        succeeded: false,
        withoutRoll: true as const,
      })),
    );
    const checkpoint = snapshotBattle(session.state);
    expect(
      checkpoint.combatants.find(
        (combatant) => combatant.combatantId === spellCasterId,
      )?.origin,
    ).toMatchObject({
      spellcasting: {
        spellSlots: [
          { slotPool: "spellcasting", spellLevel: 3, count: 1, expended: 0 },
        ],
      },
    });
    const rejected = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [{ ...saveFill, value: { ...saveFill.value, area } }],
    });
    expect(rejected).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "object-igniting spherical burst requires caller-supplied object ignition area facts.",
      snapshot: checkpoint,
    });
    expect(snapshotBattle(session.state)).toEqual(checkpoint);
    const correctedFill: typeof saveFill = {
      ...saveFill,
      value: {
        ...saveFill.value,
        area: {
          kind: "pointOriginSphereSaveDamageArea",
          originAnchor: { kind: "combatant", combatantId: area.originAnchorId },
          affectedTargetIds: area.affectedTargetIds,
          objectIgnitionFacts: [],
        },
      },
    };
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [correctedFill],
      }),
      "rolledDice",
    );
    const resolved = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        correctedFill,
        damageRollFillWithGroups(damageRoll, [[4, 4, 4, 4, 4, 4, 4, 4]]),
      ],
    });
    expect(resolved.tag).toBe("resolved");
    if (resolved.tag !== "resolved")
      throw new Error("Expected the corrected Fireball to resolve.");
    expect(resolved.objectIgnitions).toBeUndefined();
    expect(
      snapshotBattle(resolved.state).combatants.find(
        (combatant) => combatant.combatantId === spellCasterId,
      )?.origin,
    ).toMatchObject({
      spellcasting: {
        spellSlots: [
          { slotPool: "spellcasting", spellLevel: 3, count: 1, expended: 1 },
        ],
      },
    });
    for (const targetId of targetIds)
      expect(Number(requireCombatant(resolved.state, targetId).hp)).toBe(18);
  });
  test("shatter is admitted as point-origin Sphere save damage", () => {
    const spell = spellRecord(shatterUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 3, count: 1 }],
    });
    const act = spellAct({
      session: state,
      spellId: shatterUnitId,
      slotLevel: 3,
    });

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      invocation: spellSlotInvocationRef(shatterUnitId, 3, "saveGatedDamage"),
      mode: { tag: "cast" },
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    expect(savingThrow).toEqual(
      expect.objectContaining({
        label: "Spell point-origin Sphere Saving Throw outcomes",
        ability: "con",
        dc: { kind: "fixed", dc: 13 },
      }),
    );
    expect(spellHoleInvocation(state, [savingThrow])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedDamage",
        resource: { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 3 },
        ability: "con",
        targeting: { kind: "pointOriginSphere", radiusFeet: 10 },
        damage: {
          expr: { dice: 4, dieSize: 8 },
          damageType: "thunder",
        },
        successDamage: "half",
        rangeFeet: 60,
        failedSavePostDamageRiders: [],
        saveRollModeRule: {
          kind: "creatureType",
          creatureType: "construct",
          mode: "disadvantage",
        },
        postSaveAreaEffect: { kind: "areaObjectDamage" },
      }),
    );
  });
  test("shatter marks Constructs with Disadvantage on the save", () => {
    const spell = spellRecord(shatterUnitId);
    const constructId = combatantId("unit-profile-shatter-construct");
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      statBlockTargets: [
        {
          combatantId: constructId,
          statBlock: statBlockWithCreatureType("construct"),
          initiative: 9,
        },
      ],
    });
    const act = spellAct({
      session: state,
      spellId: shatterUnitId,
      slotLevel: 2,
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");

    expect(savingThrow.targetRollModes).toEqual([
      { targetId: constructId, rollMode: "disadvantage" },
    ]);
  });
  test("shatter applies area save damage with explicit object damage facts", () => {
    const spell = spellRecord(shatterUnitId);
    const secondTargetId = combatantId("unit-profile-shatter-target-2");
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      extraTargetIds: [secondTargetId],
      targetHp: 30,
      targetMaxHp: 30,
    });
    const act = spellAct({
      session: state,
      spellId: shatterUnitId,
      slotLevel: 2,
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    expect(savingThrow).toMatchObject({
      outcomeTargeting: "area",
      areaInput: { kind: "pointOriginSphereObjectDamageArea" },
    });
    const saveFill = shatterSavingThrowOutcomeFill(
      savingThrow,
      [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
        {
          targetId: secondTargetId,
          succeeded: true,
          withoutRoll: true as const,
        },
      ],
      [],
    );
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [saveFill],
      }),
      "rolledDice",
    );

    const resolved = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [saveFill, damageRollFillWithGroups(damageRoll, [[5, 5, 4]])],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Shatter to resolve.");
    }
    expect(Number(requireCombatant(resolved.state, spellTargetId).hp)).toBe(16);
    expect(Number(requireCombatant(resolved.state, secondTargetId).hp)).toBe(5);
  });
  test("shatter damages supplied nonmagical unattended object facts", () => {
    const spell = spellRecord(shatterUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const act = spellAct({
      session: state,
      spellId: shatterUnitId,
      slotLevel: 2,
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");
    const objectId = battleObjectId("unit-profile-shatter-vase");
    const saveFill = shatterSavingThrowOutcomeFill(
      savingThrow,
      [],
      [
        {
          objectId,
          disposition: { kind: "hitPoints", hitPoints: Hp(20) },
        },
      ],
    );
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [saveFill],
      }),
      "rolledDice",
    );

    const resolved = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [saveFill, damageRollFillWithGroups(damageRoll, [[5, 5, 4]])],
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      objectDamages: [
        {
          kind: "hitPoints",
          objectId,
          components: [{ damageType: "thunder", rolledDamage: 14 }],
          rolledDamage: 14,
          damageAfterImmunities: 14,
          effectiveDamage: 14,
          priorHitPoints: 20,
          nextHitPoints: 6,
          destroyed: false,
        },
      ],
    });
  });
  test("shatter requires explicit object damage area facts", () => {
    const spell = spellRecord(shatterUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const act = spellAct({
      session: state,
      spellId: shatterUnitId,
      slotLevel: 2,
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");

    expect(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [
          savingThrowOutcomeFill(savingThrow, [
            {
              targetId: spellTargetId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "object-affecting thunder burst requires caller-supplied nonmagical unattended object damage area facts.",
    });
  });
});

function fireImmuneHumanoidStatBlock() {
  const base = statBlockWithCreatureType("humanoid");
  return {
    ...base,
    statBlock: {
      ...base.statBlock,
      immunities: decodeCreatureImmunityDeclarationSync({
        damageTypes: ["fire"],
      }),
    },
  };
}

function fireballSavingThrowOutcomeFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly {
    readonly targetId: CombatantId;
    readonly succeeded: boolean;
    readonly withoutRoll: true;
  }[],
  objectIgnitionFacts: readonly {
    readonly objectId: ReturnType<typeof battleObjectId>;
    readonly disposition: BattleObjectIgnitionDisposition;
  }[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: {
      area: {
        kind: "pointOriginSphereSaveDamageArea",
        originAnchor: { kind: "combatant", combatantId: spellCasterId },
        affectedTargetIds: outcomes.map((outcome) => outcome.targetId),
        objectIgnitionFacts,
      },
      outcomes,
    },
  };
}

function shatterSavingThrowOutcomeFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly {
    readonly targetId: CombatantId;
    readonly succeeded: boolean;
    readonly withoutRoll: true;
  }[],
  nonmagicalUnattendedObjectDamageFacts: readonly {
    readonly objectId: ReturnType<typeof battleObjectId>;
    readonly disposition: BattleObjectDamageDisposition;
  }[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: {
      area: {
        kind: "pointOriginSphereObjectDamageArea",
        originAnchor: { kind: "combatant", combatantId: spellCasterId },
        affectedTargetIds: outcomes.map((outcome) => outcome.targetId),
        nonmagicalUnattendedObjectDamageFacts,
      },
      outcomes,
    },
  };
}
