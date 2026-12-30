import type {
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { retainAcceptedHeroicInspirationDamageReroll } from "./heroic-inspiration-weapon-damage.ts";
import * as cast from "./spells-resolve.ts";

type Act = Parameters<
  | typeof cast.resolveSpellAct
  | typeof cast.resolveBonusActionSpellAct
  | typeof cast.resolveBonusActionDashSpellAct
>[0];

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
 * What a casting asks before it is made is only a question, asked of the battle
 * as it was: the old Concentration spell still stands, with all that its end
 * leaves behind, such as the fall after a Fly. So the table can take the casting
 * back, and nothing makes a checkpoint of the question. A casting that goes on
 * after a Reaction window had started before it.
 */
function questionAskedOf(
  { state: battle, subject, handledInterruptTrigger }: Act,
  result: BattleResolutionResult,
): BattleResolutionResult {
  if (
    result.tag !== "needsHoles" ||
    result.frontier.kind !== "holes" ||
    result.checkpointBoundary !== undefined ||
    handledInterruptTrigger !== undefined ||
    !isConcentrating(battle, subject.actorId) ||
    isConcentrating(result.state, subject.actorId)
  )
    return result;
  const state = retainAcceptedHeroicInspirationDamageReroll(
    battle,
    result.state,
    subject,
  );
  return { ...result, state, snapshot: snapshotBattle(state) };
}

const isConcentrating = (
  { combatants }: BattleState,
  casterId: CombatantId,
): boolean => combatants.get(casterId)?.concentration != null;
