// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.DEMIPLANE_TRANSPORT
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.TURN_END_ETHEREAL_PHASE
//
// What a creature that leaves the battlefield is no longer part of
// (ASSUMPTIONS.md A119 and A173).
import type { BattleState } from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { combatantIsAwayFromBattlefield } from "./away-from-battlefield.ts";
import { normalizeBattleGrapples } from "./creature-state-leaves.ts";
import { emanationAuraMembersEntry } from "./emanation-aura.ts";
import { stateWithSoundlessAreasVacatedBy } from "./soundless-area.ts";

/**
 * A creature that leaves the battlefield leaves its grapples, the Emanations and
 * the soundless areas it is in, and its own Emanations lose the members they had
 * there.
 */
export function stateWithoutTiesOffBattlefield(
  state: BattleState,
): BattleState {
  const isAway = (id: CombatantId) =>
    combatantIsAwayFromBattlefield(state.combatants.get(id));
  return normalizeBattleGrapples({
    ...stateWithSoundlessAreasVacatedBy(state, isAway),
    emanationAuraMembers: state.emanationAuraMembers.flatMap((entry) =>
      isAway(entry.originId)
        ? []
        : emanationAuraMembersEntry(
            entry,
            entry.memberIds.filter((id) => !isAway(id)),
          ),
    ),
  });
}
