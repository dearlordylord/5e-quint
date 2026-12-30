import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./combatant-conditions.ts";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { currentActing } from "@dnd/shared-algebras/initiative-algebra";
import { proficiencyBonus, Hp, Round } from "@dnd/shared/types";
import { abilityModifier } from "@dnd/shared-algebras/armor-class-algebra";
import { expect, test } from "vitest";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "../battle-runtime-context.ts";
import {
  battleEffectExecutionRefForTest,
  concentrationSavingThrowFill,
} from "../battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import {
  battleActSpellSlotPresentation,
  discoverBattleActs,
} from "../battle-act-composition.ts";
import { endTurn, resolveBattleSubject } from "../index.ts";
import {
  acidArrowUnitId,
  blindnessDeafnessUnitId,
  expeditiousRetreatUnitId,
  sleepUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
} from "../unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "../unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "../unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellConditionChoiceFill,
  spellTargetFill,
  spellTargetListFill,
} from "../unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "../unit-profile-admission-spell-record.test-support.ts";

function resolvedState(result: BattleResolutionResult): BattleState {
  if (result.tag !== "resolved") {
    throw new Error(`Expected resolution, got ${result.tag}.`);
  }
  return result.state;
}

function applyDeafness(session: BattleRuntimeSession) {
  const act = spellAct({
    session,
    spellId: blindnessDeafnessUnitId,
    slotLevel: 2,
  });
  const fills = [
    spellTargetListFill(
      requireHole(act.initialHoles, "spellTargetList"),
      spellCasterId,
      blindnessDeafnessUnitId,
      [spellTargetId],
    ),
    spellConditionChoiceFill(
      requireHole(act.initialHoles, "conditionChoice"),
      "deafened",
    ),
  ];
  const resolve = (...answers: BattleFill[]) =>
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [...fills, ...answers],
    });
  const save = requireResultHole(resolve(), "savingThrowOutcome");
  const state = resolvedState(
    resolve(
      savingThrowOutcomeFill(save, [
        { targetId: spellTargetId, succeeded: false, withoutRoll: true },
      ]),
    ),
  );
  return { state, procedureRef: act.subject.procedureRef };
}

function hitWithAcidArrow(session: BattleRuntimeSession) {
  const act = spellAct({ session, spellId: acidArrowUnitId, slotLevel: 2 });
  const target = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    acidArrowUnitId,
    spellCasterId,
    spellTargetId,
  );
  const resolve = (...fills: BattleFill[]) =>
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [target, ...fills],
    });
  const attack = requireResultHole(resolve(), "attackRoll");
  expect(attack.attackBonus).toBe(5);
  const naturalD20 = 12;
  const hit = attackRollFill(attack, {
    total: naturalD20 + Number(attack.attackBonus),
    naturalD20,
  });
  const damage = requireResultHole(resolve(hit), "rolledDice");
  const roll = damageRollFillWithGroups(damage, [[4, 4, 4, 4]]);
  const concentration = requireResultHole(
    resolve(hit, roll),
    "concentrationSavingThrow",
  );
  const state = resolvedState(
    resolve(hit, roll, concentrationSavingThrowFill(concentration, true)),
  );
  return { state, procedureRef: act.subject.procedureRef };
}

function advanceCaster(state: BattleState) {
  return resolvedState(endTurn({ state, actorId: spellCasterId }));
}

function opening() {
  const session = spellBattle({
    casterClassLevels: [{ className: "wizard", level: 3 }],
    preparedSpells: [
      spellRecord(blindnessDeafnessUnitId),
      spellRecord(acidArrowUnitId),
    ],
    spellSlots: [
      { spellLevel: 1, count: 4 },
      { spellLevel: 2, count: 2 },
    ],
    targetClassLevels: [
      { className: "monk", level: 10 },
      { className: "wizard", level: 1 },
    ],
    targetSpellcasting: {
      spellcastingSource: {
        tag: "classSpellcasting",
        className: "wizard",
        abilityModifier: abilityModifier(3),
      },
      proficiencyBonus: proficiencyBonus(4),
      canCastSpells: true,
      cantrips: [],
      preparedSpells: [spellRecord(expeditiousRetreatUnitId)],
      featurePreparedSpells: [],
      spellAccesses: [],
      spellbookRitualSpellAccesses: [],
      invocationSpellAccesses: [],
      spellSlots: [{ spellLevel: 1, count: 2 }],
    },
    targetConditions: ["frightened"],
    targetHp: 40,
    targetMaxHp: 40,
    targetUnitRefs: [
      {
        unit: unitLibrary.requireUnit("monk_self_restoration"),
        supportProfiles: ["selfRestorationAtTurnEnd"],
      },
    ],
  });
  const deafness = applyDeafness(session);
  const targetTurn = battleRuntimeSessionWithState(
    session,
    advanceCaster(deafness.state),
  );
  const retreat = discoverBattleActs(targetTurn).find((act) => {
    const spell = battleActSpellSlotPresentation(act);
    return (
      act.subject.tag === "bonusActionDashSpell" &&
      act.subject.actorId === spellTargetId &&
      spell?.invocation.slotLevel === 1
    );
  });
  if (retreat?.subject.tag !== "bonusActionDashSpell") {
    throw new Error("Expected the Monk's Expeditious Retreat Dash spell.");
  }
  expect(battleActSpellSlotPresentation(retreat)?.invocation.spellId).toBe(
    expeditiousRetreatUnitId,
  );
  const concentrating = resolvedState(
    resolveBattleSubject({
      state: targetTurn.state,
      subject: retreat.subject,
      fills: [],
    }),
  );

  const end = (...fills: BattleFill[]) =>
    endTurn({ state: concentrating, actorId: spellTargetId, fills });
  const order = requireResultHole(end(), "endTurnOccurrenceOrder");
  const [restoration, repeat] = order.occurrences;
  expect(repeat.kind).toBe("conditionRepeatSave");
  const ordered = {
    kind: "endTurnOccurrenceOrder",
    holeId: order.holeId,
    value: { occurrenceIds: [restoration.occurrenceId, repeat.occurrenceId] },
  } satisfies BattleFill;
  const election = requireResultHole(end(ordered), "selfRestorationChoice");
  const decline = {
    kind: "selfRestorationChoice",
    holeId: election.holeId,
    value: { kind: "decline" },
  } satisfies BattleFill;
  const save = requireResultHole(end(ordered, decline), "savingThrowOutcome");
  const casterTurn = resolvedState(
    end(
      ordered,
      decline,
      savingThrowOutcomeFill(save, [
        { targetId: spellTargetId, succeeded: false, withoutRoll: true },
      ]),
    ),
  );
  const acid = hitWithAcidArrow(
    battleRuntimeSessionWithState(session, casterTurn),
  );
  const state = advanceCaster(acid.state);
  const target = requireCombatant(state, spellTargetId);
  expect(target.hp).toBe(Hp(24));
  expect(target.concentration?.sourceProcedureRef).toBe(
    retreat.subject.procedureRef,
  );
  const liveDamage = target.activeEffects.find(
    (effect) =>
      effect.kind === "spellTurnEndDamage" &&
      effect.sourceProcedureRef === acid.procedureRef,
  );
  const liveRepeat = target.activeEffects.find(
    (effect) =>
      effect.kind === "condition" &&
      effect.end.kind === "endTurnSave" &&
      effect.sourceProcedureRef === deafness.procedureRef &&
      effect.conditions.some((condition) => condition === "deafened"),
  );
  if (liveDamage === undefined || liveRepeat === undefined) {
    throw new Error("Expected the effects of both resolved spell casts.");
  }
  return {
    state,
    damageEffectRef: liveDamage.effectRef,
    damageRef: acid.procedureRef,
    repeatRef: deafness.procedureRef,
    repeatEffectRef: liveRepeat.effectRef,
  };
}

test.each(["damageFirst", "repeatFirst"] as const)(
  "orders real Self-Restoration, a repeat save and compound damage with %s",
  (ordering) => {
    const { state, damageEffectRef, damageRef, repeatRef, repeatEffectRef } =
      opening();
    const fills: BattleFill[] = [];
    const resolve = () => endTurn({ state, actorId: spellTargetId, fills });
    const order = requireResultHole(resolve(), "endTurnOccurrenceOrder");
    expect(order.sourceTurn).toEqual({
      actorId: spellTargetId,
      round: state.initiative.round,
    });
    expect(order.occurrences).toHaveLength(3);
    const [restoration] = order.occurrences;
    const repeat = order.occurrences.find(
      (entry) => entry.kind === "conditionRepeatSave",
    );
    const damage = order.occurrences.find(
      (entry) => entry.kind === "spellTurnEndDamage",
    );
    if (repeat === undefined || damage === undefined)
      throw new Error("Expected both spell occurrences.");
    expect(repeat.occurrenceId).toBe(
      holeId(
        JSON.stringify([
          "conditionRepeatSave",
          spellTargetId,
          state.initiative.round,
          repeatEffectRef,
        ]),
      ),
    );
    const damageFirst = ordering === "damageFirst";
    fills.push({
      kind: "endTurnOccurrenceOrder",
      holeId: order.holeId,
      value: {
        occurrenceIds: damageFirst
          ? [damage.occurrenceId, restoration.occurrenceId, repeat.occurrenceId]
          : [
              repeat.occurrenceId,
              restoration.occurrenceId,
              damage.occurrenceId,
            ],
      },
    });
    const finishDamage = () => {
      const roll = requireResultHole(resolve(), "rolledDice");
      expect(roll).toMatchObject({
        spellTurnEndDamage: {
          sourceProcedureRef: damageRef,
          effectRef: damageEffectRef,
          targetId: spellTargetId,
        },
      });
      fills.push(damageRollFillWithGroups(roll, [[2, 2]]));
      const concentration = requireResultHole(
        resolve(),
        "concentrationSavingThrow",
      );
      expect(concentration).toMatchObject({
        combatantId: spellTargetId,
        damageAmount: 4,
        damageOccurrence: {
          kind: "spellTurnEndDamage",
          effectRef: damageEffectRef,
        },
      });
      fills.push(concentrationSavingThrowFill(concentration, false));
    };
    const settleRepeat = () => {
      const save = requireResultHole(resolve(), "savingThrowOutcome");
      expect(save.holeId).toBe(repeat.occurrenceId);
      expect(save).toMatchObject({
        conditionEndTurnSave: {
          conditions: ["deafened"],
          sourceProcedureRef: repeatRef,
        },
      });
      fills.push(
        savingThrowOutcomeFill(save, [
          { targetId: spellTargetId, succeeded: true, withoutRoll: true },
        ]),
      );
    };
    if (damageFirst) finishDamage();
    else settleRepeat();
    const election = requireResultHole(resolve(), "selfRestorationChoice");
    expect(election.conditions).toEqual(["frightened"]);
    fills.push({
      kind: "selfRestorationChoice",
      holeId: election.holeId,
      value: {
        kind: "remove",
        condition: "frightened",
      },
    });
    if (damageFirst) settleRepeat();
    else finishDamage();
    const result = resolvedState(resolve());
    const target = requireCombatant(result, spellTargetId);
    expect(target.hp).toBe(Hp(20));
    expect(target.concentration).toBeNull();
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, target),
        "frightened",
      ),
    ).toBe(false);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, target),
        "deafened",
      ),
    ).toBe(false);
    expect(target.activeEffects).toEqual([]);
    expect(currentActing(result.initiative)).toBe(spellCasterId);
    expect(result.initiative.round).toBe(
      Round(Number(state.initiative.round) + 1),
    );
  },
);

test("orders Sleep's failed repeat save before Self-Restoration removes Poisoned", () => {
  const session = spellBattle({
    preparedSpells: [spellRecord(sleepUnitId)],
    spellSlots: [{ spellLevel: 1, count: 1 }],
    targetClassLevels: [{ className: "monk", level: 10 }],
    targetConditions: ["poisoned"],
    targetUnitRefs: [
      {
        unit: unitLibrary.requireUnit("monk_self_restoration"),
        supportProfiles: ["selfRestorationAtTurnEnd"],
      },
    ],
  });
  const cast = spellAct({ session, spellId: sleepUnitId, slotLevel: 1 });
  const failedSave = [
    { targetId: spellTargetId, succeeded: false, withoutRoll: true },
  ] as const;
  const initialSave = requireResultHole(
    resolveBattleSubject({
      state: session.state,
      subject: cast.subject,
      fills: [],
    }),
    "savingThrowOutcome",
  );
  const slept = resolvedState(
    resolveBattleSubject({
      state: session.state,
      subject: cast.subject,
      fills: [savingThrowOutcomeFill(initialSave, failedSave)],
    }),
  );
  const state = advanceCaster(slept);
  const effects = requireCombatant(state, spellTargetId).activeEffects;
  const sleepIndex = effects.findIndex(
    (effect) =>
      effect.kind === "condition" &&
      effect.sourceProcedureRef === cast.subject.procedureRef,
  );
  const pending = effects[sleepIndex];
  if (pending === undefined)
    throw new Error("Expected a pending Sleep effect.");
  const fills: BattleFill[] = [];
  const resolve = () => endTurn({ state, actorId: spellTargetId, fills });
  const order = requireResultHole(resolve(), "endTurnOccurrenceOrder");
  const sleep = order.occurrences.find(
    (option) => option.kind === "stagedConditionRepeatSave",
  );
  const restoration = order.occurrences.find(
    (option) => option.kind === "selfRestoration",
  );
  if (sleep === undefined || restoration === undefined)
    throw new Error("Expected Sleep and Self-Restoration.");
  fills.push({
    kind: "endTurnOccurrenceOrder",
    holeId: order.holeId,
    value: { occurrenceIds: [sleep.occurrenceId, restoration.occurrenceId] },
  });
  const repeat = requireResultHole(resolve(), "savingThrowOutcome");
  expect(repeat.holeId).toBe(sleep.occurrenceId);
  fills.push(savingThrowOutcomeFill(repeat, failedSave));
  const choice = requireResultHole(resolve(), "selfRestorationChoice");
  expect(choice.conditions).toEqual(["poisoned"]);
  fills.push({
    kind: "selfRestorationChoice",
    holeId: choice.holeId,
    value: { kind: "remove", condition: "poisoned" },
  });
  const finished = resolvedState(resolve());
  const monk = requireCombatant(finished, spellTargetId);
  expect(monk.activeEffects[sleepIndex]).toMatchObject({
    effectRef: pending.effectRef,
    conditions: ["unconscious"],
    end: { kind: "shake", followUpSave: null },
  });
  const conditions = combatantConditions(BATTLE_WITHOUT_AURAS, monk);
  expect(hasCondition(conditions, "unconscious")).toBe(true);
  expect(hasCondition(conditions, "prone")).toBe(true);
  expect(hasCondition(conditions, "poisoned")).toBe(false);
  expect(currentActing(finished.initiative)).toBe(spellCasterId);
  expect(finished.initiative.round).toBe(
    Round(Number(state.initiative.round) + 1),
  );
});

// ASSUMPTIONS.md A73: a dead creature "makes no rolls, saves, or choices".
test.each([
  ["a Monk that the acid kills chooses and saves nothing more", 7, "resolved"],
  ["control: a Monk that the acid drops still does", 40, "needsHoles"],
] as const)("%s", (_name, maxHp, expected) => {
  const { state, damageEffectRef } = opening();
  const monk = requireCombatant(state, spellTargetId);
  if (monk.positiveHpUnconscious !== null)
    throw new Error("Expected a conscious Monk.");
  const acid = monk.activeEffects.find(
    ({ effectRef }) => effectRef === damageEffectRef,
  );
  if (acid?.kind !== "spellTurnEndDamage")
    throw new Error("Expected the acid on the Monk.");
  const frail = {
    ...state,
    combatants: new Map(state.combatants).set(spellTargetId, {
      ...monk,
      hp: Hp(1),
      maxHp: Hp(maxHp),
      // Another arrow's acid, due at the same turn's end.
      activeEffects: [
        ...monk.activeEffects,
        { ...acid, effectRef: battleEffectExecutionRefForTest("second-acid") },
      ],
    }),
  };
  const fills: BattleFill[] = [];
  const resolve = () =>
    endTurn({ state: frail, actorId: spellTargetId, fills });
  const order = requireResultHole(resolve(), "endTurnOccurrenceOrder");
  const [damage, secondDamage] = order.occurrences.filter(
    ({ kind }) => kind === "spellTurnEndDamage",
  );
  const repeat = order.occurrences.find(
    ({ kind }) => kind === "conditionRepeatSave",
  );
  if (
    damage === undefined ||
    secondDamage === undefined ||
    repeat === undefined
  )
    throw new Error("Expected both acids and the repeated save.");
  const [restoration] = order.occurrences;
  fills.push({
    kind: "endTurnOccurrenceOrder",
    holeId: order.holeId,
    value: {
      occurrenceIds: [
        damage.occurrenceId,
        secondDamage.occurrenceId,
        restoration.occurrenceId,
        repeat.occurrenceId,
      ],
    },
  });
  // 8 damage is 7 more than the 1 Hit Point left.
  fills.push(
    damageRollFillWithGroups(requireResultHole(resolve(), "rolledDice"), [
      [4, 4],
    ]),
  );
  fills.push(
    concentrationSavingThrowFill(
      requireResultHole(resolve(), "concentrationSavingThrow"),
      true,
    ),
  );

  expect(resolve().tag).toBe(expected);
});
