import type {
  BattleExecutableSpellInvocation,
  BattleTurnConstraintSomaticSpellFailureOutcomeHole,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import type { SpellMetamagicApplicationFact } from "./metamagic-support.ts";
export { saveGatedTurnConstraintBundleEffects } from "./save-gated-turn-constraint-turn-resources.ts";
export declare function turnConstraintSomaticSpellFailureOutcomeHole(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation;
  readonly metamagicApplications?: readonly SpellMetamagicApplicationFact[];
}): BattleTurnConstraintSomaticSpellFailureOutcomeHole | null;
