import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { BattleOrdinaryHole } from "./battle-state-execution.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import type { BattleCheckpointFrontierEnvelope } from "./battle-session-execution.ts";
import { battleProcedureSourceName } from "./battle-act-composition.ts";
import {
  ATTACK_DAMAGE_USE_LABEL,
  namedAttackDamageUseLabel,
} from "./battle-reducer/attack-damage-use-label.ts";

/**
 * The holes as the tools show them: a use that joins the hit's damage roll
 * names its spell or feature, so Sneak Attack and Savage Attacker of one hit
 * never read the same. Such uses are decided, not ordered, so no order
 * question lists them.
 */
export function presentedTriggeredUseHoles(
  session: BattleRuntimeSession,
  holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>,
): ReadonlyNonEmptyArray<BattleOrdinaryHole> {
  const present = (hole: BattleOrdinaryHole): BattleOrdinaryHole => {
    if (
      hole.kind !== "triggeredUseDecision" ||
      hole.label !== ATTACK_DAMAGE_USE_LABEL
    )
      return hole;
    const name = battleProcedureSourceName(
      session.state,
      session.context,
      hole.actorId,
      hole.useRef,
    );
    return name === undefined
      ? hole
      : { ...hole, label: namedAttackDamageUseLabel(name) };
  };
  const [first, ...rest] = holes;
  return [present(first), ...rest.map(present)];
}

/** The frontier with its holes as the tools show them, as a refusal shows it. */
export function frontierWithPresentedTriggeredUses(
  session: BattleRuntimeSession,
  frontier: BattleCheckpointFrontierEnvelope["frontier"],
): BattleCheckpointFrontierEnvelope["frontier"] {
  return frontier.kind === "holes"
    ? {
        ...frontier,
        holes: presentedTriggeredUseHoles(session, frontier.holes),
      }
    : frontier;
}
