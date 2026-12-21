// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-call-lightning-strikes
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH1002-CALL-LIGHTNING call_lightning
//
// Call Lightning: the cast places the storm cloud and calls its first bolt;
// while the spell lasts, its caster can take a Magic action to call another
// bolt under the cloud, without another Spell Slot.
import { describe, expect, test } from "vitest";
import {
  battleFrontierInterruptDecisionForState,
  battleResolutionHolesForTest,
  requireCharacterSpellProcedureRefForTest,
  requireResolved,
} from "./battle-runtime.test-support.ts";
import {
  CALL_LIGHTNING_TARGET_FAILS,
  callLightningBoltAct,
  callLightningCasterTurnAfter,
  callLightningSaveFill,
} from "./call-lightning.test-support.ts";
import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import type {
  BattleFill,
  BattleResolutionResult,
  BattleState,
} from "./battle-state-execution.ts";
import { battleAreaId } from "./index.ts";
import {
  damageRollFillWithGroups,
  interruptDecisionFill,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  breakBattleConcentration,
  abilityModifier,
  movementFeet,
  proficiencyBonus,
  resolveBattleInterrupt,
  resolveBattleSubject,
  spellSlotInvocationRef,
} from "./unit-profile-admission.test-support.ts";
import {
  spellCasterId,
  spellCastInterruptionReactionUnitId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";

const CALL_LIGHTNING = "call_lightning";
const STORM_AREA_ID = battleAreaId("call-lightning-storm-cloud");
const TARGET_HP = 100;

function callLightningBattle(slotLevel: 3 | 4 = 3) {
  return spellBattle({
    preparedSpells: [spellRecord(CALL_LIGHTNING)],
    spellSlots: [{ spellLevel: slotLevel, count: 1 }],
    extraTargetHp: TARGET_HP,
    extraTargetMaxHp: TARGET_HP,
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
  });
}

function targetHp(state: BattleState): number {
  return Number(requireCombatant(state, spellTargetId).hp);
}

/** Casts Call Lightning, its first bolt hitting the target; up to the roll. */
function castToDamageRoll(slotLevel: 3 | 4 = 3) {
  const session = callLightningBattle(slotLevel);
  const act = spellAct({ session, spellId: CALL_LIGHTNING, slotLevel });
  const resolve = (fills: readonly BattleFill[]): BattleResolutionResult =>
    resolveBattleSubject({ state: session.state, subject: act.subject, fills });
  const areaHole = requireHole(act.initialHoles, "spellAreaChoice");
  const areaFill: BattleFill = {
    kind: "spellAreaChoice",
    holeId: areaHole.holeId,
    value: { kind: "unanchoredPointOriginCylinderArea", areaId: STORM_AREA_ID },
  };
  const saveHole = requireResultHole(resolve([areaFill]), "savingThrowOutcome");
  const save = callLightningSaveFill(saveHole, CALL_LIGHTNING_TARGET_FAILS);
  const damageHole = requireResultHole(resolve([areaFill, save]), "rolledDice");
  return {
    session,
    act,
    areaHole,
    saveHole,
    damageHole,
    resolve: (fills: readonly BattleFill[]) =>
      resolve([areaFill, save, ...fills]),
  };
}

describe("Call Lightning", () => {
  test("the cast places the cloud and calls the first bolt", () => {
    const cast = castToDamageRoll();
    expect(cast.areaHole).toMatchObject({
      kind: "spellAreaChoice",
      area: { kind: "pointOriginCylinder", radiusFeet: 60, heightFeet: 10 },
    });
    expect(cast.saveHole).toMatchObject({
      ability: "dex",
      grantedAreaSaveDamageAction: {
        sourceCombatantId: spellCasterId,
        area: {
          kind: "pointSphereUnderHostArea",
          radiusFeet: 5,
          hostAreaId: STORM_AREA_ID,
        },
      },
    });
    expect(cast.damageHole).toMatchObject({
      grantedAreaSaveDamageAction: {
        damageType: "lightning",
        expr: { dice: 3, dieSize: 10 },
      },
    });
    const after = requireResolved(
      cast.resolve([damageRollFillWithGroups(cast.damageHole, [[4, 4, 4]])]),
    ).state;
    expect(targetHp(after)).toBe(TARGET_HP - 12);
    const caster = requireCombatant(after, spellCasterId);
    expect(caster.activeEffects).toContainEqual(
      expect.objectContaining({
        kind: "grantedAreaSaveDamageAction",
        hostAreaId: STORM_AREA_ID,
        damageType: "lightning",
      }),
    );
  });

  test("a Magic action on a later turn calls another bolt, without a slot", () => {
    const cast = castToDamageRoll();
    const after = requireResolved(
      cast.resolve([damageRollFillWithGroups(cast.damageHole, [[4, 4, 4]])]),
    ).state;
    expect(callLightningBoltAct(after)).toBeUndefined();
    const later = callLightningCasterTurnAfter(after);
    const act = callLightningBoltAct(later);
    if (act === undefined) throw new Error("Expected the strike action.");
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state: later, subject: act.subject, fills });
    const save = callLightningSaveFill(
      requireHole(act.initialHoles, "savingThrowOutcome"),
      [{ targetId: spellTargetId, succeeded: true, withoutRoll: true }],
    );
    const damageHole = requireResultHole(resolve([save]), "rolledDice");
    expect(damageHole).toMatchObject({
      grantedAreaSaveDamageAction: {
        damageType: "lightning",
        expr: { dice: 3, dieSize: 10 },
      },
    });
    const struck = requireResolved(
      resolve([save, damageRollFillWithGroups(damageHole, [[5, 5, 5]])]),
    ).state;
    expect(targetHp(struck)).toBe(targetHp(later) - 7);
  });

  test("a higher slot adds a d10 to every bolt", () => {
    const cast = castToDamageRoll(4);
    expect(cast.damageHole).toMatchObject({
      grantedAreaSaveDamageAction: {
        damageType: "lightning",
        expr: { dice: 4, dieSize: 10 },
      },
    });
  });

  test("a cast a Counterspell reactor declines still calls its first bolt", () => {
    const session = spellBattle({
      preparedSpells: [spellRecord(CALL_LIGHTNING)],
      spellSlots: [{ spellLevel: 3, count: 1 }],
      targetHp: TARGET_HP,
      targetMaxHp: TARGET_HP,
      targetSpellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [],
        preparedSpells: [spellRecord(spellCastInterruptionReactionUnitId)],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [{ spellLevel: 3, count: 1 }],
      },
    });
    const act = spellAct({ session, spellId: CALL_LIGHTNING, slotLevel: 3 });
    const awaitingReaction = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        {
          kind: "spellAreaChoice",
          holeId: requireHole(act.initialHoles, "spellAreaChoice").holeId,
          value: {
            kind: "unanchoredPointOriginCylinderArea",
            areaId: STORM_AREA_ID,
          },
        },
        {
          kind: "targetSpatialFacts",
          holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
          spatialFacts: [
            {
              kind: "spellCasterWithinReactionRange",
              reactorId: spellTargetId,
              casterId: spellCasterId,
              sourceProcedureRef: requireCharacterSpellProcedureRefForTest(
                session,
                spellTargetId,
                spellSlotInvocationRef(
                  spellCastInterruptionReactionUnitId,
                  3,
                  "spellCastInterruptionReaction",
                ),
              ),
              rangeFeet: movementFeet(60),
              reactorCanSeeCaster: true,
            },
          ],
        },
      ],
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected the Counterspell window.");
    }
    expect(
      battleFrontierInterruptDecisionForState(awaitingReaction.state),
    ).not.toBeNull();
    // The cast replays with its Reaction facts; the bolt asks for its save.
    const declined = resolveBattleInterrupt({
      state: awaitingReaction.state,
      fill: interruptDecisionFill(
        requireHole(
          battleResolutionHolesForTest(awaitingReaction),
          "interruptDecision",
        ),
        { kind: "decline", responderId: spellTargetId },
      ),
    });
    const saveHole = requireResultHole(declined, "savingThrowOutcome");
    if (declined.tag !== "needsHoles") throw new Error("Expected the save.");
    const save = callLightningSaveFill(saveHole, CALL_LIGHTNING_TARGET_FAILS);
    const damageHole = requireResultHole(
      resolveBattleSubject({
        state: declined.state,
        subject: act.subject,
        fills: [save],
      }),
      "rolledDice",
    );
    const after = requireResolved(
      resolveBattleSubject({
        state: declined.state,
        subject: act.subject,
        fills: [save, damageRollFillWithGroups(damageHole, [[4, 4, 4]])],
      }),
    ).state;
    expect(targetHp(after)).toBe(TARGET_HP - 12);
  });

  test("refuses a storm area anchored to a creature", () => {
    const session = callLightningBattle();
    const act = spellAct({ session, spellId: CALL_LIGHTNING, slotLevel: 3 });
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          {
            kind: "spellAreaChoice",
            holeId: requireHole(act.initialHoles, "spellAreaChoice").holeId,
            value: {
              kind: "anchoredPointOriginCylinderArea",
              areaId: STORM_AREA_ID,
              originAnchor: { kind: "combatant", combatantId: spellTargetId },
            },
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "The storm area must be an unanchored point-origin Cylinder area.",
    });
  });

  test("the bolts stop when the caster's Concentration ends", () => {
    const cast = castToDamageRoll();
    const after = requireResolved(
      cast.resolve([damageRollFillWithGroups(cast.damageHole, [[4, 4, 4]])]),
    ).state;
    const later = callLightningCasterTurnAfter(
      breakBattleConcentration(after, spellCasterId),
    );
    expect(callLightningBoltAct(later)).toBeUndefined();
  });
});
