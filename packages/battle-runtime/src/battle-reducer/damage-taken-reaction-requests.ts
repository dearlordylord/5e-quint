// What a question that brings damage asks the table for the damage-taken
// Reactions of the creatures it can damage (Retaliation, Hellish Rebuke). The
// engine has no positions, so without these facts no such Reaction is offered.
import { creatureIsMistCloud } from "../active-effect/mist-cloud-form.ts";
import type {
  BattleDamageTakenReactionRequest,
  BattleExecutableSpellInvocation,
  BattleState,
  CharacterBattleCreatureState,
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
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-membership.ts";
import {
  combatantHasSpellSlotUseThisTurn,
  spellHasAvailableSpend,
} from "./spell-turn-resources.ts";
import { supportedSpellActs } from "./supported-spell-acts.ts";
import { barrierSeparates } from "./enclosing-barrier.ts";
import { retaliatoryDamageTriggers } from "./storms-thunder-choices.ts";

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

/**
 * The damage-taken Reactions the creature could take now: Storm's Thunder, and
 * the attacks and spells, which a misty cloud can't take.
 */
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
  const thunders = retaliatoryDamageTriggers(state, reactor).map(
    (candidate) => ({ ...candidate, reactorId }),
  );
  return creatureIsMistCloud(reactor)
    ? thunders
    : [...thunders, ...attackAndSpellReactions(state, reactor)];
}

/** The damage-taken Reactions of the creature that are attacks or spells. */
function attackAndSpellReactions(
  state: BattleState,
  reactor: CharacterBattleCreatureState,
): readonly DamageTakenReactionCandidate[] {
  const reactorId = reactor.combatantId;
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

type PossibleDamage = {
  readonly damageSourceId: CombatantId;
  readonly damagedIds: readonly CombatantId[];
  readonly distanceIsAsked: boolean;
};

/**
 * The request for the facts that would let a creature react to the damage. A
 * question that asks for the exact distance settles a trigger that needs no
 * sight, so it asks nothing more for that one.
 */
export function damageTakenReactionRequestsField(
  state: BattleState,
  ...damages: readonly PossibleDamage[]
): {
  readonly damageTakenReactionRequests?: readonly [
    BattleDamageTakenReactionRequest,
    ...BattleDamageTakenReactionRequest[],
  ];
} {
  return nonEmptyArrayProperty(
    "damageTakenReactionRequests",
    damages.flatMap(({ damageSourceId, damagedIds, distanceIsAsked }) =>
      damagedIds
        .filter(
          (damagedId) =>
            damagedId !== damageSourceId &&
            !barrierSeparates(state, damagedId, damageSourceId),
        )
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
    ),
  );
}

/**
 * The damage that an attack can bring: to its target, and back to the attacker
 * from a target whose spell answers a melee hit, such as Fire Shield.
 */
export function attackDamageTakenReactionRequestsField(
  state: BattleState,
  input: {
    readonly attackerId: CombatantId;
    readonly targetIds: readonly CombatantId[];
    readonly isMelee: boolean;
  },
): ReturnType<typeof damageTakenReactionRequestsField> {
  return damageTakenReactionRequestsField(
    state,
    ...possibleAttackDamage(state, { ...input, distanceIsAsked: true }),
  );
}

function possibleAttackDamage(
  state: BattleState,
  {
    attackerId,
    targetIds,
    isMelee,
    distanceIsAsked,
  }: Parameters<typeof attackDamageTakenReactionRequestsField>[1] &
    Pick<PossibleDamage, "distanceIsAsked">,
): readonly PossibleDamage[] {
  const dealsDamageBack = (id: CombatantId) =>
    state.combatants
      .get(id)
      ?.activeEffects.some(({ kind }) => kind === "meleeHitRetaliatoryDamage");
  return [
    { damageSourceId: attackerId, damagedIds: targetIds, distanceIsAsked },
    ...(isMelee ? targetIds.filter(dealsDamageBack) : []).map((targetId) => ({
      damageSourceId: targetId,
      damagedIds: [attackerId],
      distanceIsAsked,
    })),
  ];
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
    ? damageTakenReactionRequestsField(
        state,
        ...possibleAttackDamage(state, {
          attackerId: input.casterId,
          targetIds: input.targetIds,
          isMelee:
            "attackKind" in input.invocation &&
            input.invocation.attackKind === "melee_spell_attack",
          distanceIsAsked: input.distanceIsAsked,
        }),
      )
    : {};
}
