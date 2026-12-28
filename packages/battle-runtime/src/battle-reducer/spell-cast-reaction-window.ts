import type { BattleInterruptTrigger } from "../battle-interrupt-triggers.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CharacterBattleMetamagicOptionFact } from "../character-battle-resource-execution.ts";
import type {
  BattleExecutableSpellInvocation,
  BattleFill,
  BattleResolutionResult,
  BattleSpellCastingTimeResource,
  BattleSpellCastReactionFact,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { maybeOpenSpellCastInterruptWindow } from "./interrupt-execution.ts";
import {
  spellCastInterruptFrame,
  spellCastMetamagicApplicationsInput,
} from "./spell-cast-interrupt-frame.ts";
import { spellReplayContinuation } from "./spell-reaction-continuation.ts";
import { spellCastingTimeResourceForSpellCast } from "./spells-resolve-resources.ts";

type SpellCastReactionResolutionContext = {
  readonly input: {
    readonly state: BattleState;
    readonly subject: BattleSubject;
    readonly fills: readonly BattleFill[];
    readonly replayingInterruptedProcedure?: true;
    readonly handledInterruptTrigger?: BattleInterruptTrigger;
    readonly reactionContinuation?: {
      readonly subject: BattleSubject;
      readonly fills: readonly BattleFill[];
    };
  };
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation;
  readonly metamagicApplications?:
    | readonly CharacterBattleMetamagicOptionFact[]
    | undefined;
  readonly fillSet: {
    readonly reactionSpellTargetFacts: readonly BattleSpellCastReactionFact[];
  };
};

export function maybeOpenSpellCastReactionWindow(
  resolution: SpellCastReactionResolutionContext,
  targetIds: readonly CombatantId[],
  castingResource: BattleSpellCastingTimeResource,
): BattleResolutionResult | null {
  const initialStatBlockCast =
    resolution.invocation.access?.tag === "statBlockCantrip" ||
    resolution.invocation.access?.tag === "statBlockLeveled";
  const effectiveCastingResource =
    initialStatBlockCast && castingResource.kind !== "alreadySpent"
      ? spellCastingTimeResourceForSpellCast({
          invocation: resolution.invocation,
        })
      : castingResource;
  return maybeOpenSpellCastInterruptWindow(
    resolution.input.state,
    spellCastInterruptFrame({
      casterId: resolution.actorId,
      invocation: resolution.invocation,
      targetIds,
      reactionSpellTargetFacts: resolution.fillSet.reactionSpellTargetFacts,
      castingResource: effectiveCastingResource,
      ...spellCastMetamagicApplicationsInput(resolution.metamagicApplications),
      continuation: spellReplayContinuation(resolution.input),
    }),
    resolution.input,
  );
}
