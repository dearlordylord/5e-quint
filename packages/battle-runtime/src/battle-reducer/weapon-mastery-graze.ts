// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.WEAPON_MASTERY_GRAZE
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.weapon-mastery-graze
import type { AttackGrant } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type { CombatantId } from "../identity.ts";
import { Match } from "effect";
import type {
  BattleAttackOutcomePoint,
  BattleCreatureState,
  BattleHoleId,
  BattleState,
  BattleTriggeredUseDecisionHole,
  TriggeredUseFills,
} from "../battle-state-execution.ts";
import { USE_OR_DECLINE_CHOICES } from "../battle-state-execution.ts";
import {
  offeredTriggeredUse,
  triggeredUseDecision,
  triggeredUseFillsAtPointIssue,
  type OfferedTriggeredUse,
} from "./triggered-use-stage.ts";
import { selectedWeaponMasteryProperty } from "./attack-roll.ts";
import { WEAPON_MASTERY_GRAZE_SUPPORT_PROFILE } from "../unit-feature-execution-constants.ts";
import type { DamageAmountByTypeEntry } from "./damage-helpers.ts";
import {
  CREATURE_ATTACK_TARGET,
  selectedWeaponDamage,
} from "./statblock-attacks.ts";

/**
 * What Graze does after one attack roll against a creature.
 *
 * - `notApplicable`: the attack hit or the weapon's mastery isn't an unlocked
 *   Graze.
 * - `needsDecision`: Graze applies and the attacker hasn't chosen yet.
 * - `declined`: the attacker chose not to deal the damage.
 * - `damage`: the attacker chose to deal it; the one entry is the damage
 *   before the target's own adjustments.
 */
export type WeaponMasteryGrazeOutcome =
  | { readonly tag: "notApplicable" }
  | {
      readonly tag: "needsDecision";
      readonly hole: BattleTriggeredUseDecisionHole;
    }
  | { readonly tag: "declined" }
  | {
      readonly tag: "damage";
      readonly damageByType: readonly [DamageAmountByTypeEntry];
    }
  | { readonly tag: "invalid"; readonly message: string };

/**
 * Resolves Graze for one attack roll, a use at the roll's miss point. SRD
 * 5.2.1 equipment.md, Graze: "If your attack roll with this weapon misses a
 * creature, you can deal damage to that creature equal to the ability modifier
 * you used to make the attack roll. This damage is the same type dealt by the
 * weapon, and the damage can be increased only by increasing the ability
 * modifier."
 *
 * The amount is the attack option's `abilityModifier`, the modifier of the
 * ability the attack roll used, not its damage modifier: an attack whose damage
 * leaves out a positive modifier still grazes for the whole modifier. A
 * modifier of 0 or less deals 0 damage and still offers Use or Decline.
 * No damage bonus, rider or extra die adds to the amount;
 * the target's Resistance and Vulnerability still apply (ASSUMPTIONS.md A54).
 */
export function resolveWeaponMasteryGraze(input: {
  readonly state: BattleState;
  readonly attacker: BattleCreatureState;
  /** The creature the attack missed, which Graze damages. */
  readonly targetId: CombatantId;
  readonly attackRollHoleId: BattleHoleId;
  readonly attack: SupportedAttackActionOption;
  readonly grantedBy: AttackGrant;
  readonly hit: boolean;
  readonly fills: TriggeredUseFills;
}): WeaponMasteryGrazeOutcome {
  const point = {
    attackRollHoleId: input.attackRollHoleId,
    outcome: "attackMissed",
  } as const satisfies BattleAttackOutcomePoint;
  const graze = input.hit
    ? null
    : weaponMasteryGrazeUse(
        input.state,
        input.attacker,
        input.targetId,
        input.attack,
        input.grantedBy,
      );
  const issue = triggeredUseFillsAtPointIssue(
    input.fills,
    point,
    graze === null ? [] : [graze.use],
  );
  if (issue !== null) return { tag: "invalid", message: issue };
  if (graze === null) return { tag: "notApplicable" };
  const decision = triggeredUseDecision(
    input.fills.decisions,
    point,
    graze.use,
  );
  return Match.value(decision).pipe(
    Match.when({ tag: "needsDecision" }, ({ hole }) => ({
      tag: "needsDecision" as const,
      hole,
    })),
    Match.when({ tag: "declined" }, () => ({ tag: "declined" as const })),
    Match.when({ tag: "invalid" }, ({ message }) => ({
      tag: "invalid" as const,
      message,
    })),
    Match.when({ tag: "chosen" }, () => ({
      tag: "damage" as const,
      damageByType: graze.damageByType,
    })),
    Match.exhaustive,
  );
}

function weaponMasteryGrazeUse(
  state: BattleState,
  attacker: BattleCreatureState,
  targetId: CombatantId,
  attack: SupportedAttackActionOption,
  grantedBy: AttackGrant,
): {
  readonly use: OfferedTriggeredUse<typeof USE_OR_DECLINE_CHOICES>;
  readonly damageByType: readonly [DamageAmountByTypeEntry];
} | null {
  const selection = selectedWeaponMasteryProperty({
    state,
    attacker,
    attack,
    target: CREATURE_ATTACK_TARGET,
    grantedBy,
    supportProfile: WEAPON_MASTERY_GRAZE_SUPPORT_PROFILE,
    event: "attackMissed",
  });
  if (selection === null) {
    return null;
  }
  return {
    use: offeredTriggeredUse({
      useRef: selection.procedureRef,
      actorId: attacker.combatantId,
      actsOn: [targetId],
      label: "Use Graze",
    }),
    damageByType: [
      {
        damageType: selectedWeaponDamage(selection.attack.weapon).damageType,
        amount: Math.max(0, Number(selection.attack.abilityModifier)),
      },
    ],
  };
}
