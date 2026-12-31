// KERNEL-COVERAGE: parity-witness BATTLE.COMPOSITION.SHARED_TURN_START
// RAW: .references/srd-5.2.1/playing-the-game.md, "Take Turns": "Each
// participant in the battle takes a turn in Initiative order." Whoever comes
// after a creature that leaves on its own turn starts its turn like any other.
import { movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  askedHole,
  openedPlay,
  turnEnded,
  turnStarting,
} from "../battle-play.test-support.ts";
import { battleRuntimeSessionWithState } from "../battle-runtime-context.ts";
import {
  applyIsolatedHpDamageForTest,
  battleProcedureExecutionRefForTest,
  characterSeed,
  discoverBattleActCandidates,
  removeBattleCombatantsRight,
  turnStarted,
} from "../battle-runtime.test-support.ts";
import type { BattleState } from "../battle-state-execution.ts";
import { combatantId, type CombatantId } from "../identity.ts";
import { requireCombatant } from "../unit-profile-admission-creature-fixture.test-support.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import { battleWithCreatureBurning } from "./burning.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import {
  potionBattle,
  resolved,
  use,
  withEffect,
  type Method,
  type PotionBattle,
} from "./held-potion.test-support.ts";

const thirdId = combatantId("third");

/**
 * Three creatures in this order. The first, whose turn it is, has used a Potion
 * of Speed: it lasts 10 rounds, on itself or on the second.
 */
function battleOfThree(method: Method = "drink"): PotionBattle {
  const battle = potionBattle("magic_item_potion_of_speed", {}, {}, [
    characterSeed({ combatantId: thirdId, initiative: 5 }),
  ]);
  return { ...battle, state: resolved(use(battle, method)) };
}

const without = (state: BattleState, id: CombatantId): BattleState =>
  removeBattleCombatantsRight({ state, combatantIds: [id] });

const played = ({ session }: PotionBattle, state: BattleState) =>
  openedPlay(battleRuntimeSessionWithState(session, state));

/** The battle on the last creature's turn of the first round. */
const onLastTurn = (battle: PotionBattle): BattleState =>
  turnEnded(turnEnded(played(battle, battle.state))).session.state;

const offeredCommands = (state: BattleState) =>
  discoverBattleActCandidates(state).map(({ subject }) =>
    subject.tag === "runtimeCommand" ? subject.command : subject.tag,
  );

const nextRollMode = (state: BattleState, id: CombatantId) =>
  requireCombatant(state, id).activeEffects.flatMap((effect) =>
    effect.kind === "nextAttackRollBySelf" ? [effect.mode] : [],
  );

const roundsOfSpeed = (state: BattleState, id: CombatantId) =>
  requireCombatant(state, id).activeEffects.flatMap((effect) =>
    effect.kind === "spellGrantedActionResource" &&
    effect.expiresAt.kind === "duration"
      ? [Number(effect.expiresAt.durationTicks)]
      : [],
  );

const effectOf = (sourceCombatantId: CombatantId) => ({
  sourceCombatantId,
  sourceProcedureRef: battleProcedureExecutionRefForTest("leaving"),
});

describe("a creature that leaves the battle on its own turn", () => {
  test("passes the turn to the next, which has only its start to take", () => {
    const { state, actorId, recipientId } = battleOfThree();
    const left = without(state, actorId);

    expect(currentActorId(left)).toBe(recipientId);
    expect(Number(left.initiative.round)).toBe(1);
    expect(offeredCommands(left)).toEqual(["startTurn"]);
    expect(offeredCommands(turnStarted(left))).toContain("endTurn");
  });

  test("gives the next creature its Reaction and movement back", () => {
    const { state, actorId, recipientId } = battleOfThree();
    const spent = battleWithCreature(state, {
      ...requireCombatant(state, recipientId),
      reactionAvailable: false,
      movementSpentFeet: movementFeet(10),
      dodging: true,
    });

    expect(
      requireCombatant(turnStarted(without(spent, actorId)), recipientId),
    ).toMatchObject({
      reactionAvailable: true,
      movementSpentFeet: 0,
      dodging: false,
    });
  });

  test("ends what lasts until the start of the next creature's turn", () => {
    const battle = battleOfThree();
    const { actorId, recipientId } = battle;
    const { state } = withEffect(battle, thirdId, {
      kind: "nextAttackRollBySelf",
      ...effectOf(recipientId),
      mode: "disadvantage",
      expiresAt: { kind: "startOfTurn", combatantId: recipientId },
    });
    const left = without(state, actorId);

    expect(nextRollMode(left, thirdId)).toEqual(["disadvantage"]);
    expect(nextRollMode(turnStarted(left), thirdId)).toEqual([]);
  });

  test("ends what lasts until the end of its turn", () => {
    const battle = battleOfThree();
    const { actorId, recipientId } = battle;
    const { state } = withEffect(battle, recipientId, {
      kind: "nextAttackRollBySelf",
      ...effectOf(recipientId),
      mode: "advantage",
      expiresAt: {
        kind: "endOfTurn",
        combatantId: actorId,
        round: battle.state.initiative.round,
      },
    });

    expect(nextRollMode(without(state, thirdId), recipientId)).toEqual([
      "advantage",
    ]);
    expect(nextRollMode(without(state, actorId), recipientId)).toEqual([]);
  });

  test("leaves the next creature the damage of its fire", () => {
    const battle = battleOfThree();
    const { actorId, recipientId } = battle;
    const burning = battleWithCreatureBurning(
      battle.state,
      recipientId,
      effectOf(thirdId),
    );
    const starting = turnStarting(played(battle, without(burning, actorId)));

    expect(askedHole(starting, "rolledDice").label).toBe(
      "Turn-start damage (1d4)",
    );
  });

  test("counts the round down once when it was the last of the round", () => {
    const battle = battleOfThree();
    const { actorId } = battle;
    const left = without(onLastTurn(battle), thirdId);

    expect(currentActorId(left)).toBe(actorId);
    expect(Number(left.initiative.round)).toBe(2);
    expect(roundsOfSpeed(left, actorId)).toEqual([10]);
    expect(roundsOfSpeed(turnStarted(left), actorId)).toEqual([9]);
  });

  test("leaves the round to count down when the next creature leaves too", () => {
    const battle = battleOfThree("administer");
    const { actorId, recipientId } = battle;
    const left = without(without(onLastTurn(battle), thirdId), actorId);

    expect(currentActorId(left)).toBe(recipientId);
    expect(roundsOfSpeed(left, recipientId)).toEqual([10]);
    expect(roundsOfSpeed(turnStarted(left), recipientId)).toEqual([9]);
  });

  test("passes the dead on the way to the next turn", () => {
    const battle = battleOfThree();
    const { actorId, recipientId } = battle;
    const dead = battleWithCreature(
      battle.state,
      applyIsolatedHpDamageForTest(
        requireCombatant(battle.state, recipientId),
        100,
        { deathFailuresAtZeroHp: 1 },
      ),
    );
    const left = without(dead, actorId);

    expect(currentActorId(left)).toBe(thirdId);
    expect(offeredCommands(left)).toEqual(["startTurn"]);
  });

  test("changes nothing about the turn when it isn't its own", () => {
    const { state, actorId, recipientId } = battleOfThree();
    const left = without(state, recipientId);

    expect(currentActorId(left)).toBe(actorId);
    expect(left.currentTurnStart).toBe("started");
    expect(left.currentTurnResources).toEqual(state.currentTurnResources);
  });
});
