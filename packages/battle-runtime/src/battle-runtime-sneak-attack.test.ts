import { battleActUnitPresentation } from "./battle-act-composition.ts";
import {
  allyBesideTargetFactForTest,
  battleProcedureExecutionRefForTest,
  startBattleRight,
  startBattleSessionRight,
  requireResolved,
  sneakAttackUnitRefs,
  fighterAttackSubject,
  characterAttackSubjectForTest,
  attackExecutionSelectionForSubjectForTest,
  attackInitialTargetHole,
  attackRollHoleAfterTarget,
  attackDamageHoleAfterHit,
  attackDamageUseHoleAfterHit,
  attackDamageUseDecisionFill,
  triggeredUseDecisionFill,
  requireHole,
  targetFill,
  attackTargetFill,
  attackRollFill,
  damageRollFillWithGroups,
  attackDamageDispositionHoleAfterFills,
  attackDamageDispositionFill,
  characterSeed,
  testLongswordAttack,
  testDaggerAttack,
  statBlockCreatureInit,
  sneakAttackFeature,
  unsupportedClassRiderResource,
  fighterId,
  goblinId,
  battleId,
  combatantId,
  difficultyClass,
  discoverBattleActs,
  resolveBattleSubject,
} from "./battle-runtime.test-support.ts";
import type { BattleState } from "./battle-runtime.test-support.ts";
import { isCharacterBattleCreatureState } from "./battle-reducer/creature-state.ts";
import { triggeredUseFollowUp } from "./battle-reducer/triggered-use-stage.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "./index.ts";
import { describe, expect, test } from "vitest";

function mechanicalSneakAttackProcedureRef(
  state: BattleState,
  actorId: CombatantId,
): BattleProcedureExecutionRef {
  const actor = state.combatants.get(actorId);
  if (!isCharacterBattleCreatureState(actor)) {
    throw new Error(
      "Expected a character with an optional attack damage rider.",
    );
  }
  const matches = actor.origin.execution.procedureBindings.filter(
    (binding) =>
      binding.procedure.kind === "unitFeature" &&
      binding.procedure.execution.kind === "attackDamageRider" &&
      binding.procedure.execution.optional,
  );
  const [match] = matches;
  if (matches.length !== 1 || match === undefined) {
    throw new Error("Expected exactly one optional attack damage rider.");
  }
  return match.procedureRef;
}

describe("battle runtime: Sneak Attack", () => {
  test("Sneak Attack is exposed as an optional attack damage rider on eligible hits", () => {
    const visibleState = startBattleRight({
      battleId: battleId("battle-sneak-attack-rider"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "rogue", level: 1 }],
          unitFeatures: [sneakAttackFeature()],
          characterUnitRefs: sneakAttackUnitRefs(),
          attack: testDaggerAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const rogue = visibleState.combatants.get(fighterId);
    if (rogue === undefined) {
      throw new Error("Expected Sneak Attack rogue combatant.");
    }
    const state: BattleState = {
      ...visibleState,
      combatants: new Map(visibleState.combatants).set(fighterId, {
        ...rogue,
        hidden: { discoveryDc: difficultyClass(16) },
      }),
    };
    const attackSubject = fighterAttackSubject(state, "Dagger");
    const sneakAttackProcedureRef = mechanicalSneakAttackProcedureRef(
      state,
      fighterId,
    );
    const target = attackInitialTargetHole(state, attackSubject);
    const roll = attackRollHoleAfterTarget(state, target, attackSubject);
    const hitFills = [
      targetFill(target, goblinId),
      attackRollFill(roll, {
        total: 15,
        naturalD20: 10,
        rollMode: "advantage",
      }),
    ];
    // Sneak Attack is a use the hit offers, decided before the damage roll.
    const damageUse = requireHole(
      resolveBattleSubject({ state, subject: attackSubject, fills: hitFills }),
      "triggeredUseDecision",
    );
    expect(damageUse).toMatchObject({
      useRef: sneakAttackProcedureRef,
      actorId: fighterId,
      point: { attackRollHoleId: roll.holeId, outcome: "attackHit" },
      choices: ["use", "decline"],
    });
    const takeSneakAttack = triggeredUseDecisionFill(damageUse, "use");
    const damage = requireHole(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [...hitFills, takeSneakAttack],
      }),
      "rolledDice",
    );
    expect(damage).toMatchObject({
      kind: "rolledDice",
      damageDice: {
        groups: [
          { dice: 1, dieSize: 4 },
          { dice: 1, dieSize: 6 },
        ],
      },
      attackDamageRiders: [
        {
          attackerId: fighterId,
          procedureRef: sneakAttackProcedureRef,
          damage: { dice: 1, dieSize: 6, damageType: "piercing" },
        },
      ],
    });
    // Declined, the damage gets no Sneak Attack dice.
    const declinedDamage = requireHole(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [...hitFills, triggeredUseDecisionFill(damageUse, "decline")],
      }),
      "rolledDice",
    );
    expect(declinedDamage).not.toHaveProperty("attackDamageRiders");
    const disposition = attackDamageDispositionHoleAfterFills(
      state,
      attackSubject,
      [
        ...hitFills,
        takeSneakAttack,
        damageRollFillWithGroups(damage, [[4], [6]]),
      ],
    );

    const hit = requireResolved(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [
          ...hitFills,
          takeSneakAttack,
          damageRollFillWithGroups(damage, [[4], [6]]),
          attackDamageDispositionFill(disposition, {
            kind: "ordinaryDamage",
          }),
        ],
      }),
    );
    expect(hit.snapshot.combatants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ combatantId: goblinId, hp: 0 }),
      ]),
    );
    expect(
      hit.state.currentTurnResources.attackDamageRidersUsedThisTurn,
    ).toEqual([
      { attackerId: fighterId, procedureRef: sneakAttackProcedureRef },
    ]);
  });

  test("Sneak Attack accepts caller-supplied Advantage as attack-roll Advantage", () => {
    const state = startBattleRight({
      battleId: battleId("battle-sneak-attack-caller-advantage"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "rogue", level: 1 }],
          unitFeatures: [sneakAttackFeature()],
          characterUnitRefs: sneakAttackUnitRefs(),
          attack: testDaggerAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const attackSubject = fighterAttackSubject(state, "Dagger");
    const sneakAttackProcedureRef = mechanicalSneakAttackProcedureRef(
      state,
      fighterId,
    );
    const target = attackInitialTargetHole(state, attackSubject);
    const roll = attackRollHoleAfterTarget(state, target, attackSubject);
    const damageUse = attackDamageUseHoleAfterHit(
      state,
      target,
      roll,
      { total: 15, naturalD20: 10, rollMode: "advantage" },
      attackSubject,
    );

    expect(damageUse).toMatchObject({ useRef: sneakAttackProcedureRef });
  });

  test("Sneak Attack is inactive before its acquired class level", () => {
    const state = startBattleRight({
      battleId: battleId("battle-sneak-attack-before-acquired-level"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "rogue", level: 1 }],
          unitFeatures: [],
          characterUnitRefs: [],
          attack: testDaggerAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const attackSubject = fighterAttackSubject(state, "Dagger");
    const target = attackInitialTargetHole(state, attackSubject);
    const roll = attackRollHoleAfterTarget(state, target, attackSubject);
    const damage = attackDamageHoleAfterHit(
      state,
      target,
      roll,
      { total: 15, naturalD20: 10, rollMode: "advantage" },
      attackSubject,
    );

    expect(damage).not.toHaveProperty("attackDamageRiders");
  });

  test("Sneak Attack rider is gated by weapon, roll context, and once-per-turn usage", () => {
    const allyId = combatantId("ally");
    const state = startBattleRight({
      battleId: battleId("battle-sneak-attack-rider-gates"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "rogue", level: 1 }],
          unitFeatures: [sneakAttackFeature()],
          characterUnitRefs: sneakAttackUnitRefs(),
          attack: testLongswordAttack(),
        }),
        characterSeed({
          combatantId: allyId,
          displayName: "Ally",
          initiative: 10,
          attack: null,
        }),
        statBlockCreatureInit({ initiative: 5 }),
      ],
    });
    // Advantage opens Sneak Attack, so only the weapon can close it here, and
    // below only its use earlier this turn.
    const longswordSubject = fighterAttackSubject(state, "Longsword");
    const target = attackInitialTargetHole(state, longswordSubject);
    const roll = attackRollHoleAfterTarget(state, target, longswordSubject);
    const longswordDamage = attackDamageHoleAfterHit(
      state,
      target,
      roll,
      { total: 15, naturalD20: 10, rollMode: "advantage" },
      longswordSubject,
    );
    expect(longswordDamage).not.toHaveProperty("attackDamageRiders");

    const admittedFinesseState = startBattleRight({
      battleId: battleId("battle-sneak-attack-rider-gates-finesse"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "rogue", level: 1 }],
          unitFeatures: [sneakAttackFeature()],
          characterUnitRefs: sneakAttackUnitRefs(),
          attack: testDaggerAttack(),
        }),
        characterSeed({
          combatantId: allyId,
          displayName: "Ally",
          initiative: 10,
          attack: null,
        }),
        statBlockCreatureInit({ initiative: 5 }),
      ],
    });
    const finesseState = {
      ...admittedFinesseState,
      currentTurnResources: {
        ...admittedFinesseState.currentTurnResources,
        attackDamageRidersUsedThisTurn: [
          {
            attackerId: fighterId,
            procedureRef: mechanicalSneakAttackProcedureRef(
              admittedFinesseState,
              fighterId,
            ),
          },
        ],
      },
    } satisfies BattleState;
    const daggerSubject = fighterAttackSubject(finesseState, "Dagger");
    const daggerTarget = attackInitialTargetHole(finesseState, daggerSubject);
    const daggerRoll = attackRollHoleAfterTarget(
      finesseState,
      daggerTarget,
      daggerSubject,
    );
    const usedDamage = attackDamageHoleAfterHit(
      finesseState,
      daggerTarget,
      daggerRoll,
      { total: 15, naturalD20: 10, rollMode: "advantage" },
      daggerSubject,
    );
    expect(usedDamage).not.toHaveProperty("attackDamageRiders");
  });

  test("Sneak Attack can use the ally-within-5ft eligibility branch", () => {
    const allyId = combatantId("sneak-ally");
    const state = startBattleRight({
      battleId: battleId("battle-sneak-attack-ally-within-5ft"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "rogue", level: 1 }],
          unitFeatures: [sneakAttackFeature()],
          characterUnitRefs: sneakAttackUnitRefs(),
          attack: testDaggerAttack(),
        }),
        characterSeed({
          combatantId: allyId,
          displayName: "Ally",
          initiative: 10,
          attack: null,
        }),
        statBlockCreatureInit({ initiative: 5 }),
      ],
    });
    const subject = fighterAttackSubject(state, "Dagger");
    const sneakAttackProcedureRef = mechanicalSneakAttackProcedureRef(
      state,
      fighterId,
    );
    const target = attackInitialTargetHole(state, subject);
    const allyBeside = [allyBesideTargetFactForTest(target, goblinId, allyId)];
    const roll = attackRollHoleAfterTarget(
      state,
      target,
      subject,
      goblinId,
      allyBeside,
    );
    const damageUse = attackDamageUseHoleAfterHit(
      state,
      target,
      roll,
      { total: 15, naturalD20: 10 },
      subject,
      goblinId,
      allyBeside,
    );

    expect(damageUse).toMatchObject({ useRef: sneakAttackProcedureRef });
  });

  test("Sneak Attack ally-within-5ft branch uses resolved roll mode after Advantage and Disadvantage cancel", () => {
    const allyId = combatantId("sneak-cancel-ally");
    const base = startBattleRight({
      battleId: battleId("battle-sneak-attack-canceled-roll-mode"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "rogue", level: 1 }],
          unitFeatures: [sneakAttackFeature()],
          characterUnitRefs: sneakAttackUnitRefs(),
          attack: testDaggerAttack(),
        }),
        characterSeed({
          combatantId: allyId,
          displayName: "Ally",
          initiative: 10,
          attack: null,
        }),
        statBlockCreatureInit({ initiative: 5 }),
      ],
    });
    const rogue = base.combatants.get(fighterId);
    const targetCombatant = base.combatants.get(goblinId);
    if (rogue === undefined || targetCombatant === undefined) {
      throw new Error("Expected Sneak Attack test combatants.");
    }
    const state: BattleState = {
      ...base,
      combatants: new Map(base.combatants)
        .set(fighterId, {
          ...rogue,
          hidden: { discoveryDc: difficultyClass(16) },
        })
        .set(goblinId, {
          ...targetCombatant,
          hidden: { discoveryDc: difficultyClass(17) },
        }),
    };
    const subject = fighterAttackSubject(state, "Dagger");
    const sneakAttackProcedureRef = mechanicalSneakAttackProcedureRef(
      state,
      fighterId,
    );
    const target = attackInitialTargetHole(state, subject);
    const allyBeside = [allyBesideTargetFactForTest(target, goblinId, allyId)];
    const roll = attackRollHoleAfterTarget(
      state,
      target,
      subject,
      goblinId,
      allyBeside,
    );
    expect(roll).toHaveProperty("rollMode", "normal");
    const damageUse = attackDamageUseHoleAfterHit(
      state,
      target,
      roll,
      { total: 15, naturalD20: 10 },
      subject,
      goblinId,
      allyBeside,
    );

    expect(damageUse).toMatchObject({ useRef: sneakAttackProcedureRef });
  });

  test("Sneak Attack refuses a decision on a use the hit did not offer", () => {
    const state = startBattleRight({
      battleId: battleId("battle-sneak-attack-invalid-selected-rider"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "rogue", level: 1 }],
          unitFeatures: [sneakAttackFeature()],
          characterUnitRefs: sneakAttackUnitRefs(),
          attack: testDaggerAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const subject = fighterAttackSubject(state, "Dagger");
    const target = attackInitialTargetHole(state, subject);
    const roll = attackRollHoleAfterTarget(state, target, subject);
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          attackTargetFill(
            target,
            subject.actorId,
            goblinId,
            attackExecutionSelectionForSubjectForTest(subject),
          ),
          attackRollFill(roll, {
            total: 15,
            naturalD20: 10,
            rollMode: "advantage",
          }),
          attackDamageUseDecisionFill(
            roll.holeId,
            battleProcedureExecutionRefForTest("missing-procedure"),
          ),
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("Sneak Attack refuses a step fill keyed to its use, which asks for none", () => {
    const state = startBattleRight({
      battleId: battleId("battle-sneak-attack-stray-step"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "rogue", level: 1 }],
          unitFeatures: [sneakAttackFeature()],
          characterUnitRefs: sneakAttackUnitRefs(),
          attack: testDaggerAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const subject = fighterAttackSubject(state, "Dagger");
    const sneakAttackProcedureRef = mechanicalSneakAttackProcedureRef(
      state,
      fighterId,
    );
    const target = attackInitialTargetHole(state, subject);
    const roll = attackRollHoleAfterTarget(state, target, subject);
    const hitFills = [
      targetFill(target, goblinId),
      attackRollFill(roll, {
        total: 15,
        naturalD20: 10,
        rollMode: "advantage",
      }),
    ];
    const strayStep = {
      kind: "targetChoice",
      holeId: triggeredUseFollowUp(
        { attackRollHoleId: roll.holeId, outcome: "attackHit" },
        sneakAttackProcedureRef,
        "target",
        "targetChoice",
      ).holeId,
      value: goblinId,
    } as const;
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...hitFills,
          attackDamageUseDecisionFill(roll.holeId, sneakAttackProcedureRef),
          strayStep,
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "A fill names a triggered use step the attackHit outcome did not ask for.",
    });
  });

  test("Sneak Attack damage dice are doubled on critical hits", () => {
    const allyId = combatantId("critical-ally");
    const state = startBattleRight({
      battleId: battleId("battle-sneak-attack-critical"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "rogue", level: 1 }],
          unitFeatures: [sneakAttackFeature()],
          characterUnitRefs: sneakAttackUnitRefs(),
          attack: testDaggerAttack(),
        }),
        characterSeed({
          combatantId: allyId,
          displayName: "Critical Ally",
          initiative: 10,
          attack: null,
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const subject = fighterAttackSubject(state, "Dagger");
    const target = attackInitialTargetHole(state, subject);
    const roll = attackRollHoleAfterTarget(state, target, subject);
    const sneakAttackProcedureRef = mechanicalSneakAttackProcedureRef(
      state,
      fighterId,
    );
    const takeSneakAttack = attackDamageUseDecisionFill(
      roll.holeId,
      sneakAttackProcedureRef,
    );
    const hitFills = [
      attackTargetFill(
        target,
        subject.actorId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
        [allyBesideTargetFactForTest(target, goblinId, allyId)],
      ),
      attackRollFill(roll, {
        total: 20,
        naturalD20: 20,
      }),
      takeSneakAttack,
    ];
    const damage = requireHole(
      resolveBattleSubject({ state, subject, fills: hitFills }),
      "rolledDice",
    );

    const hit = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...hitFills,
          damageRollFillWithGroups(damage, [
            [1, 1],
            [2, 2],
          ]),
        ],
      }),
    );

    expect(hit.snapshot.combatants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ combatantId: goblinId, hp: 1 }),
      ]),
    );
  });

  test("attack sight witnesses compose into attack-roll mode", () => {
    const state = startBattleRight({
      battleId: battleId("battle-attack-sight-witnesses"),
      combatants: [
        characterSeed({ initiative: 20, attack: testDaggerAttack() }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const subject = fighterAttackSubject(state, "Dagger");
    const target = attackInitialTargetHole(state, subject);

    const attackerCannotSeeTarget = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          attackTargetFill(
            target,
            fighterId,
            goblinId,
            attackExecutionSelectionForSubjectForTest(subject),
            [
              {
                kind: "attackAttackerCannotSeeTarget",
                attackerId: fighterId,
                targetId: goblinId,
              },
            ],
          ),
        ],
      }),
      "attackRoll",
    );
    expect(attackerCannotSeeTarget).toMatchObject({
      rollMode: "disadvantage",
    });

    const targetCannotSeeAttacker = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          attackTargetFill(
            target,
            fighterId,
            goblinId,
            attackExecutionSelectionForSubjectForTest(subject),
            [
              {
                kind: "attackTargetCannotSeeAttacker",
                attackerId: fighterId,
                targetId: goblinId,
              },
            ],
          ),
        ],
      }),
      "attackRoll",
    );
    expect(targetCannotSeeAttacker).toMatchObject({ rollMode: "advantage" });

    const mutualUnseen = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          attackTargetFill(
            target,
            fighterId,
            goblinId,
            attackExecutionSelectionForSubjectForTest(subject),
            [
              {
                kind: "attackAttackerCannotSeeTarget",
                attackerId: fighterId,
                targetId: goblinId,
              },
              {
                kind: "attackTargetCannotSeeAttacker",
                attackerId: fighterId,
                targetId: goblinId,
              },
            ],
          ),
        ],
      }),
      "attackRoll",
    );
    expect(mutualUnseen).toHaveProperty("rollMode", "normal");
  });

  test("mutual unseen cancellation lets Sneak Attack use the ally-within-5-feet branch", () => {
    const allyId = combatantId("sight-sneak-ally");
    const state = startBattleRight({
      battleId: battleId("battle-sneak-attack-mutual-unseen-ally"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "rogue", level: 1 }],
          unitFeatures: [sneakAttackFeature()],
          characterUnitRefs: sneakAttackUnitRefs(),
          attack: testDaggerAttack(),
        }),
        characterSeed({
          combatantId: allyId,
          displayName: "Sight Sneak Ally",
          initiative: 10,
          attack: null,
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const subject = fighterAttackSubject(state, "Dagger");
    const sneakAttackProcedureRef = mechanicalSneakAttackProcedureRef(
      state,
      fighterId,
    );
    const target = attackInitialTargetHole(state, subject);
    const targetFillWithSight = attackTargetFill(
      target,
      fighterId,
      goblinId,
      attackExecutionSelectionForSubjectForTest(subject),
      [
        {
          kind: "attackAttackerCannotSeeTarget",
          attackerId: fighterId,
          targetId: goblinId,
        },
        {
          kind: "attackTargetCannotSeeAttacker",
          attackerId: fighterId,
          targetId: goblinId,
        },
        allyBesideTargetFactForTest(target, goblinId, allyId),
      ],
    );
    const roll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [targetFillWithSight],
      }),
      "attackRoll",
    );
    expect(roll).toHaveProperty("rollMode", "normal");
    const hitFills = [
      targetFillWithSight,
      attackRollFill(roll, { total: 20, naturalD20: 15 }),
      attackDamageUseDecisionFill(roll.holeId, sneakAttackProcedureRef),
    ];
    const damage = requireHole(
      resolveBattleSubject({ state, subject, fills: hitFills }),
      "rolledDice",
    );

    const damageFills = [
      ...hitFills,
      damageRollFillWithGroups(damage, [[4], [4]]),
    ];
    const disposition = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: damageFills,
      }),
      "attackDamageDisposition",
    );
    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...damageFills,
          attackDamageDispositionFill(disposition, { kind: "ordinaryDamage" }),
        ],
      }),
    );

    expect(
      resolved.state.currentTurnResources.attackDamageRidersUsedThisTurn,
    ).toEqual([
      {
        attackerId: fighterId,
        procedureRef: sneakAttackProcedureRef,
      },
    ]);
  });

  test("Sneak Attack once-per-turn usage is scoped to the attacking creature", () => {
    const secondRogueId = combatantId("second-rogue");
    const allyId = combatantId("second-rogue-ally");
    const state = startBattleRight({
      battleId: battleId("battle-sneak-attack-two-rogues"),
      combatants: [
        characterSeed({
          combatantId: secondRogueId,
          displayName: "Second Rogue",
          initiative: 20,
          classLevels: [{ className: "rogue", level: 1 }],
          unitFeatures: [sneakAttackFeature()],
          characterUnitRefs: sneakAttackUnitRefs(),
          attack: testDaggerAttack(),
        }),
        characterSeed({
          combatantId: allyId,
          displayName: "Second Rogue Ally",
          initiative: 10,
          attack: null,
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const secondRogueSubject = characterAttackSubjectForTest(
      state,
      secondRogueId,
      "Dagger",
    );
    const secondRogueSneakAttackProcedureRef =
      mechanicalSneakAttackProcedureRef(state, secondRogueId);
    const usedByDifferentRogue = {
      ...state,
      currentTurnResources: {
        ...state.currentTurnResources,
        attackDamageRidersUsedThisTurn: [
          {
            attackerId: fighterId,
            procedureRef: secondRogueSneakAttackProcedureRef,
          },
        ],
      },
    } satisfies BattleState;
    const target = attackInitialTargetHole(
      usedByDifferentRogue,
      secondRogueSubject,
    );
    const allyBeside = [allyBesideTargetFactForTest(target, goblinId, allyId)];
    const roll = attackRollHoleAfterTarget(
      usedByDifferentRogue,
      target,
      secondRogueSubject,
      goblinId,
      allyBeside,
    );
    const damageUse = attackDamageUseHoleAfterHit(
      usedByDifferentRogue,
      target,
      roll,
      { total: 15, naturalD20: 10 },
      secondRogueSubject,
      goblinId,
      allyBeside,
    );

    expect(damageUse).toMatchObject({
      actorId: secondRogueId,
      useRef: secondRogueSneakAttackProcedureRef,
    });
  });

  test("class riders without admitted support profiles remain gated", () => {
    const oldClassRiders = [
      ["rogue_evasion", "Rogue Evasion"],
      ["rogue_uncanny_dodge", "Uncanny Dodge"],
      ["bard_cutting_words", "Cutting Words"],
    ] as const;
    const session = startBattleSessionRight({
      battleId: battleId("battle-old-class-riders-support-gated"),
      combatants: [
        characterSeed({
          initiative: 20,
          resources: oldClassRiders.map(([unitId, name]) =>
            unsupportedClassRiderResource(unitId, name),
          ),
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });

    const discoveredUnitIds = discoverBattleActs(session).flatMap((act) =>
      act.subject.tag === "unitFeature"
        ? [battleActUnitPresentation(act)?.unitId]
        : [],
    );
    expect(discoveredUnitIds).toEqual([]);
  });
});
