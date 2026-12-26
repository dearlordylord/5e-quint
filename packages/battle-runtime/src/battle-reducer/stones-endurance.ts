// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.giant-ancestry-damage-taken
//
// Stone's Endurance (SRD 5.2.1 character-origins.md, Goliath): "When you take
// damage, you can take a Reaction to roll 1d12. Add your Constitution modifier
// to the number rolled and reduce the damage by that total." A Battle offers it
// once an attack roll's damage against the Goliath is rolled, and it spends one
// of Giant Ancestry's uses (ASSUMPTIONS.md A201).
import type {
  BattleHole,
  BattleInterruptCheckpointInput,
  BattleInterruptProcedureChoice,
  BattleState,
} from "../battle-state-execution.ts";
import { resourceHasUsesRemaining } from "../character-battle-resource-execution.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import { combatantCanTakeReactions } from "./creature-state-execution.ts";
import { combatantActiveDruidWildShape } from "./druid-wild-shape-form-state.ts";

/** Stone's Endurance for the creature an attack's rolled damage is about to hit. */
export function stonesEnduranceChoices(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
  rollHole: BattleHole,
): readonly BattleInterruptProcedureChoice[] {
  // "When you take damage": an attack's rolled damage above 0, not yet applied.
  if (
    frame.trigger !== "attackDamage" ||
    frame.continuation.damageInput.kind !== "rolledDamage" ||
    !frame.continuation.damageInput.damageRollByType.some(
      ({ amount }) => amount > 0,
    )
  ) {
    return [];
  }
  const reactorId = frame.continuation.target.combatantId;
  const reactor = state.combatants.get(reactorId);
  // A Wild Shape form keeps no species trait (classes.md, Wild Shape, "Game
  // Statistics").
  if (
    !isCharacterBattleCreatureState(reactor) ||
    !combatantCanTakeReactions(state, reactor) ||
    combatantActiveDruidWildShape(state, reactor) !== null
  ) {
    return [];
  }
  return reactor.origin.execution.procedureBindings.flatMap(
    ({
      procedureRef,
      procedure,
    }): readonly BattleInterruptProcedureChoice[] => {
      if (
        procedure.kind !== "unitSupportProfile" ||
        typeof procedure.execution !== "object" ||
        procedure.execution.kind !== "giantAncestryDamageTaken" ||
        procedure.source.kind !== "resourcePool"
      ) {
        return [];
      }
      const { resourcePoolRef } = procedure.source;
      const resource = reactor.origin.resources.find(
        (candidate) => candidate.resourcePoolRef === resourcePoolRef,
      );
      if (resource === undefined || !resourceHasUsesRemaining(resource)) {
        return [];
      }
      const { name, reduction } = procedure.execution;
      const flatModifier = Number(
        reactor.armorClass.abilityModifiers[reduction.abilityModifier],
      );
      return [
        {
          kind: "reactionModifier",
          responderId: reactorId,
          modifier: {
            kind: "damageRollReduction",
            procedureRef,
            reduction: {
              kind: "rolled",
              dice: reduction.dice,
              dieSize: reduction.dieSize,
              flatModifier,
              spends: { resourcePoolRef, amount: 1 },
            },
          },
          initialHoles: [
            {
              ...rollHole,
              label: `${name}: the ${reduction.dice}d${reduction.dieSize} roll alone; the battle adds the Constitution modifier (${flatModifier}) and reduces this damage by the total`,
            },
          ],
        },
      ];
    },
  );
}
