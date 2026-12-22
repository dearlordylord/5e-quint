// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.GRAPPLE_ON_HIT
// A grapple that a stat block attack's hit starts, and what it keeps its
// grappler from targeting while it holds.
// RAW: .references/srd-5.2.1/rules-glossary.md, "Grappling": "Some stat blocks
// and game effects allow a creature to grapple using a tentacle, a maw, or
// another body part. Whatever part a grappler uses, it can grapple only one
// creature at a time with that part, and the grappler can't use that part to
// target another creature unless it ends the grapple."
import type {
  StatBlockAttackActionOption,
  SupportedAttackActionOption,
} from "../battle-action-options.ts";
import type {
  BattleCreatureState,
  BattleGrappleLink,
  BattleState,
  BattleStatBlockAttackGrappleLink,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import { statBlockProcedureBinding } from "../stat-block-execution-state.ts";
import { creatureSizeIsAtMost } from "../statblock-attack-hit-condition-support.ts";
import { grappledBy } from "./creature-state-leaves.ts";
import { combatantEffectiveSize } from "./druid-wild-shape.ts";
import { conditionApplicationPreventedByConditionImmunity } from "./spell-condition-effects-helpers.ts";
import { statBlockExecutionForActor } from "./stat-block-execution-for-actor.ts";

/**
 * The battle once a hit's grapple takes hold. It doesn't on a target that is
 * too large, immune to the Grappled condition, or already Grappled
 * (ASSUMPTIONS A111).
 */
export function battleWithStatBlockAttackGrapple(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly target: BattleCreatureState;
  readonly attack: StatBlockAttackActionOption;
}): BattleState {
  const { state, attackerId, target, attack } = input;
  const rider = attack.attack.onHit.grappleRider;
  if (
    rider === undefined ||
    (rider.targetSizePredicate !== undefined &&
      !creatureSizeIsAtMost(
        combatantEffectiveSize(state, target),
        rider.targetSizePredicate.maxCreatureSize,
      )) ||
    grappledBy(state, target.combatantId) !== undefined ||
    conditionApplicationPreventedByConditionImmunity(state, target, "grappled")
  ) {
    return state;
  }
  const link: BattleStatBlockAttackGrappleLink = {
    grapplerId: attackerId,
    targetId: target.combatantId,
    escapeDc: rider.escapeDc,
    reachFeet: rider.reachFeet,
    attackProcedureRef: attack.procedureRef,
    ...optionalProperty("conditionWhileGrappled", rider.conditionWhileGrappled),
    ...optionalProperty("barredProcedureOrdinal", rider.barredProcedureOrdinal),
    ...optionalProperty("escapeCheckRollMode", rider.escapeCheckRollMode),
  };
  return { ...state, grapples: [...state.grapples, link] };
}

/**
 * Whether the grapples the attacker's own stat block attacks hold let this
 * attack target the creature. An attack whose body parts all hold a creature
 * can target only one of those (ASSUMPTIONS A111), and a grapple can keep
 * another attack off the creature it holds ("can't be targeted by the
 * crocodile's Tail").
 */
export function grapplesLetAttackTarget(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly attack: SupportedAttackActionOption;
}): boolean {
  const { state, attackerId, targetId, attack } = input;
  if (attack.kind !== "statBlockAttack") return true;
  const held = state.grapples
    .filter(isStatBlockAttackGrappleLink)
    .filter((link) => link.grapplerId === attackerId);
  const holdsTarget = (link: BattleGrappleLink) => link.targetId === targetId;
  const heldByAttack = held.filter(
    (link) => link.attackProcedureRef === attack.procedureRef,
  );
  const creatureLimit = attack.attack.onHit.grappleRider?.creatureLimit;
  return (
    (creatureLimit === undefined ||
      heldByAttack.length < creatureLimit ||
      heldByAttack.some(holdsTarget)) &&
    !held
      .filter(holdsTarget)
      .some((link) => grappleBarsAttack(state, link, attack))
  );
}

function isStatBlockAttackGrappleLink(
  link: BattleGrappleLink,
): link is BattleStatBlockAttackGrappleLink {
  return "attackProcedureRef" in link;
}

function grappleBarsAttack(
  state: BattleState,
  link: BattleStatBlockAttackGrappleLink,
  attack: StatBlockAttackActionOption,
): boolean {
  if (link.barredProcedureOrdinal === undefined) return false;
  const execution = statBlockExecutionForActor(
    state,
    state.combatants.get(link.grapplerId),
  );
  if (execution === undefined) return false;
  const [grappling, barred] = [
    link.attackProcedureRef,
    attack.procedureRef,
  ].map((ref) => statBlockProcedureBinding(execution, ref)?.procedure);
  // A stat block numbers each section's procedures on their own.
  return (
    grappling?.kind === "attack" &&
    barred?.kind === "attack" &&
    barred.section === grappling.section &&
    barred.procedureOrdinal === link.barredProcedureOrdinal
  );
}
