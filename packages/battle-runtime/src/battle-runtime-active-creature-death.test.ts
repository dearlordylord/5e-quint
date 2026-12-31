// KERNEL-COVERAGE: parity-witness BATTLE.COMPOSITION.SHARED_TURN_START
import { movementFeet } from "@dnd/shared/types";
import { expect, test } from "vitest";
import { zeroHpLifecycleIsTerminal } from "./battle-reducer/creature-state-leaves.ts";
import { statBlockLegendaryActionWindowIsOpen } from "./battle-reducer/creature-state-execution.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import { startBattleOpeningTurn } from "./battle-start.ts";
import {
  applyIsolatedHpDamageForTest,
  attackDamageDispositionFill,
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  battleFrontierInterruptDecisionForState,
  battleId,
  characterSeed,
  damageRollFillWithGroups,
  deathSavingThrowFill,
  discoverBattleActCandidates,
  endTurn,
  fighterAttackSubject,
  fighterId,
  goblinId,
  interruptDecisionFill,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  reactionChoiceWithSubject,
  requireHole,
  requireNeedsHoles,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  startBattleRight,
  startBattleSessionRight,
  startTurn,
  statBlockCreatureInit,
  testLongswordAttack,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";
import { combatantId } from "./identity.ts";

test("a fatal Death Saving Throw advances to the next living actor's start", () => {
  const session = startBattleSessionRight({
    battleId: battleId("fatal-death-saving-throw"),
    combatants: [
      characterSeed({ initiative: 10 }),
      statBlockCreatureInit({ initiative: 20 }),
    ],
  });
  const { state: battle } = session;
  const fighter = battle.combatants.get(fighterId);
  if (fighter === undefined) throw new Error("Expected the Fighter.");
  const atZero = applyIsolatedHpDamageForTest(fighter, Number(fighter.hp), {
    deathFailuresAtZeroHp: 1,
  });
  const dying = applyIsolatedHpDamageForTest(atZero, 1, {
    deathFailuresAtZeroHp: 2,
  });
  const beforeEndTurn = {
    ...battle,
    combatants: new Map(battle.combatants).set(fighterId, dying),
  };

  const waiting = requireNeedsHoles(
    endTurn({ state: beforeEndTurn, actorId: goblinId }),
  );
  const deathSave = requireHole(waiting, "deathSavingThrow");
  const result = requireResolved(
    endTurn({
      state: waiting.state,
      actorId: goblinId,
      fills: [deathSavingThrowFill(deathSave, 6)],
    }),
  );

  expect(result.state.combatants.get(fighterId)).toMatchObject({
    zeroHpLifecycle: { deathSaves: { tag: "dead" } },
  });
  expect(result.snapshot).toMatchObject({ currentActorId: goblinId, round: 2 });
  expect(
    discoverBattleActCandidates(result.state).map(({ subject }) => subject),
  ).toEqual([
    { tag: "runtimeCommand", actorId: goblinId, command: "startTurn" },
  ]);

  expect(
    startBattleOpeningTurn(
      battleRuntimeSessionWithState(session, result.state),
    ),
  ).toMatchObject({
    _tag: "Failure",
    failure: { kind: "openingTurnStartInvalid", combatantId: goblinId },
  });
  const started = requireResolved(
    startTurn({ state: result.state, actorId: goblinId }),
  );
  expect(started.state.currentTurnStart).toBe("started");
});

test("a fatal Opportunity Attack passes the interrupted mover's turn", () => {
  const bystanderId = combatantId("bystander");
  const beforeDash = startBattleRight({
    battleId: battleId("fatal-opportunity-attack"),
    combatants: [
      characterSeed({ initiative: 10, attack: testLongswordAttack() }),
      statBlockCreatureInit({ initiative: 20, currentHp: 1 }),
      characterSeed({ combatantId: bystanderId, initiative: 5 }),
    ],
  });
  const state = requireResolved(
    resolveBattleSubject({
      state: beforeDash,
      subject: {
        tag: "action",
        actorId: goblinId,
        action: "dash",
        speedKind: "walk",
      },
      fills: [],
    }),
  ).state;
  expect(state.currentTurnResources.actionTakenThisTurn).toBe(true);
  expect(
    Number(state.currentTurnResources.dashMovementBonusFeet),
  ).toBeGreaterThan(0);
  const move: BattleSubject = {
    tag: "runtimeCommand",
    actorId: goblinId,
    command: "move",
  };
  const movement = requireHole(
    resolveBattleSubject({ state, subject: move, fills: [] }),
    "movement",
  );
  const attack = fighterAttackSubject(state, "Longsword");
  const reactionWindow = requireNeedsHoles(
    resolveBattleSubject({
      state,
      subject: move,
      fills: [
        movementFill(movement, {
          distanceFeet: 5,
          provokedOpportunityAttacks: [
            {
              reactorId: fighterId,
              distanceFeet: movementFeet(5),
              ...attackExecutionSelectionForSubjectForTest(attack),
            },
          ],
        }),
      ],
    }),
  );
  const decision = battleFrontierInterruptDecisionForState(
    reactionWindow.state,
  );
  if (decision === null)
    throw new Error("Expected an Opportunity Attack decision.");
  const opportunity = reactionChoiceWithSubject(decision.choices);
  const waitingForRoll = requireNeedsHoles(
    resolveBattleInterrupt({
      state: reactionWindow.state,
      fill: interruptDecisionFill(decision.decisionHole, {
        kind: "resolve",
        responderId: fighterId,
        choice: opportunityAttackProcedureSelectionForTest(opportunity),
      }),
    }),
  );
  const attackRoll = attackRollFill(requireHole(waitingForRoll, "attackRoll"), {
    total: 20,
    naturalD20: 15,
  });
  const waitingForDamage = requireNeedsHoles(
    resolveBattleSubject({
      state: waitingForRoll.state,
      subject: opportunity.subject,
      fills: [attackRoll],
    }),
  );
  expect(waitingForDamage.snapshot.currentActorId).toBe(goblinId);
  const damage = damageRollFillWithGroups(
    requireHole(waitingForDamage, "rolledDice"),
    [[6]],
  );
  const waitingForDisposition = requireNeedsHoles(
    resolveBattleSubject({
      state: waitingForDamage.state,
      subject: opportunity.subject,
      fills: [attackRoll, damage],
    }),
  );
  const disposition = attackDamageDispositionFill(
    requireHole(waitingForDisposition, "attackDamageDisposition"),
    { kind: "ordinaryDamage" },
  );
  const result = requireResolved(
    resolveBattleSubject({
      state: waitingForDisposition.state,
      subject: opportunity.subject,
      fills: [attackRoll, damage, disposition],
    }),
  );

  const goblin = result.state.combatants.get(goblinId);
  if (goblin === undefined)
    throw new Error("Expected the mover to stay in Initiative.");
  expect(zeroHpLifecycleIsTerminal(goblin)).toBe(true);
  expect(result.state.currentTurnResources).toMatchObject({
    actionTakenThisTurn: false,
    dashMovementBonusFeet: movementFeet(0),
  });
  expect(result.state.interruptStack).toEqual([]);
  expect(result.snapshot).toMatchObject({
    currentActorId: fighterId,
    round: 1,
  });
  expect(
    discoverBattleActCandidates(result.state).map(({ subject }) => subject),
  ).toEqual([
    { tag: "runtimeCommand", actorId: fighterId, command: "startTurn" },
  ]);

  // A Legendary Action can follow the turn that the death ended.
  const started = requireResolved(
    startTurn({ state: result.state, actorId: fighterId }),
  );
  expect(statBlockLegendaryActionWindowIsOpen(started.state, bystanderId)).toBe(
    true,
  );
});
