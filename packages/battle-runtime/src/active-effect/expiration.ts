import type { ElapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import type { Round as RoundType } from "@dnd/shared/types";
import type { CombatantId } from "../identity.ts";

export type BattleActiveEffectExpiration =
  | {
      readonly kind: "startOfTurn";
      readonly combatantId: CombatantId;
    }
  | {
      readonly kind: "endOfTurn";
      readonly combatantId: CombatantId;
      readonly round: RoundType;
    }
  | {
      readonly kind: "concentration";
      readonly combatantId: CombatantId;
      readonly durationTicks?: ElapsedTimeTicks;
    }
  | DurationBattleActiveEffectExpiration
  | {
      readonly kind: "untilDispelled";
    };

/** Ends at the start of the effect source's next turn. */
export type BattleSourceTurnActiveEffectExpiration = {
  readonly kind: "startOfSourceTurn";
};

/** Ends when the creature's fire is extinguished or goes out, at no set time. */
export type BattleFireActiveEffectExpiration = {
  readonly kind: "untilExtinguished";
};

/** Ends when the attached monster detaches or is detached, at no set time. */
export type BattleAttachmentActiveEffectExpiration = {
  readonly kind: "untilDetached";
};

/** Ends with the grapple that the effect comes with. */
export type BattleGrappleActiveEffectExpiration = {
  readonly kind: "untilGrappleEnds";
};

export type DurationBattleActiveEffectExpiration = {
  readonly kind: "duration";
  readonly durationTicks: ElapsedTimeTicks;
};

export type TurnAnchoredBattleActiveEffectExpiration = Extract<
  BattleActiveEffectExpiration,
  { readonly kind: "startOfTurn" } | { readonly kind: "endOfTurn" }
>;
