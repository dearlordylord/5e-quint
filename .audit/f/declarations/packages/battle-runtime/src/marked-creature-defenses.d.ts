import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import type { CombatantId } from "./identity.ts";
import type { BattleStatBlockCombatantMechanics } from "./stat-block-combatant-execution-state.ts";
export type MarkedCreatureDefensesDisclosure =
  | {
      readonly kind: "disclosed";
      readonly defenses: Pick<
        BattleStatBlockCombatantMechanics,
        "immunities" | "resistances" | "vulnerabilities"
      >;
    }
  | {
      readonly kind: "unavailable";
      readonly reason: "creatureDefensesUnavailable";
    }
  | {
      readonly kind: "ineligible";
      readonly reason:
        | "actorMissing"
        | "featureMissing"
        | "targetMissing"
        | "targetNotMarked";
    };
/** Resolve a source-authored spell cross-reference at the table-knowledge boundary. */
export declare function discloseMarkedCreatureDefenses(input: {
  readonly session: BattleRuntimeSession;
  readonly actorId: CombatantId;
  readonly targetId: CombatantId;
}): MarkedCreatureDefensesDisclosure;
