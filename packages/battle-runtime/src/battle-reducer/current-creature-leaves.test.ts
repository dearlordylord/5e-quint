// KERNEL-COVERAGE: parity-witness BATTLE.COMPOSITION.SHARED_TURN_START
// RAW: .references/srd-5.2.1/playing-the-game.md, "Take Turns": "Each
// participant in the battle takes a turn in Initiative order." Whoever comes
// after a creature that leaves on its own turn starts its turn like any other.
import { movementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import type { BattleActiveEffectExpiration } from "../active-effect/expiration.ts";
import { battleDeparture } from "../battle-departure.ts";
import {
  askedHole,
  begun,
  openedPlay,
  playedThrough,
  turnEnded,
  turnStarting,
} from "../battle-play.test-support.ts";
import { battleRuntimeSessionWithState } from "../battle-runtime-context.ts";
import { startBattleOpeningTurn } from "../battle-start.ts";
import {
  addBattleCombatantRight,
  applyIsolatedHpDamageForTest,
  attackDamageDispositionFill,
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetDistanceSpatialFact,
  battleId,
  battleProcedureExecutionRefForTest,
  characterSeed,
  damageRollFill,
  discoverBattleActCandidates,
  discoverBattleActs,
  fighterId,
  goblinId,
  removeBattleCombatantsRight,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  turnStarted,
} from "../battle-runtime.test-support.ts";
import type { BattleFill, BattleState } from "../battle-state-execution.ts";
import { combatantId, type CombatantId } from "../identity.ts";
import {
  beginReaction,
  GRAZE_WEAPON,
  grazeSeed,
  HIT,
} from "../reaction-attack.test-support.ts";
import {
  legendaryActionStatBlock,
  requireCombatant,
  statBlockAttackAct,
  statBlockCreature,
} from "../unit-profile-admission-creature-fixture.test-support.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import { battleWithCreatureBurning } from "./burning.ts";
import { statBlockLegendaryActionWindowIsOpen } from "./creature-state-execution.ts";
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
const newcomerId = combatantId("newcomer");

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

const legendaryId = combatantId("legendary");

/** In this order: the Fighter, its familiar, the third creature and one with a Legendary Action. */
function battleWithFamiliar() {
  const session = startBattleSessionRight({
    battleId: battleId("battle:familiar-leaves"),
    combatants: [
      characterSeed({ ...grazeSeed, initiative: 20 }),
      statBlockCreatureInit({ initiative: 10, currentHp: 1 }),
      characterSeed({ combatantId: thirdId, initiative: 5 }),
      statBlockCreature({
        combatantId: legendaryId,
        statBlock: legendaryActionStatBlock(),
        initiative: 1,
      }),
    ],
  });
  return battleRuntimeSessionWithState(session, {
    ...session.state,
    companions: new Map([
      [
        fighterId,
        {
          status: "present",
          formAccess: "spawnedCompanion",
          ownerId: fighterId,
          identity: { tag: "battleOnly" },
          protocol: { tag: "ordinaryFamiliarLikeOneAtATime" },
          creatureTypeOverride: "fey",
          combatantId: goblinId,
          placement: { kind: "unoccupiedSpaceWithinSpellRange" },
        },
      ],
    ]),
  });
}

/** The familiar walks away on its own turn, and an Opportunity Attack drops it to 0. */
function familiarKilledOnItsTurn(state: BattleState): BattleState {
  const { started, subject, facts } = beginReaction(
    "opportunityAttack",
    undefined,
    false,
    GRAZE_WEAPON,
    state,
  );
  const resolve = (...fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state: started.state, subject, fills });
  const roll = attackRollFill(requireHole(started, "attackRoll"), HIT);
  const damage = damageRollFill(
    requireHole(resolve(facts, roll), "rolledDice"),
    6,
  );
  const disposition = attackDamageDispositionFill(
    requireHole(resolve(facts, roll, damage), "attackDamageDisposition"),
    { kind: "ordinaryDamage" },
  );
  return requireResolved(resolve(facts, roll, damage, disposition)).state;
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

const killed = (state: BattleState, id: CombatantId): BattleState =>
  battleWithCreature(
    state,
    applyIsolatedHpDamageForTest(requireCombatant(state, id), 100, {
      deathFailuresAtZeroHp: 1,
    }),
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

  test("leaves the table nothing of what ended with a turn that is over", () => {
    const battle = battleOfThree();
    const { actorId, recipientId } = battle;
    const lasting = (
      { state }: PotionBattle,
      expiresAt: BattleActiveEffectExpiration,
      sourceId = thirdId,
    ) =>
      withEffect({ ...battle, state }, thirdId, {
        kind: "nextAttackRollBySelf",
        ...effectOf(sourceId),
        mode: "advantage",
        expiresAt,
      });
    const { round } = battle.state.initiative;
    const withDead = { ...battle, state: killed(battle.state, recipientId) };
    const over = lasting(
      lasting(withDead, { kind: "endOfTurn", combatantId: actorId, round }),
      { kind: "startOfTurn", combatantId: recipientId },
    );
    const leftToTable = ({ state }: PotionBattle) =>
      battleDeparture({
        session: battleRuntimeSessionWithState(battle.session, state),
        remaining: without(state, actorId),
        itemName: () => undefined,
      }).lastingEffects.filter(({ on }) => on.combatantId === thirdId);

    expect(nextRollMode(over.state, thirdId)).toHaveLength(2);
    expect(nextRollMode(without(over.state, actorId), thirdId)).toEqual([]);
    expect(leftToTable(over)).toEqual([]);
    // What the leaver itself gave until its next turn isn't over.
    expect(
      leftToTable(
        lasting(over, { kind: "startOfTurn", combatantId: actorId }, actorId),
      ),
    ).toHaveLength(1);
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

  test("leaves two rounds to count down when a second ends before a turn starts", () => {
    const battle = battleOfThree();
    const { actorId, recipientId } = battle;
    const firstDead = killed(onLastTurn(battle), actorId);
    // It leaves the start of round 2 to the second creature, and one who comes in
    // before that one goes next in round 3.
    const joined = addBattleCombatantRight({
      state: without(firstDead, thirdId),
      combatant: characterSeed({ combatantId: newcomerId, initiative: 30 }),
    });
    expect(currentActorId(joined)).toBe(recipientId);
    const left = without(joined, recipientId);

    expect(currentActorId(left)).toBe(newcomerId);
    expect(Number(left.initiative.round)).toBe(3);
    expect(roundsOfSpeed(left, actorId)).toEqual([10]);
    expect(roundsOfSpeed(turnStarted(left), actorId)).toEqual([8]);
  });

  test("lets a Legendary Action follow its turn, once the next has started", () => {
    const battle = battleOfThree();
    const { actorId, recipientId } = battle;
    const opens = (state: BattleState) =>
      statBlockLegendaryActionWindowIsOpen(state, thirdId);
    expect(opens(battle.state)).toBe(false);
    const left = without(battle.state, actorId);
    expect(opens(turnStarted(left))).toBe(true);
    expect(opens(turnStarted(without(left, recipientId)))).toBe(false);
  });

  test("passes the dead on the way to the next turn", () => {
    const battle = battleOfThree();
    const { actorId, recipientId } = battle;
    const left = without(killed(battle.state, recipientId), actorId);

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

  test("lets a Legendary Action follow the turn on which a familiar drops to 0", () => {
    const battle = battleWithFamiliar();
    const gone = familiarKilledOnItsTurn(battle.state);
    expect(gone.combatants.has(goblinId)).toBe(false);
    expect(offeredCommands(gone)).toEqual(["startTurn"]);

    const play = turnStarting(
      openedPlay(battleRuntimeSessionWithState(battle, gone)),
    );
    const opens = ({ session }: typeof play) =>
      statBlockLegendaryActionWindowIsOpen(session.state, legendaryId);
    expect(opens(play)).toBe(true);

    // On a turn that has started, an act closes the window, and a Legendary Action
    // uses it up.
    const dodge = discoverBattleActs(play.session).find(
      ({ subject }) => subject.tag === "action" && subject.action === "dodge",
    );
    if (dodge === undefined) throw new Error("Expected the Dodge action.");
    const dodged = begun(play, dodge);
    expect(dodged.session.state.legendaryActionWindow).toBeNull();

    const swipe = statBlockAttackAct(play.session, legendaryId, "Tail Swipe");
    const swiped = playedThrough(play, swipe, (hole) =>
      hole.kind === "targetChoice"
        ? targetFill(hole, thirdId, [
            attackTargetDistanceSpatialFact(
              legendaryId,
              thirdId,
              attackExecutionSelectionForSubjectForTest(swipe.subject),
              movementFeet(5),
            ),
          ])
        : attackRollFill(hole, { total: 5, naturalD20: 3 }),
    );
    expect(swiped.session.state.legendaryActionWindow).toMatchObject({
      consumed: true,
    });
  });

  test("leaves the opening turn to the next while no turn has started", () => {
    const firstId = combatantId("first");
    const session = startBattleSessionRight({
      battleId: battleId("battle:opening-turn-passes"),
      combatants: [
        characterSeed({
          combatantId: firstId,
          initiative: 20,
          currentHp: 0,
        }),
        characterSeed({ combatantId: thirdId, initiative: 5 }),
      ],
    });
    // The first creature's Death Saving Throw keeps its turn from starting.
    expect(session.state.currentTurnStart).toBe("pending");

    const left = battleRuntimeSessionWithState(
      session,
      without(session.state, firstId),
    );
    const { state } = Result.getOrThrow(startBattleOpeningTurn(left));
    expect(currentActorId(state)).toBe(thirdId);
    expect(state.currentTurnStart).toBe("started");
    expect(Number(state.initiative.round)).toBe(1);
  });
});
