import { combatantId } from "./identity.ts";
import { wizardSpellcasting } from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L4-PHANTASMAL-KILLER phantasmal_killer
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-end-turn-save-or-damage-again
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.END_TURN_SAVE_OR_DAMAGE_AGAIN
import { Hp } from "@dnd/shared/types";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { SpellRecord } from "@dnd/surface/surface/types";
import { describe, expect, test } from "vitest";
import phantasmalKillerInput from "../../surface/content/phantasmal_killer.json";
import { attackRollModeForTest } from "./attack-roll-spatial.test-support.ts";
import { collectedAbilityCheckRollMode } from "./battle-reducer/ability-check-roll-mode-collector.ts";
import { breakBattleConcentration } from "./battle-reducer/damage-apply.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowTargetModifiers,
} from "./battle-reducer/saving-throw-modifier-collector.ts";
import { tickDurationEffects } from "./battle-reducer/turn-boundary-lifecycle.ts";
import {
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest,
  battleProcedureExecutionRefForTest,
  battleResolutionHolesForTest,
  concentrationSavingThrowFill,
  requireOrdinaryFrontier,
} from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleResolutionResult,
  BattleRuntimeSession,
  BattleState,
} from "./index.ts";
import {
  damageRollFillWithGroups,
  elapsedTimeTicks,
  endTurn,
  inspectRegisteredSpellMechanicsForTest,
  phantasmalKillerUnitId,
  requireCombatant,
  requireHole,
  requireResultHole,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  spellAct,
  spellBattle,
  spellCasterId,
  spellHoleInvocation,
  spellRecord,
  spellTargetFill,
  spellTargetId,
  unitLibrary,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission.test-support.ts";
import {
  requireSpellDamageReductionHole,
  withResistanceEffect,
} from "./unit-profile-admission-spell-fill.test-support.ts";

const EFFECT_KIND = "attackAndAbilityCheckRollModeEndTurnSave";
const DIE_ROLL = 5;

type SlotLevel = 4 | 6;

function battle(
  input: Omit<Parameters<typeof spellBattle>[0], "preparedSpells"> & {
    readonly slotLevel?: SlotLevel;
  } = {},
) {
  const { slotLevel = 4, ...rest } = input;
  return spellBattle({
    preparedSpells: [spellRecord(phantasmalKillerUnitId)],
    spellSlots: [{ spellLevel: slotLevel, count: 1 }],
    targetHp: 100,
    targetMaxHp: 100,
    ...rest,
  });
}

function resolved(result: BattleResolutionResult): BattleState {
  if (result.tag !== "resolved") {
    throw new Error(
      result.tag === "invalid"
        ? result.message
        : `Expected resolution, got ${result.tag}.`,
    );
  }
  return result.state;
}

function saveFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  succeeded: boolean,
) {
  return savingThrowOutcomeFill(hole, [
    { targetId: spellTargetId, succeeded, withoutRoll: true },
  ]);
}

function damageFill(
  hole: Extract<BattleHole, { readonly kind: "rolledDice" }>,
  dice: number,
) {
  return damageRollFillWithGroups(hole, [
    Array.from({ length: dice }, () => DIE_ROLL),
  ]);
}

function beginCast(session: BattleRuntimeSession, slotLevel: SlotLevel = 4) {
  const act = spellAct({
    session,
    spellId: phantasmalKillerUnitId,
    slotLevel,
  });
  const targetFill = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    phantasmalKillerUnitId,
    spellCasterId,
    spellTargetId,
  );
  const resolve = (...fills: readonly BattleFill[]) =>
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targetFill, ...fills],
    });
  return { act, resolve };
}

function cast(
  session: BattleRuntimeSession,
  succeeded: boolean,
  slotLevel: SlotLevel = 4,
) {
  const { act, resolve } = beginCast(session, slotLevel);
  const save = saveFill(
    requireResultHole(resolve(), "savingThrowOutcome"),
    succeeded,
  );
  const damage = requireResultHole(resolve(save), "rolledDice");
  return {
    act,
    state: resolved(resolve(save, damageFill(damage, slotLevel))),
  };
}

function targetTurnAfterFailedCast(
  session: BattleRuntimeSession = battle(),
  slotLevel: SlotLevel = 4,
) {
  const { act, state } = cast(session, false, slotLevel);
  return {
    act,
    state: resolved(endTurn({ state, actorId: spellCasterId })),
  };
}

function endTargetTurn(state: BattleState, ...fills: readonly BattleFill[]) {
  return endTurn({ state, actorId: spellTargetId, fills });
}

function hasEffect(state: BattleState): boolean {
  return requireCombatant(state, spellTargetId).activeEffects.some(
    ({ kind }) => kind === EFFECT_KIND,
  );
}

function rollModes(state: BattleState) {
  return {
    abilityCheck: collectedAbilityCheckRollMode(state, spellTargetId, "cha"),
    attack: attackRollModeForTest(
      state,
      spellTargetId,
      requireCombatant(state, spellCasterId),
      zeroAbilityWeaponAttack("weapon_longsword"),
      [],
    ),
    savingThrows: savingThrowTargetModifiers(
      state,
      { ability: "wis", against: AGAINST_NONMAGICAL_EFFECT },
      "everyCombatant",
    ).targetRollModes.filter(({ targetId }) => targetId === spellTargetId),
  };
}

describe("Phantasmal Killer casting", () => {
  test("targets one creature with a Wisdom save against slot-scaled Psychic damage", () => {
    const session = battle({ slotLevel: 6 });
    const { act, resolve } = beginCast(session, 6);

    expect(act.initialHoles).toEqual([
      expect.objectContaining({ kind: "targetChoice" }),
    ]);
    const save = requireResultHole(resolve(), "savingThrowOutcome");
    expect(save).toMatchObject({ ability: "wis" });
    expect(spellHoleInvocation(session, [save])).toMatchObject({
      procedure: "saveGatedDamage",
      targeting: { kind: "singleCombatant" },
      damage: { expr: { dice: 6, dieSize: 10 }, damageType: "psychic" },
      successDamage: "half",
      rangeFeet: 120,
      failedSavePostDamageRiders: [
        {
          kind: EFFECT_KIND,
          mode: "disadvantage",
          durationTicks: elapsedTimeTicks(10),
        },
      ],
    });
  });

  test("a failed save deals the damage and gives Disadvantage on attack rolls and ability checks", () => {
    const { act, state } = cast(battle(), false);

    expect(requireCombatant(state, spellTargetId).hp).toBe(Hp(80));
    expect(rollModes(state)).toEqual({
      abilityCheck: "disadvantage",
      attack: "disadvantage",
      savingThrows: [],
    });
    expect(requireCombatant(state, spellTargetId).activeEffects).toEqual([
      expect.objectContaining({
        kind: EFFECT_KIND,
        sourceCombatantId: spellCasterId,
        sourceProcedureRef: act.subject.procedureRef,
        damage: { expr: { dice: 4, dieSize: 10 }, damageType: "psychic" },
        expiresAt: {
          kind: "concentration",
          combatantId: spellCasterId,
          durationTicks: elapsedTimeTicks(10),
        },
      }),
    ]);
    expect(requireCombatant(state, spellCasterId)).toMatchObject({
      concentration: { sourceProcedureRef: act.subject.procedureRef },
      activeEffects: [],
    });
  });

  test("a successful save deals half the damage and the spell ends", () => {
    const { state } = cast(battle(), true);

    expect(requireCombatant(state, spellTargetId)).toMatchObject({
      hp: Hp(90),
      activeEffects: [],
    });
    expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
    const targetTurn = resolved(endTurn({ state, actorId: spellCasterId }));
    expect(endTargetTurn(targetTurn).tag).toBe("resolved");
  });
});

describe("Phantasmal Killer at the end of the target's turn", () => {
  test("a failed save deals the damage again and the spell goes on", () => {
    const { act, state } = targetTurnAfterFailedCast();
    const request = endTargetTurn(state);
    const save = requireResultHole(request, "savingThrowOutcome");
    expect(save).toMatchObject({
      ability: "wis",
      abilityD20TestRollModeEndTurnSave: {
        targetId: spellTargetId,
        affectedAbility: "attackRollsAndAbilityChecks",
      },
    });

    const damageRequest = endTargetTurn(state, saveFill(save, false));
    const damage = requireResultHole(damageRequest, "rolledDice");
    expect(damage).toMatchObject({
      spellTurnEndDamage: {
        targetId: spellTargetId,
        sourceProcedureRef: act.subject.procedureRef,
        damage: { expr: { dice: 4, dieSize: 10 }, damageType: "psychic" },
      },
    });
    for (const result of [request, damageRequest]) {
      if (result.tag !== "needsHoles") throw new Error("Expected holes.");
      assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
        snapshot: result.snapshot,
        subject: requireOrdinaryFrontier(result).replaySubject,
        holes: battleResolutionHolesForTest(result),
      });
    }

    const after = resolved(
      endTargetTurn(state, saveFill(save, false), damageFill(damage, 4)),
    );
    expect(requireCombatant(after, spellTargetId).hp).toBe(Hp(60));
    expect(rollModes(after)).toMatchObject({
      abilityCheck: "disadvantage",
      attack: "disadvantage",
    });
    expect(requireCombatant(after, spellCasterId).concentration).not.toBeNull();

    const nextTargetTurn = resolved(
      endTurn({ state: after, actorId: spellCasterId }),
    );
    expect(
      requireResultHole(endTargetTurn(nextTargetTurn), "savingThrowOutcome"),
    ).toMatchObject({
      abilityD20TestRollModeEndTurnSave: {
        targetId: spellTargetId,
        sourceProcedureRef: act.subject.procedureRef,
      },
    });
  });

  test("a higher-level slot's dice are rolled again too", () => {
    const { state } = targetTurnAfterFailedCast(battle({ slotLevel: 6 }), 6);
    const save = requireResultHole(endTargetTurn(state), "savingThrowOutcome");

    expect(
      requireResultHole(
        endTargetTurn(state, saveFill(save, false)),
        "rolledDice",
      ),
    ).toMatchObject({
      spellTurnEndDamage: { damage: { expr: { dice: 6, dieSize: 10 } } },
    });
  });

  test("a successful save deals nothing and ends the spell with its Concentration", () => {
    const { state } = targetTurnAfterFailedCast();
    const save = requireResultHole(endTargetTurn(state), "savingThrowOutcome");
    const after = resolved(endTargetTurn(state, saveFill(save, true)));

    expect(requireCombatant(after, spellTargetId)).toMatchObject({
      hp: Hp(80),
      activeEffects: [],
    });
    expect(rollModes(after)).toMatchObject({
      abilityCheck: undefined,
      attack: undefined,
    });
    expect(requireCombatant(after, spellCasterId)).toMatchObject({
      concentration: null,
      activeEffects: [],
    });
  });

  test("a save outcome for another creature is refused before any damage is asked", () => {
    const { state } = targetTurnAfterFailedCast();
    const save = requireResultHole(endTargetTurn(state), "savingThrowOutcome");

    expect(
      endTargetTurn(
        state,
        savingThrowOutcomeFill(save, [
          { targetId: spellCasterId, succeeded: false, withoutRoll: true },
        ]),
      ).tag,
    ).toBe("invalid");
  });

  test("a damage roll offered with a successful save is refused", () => {
    const { state } = targetTurnAfterFailedCast();
    const save = requireResultHole(endTargetTurn(state), "savingThrowOutcome");
    const damage = requireResultHole(
      endTargetTurn(state, saveFill(save, false)),
      "rolledDice",
    );

    expect(
      endTargetTurn(state, saveFill(save, true), damageFill(damage, 4)).tag,
    ).toBe("invalid");
  });

  test("the damage again can drop the target to 0 Hit Points", () => {
    const { state } = targetTurnAfterFailedCast(battle({ targetHp: 30 }));
    const save = requireResultHole(endTargetTurn(state), "savingThrowOutcome");
    const damage = requireResultHole(
      endTargetTurn(state, saveFill(save, false)),
      "rolledDice",
    );
    const after = resolved(
      endTargetTurn(state, saveFill(save, false), damageFill(damage, 4)),
    );

    expect(requireCombatant(after, spellTargetId).hp).toBe(Hp(0));
  });
});

describe("Phantasmal Killer's damage at the turn's end with other rules", () => {
  test("a concentrating target saves to keep its Concentration", () => {
    const { state: hit } = targetTurnAfterFailedCast();
    const state: BattleState = {
      ...hit,
      combatants: new Map(hit.combatants).set(spellTargetId, {
        ...requireCombatant(hit, spellTargetId),
        concentration: {
          sourceProcedureRef: battleProcedureExecutionRefForTest(
            "synthetic_target_concentration",
          ),
          effectKind: "spellEffect",
        },
      }),
    };
    const save = saveFill(
      requireResultHole(endTargetTurn(state), "savingThrowOutcome"),
      false,
    );
    const damage = damageFill(
      requireResultHole(endTargetTurn(state, save), "rolledDice"),
      4,
    );
    const concentration = requireResultHole(
      endTargetTurn(state, save, damage),
      "concentrationSavingThrow",
    );
    const after = resolved(
      endTargetTurn(
        state,
        save,
        damage,
        concentrationSavingThrowFill(concentration, false),
      ),
    );

    expect(requireCombatant(after, spellTargetId)).toMatchObject({
      hp: Hp(60),
      concentration: null,
    });
    expect(hasEffect(after)).toBe(true);
  });

  test.each([
    { order: "spellFirst", succeeded: false },
    { order: "spellFirst", succeeded: true },
    { order: "restorationFirst", succeeded: false },
    { order: "restorationFirst", succeeded: true },
  ] as const)(
    "a Monk orders it with Self-Restoration: $order, save succeeded: $succeeded",
    ({ order, succeeded }) => {
      const { state } = targetTurnAfterFailedCast(
        battle({
          targetClassLevels: [{ className: "monk", level: 10 }],
          targetConditions: ["frightened"],
          targetUnitRefs: [
            {
              unit: unitLibrary.requireUnit("monk_self_restoration"),
              supportProfiles: ["selfRestorationAtTurnEnd"],
            },
          ],
        }),
      );
      const fills: BattleFill[] = [];
      const finish = () => endTargetTurn(state, ...fills);
      const ordering = requireResultHole(finish(), "endTurnOccurrenceOrder");
      const occurrence = (
        kind: (typeof ordering.occurrences)[number]["kind"],
      ) => {
        const found = ordering.occurrences.find(
          (option) => option.kind === kind,
        );
        if (found === undefined) throw new Error(`Expected ${kind}.`);
        return found.occurrenceId;
      };
      const spell = occurrence("abilityD20RollModeRepeatSave");
      const restoration = occurrence("selfRestoration");
      fills.push({
        kind: "endTurnOccurrenceOrder",
        holeId: ordering.holeId,
        value: {
          occurrenceIds:
            order === "spellFirst"
              ? [spell, restoration]
              : [restoration, spell],
        },
      });
      const settleSpell = () => {
        fills.push(
          saveFill(
            requireResultHole(finish(), "savingThrowOutcome"),
            succeeded,
          ),
        );
        if (!succeeded) {
          fills.push(damageFill(requireResultHole(finish(), "rolledDice"), 4));
        }
      };
      const settleRestoration = () => {
        const { holeId } = requireResultHole(finish(), "selfRestorationChoice");
        fills.push({
          kind: "selfRestorationChoice",
          holeId,
          value: { kind: "remove", condition: "frightened" },
        });
      };
      const steps =
        order === "spellFirst"
          ? [settleSpell, settleRestoration]
          : [settleRestoration, settleSpell];
      for (const step of steps) step();

      const after = resolved(finish());
      expect(requireCombatant(after, spellTargetId).hp).toBe(
        Hp(succeeded ? 80 : 60),
      );
      expect(hasEffect(after)).toBe(!succeeded);
      expect(
        requireCombatant(after, spellCasterId).concentration === null,
      ).toBe(succeeded);
    },
  );
});

describe("Phantasmal Killer ending", () => {
  test("the caster losing Concentration ends it", () => {
    const { state } = cast(battle(), false);
    const after = breakBattleConcentration(state, spellCasterId);

    expect(hasEffect(after)).toBe(false);
    expect(rollModes(after)).toMatchObject({
      abilityCheck: undefined,
      attack: undefined,
    });
  });

  test("it ends after a minute, with the caster's Concentration", () => {
    const { state } = cast(battle(), false);
    const combatants = Array.from({ length: 9 }).reduce<
      BattleState["combatants"]
    >((current) => tickDurationEffects(current).value, state.combatants);
    expect(hasEffect({ ...state, combatants })).toBe(true);

    const expired = tickDurationEffects(combatants).value;
    expect(expired.get(spellTargetId)?.activeEffects).toEqual([]);
    expect(expired.get(spellCasterId)?.concentration).toBeNull();
  });
});

describe("Phantasmal Killer admission", () => {
  const [phase] = phantasmalKillerInput.mechanics.phases;
  if (phase === undefined) throw new Error("Expected one phase.");
  const { repeatSaves, ...phaseWithoutRepeatSave } = phase;
  const [failedSaveDamage] = phase.onFail.effects;

  function spellWithPhase(changedPhase: object): SpellRecord {
    const unit = decodeUnitRecordSync({
      ...phantasmalKillerInput,
      mechanics: { ...phantasmalKillerInput.mechanics, phases: [changedPhase] },
    });
    if (unit.kind !== "spell") throw new Error("Expected a Spell record.");
    return unit;
  }

  test.each([
    ["no repeat save", phaseWithoutRepeatSave],
    [
      "a repeat save that deals no damage",
      {
        ...phase,
        repeatSaves: [
          { cadence: "end_of_target_turn", onSuccess: "ends_on_target" },
        ],
      },
    ],
    [
      "other damage on the repeat save",
      {
        ...phase,
        repeatSaves: repeatSaves.map((repeatSave) => ({
          ...repeatSave,
          onFailAgain: { ...repeatSave.onFailAgain, damageType: "fire" },
        })),
      },
    ],
    [
      "Disadvantage on attack rolls alone",
      {
        ...phase,
        onFail: {
          ...phase.onFail,
          effects: [
            failedSaveDamage,
            {
              kind: "modify_roll_advantage",
              mode: "disadvantage",
              on: ["attack_roll"],
            },
          ],
        },
      },
    ],
  ])("refuses a record with %s", (_, changedPhase) => {
    const inspection = inspectRegisteredSpellMechanicsForTest(
      spellWithPhase(changedPhase),
    );

    expect(inspection.tag).toBe("rejected");
    if (inspection.tag !== "rejected") return;
    expect(inspection.issues).toContainEqual(
      expect.objectContaining({
        procedure: "saveGatedDamage",
        failedFact: "failedSaveEffect",
      }),
    );
  });
});

test.each([
  { first: 4, second: 4, winner: "second" },
  { first: 4, second: 6, winner: "second" },
  { first: 6, second: 4, winner: "first" },
] as const)(
  "overlapping castings $first / $second apply only $winner and restore the other",
  ({ first: firstLevel, second: secondLevel, winner }) => {
    const extra = combatantId("second-caster");
    const session = battle({
      slotLevel: firstLevel,
      targetHp: 1000,
      targetMaxHp: 1000,
      extraTargetIds: [extra],
      extraTargetSpellcasting: wizardSpellcasting({
        preparedSpells: [spellRecord(phantasmalKillerUnitId)],
        spellSlots: [{ spellLevel: secondLevel, count: 1 }],
      }),
    });
    const first = cast(session, false, firstLevel).state;
    expect(requireCombatant(first, spellTargetId).activeEffects).toContainEqual(
      expect.objectContaining({
        kind: EFFECT_KIND,
        spellCombiningKey: phantasmalKillerUnitId,
      }),
    );
    const targetTurn = resolved(
      endTurn({ state: first, actorId: spellCasterId }),
    );
    const singleSave = requireResultHole(
      endTargetTurn(targetTurn),
      "savingThrowOutcome",
    );
    const singleDamage = requireResultHole(
      endTargetTurn(targetTurn, saveFill(singleSave, false)),
      "rolledDice",
    );
    const extraTurn = resolved(
      endTargetTurn(
        targetTurn,
        saveFill(singleSave, false),
        damageFill(singleDamage, firstLevel),
      ),
    );
    const act = spellAct({
      session: battleRuntimeSessionForTest({ ...session, state: extraTurn }),
      spellId: phantasmalKillerUnitId,
      slotLevel: secondLevel,
    });
    const target = spellTargetFill(
      requireHole(act.initialHoles, "targetChoice"),
      phantasmalKillerUnitId,
      extra,
      spellTargetId,
    );
    const resolve = (...fills: BattleFill[]) =>
      resolveBattleSubject({
        state: extraTurn,
        subject: act.subject,
        fills: [target, ...fills],
      });
    const save = saveFill(
      requireResultHole(resolve(), "savingThrowOutcome"),
      false,
    );
    const damage = requireResultHole(resolve(save), "rolledDice");
    const twice = resolved(resolve(save, damageFill(damage, secondLevel)));
    const casterTurn = resolved(endTurn({ state: twice, actorId: extra }));
    const nextTarget = resolved(
      endTurn({ state: casterTurn, actorId: spellCasterId }),
    );
    const fills: BattleFill[] = [];
    let r = endTargetTurn(nextTarget);
    let damageQuestions = 0;
    for (let i = 0; i < 10 && r.tag === "needsHoles"; i++) {
      for (const h of battleResolutionHolesForTest(r)) {
        if (h.kind === "savingThrowOutcome") fills.push(saveFill(h, false));
        else if (h.kind === "rolledDice") {
          damageQuestions++;
          fills.push(
            damageFill(h, winner === "second" ? secondLevel : firstLevel),
          );
        } else throw new Error("Unexpected " + h.kind);
      }
      r = endTargetTurn(nextTarget, ...fills);
    }
    expect(r.tag).toBe("resolved");
    expect(damageQuestions).toBe(1);
    expect(
      Number(requireCombatant(nextTarget, spellTargetId).hp) -
        Number(requireCombatant(resolved(r), spellTargetId).hp),
    ).toBe((winner === "second" ? secondLevel : firstLevel) * 5);
    expect(
      Number(requireCombatant(targetTurn, spellTargetId).hp) -
        Number(requireCombatant(extraTurn, spellTargetId).hp),
    ).toBe(firstLevel * 5);
    const dominant = winner === "second" ? extra : spellCasterId;
    const suppressed = winner === "second" ? spellCasterId : extra;
    const restored = breakBattleConcentration(nextTarget, dominant);
    const restoredSave = requireResultHole(
      endTargetTurn(restored),
      "savingThrowOutcome",
    );
    expect(
      "abilityD20TestRollModeEndTurnSave" in restoredSave
        ? restoredSave.abilityD20TestRollModeEndTurnSave.sourceCombatantId
        : undefined,
    ).toBe(suppressed);
    const restoredDamage = requireResultHole(
      endTargetTurn(restored, saveFill(restoredSave, false)),
      "rolledDice",
    );
    expect(
      "spellTurnEndDamage" in restoredDamage
        ? restoredDamage.spellTurnEndDamage.damage.expr.dice
        : undefined,
    ).toBe(winner === "second" ? firstLevel : secondLevel);
    const winningSave = requireResultHole(
      endTargetTurn(nextTarget),
      "savingThrowOutcome",
    );
    expect(
      "abilityD20TestRollModeEndTurnSave" in winningSave
        ? winningSave.abilityD20TestRollModeEndTurnSave.sourceCombatantId
        : undefined,
    ).toBe(dominant);
    const afterSuccess = resolved(
      endTargetTurn(nextTarget, saveFill(winningSave, true)),
    );
    expect(requireCombatant(afterSuccess, spellTargetId).hp).toBe(
      requireCombatant(nextTarget, spellTargetId).hp,
    );
    expect(hasEffect(afterSuccess)).toBe(true);
  },
);

describe("Phantasmal Killer's damage against the Resistance cantrip", () => {
  test.each([
    { name: "End Turn", monk: false },
    { name: "End Turn ordered with Self-Restoration", monk: true },
  ])("$name asks for the die and takes it off", ({ monk }) => {
    const { state: hit } = targetTurnAfterFailedCast(
      battle(
        monk
          ? {
              targetClassLevels: [{ className: "monk", level: 10 }],
              targetConditions: ["frightened"],
              targetUnitRefs: [
                {
                  unit: unitLibrary.requireUnit("monk_self_restoration"),
                  supportProfiles: ["selfRestorationAtTurnEnd"],
                },
              ],
            }
          : {},
      ),
    );
    const state = withResistanceEffect(hit, spellTargetId, "psychic", false);
    const fills: BattleFill[] = [];
    const finish = () => endTargetTurn(state, ...fills);
    if (monk) {
      const ordering = requireResultHole(finish(), "endTurnOccurrenceOrder");
      fills.push({
        kind: "endTurnOccurrenceOrder",
        holeId: ordering.holeId,
        value: {
          occurrenceIds: [
            ordering.occurrences[0].occurrenceId,
            ordering.occurrences[1].occurrenceId,
          ],
        },
      });
    }
    let asked = 0;
    for (let step = 0; step < 6; step += 1) {
      const result = finish();
      if (result.tag !== "needsHoles" || result.frontier.kind !== "holes")
        break;
      const hole = result.frontier.holes[0];
      if (hole.kind === "savingThrowOutcome") {
        fills.push(saveFill(hole, false));
      } else if (hole.kind === "selfRestorationChoice") {
        fills.push({
          kind: "selfRestorationChoice",
          holeId: hole.holeId,
          value: { kind: "remove", condition: "frightened" },
        });
      } else if (hole.kind === "rolledDice" && "spellDamageReduction" in hole) {
        asked += 1;
        const die = requireSpellDamageReductionHole(result.frontier.holes);
        fills.push(damageRollFillWithGroups(die, [[3]]));
      } else if (hole.kind === "rolledDice") {
        fills.push(damageFill(hole, 4));
      }
    }
    expect(asked).toBe(1);
    // The roll of 20, less 3.
    const before = Number(requireCombatant(state, spellTargetId).hp);
    expect(Number(requireCombatant(resolved(finish()), spellTargetId).hp)).toBe(
      before - 17,
    );
  });
});
