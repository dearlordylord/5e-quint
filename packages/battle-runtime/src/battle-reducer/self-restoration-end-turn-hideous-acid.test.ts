import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./combatant-conditions.ts";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { currentActing } from "@dnd/shared-algebras/initiative-algebra";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { Hp } from "@dnd/shared/types";
import { Result } from "effect";
import { expect, test } from "vitest";
import { battleRuntimeSessionWithState } from "../battle-runtime-context.ts";
import { wizardSpellcasting } from "../battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleResolutionResult,
} from "../battle-state-execution.ts";
import {
  battleId,
  combatantId,
  endTurn,
  resolveBattleSubject,
  startBattle,
} from "../index.ts";
import {
  acidArrowUnitId,
  saveGatedConditionWithRepeatUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
} from "../unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  characterCreature,
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "../unit-profile-admission-creature-fixture.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
  spellTargetListFill,
} from "../unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "../unit-profile-admission-spell-record.test-support.ts";

const laughterCasterId = combatantId("laugher");

function resolved(result: BattleResolutionResult) {
  if (result.tag !== "resolved")
    throw new Error(`Expected resolution, got ${result.tag}.`);
  return result.state;
}

function opening() {
  const started = startBattle({
    battleId: battleId("hideous-laughter-delayed-acid"),
    combatants: [
      characterCreature({
        combatantId: spellCasterId,
        displayName: "Acid Arrow wizard",
        initiative: 20,
        classLevels: [{ className: "wizard", level: 3 }],
        spellcasting: wizardSpellcasting({
          preparedSpells: [spellRecord(acidArrowUnitId)],
          spellSlots: [
            { spellLevel: 1, count: 4 },
            { spellLevel: 2, count: 2 },
          ],
        }),
      }),
      characterCreature({
        combatantId: laughterCasterId,
        displayName: "Hideous Laughter wizard",
        initiative: 15,
        spellcasting: wizardSpellcasting({
          preparedSpells: [spellRecord(saveGatedConditionWithRepeatUnitId)],
          spellSlots: [{ spellLevel: 1, count: 2 }],
        }),
      }),
      characterCreature({
        combatantId: spellTargetId,
        displayName: "Monk",
        initiative: 10,
        classLevels: [{ className: "monk", level: 10 }],
        currentHp: 40,
        maxHp: 40,
        conditions: ["frightened"],
        characterUnitRefs: [
          {
            unit: unitLibrary.requireUnit("monk_self_restoration"),
            supportProfiles: ["selfRestorationAtTurnEnd"],
          },
        ],
      }),
    ],
  });
  if (Result.isFailure(started))
    throw new Error("Expected all three combatants to be admitted.");
  const session = started.success;
  const acid = spellAct({ session, spellId: acidArrowUnitId, slotLevel: 2 });
  expect(acid.subject.actorId).toBe(spellCasterId);
  const acidTarget = spellTargetFill(
    requireHole(acid.initialHoles, "targetChoice"),
    acidArrowUnitId,
    spellCasterId,
    spellTargetId,
  );
  const resolveAcid = (...fills: BattleFill[]) =>
    resolveBattleSubject({
      state: session.state,
      subject: acid.subject,
      fills: [acidTarget, ...fills],
    });
  const attack = requireResultHole(resolveAcid(), "attackRoll");
  const naturalD20 = 15;
  const hit = attackRollFill(attack, {
    total: naturalD20 + Number(attack.attackBonus),
    naturalD20,
  });
  const initialDamage = requireResultHole(resolveAcid(hit), "rolledDice");
  const acidState = resolved(
    resolveAcid(hit, damageRollFillWithGroups(initialDamage, [[4, 4, 4, 4]])),
  );
  const laughterTurn = resolved(
    endTurn({ state: acidState, actorId: spellCasterId }),
  );
  const laughter = spellAct({
    session: battleRuntimeSessionWithState(session, laughterTurn),
    spellId: saveGatedConditionWithRepeatUnitId,
    slotLevel: 1,
  });
  expect(laughter.subject.actorId).toBe(laughterCasterId);
  const laughterTarget = spellTargetListFill(
    requireHole(laughter.initialHoles, "spellTargetList"),
    laughterCasterId,
    saveGatedConditionWithRepeatUnitId,
    [spellTargetId],
  );
  const resolveLaughter = (...fills: BattleFill[]) =>
    resolveBattleSubject({
      state: laughterTurn,
      subject: laughter.subject,
      fills: [laughterTarget, ...fills],
    });
  const initialSave = requireResultHole(
    resolveLaughter(),
    "savingThrowOutcome",
  );
  const laughed = resolved(resolveLaughter(answer(initialSave, false)));
  const state = resolved(
    endTurn({ state: laughed, actorId: laughterCasterId }),
  );
  const monk = requireCombatant(state, spellTargetId);
  expect(monk.hp).toBe(Hp(24));
  expect(
    hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, monk), "prone"),
  ).toBe(true);
  expect(
    hasCondition(
      combatantConditions(BATTLE_WITHOUT_AURAS, monk),
      "incapacitated",
    ),
  ).toBe(true);
  expect(
    requireCombatant(state, laughterCasterId).concentration?.sourceProcedureRef,
  ).toBe(laughter.subject.procedureRef);
  const delayedAcid = monk.activeEffects.find(
    (effect) =>
      effect.kind === "spellTurnEndDamage" &&
      effect.sourceProcedureRef === acid.subject.procedureRef,
  );
  const repeat = monk.activeEffects.find(
    (effect) =>
      effect.kind === "condition" &&
      effect.end.kind === "endTurnSave" &&
      effect.end.damageSave !== null &&
      effect.sourceProcedureRef === laughter.subject.procedureRef,
  );
  if (
    delayedAcid?.kind !== "spellTurnEndDamage" ||
    repeat?.kind !== "condition"
  ) {
    throw new Error("Expected one occurrence from each resolved cast.");
  }
  return { state, delayedAcid, repeat };
}

function answer(
  hole: Parameters<typeof savingThrowOutcomeFill>[0],
  succeeded: boolean,
) {
  return savingThrowOutcomeFill(hole, [
    { targetId: spellTargetId, succeeded, withoutRoll: true },
  ]);
}

test.each(["damageFirst", "repeatFirst"] as const)(
  "settles Hideous Laughter, delayed Acid Arrow and Self-Restoration with %s",
  (order) => {
    const { state, delayedAcid, repeat } = opening();
    const fills: BattleFill[] = [];
    const finish = () => endTurn({ state, actorId: spellTargetId, fills });
    const ordering = requireResultHole(finish(), "endTurnOccurrenceOrder");
    expect(ordering.sourceTurn).toEqual({
      actorId: spellTargetId,
      round: state.initiative.round,
    });
    expect(ordering.occurrences).toHaveLength(3);
    const restoration = ordering.occurrences.find(
      (option) => option.kind === "selfRestoration",
    );
    const damage = ordering.occurrences.find(
      (option) => option.kind === "spellTurnEndDamage",
    );
    const save = ordering.occurrences.find(
      (option) => option.kind === "conditionRepeatSave",
    );
    if (
      restoration === undefined ||
      damage === undefined ||
      save === undefined
    ) {
      throw new Error("Expected the three exact outgoing occurrences.");
    }
    expect(save.occurrenceId).toBe(
      holeId(
        JSON.stringify([
          save.kind,
          spellTargetId,
          state.initiative.round,
          repeat.effectRef,
        ]),
      ),
    );
    const damageFirst = order === "damageFirst";
    fills.push({
      kind: "endTurnOccurrenceOrder",
      holeId: ordering.holeId,
      value: {
        occurrenceIds: damageFirst
          ? [damage.occurrenceId, restoration.occurrenceId, save.occurrenceId]
          : [save.occurrenceId, restoration.occurrenceId, damage.occurrenceId],
      },
    });

    const settleDamage = () => {
      const roll = requireResultHole(finish(), "rolledDice");
      expect(roll).toMatchObject({
        spellTurnEndDamage: {
          sourceProcedureRef: delayedAcid.sourceProcedureRef,
          effectRef: delayedAcid.effectRef,
          targetId: spellTargetId,
        },
      });
      fills.push(damageRollFillWithGroups(roll, [[2, 2]]));
    };
    const settleLaughter = (trigger: "damage" | "endTurn") => {
      const result = finish();
      const saveHole = requireResultHole(result, "savingThrowOutcome");
      if (trigger === "endTurn") {
        expect(result.routeEvents).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              kind: "discoverBattleActs",
              subject: "repeatSaveConditionEffect",
              owner: "battleTurnBoundary",
            }),
          ]),
        );
      }
      expect(saveHole).toMatchObject({
        ...(trigger === "damage"
          ? {
              saveGatedConditionRepeatSave: {
                effectRef: repeat.effectRef,
                sourceProcedureRef: repeat.sourceProcedureRef,
                sourceCombatantId: laughterCasterId,
                targetId: spellTargetId,
              },
            }
          : {
              conditionEndTurnSave: {
                conditions: ["prone", "incapacitated"],
                sourceProcedureRef: repeat.sourceProcedureRef,
                sourceCombatantId: laughterCasterId,
                targetId: spellTargetId,
              },
            }),
        targetRollModes:
          trigger === "damage"
            ? [{ targetId: spellTargetId, rollMode: "advantage" }]
            : [],
      });
      if (trigger === "damage") {
        expect(saveHole.holeId).not.toBe(save.occurrenceId);
        expect(saveHole).toMatchObject({
          damageOccurrence: {
            kind: "spellTurnEndDamage",
            effectRef: delayedAcid.effectRef,
          },
        });
      } else expect(saveHole.holeId).toBe(save.occurrenceId);
      fills.push(answer(saveHole, true));
    };

    if (damageFirst) {
      settleDamage();
      settleLaughter("damage");
    } else {
      settleLaughter("endTurn");
    }
    const electionResult = finish();
    const election = requireResultHole(electionResult, "selfRestorationChoice");
    if (!damageFirst) {
      expect(electionResult.routeEvents ?? []).not.toEqual(
        expect.arrayContaining([
          expect.objectContaining({ subject: "repeatSaveConditionEffect" }),
        ]),
      );
    }
    expect(election.conditions).toEqual(["frightened"]);
    fills.push({
      kind: "selfRestorationChoice",
      holeId: election.holeId,
      value: { kind: "remove", condition: "frightened" },
    });
    if (!damageFirst) settleDamage();

    const terminal = finish();
    if (!damageFirst) {
      const repeatRoutes = (terminal.routeEvents ?? []).filter(
        (route) =>
          "subject" in route && route.subject === "repeatSaveConditionEffect",
      );
      expect(repeatRoutes).toHaveLength(3);
      expect(repeatRoutes).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            kind: "resolveBattleSubject",
            owner: "battleConditionLifecycle",
            fill: "savingThrowOutcome",
          }),
          expect.objectContaining({ owner: "battleActiveEffect" }),
          expect.objectContaining({ owner: "battleConcentration" }),
        ]),
      );
    }
    const stateAfter = resolved(terminal);
    const monk = requireCombatant(stateAfter, spellTargetId);
    expect(monk.hp).toBe(Hp(20));
    expect(monk.activeEffects).toEqual([]);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, monk),
        "frightened",
      ),
    ).toBe(false);
    expect(
      hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, monk), "prone"),
    ).toBe(false);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, monk),
        "incapacitated",
      ),
    ).toBe(false);
    expect(
      requireCombatant(stateAfter, laughterCasterId).concentration,
    ).toBeNull();
    expect(currentActing(stateAfter.initiative)).toBe(spellCasterId);
    expect(Number(stateAfter.initiative.round)).toBe(
      Number(state.initiative.round) + 1,
    );
  },
);

// GH-1568: each wrong answer at a Self-Restoration End Turn is refused with
// its reason, as at any other End Turn, and the question stays open.
test("refuses a wrong order, die, save and choice with their reasons", () => {
  const { state } = opening();
  const end = (...fills: BattleFill[]) =>
    endTurn({ state, actorId: spellTargetId, fills });
  const ordering = requireResultHole(end(), "endTurnOccurrenceOrder");
  const ids = ordering.occurrences.map(({ occurrenceId }) => occurrenceId);
  const damage = ordering.occurrences.find(
    ({ kind }) => kind === "spellTurnEndDamage",
  );
  if (damage === undefined)
    throw new Error("Expected the delayed acid among the effects.");
  const others = ordering.occurrences.filter((option) => option !== damage);
  const order = (occurrenceIds: typeof ids): BattleFill => {
    const [first, second, ...rest] = occurrenceIds;
    if (first === undefined || second === undefined)
      throw new Error("An order names at least two effects.");
    return {
      kind: "endTurnOccurrenceOrder",
      holeId: ordering.holeId,
      value: { occurrenceIds: [first, second, ...rest] },
    };
  };
  const refused = (result: BattleResolutionResult, message: string) => {
    expect(result).toMatchObject({ tag: "invalid", message });
  };
  const ORDER =
    "The order of the effects that end with the turn must name each of them once.";
  refused(end(order(ids.slice(1))), ORDER);
  refused(end(order([...ids, damage.occurrenceId])), ORDER);

  const damageFirst = order([
    damage.occurrenceId,
    ...others.map(({ occurrenceId }) => occurrenceId),
  ]);
  const roll = requireResultHole(end(damageFirst), "rolledDice");
  refused(
    end(damageFirst, damageRollFillWithGroups(roll, [[9, 9]])),
    "filled die roll 9 is outside d4",
  );
  refused(
    end(damageFirst, damageRollFillWithGroups(roll, [[2]])),
    "filled dice count does not match current phase",
  );
  const rolled = damageRollFillWithGroups(roll, [[2, 2]]);
  const save = requireResultHole(
    end(damageFirst, rolled),
    "savingThrowOutcome",
  );
  const wrongSave = savingThrowOutcomeFill(save, [
    { targetId: laughterCasterId, succeeded: true, withoutRoll: true },
  ]);
  expect(end(damageFirst, rolled, wrongSave)).toMatchObject({
    tag: "invalid",
    message:
      "save-gated condition repeat Saving Throw outcome must match the affected target exactly once.",
  });
  const saved = answer(save, true);
  const choice = requireResultHole(
    end(damageFirst, rolled, saved),
    "selfRestorationChoice",
  );
  refused(
    end(damageFirst, rolled, saved, {
      kind: "selfRestorationChoice",
      holeId: choice.holeId,
      value: { kind: "remove", condition: "charmed" },
    }),
    "Self-Restoration can end only Frightened now.",
  );
  // The question is still open, and the right answer ends the turn.
  expect(
    requireResultHole(end(damageFirst, rolled, saved), "selfRestorationChoice")
      .holeId,
  ).toBe(choice.holeId);
  const ended = resolved(
    end(damageFirst, rolled, saved, {
      kind: "selfRestorationChoice",
      holeId: choice.holeId,
      value: { kind: "decline" },
    }),
  );
  expect(currentActing(ended.initiative)).toBe(spellCasterId);
});
