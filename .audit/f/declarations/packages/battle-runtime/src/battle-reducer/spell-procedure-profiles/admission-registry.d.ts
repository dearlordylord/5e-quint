import {
  type BattleSpellAdmissionSource,
  type SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import type { SpellAdmissionContext } from "./profile.ts";
import {
  type BattleSpellMechanicsAdmission,
  type SpellMechanicsAdmissionSource,
} from "./spell-mechanics-admission.ts";
import {
  type RegisteredAdmittedSpellMechanics,
  type RegisteredAdmittedStaticSpellMechanics,
  type RegisteredSpellProcedureAdmissionIssue,
  type RegisteredSpellProcedureMechanicsAdmission,
  type RegisteredStaticSpellMechanicsAdmissionIssue,
} from "./registry.ts";
/**
 * Static readers are derived from the canonical declaration table. This is a
 * registry view, not a second table: procedure ownership remains in each
 * profile declaration and synthesized execution-only procedures are omitted.
 */
export declare function registeredSpellProcedureMechanicsAdmissions(): readonly RegisteredSpellProcedureMechanicsAdmission[];
export declare function admitRegisteredStaticSpellMechanics(
  source: SpellMechanicsAdmissionSource,
): BattleSpellMechanicsAdmission<
  RegisteredAdmittedStaticSpellMechanics,
  RegisteredStaticSpellMechanicsAdmissionIssue
>;
/**
 * Admit one already-decoded Spell Definition mechanics graph through the
 * profile-owned static readers. Identity and contextual Battle facts belong
 * to the caller's outer admission join and are intentionally not accepted.
 */
export declare function admitRegisteredSpellProcedureMechanics(
  source: SpellMechanicsAdmissionSource,
): BattleSpellMechanicsAdmission<
  RegisteredAdmittedSpellMechanics,
  RegisteredSpellProcedureAdmissionIssue
>;
/**
 * Production spell admission performs static mechanics admission exactly
 * once, then invokes only the correlated closures returned by that admission.
 * Rejection and absence of Battle ownership remain distinct from a successful
 * admission whose current context happens to produce no invocation.
 */
export declare function admitRegisteredSpellProcedures(
  spell: BattleSpellAdmissionSource,
  ctx: SpellAdmissionContext,
):
  | {
      readonly tag: "notBattleOwned";
    }
  | {
      readonly tag: "rejected";
      readonly issues: readonly [
        RegisteredSpellProcedureAdmissionIssue,
        ...RegisteredSpellProcedureAdmissionIssue[],
      ];
    }
  | {
      readonly tag: "admitted";
      readonly invocations: readonly SupportedSpellInvocation[];
      readonly staticMechanics: readonly RegisteredAdmittedStaticSpellMechanics[];
    };
