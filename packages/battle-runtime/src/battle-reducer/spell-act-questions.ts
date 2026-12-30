import * as Arr from "effect/Array";
import type {
  BattleHole,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { broughtIntoReach } from "./spell-cast-declaration.ts";
import * as cast from "./spells-resolve.ts";

type Act = Parameters<
  | typeof cast.resolveSpellAct
  | typeof cast.resolveBonusActionSpellAct
  | typeof cast.resolveBonusActionDashSpellAct
>[0];

type TargetsHole = Extract<
  BattleHole,
  {
    readonly kind:
      | "targetChoice"
      | "spellTargetList"
      | "spellTargetAllocation"
      | "objectContactTargets";
  }
>;

export function resolveSpellAct(
  ...act: Parameters<typeof cast.resolveSpellAct>
): BattleResolutionResult {
  return questionAskedOf(act[0], cast.resolveSpellAct(...act));
}

export function resolveBonusActionSpellAct(
  ...act: Parameters<typeof cast.resolveBonusActionSpellAct>
): BattleResolutionResult {
  return questionAskedOf(act[0], cast.resolveBonusActionSpellAct(...act));
}

export function resolveBonusActionDashSpellAct(
  ...act: Parameters<typeof cast.resolveBonusActionDashSpellAct>
): BattleResolutionResult {
  return questionAskedOf(act[0], cast.resolveBonusActionDashSpellAct(...act));
}

/**
 * What a casting asks before it is paid for is only a question, asked of the
 * battle as it was. When the start of the casting ends a Fly, the fall that
 * follows the casting is already on the stack, and would make a checkpoint of
 * that question that nothing but the fall can answer. And whom the caster can
 * target is settled before the old spell ends, so a creature that the old spell
 * keeps out of reach is not one of the choices.
 */
function questionAskedOf(
  { state: battle, subject }: Act,
  result: BattleResolutionResult,
): BattleResolutionResult {
  if (result.tag !== "needsHoles" || result.frontier.kind !== "holes")
    return result;
  const outOfReach = broughtIntoReach(battle, result.state, subject.actorId);
  const asked = {
    ...result,
    frontier: {
      ...result.frontier,
      holes: Arr.map(result.frontier.holes, (hole) =>
        withoutTargets(hole, outOfReach),
      ),
    },
  };
  return result.checkpointBoundary === undefined &&
    battle.interruptStack.length === 0 &&
    result.state.interruptStack.length > 0 &&
    result.state.interruptStack.every(
      ({ kind }) => kind === "grantedFlightEndFallCleanup",
    )
    ? { ...asked, state: battle, snapshot: snapshotBattle(battle) }
    : asked;
}

function withoutTargets<Hole extends BattleHole>(
  hole: Hole,
  outOfReach: readonly CombatantId[],
): Hole {
  return asksForTargets(hole)
    ? {
        ...hole,
        choices: hole.choices.filter((id) => !outOfReach.includes(id)),
      }
    : hole;
}

function asksForTargets<Hole extends BattleHole>(
  hole: Hole,
): hole is Hole & TargetsHole {
  return (
    hole.kind === "targetChoice" ||
    hole.kind === "spellTargetList" ||
    hole.kind === "spellTargetAllocation" ||
    hole.kind === "objectContactTargets"
  );
}
