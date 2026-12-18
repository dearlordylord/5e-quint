// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH695-HOLY-AURA holy_aura
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-holy-aura-emanation-aura
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.EMANATION_AURA_MEMBER_GRANTS
//
// RAW: .references/srd-5.2.1/spells.md, "Holy Aura": "For the duration, you
// emit an aura in a 30-foot Emanation. While in the aura, creatures of your
// choice have Advantage on all saving throws, and other creatures have
// Disadvantage on attack rolls against them." The table reports the chosen
// creatures in the aura, the caster among them if it chose itself, and only
// attackers it didn't report have Disadvantage (ASSUMPTIONS A101).
import { describe, expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { SpellRecord } from "@dnd/surface/surface/types";
import holyAuraInput from "../../surface/content/holy_aura.json";
import type { BattleState } from "./battle-state-execution.ts";
import type { CombatantId } from "./identity.ts";
import { combatantId } from "./identity.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { deathSavingThrowHole } from "./battle-reducer/damage-apply.ts";
import {
  attackRollModeContributions,
  type AttackRollModeContribution,
} from "./battle-reducer/attack-roll-mode-collector.ts";
import {
  savingThrowContributions,
  savingThrowRollModeFromContributions,
} from "./battle-reducer/saving-throw-modifier-collector.ts";
import { firstMeleeAttack } from "./attack-roll-spatial.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  breakBattleConcentration,
  movementFeet,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

const holyAuraUnitId = "holy_aura";
const allyId = combatantId("unit-profile-holy-aura-ally");

function holyAuraSpellRecord(): SpellRecord {
  const unit = decodeUnitRecordSync(holyAuraInput);
  expect(unit.kind).toBe("spell");
  return unit as SpellRecord;
}

// The caster, an enemy target, then an ally.
function holyAuraBattle(input?: { readonly allyHp?: number }) {
  return spellBattle({
    preparedSpells: [holyAuraSpellRecord()],
    spellSlots: [{ spellLevel: 8, count: 1 }],
    extraTargetIds: [allyId],
    ...(input?.allyHp === undefined ? {} : { extraTargetHp: input.allyHp }),
  });
}

function castHolyAura(session: BattleRuntimeSession): BattleState {
  const act = spellAct({
    session: battleRuntimeSessionForTest(session),
    spellId: holyAuraUnitId,
    slotLevel: 8,
  });
  expect(act.initialHoles).toEqual([]);
  const cast = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [],
  });
  if (cast.tag !== "resolved") {
    throw new Error(`Expected Holy Aura to resolve: ${JSON.stringify(cast)}`);
  }
  return cast.state;
}

function reportMembers(state: BattleState, memberIds: readonly CombatantId[]) {
  const aura = snapshotBattle(state).emanationAuras.find(
    (candidate) => candidate.originId === spellCasterId,
  );
  if (aura === undefined) throw new Error("Expected the aura.");
  return resolveBattleSubject({
    state,
    subject: {
      tag: "runtimeCommand",
      actorId: currentActorId(state),
      command: "reportEmanationAuraMembers",
      originId: spellCasterId,
      auraRef: aura.auraRef,
      memberIds,
    },
    fills: [],
  });
}

function reported(
  state: BattleState,
  memberIds: readonly CombatantId[],
): BattleState {
  const result = reportMembers(state, memberIds);
  if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
  return result.state;
}

function saveRollMode(state: BattleState, id: CombatantId) {
  return savingThrowRollModeFromContributions(
    savingThrowContributions(state, requireCombatant(state, id), {
      ability: "wis",
    }),
  );
}

function meleeRollModes(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
): readonly AttackRollModeContribution[] {
  return attackRollModeContributions(state, {
    attackerId,
    target: { kind: "creature", creature: requireCombatant(state, targetId) },
    means: {
      kind: "attack",
      attack: firstMeleeAttack(state, attackerId),
      opportunityAttack: false,
    },
    ranged: { longRange: false, closeCombat: false },
    targetSpatialFacts: [],
  });
}

const auraDisadvantage = {
  source: "emanationAura",
  mode: "disadvantage",
} as const;

describe("Holy Aura", () => {
  test("is cast with no fills as a 30-foot Emanation with nobody chosen yet", () => {
    const state = castHolyAura(holyAuraBattle());
    expect(snapshotBattle(state).emanationAuras).toEqual([
      expect.objectContaining({
        originId: spellCasterId,
        radiusFeet: movementFeet(30),
        active: true,
        memberIds: [],
      }),
    ]);
    expect(saveRollMode(state, spellCasterId)).toBeUndefined();
    expect(saveRollMode(state, allyId)).toBeUndefined();
  });

  test("the chosen creatures the table reports, the caster among them, have Advantage on saving throws", () => {
    const state = reported(castHolyAura(holyAuraBattle()), [
      spellCasterId,
      allyId,
    ]);
    expect(saveRollMode(state, spellCasterId)).toBe("advantage");
    expect(saveRollMode(state, allyId)).toBe("advantage");
    expect(saveRollMode(state, spellTargetId)).toBeUndefined();
    expect(saveRollMode(reported(state, [allyId]), spellCasterId)).toBe(
      undefined,
    );
  });

  test("a chosen creature's Death Saving Throw has Advantage", () => {
    const state = reported(castHolyAura(holyAuraBattle({ allyHp: 0 })), [
      allyId,
    ]);
    expect(
      deathSavingThrowHole(state, requireCombatant(state, allyId)).rollMode,
    ).toBe("advantage");
    expect(
      deathSavingThrowHole(reported(state, []), requireCombatant(state, allyId))
        .rollMode,
    ).toBeUndefined();
  });

  test("an attacker the caster didn't choose has Disadvantage against a chosen creature", () => {
    const state = reported(castHolyAura(holyAuraBattle()), [allyId]);
    expect(meleeRollModes(state, spellTargetId, allyId)).toContainEqual(
      auraDisadvantage,
    );
    expect(meleeRollModes(state, allyId, spellTargetId)).not.toContainEqual(
      auraDisadvantage,
    );
  });

  test("a chosen attacker has no Disadvantage against another chosen creature (A101)", () => {
    const state = reported(castHolyAura(holyAuraBattle()), [
      spellTargetId,
      allyId,
    ]);
    expect(meleeRollModes(state, spellTargetId, allyId)).not.toContainEqual(
      auraDisadvantage,
    );
  });

  test("the table can report the caster, but not a creature twice", () => {
    const state = castHolyAura(holyAuraBattle());
    expect(reportMembers(state, [spellCasterId])).toMatchObject({
      tag: "resolved",
    });
    expect(reportMembers(state, [allyId, allyId])).toMatchObject({
      tag: "invalid",
      reason: "unsupportedActOption",
    });
  });

  test("the grants end with the spell", () => {
    const state = reported(castHolyAura(holyAuraBattle()), [
      spellCasterId,
      allyId,
    ]);
    const ended = breakBattleConcentration(state, spellCasterId);
    expect(saveRollMode(ended, allyId)).toBeUndefined();
    expect(meleeRollModes(ended, spellTargetId, allyId)).not.toContainEqual(
      auraDisadvantage,
    );
    expect(snapshotBattle(ended).emanationAuras).toEqual([]);
  });
});
