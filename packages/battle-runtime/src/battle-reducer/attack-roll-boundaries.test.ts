import { ATTACK_SPELL_DAMAGE_ROLL_ABILITY_MODIFIERS_UNOFFERED } from "./attack-spell-damage-roll-ability-modifier.ts";
import { describe, expect, test } from "vitest";
import { DieRollResult } from "@dnd/shared/types";
import { Schema } from "effect";

import {
  battleProcedureExecutionRefForTest,
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
  longswordWeaponMasterySelections,
  tacticalMasterReplacementUnitRefs,
  testGreataxeAttack,
  testLongswordAttack,
  testUnarmedStrikeDamageAttack,
  unitFeatureDecisionFill,
} from "../battle-runtime.test-support.ts";
import { combatantId } from "../identity.ts";
import { activeEffectGrantsAttackRollMode } from "./attack-roll-mode-collector.ts";
import { BattleHoleSchema } from "./battle-codecs.ts";
import {
  attackRollModeMatches,
  attackRollOngoingFeatureActivationProfile,
  consumeSelfAttackRollEffects,
  extendAttackRollOngoingFeatures,
  extendSavingThrowOngoingFeatures,
  followUpAttackDamageHole,
  recordHuntersPreyHordeBreakerUsed,
  recordWeaponMasteryCleaveUsed,
  tacticalMasterAttackWithReplacement,
  tacticalMasterReplacementDecisionHole,
} from "./attack-roll.ts";
import { retainAdmittedAttackRollTableSource } from "../d20-test-circumstance.ts";
import { battleStateWithSyntheticWeakeningEndTurnSave } from "../command-delegated-end-turn.test-support.ts";

describe("attack-roll reducer boundaries", () => {
  test("stale ongoing-feature and Tactical Master references cannot activate a different attack", () => {
    const tacticalState = fighterVsGoblinBattle({
      characterUnitRefs: tacticalMasterReplacementUnitRefs(),
      weaponMasteries: longswordWeaponMasterySelections(),
    });
    const tacticalActor = tacticalState.combatants.get(fighterId);
    if (
      tacticalActor?.origin.kind !== "character" ||
      tacticalActor.origin.attack === null
    ) {
      throw new Error("Expected the Tactical Master weapon attack.");
    }
    const tacticalAttack = tacticalActor.origin.attack;
    const decisionHole = tacticalMasterReplacementDecisionHole(
      tacticalState,
      fighterId,
      tacticalAttack,
      "attackAction",
    );
    if (decisionHole === null) {
      throw new Error("Expected the admitted Tactical Master decision.");
    }
    const pushDecision = unitFeatureDecisionFill(decisionHole, "push");
    if (pushDecision.kind !== "unitFeatureDecision") {
      throw new Error("Expected the Tactical Master decision fill.");
    }

    expect(
      tacticalMasterAttackWithReplacement({
        state: fighterVsGoblinBattle(),
        attackerId: fighterId,
        attack: testLongswordAttack(),
        grantedBy: "attackAction",
        decision: pushDecision,
      }),
    ).toEqual({
      tag: "invalid",
      message:
        "Tactical Master replacement is only valid for an eligible weapon mastery attack.",
    });
    expect(
      attackRollOngoingFeatureActivationProfile(
        tacticalState,
        fighterId,
        tacticalAttack,
        battleProcedureExecutionRefForTest("stale-ongoing-feature"),
        true,
      ),
    ).toBeNull();
  });

  test("attack-roll one-shot cleanup and ongoing extension are no-ops after their actor leaves", () => {
    const state = fighterVsGoblinBattle();
    const absentActorId = combatantId("departed-actor");

    expect(consumeSelfAttackRollEffects(state, absentActorId)).toBe(state);
    expect(
      extendAttackRollOngoingFeatures(state, absentActorId, goblinId, [
        {
          kind: "attackRollTargetIsEnemy",
          attackerId: absentActorId,
          targetId: goblinId,
          targetIsEnemy: true,
        },
      ]),
    ).toBe(state);
    expect(
      extendSavingThrowOngoingFeatures(
        state,
        absentActorId,
        [goblinId],
        [
          {
            kind: "savingThrowTargetIsEnemy",
            actorId: absentActorId,
            targetId: goblinId,
            targetIsEnemy: true,
          },
        ],
      ),
    ).toBe(state);
  });

  test("once-per-turn Cleave and Horde Breaker records are idempotent", () => {
    const state = fighterVsGoblinBattle();
    const hordeBreakerProcedureRef = battleProcedureExecutionRefForTest(
      "synthetic-horde-breaker",
    );
    const cleaveRecorded = recordWeaponMasteryCleaveUsed(state, fighterId);
    const cleaveRecordedAgain = recordWeaponMasteryCleaveUsed(
      cleaveRecorded,
      fighterId,
    );
    const hordeBreakerRecorded = recordHuntersPreyHordeBreakerUsed(
      state,
      fighterId,
      hordeBreakerProcedureRef,
    );
    const hordeBreakerRecordedAgain = recordHuntersPreyHordeBreakerUsed(
      hordeBreakerRecorded,
      fighterId,
      hordeBreakerProcedureRef,
    );

    expect(cleaveRecordedAgain).toBe(cleaveRecorded);
    expect(
      cleaveRecordedAgain.currentTurnResources
        .weaponMasteryCleaveAttackersUsedThisTurn,
    ).toEqual([fighterId]);
    expect(hordeBreakerRecordedAgain).toBe(hordeBreakerRecorded);
    expect(
      hordeBreakerRecordedAgain.currentTurnResources
        .huntersPreyHordeBreakerUsedThisTurn,
    ).toEqual([
      { attackerId: fighterId, procedureRef: hordeBreakerProcedureRef },
    ]);
  });

  test("additional-attack damage holes retain an admitted damage-die floor choice", () => {
    const state = fighterVsGoblinBattle({ attack: testGreataxeAttack() });
    const fighter = state.combatants.get(fighterId);
    const attack =
      fighter?.origin.kind === "character" ? fighter.origin.attack : null;
    if (attack === null)
      throw new Error("Expected an admitted Greataxe attack.");
    const damageDieFloorProcedureRef = battleProcedureExecutionRefForTest(
      "synthetic-damage-die-floor-choice",
    );
    const attackRoll = {
      total: 18,
      d20TestRoll: { tag: "single", naturalD20: DieRollResult(15) },
    } as const;

    const request = {
      attack,
      critical: false,
      attackRoll,
      attackDamageRiders: [],
      spellWeaponDamageRiders: [],
      spellTargetDamageRiders: [],
      ongoingDamageModifier: 0,
      damageDieFloorChoiceProcedureRefs: [damageDieFloorProcedureRef],
      spellDamageRollAbilityModifierOffer:
        ATTACK_SPELL_DAMAGE_ROLL_ABILITY_MODIFIERS_UNOFFERED,
    } as const;
    const decode = Schema.decodeUnknownSync(BattleHoleSchema, {
      onExcessProperty: "error",
    });
    const cleave = followUpAttackDamageHole("weaponMasteryCleave", request);
    expect(decode(cleave)).toMatchObject({
      label: "Cleave damage (1d12+3-slashing)",
      attackDamageDieFloorChoiceProcedureRefs: [damageDieFloorProcedureRef],
    });
    const hordeBreaker = followUpAttackDamageHole(
      "huntersPreyHordeBreaker",
      request,
    );
    expect(decode(hordeBreaker)).toMatchObject({
      label: "Horde Breaker damage (1d12+3-slashing)",
      attackDamageDieFloorChoiceProcedureRefs: [damageDieFloorProcedureRef],
    });
  });

  test("ability-specific attack effects recognize an Unarmed Strike's attack ability", () => {
    const state = battleStateWithSyntheticWeakeningEndTurnSave(
      fighterVsGoblinBattle(),
      fighterId,
      goblinId,
      battleProcedureExecutionRefForTest(
        "synthetic-attack-roll-boundary-end-turn-save",
      ),
    );
    const goblin = state.combatants.get(goblinId);
    if (goblin === undefined) {
      throw new Error("Expected the weakened target.");
    }
    expect(
      activeEffectGrantsAttackRollMode(
        state,
        goblin,
        state.combatants.get(fighterId),
        "disadvantage",
        {
          attack: testUnarmedStrikeDamageAttack(),
          attackerSeesTarget: true,
          attackerPerceivesWithBlindsightOrTruesight: false,
        },
      ),
    ).toBe(true);
  });

  test("matches an attack roll against an admitted Table circumstance source", () => {
    const roll = {
      total: 18,
      d20TestRoll: { tag: "single", naturalD20: DieRollResult(15) },
    } as const;
    expect(attackRollModeMatches(roll, "disadvantage")).toBe(false);

    retainAdmittedAttackRollTableSource(roll, "advantage");
    expect(attackRollModeMatches(roll, "disadvantage")).toBe(true);
  });
});
