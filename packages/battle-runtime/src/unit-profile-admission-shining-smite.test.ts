import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.AFTER_HIT_DAMAGE_RIDERS
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-SPELL-SHINING-SMITE shining_smite
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-after-hit-damage-illumination
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import {
  BattleCheckpointFrontierEnvelopeSchema,
  BattleSnapshotSchema,
} from "./index.ts";
import { battleCheckpointFrontierEnvelope } from "./battle-session-execution.ts";
import {
  attackDamageSpellUseHoles,
  battleFrontierInterruptDecisionForState,
  characterSpellInvocationRefForProcedureRefForTest,
  testCharacterD20Statistics,
  withAttackDamageUseDecisions,
} from "./battle-runtime.test-support.ts";
import { characterAttackSubjectForTest } from "./battle-runtime.test-support.ts";
import {
  shiningSmiteUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
  weaponAttackSubject,
  zeroAbilityWeaponAttack,
  zeroAbilityWeaponAttackWithSyntheticMastery,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  applyCondition,
  battleCreatureStateWithKnockOutPreservedConditions,
  discoverBattleActs,
  elapsedTimeTicks,
  endTurn,
  Hp,
  movementFeet,
  proficiencyBonus,
  resolveBattleSubject,
  snapshotBattle,
  spellSlotInvocationRef,
} from "./unit-profile-admission.test-support.ts";
import type { BattleSubject } from "./unit-profile-admission.test-support.ts";

const paladinFiveSpellcastingFacts = {
  casterClassLevels: [{ className: "paladin", level: 5 }],
  casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
  casterProficiencyBonus: proficiencyBonus(3),
  spellSlots: [
    { spellLevel: 1, count: 4 },
    { spellLevel: 2, count: 2 },
  ],
} as const satisfies Pick<
  Parameters<typeof spellBattle>[0],
  | "casterClassLevels"
  | "casterD20Statistics"
  | "casterProficiencyBonus"
  | "spellSlots"
>;
const paladinNineSpellcastingFacts = {
  casterClassLevels: [{ className: "paladin", level: 9 }],
  casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
  casterProficiencyBonus: proficiencyBonus(4),
  spellSlots: [
    { spellLevel: 1, count: 4 },
    { spellLevel: 2, count: 3 },
    { spellLevel: 3, count: 2 },
  ],
} as const satisfies Pick<
  Parameters<typeof spellBattle>[0],
  | "casterClassLevels"
  | "casterD20Statistics"
  | "casterProficiencyBonus"
  | "spellSlots"
>;
const shiningSmiteUpcastSlotLevel: (typeof paladinNineSpellcastingFacts.spellSlots)[number]["spellLevel"] = 3;

describe("L12G-SPELL-SHINING-SMITE deterministic Shining Smite admission", () => {
  test("shining_smite adds Radiant damage, illuminates its target, and routes public Concentration teardown to the effect owners", () => {
    const spell = spellRecord(shiningSmiteUnitId);
    const session = spellBattle({
      ...paladinNineSpellcastingFacts,
      preparedSpells: [spell],
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
      targetHp: 30,
      targetMaxHp: 30,
    });
    const state = session.state;
    const subject = weaponAttackSubject(session, "Longsword");
    const target = requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    const targetFill = attackTargetFill(target, spellCasterId, spellTargetId);
    const roll = requireResultHole(
      resolveBattleSubject({ state, subject, fills: [targetFill] }),
      "attackRoll",
    );
    const rollFill = attackRollFill(roll, { total: 15, naturalD20: 10 });
    const afterHit = resolveBattleSubject({
      state,
      subject,
      fills: [targetFill, rollFill],
    });
    if (afterHit.tag !== "needsHoles") {
      throw new Error("Expected the hit to ask about Shining Smite.");
    }
    const upcastOffer = attackDamageSpellUseHoles(afterHit).find((offer) => {
      const invocationRef = characterSpellInvocationRefForProcedureRefForTest(
        session,
        offer.actorId,
        offer.useRef,
      );
      return (
        invocationRef.spellId === shiningSmiteUnitId &&
        invocationRef.tag === "spellSlot" &&
        Number(invocationRef.slotLevel) === shiningSmiteUpcastSlotLevel
      );
    });
    if (upcastOffer === undefined) {
      throw new Error("Expected Shining Smite offered with a 3rd-level slot.");
    }
    const encoded = Schema.encodeSync(BattleCheckpointFrontierEnvelopeSchema)(
      battleCheckpointFrontierEnvelope(afterHit.state),
    );
    expect(
      Result.isSuccess(
        Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)(
          encoded,
        ),
      ),
    ).toBe(true);
    expect(
      characterSpellInvocationRefForProcedureRefForTest(
        session,
        upcastOffer.actorId,
        upcastOffer.useRef,
      ),
    ).toEqual(
      spellSlotInvocationRef(
        shiningSmiteUnitId,
        shiningSmiteUpcastSlotLevel,
        "afterHitDamageAndIllumination",
      ),
    );

    const shiningTaken = withAttackDamageUseDecisions(
      { state, subject, fills: [targetFill, rollFill] },
      [upcastOffer.useRef],
    );
    const afterShining = shiningTaken.result;
    if (afterShining.tag !== "needsHoles") {
      throw new Error(
        `Expected Shining Smite to leave the damage roll, got ${afterShining.tag}.`,
      );
    }
    expect(afterShining.routeEvents).toEqual(
      expect.arrayContaining(
        (
          [
            "battleSpellSlotAndActionEconomy",
            "battleActiveEffect",
            "battleConcentration",
          ] as const
        ).map((owner) => ({
          kind: "resolveBattleSubject",
          subject: "afterHitSpell",
          fill: "triggeredUseDecision",
          holes: ["rolledDice"],
          owner,
        })),
      ),
    );
    const damage = requireHole(
      battleResolutionHolesForTest(afterShining),
      "rolledDice",
    );
    expect(damage).toEqual(
      expect.objectContaining({
        spellWeaponDamageRiders: [
          expect.objectContaining({
            sourceProcedureRef: upcastOffer.useRef,
            damage: {
              expr: { dice: 3, dieSize: 6 },
              damageType: "radiant",
            },
          }),
        ],
      }),
    );
    const afterWeaponDamage = resolveBattleSubject({
      state,
      subject,
      fills: [
        ...shiningTaken.fills,
        damageRollFillWithGroups(damage, [[4], [1, 2, 3]]),
      ],
    });
    if (afterWeaponDamage.tag !== "resolved") {
      throw new Error("Expected Shining Smite host attack to resolve.");
    }

    expect(requireCombatant(afterWeaponDamage.state, spellTargetId).hp).toBe(
      Hp(20),
    );
    expect(
      requireCombatant(afterWeaponDamage.state, spellCasterId).concentration,
    ).toEqual({
      sourceProcedureRef: upcastOffer.useRef,
      effectKind: "spellEffect",
    });
    expect(
      requireCombatant(afterWeaponDamage.state, spellTargetId).activeEffects,
    ).toEqual([
      {
        effectRef: expect.any(String),
        kind: "afterHitDamageAndIllumination",
        sourceProcedureRef: upcastOffer.useRef,
        sourceCombatantId: spellCasterId,
        expiresAt: {
          kind: "concentration",
          combatantId: spellCasterId,
          durationTicks: elapsedTimeTicks(10),
        },
      },
    ]);
    expect(snapshotBattle(afterWeaponDamage.state).lightEmitters).toEqual([
      {
        kind: "spellLightEmitter",
        sourceProcedureRef: upcastOffer.useRef,
        sourceCombatantId: spellCasterId,
        attachment: { kind: "combatant", combatantId: spellTargetId },
        emission: {
          kind: "bright",
          radiusFeet: movementFeet(5),
        },
        opaqueCoverInteraction: { kind: "doesNotBlockEmission" },
        expiresAt: {
          kind: "concentration",
          combatantId: spellCasterId,
          durationTicks: elapsedTimeTicks(10),
        },
      },
    ]);

    const illuminatedTarget = requireCombatant(
      afterWeaponDamage.state,
      spellTargetId,
    );
    const invisibleState = {
      ...afterWeaponDamage.state,
      combatants: new Map(afterWeaponDamage.state.combatants).set(
        spellTargetId,
        battleCreatureStateWithKnockOutPreservedConditions(
          illuminatedTarget,
          applyCondition(illuminatedTarget.standaloneConditions, "invisible"),
        ),
      ),
    };
    const afterCasterTurn = endTurn({
      state: invisibleState,
      actorId: spellCasterId,
    });
    if (afterCasterTurn.tag !== "resolved") {
      throw new Error("Expected Shining Smite caster turn to end.");
    }
    const afterTargetTurn = endTurn({
      state: afterCasterTurn.state,
      actorId: spellTargetId,
    });
    if (afterTargetTurn.tag !== "resolved") {
      throw new Error("Expected Shining Smite target turn to end.");
    }
    const unarmedSubject: BattleSubject = characterAttackSubjectForTest(
      afterTargetTurn.state,
      spellCasterId,
      "Unarmed Strike",
    );
    const unarmedTarget = requireResultHole(
      resolveBattleSubject({
        state: afterTargetTurn.state,
        subject: unarmedSubject,
        fills: [],
      }),
      "targetChoice",
    );
    const unarmedAttackRoll = requireResultHole(
      resolveBattleSubject({
        state: afterTargetTurn.state,
        subject: unarmedSubject,
        fills: [attackTargetFill(unarmedTarget, spellCasterId, spellTargetId)],
      }),
      "attackRoll",
    );
    expect(unarmedAttackRoll).toMatchObject({ rollMode: "advantage" });

    const unseenUnarmedAttackRoll = requireResultHole(
      resolveBattleSubject({
        state: afterTargetTurn.state,
        subject: unarmedSubject,
        fills: [
          attackTargetFill(unarmedTarget, spellCasterId, spellTargetId, [
            {
              kind: "attackAttackerCannotSeeTarget",
              attackerId: spellCasterId,
              targetId: spellTargetId,
            },
          ]),
        ],
      }),
      "attackRoll",
    );
    expect(unseenUnarmedAttackRoll).toHaveProperty("rollMode", "normal");

    const endConcentrationAct = discoverBattleActs(
      battleRuntimeSessionForTest({
        ...session,
        state: afterWeaponDamage.state,
      }),
    ).find(
      (act) =>
        act.subject.tag === "runtimeCommand" &&
        act.subject.command === "endConcentration",
    );
    if (
      endConcentrationAct?.subject.tag !== "runtimeCommand" ||
      endConcentrationAct.subject.command !== "endConcentration"
    ) {
      throw new Error("Expected public Shining Smite End Concentration act.");
    }
    expect(endConcentrationAct.routeEvents).toEqual([
      {
        kind: "discoverBattleActs",
        subject: "afterHitSpell",
        holes: [],
        owner: "battleConcentration",
      },
      {
        kind: "discoverBattleActs",
        subject: "afterHitSpell",
        holes: [],
        owner: "battleActiveEffect",
      },
    ]);
    const concentrationBroken = resolveBattleSubject({
      state: afterWeaponDamage.state,
      subject: endConcentrationAct.subject,
      fills: [],
    });
    if (concentrationBroken.tag !== "resolved") {
      throw new Error("Expected Shining Smite Concentration to end.");
    }
    expect(concentrationBroken.routeEvents).toEqual([
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "concentrationTeardown",
        holes: [],
        owner: "battleConcentration",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "concentrationTeardown",
        holes: [],
        owner: "battleActiveEffect",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "afterHitSpell",
        holes: [],
        owner: "battleConcentration",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "afterHitSpell",
        holes: [],
        owner: "battleActiveEffect",
      },
    ]);
    expect(
      requireCombatant(concentrationBroken.state, spellTargetId).activeEffects,
    ).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "afterHitDamageAndIllumination" }),
      ]),
    );
    expect(snapshotBattle(concentrationBroken.state).lightEmitters).toEqual([]);
  });

  test("shining_smite is admitted after an Unarmed Strike hit but not after a ranged weapon hit", () => {
    const spell = spellRecord(shiningSmiteUnitId);
    const unarmedSession = spellBattle({
      ...paladinFiveSpellcastingFacts,
      preparedSpells: [spell],
      attack: null,
    });
    const unarmedSubject: BattleSubject = characterAttackSubjectForTest(
      unarmedSession.state,
      spellCasterId,
      "Unarmed Strike",
    );
    const unarmedTarget = requireResultHole(
      resolveBattleSubject({
        state: unarmedSession.state,
        subject: unarmedSubject,
        fills: [],
      }),
      "targetChoice",
    );
    const unarmedTargetFill = attackTargetFill(
      unarmedTarget,
      spellCasterId,
      spellTargetId,
    );
    const unarmedRoll = requireResultHole(
      resolveBattleSubject({
        state: unarmedSession.state,
        subject: unarmedSubject,
        fills: [unarmedTargetFill],
      }),
      "attackRoll",
    );
    const unarmedHit = resolveBattleSubject({
      state: unarmedSession.state,
      subject: unarmedSubject,
      fills: [
        unarmedTargetFill,
        attackRollFill(unarmedRoll, { total: 15, naturalD20: 10 }),
      ],
    });
    if (unarmedHit.tag !== "needsHoles") {
      throw new Error(
        "Expected the Unarmed Strike hit to ask about Shining Smite.",
      );
    }
    expect(() =>
      Schema.decodeUnknownSync(BattleSnapshotSchema)(
        Schema.encodeSync(BattleSnapshotSchema)(unarmedHit.snapshot),
      ),
    ).not.toThrow();
    expect(
      attackDamageSpellUseHoles(unarmedHit).map((offer) =>
        characterSpellInvocationRefForProcedureRefForTest(
          unarmedSession,
          offer.actorId,
          offer.useRef,
        ),
      ),
    ).toEqual([
      spellSlotInvocationRef(
        shiningSmiteUnitId,
        2,
        "afterHitDamageAndIllumination",
      ),
    ]);

    const rangedSession = spellBattle({
      ...paladinFiveSpellcastingFacts,
      preparedSpells: [spell],
      attack: zeroAbilityWeaponAttackWithSyntheticMastery("weapon_shortbow"),
    });
    const rangedSubject = weaponAttackSubject(rangedSession, "Shortbow");
    const rangedTarget = requireResultHole(
      resolveBattleSubject({
        state: rangedSession.state,
        subject: rangedSubject,
        fills: [],
      }),
      "targetChoice",
    );
    const rangedTargetFill = attackTargetFill(
      rangedTarget,
      spellCasterId,
      spellTargetId,
    );
    const rangedRoll = requireResultHole(
      resolveBattleSubject({
        state: rangedSession.state,
        subject: rangedSubject,
        fills: [rangedTargetFill],
      }),
      "attackRoll",
    );
    const rangedHit = resolveBattleSubject({
      state: rangedSession.state,
      subject: rangedSubject,
      fills: [
        rangedTargetFill,
        attackRollFill(rangedRoll, { total: 15, naturalD20: 10 }),
      ],
    });
    expect(rangedHit).toMatchObject({ tag: "needsHoles" });
    if (rangedHit.tag !== "needsHoles") {
      throw new Error("Expected Shining Smite ranged attack frontier.");
    }
    expect(battleFrontierInterruptDecisionForState(rangedHit.state)).toBeNull();
    expect(attackDamageSpellUseHoles(rangedHit)).toEqual([]);
  });
});
