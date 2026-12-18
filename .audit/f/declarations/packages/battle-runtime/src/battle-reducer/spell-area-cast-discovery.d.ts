import type {
  BattleActDiscoveryCandidate,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { spellAreaChoiceHole } from "./spells-holes-fills.ts";
type AreaChoiceSpellInvocation = Parameters<typeof spellAreaChoiceHole>[0];
export declare function discoverActionSpellAreaCastAct(
  _state: BattleState,
  actorId: CombatantId,
  invocation: AreaChoiceSpellInvocation,
): readonly BattleActDiscoveryCandidate[];
export {};
