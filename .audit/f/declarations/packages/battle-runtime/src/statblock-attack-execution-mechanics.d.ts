import { PositiveInteger } from "@dnd/shared/types";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { CreatureAttackRollMechanics } from "@dnd/surface/surface/types";
import type { SupportedCreatureAttackRollMechanics } from "./battle-action-options.ts";
export type StatBlockAttackMechanicsSupportIssue =
  | {
      readonly kind: "unsupportedEffect";
      readonly effectOrdinal: PositiveInteger;
    }
  | {
      readonly kind: "unsupportedMechanics";
    };
export type StatBlockAttackMechanicsSupport =
  | {
      readonly kind: "supported";
    }
  | {
      readonly kind: "unsupported";
      readonly issues: ReadonlyNonEmptyArray<StatBlockAttackMechanicsSupportIssue>;
    };
export declare function statBlockProcedureEffectIsSupported(
  effect: CreatureAttackRollMechanics["onHit"][number],
): boolean;
/**
 * The single path-bearing attack support profile shared by authored admission
 * and runtime projection.  Callers translate effect ordinals into their own
 * graph paths; the support owner remains responsible for the effect rules.
 */
export declare function statBlockAttackMechanicsSupport(
  attack: CreatureAttackRollMechanics,
): StatBlockAttackMechanicsSupport;
export declare function creatureAttackRollMechanicsAreSupported(
  attack: CreatureAttackRollMechanics,
): attack is SupportedCreatureAttackRollMechanics;
