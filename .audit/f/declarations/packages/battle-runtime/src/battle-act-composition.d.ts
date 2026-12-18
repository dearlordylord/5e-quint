import type {
  BattleActDiscoveryCandidate,
  BattleActPresentation,
  BattleState,
  AvailableBattleAct,
} from "./battle-state-execution.ts";
import type { AuthoredSelectedSpellInvocation } from "./character-execution-admission.ts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { BattleProcedureExecutionRef, CombatantId } from "./identity.ts";
import type { BattleSubject, SpellInvocationRef } from "./battle-subjects.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import type { StatBlockProjectionIssue } from "./stat-block-execution-state.ts";
export declare function battleActSpellPresentation(act: AvailableBattleAct):
  | Extract<
      BattleActPresentation,
      {
        readonly kind: "spell";
      }
    >
  | undefined;
export declare function battleActSpellSlotPresentation(
  act: AvailableBattleAct,
):
  | (Extract<
      BattleActPresentation,
      {
        readonly kind: "spell";
      }
    > & {
      readonly invocation: Extract<
        SpellInvocationRef,
        {
          readonly tag: "spellSlot";
        }
      >;
    })
  | undefined;
export declare function battleActUnitPresentation(act: AvailableBattleAct):
  | Extract<
      BattleActPresentation,
      {
        readonly kind: "unit";
      }
    >
  | undefined;
export declare function battleActDruidWildShapePresentation(
  act: AvailableBattleAct,
):
  | Extract<
      BattleActPresentation,
      {
        readonly kind: "druidWildShapeForm";
      }
    >
  | undefined;
export declare function discoverBattleActs(
  session: BattleRuntimeSession,
): readonly AvailableBattleAct[];
export type BattleStatBlockActDiscovery = {
  readonly acts: readonly AvailableBattleAct[];
  readonly statBlockProjectionIssues: readonly {
    readonly combatantId: CombatantId;
    readonly issues: ReadonlyNonEmptyArray<StatBlockProjectionIssue>;
  }[];
};
export declare function discoverBattleActsWithStatBlockProjectionIssues(
  session: BattleRuntimeSession,
): BattleStatBlockActDiscovery;
export declare function presentBattleActs(
  session: BattleRuntimeSession,
  candidates: readonly BattleActDiscoveryCandidate[],
): readonly AvailableBattleAct[];
export declare function battleActsWithReducerRouteEvents<
  TAct extends BattleActDiscoveryCandidate,
>(state: BattleState, acts: readonly TAct[]): readonly TAct[];
export declare function battleSubjectPresentation(
  session: BattleRuntimeSession,
  subject: BattleSubject,
): BattleActPresentation | undefined;
export declare function battleAdmittedSpellPresentations(
  session: BattleRuntimeSession,
): readonly Extract<
  BattleActPresentation,
  {
    readonly kind: "spell";
  }
>[];
export declare function battleSelectedSpellInvocationForProcedure(
  session: BattleRuntimeSession,
  actorId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
): AuthoredSelectedSpellInvocation | undefined;
