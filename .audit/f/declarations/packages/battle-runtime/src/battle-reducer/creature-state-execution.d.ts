import { type ConditionState } from "@dnd/shared-algebras/conditions-algebra";
import { type Condition } from "@dnd/shared/types";
import { type CharacterBattleResourceState } from "../character-battle-resource-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import { type CombatantId } from "../identity.ts";
import {
  type BattleActiveEffect,
  type BattleActiveEffectOccurrenceLocation,
  type BattleCharacterResourceSnapshot,
  type BattleCreatureOriginSnapshot,
  type BattleCreatureSnapshot,
  type BattleCreatureState,
  type BattleCreatureZeroHpLifecycleSnapshot,
  type BattleState,
} from "../battle-state-execution.ts";
export {
  battleCreatureStateWithDamageProjection,
  battleCreatureStateWithKnockOutPreservedConditions,
  battleCreatureStateWithoutKnockOut,
  knockedOutConditionState,
  knockedOutOneHp,
  nonKnockOutLifecycleFields,
} from "./creature-hit-point-state.ts";
export {
  combatantCanTakeActions,
  combatantCanTakeReactions,
} from "./creature-state-leaves.ts";
export {
  activeOngoingFeatureOccurrencesForCombatant,
  isCharacterBattleCreatureState,
  ongoingFeatureProfileForSourceKey,
} from "./creature-state-queries.ts";
export declare function normalizeEarlyEndedOngoingFeatures(
  state: BattleState,
): BattleState;
export type BattleActiveEffectOccurrenceSpatialClass =
  | "nonSpatial"
  | "area"
  | "line"
  | "object"
  | "anchored";
export type BattleActiveEffectOccurrenceSpatialProjection =
  | {
      readonly spatialClass: "nonSpatial";
      readonly location: Extract<
        BattleActiveEffectOccurrenceLocation,
        {
          readonly kind: "nonSpatial";
        }
      >;
    }
  | {
      readonly spatialClass: "area";
      readonly location: Extract<
        BattleActiveEffectOccurrenceLocation,
        {
          readonly kind: "area";
        }
      >;
    }
  | {
      readonly spatialClass: "line";
      readonly location: Extract<
        BattleActiveEffectOccurrenceLocation,
        {
          readonly kind: "line";
        }
      >;
    }
  | {
      readonly spatialClass: "object";
      readonly location: Extract<
        BattleActiveEffectOccurrenceLocation,
        {
          readonly kind: "object";
        }
      >;
    }
  | {
      readonly spatialClass: "anchored";
      readonly location: Extract<
        BattleActiveEffectOccurrenceLocation,
        {
          readonly kind: "area" | "object";
        }
      >;
    };
/** Structural class used when validating an encoded snapshot without effect payloads. */
export declare function battleActiveEffectOccurrenceSpatialClass(
  kind: BattleActiveEffect["kind"],
): BattleActiveEffectOccurrenceSpatialClass;
export declare function battleActiveEffectOccurrenceSpatialProjection(
  effect: BattleActiveEffect,
): BattleActiveEffectOccurrenceSpatialProjection;
export declare function combatantSnapshot(
  state: BattleState,
  combatant: BattleCreatureState,
): BattleCreatureSnapshot;
type BattleCreatureOriginProjection =
  | Extract<
      BattleCreatureOriginSnapshot,
      {
        readonly kind: "character";
      }
    >
  | Extract<
      BattleCreatureOriginSnapshot,
      {
        readonly kind: "statBlock";
      }
    >;
export declare function combatantOriginSnapshot(
  combatant: BattleCreatureState,
): BattleCreatureOriginProjection;
export declare function characterResourceSnapshot(
  resource: CharacterBattleResourceState,
): BattleCharacterResourceSnapshot;
export declare function combatantZeroHpLifecycleSnapshot(
  combatant: BattleCreatureState,
): BattleCreatureZeroHpLifecycleSnapshot;
export declare function activeConditions(
  state: ConditionState,
  includeGrappled?: boolean,
  includeHiddenInvisible?: boolean,
): readonly Condition[];
export declare function battleSubjectActorId(
  subject: BattleSubject,
): CombatantId;
export declare function isLegendaryAttackSubject(
  state: BattleState,
  subject: BattleSubject,
): boolean;
export declare function statBlockLegendaryActionWindowIsOpen(
  state: BattleState,
  actorId: CombatantId,
): boolean;
export declare function closeLegendaryActionWindow(
  state: BattleState,
): BattleState;
export declare function consumeLegendaryActionWindow(
  state: BattleState,
): BattleState;
