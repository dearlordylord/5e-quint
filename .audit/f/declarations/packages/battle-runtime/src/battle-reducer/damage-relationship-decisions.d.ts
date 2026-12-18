import type { BattleSubject } from "../battle-subjects.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import { type DamageAmount } from "@dnd/shared/types";
import type {
  BattleDamageRelationshipDecisionFill,
  BattleDamageRelationshipDecisionFacts,
  BattleDamageRelationshipDecisionHole,
  BattleDamageRelationshipDecisions,
  BattleAttackDamageDisposition,
  BattleFill,
  BattleHoleId,
  BattleState,
  BattleTargetSpatialFact,
  BattleTemporaryHitPointChoiceHole,
  BattleTemporaryHitPointChoiceFill,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { type BattleHitPointDamageApplication } from "./damage-apply.ts";
export type DamageRelationshipDecisionParseResult =
  | {
      readonly tag: "ok";
      readonly decisionsByRelationshipHole: DamageRelationshipDecisionsByHole;
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
type DamageRelationshipFillCheck<Decisions> =
  | {
      readonly tag: "ok";
      readonly decisions: Decisions | undefined;
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: readonly [
        (
          | BattleDamageRelationshipDecisionHole
          | BattleTemporaryHitPointChoiceHole
        ),
        ...(
          | BattleDamageRelationshipDecisionHole
          | BattleTemporaryHitPointChoiceHole
        )[],
      ];
    }
  | {
      readonly tag: "invalid";
      readonly message: string;
    };
export type DamageRelationshipDecisionFillCheck =
  | Exclude<
      DamageRelationshipFillCheck<BattleDamageRelationshipDecisions>,
      {
        readonly tag: "ok";
      }
    >
  | {
      readonly tag: "ok";
      readonly decisions: BattleDamageRelationshipDecisions | undefined;
      readonly state: BattleState;
    };
type DamageRelationshipDecisionFacts = readonly [
  BattleDamageRelationshipDecisionFacts,
  ...BattleDamageRelationshipDecisionFacts[],
];
type DamageRelationshipApplication = {
  readonly targetId: CombatantId;
  readonly damageAmount: DamageAmount;
  readonly damageDisposition?: BattleAttackDamageDisposition | undefined;
};
export declare class DamageRelationshipDecisionsByHole {
  #private;
  private constructor();
  static parse(input: {
    readonly fills: readonly BattleFill[];
    readonly damageEventHoleIds: ReadonlySet<BattleHoleId>;
    readonly owner:
      | "an Attack"
      | "a Spell"
      | "a chained Spell"
      | "a damage feature";
  }): DamageRelationshipDecisionParseResult;
  check(
    damageEventHoleId: BattleHoleId,
    hole: BattleDamageRelationshipDecisionHole | null,
    expectedHoleId?: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId,
  ): DamageRelationshipFillCheck<DamageRelationshipDecisionFacts>;
  receivedFills(): readonly BattleFill[];
  relationshipFills(
    damageEventHoleId: BattleHoleId,
  ): readonly BattleDamageRelationshipDecisionFill[];
  receiptFills(
    damageEventHoleId: BattleHoleId,
  ): readonly BattleTemporaryHitPointChoiceFill[];
  unexpectedFillForAbsentEvent(damageEventHoleId: BattleHoleId): string | null;
}
export declare function damageRelationshipDecisionHole(input: {
  readonly state: BattleState;
  readonly damageEventHoleId: BattleHoleId;
  readonly damageSourceId: CombatantId;
  readonly targets: readonly DamageRelationshipApplication[];
  readonly spatialFacts: readonly BattleTargetSpatialFact[];
}): BattleDamageRelationshipDecisionHole | null;
export type DamageRelationshipApplicationResolution =
  | Exclude<
      DamageRelationshipDecisionFillCheck,
      {
        readonly tag: "ok";
      }
    >
  | {
      readonly tag: "ok";
      readonly state: BattleState;
      readonly decisions: BattleDamageRelationshipDecisions | undefined;
      readonly consumedFills: readonly BattleFill[];
    };
export declare function isDamageRelationshipAnswer(fill: BattleFill): boolean;
export declare function damageRelationshipFillBelongsToEvent(
  fill: {
    readonly kind: string;
    readonly holeId: BattleHoleId;
  },
  event: BattleHoleId,
): boolean;
type DamageRelationshipApplicationInput = {
  readonly application: BattleHitPointDamageApplication;
  readonly damageEventHoleId: BattleHoleId;
  readonly fills: readonly BattleFill[];
  readonly scope?: {
    readonly kind: "targets";
    readonly targetIds: readonly CombatantId[];
  };
};
export declare function resolveDamageRelationshipApplication(
  input: DamageRelationshipApplicationInput,
): DamageRelationshipApplicationResolution;
type PendingDamageRelationshipHoles = Extract<
  DamageRelationshipApplicationResolution,
  {
    readonly tag: "needsHoles";
  }
>["holes"];
type PendingDamageRelationshipResult =
  | ReturnType<typeof invalidResult>
  | ReturnType<
      typeof needsHolesResult<PendingDamageRelationshipHoles, BattleSubject>
    >;
export declare function pendingDamageRelationshipResult(
  pending: Exclude<
    DamageRelationshipApplicationResolution,
    {
      readonly tag: "ok";
    }
  >,
  input: {
    readonly errorState: BattleState;
    readonly awaitState: BattleState;
    readonly subject: BattleSubject;
  },
): PendingDamageRelationshipResult;
export declare function resolveDamageRelationshipSequence<Item>(input: {
  readonly state: BattleState;
  readonly items: readonly Item[];
  readonly application: (
    state: BattleState,
    item: Item,
    index: number,
  ) => BattleHitPointDamageApplication | undefined;
  readonly damageEventHoleId: BattleHoleId;
  readonly fills: readonly BattleFill[];
  readonly scope: DamageRelationshipApplicationInput["scope"];
}): DamageRelationshipApplicationResolution;
export declare function isEnemyZeroHitPointTemporaryHitPointChoice(
  fill: BattleFill,
): fill is BattleTemporaryHitPointChoiceFill;
export {};
