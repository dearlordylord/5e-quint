// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.giant-ancestry-retaliatory-damage
//
// Storm's Thunder (SRD 5.2.1 character-origins.md, Goliath): "When you take
// damage from a creature within 60 feet of you, you can take a Reaction to deal
// 1d8 Thunder damage to that creature." It spends one of Giant Ancestry's uses
// (ASSUMPTIONS.md A224).
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import type {
  BattleCreatureState,
  BattleHole,
  BattleInterruptCheckpointInput,
  BattleInterruptProcedureChoice,
  BattleState,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import { resourceHasUsesRemaining } from "../character-battle-resource-execution.ts";
import type { CharacterProcedureBinding } from "../character-execution-vocabulary.ts";
import type { DamageTakenReactionTrigger } from "../damage-taken-reaction-trigger.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { combatantCanTakeReactions } from "./creature-state-execution.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { damageTakenReactionTriggerMatches } from "./damage-taken-reaction-trigger-match.ts";
import { combatantActiveDruidWildShape } from "./druid-wild-shape-form-state.ts";
import { barrierSeparates } from "./enclosing-barrier.ts";

type CharacterUnitProcedure = Extract<
  CharacterProcedureBinding["procedure"],
  { readonly kind: "unitSupportProfile" }
>;
type RetaliatoryDamageExecution = Extract<
  CharacterUnitProcedure["execution"],
  { readonly kind: "giantAncestryRetaliatoryDamage" }
>;

/** The Storm's Thunder of a binding and the pool it spends, or null for any other binding. */
export function retaliatoryDamageOfBinding({
  procedure,
}: CharacterProcedureBinding): {
  readonly execution: RetaliatoryDamageExecution;
  readonly resourcePoolRef: Extract<
    CharacterUnitProcedure["source"],
    { readonly kind: "resourcePool" }
  >["resourcePoolRef"];
} | null {
  return procedure.kind === "unitSupportProfile" &&
    typeof procedure.execution === "object" &&
    procedure.execution.kind === "giantAncestryRetaliatoryDamage" &&
    procedure.source.kind === "resourcePool"
    ? {
        execution: procedure.execution,
        resourcePoolRef: procedure.source.resourcePoolRef,
      }
    : null;
}

/**
 * The triggers of the reactor's Storm's Thunder that it could take now, with
 * the procedure of each. It is neither an attack nor a spell, so a misty cloud
 * takes it too.
 */
export function retaliatoryDamageTriggers(
  state: BattleState,
  reactor: CharacterBattleCreatureState,
): readonly {
  readonly trigger: DamageTakenReactionTrigger;
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
}[] {
  if (!canReactAsGoliath(state, reactor)) return [];
  return reactor.origin.execution.procedureBindings.flatMap(
    ({ procedureRef }) => {
      const ready = retaliatoryDamageWithUse(reactor, procedureRef);
      return ready === null
        ? []
        : [
            {
              trigger: ready.execution.trigger,
              sourceProcedureRef: procedureRef,
            },
          ];
    },
  );
}

/** The reactor's Storm's Thunder that `procedureRef` names, while a use is left. */
export function retaliatoryDamageWithUse(
  reactor: BattleCreatureState | undefined,
  procedureRef: BattleProcedureExecutionRef,
):
  | (NonNullable<ReturnType<typeof retaliatoryDamageOfBinding>> & {
      readonly reactor: CharacterBattleCreatureState;
    })
  | null {
  if (!isCharacterBattleCreatureState(reactor)) return null;
  const binding = reactor.origin.execution.procedureBindings.find(
    (candidate) => candidate.procedureRef === procedureRef,
  );
  const found =
    binding === undefined ? null : retaliatoryDamageOfBinding(binding);
  const resource = reactor.origin.resources.find(
    (candidate) => candidate.resourcePoolRef === found?.resourcePoolRef,
  );
  return found === null ||
    resource === undefined ||
    !resourceHasUsesRemaining(resource)
    ? null
    : { ...found, reactor };
}

/**
 * Whether the reactor can take a Reaction now, and isn't in a Wild Shape form,
 * which keeps no species trait (classes.md, Wild Shape, "Game Statistics").
 */
function canReactAsGoliath(
  state: BattleState,
  reactor: CharacterBattleCreatureState,
): boolean {
  return (
    combatantCanTakeReactions(state, reactor) &&
    combatantActiveDruidWildShape(state, reactor) === null
  );
}

const DAMAGE_TYPE_NAMES: Readonly<
  Record<RetaliatoryDamageExecution["damage"]["damageType"], string>
> = { thunder: "Thunder" };

/** The question for the damage roll of Storm's Thunder against `targetId`. */
export function retaliatoryDamageRollHole(
  execution: RetaliatoryDamageExecution,
  reactorId: CombatantId,
  targetId: CombatantId,
): Extract<BattleHole, { readonly kind: "rolledDice" }> {
  const key = `retaliatory-damage:${String(reactorId)}:${String(targetId)}:damage`;
  const { dice, dieSize, damageType } = execution.damage;
  return {
    kind: "rolledDice",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `${execution.name}: the ${dice}d${dieSize} roll of the ${DAMAGE_TYPE_NAMES[damageType]} damage to the creature that dealt this damage`,
  };
}

/** Storm's Thunder for the creature that just took damage from another. */
export function retaliatoryDamageChoices(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
): readonly BattleInterruptProcedureChoice[] {
  if (frame.trigger !== "afterDamage") return [];
  const reactorId = frame.damagedId;
  const reactor = state.combatants.get(reactorId);
  if (
    !isCharacterBattleCreatureState(reactor) ||
    !canReactAsGoliath(state, reactor) ||
    barrierSeparates(state, reactorId, frame.damageSourceId)
  ) {
    return [];
  }
  return reactor.origin.execution.procedureBindings.flatMap(
    ({ procedureRef }): readonly BattleInterruptProcedureChoice[] => {
      const ready = retaliatoryDamageWithUse(reactor, procedureRef);
      if (
        ready === null ||
        !damageTakenReactionTriggerMatches(
          {
            trigger: ready.execution.trigger,
            reactorId,
            sourceProcedureRef: procedureRef,
          },
          frame,
        )
      ) {
        return [];
      }
      return [
        {
          kind: "nestedProcedure",
          initialHoles: [
            retaliatoryDamageRollHole(
              ready.execution,
              reactorId,
              frame.damageSourceId,
            ),
          ],
          subject: {
            tag: "runtimeCommand",
            actorId: currentActorId(state),
            command: "retaliationDamage",
            reactorId,
            targetId: frame.damageSourceId,
            procedureRef,
          },
        },
      ];
    },
  );
}
