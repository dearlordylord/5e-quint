import type {
  BattleExecutableSpellInvocation,
  BattleSpellCastReactionFactsHole,
  BattleSpellCastReactionRequest,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { CharacterBattleMetamagicOptionFact } from "../character-battle-resource-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
  ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_INSTANCE,
  SPELL_CAST_REACTION_FACTS_HOLE_ID,
  SPELL_CAST_REACTION_FACTS_HOLE_INSTANCE,
} from "./battle-runtime-protocol.ts";
import { factAnswersRequest } from "./chosen-target-fact.ts";
import { combatantCanTakeReactions } from "./creature-state-execution.ts";
import { mistCloudFormForbidsSpellAct } from "./mist-cloud-form.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-membership.ts";
import {
  combatantHasSpellSlotUseThisTurn,
  spellHasAvailableSpend,
} from "./spell-turn-resources.ts";
import { spellInvocationCastLevel } from "./spells-effective-level.ts";
import { supportedSpellActs } from "./supported-spell-acts.ts";
import { spellComponents } from "./spell-cast-interrupt-frame.ts";
import { barrierSeparates } from "./enclosing-barrier.ts";

type SpellCastInterruptionInvocation = Extract<
  BattleExecutableSpellInvocation,
  { readonly procedure: "spellCastInterruptionReaction" }
>;

export type SpellCastInterruptionCapableReactor = {
  readonly combatantId: CombatantId;
  readonly invocations: readonly SpellCastInterruptionInvocation[];
};

export function spellCastInterruptionReactionCapableReactors(
  state: BattleState,
): readonly SpellCastInterruptionCapableReactor[] {
  return [...state.combatants.values()].flatMap(
    (combatant): readonly SpellCastInterruptionCapableReactor[] => {
      if (
        combatant.origin.kind !== "character" ||
        !combatantCanTakeReactions(state, combatant) ||
        combatantInsideActiveMagicSuppressionEmanation(
          state,
          combatant.combatantId,
        ) ||
        combatantHasSpellSlotUseThisTurn(
          state.currentTurnResources,
          combatant.combatantId,
        )
      ) {
        return [];
      }
      const invocations = supportedSpellActs(state, combatant).flatMap(
        (candidate): readonly SpellCastInterruptionInvocation[] => {
          if (
            candidate.procedure !== "spellCastInterruptionReaction" ||
            mistCloudFormForbidsSpellAct(combatant, candidate)
          )
            return [];
          const execution = candidate;
          return spellHasAvailableSpend(state, combatant, execution) &&
            spellCastInterruptionReactionInvocationHasSpellCastTrigger(
              execution,
            )
            ? [execution]
            : [];
        },
      );
      return invocations.length === 0
        ? []
        : [{ combatantId: combatant.combatantId, invocations }];
    },
  );
}

type SpellCastReactionQuestion = {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation;
  readonly metamagicApplications?: readonly CharacterBattleMetamagicOptionFact[];
  readonly reactors: readonly SpellCastInterruptionCapableReactor[];
};

/**
 * The question before the Reactions to a casting (Counterspell): one request
 * for each creature that could take one, and null when nobody could.
 */
export function spellCastReactionFactsHole({
  state,
  casterId,
  invocation,
  metamagicApplications,
  reactors,
}: SpellCastReactionQuestion): BattleSpellCastReactionFactsHole | null {
  const components = spellComponents(invocation, metamagicApplications);
  const [first, ...others] = reactors.flatMap(({ combatantId, invocations }) =>
    combatantId === casterId || barrierSeparates(state, combatantId, casterId)
      ? []
      : invocations
          .filter(({ triggerComponents }) =>
            components.some((component) =>
              triggerComponents.includes(component),
            ),
          )
          .map((reaction) =>
            spellCastReactionRequest(reaction, combatantId, casterId),
          ),
  );
  return first === undefined
    ? null
    : {
        kind: "targetSpatialFacts",
        holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
        holeInstanceKey: SPELL_CAST_REACTION_FACTS_HOLE_INSTANCE,
        label: "Spell-cast Reaction facts",
        spellBeingCast: {
          casterId,
          sourceProcedureRef: invocation.sourceProcedureRef,
          castLevel: spellInvocationCastLevel(invocation),
          components,
        },
        spellCastReactionRequests: [first, ...others],
        requiresTableSpatialFact: true,
      };
}

/**
 * The table's facts for the Reaction window on a spell cast as an attack hits,
 * asked under their own hole so that the facts for the casting that made the
 * attack (True Strike's) never stand in for them.
 */
export function attackHitSpellCastReactionFactsHole(
  question: SpellCastReactionQuestion,
): BattleSpellCastReactionFactsHole | null {
  const hole = spellCastReactionFactsHole(question);
  return hole === null
    ? null
    : {
        ...hole,
        holeId: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
        holeInstanceKey: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_INSTANCE,
      };
}

/** What this creature needs the table to report before it may react to the casting. */
function spellCastReactionRequest(
  reaction: SpellCastInterruptionInvocation,
  reactorId: CombatantId,
  casterId: CombatantId,
): BattleSpellCastReactionRequest {
  return {
    kind: "spellCasterWithinReactionRange",
    reactorId,
    casterId,
    sourceProcedureRef: reaction.sourceProcedureRef,
    rangeFeet: reaction.rangeFeet,
    requiresVisibleCaster: reaction.triggerRequiresVisibleCaster,
  };
}

/** Whether the table reported what {@link spellCastReactionRequest} asks for. */
export function spellCastReactionIsReported(
  facts: readonly BattleTargetSpatialFact[],
  ...reaction: Parameters<typeof spellCastReactionRequest>
): boolean {
  const { requiresVisibleCaster, ...request } = spellCastReactionRequest(
    ...reaction,
  );
  return facts.some(
    (fact) =>
      factAnswersRequest(fact, request) &&
      (fact.reactorCanSeeCaster || !requiresVisibleCaster),
  );
}

function spellCastInterruptionReactionInvocationHasSpellCastTrigger(
  invocation: SpellCastInterruptionInvocation,
): boolean {
  return invocation.triggerComponents.length > 0;
}
