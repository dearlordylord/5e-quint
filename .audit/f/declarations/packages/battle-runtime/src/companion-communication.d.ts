import type { MovementFeet } from "@dnd/shared/types";
import type {
  BattleActiveEffect,
  BattleInvalidReasonCode,
  BattleResolutionInput,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import type { CombatantId } from "./identity.ts";
export type SpawnedCompanionWithinCommunicationRangeFact = {
  readonly kind: "companionWithinCommunicationRangeOfOwner";
  readonly ownerId: CombatantId;
  readonly familiarId: CombatantId;
};
export type SpawnedCompanionTelepathicConnection = {
  readonly ownerId: CombatantId;
  readonly familiarId: CombatantId;
  readonly rangeFeet: MovementFeet;
  readonly sharedLanguageRequired: false;
};
export type CompanionSharedSensesEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: "spawnedCompanionSharedSenses";
  }
>;
export type SpawnedCompanionMechanicalTransition =
  | {
      readonly tag: "resolved";
      readonly state: BattleState;
    }
  | {
      readonly tag: "invalid";
      readonly reason: BattleInvalidReasonCode;
      readonly message: string;
    };
export declare function spawnedCompanionTelepathicConnection(
  state: BattleState,
  fact: SpawnedCompanionWithinCommunicationRangeFact,
): SpawnedCompanionTelepathicConnection | null;
export declare function shareSpawnedCompanionSenses(input: {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly fact: SpawnedCompanionWithinCommunicationRangeFact;
}): SpawnedCompanionMechanicalTransition;
export type PreparedSpawnedCompanionTouchSpellDelivery = {
  readonly tag: "prepared";
  readonly fills: BattleResolutionInput["fills"];
  readonly familiarId: CombatantId;
  readonly targetChoiceCount: number;
};
export declare function prepareTouchSpellDeliveryThroughSpawnedCompanion(input: {
  readonly state: BattleState;
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "actionSpell" | "bonusActionSpell";
    }
  >;
  readonly fills: BattleResolutionInput["fills"];
  readonly fact: SpawnedCompanionWithinCommunicationRangeFact;
  readonly reactionCommitment: "uncommitted" | "committed";
}):
  | PreparedSpawnedCompanionTouchSpellDelivery
  | Exclude<
      SpawnedCompanionMechanicalTransition,
      {
        readonly tag: "resolved";
      }
    >;
export declare function spendSpawnedCompanionTouchDeliveryReaction(input: {
  readonly state: BattleState;
  readonly familiarId: CombatantId;
  readonly actionCost: "reaction";
}):
  | {
      readonly tag: "resolved";
      readonly state: BattleState;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
