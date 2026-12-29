import type {
  BattleActDiscoveryCandidate,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { spellAreaChoiceHoleWithOverlaps } from "./spell-area-overlap-choices.ts";

type AreaChoiceSpellInvocation = Parameters<
  typeof spellAreaChoiceHoleWithOverlaps
>[1];

export function discoverActionSpellAreaCastAct(
  state: BattleState,
  actorId: CombatantId,
  invocation: AreaChoiceSpellInvocation,
): readonly BattleActDiscoveryCandidate[] {
  return [
    {
      subject: {
        tag: "actionSpell",
        actorId,
        procedureRef: invocation.sourceProcedureRef,
        mode: { tag: "cast" },
      },
      initialHoles: [spellAreaChoiceHoleWithOverlaps(state, invocation)],
    },
  ];
}
