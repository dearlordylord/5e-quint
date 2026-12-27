import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import type { Condition } from "@dnd/shared/types";
import { expect } from "vitest";
import { ATTACK_RESOLVERS } from "./battle-reducer/attack-main.ts";
import { resolveBattleInterrupt } from "./battle-reducer/dispatcher.ts";
import { resolveMonkFocusFlurryOfBlowsStrike } from "./battle-reducer/monk-flurry-attack.ts";
import type { BattleObserverSenses } from "./battle-reducer/observer-sight.ts";
import { admitBattleResolutionInput } from "./battle-reducer/resolution-admission.ts";
import { spellProcedureExecutionRegistry } from "./battle-reducer/spell-procedure-profiles/execution-composition.ts";
import { resolveAdmittedBattleSubject } from "./battle-execution-composition.ts";
import {
  battleFrontierInterruptDecisionForState,
  findHole,
  testBattleCreatureStateWithConditions,
} from "./battle-runtime.test-support.ts";
import { resolvePactOfTheChainFamiliarReactionAttack } from "./companion-reaction-attack.ts";
import { snapshotBattle } from "./index.ts";
import type {
  BattleFill,
  BattleResolutionResult,
  BattleState,
  BattleSubject,
  CombatantId,
} from "./index.ts";

/** The state-only resolvers, with the senses a runtime session would supply. */
function resolversWithSenses(
  state: BattleState,
  battleObserverSenses: BattleObserverSenses,
) {
  return {
    subject: (subject: BattleSubject, fills: readonly BattleFill[]) => {
      const admission = admitBattleResolutionInput({
        state,
        subject,
        fills,
        battleObserverSenses,
      });
      if (admission.tag === "staleCharacterProcedure") {
        throw new Error("Expected a current character procedure.");
      }
      return resolveAdmittedBattleSubject(admission.input);
    },
    interrupt: (
      fill: Extract<BattleFill, { readonly kind: "interruptDecision" }>,
    ) =>
      resolveBattleInterrupt(
        { state, fill, battleObserverSenses },
        spellProcedureExecutionRegistry(),
        {
          ...ATTACK_RESOLVERS,
          resolveMonkFocusFlurryOfBlowsStrike,
          resolvePactOfTheChainFamiliarReactionAttack,
        },
      ),
  };
}

function withCondition(
  state: BattleState,
  combatantId: CombatantId,
  condition: Condition,
): BattleState {
  const combatant = state.combatants.get(combatantId);
  if (combatant === undefined) throw new Error("Expected the combatant.");
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      combatantId,
      testBattleCreatureStateWithConditions(
        combatant,
        applyCondition(combatant.standaloneConditions, condition),
      ),
    ),
  };
}

export function withBlindedCombatant(
  state: BattleState,
  combatantId: CombatantId,
): BattleState {
  return withCondition(state, combatantId, "blinded");
}

export function withInvisibleCombatant(
  state: BattleState,
  combatantId: CombatantId,
): BattleState {
  return withCondition(state, combatantId, "invisible");
}

export function opensOpportunityAttack(
  result: BattleResolutionResult,
): boolean {
  if (result.tag === "invalid") throw new Error(result.message);
  return (
    result.tag === "needsHoles" &&
    result.frontier.kind === "interruptDecision" &&
    result.frontier.decisionHole.trigger === "opportunityAttack"
  );
}

type Resolve = (
  resolvers: ReturnType<typeof resolversWithSenses>,
) => BattleResolutionResult;

/** The movement question of a result, or the one that its Reaction would ask. */
function movementQuestion(result: BattleResolutionResult) {
  if (result.tag !== "needsHoles") throw new Error(`Got ${result.tag}.`);
  const holes =
    result.frontier.kind === "holes"
      ? result.frontier.holes
      : (battleFrontierInterruptDecisionForState(result.state)?.choices.flatMap(
          (choice) =>
            choice.kind === "nestedProcedure" ? choice.initialHoles : [],
        ) ?? []);
  return findHole(holes, "movement");
}

/**
 * The movement question names a Blinded reactor only when the senses that the
 * session supplies include Blindsight.
 */
export function expectQuestionReadsReactorSenses(
  state: BattleState,
  reactorId: CombatantId,
  asks: Resolve,
): void {
  const named = (senses: ReturnType<BattleObserverSenses>) =>
    movementQuestion(
      asks(
        resolversWithSenses(
          withBlindedCombatant(state, reactorId),
          (_state, observerId) => (observerId === reactorId ? senses : []),
        ),
      ),
    ).opportunityAttackReactors.some(
      (reactor) => reactor.reactorId === reactorId,
    );
  expect({
    blindsight: named([{ kind: "blindsight", rangeFeet: 30 }]),
    noSense: named([]),
  }).toEqual({ blindsight: true, noSense: false });
}

/**
 * A route that moves a creature past a Blinded reactor opens the Opportunity
 * Attack only when the senses the session supplies include Blindsight. It
 * refuses an Invisible mover in a reactor's Truesight range when the threat
 * doesn't give the line, and reports the unchanged state the route started from.
 * `asks` is the same movement before the table has answered its question.
 */
export function expectRouteReadsReactorSenses(
  state: BattleState,
  creatures: {
    readonly reactorId: CombatantId;
    readonly moverId: CombatantId;
  },
  resolve: Resolve,
  asks: Resolve,
): void {
  const { reactorId, moverId } = creatures;
  expectQuestionReadsReactorSenses(state, reactorId, asks);
  const blinded = withBlindedCombatant(state, reactorId);
  const opens = (rangeFeet: number | undefined) =>
    opensOpportunityAttack(
      resolve(
        resolversWithSenses(blinded, (_state, observerId) =>
          observerId === reactorId && rangeFeet !== undefined
            ? [{ kind: "blindsight", rangeFeet }]
            : [],
        ),
      ),
    );
  expect({ blindsight: opens(30), noSense: opens(undefined) }).toEqual({
    blindsight: true,
    noSense: false,
  });

  const invisible = withInvisibleCombatant(state, moverId);
  expect(
    resolve(
      resolversWithSenses(invisible, (_state, observerId) =>
        observerId === reactorId ? [{ kind: "truesight", rangeFeet: 30 }] : [],
      ),
    ),
  ).toMatchObject({
    tag: "invalid",
    reason: "invalidFill",
    message:
      "Whether an Opportunity Attack's reactor sees the mover depends on its Truesight's line: supply the threat's moverSightFacts.",
    snapshot: snapshotBattle(invisible),
  });
}
