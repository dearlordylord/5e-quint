import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import { type MovementFeet } from "@dnd/shared/types";
import {
  type CreatureSpeedFacts,
  type SpecialSpeedCandidate,
} from "@dnd/shared-algebras/speed-algebra";
import type { SpeedType } from "@dnd/shared/game-facts";
import {
  type BattleMovementSpeedKind,
  type BattleSpecialSpeedKind,
} from "../battle-subjects.ts";
import { type PassiveSpeedKindGrantKind } from "../unit-feature-execution-constants.ts";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
export declare function effectiveWalkSpeed(
  state: BattleState,
  combatant: BattleCreatureState,
): MovementFeet;
export declare function effectiveMovementSpeed(
  state: BattleState,
  combatant: BattleCreatureState,
  speedKind: BattleMovementSpeedKind,
): MovementFeet;
export declare function baseWalkSpeed(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): number;
export declare function battleCreatureSpeedFacts(
  state: BattleState,
  combatant: BattleCreatureState,
): CreatureSpeedFacts;
export declare function battleSpecialSpeedCandidates(
  state: BattleState,
  combatant: BattleCreatureState,
): readonly SpecialSpeedCandidate[];
export declare function representedMovementSpeedKinds(
  state: BattleState,
  combatant: BattleCreatureState,
): readonly BattleMovementSpeedKind[];
export declare function isBattleLiteralSpecialSpeed(speed: {
  readonly kind: SpeedType;
  readonly feet: {
    readonly kind: string;
  };
}): speed is {
  readonly kind: BattleSpecialSpeedKind;
  readonly feet: {
    readonly kind: "literal";
    readonly value: number;
  };
};
export declare function passiveSpeedKindGrantKinds(
  combatant: BattleCreatureState,
): readonly PassiveSpeedKindGrantKind[];
