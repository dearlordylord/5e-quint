// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.SELF_RESTORATION_END_TURN
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.self-restoration-end-turn
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./combatant-conditions.ts";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { Round, classLevel, difficultyClass } from "@dnd/shared/types";
import { expect, test } from "vitest";
import type { BattleFill, BattleState } from "../battle-state-execution.ts";
import {
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectOccurrencesForTest,
  characterSeed,
  fighterId,
  goblinId,
  startBattleRight,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  unitLibrary,
} from "../battle-runtime.test-support.ts";
import { characterUnitProcedureBindings } from "../character-execution-queries.ts";
import { battleId } from "../identity.ts";
import { requireResultHole } from "../unit-profile-admission-creature-fixture.test-support.ts";
import { savingThrowOutcomeFill } from "../unit-profile-admission-spell-fill.test-support.ts";
import { endTurn } from "../index.ts";

function opening(input: {
  readonly withProcedure: boolean;
  readonly save: "spell" | "feature" | "none";
}) {
  const state = startBattleRight({
    battleId: battleId("seeded-self-restoration"),
    combatants: [
      characterSeed({
        initiative: 5,
        classLevels: [{ className: "monk", level: classLevel(10) }],
        conditions:
          input.save !== "none" ? ["charmed"] : ["charmed", "poisoned"],
        characterUnitRefs: input.withProcedure
          ? [
              supportedBattleUnitRef(
                unitLibrary.requireUnit("monk_self_restoration"),
              ),
            ]
          : [],
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
  const outgoing = endTurn({ state, actorId: goblinId });
  if (outgoing.tag !== "resolved")
    throw new Error("Expected the character's turn.");
  if (input.save === "none") return outgoing.state;

  return battleStateWithAllocatedEffectOccurrencesForTest({
    state: outgoing.state,
    occurrences: [
      {
        kind: "activeEffect",
        ownerId: fighterId,
        effect: {
          kind: "condition",
          conditions: ["poisoned"],
          turnRestriction: null,
          turnStartDamage: null,
          speed: null,
          end: {
            kind: "endTurnSave",
            damageSave: null,
            heightenedSpellTargetDisadvantage: null,
            save: {
              ability: "con",
              dc:
                input.save === "feature"
                  ? { kind: "fixed", dc: difficultyClass(13) }
                  : { kind: "caster_spell_save_dc" },
            },
          },
          sourceProcedureRef: battleProcedureExecutionRefForTest(
            `synthetic-poison-${input.save}`,
          ),
          sourceCombatantId: goblinId,
          expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
        },
      },
    ],
  }).state;
}

function resolve(state: BattleState, ...fills: BattleFill[]) {
  return endTurn({ state, actorId: fighterId, fills });
}

test.each(["spell", "feature"] as const)(
  "orders Self-Restoration and the outgoing %s condition save",
  (save) => {
    const state = opening({ withProcedure: true, save });
    const order = requireResultHole(resolve(state), "endTurnOccurrenceOrder");
    expect(order.sourceTurn).toEqual({ actorId: fighterId, round: Round(1) });
    const [restoration, repeatSave] = order.occurrences;
    const saveFirst = {
      kind: "endTurnOccurrenceOrder",
      holeId: order.holeId,
      value: {
        occurrenceIds: [repeatSave.occurrenceId, restoration.occurrenceId],
      },
    } satisfies BattleFill;
    const removeFirst = {
      ...saveFirst,
      value: {
        occurrenceIds: [restoration.occurrenceId, repeatSave.occurrenceId],
      },
    } satisfies BattleFill;

    const saving = requireResultHole(
      resolve(state, saveFirst),
      "savingThrowOutcome",
    );
    expect(saving).toMatchObject({
      conditionEndTurnSave: {
        sourceCombatantId: goblinId,
        conditions: ["poisoned"],
      },
    });
    const passed = savingThrowOutcomeFill(saving, [
      {
        targetId: fighterId,
        succeeded: true,
        withoutRoll: true,
      },
    ]);
    const afterSave = requireResultHole(
      resolve(state, saveFirst, passed),
      "selfRestorationChoice",
    );
    expect(afterSave.conditions).toEqual(["charmed"]);
    const decline = {
      kind: "selfRestorationChoice",
      holeId: afterSave.holeId,
      value: { kind: "decline" },
    } satisfies BattleFill;
    expect(resolve(state, saveFirst, decline).tag).toBe("invalid");
    expect(resolve(state, saveFirst, passed, decline, decline).tag).toBe(
      "invalid",
    );

    const beforeSave = requireResultHole(
      resolve(state, removeFirst),
      "selfRestorationChoice",
    );
    expect(beforeSave.conditions).toEqual(["charmed", "poisoned"]);
    const remove = {
      kind: "selfRestorationChoice",
      holeId: beforeSave.holeId,
      value: { kind: "remove", condition: "poisoned" },
    } satisfies BattleFill;
    expect(resolve(state, saveFirst, passed, remove).tag).toBe("invalid");
    expect(
      requireResultHole(
        resolve(state, removeFirst, decline),
        "savingThrowOutcome",
      ).holeId,
    ).toBe(saving.holeId);

    for (const settled of [
      resolve(state, saveFirst, passed, decline),
      resolve(state, removeFirst, remove),
    ]) {
      if (settled.tag !== "resolved")
        throw new Error("Expected End Turn to settle.");
      expect(settled.state.initiative.round).toBe(Round(2));
      const actor = settled.state.combatants.get(fighterId);
      if (actor === undefined) throw new Error("Expected the outgoing actor.");
      expect(
        hasCondition(
          combatantConditions(BATTLE_WITHOUT_AURAS, actor),
          "poisoned",
        ),
      ).toBe(false);
      expect(
        hasCondition(
          combatantConditions(BATTLE_WITHOUT_AURAS, actor),
          "charmed",
        ),
      ).toBe(true);
      expect(actor.activeEffects).toEqual([]);
    }
  },
);

test("admits the installed Self-Restoration Unit into an ordinary End Turn choice", () => {
  const ordinary = opening({ withProcedure: false, save: "none" });
  expect(resolve(ordinary).tag).toBe("resolved");
  expect(
    requireResultHole(
      resolve(opening({ withProcedure: false, save: "spell" })),
      "savingThrowOutcome",
    ).kind,
  ).toBe("savingThrowOutcome");
  const alone = opening({ withProcedure: true, save: "none" });
  const choice = requireResultHole(resolve(alone), "selfRestorationChoice");
  const origin = alone.combatants.get(fighterId)?.origin;
  if (origin?.kind !== "character") {
    throw new Error("Expected the Monk's Battle execution.");
  }
  expect(characterUnitProcedureBindings(origin.execution)).toContainEqual({
    procedureRef: choice.sourceProcedureRef,
    procedure: {
      kind: "unitSupportProfile",
      source: { kind: "intrinsic" },
      execution: "selfRestorationAtTurnEnd",
    },
  });
  expect(choice.conditions).toEqual(["charmed", "poisoned"]);
  const declined = resolve(alone, {
    kind: "selfRestorationChoice",
    holeId: choice.holeId,
    value: { kind: "decline" },
  });
  if (declined.tag !== "resolved")
    throw new Error("Expected End Turn to settle.");
  const after = declined.state.combatants.get(fighterId);
  const before = alone.combatants.get(fighterId);
  if (after === undefined || before === undefined) {
    throw new Error("Expected the Monk before and after End Turn.");
  }
  expect(combatantConditions(BATTLE_WITHOUT_AURAS, after)).toEqual(
    combatantConditions(BATTLE_WITHOUT_AURAS, before),
  );
});
