// Triggered reaction spell discovery and trigger matching extracted from dispatcher.ts.

// RAW-COVERAGE: runtime-owner RAW-QCORE7-MOVEMENT-GRAPPLE-001 RAW-PTG-REACTIONS-002 RAW-PTG-REACTIONS-004 RAW-PTG-REACTIONS-005 RAW-PTG-REACTIONS-006 RAW-QCORE9-UNIT-FEATURE-PROFILES-001 RAW-QCORE10-SPELL-PROCEDURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.action-surge-resource unit-feature.attack-action-attack-count-scaling unit-feature.attack-damage-reduction-zero-damage-redirect unit-feature.attack-damage-rider unit-feature.attack-roll-miss-to-hit-replacement unit-feature.bonus-action-dash-temporary-hit-points unit-feature.bonus-action-ongoing-rage unit-feature.d20-test-feature-die unit-feature.first-attack-roll-reckless-advantage unit-feature.passive-ranged-attack-roll-bonus unit-feature.passive-speed-bonus unit-feature.passive-speed-kind-grants unit-feature.reaction-roll-or-damage-reduction unit-feature.save-damage-replacement unit-feature.self-bonus-action-healing unit-feature.weapon-damage-dice-roll-choice unit-feature.zero-hit-point-replacement spell.creature-type-protection-and-charm spell.invocation-attack-roll-advantage-save spell.invocation-chained-attack-damage spell.invocation-damage-reduction spell.invocation-damage-save-or-attack spell.invocation-condition-save spell.invocation-feather-fall-mitigation spell.hit-point-restoration spell.invocation-marked-damage-rider spell.invocation-roll-modifier spell.invocation-weapon-damage-rider spell.reaction-counterspell spell.reaction-hellish-rebuke spell.reaction-shield spell.readied-action-time-spell spell.scalar-buff spell.invocation-magic-suppression-action-interdiction
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.FEATHER_FALL_MITIGATION_LIFECYCLE BATTLE.SPELL.REACTION_CASTING_TIME
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ANTIMAGIC_FIELD_ACTION_INTERDICTION

import { CombatantId } from "../identity.ts";
import type { MovementFeet } from "@dnd/shared/types";
import { Match } from "effect";
import {
  damageTakenReactionTriggerMatches,
  reportedDistanceBetween,
} from "./damage-taken-reaction-trigger-match.ts";
import { damageTakenReactionRequestsField } from "./damage-taken-reaction-requests.ts";
import { factAnswersRequest } from "./chosen-target-fact.ts";
import { nonEmptyArrayProperty } from "../optional-property.ts";
import type { RuleReactions } from "./rule-reactions.ts";
import type { SpellSaveTargetSelection } from "./saving-throw-cover.ts";
import type { SpellCurseDamageRider } from "../active-effect/types.ts";
import { spellCurseDamageRiders } from "./spell-curse-damage.ts";
import type { SpellProcedureExecution } from "../character-execution.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import {
  combatantCanTakeReactions,
  isCharacterBattleCreatureState,
} from "./creature-state-execution.ts";
import {
  combatantHasSpellSlotUseThisTurn,
  combatantHasSuspendedSlotCast,
  spellHasAvailableSpend,
} from "./spell-turn-resources.ts";
import { supportedSpellActs } from "./supported-spell-acts.ts";
import { triggeredArmorDefenseSpellMatchesTrigger } from "./triggered-armor-defense-reaction.ts";
import {
  NO_SAVE_METAMAGIC_SELECTIONS,
  spellSavingThrowOutcomeHole,
  spellTargetListHole,
} from "./spells-holes-fills.ts";
import { saveGatedDamageRollHole } from "./save-gated-damage-roll-options.ts";
import {
  spellCastInterruptionReactionCapableReactors,
  spellCastReactionFactsHole,
  spellCastReactionIsReported,
} from "./spell-cast-interruption-reaction-discovery.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-membership.ts";
import { isTriggeredReactionSpellInvocation } from "./spell-interrupt-procedure-kinds.ts";
import type {
  BattleInterruptCheckpointInput,
  BattleInterruptProcedureChoice,
  BattleExecutableSpellInvocation,
  BattleFallingCreatureMitigationTriggerFact,
  BattleSpellSavingThrowOutcomeHole,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";

export { triggeredArmorDefenseSpellMatchesTrigger } from "./triggered-armor-defense-reaction.ts";

/** The reactor's curses that add damage to its spell on what damaged it. */
function damagerCurseRiders(
  state: BattleState,
  reactorId: CombatantId,
  frame: BattleInterruptCheckpointInput,
): readonly SpellCurseDamageRider[] {
  return frame.trigger === "afterDamage"
    ? spellCurseDamageRiders(state, reactorId, frame.damageSourceId)
    : [];
}

export function triggeredReactionSpellChoices(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
  rules?: RuleReactions,
): readonly BattleInterruptProcedureChoice[] {
  if (
    frame.trigger !== "attackHit" &&
    frame.trigger !== "spellCast" &&
    frame.trigger !== "afterDamage" &&
    frame.trigger !== "creatureFalls"
  ) {
    return [];
  }
  const spellCastInterruptionReactionReactors =
    spellCastInterruptionReactionCapableReactors(state);
  const nativeReactorIds =
    frame.trigger === "attackHit"
      ? [frame.targetId]
      : frame.trigger === "afterDamage"
        ? [frame.damagedId]
        : frame.trigger === "creatureFalls"
          ? fallingCreatureMitigationTriggerReactors(frame)
          : spellCastTriggerReactors(frame);
  const answering = answeringReactionSpells(frame, nativeReactorIds, rules);
  const reactorIds = answering.reactorIds(state);
  return reactorIds.flatMap(
    (reactorId): readonly BattleInterruptProcedureChoice[] => {
      const reactor = state.combatants.get(reactorId);
      if (
        !isCharacterBattleCreatureState(reactor) ||
        !combatantCanTakeReactions(state, reactor) ||
        combatantInsideActiveMagicSuppressionEmanation(state, reactorId)
      ) {
        return [];
      }
      return supportedSpellActs(state, reactor).flatMap(
        (invocation): readonly BattleInterruptProcedureChoice[] => {
          const executableInvocation = invocation;
          if (
            !isTriggeredReactionSpellInvocation(executableInvocation) ||
            !spellHasAvailableSpend(state, reactor, executableInvocation) ||
            !triggeredReactionSpellTurnResourceAvailable(
              state,
              reactorId,
              executableInvocation,
            ) ||
            !answering.answers(executableInvocation, reactorId)
          ) {
            return [];
          }
          const spellCastReactionHole = spellCastReactionFactsHole({
            state,
            casterId: reactorId,
            invocation: executableInvocation,
            reactors: spellCastInterruptionReactionReactors,
          });
          const spellCastReactionFactsHoles =
            spellCastReactionHole === null ? [] : [spellCastReactionHole];
          const initialHoles =
            executableInvocation.procedure === "saveGatedDamage"
              ? [
                  ...spellCastReactionFactsHoles,
                  afterDamageReactionSpellSaveHole(
                    state,
                    frame,
                    reactorId,
                    executableInvocation,
                  ),
                  saveGatedDamageRollHole(
                    state.combatants.get(reactorId),
                    executableInvocation,
                    damagerCurseRiders(state, reactorId, frame),
                  ),
                ]
              : executableInvocation.procedure ===
                    "spellCastInterruptionReaction" &&
                  frame.trigger === "spellCast"
                ? [
                    ...spellCastReactionFactsHoles,
                    spellSavingThrowOutcomeHole(
                      state,
                      reactorId,
                      executableInvocation,
                      { metamagicSelections: NO_SAVE_METAMAGIC_SELECTIONS },
                    ),
                  ]
                : executableInvocation.procedure ===
                    "fallingCreatureMitigationReaction"
                  ? [
                      ...spellCastReactionFactsHoles,
                      spellTargetListHole(
                        state,
                        reactorId,
                        executableInvocation,
                      ),
                    ]
                  : spellCastReactionFactsHoles;
          return [
            {
              kind: "nestedProcedure" as const,
              initialHoles,
              subject: {
                tag: "runtimeCommand" as const,
                actorId: currentActorId(state),
                command: "castTriggeredReactionSpell" as const,
                reactorId,
                procedureRef: executableInvocation.sourceProcedureRef,
              },
            },
          ];
        },
      );
    },
  );
}

/**
 * Which spells answer this window. A published rule says by itself whom the
 * event concerns. Runtime says it for every other spell.
 */
function answeringReactionSpells(
  frame: BattleInterruptCheckpointInput,
  nativeReactorIds: readonly CombatantId[],
  rules: RuleReactions | undefined,
) {
  return {
    reactorIds: (state: BattleState): readonly CombatantId[] =>
      rules === undefined ? nativeReactorIds : [...state.combatants.keys()],
    answers: (
      invocation: Parameters<typeof triggeredReactionSpellMatchesTrigger>[0],
      reactorId: CombatantId,
    ): boolean =>
      rules?.publishes(invocation) === true
        ? rules.answer(frame, reactorId, invocation) !== undefined
        : nativeReactorIds.includes(reactorId) &&
          triggeredReactionSpellMatchesTrigger(invocation, frame, reactorId),
  };
}

/**
 * The save against a spell cast as a Reaction to damage. The creature that dealt
 * it can react to the spell's damage in turn, unless a report on that came with
 * the first damage.
 */
export function afterDamageReactionSpellSaveHole(
  state: BattleState,
  frame: BattleInterruptCheckpointInput,
  reactorId: CombatantId,
  invocation: Parameters<typeof spellSavingThrowOutcomeHole>[2],
  targetSelection?: SpellSaveTargetSelection,
): BattleSpellSavingThrowOutcomeHole {
  const hole = spellSavingThrowOutcomeHole(state, reactorId, invocation, {
    metamagicSelections: NO_SAVE_METAMAGIC_SELECTIONS,
    targetSelection,
  });
  if (frame.trigger !== "afterDamage") return hole;
  const { damageSourceId, reactionSpellTargetFacts } = frame;
  const { damageTakenReactionRequests: requests = [] } =
    damageTakenReactionRequestsField(state, {
      damageSourceId: reactorId,
      damagedIds: [damageSourceId],
      distanceIsAsked: reactionSpellTargetFacts.some(
        (fact) =>
          reportedDistanceBetween(fact, reactorId, damageSourceId) !== null,
      ),
    });
  return {
    ...hole,
    ...nonEmptyArrayProperty(
      "damageTakenReactionRequests",
      requests.filter(
        ({ requiresVisibleSource: _asked, ...entry }) =>
          !reactionSpellTargetFacts.some((fact) =>
            factAnswersRequest(fact, entry),
          ),
      ),
    ),
  };
}

export function triggeredReactionSpellTurnResourceAvailable(
  state: BattleState,
  reactorId: CombatantId,
  invocation: Extract<
    SpellProcedureExecution,
    {
      readonly procedure:
        | "triggeredArmorDefense"
        | "saveGatedDamage"
        | "fallingCreatureMitigationReaction"
        | "spellCastInterruptionReaction";
    }
  >,
): boolean {
  if (invocation.resource.tag !== "spellSlot") {
    return true;
  }
  return (
    !combatantHasSpellSlotUseThisTurn(state.currentTurnResources, reactorId) &&
    !combatantHasSuspendedSlotCast(state, reactorId)
  );
}

export function triggeredReactionSpellMatchesTrigger(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      SpellProcedureExecution,
      {
        readonly procedure:
          | "triggeredArmorDefense"
          | "saveGatedDamage"
          | "fallingCreatureMitigationReaction"
          | "spellCastInterruptionReaction";
      }
    >
  >,
  frame: BattleInterruptCheckpointInput,
  reactorId: CombatantId,
): boolean {
  if (invocation.procedure === "triggeredArmorDefense") {
    return triggeredArmorDefenseSpellMatchesTrigger(
      invocation,
      frame,
      reactorId,
    );
  }
  if (invocation.procedure === "saveGatedDamage") {
    return afterDamageRetaliationReactionSpellMatchesTrigger(
      invocation,
      frame,
      reactorId,
    );
  }
  if (invocation.procedure === "spellCastInterruptionReaction") {
    return spellCastInterruptionReactionReactionSpellMatchesTrigger(
      invocation,
      frame,
      reactorId,
    );
  }
  return fallingCreatureMitigationReactionSpellMatchesTrigger(
    invocation,
    frame,
  );
}

export function spellCastInterruptionReactionReactionSpellMatchesTrigger(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      SpellProcedureExecution,
      { readonly procedure: "spellCastInterruptionReaction" }
    >
  >,
  frame: BattleInterruptCheckpointInput,
  reactorId: CombatantId,
): boolean {
  if (
    frame.trigger !== "spellCast" ||
    frame.casterId === reactorId ||
    invocation.triggerComponents.length === 0
  ) {
    return false;
  }
  return (
    frame.components.some((component) =>
      invocation.triggerComponents.includes(component),
    ) &&
    spellCastReactionIsReported(
      frame.reactionSpellTargetFacts,
      invocation,
      reactorId,
      frame.casterId,
    )
  );
}

export function afterDamageRetaliationReactionSpellMatchesTrigger(
  invocation: BattleExecutableSpellInvocation<
    Extract<SpellProcedureExecution, { readonly procedure: "saveGatedDamage" }>
  >,
  frame: BattleInterruptCheckpointInput,
  reactorId: CombatantId,
): boolean {
  const castingTime = invocation.castingTime;
  return (
    castingTime.kind === "reaction" &&
    damageTakenReactionTriggerMatches(
      {
        trigger: castingTime.trigger,
        reactorId,
        sourceProcedureRef: invocation.sourceProcedureRef,
      },
      frame,
    )
  );
}

/**
 * The reported facts an afterDamage window keeps: the distance between the two
 * creatures that an attack or a spell reported, the damage source's range from the damaged creature
 * for its damage-taken Reactions, and the reverse pair, for a Reaction the
 * damage source may take to a Reaction's damage.
 */
export function reactionSpellTargetFactsForAfterDamage(input: {
  readonly facts: readonly BattleTargetSpatialFact[];
  readonly damagedId: CombatantId;
  readonly damageSourceId: CombatantId;
}): readonly BattleTargetSpatialFact[] {
  return input.facts.filter(
    (fact) =>
      reportedDistanceBetween(fact, input.damagedId, input.damageSourceId) !==
        null ||
      (fact.kind === "damageSourceWithinReactionRange" &&
        ((fact.reactorId === input.damagedId &&
          fact.damageSourceId === input.damageSourceId) ||
          (fact.reactorId === input.damageSourceId &&
            fact.damageSourceId === input.damagedId))),
  );
}

export function fallingCreatureMitigationReactionSpellMatchesTrigger(
  invocation: BattleExecutableSpellInvocation<
    Extract<
      SpellProcedureExecution,
      { readonly procedure: "fallingCreatureMitigationReaction" }
    >
  >,
  frame: BattleInterruptCheckpointInput,
): boolean {
  return (
    frame.trigger === "creatureFalls" &&
    frame.reactionSpellTargetFacts.some(
      (fact) =>
        fact.reactorId === invocation.activeEffect.sourceCombatantId &&
        fact.sourceProcedureRef === invocation.sourceProcedureRef &&
        fallingCreatureMitigationTriggerFactMatchesFrame(
          fact,
          frame.fallingCreatureId,
          { kind: "invocation", rangeFeet: invocation.rangeFeet },
        ),
    )
  );
}

function fallingCreatureMitigationTriggerReactors(
  frame: Extract<
    BattleInterruptCheckpointInput,
    { readonly trigger: "creatureFalls" }
  >,
): readonly CombatantId[] {
  return [
    ...new Set(
      frame.reactionSpellTargetFacts.flatMap((fact): readonly CombatantId[] =>
        fallingCreatureMitigationTriggerFactMatchesFrame(
          fact,
          frame.fallingCreatureId,
          { kind: "reactorDiscovery" },
        )
          ? [fact.reactorId]
          : [],
      ),
    ),
  ];
}

function fallingCreatureMitigationTriggerFactMatchesFrame(
  fact: BattleFallingCreatureMitigationTriggerFact,
  fallingCreatureId: CombatantId,
  requirement:
    | { readonly kind: "reactorDiscovery" }
    | { readonly kind: "invocation"; readonly rangeFeet: MovementFeet },
): boolean {
  return Match.value(fact.witness).pipe(
    Match.when(
      { kind: "reactorFalls" },
      () => fact.reactorId === fallingCreatureId,
    ),
    Match.when({ kind: "visibleCreatureFalls" }, (witness) =>
      witness.fallingCreatureId !== fallingCreatureId
        ? false
        : Match.value(requirement).pipe(
            Match.when({ kind: "reactorDiscovery" }, () => true),
            Match.when(
              { kind: "invocation" },
              ({ rangeFeet }) => witness.distanceFeet <= rangeFeet,
            ),
            Match.exhaustive,
          ),
    ),
    Match.exhaustive,
  );
}

function spellCastTriggerReactors(
  frame: Extract<
    BattleInterruptCheckpointInput,
    { readonly trigger: "spellCast" }
  >,
): readonly CombatantId[] {
  return [
    ...new Set([
      ...frame.targetIds,
      ...frame.reactionSpellTargetFacts.flatMap(
        (fact): readonly CombatantId[] =>
          fact.kind === "spellCasterWithinReactionRange" &&
          fact.casterId === frame.casterId
            ? [fact.reactorId]
            : [],
      ),
    ]),
  ];
}
