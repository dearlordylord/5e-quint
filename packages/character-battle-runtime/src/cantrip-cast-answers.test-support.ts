// What the table answers to the questions of a cantrip cast in the engine.
import {
  battleTablePositionId,
  resolveBattleSubject,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
  type BattleState,
  type CombatantId,
} from "@dnd/battle-runtime";
import { movementFeet } from "@dnd/shared/types";
import { battleProcedureExecutionRefForHole } from "./sdk-integration.test-support.ts";

export type TargetChoiceHole = Extract<
  BattleHole,
  { readonly kind: "targetChoice" }
>;
export type CastAct = AvailableBattleAct & {
  readonly subject: Extract<
    AvailableBattleAct["subject"],
    { readonly tag: "actionSpell" }
  >;
};

function missingRequest(): never {
  throw new Error("The question asks for no such fact.");
}

/** The cast with these answers. */
export function castWith(
  state: BattleState,
  act: CastAct,
  fills: readonly BattleFill[],
): BattleResolutionResult {
  return resolveBattleSubject({ state, subject: act.subject, fills });
}

/** Names the target and states what its question asks about it. */
export function targetFill(
  hole: TargetChoiceHole,
  targetId: CombatantId,
  distanceFeet = 30,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  const procedureRef = battleProcedureExecutionRefForHole(hole);
  const request = hole.spellTargetSpatialFactRequest;
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value: targetId,
    spatialFacts: [
      {
        kind: "spellTarget",
        casterId: request?.casterId ?? missingRequest(),
        targetId,
        sourceProcedureRef: procedureRef,
        ...(request?.requiresExactDistance === true
          ? { distanceFeet: movementFeet(distanceFeet) }
          : {}),
      },
      ...(request?.requiresEnemyProximityQualification === true
        ? [
            {
              kind: "rangedAttackEnemyProximity" as const,
              attackerId: request.casterId,
              procedureRef,
              enemies: [],
            },
          ]
        : []),
    ],
  };
}

/** Pushes the creature that the question names this far. */
export function pushFill(
  hole: TargetChoiceHole,
  targetId: CombatantId,
  distanceFeet: number,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value: targetId,
    spatialFacts: [
      {
        kind: "attackForcedMovement",
        attackerId: hole.pushRequest?.pusherId ?? missingRequest(),
        targetId,
        disposition: {
          kind: "pushed",
          distanceFeet: movementFeet(distanceFeet),
          destinationId: battleTablePositionId("repelled"),
          provokesOpportunityAttacks: false,
        },
      },
    ],
  };
}

/** Answers each question of a cast in turn with the next answer that fits. */
export function play(
  state: BattleState,
  act: CastAct,
  answer: (hole: BattleHole, fills: readonly BattleFill[]) => BattleFill,
): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  const fills: BattleFill[] = [];
  for (let step = 0; step < 40; step++) {
    const result = castWith(state, act, fills);
    if (result.tag === "resolved") return result;
    if (result.tag !== "needsHoles")
      throw new Error(`Cast stopped: ${JSON.stringify(result)}`);
    const holes =
      result.frontier.kind === "holes"
        ? result.frontier.holes
        : [result.frontier.decisionHole];
    const [hole] = holes;
    if (hole === undefined) throw new Error("No question asked.");
    fills.push(answer(hole, fills));
  }
  throw new Error("The cast asked too many questions.");
}
