// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.PRONE_TARGET_ROLL_MODE BATTLE.ATTACK.RANGED_CLOSE_COMBAT_ROLL_MODE BATTLE.ATTACK.TARGET_COVER
import { attackerHoldsLetAttackTarget } from "./attacker-holds.ts";
import {
  directTargetCover,
  type DirectTargetCover,
} from "@dnd/shared-algebras/cover-algebra";
import type { CombatantId } from "../identity.ts";
import type {
  BattleAttackExecutionSelection,
  BattleAttackRangeBand,
  BattleState,
  BattleCreatureState,
  BattleTargetSpatialFact,
  SupportedSpellInvocation,
} from "../battle-state-execution.ts";
import type { RuntimeSpellProcedureExecution } from "../character-execution.ts";
import {
  boundAttackExecutionSelectionMatchesOption,
  type SupportedAttackActionOption,
} from "../battle-action-options.ts";
import { attackTargetConstraint } from "./statblock-attacks.ts";
import { sightLineFactsEqual } from "./observer-sight.ts";
import { projectileDeflectionIssue } from "./projectile-deflection.ts";
import {
  isSpatialQualificationIssue,
  qualifyRangedAttackEnemyProximity,
  type RangedAttackEnemyProximityScope,
  type SpatialQualificationIssue,
  type RangedAttackEnemyProximityEvidence,
} from "./ranged-attack-close-combat.ts";
import { weaponLandingOrMovementFactIssue } from "./attack-forced-movement-fact.ts";

import type { CoverType, MovementFeet } from "@dnd/shared/types";

export type RuntimeSpellProcedure =
  | SupportedSpellInvocation
  | RuntimeSpellProcedureExecution;

export function attackExecutionSelectionMatchesOption(
  selection: BattleAttackExecutionSelection,
  attack: SupportedAttackActionOption,
): boolean {
  if (!("procedureRef" in attack)) return false;
  return boundAttackExecutionSelectionMatchesOption(selection, attack);
}

type CreatureAttackTargetAdmission = {
  readonly cover: DirectTargetCover;
  readonly attackerCover: CoverType | undefined;
  readonly distanceFeet: MovementFeet;
  /** The attack launches a projectile that a wall of wind deflects: it misses. */
  readonly projectileDeflected: boolean;
};

export function attackTargetAdmission(
  state: BattleState,
  actorId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
  facts: readonly BattleTargetSpatialFact[],
): CreatureAttackTargetAdmission | null {
  const target = state.combatants.get(targetId);
  return target === undefined ||
    !attackerHoldsLetAttackTarget({
      state,
      attackerId: actorId,
      targetId,
      attack,
    })
    ? null
    : creatureAttackTargetAdmission(state, actorId, target, attack, facts);
}

export function attackTargetIsLegal(
  ...args: Parameters<typeof attackTargetAdmission>
): boolean {
  return attackTargetAdmission(...args) !== null;
}

export function creatureAttackTargetAdmission(
  state: BattleState,
  actorId: CombatantId,
  target: BattleCreatureState,
  attack: SupportedAttackActionOption,
  facts: readonly BattleTargetSpatialFact[],
): CreatureAttackTargetAdmission | null {
  const targetId = target.combatantId;
  const constraint = attackTargetConstraint(attack);
  const distance = attackTargetDistanceFact(facts, actorId, targetId, attack);
  if (distance === null) return null;
  const { distanceFeet, attackerCover, projectileDeflectedBy } = distance;
  const cover = directTargetCover(distance.cover);
  return actorId !== targetId &&
    cover !== null &&
    projectileDeflectionIssue(state, attack, projectileDeflectedBy) === null &&
    (constraint.kind === "meleeReach"
      ? Number(distanceFeet) <= Number(constraint.reachFeet)
      : attackTargetRangeBand(facts, actorId, targetId, attack) !== null)
    ? {
        cover,
        distanceFeet,
        attackerCover,
        projectileDeflected: projectileDeflectedBy !== undefined,
      }
    : null;
}

export function creatureAttackTargetIsLegal(
  ...args: Parameters<typeof creatureAttackTargetAdmission>
): boolean {
  return creatureAttackTargetAdmission(...args) !== null;
}

/** A ranged attack's proximity scope; a melee or unbound attack has none. */
function rangedAttackProximityScope(
  actorId: CombatantId,
  attack: SupportedAttackActionOption,
): RangedAttackEnemyProximityScope | null {
  return attackTargetConstraint(attack).kind === "rangedRange" &&
    "procedureRef" in attack
    ? { attackerId: actorId, procedureRef: attack.procedureRef }
    : null;
}

/** Admit proximity evidence for a ranged attack; melee attacks need none. */
export function qualifyAttackEnemyProximity(
  state: BattleState,
  actorId: CombatantId,
  attack: SupportedAttackActionOption,
  facts: readonly BattleTargetSpatialFact[],
): RangedAttackEnemyProximityEvidence | SpatialQualificationIssue | null {
  const scope = rangedAttackProximityScope(actorId, attack);
  if (scope === null) return null;
  return qualifyRangedAttackEnemyProximity({ state, scope, facts });
}

export function attackTargetRangeBand(
  facts: readonly BattleTargetSpatialFact[],
  actorId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
): BattleAttackRangeBand | null {
  if (attackTargetConstraint(attack).kind !== "rangedRange") {
    return null;
  }
  const distanceFeet = attackTargetDistanceFeet(
    facts,
    actorId,
    targetId,
    attack,
  );
  if (distanceFeet === null) return null;
  const constraint = attackTargetConstraint(attack);
  if (constraint.kind !== "rangedRange") return null;
  if (Number(distanceFeet) <= Number(constraint.normalFeet)) return "normal";
  if (Number(distanceFeet) <= Number(constraint.longFeet)) return "long";
  return null;
}

type AttackTargetDistanceFact = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "attackTargetDistance" }
>;

export function attackTargetDistanceFact(
  facts: readonly BattleTargetSpatialFact[],
  actorId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
): AttackTargetDistanceFact | null {
  let matched: AttackTargetDistanceFact | null = null;
  for (const fact of facts) {
    if (
      fact.kind !== "attackTargetDistance" ||
      fact.actorId !== actorId ||
      fact.targetId !== targetId ||
      !attackExecutionSelectionMatchesOption(fact, attack)
    ) {
      continue;
    }
    if (matched !== null && !sameAttackTargetDistance(matched, fact)) {
      return null;
    }
    matched = fact;
  }
  return matched;
}

function sameAttackTargetDistance(
  left: AttackTargetDistanceFact,
  right: AttackTargetDistanceFact,
): boolean {
  return (
    left.distanceFeet === right.distanceFeet &&
    left.cover === right.cover &&
    left.attackerCover === right.attackerCover &&
    left.projectileDeflectedBy === right.projectileDeflectedBy &&
    sightLineFactsEqual(left.targetSightFacts, right.targetSightFacts)
  );
}

/** Why the table's report that an area deflects this attack can't stand. */
export function attackDeflectionIssue(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
  facts: readonly BattleTargetSpatialFact[],
): string | null {
  return projectileDeflectionIssue(
    state,
    attack,
    attackTargetDistanceFact(facts, attackerId, targetId, attack)
      ?.projectileDeflectedBy,
  );
}

/**
 * The table's target facts must qualify a ranged attack's enemy proximity,
 * give a thrown weapon its landing, and place the target inside the attack's
 * target constraint. Returns admitted cover and the roll's proximity evidence.
 */
export function qualifyAttackTargetFacts(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
  targetSpatialFacts: readonly BattleTargetSpatialFact[],
):
  | SpatialQualificationIssue
  | (CreatureAttackTargetAdmission & {
      readonly enemyProximity: RangedAttackEnemyProximityEvidence | null;
    }) {
  const deflectionIssue = attackDeflectionIssue(
    state,
    attackerId,
    targetId,
    attack,
    targetSpatialFacts,
  );
  if (deflectionIssue !== null) {
    return { tag: "invalid", message: deflectionIssue };
  }
  const admission = attackTargetAdmission(
    state,
    attackerId,
    targetId,
    attack,
    targetSpatialFacts,
  );
  if (admission === null) {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return {
      tag: "invalid",
      message: attackTargetRefusal(
        state,
        attackerId,
        targetId,
        attack,
        targetSpatialFacts,
      ),
    };
  }
  const proximity = qualifyAttackEnemyProximity(
    state,
    attackerId,
    attack,
    targetSpatialFacts,
  );
  if (isSpatialQualificationIssue(proximity)) return proximity;
  const factIssue = weaponLandingOrMovementFactIssue(
    attackerId,
    targetId,
    attack,
    targetSpatialFacts,
  );
  return factIssue === null
    ? { ...admission, enemyProximity: proximity }
    : { tag: "invalid", message: factIssue };
}

function attackTargetRefusal(
  ...args: Parameters<typeof attackTargetAdmission>
): string {
  const [state, actorId, targetId, attack, facts] = args;
  const distance = attackTargetDistanceFact(facts, actorId, targetId, attack);
  if (
    distance?.cover === "total" &&
    attackTargetAdmission(
      state,
      actorId,
      targetId,
      attack,
      facts.map((fact) => {
        if (
          fact.kind !== "attackTargetDistance" ||
          fact.actorId !== actorId ||
          fact.targetId !== targetId ||
          !attackExecutionSelectionMatchesOption(fact, attack)
        )
          return fact;
        const { cover: _cover, ...withoutCover } = fact;
        return withoutCover;
      }),
    ) !== null
  )
    return "Total Cover prevents directly targeting this attack target.";
  return "Attack target is outside the selected attack's supported target constraint.";
}

export function attackTargetDistanceFeet(
  facts: readonly BattleTargetSpatialFact[],
  actorId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
): MovementFeet | null {
  return (
    attackTargetDistanceFact(facts, actorId, targetId, attack)?.distanceFeet ??
    null
  );
}

/**
 * The degree of cover the table stated between a weapon or Stat Block attacker
 * and a creature target, or undefined when it stated none.
 */
export function attackTargetStatedCover(
  facts: readonly BattleTargetSpatialFact[],
  actorId: CombatantId,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
): CoverType | undefined {
  return attackTargetDistanceFact(facts, actorId, targetId, attack)?.cover;
}

/** The caster-to-target distance the table stated for a spell attack, or null. */
export function spellAttackTargetDistanceFeet(
  targetSpatialFacts: readonly BattleTargetSpatialFact[],
  attackerId: CombatantId,
  targetId: CombatantId,
  invocation: RuntimeSpellProcedure,
): MovementFeet | null {
  if (!("sourceProcedureRef" in invocation)) return null;
  const spellTarget = targetSpatialFacts.find(
    (
      fact,
    ): fact is Extract<
      BattleTargetSpatialFact,
      { readonly kind: "spellTarget" }
    > =>
      fact.kind === "spellTarget" &&
      fact.casterId === attackerId &&
      fact.targetId === targetId &&
      fact.sourceProcedureRef === invocation.sourceProcedureRef,
  );
  return spellTarget?.distanceFeet ?? null;
}
