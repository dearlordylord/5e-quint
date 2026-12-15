// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt unit-feature.class-cantrip-damage-modifier
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay U581-582 cleric_blessed_strikes
// UNIT-IDENTITY-REPLAY: U581-582 cleric_blessed_strikes doDivineStrikeRadiantHit doDivineStrikeDeclined doPotentSpellcastingCantrip
import { mbtSpecPath } from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { defineSelectedIdentityReplayAndQntReplay } from "./selected-identity-witness.test-support.ts";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import {
  attackDamageDispositionFill,
  attackDamageDispositionHoleAfterFills,
  attackExecutionSelectionForSubjectForTest,
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  attackTargetFill,
  battleId,
  characterSeed,
  damageRollFillWithGroups,
  fighterAttackSubject,
  fighterId,
  findHole,
  goblinId,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  startBattleRight,
  statBlockCreatureInit,
  syntheticClassFeatureForTest,
  testLongswordAttack,
  triggeredUseDecisionFill,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import type { BattleState } from "./battle-runtime.test-support.ts";
import type { BattleResolutionResult, CombatantId } from "./index.ts";
import {
  sacredFlameUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireResultHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type BlessedStrikesLastResult =
  | "init"
  | "divineStrikeRadiantHit"
  | "divineStrikeDeclined"
  | "potentSpellcastingCantrip";
type BlessedStrikesProjection = {
  readonly targetHpLost: number;
  readonly riderUsesThisTurn: number;
  readonly lastResult: BlessedStrikesLastResult;
};

const CLASS_LEVELS = [{ className: "cleric", level: 7 }] as const;
const TARGET_HP = 30;
function chosen(optionId: "divine_strike" | "potent_spellcasting") {
  const blessedStrikes = unitLibrary.requireUnit("cleric_blessed_strikes");
  if (blessedStrikes.kind !== "class_feature") {
    throw new Error("Expected Blessed Strikes to be a class feature.");
  }
  return syntheticClassFeatureForTest(blessedStrikes, CLASS_LEVELS, {
    kind: "classFeatureOption",
    optionId,
  });
}

defineSelectedIdentityReplayAndQntReplay({
  describeLabel: "Blessed Strikes selected identity replay",
  taskId: "U581-582",
  specFile: mbtSpecPath(
    import.meta.dirname,
    "battle-runtime-blessed-strikes.mbt.qnt",
  ),
  quintStateField: "qState",
  quintStateFieldPrefix: "q",
  witnessProtocolField: "protocol",
  quintFieldNames: { lastResult: "qScenarioOutcome" },
  quintVariantFieldTags: {
    lastResult: {
      Init: "init",
      DivineStrikeRadiantHit: "divineStrikeRadiantHit",
      DivineStrikeDeclined: "divineStrikeDeclined",
      PotentSpellcastingCantrip: "potentSpellcastingCantrip",
    },
  },
  projectionSchema: {
    targetHpLost: "int",
    riderUsesThisTurn: "int",
    lastResult: "variant",
  },
  initialProjection: {
    targetHpLost: 0,
    riderUsesThisTurn: 0,
    lastResult: "init",
  },
  units: [
    {
      unitId: "cleric_blessed_strikes",
      procedures: [
        {
          actionName: "doDivineStrikeRadiantHit",
          discover: () => divineStrikeHit("radiant", "divineStrikeRadiantHit"),
        },
        {
          actionName: "doDivineStrikeDeclined",
          discover: () => divineStrikeHit("decline", "divineStrikeDeclined"),
        },
        {
          actionName: "doPotentSpellcastingCantrip",
          discover: potentSpellcastingCantrip,
        },
      ],
    },
  ],
});

/** A longsword hit (1d8 + 3, rolled as 2) whose Divine Strike use takes the given choice. */
function divineStrikeHit(
  choice: "radiant" | "decline",
  lastResult: BlessedStrikesLastResult,
): BlessedStrikesProjection {
  const strike = chosen("divine_strike");
  const state = startBattleRight({
    battleId: battleId("blessed-strikes-selected-identity"),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevels: CLASS_LEVELS,
        unitFeatures: [strike.feature],
        characterUnitRefs: [strike.unitRef],
        attack: testLongswordAttack(),
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
  const subject = fighterAttackSubject(state);
  const target = attackInitialTargetHole(state, subject);
  const rollHole = attackRollHoleAfterTarget(state, target, subject, goblinId);
  const hit = [
    attackTargetFill(
      target,
      fighterId,
      goblinId,
      attackExecutionSelectionForSubjectForTest(subject),
    ),
    attackRollFill(rollHole, { total: 15, naturalD20: 10 }),
  ];
  const decision = requireHole(
    resolveBattleSubject({ state, subject, fills: hit }),
    "triggeredUseDecision",
  );
  const decided = [...hit, triggeredUseDecisionFill(decision, choice)];
  const damage = requireHole(
    resolveBattleSubject({ state, subject, fills: decided }),
    "rolledDice",
  );
  const rolled = [
    ...decided,
    damageRollFillWithGroups(damage, choice === "decline" ? [[2]] : [[2], [4]]),
  ];
  // Only a hit with more than one damage type asks how its damage applies.
  const afterRoll = resolveBattleSubject({ state, subject, fills: rolled });
  const resolved = requireResolved(
    afterRoll.tag === "resolved"
      ? afterRoll
      : resolveBattleSubject({
          state,
          subject,
          fills: [
            ...rolled,
            attackDamageDispositionFill(
              attackDamageDispositionHoleAfterFills(state, subject, rolled),
              { kind: "ordinaryDamage" },
            ),
          ],
        }),
  );
  return {
    targetHpLost: hp(state, goblinId) - hp(resolved.state, goblinId),
    riderUsesThisTurn:
      resolved.state.currentTurnResources.attackDamageRidersUsedThisTurn.length,
    lastResult,
  };
}

/** Sacred Flame (2d8 rolled as 4 + 4) failed by the target, cast with Wisdom 16. */
function potentSpellcastingCantrip(): BlessedStrikesProjection {
  const potency = chosen("potent_spellcasting");
  const session = spellBattle({
    cantrips: [spellRecord(sacredFlameUnitId)],
    casterClassLevels: CLASS_LEVELS,
    casterSpellcastingSourceClassName: "cleric",
    casterD20Statistics: testCharacterD20Statistics({ wis: 16 }),
    casterUnitRefs: [potency.unitRef],
    casterUnitFeatures: [potency.feature],
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
  });
  const act = spellAct({ session, spellId: sacredFlameUnitId });
  const resolve = (
    fills: Parameters<typeof resolveBattleSubject>[0]["fills"],
  ) =>
    resolveBattleSubject({ state: session.state, subject: act.subject, fills });
  const targetFill = spellTargetFill(
    findHole(act.initialHoles, "targetChoice"),
    sacredFlameUnitId,
    spellCasterId,
    spellTargetId,
  );
  const saveFill = savingThrowOutcomeFill(
    requireResultHole(resolve([targetFill]), "savingThrowOutcome"),
    [{ targetId: spellTargetId, succeeded: false, withoutRoll: true as const }],
  );
  const damageRoll = requireResultHole(
    resolve([targetFill, saveFill]),
    "rolledDice",
  );
  const resolved: BattleResolutionResult = resolve([
    targetFill,
    saveFill,
    damageRollFillWithGroups(damageRoll, [[4, 4]]),
  ]);
  return {
    targetHpLost:
      TARGET_HP - hp(requireResolved(resolved).state, spellTargetId),
    riderUsesThisTurn: 0,
    lastResult: "potentSpellcastingCantrip",
  };
}

function hp(state: BattleState, combatantId: CombatantId): number {
  const combatant = state.combatants.get(combatantId);
  if (combatant === undefined) {
    throw new Error(`Expected combatant ${combatantId}.`);
  }
  return Number(combatant.hp);
}
