// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.EMANATION_AURA_CONDITION_IMMUNITY
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.GRAPPLE_ON_HIT
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.emanation-aura-member-grant
// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.WORN_ITEM_BENEFITS
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-condition-immunity
// A combatant's conditions in the battle: what its own facts give it, less
// the conditions its features, the auras it benefits from and the magic items
// it wears make it immune to.
// RAW: .references/srd-5.2.1/rules-glossary.md, "Immunity": "If you have
// Immunity to a damage type or a condition, it doesn't affect you in any
// way."; classes.md, Paladin, "Aura of Courage": "If a Frightened ally enters
// the aura, that condition has no effect on that ally while there."
import type { ConditionState } from "@dnd/shared-algebras/conditions-algebra";
import type { Condition } from "@dnd/shared/types";
import {
  combatantConditionsUnderImmunities,
  conditionEffectHasCharmedConsequences,
} from "../active-effect/condition-ledger.ts";
import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import { characterUnitProcedureBindings } from "../character-execution-queries.ts";
import type { CombatantId } from "../identity.ts";
import { soundlessAreaConditions } from "./soundless-area.ts";
import {
  emanationAuraConditionImmunities,
  type EmanationAuraBattle,
} from "./emanation-aura-membership.ts";
import type { BattleObjectCustodyQuery } from "./object-custody-queries.ts";
import { wornItemConditionImmunitiesInEffect } from "./worn-items.ts";

/**
 * The battle facts a combatant's conditions derive from. Custody says whether
 * a worn magic item is still on its wearer.
 */
export type CombatantConditionsBattle = EmanationAuraBattle &
  BattleObjectCustodyQuery &
  Pick<BattleState, "grapples">;

/**
 * Battle facts with no auras, no grapples, no familiars and nothing on the ground: what a
 * creature's conditions read apart from the battle around it.
 */
export const BATTLE_WITHOUT_AURAS: CombatantConditionsBattle &
  Pick<BattleState, "companions"> = {
  companions: new Map(),
  combatants: new Map(),
  emanationAuraMembers: [],
  grapples: [],
  objectCustody: new Map(),
};

export function characterFeatureConditionImmunities(
  creature: BattleCreatureState,
): readonly Condition[] {
  if (creature.origin.kind !== "character") return [];
  return characterUnitProcedureBindings(creature.origin.execution).flatMap(
    ({ procedure }) =>
      procedure.kind === "unitSupportProfile" &&
      typeof procedure.execution === "object" &&
      procedure.execution.kind === "passiveConditionImmunity"
        ? procedure.execution.conditions
        : [],
  );
}

function featureAuraAndWornItemConditionImmunities(
  battle: CombatantConditionsBattle,
  creature: BattleCreatureState,
): readonly Condition[] {
  return [
    ...characterFeatureConditionImmunities(creature),
    ...emanationAuraConditionImmunities(battle, creature.combatantId),
    ...wornItemConditionImmunitiesInEffect(battle, creature),
  ];
}

/**
 * The combatant's conditions: its standalone conditions, those its active
 * effects give and those a grapple or a soundless area gives while it holds,
 * less those an effect, a feature, an active aura it benefits from, or a magic
 * item it wears makes it immune to.
 */
export function combatantConditions(
  battle: CombatantConditionsBattle,
  creature: BattleCreatureState,
): ConditionState {
  return combatantConditionsUnderImmunities(
    creature,
    featureAuraAndWornItemConditionImmunities(battle, creature),
    [
      ...conditionsWhileGrappled(battle, creature.combatantId),
      ...soundlessAreaConditions(battle, creature.combatantId),
    ],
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
 * condition and a Speed of 0: not while an effect, a feature or an active aura
 * makes it immune to Charmed.
 */
export function combatantConditionEffectHasCharmedConsequences(
  battle: CombatantConditionsBattle,
  creature: BattleCreatureState,
  effect: BattleActiveEffect,
): boolean {
  return conditionEffectHasCharmedConsequences(
    creature,
    featureAuraAndWornItemConditionImmunities(battle, creature),
    effect,
  );
}
