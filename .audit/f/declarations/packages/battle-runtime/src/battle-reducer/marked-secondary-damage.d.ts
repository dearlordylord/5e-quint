import {
  type BattleAfterDamageEvent,
  type BattleResolutionResult,
  type BattleCreatureState,
  type BattleFill,
  type BattleHoleId,
  type BattleOrdinaryHole,
  type BattleState,
  type SpellMarkedDamageRider,
} from "../battle-state-execution.ts";
import {
  type BattleProcedureExecutionRef,
  type CombatantId,
} from "../identity.ts";
import {
  type AttackDamageApplication,
  applyBattleHitPointDamage,
} from "./damage-apply.ts";
export declare function belongsToMarkedSecondaryDamage(input: {
  readonly holeId: BattleHoleId;
}): boolean;
type AcceptedMarkedDamageFills = readonly [
  Extract<
    BattleFill,
    {
      kind: "unitFeatureDecision";
    }
  >,
  Extract<
    BattleFill,
    {
      kind: "targetChoice";
    }
  >,
  Extract<
    BattleFill,
    {
      kind: "rolledDice";
    }
  >,
];
type MarkedSecondaryDamageSelection =
  | {
      readonly tag: "pass";
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: readonly [BattleOrdinaryHole, ...BattleOrdinaryHole[]];
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    }
  | {
      readonly tag: "damage";
      readonly featureRef: BattleProcedureExecutionRef;
      readonly ownerId: CombatantId;
      readonly target: BattleCreatureState;
      readonly accepted: AcceptedMarkedDamageFills;
      readonly damageRollId: BattleHoleId;
      readonly lifecycleFills: readonly BattleFill[];
      readonly reactionSpellTargetFacts: BattleAfterDamageEvent["reactionSpellTargetFacts"];
      readonly damageByType: ReadonlyMap<
        SpellMarkedDamageRider["damage"]["damageType"],
        number
      >;
    };
type AttributedDamageResult =
  | {
      readonly tag: "settled";
      readonly state: BattleState;
      readonly consumed: number;
      readonly consumedRelationships?: readonly BattleFill[];
      readonly secondaryDamageEvent?: BattleAfterDamageEvent;
      readonly deferredMarkedSecondary?: BattleDeferredMarkedSecondaryDamage;
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: readonly [BattleOrdinaryHole, ...BattleOrdinaryHole[]];
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
type PrimaryDamage = Parameters<typeof applyBattleHitPointDamage>[0] & {
  readonly damageSourceId: CombatantId;
};
export type BattleDeferredMarkedSecondaryDamage = Pick<
  SecondaryHit,
  "featureRef" | "ownerId" | "accepted" | "lifecycleFills"
> & {
  readonly originalTargetId: CombatantId;
  readonly markProcedureRef: BattleProcedureExecutionRef;
  readonly markEffectRef: SpellMarkedDamageRider["effectRef"];
  readonly occurrence: BattleHoleId;
  readonly spatialFacts: NonNullable<PrimaryDamage["spatialFacts"]>;
};
export declare function deferredMarkedDamageAnswerOffset(
  work: BattleDeferredMarkedSecondaryDamage,
  fills: readonly BattleFill[],
): number | null;
export declare function settleAttributedCreatureDamage(
  primary: PrimaryDamage,
  occurrence:
    | BattleHoleId
    | {
        readonly kind: "attackDamage";
        readonly damageRollId: BattleHoleId;
      },
  fills: readonly BattleFill[],
  timing?: "immediate" | "afterPrimaryReaction",
): AttributedDamageResult;
export type SettleAttackDamage = (
  damage: AttackDamageApplication,
  rollId: BattleHoleId,
) => AttributedDamageResult;
export declare function withMarkedAttackDamage<
  Input extends {
    readonly state: BattleState;
    readonly fills: readonly BattleFill[];
  },
>(
  input: Input,
  resolve: (input: Input, settle: SettleAttackDamage) => BattleResolutionResult,
): BattleResolutionResult;
export declare function settleAttributedAttackDamage(
  input: AttackDamageApplication,
  damageRollId: BattleHoleId,
  fills: readonly BattleFill[],
): AttributedDamageResult;
type SecondaryHit = Extract<
  MarkedSecondaryDamageSelection,
  {
    readonly tag: "damage";
  }
>;
export declare function markedSecondaryWorkMatchesOwner(
  state: BattleState,
  work: BattleDeferredMarkedSecondaryDamage,
): boolean;
export declare function settleDeferredMarkedSecondaryDamage(
  state: BattleState,
  work: BattleDeferredMarkedSecondaryDamage,
  fills: readonly BattleFill[],
):
  | {
      readonly tag: "needsHoles";
      readonly holes: readonly [BattleOrdinaryHole, ...BattleOrdinaryHole[]];
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    }
  | {
      tag: "skipped";
    }
  | {
      readonly tag: "settled";
      readonly state: BattleState;
      readonly secondaryDamageEvent: BattleAfterDamageEvent;
    };
export {};
