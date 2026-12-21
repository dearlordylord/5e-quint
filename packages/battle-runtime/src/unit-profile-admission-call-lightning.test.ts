// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-call-lightning-strikes
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH1002-CALL-LIGHTNING call_lightning
//
// Call Lightning: the cast places the storm cloud and calls its first bolt;
// while the spell lasts, its caster can take a Magic action to call another
// bolt under the cloud, without another Spell Slot.
import { describe, expect, test } from "vitest";
import { requireResolved } from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleResolutionResult,
  BattleState,
} from "./battle-state-execution.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { battleAreaId, type CombatantId } from "./index.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellCasterId } from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  breakBattleConcentration,
  discoverBattleActCandidates,
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";
import { spellTargetId } from "./unit-profile-admission-catalog.test-support.ts";

const CALL_LIGHTNING = "call_lightning";
const STORM_AREA_ID = battleAreaId("call-lightning-storm-cloud");
const TARGET_HP = 100;

type SaveOutcome = {
  readonly targetId: CombatantId;
  readonly succeeded: boolean;
  readonly withoutRoll: true;
};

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

function saveFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly SaveOutcome[],
): BattleFill {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: {
      area: {
        originAnchorId: spellCasterId,
        affectedTargetIds: outcomes.map((outcome) => outcome.targetId),
      },
      outcomes,
    },
  };
}

const TARGET_FAILS: readonly SaveOutcome[] = [
  { targetId: spellTargetId, succeeded: false, withoutRoll: true },
];

function endedTurn(state: BattleState): BattleState {
  return requireResolved(endTurn({ state, actorId: currentActorId(state) }))
    .state;
}

function casterTurnAfter(state: BattleState): BattleState {
  let next = endedTurn(state);
  while (currentActorId(next) !== spellCasterId) next = endedTurn(next);
  return next;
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
  const save = saveFill(saveHole, TARGET_FAILS);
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

function strikeAct(state: BattleState) {
  const act = discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "grantedAreaSaveDamageAction" &&
      candidate.subject.actorId === spellCasterId,
  );
  return act;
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
    expect(strikeAct(after)).toBeUndefined();
    const later = casterTurnAfter(after);
    const act = strikeAct(later);
    if (act === undefined) throw new Error("Expected the strike action.");
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state: later, subject: act.subject, fills });
    const save = saveFill(requireHole(act.initialHoles, "savingThrowOutcome"), [
      { targetId: spellTargetId, succeeded: true, withoutRoll: true },
    ]);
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
    const later = casterTurnAfter(
      breakBattleConcentration(after, spellCasterId),
    );
    expect(strikeAct(later)).toBeUndefined();
  });
});
