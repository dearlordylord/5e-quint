import type {
  BattleGrantedFlightEndDispositionHole,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { nonEmptyArrayProperty } from "../optional-property.ts";
import {
  combatantCanTakeReactions,
  isCharacterBattleCreatureState,
} from "./creature-state-execution.ts";
import { barrierSeparates } from "./enclosing-barrier.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-action-interdiction.ts";
import {
  combatantHasSpellSlotUseThisTurn,
  spellHasAvailableSpend,
} from "./spell-turn-resources.ts";
import { supportedSpellActs } from "./supported-spell-acts.ts";

/** Who could take a Reaction to this fall (Feather Fall), one entry for each way to cast it. */
export function fallingCreatureReactionRequestsField(
  state: BattleState,
  fallingCreatureId: CombatantId,
): Pick<
  BattleGrantedFlightEndDispositionHole,
  "fallingCreatureReactionRequests"
> {
  return nonEmptyArrayProperty(
    "fallingCreatureReactionRequests",
    [...state.combatants.values()].flatMap((reactor) =>
      !isCharacterBattleCreatureState(reactor) ||
      !combatantCanTakeReactions(state, reactor) ||
      barrierSeparates(state, reactor.combatantId, fallingCreatureId) ||
      combatantInsideActiveMagicSuppressionEmanation(state, reactor.combatantId)
        ? []
        : supportedSpellActs(state, reactor).flatMap((invocation) =>
            invocation.procedure === "fallingCreatureMitigationReaction" &&
            spellHasAvailableSpend(state, reactor, invocation) &&
            !slotIsSpentThisTurn(state, reactor.combatantId, invocation)
              ? [
                  {
                    kind: "fallingCreatureMitigationTrigger" as const,
                    reactorId: reactor.combatantId,
                    sourceProcedureRef: invocation.sourceProcedureRef,
                    rangeFeet: invocation.rangeFeet,
                  },
                ]
              : [],
          ),
    ),
  );
}

const slotIsSpentThisTurn = (
  state: BattleState,
  reactorId: CombatantId,
  { resource }: { readonly resource: { readonly tag: string } },
): boolean =>
  resource.tag === "spellSlot" &&
  combatantHasSpellSlotUseThisTurn(state.currentTurnResources, reactorId);
