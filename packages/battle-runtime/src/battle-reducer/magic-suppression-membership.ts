// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-magic-suppression-action-interdiction
//
// Which creatures the table says are in the aura of an Antimagic Field.
import type {
  BattleMagicSuppressionEmanationMembership,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleAreaId, CombatantId } from "../identity.ts";

export type ActiveMagicSuppressionEmanationMembership = {
  readonly areaId: BattleAreaId;
  readonly sourceCombatantId: CombatantId;
  readonly membership: BattleMagicSuppressionEmanationMembership;
};

export function combatantInsideActiveMagicSuppressionEmanation(
  state: Pick<BattleState, "combatants">,
  combatantId: CombatantId,
): boolean {
  return activeMagicSuppressionEmanationMemberships(state).some((membership) =>
    magicSuppressionEmanationMembershipIncludesCombatant(
      membership,
      combatantId,
    ),
  );
}

export function activeMagicSuppressionEmanationMemberships(
  state: Pick<BattleState, "combatants">,
): readonly ActiveMagicSuppressionEmanationMembership[] {
  return [...state.combatants.values()].flatMap((combatant) =>
    combatant.activeEffects.flatMap((effect) =>
      effect.kind === "magicSuppressionEmanation"
        ? [
            {
              areaId: effect.areaId,
              sourceCombatantId: effect.sourceCombatantId,
              membership: effect.auraMembership,
            },
          ]
        : [],
    ),
  );
}

export function magicSuppressionEmanationMembershipIncludesCombatant(
  membership: ActiveMagicSuppressionEmanationMembership,
  combatantId: CombatantId,
): boolean {
  return combatantId === membership.sourceCombatantId
    ? membership.membership.originIncluded
    : membership.membership.nonOriginCombatantIds.includes(combatantId);
}
