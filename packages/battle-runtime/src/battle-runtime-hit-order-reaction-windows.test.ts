// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.stunning-strike
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import { unitId as parseUnitId } from "@dnd/shared/game-facts";
import { battleObjectId } from "./identity.ts";
import { greatWeaponFightingUnitId } from "./unit-profile-admission-catalog.test-support.ts";
import { greatWeaponFightingBattleUnitRef } from "./unit-profile-admission-feature-fixture.test-support.ts";
import { classLevel, difficultyClass, movementFeet } from "@dnd/shared/types";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import type { BattleFill, BattleHole } from "./battle-state-execution.ts";
import {
  battleOpenHandTechniqueSupportForUnit,
  battleStunningStrikeSupportForUnit,
} from "./unit-feature-support.ts";
import {
  attackDamageDispositionFill,
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  attackTargetFill,
  damageRollFill,
  damageRollFillWithGroups,
  grappleOutcomeFill,
  grapplerUnitRefs,
  fighterAttackSubject,
  masteryToppleUnitRefs,
  quarterstaffWeaponMasterySelections,
  reactionChoiceWithSubject,
  testQuarterstaffAttack,
  withSimultaneousEffectOrder,
  battleFrontierInterruptDecisionForState,
  battleId,
  cantripSpellInvocationRef,
  characterSeed,
  discoverBattleActCandidates,
  endTurn,
  fighterId,
  goblinId,
  hasCondition,
  interruptDecisionFill,
  monksFocusResource,
  requireCharacterSpellProcedureRefForTest,
  requireCharacterUnitProcedureRefForTest,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  resolveReadySpellForTest,
  savingThrowOutcomeFill,
  simultaneousEffectOrderFill,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  testCharacterD20Statistics,
  transactionHoleForTest,
  triggeredUseDecisionFill,
  unitLibrary,
  wizardId,
  wizardSpellcasting,
  type BattleState,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";

// "Playing the Game", Reactions: "A Reaction is an instant response to a
// trigger of some kind". A failed save from a step of a hit's order is such a
// trigger: its Reaction window opens at that step, and the order goes on from
// the next step once the window closes.
describe("battle runtime: Reaction windows at a step of a hit's order", () => {
  test("Stunning Strike's failed save before the damage opens a saveFailed window, then the order goes on to the damage", () => {
    const hit = stunningStrikeHit();
    const saveFailed = resolveBattleSubject({
      state: hit.state,
      subject: hit.subject,
      fills: hit.fills,
    });

    expect(saveFailed).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "interruptDecision",
        trigger: "saveFailed",
      },
    });
    if (saveFailed.tag !== "needsHoles") {
      throw new Error(`Expected a saveFailed window, got ${saveFailed.tag}.`);
    }
    // The window opens on the battle as the step left it.
    expect(goblinStunned(saveFailed.state)).toBe(true);
    expect(focusUsesRemaining(saveFailed.state)).toBe(1);

    // The Monk's Unarmed Strike deals fixed damage, so the order goes on to
    // the damage and the attack ends.
    const resolved = requireResolved(
      resolveBattleInterrupt({
        state: saveFailed.state,
        fill: interruptDecisionFill(
          battleFrontierInterruptDecisionForState(saveFailed.state)!
            .decisionHole,
          { kind: "decline", responderId: wizardId },
        ),
      }),
    );

    expect(goblinStunned(resolved.state)).toBe(true);
    expect(focusUsesRemaining(resolved.state)).toBe(1);
    expect(
      resolved.state.currentTurnResources.stunningStrikesUsedThisTurn,
    ).toHaveLength(1);
    expect(Number(resolved.state.combatants.get(goblinId)?.hp)).toBeLessThan(
      Number(hit.state.combatants.get(goblinId)?.hp),
    );
  });

  test("a save rolled with Advantage stays accepted once its window closes", () => {
    const hit = stunningStrikeHit({ goblinSavesWithAdvantage: true });
    if (hit.save === null) throw new Error("Expected the save.");
    expect(hit.save).toMatchObject({
      targetRollModes: [{ targetId: goblinId, rollMode: "advantage" }],
    });
    const window = requireWindow(
      resolveBattleSubject({
        state: hit.state,
        subject: hit.subject,
        fills: [
          ...hit.fillsBeforeSave,
          savingThrowOutcomeFill(hit.save, [
            {
              targetId: goblinId,
              succeeded: false,
              naturalD20: 4,
              rollMode: "advantage",
            },
          ]),
        ],
      }),
    );

    const resolved = requireResolved(declineWindow(window.state));
    expect(goblinStunned(resolved.state)).toBe(true);
    expect(goblinHpOf(resolved.state)).toBeLessThan(goblinHpOf(hit.state));
  });

  test("Stunning Strike's failed save ordered after the damage opens a saveFailed window after the damage", () => {
    const hit = stunningStrikeHit({ damageFirst: true });
    const save = requireHole(
      resolveBattleSubject({
        state: hit.state,
        subject: hit.subject,
        fills: hit.fillsBeforeSave,
      }),
      "savingThrowOutcome",
    );
    const saveFailed = resolveBattleSubject({
      state: hit.state,
      subject: hit.subject,
      fills: [...hit.fillsBeforeSave, goblinSave(save, false)],
    });

    expect(saveFailed).toMatchObject({
      tag: "needsHoles",
      frontier: { kind: "interruptDecision", trigger: "saveFailed" },
    });
    if (saveFailed.tag !== "needsHoles") {
      throw new Error(`Expected a saveFailed window, got ${saveFailed.tag}.`);
    }
    expect(goblinStunned(saveFailed.state)).toBe(true);
    expect(Number(saveFailed.state.combatants.get(goblinId)?.hp)).toBeLessThan(
      Number(hit.state.combatants.get(goblinId)?.hp),
    );

    const declined = requireResolved(
      resolveBattleInterrupt({
        state: saveFailed.state,
        fill: interruptDecisionFill(
          battleFrontierInterruptDecisionForState(saveFailed.state)!
            .decisionHole,
          { kind: "decline", responderId: wizardId },
        ),
      }),
    );
    expect(goblinStunned(declined.state)).toBe(true);
    expect(focusUsesRemaining(declined.state)).toBe(1);
  });

  // RAW rules-glossary.md, "Grappling": the condition ends "if the grappler has
  // the Incapacitated condition", which Stunned gives.
  test("Stunning Strike's failed save after the damage ends the target's grapple before the window opens", () => {
    const hit = stunningStrikeHit({
      damageFirst: true,
      grappledByGoblin: true,
    });
    expect(hit.state.grapples).toHaveLength(1);
    const save = requireHole(
      resolveBattleSubject({
        state: hit.state,
        subject: hit.subject,
        fills: hit.fillsBeforeSave,
      }),
      "savingThrowOutcome",
    );
    const resolveSave = (succeeded: boolean) =>
      resolveBattleSubject({
        state: hit.state,
        subject: hit.subject,
        fills: [...hit.fillsBeforeSave, goblinSave(save, succeeded)],
      });

    const saveFailed = resolveSave(false);
    if (saveFailed.tag !== "needsHoles") {
      throw new Error(`Expected a saveFailed window, got ${saveFailed.tag}.`);
    }
    expect(saveFailed.state.grapples).toEqual([]);
    expect(requireResolved(resolveSave(true)).state.grapples).toEqual(
      hit.state.grapples,
    );
  });

  test("a successful save opens no window", () => {
    const hit = stunningStrikeHit();
    const succeeded = resolveBattleSubject({
      state: hit.state,
      subject: hit.subject,
      fills: [...hit.fillsBeforeSave, goblinSave(hit.save, true)],
    });

    expect(succeeded.tag).toBe("resolved");
  });

  test("a Readied spell released at the failed save is cast, then the order goes on to the damage", () => {
    const hit = stunningStrikeHit();
    const saveFailed = resolveBattleSubject({
      state: hit.state,
      subject: hit.subject,
      fills: hit.fills,
    });
    if (saveFailed.tag !== "needsHoles") {
      throw new Error(`Expected a saveFailed window, got ${saveFailed.tag}.`);
    }
    const release = reactionChoiceWithSubject(
      battleFrontierInterruptDecisionForState(saveFailed.state)!.choices,
    );
    if (
      release.subject.tag !== "runtimeCommand" ||
      release.subject.command !== "releaseReadiedSpell"
    ) {
      throw new Error("Expected the Readied Ray of Frost's release.");
    }
    const released = resolveBattleInterrupt({
      state: saveFailed.state,
      fill: interruptDecisionFill(
        battleFrontierInterruptDecisionForState(saveFailed.state)!.decisionHole,
        {
          kind: "resolve",
          responderId: wizardId,
          choice: {
            kind: "releaseReadiedSpell",
            procedureRef: release.subject.procedureRef,
            fills: [],
          },
        },
      ),
    });
    const raySubject = release.subject;
    const rayTarget = requireHole(released, "targetChoice");
    if (released.tag !== "needsHoles") {
      throw new Error(`Expected the Ray's target, got ${released.tag}.`);
    }
    const rayRoll = requireHole(
      resolveBattleSubject({
        state: released.state,
        subject: raySubject,
        fills: [targetFill(rayTarget, goblinId)],
      }),
      "attackRoll",
    );
    const rayRolled = [
      targetFill(rayTarget, goblinId),
      // Attack rolls against the Stunned Goblin have Advantage.
      attackRollFill(rayRoll, {
        total: 20,
        naturalD20: 15,
        rollMode: "advantage",
      }),
    ];
    const rayDamage = requireHole(
      resolveBattleSubject({
        state: released.state,
        subject: raySubject,
        fills: rayRolled,
      }),
      "rolledDice",
    );

    // The Monk's attack goes on from the step after Stunning Strike: its
    // fixed damage, which ends it.
    const resumed = requireResolved(
      resolveBattleSubject({
        state: released.state,
        subject: raySubject,
        fills: [...rayRolled, damageRollFill(rayDamage, 1)],
      }),
    );

    const hpBefore = Number(hit.state.combatants.get(goblinId)?.hp);
    const monkDamage =
      hpBefore -
      Number(
        requireResolved(
          resolveBattleInterrupt({
            state: saveFailed.state,
            fill: interruptDecisionFill(
              battleFrontierInterruptDecisionForState(saveFailed.state)!
                .decisionHole,
              { kind: "decline", responderId: wizardId },
            ),
          }),
        ).state.combatants.get(goblinId)?.hp,
      );
    expect(Number(resumed.state.combatants.get(goblinId)?.hp)).toBe(
      hpBefore - 1 - monkDamage,
    );
    expect(goblinStunned(resumed.state)).toBe(true);
    expect(focusUsesRemaining(resumed.state)).toBe(1);
    expect(resumed.state.readiedSpells.has(wizardId)).toBe(false);
    expect(resumed.state.interruptStack).toEqual([]);
  });

  test("Topple's failed save opens a saveFailed window, and the order then asks for the damage roll", () => {
    const state = turnWithReadiedRay({
      initiative: 20,
      characterUnitRefs: masteryToppleUnitRefs(),
      weaponMasteries: quarterstaffWeaponMasterySelections(),
      attack: testQuarterstaffAttack(),
    });
    const subject = fighterAttackSubject(state, "Quarterstaff");
    const targetHole = attackInitialTargetHole(state, subject);
    const rollHole = attackRollHoleAfterTarget(state, targetHole, subject);
    const rolled = [
      targetFill(targetHole, goblinId),
      attackRollFill(rollHole, { total: 15, naturalD20: 10 }),
    ];
    const ordered = withSimultaneousEffectOrder(
      resolveBattleSubject({ state, subject, fills: rolled }),
      rolled,
    );
    const decision = requireHole(
      resolveBattleSubject({ state, subject, fills: ordered }),
      "triggeredUseDecision",
    );
    const useTopple = triggeredUseDecisionFill(decision, "use");
    const save = requireHole(
      resolveBattleSubject({ state, subject, fills: [...ordered, useTopple] }),
      "savingThrowOutcome",
    );
    const fills = [...ordered, useTopple, goblinSave(save, false)];
    const saveFailed = resolveBattleSubject({ state, subject, fills });

    expect(saveFailed).toMatchObject({
      tag: "needsHoles",
      frontier: { kind: "interruptDecision", trigger: "saveFailed" },
    });
    if (saveFailed.tag !== "needsHoles") {
      throw new Error(`Expected a saveFailed window, got ${saveFailed.tag}.`);
    }
    expect(goblinHasCondition(saveFailed.state, "prone")).toBe(true);

    const declined = resolveBattleInterrupt({
      state: saveFailed.state,
      fill: interruptDecisionFill(
        battleFrontierInterruptDecisionForState(saveFailed.state)!.decisionHole,
        { kind: "decline", responderId: wizardId },
      ),
    });
    // The attack roll stands as rolled: the Prone target's Advantage on
    // attack rolls against it does not reach back to it.
    const damage = requireHole(declined, "rolledDice");
    if (declined.tag !== "needsHoles") {
      throw new Error(`Expected the damage roll, got ${declined.tag}.`);
    }
    const resolved = requireResolved(
      resolveBattleSubject({
        state: declined.state,
        subject,
        fills: [...fills, damageRollFill(damage, 1)],
      }),
    );
    expect(goblinHasCondition(resolved.state, "prone")).toBe(true);
    expect(Number(resolved.state.combatants.get(goblinId)?.hp)).toBeLessThan(
      Number(state.combatants.get(goblinId)?.hp),
    );
    expect(resolved.state.interruptStack).toEqual([]);
  });

  test("a host answers the damage roll after Topple's window with only its new answer, and the attack ends", () => {
    const session = turnSessionWithReadiedRay({
      initiative: 20,
      characterUnitRefs: masteryToppleUnitRefs(),
      weaponMasteries: quarterstaffWeaponMasterySelections(),
      attack: testQuarterstaffAttack(),
    });
    const { state } = session;
    const subject = fighterAttackSubject(state, "Quarterstaff");
    const targetHole = attackInitialTargetHole(state, subject);
    const rollHole = attackRollHoleAfterTarget(state, targetHole, subject);
    const rolled = [
      targetFill(targetHole, goblinId),
      attackRollFill(rollHole, { total: 15, naturalD20: 10 }),
    ];
    const ordered = withSimultaneousEffectOrder(
      resolveBattleSubject({ state, subject, fills: rolled }),
      rolled,
    );
    const useTopple = triggeredUseDecisionFill(
      requireHole(
        resolveBattleSubject({ state, subject, fills: ordered }),
        "triggeredUseDecision",
      ),
      "use",
    );
    const save = requireHole(
      resolveBattleSubject({ state, subject, fills: [...ordered, useTopple] }),
      "savingThrowOutcome",
    );
    const window = settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject,
        fills: [...ordered, useTopple, goblinSave(save, false)],
      },
    });
    if (window.tag !== "needsHoles")
      throw new Error(`Expected the saveFailed window, got ${window.tag}.`);
    const declined = settleBattleRuntimeTransaction({
      session: window.resolution.session,
      transaction: window.transaction,
      operation: {
        kind: "interruptDecision",
        fill: interruptDecisionFill(
          battleFrontierInterruptDecisionForState(
            window.resolution.session.state,
          )!.decisionHole,
          { kind: "decline", responderId: wizardId },
        ),
      },
    });
    if (declined.tag !== "needsHoles")
      throw new Error(`Expected the damage roll, got ${declined.tag}.`);
    // The host sends only the roll: the order and Topple's decision it sent
    // before the window are the transaction's, and are not taken twice.
    const settled = settleBattleRuntimeTransaction({
      session: declined.resolution.session,
      transaction: declined.transaction,
      operation: {
        kind: "ordinarySubject",
        subject,
        fills: [
          damageRollFill(transactionHoleForTest(declined, "rolledDice"), 1),
        ],
      },
    });

    expect(settled.tag).toBe("settled");
    if (settled.tag !== "settled")
      throw new Error(`Expected the attack to end, got ${settled.tag}.`);
    expect(goblinHasCondition(settled.session.state, "prone")).toBe(true);
    expect(goblinHpOf(settled.session.state)).toBeLessThan(goblinHpOf(state));
  });

  test("two uses before the damage: each failed save opens its window, the second on the replay after the first", () => {
    const hit = grapplingMonkHit([
      "Stunning Strike",
      "Punch and Grab",
      "The attack's damage",
    ]);
    const firstWindow = requireWindow(
      resolveBattleSubject({
        state: hit.state,
        subject: hit.subject,
        fills: hit.fills,
      }),
    );
    expect(goblinStunned(firstWindow.state)).toBe(true);
    const declinedFirst = declineWindow(firstWindow.state);

    // The order goes on with Punch and Grab, asked through the replay.
    const punchAndGrab = requireHole(declinedFirst, "triggeredUseDecision");
    expect(punchAndGrab).toMatchObject({ label: "Punch and Grab" });
    if (declinedFirst.tag !== "needsHoles") {
      throw new Error(`Expected Punch and Grab, got ${declinedFirst.tag}.`);
    }
    const usePunchAndGrab = triggeredUseDecisionFill(punchAndGrab, "use");
    const grapple = requireHole(
      resolveBattleSubject({
        state: declinedFirst.state,
        subject: hit.subject,
        fills: [...hit.fills, usePunchAndGrab],
      }),
      "grappleOutcome",
    );
    const secondWindow = requireWindow(
      resolveBattleSubject({
        state: declinedFirst.state,
        subject: hit.subject,
        fills: [
          ...hit.fills,
          usePunchAndGrab,
          grappleOutcomeFill(grapple, false),
        ],
      }),
    );
    expect(secondWindow.state.grapples).toHaveLength(1);
    expect(goblinHpOf(secondWindow.state)).toBe(goblinHpOf(hit.state));

    const resolved = requireResolved(declineWindow(secondWindow.state));
    expect(goblinStunned(resolved.state)).toBe(true);
    expect(resolved.state.grapples).toHaveLength(1);
    expect(goblinHpOf(resolved.state)).toBeLessThan(goblinHpOf(hit.state));
    expect(resolved.state.interruptStack).toEqual([]);
  });

  test("a use still ordered before the damage is skipped when the Reaction killed its target, and the damage is still dealt", () => {
    const hit = grapplingMonkHit([
      "Stunning Strike",
      "Punch and Grab",
      "The attack's damage",
    ]);
    const window = requireWindow(
      resolveBattleSubject({
        state: hit.state,
        subject: hit.subject,
        fills: hit.fills,
      }),
    );
    const killed = releaseRayAt(window.state, {
      critical: true,
      damage: [8, 8],
    });

    // Punch and Grab is not asked, and the attack ends with its damage.
    const resolved = requireResolved(killed);
    expect(goblinHpOf(resolved.state)).toBe(0);
    expect(resolved.state.grapples).toEqual([]);
    expect(resolved.state.interruptStack).toEqual([]);
  });

  test("after the damage: Stunning Strike's window opens, then the order asks for Punch and Grab", () => {
    const hit = grapplingMonkHit([
      "The attack's damage",
      "Stunning Strike",
      "Punch and Grab",
    ]);
    const window = requireWindow(
      resolveBattleSubject({
        state: hit.state,
        subject: hit.subject,
        fills: hit.fills,
      }),
    );
    expect(goblinHpOf(window.state)).toBeLessThan(goblinHpOf(hit.state));
    const declined = declineWindow(window.state);
    const punchAndGrab = requireHole(declined, "triggeredUseDecision");
    expect(punchAndGrab).toMatchObject({ label: "Punch and Grab" });
    if (declined.tag !== "needsHoles") {
      throw new Error(`Expected Punch and Grab, got ${declined.tag}.`);
    }
    const resolved = requireResolved(
      resolveBattleSubject({
        state: declined.state,
        subject: hit.subject,
        fills: [
          ...hit.fills,
          triggeredUseDecisionFill(punchAndGrab, "decline"),
        ],
      }),
    );
    expect(goblinStunned(resolved.state)).toBe(true);
    expect(resolved.state.grapples).toEqual([]);
    expect(resolved.state.interruptStack).toEqual([]);
  });

  test("the answers from before the window finish the attack when they arrive again", () => {
    const { answers, resubmit } = afterWindowBeforeKnockOut();
    const resolved = requireResolved(resubmit(structuredClone(answers)));
    expect(goblinHpOf(resolved.state)).toBe(1);
  });

  // "you can treat any 1 or 2 on a damage die as a 3" (Great Weapon Fighting):
  // without it, this damage doesn't drop the Goblin.
  test("a Great Weapon Fighting choice changed after the window is refused", () => {
    const { answers, resubmit } = afterWindowBeforeKnockOut();
    const changed = answers.map((fill) =>
      fill.kind === "rolledDice" &&
      fill.attackDamageDieFloorChoice !== undefined
        ? {
            ...fill,
            attackDamageDieFloorChoice: {
              ...fill.attackDamageDieFloorChoice,
              dice: [["decline" as const]],
            },
          }
        : fill,
    );
    expect(changed).not.toEqual(answers);
    expect(resubmit(changed)).toMatchObject({
      tag: "invalid",
      message: "Attack damage was filled twice.",
    });
  });

  test("a target's distance changed after the window is refused", () => {
    const { answers, resubmit } = afterWindowBeforeKnockOut();
    const changed = answers.map((fill) =>
      fill.kind === "targetChoice"
        ? {
            ...fill,
            spatialFacts: (fill.spatialFacts ?? []).map((fact) =>
              fact.kind === "attackTargetDistance"
                ? { ...fact, distanceFeet: movementFeet(0) }
                : fact,
            ),
          }
        : fill,
    );
    expect(changed).not.toEqual(answers);
    expect(resubmit(changed)).toMatchObject({
      tag: "invalid",
      message: "Attack target was filled twice.",
    });
  });

  // The attacker's order of the hit's effects is an order, not a set.
  test("the hit's effects in another order after the window are refused", () => {
    const { answers, resubmit } = afterWindowBeforeKnockOut();
    const changed = answers.map((fill): BattleFill => {
      if (fill.kind !== "simultaneousEffectOrder") return fill;
      const [first, second, ...rest] = fill.value.effects;
      return { ...fill, value: { effects: [second, first, ...rest] } };
    });
    expect(changed).not.toEqual(answers);
    expect(resubmit(changed)).toMatchObject({
      tag: "invalid",
      message: "A simultaneous effect order was filled twice.",
    });
  });

  test("the hit still ends when the battle is saved and loaded at each question", () => {
    const { session, subject, answers } = quarterstaffHitBeforeKnockOut();
    // The damage is asked only once the window on the failed save has closed.
    const beforeWindow = answers.slice(0, -1);
    const damage = answers.slice(-1);
    const window = reopened(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: { kind: "ordinarySubject", subject, fills: beforeWindow },
      }),
    );
    const declined = settleBattleRuntimeTransaction({
      ...window,
      operation: {
        kind: "interruptDecision",
        fill: interruptDecisionFill(
          battleFrontierInterruptDecisionForState(window.session.state)!
            .decisionHole,
          { kind: "decline", responderId: wizardId },
        ),
      },
    });
    const struck = settleBattleRuntimeTransaction({
      ...reopened(declined),
      operation: { kind: "ordinarySubject", subject, fills: damage },
    });
    const knockOut = attackDamageDispositionFill(
      transactionHoleForTest(struck, "attackDamageDisposition"),
      { kind: "knockOut" },
    );
    expect(
      settleBattleRuntimeTransaction({
        ...reopened(struck),
        operation: { kind: "ordinarySubject", subject, fills: [knockOut] },
      }).tag,
    ).toBe("settled");
  });

  test("Open Hand Technique's Topple: a failed save opens a saveFailed window on a Flurry of Blows hit", () => {
    const state = turnWithReadiedRay({
      displayName: "Open Hand Monk",
      initiative: 20,
      attack: null,
      classLevels: [{ className: "monk", level: classLevel(3) }],
      knownLanguages: ["Common"],
      d20Statistics: testCharacterD20Statistics({ str: 16, wis: 16 }),
      resources: [monksFocusResource({ usesRemaining: 2 })],
      characterUnitRefs: [openHandTechniqueUnitRef()],
    });
    const flurry = requireResolved(
      resolveBattleSubject({
        state,
        subject: actSubject(
          state,
          (subject) =>
            subject.tag === "monkFocusOption" &&
            subject.option === "flurryOfBlows",
        ),
        fills: [],
      }),
    ).state;
    const subject = actSubject(
      flurry,
      (candidate) => candidate.tag === "monkFocusFlurryOfBlowsStrike",
    );
    const target = requireHole(
      resolveBattleSubject({ state: flurry, subject, fills: [] }),
      "targetChoice",
    );
    const roll = requireHole(
      resolveBattleSubject({
        state: flurry,
        subject,
        fills: [targetFill(target, goblinId)],
      }),
      "attackRoll",
    );
    const rolled = [
      targetFill(target, goblinId),
      attackRollFill(roll, { total: 20, naturalD20: 15 }),
    ];
    const ordered = withSimultaneousEffectOrder(
      resolveBattleSubject({ state: flurry, subject, fills: rolled }),
      rolled,
    );
    const decision = requireHole(
      resolveBattleSubject({ state: flurry, subject, fills: ordered }),
      "triggeredUseDecision",
    );
    const topple = triggeredUseDecisionFill(
      decision,
      "applyConditionOnFailedSave",
    );
    const save = requireHole(
      resolveBattleSubject({
        state: flurry,
        subject,
        fills: [...ordered, topple],
      }),
      "savingThrowOutcome",
    );
    const window = requireWindow(
      resolveBattleSubject({
        state: flurry,
        subject,
        fills: [...ordered, topple, goblinSave(save, false)],
      }),
    );
    expect(goblinHasCondition(window.state, "prone")).toBe(true);
    expect(goblinHpOf(window.state)).toBe(goblinHpOf(flurry));
    // The Flurry strike's damage is fixed, so declining the window deals it.
    const declined = requireResolved(declineWindow(window.state));
    expect(goblinHpOf(declined.state)).toBeLessThan(goblinHpOf(flurry));
    expect(goblinHasCondition(declined.state, "prone")).toBe(true);
    expect(declined.state.interruptStack).toEqual([]);
  });

  test("restoring a saved window refuses hit order progress that its attack's fills do not order before the damage", () => {
    const hit = stunningStrikeHit();
    const window = settleBattleRuntimeTransaction({
      session: monkSessionWithReadiedRay(),
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: hit.subject,
        fills: hit.fills,
      },
    });
    if (window.tag !== "needsHoles")
      throw new Error(`Expected the saveFailed window, got ${window.tag}.`);
    const saved = retainBattleRuntimeContinuation(
      window.resolution.session,
      window.transaction,
    );
    if (Result.isFailure(saved)) throw new Error(saved.failure);
    expect(
      Result.isSuccess(
        restoreBattleRuntimeContinuation(structuredClone(saved.success)),
      ),
    ).toBe(true);

    const corrupted = structuredClone(saved.success);
    const progress = corrupted.sessions
      .flatMap(({ state }) => state.interruptStack)
      .flatMap((entry) =>
        entry.kind === "interruptCheckpoint" &&
        entry.frame.continuation.kind === "replay" &&
        entry.frame.continuation.attackHitOrderProgress !== undefined
          ? [entry.frame.continuation.attackHitOrderProgress]
          : [],
      )[0];
    if (progress === undefined)
      throw new Error("Expected the saved hit's order progress.");
    Reflect.set(progress.resumeAfter, "useRef", "not-a-use-in-the-order");
    expect(restoreBattleRuntimeContinuation(corrupted)).toEqual(
      Result.fail(
        "Saved hit's order progress does not belong to its attack's fills.",
      ),
    );
  });
});

/**
 * The Monk's turn after the Wizard readied Ray of Frost for a failed save,
 * with the Monk's hit on the Goblin taking Stunning Strike, ordered before
 * the damage unless `damageFirst`.
 */
function stunningStrikeHit(
  input: {
    readonly damageFirst?: boolean;
    readonly grappledByGoblin?: boolean;
    readonly goblinSavesWithAdvantage?: boolean;
  } = {},
) {
  const readiedTurn = monkTurnWithReadiedRay();
  const monkTurn =
    input.goblinSavesWithAdvantage === true
      ? battleStateWithAllocatedEffectForTest({
          state: readiedTurn,
          ownerId: goblinId,
          effect: {
            kind: "savingThrowRollMode",
            ability: "con",
            mode: "advantage",
            sourceProcedureRef: monkAttackProcedureRef(readiedTurn),
            sourceCombatantId: goblinId,
            expiresAt: {
              kind: "duration",
              durationTicks: elapsedTimeTicks(10),
            },
          },
        })
      : readiedTurn;
  const state: BattleState =
    input.grappledByGoblin === true
      ? {
          ...monkTurn,
          grapples: [
            {
              grapplerId: goblinId,
              targetId: fighterId,
              escapeDc: difficultyClass(12),
              reachFeet: movementFeet(5),
              hand: "left",
            },
          ],
        }
      : monkTurn;
  const subject = attackSubject(state);
  const target = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const roll = requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [targetFill(target, goblinId)],
    }),
    "attackRoll",
  );
  const rolled = [
    targetFill(target, goblinId),
    attackRollFill(roll, { total: 20, naturalD20: 15 }),
  ];
  const order = requireHole(
    resolveBattleSubject({ state, subject, fills: rolled }),
    "simultaneousEffectOrder",
  );
  const ordered = [
    ...rolled,
    input.damageFirst === true
      ? simultaneousEffectOrderFill(order, [
          "The attack's damage",
          "Stunning Strike",
        ])
      : simultaneousEffectOrderFill(order),
  ];
  const decision = requireHole(
    resolveBattleSubject({ state, subject, fills: ordered }),
    "triggeredUseDecision",
  );
  const fillsBeforeSave = [
    ...ordered,
    triggeredUseDecisionFill(decision, "use"),
  ];
  if (input.damageFirst === true) {
    return {
      state,
      subject,
      fillsBeforeSave,
      save: null,
      fills: fillsBeforeSave,
    };
  }
  const save = requireHole(
    resolveBattleSubject({ state, subject, fills: fillsBeforeSave }),
    "savingThrowOutcome",
  );
  return {
    state,
    subject,
    fillsBeforeSave,
    save,
    fills: [...fillsBeforeSave, goblinSave(save, false)],
  };
}

function monkTurnWithReadiedRay(): BattleState {
  return monkSessionWithReadiedRay().state;
}

function monkSessionWithReadiedRay(): BattleRuntimeSession {
  return turnSessionWithReadiedRay({
    displayName: "Stunning Strike Monk",
    initiative: 20,
    attack: null,
    classLevels: [{ className: "monk", level: classLevel(5) }],
    knownLanguages: ["Common"],
    d20Statistics: testCharacterD20Statistics({
      str: 16,
      dex: 16,
      int: 16,
      wis: 16,
    }),
    resources: [monksFocusResource({ usesRemaining: 2 })],
    characterUnitRefs: [stunningStrikeUnitRef()],
  });
}

/**
 * The attacker's turn after the Wizard readied Ray of Frost for a failed
 * save, against the Goblin.
 */
function turnWithReadiedRay(
  attacker: Parameters<typeof characterSeed>[0],
): BattleState {
  return turnSessionWithReadiedRay(attacker).state;
}

/** {@link turnWithReadiedRay}'s state with its battle's admitted context. */
function turnSessionWithReadiedRay(
  attacker: Parameters<typeof characterSeed>[0],
  goblin: { readonly currentHp?: number } = {},
): BattleRuntimeSession {
  const session = startBattleSessionRight({
    battleId: battleId("battle-hit-order-reaction-windows"),
    combatants: [
      characterSeed({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 30,
        attack: null,
        spellcasting: wizardSpellcasting(),
      }),
      characterSeed(attacker),
      statBlockCreatureInit({ initiative: 10, ...goblin }),
    ],
  });
  const ready = requireResolved(
    resolveReadySpellForTest({
      state: session.state,
      actorId: wizardId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        wizardId,
        cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
      ),
      trigger: "saveFailed",
    }),
  );
  return battleRuntimeSessionForTest({
    state: requireResolved(endTurn({ state: ready.state, actorId: wizardId }))
      .state,
    context: session.context,
  });
}

function stunningStrikeUnitRef() {
  const unit = unitLibrary.requireUnit("monk_stunning_strike");
  const support = battleStunningStrikeSupportForUnit(unit);
  if (support === null || support === "unsupported") {
    throw new Error("Expected Stunning Strike support profile.");
  }
  return { unit, supportProfiles: [support] };
}

function attackSubject(state: BattleState): BattleSubject {
  const act = discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === "action" &&
      candidate.subject.action === "attack" &&
      candidate.subject.actorId === fighterId,
  );
  if (act === undefined) {
    throw new Error("Expected the Monk's attack action.");
  }
  return act.subject;
}

/** A bound procedure for a test effect to come from. */
function monkAttackProcedureRef(state: BattleState) {
  const subject = attackSubject(state);
  if (subject.tag !== "action" || subject.action !== "attack")
    throw new Error("Expected the Monk's attack action.");
  return subject.procedureRef;
}

/**
 * The Stunning Strike Monk's hit with Grappler's Punch and Grab too, in
 * `order`, both uses taken up to Stunning Strike's failed save.
 */
function grapplingMonkHit(order: readonly string[]) {
  const state = turnWithReadiedRay({
    displayName: "Grappling Monk",
    initiative: 20,
    attack: null,
    classLevels: [{ className: "monk", level: classLevel(5) }],
    knownLanguages: ["Common"],
    d20Statistics: testCharacterD20Statistics({
      str: 16,
      dex: 16,
      int: 16,
      wis: 16,
    }),
    resources: [monksFocusResource({ usesRemaining: 2 })],
    characterUnitRefs: [stunningStrikeUnitRef(), ...grapplerUnitRefs()],
  });
  const subject = attackSubject(state);
  const target = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const roll = requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [targetFill(target, goblinId)],
    }),
    "attackRoll",
  );
  const rolled = [
    targetFill(target, goblinId),
    attackRollFill(roll, { total: 20, naturalD20: 15 }),
  ];
  const orderHole = requireHole(
    resolveBattleSubject({ state, subject, fills: rolled }),
    "simultaneousEffectOrder",
  );
  const ordered = [...rolled, simultaneousEffectOrderFill(orderHole, order)];
  const decision = requireHole(
    resolveBattleSubject({ state, subject, fills: ordered }),
    "triggeredUseDecision",
  );
  expect(decision).toMatchObject({ label: "Stunning Strike" });
  const useStunningStrike = triggeredUseDecisionFill(decision, "use");
  const save = requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [...ordered, useStunningStrike],
    }),
    "savingThrowOutcome",
  );
  return {
    state,
    subject,
    fills: [...ordered, useStunningStrike, goblinSave(save, false)],
  };
}

/**
 * A Monk's two-handed Quarterstaff hit that drops the Goblin only with Great
 * Weapon Fighting, answered up to its damage. Stunning Strike comes first, and
 * its failed save opens the window.
 */
function quarterstaffHitBeforeKnockOut() {
  const session = turnSessionWithReadiedRay(
    {
      displayName: "Quarterstaff Monk",
      initiative: 20,
      attack: testQuarterstaffAttack(),
      selectedLoadout: {
        weapon: {
          itemId: battleObjectId("main:weapon_quarterstaff"),
          unitId: parseUnitId("weapon_quarterstaff"),
          grip: "two_handed",
        },
      },
      classLevels: [{ className: "monk", level: classLevel(5) }],
      d20Statistics: testCharacterD20Statistics({ str: 16, wis: 16 }),
      resources: [monksFocusResource({ usesRemaining: 2 })],
      characterUnitRefs: [
        stunningStrikeUnitRef(),
        greatWeaponFightingBattleUnitRef(),
      ],
    },
    { currentHp: 5 },
  );
  const { state } = session;
  const subject = fighterAttackSubject(state, "Quarterstaff");
  const answers: BattleFill[] = [];
  const hole = <Kind extends BattleHole["kind"]>(kind: Kind) =>
    requireHole(resolveBattleSubject({ state, subject, fills: answers }), kind);
  answers.push(attackTargetFill(hole("targetChoice"), fighterId, goblinId));
  answers.push(
    attackRollFill(hole("attackRoll"), { total: 20, naturalD20: 15 }),
  );
  answers.push(
    simultaneousEffectOrderFill(hole("simultaneousEffectOrder"), [
      "Stunning Strike",
      "The attack's damage",
    ]),
  );
  answers.push(triggeredUseDecisionFill(hole("triggeredUseDecision"), "use"));
  answers.push(goblinSave(hole("savingThrowOutcome"), false));
  const declined = declineWindow(
    requireWindow(resolveBattleSubject({ state, subject, fills: answers }))
      .state,
  );
  answers.push({
    ...damageRollFillWithGroups(requireHole(declined, "rolledDice"), [[1]]),
    attackDamageDieFloorChoice: {
      procedureRef: requireCharacterUnitProcedureRefForTest(
        session,
        fighterId,
        greatWeaponFightingUnitId,
      ),
      dice: [["apply"]],
    },
  });
  return { session, subject, answers };
}

/** {@link quarterstaffHitBeforeKnockOut} once the Wizard takes no Reaction. */
function afterWindowBeforeKnockOut() {
  const { session, subject, answers } = quarterstaffHitBeforeKnockOut();
  const window = requireWindow(
    resolveBattleSubject({ state: session.state, subject, fills: answers }),
  );
  const declined = declineWindow(window.state);
  const knockOut = attackDamageDispositionFill(
    requireHole(declined, "attackDamageDisposition"),
    { kind: "knockOut" },
  );
  return {
    answers,
    resubmit: (fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: declined.tag === "invalid" ? session.state : declined.state,
        subject,
        fills: [...fills, knockOut],
      }),
  };
}

/** The battle at a question, saved and loaded. */
function reopened(result: BattleRuntimeTransactionResult) {
  if (result.tag !== "needsHoles")
    throw new Error(`Expected a question, got ${result.tag}.`);
  const saved = Result.getOrThrow(
    retainBattleRuntimeContinuation(
      result.resolution.session,
      result.transaction,
    ),
  );
  return Result.getOrThrow(
    restoreBattleRuntimeContinuation(structuredClone(saved)),
  );
}

function requireWindow(
  result: ReturnType<typeof resolveBattleSubject>,
): Extract<ReturnType<typeof resolveBattleSubject>, { tag: "needsHoles" }> {
  expect(result).toMatchObject({
    tag: "needsHoles",
    frontier: { kind: "interruptDecision", trigger: "saveFailed" },
  });
  if (result.tag !== "needsHoles") {
    throw new Error(`Expected a saveFailed window, got ${result.tag}.`);
  }
  return result;
}

function declineWindow(state: BattleState) {
  return resolveBattleInterrupt({
    state,
    fill: interruptDecisionFill(
      battleFrontierInterruptDecisionForState(state)!.decisionHole,
      { kind: "decline", responderId: wizardId },
    ),
  });
}

/** The Wizard releases the Readied Ray of Frost at the Goblin, and it hits. */
function releaseRayAt(
  state: BattleState,
  ray: { readonly critical: boolean; readonly damage: readonly number[] },
) {
  const release = reactionChoiceWithSubject(
    battleFrontierInterruptDecisionForState(state)!.choices,
  );
  if (
    release.subject.tag !== "runtimeCommand" ||
    release.subject.command !== "releaseReadiedSpell"
  ) {
    throw new Error("Expected the Readied Ray of Frost's release.");
  }
  const released = resolveBattleInterrupt({
    state,
    fill: interruptDecisionFill(
      battleFrontierInterruptDecisionForState(state)!.decisionHole,
      {
        kind: "resolve",
        responderId: wizardId,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: release.subject.procedureRef,
          fills: [],
        },
      },
    ),
  });
  const raySubject = release.subject;
  const rayTarget = requireHole(released, "targetChoice");
  if (released.tag !== "needsHoles") {
    throw new Error(`Expected the Ray's target, got ${released.tag}.`);
  }
  const rayRoll = requireHole(
    resolveBattleSubject({
      state: released.state,
      subject: raySubject,
      fills: [targetFill(rayTarget, goblinId)],
    }),
    "attackRoll",
  );
  const rayRolled = [
    targetFill(rayTarget, goblinId),
    // Attack rolls against the Stunned Goblin have Advantage.
    attackRollFill(rayRoll, {
      total: 25,
      naturalD20: ray.critical ? 20 : 15,
      rollMode: "advantage",
    }),
  ];
  const rayDamage = requireHole(
    resolveBattleSubject({
      state: released.state,
      subject: raySubject,
      fills: rayRolled,
    }),
    "rolledDice",
  );
  return resolveBattleSubject({
    state: released.state,
    subject: raySubject,
    fills: [...rayRolled, damageRollFillWithGroups(rayDamage, [ray.damage])],
  });
}

function actSubject(
  state: BattleState,
  predicate: (subject: BattleSubject) => boolean,
): BattleSubject {
  const act = discoverBattleActCandidates(state).find((candidate) =>
    predicate(candidate.subject),
  );
  if (act === undefined) throw new Error("Expected the battle act.");
  return act.subject;
}

function openHandTechniqueUnitRef() {
  const unit = unitLibrary.requireUnit("monk_open_hand_technique");
  const support = battleOpenHandTechniqueSupportForUnit(unit);
  if (support === null || support === "unsupported") {
    throw new Error("Expected Open Hand Technique support profile.");
  }
  return { unit, supportProfiles: [support] };
}

function goblinHpOf(state: BattleState): number {
  return Number(state.combatants.get(goblinId)?.hp);
}

function goblinSave(
  hole: BattleHole | null,
  succeeded: boolean,
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  if (hole === null) throw new Error("Expected a Stunning Strike save hole.");
  return savingThrowOutcomeFill(hole, [
    { targetId: goblinId, succeeded, withoutRoll: true as const },
  ]);
}

function goblinStunned(state: BattleState): boolean {
  return goblinHasCondition(state, "stunned");
}

function goblinHasCondition(
  state: BattleState,
  condition: Parameters<typeof hasCondition>[1],
): boolean {
  const goblin = state.combatants.get(goblinId);
  return (
    goblin !== undefined &&
    hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, goblin), condition)
  );
}

function focusUsesRemaining(state: BattleState): number | undefined {
  const monk = state.combatants.get(fighterId);
  if (monk?.origin.kind !== "character") return undefined;
  return monk.origin.resources.find(
    (resource) => resource.usesRemaining !== undefined,
  )?.usesRemaining;
}
