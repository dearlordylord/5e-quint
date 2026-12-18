// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-conjure-minor-elementals-emanation-aura
// The damage types an attacker picks for a hit before its damage roll:
// Frenzy's, and each of its spell Emanations' extra damage on a creature in
// one (Conjure Minor Elementals).
import type { AttackGrant } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { DamageType } from "@dnd/surface/surface/types";

import type {
  BattleDamageTypeChoiceHole,
  BattleFill,
  BattleResolutionResult,
  BattleState,
  SpellEmanationTargetDamageRider,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type { CombatantId } from "../identity.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import {
  NO_SPELL_EMANATION_TARGET_DAMAGE,
  spellEmanationTargetDamageRiders,
} from "./spell-emanation-target-damage.ts";
import {
  CREATURE_ATTACK_TARGET,
  frenzyDamageTypeDecision,
  type FrenzyDamageTypeDecision,
} from "./statblock-attacks.ts";

export type HitDamageDecisions =
  | { readonly tag: "result"; readonly result: BattleResolutionResult }
  | {
      readonly tag: "decided";
      readonly frenzyDamageType: Exclude<
        FrenzyDamageTypeDecision,
        { readonly tag: "decisionRequired" | "invalid" }
      >;
      readonly emanationTargetDamageRiders: readonly SpellEmanationTargetDamageRider[];
    };

/**
 * The damage types the attacker picks for the hit, asked before its damage:
 * Frenzy's, then each of its spell Emanations' extra damage on a creature in
 * one (Conjure Minor Elementals). A miss asks only Frenzy's, which then
 * refuses a pick.
 */
export function hitDamageDecisions(input: {
  readonly resolution: {
    readonly state: BattleState;
    readonly fills: readonly BattleFill[];
    readonly subject: BattleSubject;
  };
  readonly attack: SupportedAttackActionOption;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly selectedFrenzyDamageType: DamageType | undefined;
  readonly grantedBy: AttackGrant;
  readonly hit: boolean;
  readonly attackRolledState: BattleState;
  readonly attackKey: string;
}): HitDamageDecisions {
  const frenzyDamageType = frenzyDamageTypeDecision({
    state: input.attackRolledState,
    attackerId: input.attackerId,
    attack: input.attack,
    target: CREATURE_ATTACK_TARGET,
    grantedBy: input.grantedBy,
    hitWithAttackRoll: input.hit,
    selectedDamageType: input.selectedFrenzyDamageType,
  });
  const emanationDamage = input.hit
    ? spellEmanationTargetDamageRiders({
        state: input.attackRolledState,
        attackerId: input.attackerId,
        targetId: input.targetId,
        fills: input.resolution.fills,
        attackKey: input.attackKey,
      })
    : NO_SPELL_EMANATION_TARGET_DAMAGE;
  if (frenzyDamageType.tag === "invalid") {
    return hitDamageDecisionInvalid(input, frenzyDamageType.message);
  }
  if (emanationDamage.tag === "invalid") {
    return hitDamageDecisionInvalid(input, emanationDamage.message);
  }
  if (frenzyDamageType.tag === "decisionRequired") {
    return hitDamageDecisionHoles(input, [
      frenzyDamageType.hole,
      ...(emanationDamage.tag === "decisionRequired"
        ? emanationDamage.holes
        : []),
    ]);
  }
  if (emanationDamage.tag === "decisionRequired") {
    return hitDamageDecisionHoles(input, emanationDamage.holes);
  }
  return {
    tag: "decided",
    frenzyDamageType,
    emanationTargetDamageRiders: emanationDamage.riders,
  };
}

function hitDamageDecisionInvalid(
  input: Pick<Parameters<typeof hitDamageDecisions>[0], "resolution">,
  message: string,
): HitDamageDecisions {
  return {
    tag: "result",
    result: invalidResult(input.resolution.state, "invalidFill", message),
  };
}

function hitDamageDecisionHoles(
  input: Pick<
    Parameters<typeof hitDamageDecisions>[0],
    "resolution" | "attackRolledState"
  >,
  holes: ReadonlyNonEmptyArray<BattleDamageTypeChoiceHole>,
): HitDamageDecisions {
  return {
    tag: "result",
    result: needsHolesResult(
      input.attackRolledState,
      input.resolution.subject,
      holes,
    ),
  };
}
