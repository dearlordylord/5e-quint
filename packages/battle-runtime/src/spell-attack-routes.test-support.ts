// A spell's attack on one creature, up to its attack roll, along each route
// that resolves one: a single attack, a sequence of rays, a chain, an attack
// with a burst, and a force that attacks for the caster.
import { movementFeet } from "@dnd/shared/types";
import {
  attackRollFill,
  battleResolutionHolesForTest,
  targetFill,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";
import type { BattleFill, BattleState } from "./battle-state-execution.ts";
import type { CombatantId } from "./identity.ts";
import {
  chromaticOrbUnitId,
  fireBoltUnitId,
  iceKnifeUnitId,
  scorchingRayUnitId,
  shockingGraspUnitId,
  spellCasterId,
  spiritualWeaponUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  damageTypeChoiceFill,
  spatialMeleeSpellAttackProxyPositionFill,
  spatialMeleeSpellAttackProxyTargetFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { resolveBattleSubject } from "./unit-profile-admission.test-support.ts";

type TargetChoiceFill = Extract<BattleFill, { readonly kind: "targetChoice" }>;

export const SPELL_ATTACK_ROUTE_SPELL_IDS = [
  fireBoltUnitId,
  shockingGraspUnitId,
  scorchingRayUnitId,
  chromaticOrbUnitId,
  iceKnifeUnitId,
  spiritualWeaponUnitId,
] as const;

/** A battle where the caster can make the spell's attack on the target. */
export function spellAttack(
  spellId: string,
  target: Pick<
    Parameters<typeof spellBattle>[0],
    "targetConditions" | "targetHp" | "targetMaxHp" | "targetStatBlock"
  >,
): { readonly state: BattleState; readonly subject: BattleSubject } {
  const spell = spellRecord(spellId);
  const isCantrip =
    spellId === fireBoltUnitId || spellId === shockingGraspUnitId;
  const isBonusActionSpell = spellId === spiritualWeaponUnitId;
  const session = spellBattle({
    cantrips: isCantrip ? [spell] : [],
    preparedSpells: isCantrip ? [] : [spell],
    spellSlots: [
      { spellLevel: 1, count: 1 },
      { spellLevel: 2, count: 1 },
    ],
    ...target,
  });
  const { subject } = isBonusActionSpell
    ? bonusSpellAct({ session, spellId })
    : spellAct({ session, spellId });
  return { state: session.state, subject };
}

export type AttackInput = {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly targetId: CombatantId;
  readonly distanceFeet: number | null;
};

/** The attack up to its roll, and what the roll leads to. */
export function rollAttack(
  input: AttackInput & {
    readonly attackRoll: {
      readonly total: number;
      readonly naturalD20: number;
    };
  },
) {
  const { state, subject } = input;
  const fills: BattleFill[] = [];
  for (;;) {
    const pending = resolveBattleSubject({ state, subject, fills });
    if (pending.tag !== "needsHoles")
      throw new Error("Expected the attack to ask for its roll.");
    const holes = battleResolutionHolesForTest(pending);
    const roll = holes.find((hole) => hole.kind === "attackRoll");
    if (roll !== undefined) {
      fills.push(
        attackRollFill(roll, {
          ...input.attackRoll,
          ...(roll.rollMode === undefined ? {} : { rollMode: roll.rollMode }),
        }),
      );
      return {
        result: resolveBattleSubject({ state, subject, fills }),
        fills,
        rollMode: roll.rollMode,
      };
    }
    const answers = holes.flatMap((hole): readonly BattleFill[] => {
      if (hole.kind === "spatialMeleeSpellAttackProxyPosition")
        return [spatialMeleeSpellAttackProxyPositionFill({ hole })];
      if (hole.kind === "damageTypeChoice")
        return [damageTypeChoiceFill(hole, "fire")];
      return hole.kind === "targetChoice"
        ? [targetFillAtDistance(hole, input)]
        : [];
    });
    if (answers.length === 0) throw new Error("Expected an attack roll hole.");
    fills.push(...answers);
  }
}

/** The target answer with the attacker's distance from the target stated. */
function targetFillAtDistance(
  hole: Parameters<typeof spatialMeleeSpellAttackProxyTargetFill>[0],
  { targetId, distanceFeet, subject }: AttackInput,
): TargetChoiceFill {
  const stated =
    distanceFeet === null ? {} : { distanceFeet: movementFeet(distanceFeet) };
  if (subject.tag === "bonusActionSpell") {
    // The force's reach says nothing of the caster, who makes the attack.
    const fill = spatialMeleeSpellAttackProxyTargetFill(
      hole,
      spiritualWeaponUnitId,
      spellCasterId,
      targetId,
    );
    return {
      ...fill,
      spatialFacts: [
        ...(fill.spatialFacts ?? []),
        {
          kind: "spellTarget",
          casterId: spellCasterId,
          targetId,
          sourceProcedureRef: subject.procedureRef,
          ...stated,
        },
      ],
    };
  }
  const fill = targetFill(hole, targetId);
  return {
    ...fill,
    spatialFacts: (fill.spatialFacts ?? []).map((fact) =>
      fact.kind === "spellTarget" || fact.kind === "attackTargetDistance"
        ? { ...fact, ...stated }
        : fact,
    ),
  };
}
