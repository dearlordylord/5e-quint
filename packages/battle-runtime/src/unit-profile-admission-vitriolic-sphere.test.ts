// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L4-VITRIOLIC-SPHERE vitriolic_sphere
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-damage-save-or-attack
import { describe, expect, test } from "vitest";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellHoleInvocation,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  combatantId,
  endTurn,
  Hp,
  inspectRegisteredSpellMechanicsForTest,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

const vitriolicSphereUnitId = "vitriolic_sphere";
const secondTargetId = combatantId("unit-profile-vitriolic-sphere-target-2");

function vitriolicSphereBattle(slotLevel: 4 | 5) {
  return spellBattle({
    preparedSpells: [spellRecord(vitriolicSphereUnitId)],
    spellSlots: [{ spellLevel: slotLevel, count: 1 }],
    targetHp: 60,
    targetMaxHp: 60,
    extraTargetIds: [secondTargetId],
    extraTargetHp: 60,
    extraTargetMaxHp: 60,
  });
}

describe("Vitriolic Sphere", () => {
  test("is admitted as Sphere Dexterity save damage with Acid damage at the end of a failed target's next turn", () => {
    const session = vitriolicSphereBattle(5);
    const act = spellAct({
      session,
      spellId: vitriolicSphereUnitId,
      slotLevel: 5,
    });
    const savingThrow = requireHole(act.initialHoles, "savingThrowOutcome");

    expect(spellHoleInvocation(session, [savingThrow])).toEqual(
      expect.objectContaining({
        procedure: "saveGatedDamage",
        resource: { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 5 },
        ability: "dex",
        targeting: { kind: "pointOriginSphere", radiusFeet: 20 },
        damage: { expr: { dice: 12, dieSize: 4 }, damageType: "acid" },
        additionalDamageComponents: [],
        successDamage: "half",
        rangeFeet: 150,
        failedSavePostDamageRiders: [
          {
            kind: "targetTurnEndDamage",
            damage: { expr: { dice: 5, dieSize: 4 }, damageType: "acid" },
          },
        ],
      }),
    );
  });

  test("burns a failed target again when its next turn ends, and a successful one only once at half", () => {
    const session = vitriolicSphereBattle(4);
    const act = spellAct({
      session,
      spellId: vitriolicSphereUnitId,
      slotLevel: 4,
    });
    const saveFill = savingThrowOutcomeFill(
      requireHole(act.initialHoles, "savingThrowOutcome"),
      [
        { targetId: spellTargetId, succeeded: false, withoutRoll: true },
        { targetId: secondTargetId, succeeded: true, withoutRoll: true },
      ],
    );
    const damageRoll = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [saveFill],
      }),
      "rolledDice",
    );
    const cast = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        saveFill,
        damageRollFillWithGroups(damageRoll, [[2, 2, 2, 2, 2, 2, 2, 2, 2, 2]]),
      ],
    });
    if (cast.tag !== "resolved") {
      throw new Error(
        `Expected Vitriolic Sphere to resolve: ${JSON.stringify(cast)}`,
      );
    }
    expect(requireCombatant(cast.state, spellTargetId).hp).toBe(Hp(40));
    expect(requireCombatant(cast.state, secondTargetId).hp).toBe(Hp(50));
    expect(
      requireCombatant(cast.state, secondTargetId).activeEffects.some(
        (effect) => effect.kind === "spellTurnEndDamage",
      ),
    ).toBe(false);

    const casterTurnEnd = endTurn({
      state: cast.state,
      actorId: spellCasterId,
    });
    if (casterTurnEnd.tag !== "resolved") {
      throw new Error("Expected the caster's turn to end.");
    }
    const laterDamage = requireResultHole(
      endTurn({ state: casterTurnEnd.state, actorId: spellTargetId }),
      "rolledDice",
    );
    expect(laterDamage).toMatchObject({
      spellTurnEndDamage: {
        targetId: spellTargetId,
        sourceProcedureRef: act.subject.procedureRef,
        damage: { expr: { dice: 5, dieSize: 4 }, damageType: "acid" },
      },
    });
    const later = endTurn({
      state: casterTurnEnd.state,
      actorId: spellTargetId,
      fills: [damageRollFillWithGroups(laterDamage, [[1, 1, 1, 1, 1]])],
    });
    if (later.tag !== "resolved") {
      throw new Error("Expected the target's turn to end.");
    }
    expect(requireCombatant(later.state, spellTargetId).hp).toBe(Hp(35));
    expect(
      requireCombatant(later.state, spellTargetId).activeEffects.some(
        (effect) => effect.kind === "spellTurnEndDamage",
      ),
    ).toBe(false);
  });

  test("admits the delayed damage only as fixed dice at the end of the target's next turn", () => {
    const sphere = spellRecord(vitriolicSphereUnitId);
    if (sphere.mechanics.family !== "activation") {
      throw new Error("Expected Vitriolic Sphere activation fixture.");
    }
    const [savePhase] = sphere.mechanics.phases;
    if (
      savePhase?.kind !== "save_gate" ||
      savePhase.onFail.kind !== "composite"
    ) {
      throw new Error("Expected Vitriolic Sphere composite save phase.");
    }
    const [initialDamage, delayedDamage] = savePhase.onFail.effects;
    if (
      initialDamage === undefined ||
      delayedDamage?.kind !== "damage" ||
      delayedDamage.amount.kind !== "fixed"
    ) {
      throw new Error("Expected Vitriolic Sphere initial and delayed damage.");
    }
    const withDelayedDamage = (damage: typeof delayedDamage) => ({
      ...sphere,
      mechanics: {
        ...sphere.mechanics,
        phases: [
          {
            ...savePhase,
            onFail: {
              ...savePhase.onFail,
              effects: [initialDamage, damage] as const,
            },
          },
        ] as const,
      },
    });
    const delayedExpr = delayedDamage.amount.expr;

    expect(
      inspectRegisteredSpellMechanicsForTest(withDelayedDamage(delayedDamage))
        .tag,
    ).toBe("admitted");
    for (const damage of [
      {
        ...delayedDamage,
        amount: { kind: "fixed" as const, expr: { ...delayedExpr, flat: 2 } },
      },
      {
        ...delayedDamage,
        amount: { kind: "fixed" as const, expr: { ...delayedExpr, dice: 0 } },
      },
      {
        ...delayedDamage,
        amount: {
          kind: "fixed" as const,
          expr: { ...delayedExpr, spellcastingMod: true as const },
        },
      },
    ]) {
      expect(
        inspectRegisteredSpellMechanicsForTest(withDelayedDamage(damage)).tag,
      ).toBe("rejected");
    }
  });
});
