// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.UNPROVOKING_MOVEMENT
// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.REACTION_ON_EVERY_TURN
// RAW:
// - .references/srd-5.2.1/animals.md, "Deer", Agile: "The deer doesn't provoke
//   an Opportunity Attack when it moves out of an enemy's reach." "Giant Owl",
//   Flyby: "The owl doesn't provoke an Opportunity Attack when it flies out of
//   an enemy's reach."
// - .references/srd-5.2.1/monsters-A-Z.md, "Marilith", Reactive: "The marilith
//   can take one Reaction on every turn of combat."
import { statBlockId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { describe, expect, test } from "vitest";
import { opportunityAttackExecutionCandidates } from "./battle-reducer/movement-speed.ts";
import type { BattleMovementSpeedKind } from "./active-effect/execution-vocabulary.ts";
import type {
  BattleResolutionResult,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  battleFrontierInterruptDecisionForState,
  battleId,
  characterSeed,
  endTurn,
  fighterAttackSubject,
  fighterId,
  goblinId,
  interruptDecisionFill,
  movementFeet,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  reactionChoiceWithSubject,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  startBattleRight,
  statBlockAttackSubjectForTest,
  statBlockCatalog,
  statBlockCreatureInit,
} from "./battle-runtime.test-support.ts";
import { combatantId, type CombatantId } from "./identity.ts";
import { opensOpportunityAttack } from "./opportunity-attack-sight.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

const creatureId = combatantId("combatant:synthetic-trait-creature");

function creatureInit(id: string, initiative: number) {
  return statBlockCreatureInit({
    combatantId: creatureId,
    statBlock: assertStatBlockForTest(statBlockCatalog, statBlockId(id)),
    initiative,
  });
}

function move(
  state: BattleState,
  moverId: CombatantId,
  reactorAttack: Parameters<
    typeof attackExecutionSelectionForSubjectForTest
  >[0],
  reactorId: CombatantId,
  speedKind: BattleMovementSpeedKind = "walk",
): BattleResolutionResult {
  const subject: BattleSubject = {
    tag: "runtimeCommand",
    actorId: moverId,
    command: "move",
  };
  const hole = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "movement",
  );
  return resolveBattleSubject({
    state,
    subject,
    fills: [
      movementFill(hole, {
        distanceFeet: 5,
        speedKind,
        provokedOpportunityAttacks: [
          {
            reactorId,
            distanceFeet: movementFeet(5),
            ...attackExecutionSelectionForSubjectForTest(reactorAttack),
          },
        ],
      }),
    ],
  });
}

describe("Agile and Flyby", () => {
  const moverTurn = (id: string) =>
    startBattleRight({
      battleId: battleId("battle:unprovoking-movement"),
      combatants: [creatureInit(id, 20), characterSeed({ initiative: 10 })],
    });
  const provokes = (id: string, speedKind: BattleMovementSpeedKind) => {
    const state = moverTurn(id);
    const opens = opensOpportunityAttack(
      move(
        state,
        creatureId,
        fighterAttackSubject(state, "Longsword"),
        fighterId,
        speedKind,
      ),
    );
    const candidates = opportunityAttackExecutionCandidates(
      state,
      fighterId,
      creatureId,
      undefined,
      speedKind,
    );
    // Before the move and at it, the battle says the same.
    expect(candidates.length > 0).toBe(opens);
    return opens;
  };
  const isACandidateBeforeItMoves = (id: string) =>
    opportunityAttackExecutionCandidates(moverTurn(id), fighterId, creatureId)
      .length > 0;

  test.each(["stat_block_deer", "stat_block_rat"])(
    "%s provokes no Opportunity Attack when it moves",
    (id) => {
      expect(provokes(id, "walk")).toBe(false);
      expect(isACandidateBeforeItMoves(id)).toBe(false);
    },
  );

  test.each([
    "stat_block_flying_snake",
    "stat_block_gargoyle",
    "stat_block_giant_owl",
    "stat_block_giant_wasp",
    "stat_block_hippogriff",
    "stat_block_owl",
    "stat_block_pteranodon",
  ])("%s provokes one when it walks, not when it flies", (id) => {
    expect(provokes(id, "fly")).toBe(false);
    expect(provokes(id, "walk")).toBe(true);
    expect(isACandidateBeforeItMoves(id)).toBe(true);
  });

  test("a creature that flies without the trait provokes one", () => {
    expect(provokes("stat_block_giant_eagle", "fly")).toBe(true);
  });
});

describe("Reactive", () => {
  /** A Fighter's turn, then a Goblin's, then the creature's. */
  const fighterTurn = (id: string) =>
    startBattleRight({
      battleId: battleId("battle:reaction-on-every-turn"),
      combatants: [
        characterSeed({ initiative: 20 }),
        statBlockCreatureInit({ initiative: 10 }),
        creatureInit(id, 1),
      ],
    });
  const movePast = (
    state: BattleState,
    moverId: CombatantId,
    attackName: string,
  ) =>
    move(
      state,
      moverId,
      statBlockAttackSubjectForTest(state, creatureId, attackName, "actions"),
      creatureId,
    );
  const reactionAvailable = (state: BattleState) =>
    requireCombatant(state, creatureId).reactionAvailable;

  /** The state after the creature takes the Opportunity Attack and misses. */
  function afterMissedOpportunityAttack(
    awaiting: BattleResolutionResult,
  ): BattleState {
    if (awaiting.tag !== "needsHoles") {
      throw new Error("Expected the movement to open an Opportunity Attack.");
    }
    const pending = battleFrontierInterruptDecisionForState(awaiting.state);
    if (pending === null) throw new Error("Expected the Reaction decision.");
    const choice = reactionChoiceWithSubject(pending.choices);
    const started = resolveBattleInterrupt({
      state: awaiting.state,
      fill: interruptDecisionFill(pending.decisionHole, {
        kind: "resolve",
        responderId: creatureId,
        choice: opportunityAttackProcedureSelectionForTest(choice),
      }),
    });
    if (started.tag !== "needsHoles") {
      throw new Error("Expected the Opportunity Attack's attack roll.");
    }
    return requireResolved(
      resolveBattleSubject({
        state: started.state,
        subject: choice.subject,
        fills: [
          attackRollFill(requireHole(started, "attackRoll"), {
            total: 2,
            naturalD20: 2,
          }),
        ],
      }),
    ).state;
  }

  const CASES = [
    { id: "stat_block_marilith", attack: "Pact Blade", everyTurn: true },
    { id: "stat_block_ogre", attack: "Greatclub", everyTurn: false },
  ] as const;

  test.each(CASES)(
    "$id: one Reaction a turn, on every turn: $everyTurn",
    ({ id, attack, everyTurn }) => {
      const spent = afterMissedOpportunityAttack(
        movePast(fighterTurn(id), fighterId, attack),
      );
      expect(reactionAvailable(spent)).toBe(false);
      expect(opensOpportunityAttack(movePast(spent, fighterId, attack))).toBe(
        false,
      );

      const goblinTurn = requireResolved(
        endTurn({ state: spent, actorId: fighterId }),
      ).state;
      expect(reactionAvailable(goblinTurn)).toBe(everyTurn);
      expect(
        opensOpportunityAttack(movePast(goblinTurn, goblinId, attack)),
      ).toBe(everyTurn);

      const ownTurn = requireResolved(
        endTurn({ state: goblinTurn, actorId: goblinId }),
      ).state;
      expect(reactionAvailable(ownTurn)).toBe(true);
    },
  );
});
