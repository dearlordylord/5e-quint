import type { SpeedType } from "@dnd/shared/game-facts";
import { type MovementDeltaFeet, type MovementFeet } from "@dnd/shared/types";
export type SpeedChange =
  | {
      readonly kind: "delta";
      readonly deltaFeet: MovementDeltaFeet;
    }
  | {
      readonly kind: "ratio";
      readonly numerator: number;
      readonly denominator: number;
    };
export type SpecialSpeedCandidate =
  | {
      readonly kind: "fixed";
      readonly speedType: Exclude<SpeedType, "walk">;
      readonly speedFeet: MovementFeet;
    }
  | {
      readonly kind: "equalToSpeed";
      readonly speedType: Exclude<SpeedType, "walk">;
    };
export type CreatureSpeedFacts = {
  readonly ordinarySpeedFeet: MovementFeet;
  readonly speedChanges: readonly SpeedChange[];
  readonly specialSpeeds: readonly SpecialSpeedCandidate[];
  readonly terminalSpeedZero: boolean;
};
export type EffectiveSpeedTable = ReadonlyMap<SpeedType, MovementFeet>;
export declare function effectiveSpeeds(
  facts: CreatureSpeedFacts,
): EffectiveSpeedTable;
export declare function effectiveSpeed(
  facts: CreatureSpeedFacts,
  speedType: SpeedType,
): MovementFeet | null;
