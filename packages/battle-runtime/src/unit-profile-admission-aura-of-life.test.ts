// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH695-AURA-OF-LIFE aura_of_life
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-aura-of-life-emanation-aura
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.EMANATION_AURA_MEMBER_GRANTS
//
// RAW: .references/srd-5.2.1/spells.md, "Aura of Life": "An aura radiates
// from you in a 30-foot Emanation for the duration. While in the aura, you
// and your allies have Resistance to Necrotic damage, and your Hit Point
// maximums can't be reduced. If an ally with 0 Hit Points starts its turn in
// the aura, that ally regains 1 Hit Point."
import { describe, expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { SpellRecord } from "@dnd/surface/surface/types";
import auraOfLifeInput from "../../surface/content/aura_of_life.json";
import type {
  BattleFill,
  BattleHole,
  BattleState,
} from "./battle-state-execution.ts";
import type { CombatantId } from "./identity.ts";
import { combatantId } from "./identity.ts";
import { allocateBattleEffectOccurrenceForCreature } from "./effect-execution-ref.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import type {
  BattleActiveEffect,
  WoundActiveEffect,
  WoundFacts,
} from "./active-effect/types.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import { combatantHasDamageResistance } from "./battle-reducer/damage-helpers.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  battleResolutionHolesForTest,
  deathSavingThrowFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { difficultyClass } from "@dnd/shared/types";
import { woundEffects } from "./battle-reducer/wounds.ts";
import { emanationAuraZeroHitPointTurnStartHitPoints } from "./battle-reducer/emanation-aura-membership.ts";
import type { DeathSaveRuntimeState } from "@dnd/shared-algebras/death-saves-algebra";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  breakBattleConcentration,
  endTurn,
  movementFeet,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

const auraOfLifeUnitId = "aura_of_life";
const allyId = combatantId("unit-profile-aura-of-life-ally");

function auraOfLifeSpellRecord(): SpellRecord {
  const unit = decodeUnitRecordSync(auraOfLifeInput);
  expect(unit.kind).toBe("spell");
  return unit as SpellRecord;
}

// The caster, an enemy target, then an ally that can cast Aura of Life too.
function auraOfLifeBattle(input?: { readonly allyHp?: number }) {
  return spellBattle({
    preparedSpells: [auraOfLifeSpellRecord()],
    spellSlots: [{ spellLevel: 4, count: 2 }],
    extraTargetIds: [allyId],
    ...(input?.allyHp === undefined ? {} : { extraTargetHp: input.allyHp }),
    extraTargetSpellcasting: wizardSpellcasting({
      preparedSpells: [auraOfLifeSpellRecord()],
      spellSlots: [{ spellLevel: 4, count: 1 }],
    }),
  });
}

function castAuraOfLife(
  session: BattleRuntimeSession,
  state: BattleState = session.state,
): BattleState {
  const act = spellAct({
    session: battleRuntimeSessionForTest({ ...session, state }),
    spellId: auraOfLifeUnitId,
    slotLevel: 4,
  });
  expect(act.initialHoles).toEqual([]);
  const cast = resolveBattleSubject({ state, subject: act.subject, fills: [] });
  if (cast.tag !== "resolved") {
    throw new Error(
      `Expected Aura of Life to resolve: ${JSON.stringify(cast)}`,
    );
  }
  return cast.state;
}

function auraRefOf(state: BattleState, originId: CombatantId) {
  const aura = snapshotBattle(state).emanationAuras.find(
    (candidate) => candidate.originId === originId,
  );
  if (aura === undefined) throw new Error("Expected the aura.");
  return aura.auraRef;
}

function reportMembers(
  state: BattleState,
  memberIds: readonly CombatantId[],
  originId: CombatantId = spellCasterId,
) {
  return resolveBattleSubject({
    state,
    subject: {
      tag: "runtimeCommand",
      actorId: currentActorId(state),
      command: "reportEmanationAuraMembers",
      originId,
      auraRef: auraRefOf(state, originId),
      memberIds,
    },
    fills: [],
  });
}

function reported(
  state: BattleState,
  memberIds: readonly CombatantId[],
  originId: CombatantId = spellCasterId,
): BattleState {
  const result = reportMembers(state, memberIds, originId);
  if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
  return result.state;
}

function resistsNecrotic(state: BattleState, id: CombatantId): boolean {
  return combatantHasDamageResistance(
    state,
    requireCombatant(state, id),
    "necrotic",
  );
}

function endedTurn(state: BattleState, fills: readonly BattleFill[] = []) {
  return endTurn({ state, actorId: currentActorId(state), fills });
}

function resolvedEndTurn(
  state: BattleState,
  fills: readonly BattleFill[] = [],
): BattleState {
  const result = endedTurn(state, fills);
  if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
  return result.state;
}

// The order of the ally's start-turn occurrences, the named one first.
function orderFill(
  hole: BattleHole | undefined,
  first: "spellAuraTurnStartHealing" | "deathSavingThrow",
): BattleFill {
  if (hole?.kind !== "startTurnOccurrenceOrder") {
    throw new Error("Expected the simultaneous start-turn order.");
  }
  const firstOccurrence = hole.occurrences.find(
    (occurrence) => occurrence.kind === first,
  );
  const second = hole.occurrences.find(
    (occurrence) => occurrence.kind !== first,
  );
  if (
    firstOccurrence === undefined ||
    second === undefined ||
    hole.occurrences.length !== 2
  ) {
    throw new Error("Expected both start-turn occurrences.");
  }
  return {
    kind: "startTurnOccurrenceOrder",
    holeId: hole.holeId,
    value: {
      occurrenceIds: [firstOccurrence.occurrenceId, second.occurrenceId],
    },
  };
}

// The battle with the ally's Death Saving Throws in this state.
function withAllyDeathSaves(
  state: BattleState,
  deathSaves: DeathSaveRuntimeState,
): BattleState {
  const ally = requireCombatant(state, allyId);
  return {
    ...state,
    combatants: new Map(state.combatants).set(allyId, {
      ...ally,
      zeroHpLifecycle: { policy: "usesDeathSavingThrows", deathSaves },
    }),
  };
}

// The battle with the ally under this effect, as if from the caster's spell.
function withAllyEffect(
  state: BattleState,
  allyEffect:
    | Pick<
        Extract<
          BattleActiveEffect,
          { readonly kind: "hitPointRegainPrevented" }
        >,
        "kind"
      >
    | Pick<WoundActiveEffect, "kind" | "outlivesSource" | keyof WoundFacts>,
): BattleState {
  const auraEffect = requireCombatant(state, spellCasterId).activeEffects.find(
    (effect) => effect.kind === "spellEmanationAura",
  );
  if (auraEffect === undefined) throw new Error("Expected the aura effect.");
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: requireCombatant(state, allyId),
    effect: {
      ...allyEffect,
      sourceProcedureRef: auraEffect.sourceProcedureRef,
      sourceCombatantId: spellCasterId,
      expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(100) },
    },
  });
  return {
    ...state,
    combatants: new Map(state.combatants).set(allyId, {
      ...allocation.owner,
      activeEffects: [...allocation.owner.activeEffects, allocation.effect],
    }),
  };
}

// The battle as the ally's turn starts: the target ends its turn.
function allyTurnStart(state: BattleState) {
  const targetTurn = resolvedEndTurn(state);
  expect(currentActorId(targetTurn)).toBe(spellTargetId);
  return { before: targetTurn, result: endedTurn(targetTurn) };
}

describe("Aura of Life", () => {
  test("is cast with no fills as a 30-foot Emanation the caster is in", () => {
    const state = castAuraOfLife(auraOfLifeBattle());
    expect(snapshotBattle(state).emanationAuras).toEqual([
      expect.objectContaining({
        originId: spellCasterId,
        radiusFeet: movementFeet(30),
        active: true,
        memberIds: [],
      }),
    ]);
    expect(
      snapshotBattle(state).combatants.find(
        (combatant) => combatant.combatantId === spellCasterId,
      )?.concentrating,
    ).toBe(true);
  });

  test("the caster and its reported allies resist Necrotic damage; others don't", () => {
    const session = auraOfLifeBattle();
    expect(resistsNecrotic(session.state, spellCasterId)).toBe(false);
    const state = castAuraOfLife(session);
    expect(resistsNecrotic(state, spellCasterId)).toBe(true);
    expect(resistsNecrotic(state, allyId)).toBe(false);
    const withAlly = reported(state, [allyId]);
    expect(resistsNecrotic(withAlly, allyId)).toBe(true);
    expect(resistsNecrotic(withAlly, spellTargetId)).toBe(false);
    expect(
      combatantHasDamageResistance(
        withAlly,
        requireCombatant(withAlly, allyId),
        "radiant",
      ),
    ).toBe(false);
    expect(resistsNecrotic(reported(withAlly, []), allyId)).toBe(false);
  });

  test("the table can't report the caster, which is always in its aura", () => {
    const state = castAuraOfLife(auraOfLifeBattle());
    expect(reportMembers(state, [spellCasterId])).toMatchObject({
      tag: "invalid",
      reason: "unsupportedActOption",
    });
  });

  test("the grants end with the spell", () => {
    const state = reported(castAuraOfLife(auraOfLifeBattle()), [allyId]);
    const ended = breakBattleConcentration(state, spellCasterId);
    expect(resistsNecrotic(ended, spellCasterId)).toBe(false);
    expect(resistsNecrotic(ended, allyId)).toBe(false);
    expect(snapshotBattle(ended).emanationAuras).toEqual([]);
  });

  test("a new casting starts with no reported members", () => {
    const session = auraOfLifeBattle();
    const state = reported(castAuraOfLife(session), [allyId]);
    let casterTurn = resolvedEndTurn(state);
    while (currentActorId(casterTurn) !== spellCasterId) {
      casterTurn = resolvedEndTurn(casterTurn);
    }
    const recast = castAuraOfLife(session, casterTurn);
    expect(snapshotBattle(recast).emanationAuras).toEqual([
      expect.objectContaining({ originId: spellCasterId, memberIds: [] }),
    ]);
    expect(resistsNecrotic(recast, allyId)).toBe(false);
  });
});

describe("Aura of Life at the start of an ally's turn", () => {
  test("an ally with 0 Hit Points in the aura regains 1 Hit Point and makes no Death Saving Throw", () => {
    const state = reported(castAuraOfLife(auraOfLifeBattle({ allyHp: 0 })), [
      allyId,
    ]);
    const { before, result } = allyTurnStart(state);
    if (result.tag !== "needsHoles") throw new Error(JSON.stringify(result));
    const [orderHole] = battleResolutionHolesForTest(result);
    // The turn starts with the order alone: no Death Saving Throw is rolled.
    const healed = resolvedEndTurn(before, [
      orderFill(orderHole, "spellAuraTurnStartHealing"),
    ]);
    expect(currentActorId(healed)).toBe(allyId);
    expect(Number(requireCombatant(healed, allyId).hp)).toBe(1);
  });

  test("the Hit Point the aura restores closes the ally's wound", () => {
    const state = withAllyEffect(
      reported(castAuraOfLife(auraOfLifeBattle({ allyHp: 0 })), [allyId]),
      {
        kind: "wound",
        outlivesSource: true,
        woundKind: "infernal",
        turnStartHitPointLoss: { dice: 1, dieSize: 10 },
        stanchCheck: {
          ability: "wis",
          skill: "medicine",
          dc: difficultyClass(12),
        },
      },
    );
    const { before, result } = allyTurnStart(state);
    if (result.tag !== "needsHoles") throw new Error(JSON.stringify(result));
    const [orderHole] = battleResolutionHolesForTest(result);
    const healed = resolvedEndTurn(before, [
      orderFill(orderHole, "spellAuraTurnStartHealing"),
    ]);

    expect(woundEffects(requireCombatant(before, allyId))).toHaveLength(1);
    expect(Number(requireCombatant(healed, allyId).hp)).toBe(1);
    expect(woundEffects(requireCombatant(healed, allyId))).toEqual([]);
  });

  test("an ally outside the aura regains nothing", () => {
    const state = castAuraOfLife(auraOfLifeBattle({ allyHp: 0 }));
    const { result } = allyTurnStart(state);
    if (result.tag !== "needsHoles") throw new Error(JSON.stringify(result));
    expect(battleResolutionHolesForTest(result)).toEqual([
      expect.objectContaining({ kind: "deathSavingThrow" }),
    ]);
  });

  test("an ally with Hit Points regains nothing", () => {
    const state = reported(castAuraOfLife(auraOfLifeBattle()), [allyId]);
    const ally = Number(requireCombatant(state, allyId).hp);
    const allyTurn = resolvedEndTurn(resolvedEndTurn(state));
    expect(currentActorId(allyTurn)).toBe(allyId);
    expect(Number(requireCombatant(allyTurn, allyId).hp)).toBe(ally);
  });
  test("a Stable ally with 0 Hit Points in the aura regains 1 Hit Point", () => {
    const state = reported(castAuraOfLife(auraOfLifeBattle({ allyHp: 0 })), [
      allyId,
    ]);
    const { result } = allyTurnStart(
      withAllyDeathSaves(state, { tag: "stable" }),
    );
    if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
    expect(Number(requireCombatant(result.state, allyId).hp)).toBe(1);
  });

  test("an ally that can't regain Hit Points makes its Death Saving Throw with no healing to order", () => {
    const state = reported(castAuraOfLife(auraOfLifeBattle({ allyHp: 0 })), [
      allyId,
    ]);
    const { result } = allyTurnStart(
      withAllyEffect(state, { kind: "hitPointRegainPrevented" }),
    );
    if (result.tag !== "needsHoles") throw new Error(JSON.stringify(result));
    expect(battleResolutionHolesForTest(result)).toEqual([
      expect.objectContaining({ kind: "deathSavingThrow" }),
    ]);
  });

  test("a dead ally regains nothing", () => {
    const state = reported(castAuraOfLife(auraOfLifeBattle({ allyHp: 0 })), [
      allyId,
    ]);
    const { result } = allyTurnStart(
      withAllyDeathSaves(state, { tag: "dead" }),
    );
    if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
    expect(Number(requireCombatant(result.state, allyId).hp)).toBe(0);
  });

  test("a Death Saving Throw ordered first that restores 1 Hit Point leaves the aura nothing to heal", () => {
    const state = reported(castAuraOfLife(auraOfLifeBattle({ allyHp: 0 })), [
      allyId,
    ]);
    const { before, result } = allyTurnStart(state);
    if (result.tag !== "needsHoles") throw new Error(JSON.stringify(result));
    const order = orderFill(
      battleResolutionHolesForTest(result)[0],
      "deathSavingThrow",
    );
    const asked = endedTurn(before, [order]);
    if (asked.tag !== "needsHoles") throw new Error(JSON.stringify(asked));
    const [deathSaveHole] = battleResolutionHolesForTest(asked);
    if (deathSaveHole === undefined) throw new Error("Expected the save.");
    const rolled = resolvedEndTurn(before, [
      order,
      deathSavingThrowFill(deathSaveHole, 20),
    ]);
    expect(Number(requireCombatant(rolled, allyId).hp)).toBe(1);
  });

  test("two castings don't combine, and a caster isn't healed by its own aura", () => {
    const state = reported(castAuraOfLife(auraOfLifeBattle()), [
      spellTargetId,
      allyId,
    ]);
    const allyTurn = resolvedEndTurn(resolvedEndTurn(state));
    expect(currentActorId(allyTurn)).toBe(allyId);
    const bothAuras = reported(
      castAuraOfLife(auraOfLifeBattle(), allyTurn),
      [spellTargetId, spellCasterId],
      allyId,
    );
    expect(
      emanationAuraZeroHitPointTurnStartHitPoints(bothAuras, spellTargetId),
    ).toBe(1);
    expect(emanationAuraZeroHitPointTurnStartHitPoints(bothAuras, allyId)).toBe(
      1,
    );
    expect(
      emanationAuraZeroHitPointTurnStartHitPoints(
        reported(bothAuras, [], allyId),
        spellCasterId,
      ),
    ).toBe(0);
  });
});

test("rejects healing formulas with an unsupported spellcasting modifier", () => {
  const mutated = structuredClone(auraOfLifeInput);
  let count = 0;
  function walk(value: unknown): void {
    if (typeof value !== "object" || value === null) return;
    if (
      "kind" in value &&
      value.kind === "heal_hp" &&
      "amount" in value &&
      typeof value.amount === "object" &&
      value.amount !== null &&
      "kind" in value.amount &&
      value.amount.kind === "fixed" &&
      "expr" in value.amount &&
      typeof value.amount.expr === "object" &&
      value.amount.expr !== null
    ) {
      Object.assign(value.amount.expr, { spellcastingMod: true });
      count++;
    }
    for (const child of Object.values(value)) walk(child);
  }
  walk(mutated);
  expect(count).toBe(1);
  const record = decodeUnitRecordSync(mutated) as SpellRecord;
  const session = spellBattle({
    preparedSpells: [record],
    spellSlots: [{ spellLevel: 4, count: 1 }],
  });
  expect(() =>
    spellAct({ session, spellId: auraOfLifeUnitId, slotLevel: 4 }),
  ).toThrow();
});
