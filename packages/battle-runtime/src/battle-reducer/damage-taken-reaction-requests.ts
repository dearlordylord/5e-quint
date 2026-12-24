// What a question that brings damage asks the table for the damage-taken
// Reactions of the creatures it can damage (Retaliation, Hellish Rebuke). The
// engine has no positions, so without these facts no such Reaction is offered.
import type {
  BattleDamageTakenReactionRequest,
  BattleExecutableSpellInvocation,
  BattleState,
} from "../battle-state-execution.ts";
import type { CharacterProcedureBinding } from "../character-execution-vocabulary.ts";
import type { DamageTakenReactionTrigger } from "../damage-taken-reaction-trigger.ts";
import type { CombatantId } from "../identity.ts";
import { nonEmptyArrayProperty } from "../optional-property.ts";
import {
  combatantCanTakeReactions,
  isCharacterBattleCreatureState,
} from "./creature-state-execution.ts";
import type { DamageTakenReactionCandidate } from "./damage-taken-reaction-trigger-match.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-action-interdiction.ts";
import {
  combatantHasSpellSlotUseThisTurn,
  spellHasAvailableSpend,
} from "./spell-turn-resources.ts";
import { supportedSpellActs } from "./supported-spell-acts.ts";

/**
 * The damage-taken trigger of a binding that grants a Retaliation-style
 * Reaction attack, or null for any other binding.
 */
export function retaliationReactionAttackTrigger({
  procedure,
}: CharacterProcedureBinding): DamageTakenReactionTrigger | null {
  return (procedure.kind === "unitFeature" ||
    procedure.kind === "unitSupportProfile") &&
    typeof procedure.execution === "object" &&
    procedure.execution.kind === "retaliationReactionAttack"
    ? procedure.execution.retaliation.trigger
    : null;
}

/** The damage-taken Reactions the creature could take now. */
function damageTakenReactions(
  state: BattleState,
  reactorId: CombatantId,
): readonly DamageTakenReactionCandidate[] {
  const reactor = state.combatants.get(reactorId);
  if (
    !isCharacterBattleCreatureState(reactor) ||
    !combatantCanTakeReactions(state, reactor)
  ) {
    return [];
  }
  const attacks = reactor.origin.execution.procedureBindings.flatMap(
    (binding): readonly DamageTakenReactionCandidate[] => {
      const trigger = retaliationReactionAttackTrigger(binding);
      return trigger === null
        ? []
        : [{ trigger, reactorId, sourceProcedureRef: binding.procedureRef }];
    },
  );
  if (combatantInsideActiveMagicSuppressionEmanation(state, reactorId)) {
    return attacks;
  }
  const spells = supportedSpellActs(state, reactor).flatMap(
    (invocation): readonly DamageTakenReactionCandidate[] =>
      invocation.procedure === "saveGatedDamage" &&
      invocation.castingTime.kind === "reaction" &&
      spellHasAvailableSpend(state, reactor, invocation) &&
      (invocation.resource.tag !== "spellSlot" ||
        !combatantHasSpellSlotUseThisTurn(
          state.currentTurnResources,
          reactorId,
        ))
        ? [
            {
              trigger: invocation.castingTime.trigger,
              reactorId,
              sourceProcedureRef: invocation.sourceProcedureRef,
            },
          ]
        : [],
  );
  return [...attacks, ...spells];
}

/**
 * The request for the facts that would let a creature react to the damage. A
 * question that asks for the exact distance settles a trigger that needs no
 * sight, so it asks nothing more for that one.
 */
export function damageTakenReactionRequestsField(
  state: BattleState,
  input: {
    readonly damageSourceId: CombatantId;
    readonly damagedIds: readonly CombatantId[];
    readonly distanceIsAsked: boolean;
  },
): {
  readonly damageTakenReactionRequests?: readonly [
    BattleDamageTakenReactionRequest,
    ...BattleDamageTakenReactionRequest[],
  ];
} {
  const { damageSourceId, damagedIds, distanceIsAsked } = input;
  return nonEmptyArrayProperty(
    "damageTakenReactionRequests",
    damagedIds
      .filter((damagedId) => damagedId !== damageSourceId)
      .flatMap((damagedId) => damageTakenReactions(state, damagedId))
      .filter(
        ({ trigger }) => trigger.requiresVisibleSource || !distanceIsAsked,
      )
      .map(({ trigger, reactorId, sourceProcedureRef }) => ({
        kind: "damageSourceWithinReactionRange" as const,
        reactorId,
        damageSourceId,
        sourceProcedureRef,
        rangeFeet: trigger.rangeFeet,
        requiresVisibleSource: trigger.requiresVisibleSource,
      })),
  );
}

/** The spells whose damage ends in a window for the Reactions to it. */
const DAMAGING_SPELL_PROCEDURES: ReadonlySet<
  BattleExecutableSpellInvocation["procedure"]
> = new Set([
  "attackBurstSaveDamage",
  "chainedSpellAttackDamage",
  "heldLightHurl",
  "repeatedDamageAllocation",
  "saveGatedDamage",
  "spatialMeleeSpellAttackProxy",
  "spellAttackDamage",
  "spellAttackSequence",
  "spellCreatedHeldObjectAttack",
] as const);

/** {@link damageTakenReactionRequestsField} for a question about a spell's targets. */
export function spellDamageTakenReactionRequestsField(
  state: BattleState,
  input: {
    readonly casterId: CombatantId;
    readonly invocation: BattleExecutableSpellInvocation;
    readonly targetIds: readonly CombatantId[];
    readonly distanceIsAsked: boolean;
  },
): ReturnType<typeof damageTakenReactionRequestsField> {
  return DAMAGING_SPELL_PROCEDURES.has(input.invocation.procedure)
    ? damageTakenReactionRequestsField(state, {
        damageSourceId: input.casterId,
        damagedIds: input.targetIds,
        distanceIsAsked: input.distanceIsAsked,
      })
    : {};
}
