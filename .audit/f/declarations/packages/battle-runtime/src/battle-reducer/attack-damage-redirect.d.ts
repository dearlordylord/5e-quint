import {
  DamageAmount,
  type DamageType,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import { type CharacterBattleResourceState } from "../character-battle-resource-execution.ts";
import { CombatantId } from "../identity.ts";
import { type DamageRelationshipDecisionsByHole } from "./damage-relationship-decisions.ts";
export {
  attackDamageEventAfterPendingReduction,
  attackDamageEventAfterPendingReductions,
  attackDamageEventAmountBeforeTargetAdjustments,
  attackDamageEventAmountForTarget,
  attackDamageEventEntries,
  attackDamageEventWithEntries,
  attackFillsForAttackHitReplay,
  damageAmountByTypeEntriesAfterScalarReduction,
} from "./attack-damage-events.ts";
import type {
  AttackDamageReductionRedirectTargetGate,
  AttackDamageReductionZeroDamageRedirectAvailableOffer,
  AttackDamageReductionZeroDamageRedirectOffer,
  AttackDamageReductionZeroDamageRedirectSelection,
  BattleAttackDamageEvent,
  BattleAttackKindForRedirect,
  BattleCreatureState,
  BattleFill,
  BattleHole,
  BattleOrdinaryHole,
  BattlePendingAttackDamageReduction,
  BattleRolledDiceFill,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
type RedirectPending =
  | {
      readonly next: "decision";
    }
  | {
      readonly next: "target";
    }
  | {
      readonly next: "save";
      readonly targetId: CombatantId;
    }
  | {
      readonly next: "damageType";
      readonly choices: readonly DamageType[];
    }
  | {
      readonly next: "damage";
    };
type RealizedRedirectDamage =
  | {
      readonly kind: "missing";
    }
  | {
      readonly kind: "mixed";
      readonly choices: readonly DamageType[];
    }
  | {
      readonly kind: "single";
      readonly damageType: DamageType;
    };
type RedirectSelectionResult =
  | {
      readonly tag: "pending";
      readonly pending: RedirectPending;
    }
  | {
      readonly tag: "invalid" | "unsupported";
      readonly message: string;
    }
  | AttackDamageReductionZeroDamageRedirectSelection;
export declare const redirectRejectionReasons: {
  readonly invalid: "invalidFill";
  readonly unsupported: "unsupportedActOption";
};
export declare function attackDamageReductionZeroDamageRedirectSelection(input: {
  readonly state: BattleState;
  readonly reactorId: CombatantId;
  readonly offer: AttackDamageReductionZeroDamageRedirectOffer;
  readonly realizedDamage: RealizedRedirectDamage;
  readonly target:
    | Extract<
        BattleFill,
        {
          readonly kind: "targetChoice";
        }
      >
    | undefined;
  readonly save:
    | Extract<
        BattleFill,
        {
          readonly kind: "savingThrowOutcome";
        }
      >
    | undefined;
  readonly damage: BattleRolledDiceFill | undefined;
  readonly damageType: DamageType | undefined;
}): RedirectSelectionResult;
export declare function resolveAttackDamageReductionZeroDamageRedirectAfterReduction(input: {
  readonly state: BattleState;
  readonly reductions: readonly BattlePendingAttackDamageReduction[];
  readonly originalDamageEvent: BattleAttackDamageEvent;
  readonly reducedDamageBeforeTargetAdjustments: DamageAmount;
  readonly redirectDamageType: DamageType | undefined;
  readonly redirectDecision:
    | Extract<
        BattleFill,
        {
          readonly kind: "unitFeatureDecision";
        }
      >
    | undefined;
  readonly redirectTarget:
    | Extract<
        BattleFill,
        {
          readonly kind: "targetChoice";
        }
      >
    | undefined;
  readonly redirectSave:
    | Extract<
        BattleFill,
        {
          readonly kind: "savingThrowOutcome";
        }
      >
    | undefined;
  readonly redirectDamage:
    | Extract<
        BattleFill,
        {
          readonly kind: "rolledDice";
        }
      >
    | undefined;
  readonly saveGatedConditionWithRepeatDamageRepeatSaves: readonly Extract<
    BattleFill,
    {
      readonly kind: "savingThrowOutcome";
    }
  >[];
  readonly damageRelationshipDecisions: DamageRelationshipDecisionsByHole;
}):
  | {
      readonly tag: "ok";
      readonly state: BattleState;
      readonly damageRepeatSaveHoleIds: readonly BattleHole["holeId"][];
    }
  | {
      readonly tag: "needsHoles";
      readonly state: BattleState;
      readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>;
    }
  | Extract<
      RedirectSelectionResult,
      {
        readonly message: string;
      }
    >;
export declare function attackDamageReductionZeroDamageRedirectHoles(
  state: BattleState,
  offer: AttackDamageReductionZeroDamageRedirectAvailableOffer,
  pending: RedirectPending,
  realizedDamage: RealizedRedirectDamage,
): readonly BattleOrdinaryHole[];
export declare function attackDamageReductionZeroDamageRedirectTargetChoices(
  state: BattleState,
  reactorId: CombatantId,
): readonly CombatantId[];
export declare function attackDamageReductionRedirectResourceAvailable(
  state: BattleState,
  reactorId: CombatantId,
  offer: AttackDamageReductionZeroDamageRedirectOffer,
): boolean;
export declare function spendAttackDamageReductionRedirectResource(
  state: BattleState,
  reactorId: CombatantId,
  offer: AttackDamageReductionZeroDamageRedirectOffer,
): BattleState;
export declare function attackDamageReductionRedirectResource(
  reactor: BattleCreatureState | undefined,
  offer: AttackDamageReductionZeroDamageRedirectOffer,
): CharacterBattleResourceState | undefined;
export declare function hasAttackDamageReductionRedirectTargetSpatialFact(
  facts: readonly BattleTargetSpatialFact[],
  sourceId: CombatantId,
  targetId: CombatantId,
  attackKind: BattleAttackKindForRedirect,
  targetGate: AttackDamageReductionRedirectTargetGate,
): boolean;
