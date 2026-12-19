// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test stat-block.attack-procedure
// KERNEL-COVERAGE: parity-witness BATTLE.HIT_POINTS.MAXIMUM_DECREASE
//
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Wraith, "Life Drain": "Melee
// Attack Roll: +6, reach 5 ft. Hit: 21 (4d8 + 3) Necrotic damage. If the
// target is a creature, its Hit Point maximum decreases by an amount equal to
// the damage taken." Specter, "Life Drain": "+4, reach 5 ft. Hit: 7 (2d6)
// Necrotic damage" with the same drain. playing-the-game.md, "Hit Point
// Maximum of 0": "A creature dies if its Hit Point maximum reaches 0."
import { describe, expect, test } from "vitest";
import { Hp } from "@dnd/shared/types";
import { decodeStatBlockRecordSync } from "@dnd/surface/surface/schema";
import specterInput from "../../surface/content/stat_block_specter.json";
import wraithInput from "../../surface/content/stat_block_wraith.json";
import {
  attackDamageDispositionFill,
  battleFrontierInterruptDecisionForState,
  battleResolutionHolesForTest,
  cuttingWordsDamageOnlyUnit,
  cuttingWordsResource,
  findHole,
  interruptDecisionFill,
  reactionModifierChoice,
  resolveBattleInterrupt,
  rolledDiceGroup,
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetSpatialFact,
  battleId,
  characterSeed,
  damageRollFillWithGroups,
  fighterId,
  goblinId,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  snapshotBattle,
  startBattleRight,
  statBlockAttackSubjectForTest,
  statBlockCreatureInit,
  targetFill,
  type BattleState,
} from "./battle-runtime.test-support.ts";
import { zeroHpLifecycleIsTerminal } from "./zero-hp-lifecycle.ts";

// The Wraith is "Medium or Small"; battle admits a stat block only once its
// size is settled, so these tests settle it as Medium.
const wraith = decodeStatBlockRecordSync({
  ...wraithInput,
  statBlock: { ...wraithInput.statBlock, size: "medium" },
});
const specter = decodeStatBlockRecordSync(specterInput);

function drainBattle(input: {
  readonly statBlock: typeof wraith;
  readonly targetHp: number;
}): BattleState {
  return startBattleRight({
    battleId: battleId("stat-block-life-drain"),
    combatants: [
      statBlockCreatureInit({ initiative: 20, statBlock: input.statBlock }),
      characterSeed({
        initiative: 10,
        currentHp: input.targetHp,
        maxHp: input.targetHp,
        attack: null,
      }),
    ],
  });
}

function lifeDrainSubject(state: BattleState) {
  const subject = statBlockAttackSubjectForTest(
    state,
    goblinId,
    "Life Drain",
    "actions",
  );
  const target = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const choice = targetFill(target, fighterId, [
    attackTargetSpatialFact(
      goblinId,
      fighterId,
      attackExecutionSelectionForSubjectForTest(subject),
    ),
  ]);
  const roll = requireHole(
    resolveBattleSubject({ state, subject, fills: [choice] }),
    "attackRoll",
  );
  const hit = [choice, attackRollFill(roll, { total: 25, naturalD20: 15 })];
  const damage = requireHole(
    resolveBattleSubject({ state, subject, fills: hit }),
    "rolledDice",
  );
  return { subject, hit, damage };
}

function lifeDrainHit(
  state: BattleState,
  dice: readonly number[],
): BattleState {
  const { subject, hit, damage } = lifeDrainSubject(state);
  const damaged = [...hit, damageRollFillWithGroups(damage, [dice])];
  const result = resolveBattleSubject({ state, subject, fills: damaged });
  // A melee hit that drops the target to 0 asks whether it knocks out.
  const disposition =
    result.tag === "needsHoles"
      ? [
          attackDamageDispositionFill(
            requireHole(result, "attackDamageDisposition"),
            { kind: "ordinaryDamage" },
          ),
        ]
      : [];
  return requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [...damaged, ...disposition],
    }),
  ).state;
}

function target(state: BattleState) {
  const creature = state.combatants.get(fighterId);
  const snapshot = snapshotBattle(state).combatants.find(
    (combatant) => combatant.combatantId === fighterId,
  );
  if (creature === undefined || snapshot === undefined) {
    throw new Error("Expected the drained target.");
  }
  return { creature, snapshot };
}

describe("Life Drain", () => {
  test("a Wraith's hit drains the target's maximum by the damage taken", () => {
    // 4d8 + 3: 2 + 3 + 4 + 5 + 3 = 17.
    const drained = target(
      lifeDrainHit(
        drainBattle({ statBlock: wraith, targetHp: 50 }),
        [2, 3, 4, 5],
      ),
    );
    expect(drained.snapshot).toMatchObject({ hp: 33, maxHp: 33 });
    expect(drained.creature.hitPointMaximumReduction).toBe(Hp(17));
  });

  test("a Specter's hit drains too", () => {
    // 2d6: 4 + 3 = 7.
    const drained = target(
      lifeDrainHit(drainBattle({ statBlock: specter, targetHp: 30 }), [4, 3]),
    );
    expect(drained.snapshot).toMatchObject({ hp: 23, maxHp: 23 });
    expect(drained.creature.hitPointMaximumReduction).toBe(Hp(7));
  });

  test("a drain to a maximum of 0 kills the target", () => {
    // 1 + 1 + 1 + 1 + 3 = 7 damage to a 7 Hit Point target: it drops to 0
    // and its maximum to 0.
    const drained = target(
      lifeDrainHit(
        drainBattle({ statBlock: wraith, targetHp: 7 }),
        [1, 1, 1, 1],
      ),
    );
    expect(drained.snapshot).toMatchObject({ hp: 0, maxHp: 0 });
    expect(zeroHpLifecycleIsTerminal(drained.creature)).toBe(true);
  });

  test("the drain counts the damage left after a Reaction reduces the roll", () => {
    const cuttingWords = cuttingWordsDamageOnlyUnit();
    const state = startBattleRight({
      battleId: battleId("stat-block-life-drain-cutting-words"),
      combatants: [
        statBlockCreatureInit({ initiative: 20, statBlock: specter }),
        characterSeed({
          initiative: 10,
          displayName: "Lore Bard",
          currentHp: 30,
          maxHp: 30,
          classLevels: [{ className: "bard", level: 3 }],
          attack: null,
          resources: [cuttingWordsResource({ unit: cuttingWords })],
          characterUnitRefs: [
            {
              unit: cuttingWords,
              supportProfiles: ["reactionRollOrDamageReduction"],
            },
          ],
        }),
      ],
    });
    const { subject, hit, damage } = lifeDrainSubject(state);
    // 2d6: 6 + 5 = 11, then Cutting Words takes 3 off the roll.
    const awaitingReaction = resolveBattleSubject({
      state,
      subject,
      fills: [...hit, damageRollFillWithGroups(damage, [[6, 5]])],
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected the damage roll's Reaction window.");
    }
    const reaction = reactionModifierChoice(
      battleFrontierInterruptDecisionForState(awaitingReaction.state)!.choices,
      cuttingWords.id,
      "damageRollReduction",
    );
    const resolved = resolveBattleInterrupt({
      state: awaitingReaction.state,
      fill: interruptDecisionFill(
        findHole(
          battleResolutionHolesForTest(awaitingReaction),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: fighterId,
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: reaction.modifier.procedureRef,
            modifierKind: "damageRollReduction",
            fills: [
              {
                kind: "rolledDice",
                holeId: reaction.initialHoles[0]!.holeId,
                value: [rolledDiceGroup([3])],
              },
            ],
          },
        },
      ),
    });
    if (resolved.tag !== "resolved") throw new Error(JSON.stringify(resolved));
    const drained = target(resolved.state);
    expect(drained.snapshot).toMatchObject({ hp: 22, maxHp: 22 });
    expect(drained.creature.hitPointMaximumReduction).toBe(Hp(8));
  });
});
