// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-bestow-curse
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CURSE_EFFECTS
//
// The extra damage a creature's curse makes it take from the curse's caster.
//
// RAW anchor:
//   - SRD 5.2.1, spells.md, Bestow Curse: "If you deal damage to the target
//     with an attack roll or a spell, the target takes an extra 1d8 Necrotic
//     damage."
//
// The extra dice are the last roll groups of the damage roll that damages the
// creature, one group per curse, which the hole lists as its
// `spellTargetDamageRiders`. An attack's roll takes them like any other
// spell's extra damage on the hit (spellTargetDamageDecision). A spell's roll
// without an attack roll takes them here: its own dice are read apart from
// them, so a successful save halves only the spell's own damage
// (ASSUMPTIONS.md A130).
import {
  rolledDiceTotal,
  validateRolledDiceForDiceExpr,
} from "@dnd/shared-algebras/runtime-dice-algebra";
import type { RolledDiceGroup } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { DamageType } from "@dnd/shared/types";

import type {
  SpellCurseDamageRider,
  SpellTargetDamageRider,
} from "../active-effect/types.ts";
import type {
  BattleRolledDiceFill,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { extraDamageCursesFrom } from "./spell-curse.ts";

/** Extra damage a curse adds once the rest of the damage damages the creature. */
export type SpellCurseDamage = {
  readonly targetId: CombatantId;
  readonly damageType: DamageType;
  readonly amount: number;
};

/** The extra damage of the caster's curses on one creature. */
export function spellCurseDamageRiders(
  state: BattleState,
  casterId: CombatantId,
  targetId: CombatantId,
): readonly SpellCurseDamageRider[] {
  const target = state.combatants.get(targetId);
  return target === undefined
    ? []
    : extraDamageCursesFrom(target, casterId).map(
        ({ sourceProcedureRef, sourceCombatantId, curse }) => ({
          kind: "spellCurseDamageRider",
          sourceProcedureRef,
          sourceCombatantId,
          targetCombatantId: targetId,
          damage: curse.damage,
        }),
      );
}

/**
 * The extra damage of the caster's curses on the creatures one damage roll
 * damages. A creature the roll damages more than once (Magic Missile's darts,
 * which strike together) counts once.
 */
export function spellCurseDamageRidersForTargets(
  state: BattleState,
  casterId: CombatantId,
  targetIds: Iterable<CombatantId>,
): readonly SpellCurseDamageRider[] {
  return [...new Set(targetIds)].flatMap((targetId) =>
    spellCurseDamageRiders(state, casterId, targetId),
  );
}

/** A curse's extra damage with its dice doubled, as a Critical Hit rolls them. */
export function criticalHitCurseDamageRider(
  rider: SpellCurseDamageRider,
): SpellCurseDamageRider {
  const { damage } = rider;
  return {
    ...rider,
    damage: {
      ...damage,
      expr: { ...damage.expr, dice: damage.expr.dice * 2 },
    },
  };
}

/**
 * The damage roll's hole, asking for the curses' dice after its own. The riders
 * name each curse's own dice. The label names the dice to roll, doubled on a
 * Critical Hit.
 */
export function withSpellCurseDamageRiders<
  Hole extends {
    readonly label: string;
    readonly critical?: boolean;
    readonly spellTargetDamageRiders?: readonly SpellTargetDamageRider[];
  },
>(hole: Hole, riders: readonly SpellCurseDamageRider[]): Hole {
  if (riders.length === 0) return hole;
  const rolled =
    hole.critical === true ? riders.map(criticalHitCurseDamageRider) : riders;
  const dice = rolled
    .map(
      ({ damage: { expr, damageType } }) =>
        `${expr.dice}d${expr.dieSize}-${damageType}`,
    )
    .join("+");
  return {
    ...hole,
    label: `${hole.label}, then curse damage (${dice})`,
    spellTargetDamageRiders: [
      ...(hole.spellTargetDamageRiders ?? []),
      ...riders,
    ],
  };
}

/** A damage roll's own groups, and its curses' groups after them. */
export function splitSpellDamageRoll(
  roll: BattleRolledDiceFill,
  ownGroupCount: number,
): {
  readonly ownRoll: BattleRolledDiceFill;
  readonly curseGroups: readonly RolledDiceGroup[];
} {
  const [firstGroup, ...otherGroups] = roll.value;
  const ownOtherGroups = Math.max(0, ownGroupCount - 1);
  return {
    ownRoll: {
      ...roll,
      value: [firstGroup, ...otherGroups.slice(0, ownOtherGroups)],
    },
    curseGroups: otherGroups.slice(ownOtherGroups),
  };
}

/** Why the roll groups after a damage roll's own aren't its curses' dice. */
export function spellCurseDamageGroupsIssue(
  groups: readonly RolledDiceGroup[],
  riders: readonly SpellCurseDamageRider[],
): string | null {
  if (groups.length !== riders.length) {
    return "Curse damage takes one roll group for each curse, after the spell's own dice.";
  }
  return (
    groups
      .map((group, index) =>
        validateRolledDiceForDiceExpr([group], riders[index]!.damage.expr),
      )
      .find((issue) => issue !== null)?.reason ?? null
  );
}

/** The curse damage the roll groups after a damage roll's own come to. */
export function spellCurseDamageFromGroups(
  groups: readonly RolledDiceGroup[],
  riders: readonly SpellCurseDamageRider[],
): readonly SpellCurseDamage[] {
  return riders.flatMap(({ targetCombatantId, damage }, index) => {
    const group = groups[index];
    return group === undefined
      ? []
      : [
          {
            targetId: targetCombatantId,
            damageType: damage.damageType,
            amount: rolledDiceTotal([group]) + (damage.expr.flat ?? 0),
          },
        ];
  });
}

type InvalidDamageRoll = { readonly tag: "invalid"; readonly message: string };

/**
 * Resolves a spell's damage roll with its curses' dice read off its end. The
 * spell checks and applies `ownRoll` as if no creature were cursed, and
 * `curseDamage` then joins the damage of each creature it damages.
 */
export function resolveSpellDamageRollWithCurses<
  Resolution extends { readonly tag: "resolved" | "additions" },
>(
  roll: BattleRolledDiceFill,
  riders: readonly SpellCurseDamageRider[],
  resolveOwnRoll: (
    ownRoll: BattleRolledDiceFill,
  ) => Resolution | InvalidDamageRoll,
):
  | InvalidDamageRoll
  | (Resolution & {
      readonly ownRoll: BattleRolledDiceFill;
      readonly curseDamage: readonly SpellCurseDamage[];
    }) {
  const { ownRoll, curseGroups } = splitSpellDamageRoll(
    roll,
    roll.value.length - riders.length,
  );
  const resolution = resolveOwnRoll(ownRoll);
  if (resolution.tag === "invalid") return resolution;
  const message = spellCurseDamageGroupsIssue(curseGroups, riders);
  return message === null
    ? {
        ...resolution,
        ownRoll,
        curseDamage: spellCurseDamageFromGroups(curseGroups, riders),
      }
    : { tag: "invalid", message };
}

/** The curse damage that is for the creature. */
export function spellCurseDamageTo(
  curseDamage: readonly SpellCurseDamage[],
  targetId: CombatantId,
): readonly SpellCurseDamage[] {
  return curseDamage.filter((curse) => curse.targetId === targetId);
}
