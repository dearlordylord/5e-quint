// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-SPELLCASTING-LONG-CASTING-TIME-001
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELLCASTING_LONG_CASTING_TIME
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELL_INVOCATION_UNRESTRICTED
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.spell-invocation.unrestricted
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { Option } from "effect";
import type {
  BattleActDiscoveryCandidate,
  BattleExecutableSpellInvocation,
  BattleState,
} from "../battle-state-execution.ts";
import { optionalProperty } from "../optional-property.ts";
import type { CombatantId } from "../identity.ts";
import {
  combatantCanTakeActions,
  currentActorId,
} from "./creature-state-leaves.ts";
import { canContinueLongCasting } from "./long-casting-progress.ts";
import {
  longCastingConcentrationForInvocation,
  invocationLongCastingTime,
  longCastingCompletionResource,
  statBlockInvocationRefOf,
} from "./long-casting-readiness.ts";
import { longCastingInterruptionHoles } from "./long-casting-interruption-holes.ts";
import { combatantHasSpellSlotUseThisTurn } from "./spell-turn-resources.ts";
// undefined delegates immediate casting or completed casting to the existing
// target/procedure owners; [] means this long invocation has no available act,
// which includes a completed casting whose Spell Slot this turn can't spend.
export function discoverLongCastingSpellActs(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation;
}): readonly BattleActDiscoveryCandidate[] | undefined {
  const time = invocationLongCastingTime(input.invocation);
  if (Option.isNone(time)) return undefined;
  if (
    Option.isSome(
      longCastingCompletionResource(
        input.state,
        input.actorId,
        input.invocation,
      ),
    )
  )
    return spellSlotOfCastingIsBarredThisTurn(input) ? [] : undefined;
  if (!casterCanProgress(input.state, input.actorId)) return [];
  const sameCasting = longCastingConcentrationForInvocation(
    input.state,
    input.actorId,
    input.invocation,
  );
  if (
    sameCasting &&
    !canContinueLongCasting(sameCasting.progress, input.state.initiative.round)
  )
    return [];
  return [
    {
      subject: {
        tag: "runtimeCommand",
        actorId: input.actorId,
        command: sameCasting ? "continueSpellCasting" : "startSpellCasting",
        procedureRef: input.invocation.sourceProcedureRef,
        ...optionalProperty(
          "invocationRef",
          statBlockInvocationRefOf(input.invocation),
        ),
      },
      initialHoles: longCastingInterruptionHoles(
        input.state,
        input.actorId,
        input.invocation,
      ),
    },
  ];
}

/** A turn allows one Spell Slot, and the finished casting spends its own. */
function spellSlotOfCastingIsBarredThisTurn({
  state,
  actorId,
  invocation,
}: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation;
}): boolean {
  return (
    invocation.resource.tag === "spellSlot" &&
    combatantHasSpellSlotUseThisTurn(state.currentTurnResources, actorId)
  );
}

function casterCanProgress(state: BattleState, actorId: CombatantId): boolean {
  return (
    combatantCanTakeActions(state, state.combatants.get(actorId)) &&
    currentActorId(state) === actorId &&
    canSpendAction(state.currentTurnResources, "magic")
  );
}
