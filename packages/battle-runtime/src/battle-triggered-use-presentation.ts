import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type {
  BattleOrdinaryHole,
  BattleSimultaneousEffectOrderHole,
  BattleTriggeredUseDecisionHole,
} from "./battle-state-execution.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import type { BattleCheckpointFrontierEnvelope } from "./battle-session-execution.ts";
import { battleUseSourceName } from "./battle-act-composition.ts";
import {
  ATTACK_DAMAGE_USE_LABEL,
  namedAttackDamageUseLabel,
} from "./battle-reducer/attack-damage-use-label.ts";
import {
  ATTACK_HIT_EFFECT_SPELL_USE_LABEL,
  namedAttackHitEffectSpellUseLabel,
} from "./battle-reducer/attack-hit-effect-spells.ts";

/** The uses that the battle can't name itself, and how the tools name each. */
const NAMED_USE_LABELS: ReadonlyMap<string, (name: string) => string> = new Map(
  [
    [ATTACK_DAMAGE_USE_LABEL, namedAttackDamageUseLabel],
    [ATTACK_HIT_EFFECT_SPELL_USE_LABEL, namedAttackHitEffectSpellUseLabel],
  ],
);

type Use = Pick<BattleTriggeredUseDecisionHole, "label" | "actorId" | "useRef">;

/** The use with its spell or feature in its label, or as it is if it has none. */
function namedUse<U extends Use>(session: BattleRuntimeSession, use: U): U {
  const label = NAMED_USE_LABELS.get(use.label);
  const name = label && battleUseSourceName(session, use.actorId, use.useRef);
  return label === undefined || name === undefined
    ? use
    : { ...use, label: label(name) };
}

/** A hit's order lists the same uses that it then asks about. */
function orderOfNamedUses(
  session: BattleRuntimeSession,
  hole: BattleSimultaneousEffectOrderHole,
): BattleSimultaneousEffectOrderHole {
  const named = (effect: (typeof hole.effects)[number]) =>
    effect.kind === "triggeredUse" ? namedUse(session, effect) : effect;
  const [first, second, ...rest] = hole.effects;
  return {
    ...hole,
    effects: [named(first), named(second), ...rest.map(named)],
  };
}

/**
 * The holes as the tools show them: each use that a hit offers names its spell
 * or feature, and what a casting of the spell costs, so no two of one hit read
 * the same.
 */
export function presentedTriggeredUseHoles(
  session: BattleRuntimeSession,
  holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>,
): ReadonlyNonEmptyArray<BattleOrdinaryHole> {
  const present = (hole: BattleOrdinaryHole): BattleOrdinaryHole => {
    if (hole.kind === "triggeredUseDecision") return namedUse(session, hole);
    return hole.kind === "simultaneousEffectOrder"
      ? orderOfNamedUses(session, hole)
      : hole;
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
