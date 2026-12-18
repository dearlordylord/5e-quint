import { type ConditionState } from "@dnd/shared-algebras/conditions-algebra";
import { Hp } from "@dnd/shared/types";
import type {
  BattleCreatureKnockOutLifecycle,
  BattleCreatureState,
} from "../battle-state-execution.ts";
import type { HpDamageProjection } from "./battle-runtime-protocol.ts";
import {
  type KnockedOutConditionState as KnockedOutConditionStateT,
  type KnockedOutOneHp as KnockedOutOneHpT,
} from "./knocked-out-state.ts";
export declare function knockedOutOneHp(): KnockedOutOneHpT;
export declare function knockedOutConditionState(
  conditions: ConditionState,
): KnockedOutConditionStateT;
/** A creature with these standalone conditions; a knocked-out creature stays Unconscious. */
export declare function battleCreatureStateWithKnockOutPreservedConditions(
  combatant: BattleCreatureState,
  standaloneConditions: ConditionState,
): BattleCreatureState;
export declare function nonKnockOutLifecycleFields(
  hp: Hp,
  standaloneConditions: ConditionState,
): BattleCreatureKnockOutLifecycle;
export declare function battleCreatureStateWithoutKnockOut(
  combatant: BattleCreatureState,
  hp: Hp,
  standaloneConditions: ConditionState,
): BattleCreatureState;
export declare function battleCreatureStateWithDamageProjection(
  combatant: BattleCreatureState,
  projection: HpDamageProjection,
): BattleCreatureState;
