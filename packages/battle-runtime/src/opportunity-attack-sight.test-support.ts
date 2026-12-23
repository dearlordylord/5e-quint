import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import type { Condition } from "@dnd/shared/types";
import { expect } from "vitest";
import { ATTACK_RESOLVERS } from "./battle-reducer/attack-main.ts";
import { resolveBattleInterrupt } from "./battle-reducer/dispatcher.ts";
import { spendReaction } from "./battle-reducer/interrupt-execution.ts";
import { resolveMonkFocusFlurryOfBlowsStrike } from "./battle-reducer/monk-flurry-attack.ts";
import type { BattleObserverSenses } from "./battle-reducer/observer-sight.ts";
import { admitBattleResolutionInput } from "./battle-reducer/resolution-admission.ts";
import { spellProcedureExecutionRegistry } from "./battle-reducer/spell-procedure-profiles/execution-composition.ts";
import { resolveAdmittedBattleSubject } from "./battle-execution-composition.ts";
import { testBattleCreatureStateWithConditions } from "./battle-runtime.test-support.ts";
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

/**
 * A route that moves a creature past a Blinded reactor opens the Opportunity
 * Attack only when the senses the session supplies include Blindsight. It
 * refuses an Invisible mover in a reactor's Truesight range when the threat
 * doesn't give the line, and reports the state the route started from.
 */
export function expectRouteReadsReactorSenses(
  state: BattleState,
  creatures: {
    readonly reactorId: CombatantId;
    readonly moverId: CombatantId;
    /** Set on a route a Reaction starts, which spends it before the movement. */
    readonly reactionSpentBy?: CombatantId;
  },
  resolve: (
    resolvers: ReturnType<typeof resolversWithSenses>,
  ) => BattleResolutionResult,
): void {
  const { reactorId, moverId, reactionSpentBy } = creatures;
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
    snapshot: snapshotBattle(
      reactionSpentBy === undefined
        ? invisible
        : spendReaction(invisible, reactionSpentBy),
    ),
  });
}
