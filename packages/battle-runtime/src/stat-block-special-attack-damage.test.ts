// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test stat-block.attack-procedure
// KERNEL-COVERAGE: parity-witness BATTLE.HIT_POINTS.MAXIMUM_DECREASE BATTLE.STAT_BLOCK.DAMAGE_TYPE_CHOICE
//
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Clay Golem, "Slam": "10 (1d10 +
// 5) Bludgeoning damage plus 6 (1d12) Acid damage, and the target's Hit Point
// maximum decreases by an amount equal to the Acid damage taken." Half-Dragon,
// "Claw": "6 (1d4 + 4) Slashing damage plus 7 (2d6) damage of the type chosen
// for the Draconic Origin trait." Dragon Turtle, "Bite": "23 (3d10 + 7)
// Piercing damage plus 7 (2d6) Fire damage. Being underwater doesn't grant
// Resistance to this Fire damage."
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { PositiveInteger, type DamageType } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import {
  battleFrontierInterruptDecisionForState,
  battleId,
  characterSeed,
  concentrationSavingThrowFill,
  cuttingWordsDamageOnlyUnit,
  cuttingWordsResource,
  damageRollFillWithGroups,
  fighterId,
  goblinId,
  interruptDecisionFill,
  reactionModifierChoice,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  rolledDiceGroup,
  startBattleRight,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import {
  battleInitializationIssueMessage,
  discoverBattleActCandidates,
  restoreAuthoredStatBlockExecutionAdmission,
  startBattle,
  type BattleState,
} from "./index.ts";
import {
  attackSubject,
  battleAfterAttack,
  battleAfterOpportunityAttack,
  battleWith,
  concentrating,
  CRITICAL_HIT,
  hpLost,
  monster,
  rolledAttack,
  snapshotRoundTrip,
} from "./stat-block-attack-rider.test-support.ts";
import { resolveAuthoredStatBlockDamageType } from "./stat-block-damage-type-choice.ts";
import {
  statBlockAttackMechanicsSupport,
  statBlockProcedureEffectIsSupported,
} from "./statblock-attack-execution-mechanics.ts";
import { supportedStatBlockAttackHitPointMaximumDecreases } from "./statblock-attack-hit-point-maximum-support.ts";

const maximumReduction = (state: BattleState) =>
  Number(state.combatants.get(fighterId)?.hitPointMaximumReduction);

const resistantTo = (
  state: BattleState,
  attackName: string,
  damageType: DamageType,
) =>
  battleStateWithAllocatedEffectForTest({
    state,
    ownerId: fighterId,
    effect: {
      kind: "damageResistance",
      damageType,
      sourceProcedureRef: attackSubject(state, attackName).procedureRef,
      sourceCombatantId: fighterId,
      expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(100) },
    },
  });

/** The attack with these dice, one group for each damage component. */
const battleAfterDamageRoll = (
  state: BattleState,
  attackName: string,
  dice: readonly (readonly number[])[],
  roll?: Parameters<typeof rolledAttack>[0]["roll"],
) => {
  const { subject, fills, result } = rolledAttack({
    state,
    attackName,
    ...(roll === undefined ? {} : { roll }),
  });
  const damage = damageRollFillWithGroups(
    requireHole(result, "rolledDice"),
    dice,
  );
  return requireResolved(
    resolveBattleSubject({ state, subject, fills: [...fills, damage] }),
  ).state;
};

const attackNamed = (slug: string, attackName: string) => {
  const entry = monster(slug, goblinId, 20).statBlock.statBlock.actions?.find(
    (candidate) =>
      candidate.kind === "executable" &&
      candidate.procedure.kind === "attack_roll" &&
      candidate.procedure.name === attackName,
  );
  if (entry?.kind !== "executable" || entry.procedure.kind !== "attack_roll") {
    throw new Error(`Expected ${attackName}.`);
  }
  const { kind: _kind, name: _name, ...attack } = entry.procedure;
  return attack;
};

describe("Clay Golem's Slam", () => {
  test("the target's maximum falls by the Acid damage only", () => {
    const start = battleWith("clay_golem");
    const after = battleAfterAttack({ state: start, attackName: "Slam" });

    // 10 Bludgeoning and 6 Acid.
    expect(hpLost(start, after)).toBe(16);
    expect(maximumReduction(after)).toBe(6);
    expect(snapshotRoundTrip(after).combatants).toContainEqual(
      expect.objectContaining({ combatantId: fighterId, hp: 184, maxHp: 194 }),
    );
  });

  test("the drain counts the Acid dice rolled, doubled on a Critical Hit", () => {
    const start = battleWith("clay_golem");
    const hit = battleAfterDamageRoll(start, "Slam", [[4], [9]]);
    const critical = battleAfterDamageRoll(
      start,
      "Slam",
      [
        [4, 3],
        [9, 2],
      ],
      CRITICAL_HIT,
    );

    expect(hpLost(start, hit)).toBe(18);
    expect(maximumReduction(hit)).toBe(9);
    expect(hpLost(start, critical)).toBe(23);
    expect(maximumReduction(critical)).toBe(11);
  });

  test.each([
    ["Acid", "acid", 13, 3],
    ["Bludgeoning", "bludgeoning", 11, 6],
  ] as const)(
    "a target with Resistance to %s takes less of it",
    (_, damageType, lost, drained) => {
      const start = resistantTo(battleWith("clay_golem"), "Slam", damageType);
      const after = battleAfterAttack({ state: start, attackName: "Slam" });

      expect(hpLost(start, after)).toBe(lost);
      expect(maximumReduction(after)).toBe(drained);
    },
  );

  test("a target immune to Acid keeps its maximum", () => {
    const start = battleWith("clay_golem", { target: "clay_golem" });
    const after = battleAfterAttack({ state: start, attackName: "Slam" });

    // Another Clay Golem halves the Bludgeoning damage.
    expect(hpLost(start, after)).toBe(5);
    expect(maximumReduction(after)).toBe(0);
  });

  test("a Reaction that reduces the damage roll reduces the drain with it", () => {
    const cuttingWords = cuttingWordsDamageOnlyUnit();
    const state = startBattleRight({
      battleId: battleId("clay-golem-cutting-words"),
      combatants: [
        monster("clay_golem", goblinId, 20),
        characterSeed({
          initiative: 10,
          displayName: "Lore Bard",
          currentHp: 60,
          maxHp: 60,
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
    const { subject, fills, result } = rolledAttack({
      state,
      attackName: "Slam",
    });
    // 5 + 5 Bludgeoning and 10 Acid, then Cutting Words takes 4 off the roll,
    // half from each type.
    const awaiting = resolveBattleSubject({
      state,
      subject,
      fills: [
        ...fills,
        damageRollFillWithGroups(requireHole(result, "rolledDice"), [
          [5],
          [10],
        ]),
      ],
    });
    if (awaiting.tag !== "needsHoles") throw new Error("Expected a Reaction.");
    const decision = battleFrontierInterruptDecisionForState(awaiting.state);
    if (decision === null) throw new Error("Expected the decision.");
    const reaction = reactionModifierChoice(
      decision.choices,
      cuttingWords.id,
      "damageRollReduction",
    );
    const reduction = reaction.initialHoles[0];
    if (reduction === undefined) throw new Error("Expected the die.");
    const after = requireResolved(
      resolveBattleInterrupt({
        state: awaiting.state,
        fill: interruptDecisionFill(decision.decisionHole, {
          kind: "resolve",
          responderId: fighterId,
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: reaction.modifier.procedureRef,
            modifierKind: "damageRollReduction",
            fills: [
              {
                kind: "rolledDice",
                holeId: reduction.holeId,
                value: [rolledDiceGroup([4])],
              },
            ],
          },
        }),
      }),
    ).state;

    expect(hpLost(state, after)).toBe(16);
    expect(maximumReduction(after)).toBe(8);
  });

  test("the drain waits with the damage for the target's Concentration save", () => {
    const state = concentrating(battleWith("clay_golem"), "Slam");
    const { subject, fills, result } = rolledAttack({
      state,
      attackName: "Slam",
      notation: "static",
    });
    if (result.tag !== "needsHoles") throw new Error("Expected the save.");
    const save = concentrationSavingThrowFill(
      requireHole(result, "concentrationSavingThrow"),
      true,
    );
    const after = requireResolved(
      resolveBattleSubject({ state, subject, fills: [...fills, save] }),
    ).state;

    expect(maximumReduction(result.state)).toBe(0);
    expect(hpLost(state, after)).toBe(16);
    expect(maximumReduction(after)).toBe(6);
  });

  test("an Opportunity Attack drains too", () => {
    const start = battleWith("clay_golem", { initiative: 5 });
    const after = battleAfterOpportunityAttack(start, "Slam");

    expect(hpLost(start, after)).toBe(16);
    expect(maximumReduction(after)).toBe(6);
  });

  test("the drain runs only for a type of damage the hit deals", () => {
    const slam = attackNamed("clay_golem", "Slam");
    const [bludgeoning, acid, drain] = slam.onHit;
    if (acid === undefined || drain === undefined) {
      throw new Error("Expected Slam's Acid damage and drain.");
    }

    expect(supportedStatBlockAttackHitPointMaximumDecreases(slam)).toEqual([
      { amount: "damageTaken", floor: 0, damageType: "acid" },
    ]);
    expect(statBlockAttackMechanicsSupport(slam)).toEqual({
      kind: "supported",
    });
    expect(
      statBlockAttackMechanicsSupport({ ...slam, onHit: [bludgeoning, drain] })
        .kind,
    ).toBe("unsupported");
  });
});

describe("Half-Dragon's Claw", () => {
  test.each([
    // The Fire Elemental halves Slashing damage and is immune to Fire.
    ["fire", 3],
    ["cold", 10],
    ["acid", 10],
    ["lightning", 10],
    ["poison", 3],
  ] as const)(
    "deals %s damage when that is its Draconic Origin",
    (chosenDamageType, lost) => {
      const start = battleWith("half_dragon", {
        target: "fire_elemental",
        chosenDamageType,
      });
      const after = battleAfterAttack({ state: start, attackName: "Claw" });

      expect(hpLost(start, after)).toBe(lost);
    },
  );

  test("rolls 2d6 of the chosen type", () => {
    const start = resistantTo(
      battleWith("half_dragon", { chosenDamageType: "lightning" }),
      "Claw",
      "lightning",
    );
    const after = battleAfterDamageRoll(start, "Claw", [[3], [6, 5]]);

    // 3 + 4 Slashing, and half of 11 Lightning.
    expect(hpLost(start, after)).toBe(12);
  });

  test("the same choice gives its Resistance", () => {
    const start = battleWith("half_dragon", {
      target: "half_dragon",
      chosenDamageType: "cold",
      targetChosenDamageType: "cold",
    });
    const other = battleWith("half_dragon", {
      target: "half_dragon",
      chosenDamageType: "cold",
      targetChosenDamageType: "fire",
    });

    expect(
      hpLost(start, battleAfterAttack({ state: start, attackName: "Claw" })),
    ).toBe(9);
    expect(
      hpLost(other, battleAfterAttack({ state: other, attackName: "Claw" })),
    ).toBe(13);
  });

  test("its Multiattack makes two Claw attacks", () => {
    const start = battleWith("half_dragon", { chosenDamageType: "fire" });
    const multiattack = discoverBattleActCandidates(start).find(
      ({ subject }) =>
        subject.tag === "action" && subject.action === "multiattack",
    )?.subject;
    if (multiattack === undefined) throw new Error("Expected Multiattack.");
    const activated = requireResolved(
      resolveBattleSubject({ state: start, subject: multiattack, fills: [] }),
    ).state;
    const once = battleAfterAttack({ state: activated, attackName: "Claw" });
    const twice = battleAfterAttack({ state: once, attackName: "Claw" });

    expect(hpLost(start, twice)).toBe(26);
    expect(
      resolveBattleSubject({
        state: twice,
        subject: attackSubject(twice, "Claw"),
        fills: [],
      }).tag,
    ).toBe("invalid");
  });

  test.each([
    [
      "no choice",
      "half_dragon",
      undefined,
      "unresolvedDamageTypeChoice",
      "Stat Block authored projection failed: battle initialization requires the GM's choice of one damage type that the Stat Block offers.",
    ],
    [
      "a type its Draconic Origin doesn't offer",
      "half_dragon",
      "thunder",
      "invalidDamageTypeSelection",
      "Stat Block authored projection failed: the chosen damage type is not authored for this Stat Block; choose one of the exposed authored alternatives.",
    ],
    [
      "a choice for a creature that has none",
      "clay_golem",
      "fire",
      "inapplicableDamageTypeSelection",
      "Stat Block authored projection failed: a damage type choice is inapplicable because this Stat Block offers none.",
    ],
  ] as const)(
    "%s doesn't start the battle",
    (_, slug, chosenDamageType, reason, message) => {
      const started = startBattle({
        battleId: battleId("resistance-choice"),
        combatants: [monster(slug, goblinId, 20, false, chosenDamageType)],
      });

      if (Result.isSuccess(started)) throw new Error("Expected a failure.");
      expect(started.failure).toMatchObject({
        tag: "statBlockProjectionFailure",
        failure: { reason },
      });
      expect(battleInitializationIssueMessage(started.failure)).toBe(message);
    },
  );

  test("its saved execution restores with the type it was started with", () => {
    const state = battleWith("half_dragon", { chosenDamageType: "poison" });
    const actor = state.combatants.get(goblinId);
    if (actor?.origin.kind !== "statBlock") {
      throw new Error("Expected the Half-Dragon.");
    }
    const { origin } = actor;
    const saved = snapshotRoundTrip(state).combatants.find(
      ({ combatantId }) => combatantId === goblinId,
    );
    if (saved?.origin.kind !== "statBlock") {
      throw new Error("Expected the saved Half-Dragon.");
    }
    const snapshot = saved.origin.execution;
    const restored = (chosen: DamageType) =>
      restoreAuthoredStatBlockExecutionAdmission({
        state: {
          ...state,
          combatants: new Map(state.combatants).set(goblinId, {
            ...actor,
            origin: {
              ...origin,
              mechanics: { ...origin.mechanics, resistances: [chosen] },
            },
          }),
        },
        actorId: goblinId,
        statBlock: monster("half_dragon", goblinId, 20).statBlock,
        unitCatalog: unitLibrary,
        snapshot,
      });

    expect(Result.isSuccess(restored("poison"))).toBe(true);
    expect(Result.isFailure(restored("cold"))).toBe(true);
  });

  test("the choice reaches the attacks of every section", () => {
    const { statBlock: record } = monster("half_dragon", goblinId, 20);
    const claw = record.statBlock.actions?.find(
      (entry) =>
        entry.kind === "executable" &&
        entry.procedure.kind === "attack_roll" &&
        entry.procedure.name === "Claw",
    );
    if (claw?.kind !== "executable" || claw.procedure.kind !== "attack_roll") {
      throw new Error("Expected the Claw.");
    }
    const resolved = resolveAuthoredStatBlockDamageType(
      {
        ...record,
        statBlock: {
          ...record.statBlock,
          bonusActions: [claw],
          reactions: [{ ...claw, trigger: { kind: "hit_by_attack_roll" } }],
          legendaryActions: {
            uses: { kind: "fixed", uses: PositiveInteger(3) },
            entries: [claw],
          },
        },
      },
      "cold",
    );
    if (Result.isFailure(resolved)) throw new Error("Expected a Stat Block.");

    const { bonusActions, reactions, legendaryActions } =
      resolved.success.statBlock;
    for (const entry of [
      bonusActions?.[0],
      reactions?.[0],
      legendaryActions?.entries[0],
    ]) {
      expect(entry).toMatchObject({
        procedure: { onHit: [{}, { kind: "damage", damageType: "cold" }] },
      });
    }
  });

  test("its damage has no type to deal until the choice is made", () => {
    const claw = attackNamed("half_dragon", "Claw");
    const chosenTypeDamage = claw.onHit[1];
    if (chosenTypeDamage === undefined) throw new Error("Expected damage.");

    expect(statBlockAttackMechanicsSupport(claw).kind).toBe("unsupported");
    expect(statBlockProcedureEffectIsSupported(chosenTypeDamage)).toBe(false);
  });
});

describe("Dragon Turtle's Bite", () => {
  test("deals its Fire damage, which only Resistance to Fire halves", () => {
    const start = battleWith("dragon_turtle");
    const resistant = resistantTo(start, "Bite", "fire");

    expect(
      hpLost(start, battleAfterAttack({ state: start, attackName: "Bite" })),
    ).toBe(30);
    expect(
      hpLost(
        resistant,
        battleAfterAttack({ state: resistant, attackName: "Bite" }),
      ),
    ).toBe(26);
  });
});
