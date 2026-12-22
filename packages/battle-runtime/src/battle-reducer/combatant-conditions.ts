// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.EMANATION_AURA_CONDITION_IMMUNITY
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.GRAPPLE_ON_HIT
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.emanation-aura-member-grant
// A combatant's conditions in the battle: what its own facts give it, less
// the conditions the auras it benefits from make it immune to.
// RAW: .references/srd-5.2.1/rules-glossary.md, "Immunity": "If you have
// Immunity to a damage type or a condition, it doesn't affect you in any
// way."; classes.md, Paladin, "Aura of Courage": "If a Frightened ally enters
// the aura, that condition has no effect on that ally while there."
import type { ConditionState } from "@dnd/shared-algebras/conditions-algebra";
import type { Condition } from "@dnd/shared/types";
import {
  combatantConditionsUnderAuras,
  conditionEffectHasCharmedConsequences,
  type ConditionLedgerCreature,
} from "../active-effect/condition-ledger.ts";
import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  emanationAuraConditionImmunities,
  type EmanationAuraBattle,
} from "./emanation-aura-membership.ts";

/** The battle facts a combatant's conditions derive from. */
export type CombatantConditionsBattle = EmanationAuraBattle &
  Pick<BattleState, "grapples">;

/**
 * Battle facts with no auras and no grapples: what a creature's conditions read
 * once it has left the battle, as when its character takes them back to its
 * sheet.
 */
export const BATTLE_WITHOUT_AURAS: CombatantConditionsBattle = {
  combatants: new Map(),
  emanationAuraMembers: [],
  grapples: [],
};

/**
 * The combatant's conditions: its standalone conditions, those its active
 * effects give and those a grapple gives while it holds, less those an effect,
 * or an active aura it benefits from, makes it immune to.
 */
export function combatantConditions(
  battle: CombatantConditionsBattle,
  creature: ConditionLedgerCreature & Pick<BattleCreatureState, "combatantId">,
): ConditionState {
  return combatantConditionsUnderAuras(
    creature,
    emanationAuraConditionImmunities(battle, creature.combatantId),
    conditionsWhileGrappled(battle, creature.combatantId),
  );
}

/**
 * The conditions the grapple on the creature gives it, besides Grappled
 * itself: "it has the Restrained condition until the grapple ends".
 */
function conditionsWhileGrappled(
  battle: CombatantConditionsBattle,
  combatantId: CombatantId,
): readonly Condition[] {
  return battle.grapples.flatMap((grapple) =>
    grapple.targetId === combatantId &&
    "attackProcedureRef" in grapple &&
    grapple.conditionWhileGrappled !== undefined
      ? [grapple.conditionWhileGrappled]
      : [],
  );
}

/**
 * Whether this effect's Charmed also gives the combatant the Incapacitated
 * condition and a Speed of 0: not while an effect or an active aura makes it
 * immune to Charmed.
 */
export function combatantConditionEffectHasCharmedConsequences(
  battle: CombatantConditionsBattle,
  creature: ConditionLedgerCreature & Pick<BattleCreatureState, "combatantId">,
  effect: BattleActiveEffect,
): boolean {
  return conditionEffectHasCharmedConsequences(
    creature,
    emanationAuraConditionImmunities(battle, creature.combatantId),
    effect,
  );
}
