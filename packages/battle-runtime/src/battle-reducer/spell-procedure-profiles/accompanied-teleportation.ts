// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ACCOMPANIED_TELEPORTATION
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-accompanied-teleportation
//
// SRD 5.2.1, spells.md, "Dimension Door": "You teleport to a location within
// range. ... You can also teleport one willing creature. The creature must be
// within 5 feet of you when you teleport, and it teleports to a space within 5
// feet of your destination space." What a blocked arrival does is in
// blocked-teleportation-arrival.ts. The general rules for teleporting are in
// rules-glossary.md, "Teleportation".

import type { SpellMechanics } from "@dnd/surface/surface/types";
import {
  spellActivationAttachmentPath,
  spellActivationEffectPath,
  spellActivationPhasePath,
  spellMechanicsHeaderPath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { movementFeet, PositiveInteger } from "@dnd/shared/types";
import { Schema } from "effect";

import type {
  BattleAccompaniedTeleportationFact,
  BattleAccompaniedTeleportationHole,
  BattleActDiscoveryCandidate,
  BattleExecutableSpellInvocation,
  BattleFill,
  BattleResolutionResult,
  BattleState,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import type { CombatantId } from "../../identity.ts";
import type { SpellAccompaniedTeleportation } from "../../procedure-execution/spell-execution-vocabulary.ts";
import { combatantIdsOnBattlefield } from "../away-from-battlefield.ts";
import { resolveBlockedTeleportationArrival } from "../blocked-teleportation-arrival.ts";
import {
  DamageTypeSchema,
  DiceExprSchema,
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
} from "../codec-building-blocks.ts";
import { fillsOfKind } from "../damage-lifecycle-answers.ts";
import { damageTakenReactionRequestsField } from "../damage-taken-reaction-requests.ts";
import { battleWithoutEnclosingBarrier } from "../enclosing-barrier-end.ts";
import { snapshotBattle } from "../interrupt-execution.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "../magic-suppression-membership.ts";
import { magicSuppressionTransitInvalidReason } from "../magic-suppression-transit-blocking.ts";
import { needsHolesResult } from "../needs-holes-result.ts";
import { invalidResult } from "../result-helpers.ts";
import {
  maybeOpenConfiguredSpellCastReactionWindow,
  spendConfiguredSpellCastResources,
} from "../spell-active-effect-resolution.ts";
import { actionSpellCastCandidate } from "../spell-cast-candidate.ts";
import { grapplePreventsTeleportation } from "../stat-block-grapple.ts";
import { participantIsDead } from "../turn-order-advance.ts";
import {
  leveledSpellInvocationOptions,
  spellAdmissionActionCost,
  spellProcedureExecutionSchema,
  SpellRuleExecutionFactsSchema,
  type AdmittedSpellFacts,
  type SpellProcedureDeclaration,
  type SpellProcedureProfileResolveInput,
} from "./profile.ts";
import {
  spellConsumedMaterialEvidencePaths,
  spellDefinitionPointRangeFeet,
  spellProcedureNonEmpty,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";

const PROCEDURE = "accompaniedTeleportation";
type Invocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: typeof PROCEDURE }
>;
type TeleportationFill = Extract<
  BattleFill,
  { readonly kind: typeof PROCEDURE }
>;
type TeleportationOutcome = NonNullable<
  Extract<BattleResolutionResult, { readonly tag: "resolved" }>["teleports"]
>[number];
type ResolveInput = SpellProcedureProfileResolveInput<Invocation>;
type Issue = SpellProcedureAdmissionIssue<typeof PROCEDURE>;
type ActivationMechanics = Extract<
  SpellMechanics,
  { readonly family: "activation" }
>;
type DirectPhase = Extract<
  ActivationMechanics["phases"][number],
  { readonly kind: "direct" }
>;
type AccompaniedTeleportationEffect = Extract<
  NonNullable<DirectPhase["effects"]>[number],
  {
    readonly kind: "teleport";
    readonly destination: "seen_visualized_or_described_space";
  }
>;

function issue(
  failedFact: string,
  mechanicsPath: Issue["mechanicsPath"],
): Issue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: PROCEDURE,
    failedFact,
    mechanicsPath,
    message: `Unsupported accompanied teleportation fact: ${failedFact}.`,
  };
}

const FIRST = PositiveInteger(1);

/** The spell's teleport that can bring a creature, wherever its phases put it. */
function teleportationEffect(
  mechanics: ActivationMechanics,
): AccompaniedTeleportationEffect | undefined {
  return mechanics.phases
    .flatMap((phase) => (phase.kind === "direct" ? (phase.effects ?? []) : []))
    .find(
      (effect): effect is AccompaniedTeleportationEffect =>
        effect.kind === "teleport" &&
        effect.destination === "seen_visualized_or_described_space",
    );
}

function headerIssues(
  mechanics: ActivationMechanics,
  effect: AccompaniedTeleportationEffect,
): readonly Issue[] {
  const { castingTime, range, duration } = mechanics;
  return [
    ...(castingTime.kind === "action"
      ? []
      : [issue("castingTime", spellMechanicsHeaderPath("castingTime"))]),
    ...(spellDefinitionPointRangeFeet(range) === effect.maxFeet
      ? []
      : [issue("range", spellMechanicsHeaderPath("range"))]),
    ...(duration.kind === "instantaneous"
      ? []
      : [issue("duration", spellMechanicsHeaderPath("duration"))]),
  ];
}

/** One phase that does nothing but teleport its caster and a companion. */
function phaseIssues(mechanics: ActivationMechanics): readonly Issue[] {
  const [phase, ...otherPhases] = mechanics.phases;
  if (phase?.kind !== "direct" || otherPhases.length > 0)
    return [issue("phases", spellActivationPhasePath(FIRST))];
  return [
    ...(phase.attachment.kind === "self"
      ? []
      : [issue("attachment", spellActivationAttachmentPath(FIRST))]),
    ...(phase.effects?.length === 1
      ? []
      : [issue("effects", spellActivationEffectPath(FIRST, FIRST))]),
  ];
}

function teleportationFacts(
  effect: AccompaniedTeleportationEffect,
): SpellAccompaniedTeleportation {
  const { maxFeet, companion, blockedArrivalDamage } = effect;
  return {
    maxDistanceFeet: movementFeet(maxFeet),
    companion: {
      withinFeet: movementFeet(companion.withinFeet),
      arrivesWithinFeet: movementFeet(companion.arrivesWithinFeet),
    },
    blockedArrivalDamage,
  };
}

type Facts = SpellMechanicsAdmissionSource["spellDefinitionRuleFacts"] & {
  readonly teleportation: SpellAccompaniedTeleportation;
};

function admitMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  typeof PROCEDURE,
  Facts,
  Invocation,
  Issue
> {
  const { mechanics } = source;
  if (mechanics.family !== "activation") return { tag: "notRepresented" };
  const effect = teleportationEffect(mechanics);
  if (effect === undefined) return { tag: "notRepresented" };

  const unsupported = spellProcedureNonEmpty([
    ...headerIssues(mechanics, effect),
    ...phaseIssues(mechanics),
  ]);
  if (unsupported !== undefined)
    return { tag: "unsupported", issues: unsupported };

  const facts = {
    ...source.spellDefinitionRuleFacts,
    teleportation: teleportationFacts(effect),
  };
  const consumed: readonly [
    SpellMechanicsBranchPath,
    ...SpellMechanicsBranchPath[],
  ] = [
    spellMechanicsHeaderPath("family"),
    spellMechanicsHeaderPath("level"),
    spellMechanicsHeaderPath("school"),
    spellMechanicsHeaderPath("castingTime"),
    spellMechanicsHeaderPath("range"),
    spellMechanicsHeaderPath("components"),
    spellMechanicsHeaderPath("duration"),
    spellActivationPhasePath(FIRST),
    spellActivationAttachmentPath(FIRST),
    spellActivationEffectPath(FIRST, FIRST),
    ...spellConsumedMaterialEvidencePaths(mechanics.components),
  ];
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: PROCEDURE,
      facts,
      evidence: { consumed, unowned: [] },
      admit: (spell, ctx) =>
        leveledSpellInvocationOptions(spell, ctx).flatMap(
          (slot): readonly Invocation[] =>
            Number(slot.spellLevel) < facts.level
              ? []
              : [
                  {
                    ...slot.facts,
                    procedure: PROCEDURE,
                    actionCost: spellAdmissionActionCost(ctx, "magicAction"),
                    teleportation: facts.teleportation,
                  },
                ],
        ),
    },
  };
}

function accompaniedTeleportationHole(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<Invocation>,
): BattleAccompaniedTeleportationHole {
  const { maxDistanceFeet, companion } = invocation.teleportation;
  const key = `battle:spell:accompanied-teleportation:${JSON.stringify([
    actorId,
    invocation.sourceProcedureRef,
  ])}`;
  const choices = combatantIdsOnBattlefield(state).filter(
    (combatantId) =>
      combatantId !== actorId &&
      !participantIsDead(state, combatantId) &&
      !grapplePreventsTeleportation(state, combatantId) &&
      // "those things can't target or otherwise affect anything inside it"
      // (SRD 5.2.1, spells.md, "Antimagic Field").
      !combatantInsideActiveMagicSuppressionEmanation(state, combatantId),
  );
  return {
    kind: PROCEDURE,
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: "Spell destination, and the willing creature brought along",
    sourceProcedureRef: invocation.sourceProcedureRef,
    actorId,
    maxDistanceFeet,
    companion: {
      ...companion,
      choices,
    },
    // A blocked arrival's damage reaches the companion from the caster.
    ...damageTakenReactionRequestsField(state, {
      damageSourceId: actorId,
      damagedIds: choices,
      distanceIsAsked: false,
    }),
    requiresTableSpatialFact: true,
  };
}

function discoverCastAct(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation<Invocation>,
): readonly BattleActDiscoveryCandidate[] {
  return grapplePreventsTeleportation(state, actorId)
    ? []
    : [
        actionSpellCastCandidate(actorId, invocation.sourceProcedureRef, [
          accompaniedTeleportationHole(state, actorId, invocation),
        ]),
      ];
}

function casterDestinationIssue(
  hole: BattleAccompaniedTeleportationHole,
  fact: BattleAccompaniedTeleportationFact,
): string | null {
  if (
    fact.actorId !== hole.actorId ||
    fact.sourceProcedureRef !== hole.sourceProcedureRef
  )
    return "The teleport must be the caster's own, by the selected spell.";
  return fact.distanceFeet > 0 && fact.distanceFeet <= hole.maxDistanceFeet
    ? null
    : `The destination must be another space within ${hole.maxDistanceFeet} feet.`;
}

function companionIssue(
  { companion: allowed }: BattleAccompaniedTeleportationHole,
  companion: NonNullable<BattleAccompaniedTeleportationFact["companion"]>,
): string | null {
  if (!allowed.choices.includes(companion.combatantId))
    return "The creature brought along must be one of the hole's choices.";
  if (companion.distanceFromCasterFeet > allowed.withinFeet)
    return `The creature brought along must be within ${allowed.withinFeet} feet of the caster.`;
  return companion.distanceFromDestinationFeet > allowed.arrivesWithinFeet
    ? `The creature brought along must arrive within ${allowed.arrivesWithinFeet} feet of the caster's destination.`
    : null;
}

/** A creature in the space another arrives in blocks its arrival. */
function arrivalIssue({
  arrival,
  destinationId,
  companion,
}: BattleAccompaniedTeleportationFact): string | null {
  return arrival === "clear" && companion?.destinationId === destinationId
    ? "Two travellers can't both arrive in one space: that arrival is blocked."
    : null;
}

/** Why the table's answer isn't a teleport the spell can make, or null. */
function teleportationIssue(
  state: BattleState,
  hole: BattleAccompaniedTeleportationHole,
  fact: BattleAccompaniedTeleportationFact,
): string | null {
  const { companion } = fact;
  return (
    casterDestinationIssue(hole, fact) ??
    (companion === null ? null : companionIssue(hole, companion)) ??
    arrivalIssue(fact) ??
    magicSuppressionTransitInvalidReason({
      state,
      actorId: fact.actorId,
      witnesses: fact.magicSuppressionTransit,
    }) ??
    (companion === null
      ? null
      : magicSuppressionTransitInvalidReason({
          state,
          actorId: companion.combatantId,
          witnesses: companion.magicSuppressionTransit,
        }))
  );
}

/** Teleporting spends no Movement and provokes no Opportunity Attacks. */
function teleportationOutcomes({
  actorId: casterId,
  sourceProcedureRef,
  destinationId,
  companion,
}: BattleAccompaniedTeleportationFact): readonly TeleportationOutcome[] {
  const outcome = {
    kind: PROCEDURE,
    casterId,
    sourceProcedureRef,
    spendsMovement: false,
    provokesOpportunityAttacks: false,
    transportsWornAndCarriedEquipment: true,
  } as const;
  return [
    { ...outcome, travellerId: casterId, destinationId },
    ...(companion === null
      ? []
      : [
          {
            ...outcome,
            travellerId: companion.combatantId,
            destinationId: companion.destinationId,
          },
        ]),
  ];
}

function resolve(input: ResolveInput): BattleResolutionResult {
  const { state, subject, fills } = input.input;
  const { actorId, invocation } = input;
  if (grapplePreventsTeleportation(state, actorId))
    return invalidResult(
      state,
      "staleSubject",
      "The grapple on the caster keeps it from teleporting.",
    );
  const hole = accompaniedTeleportationHole(state, actorId, invocation);
  const [fill] = fillsOfKind(fills, PROCEDURE);
  if (fill === undefined) return needsHolesResult(state, subject, [hole]);
  const issueMessage =
    fillIssue(input, hole, fill) ?? teleportationIssue(state, hole, fill.value);
  return issueMessage === null
    ? resolveTeleportation(input, fill)
    : invalidResult(state, "invalidFill", issueMessage);
}

/** Only a blocked arrival asks for more than the teleport. */
function fillIssue(
  { input: { fills } }: ResolveInput,
  hole: BattleAccompaniedTeleportationHole,
  { holeId: answeredHoleId, value: { arrival } }: TeleportationFill,
): string | null {
  if (answeredHoleId !== hole.holeId)
    return "The teleport must answer the hole of the selected spell.";
  return arrival === "blocked" ||
    fillsBelongToSpellCastHoles(fills, [hole.holeId])
    ? null
    : "A teleport with a clear arrival asks only for its destination.";
}

function resolveTeleportation(
  input: ResolveInput,
  fill: TeleportationFill,
): BattleResolutionResult {
  const { state, subject, fills, handledInterruptTrigger } = input.input;
  const { actorId, invocation } = input;
  const { companion, arrival } = fill.value;
  const companionIds = companion === null ? [] : [companion.combatantId];
  const reactionWindow = maybeOpenConfiguredSpellCastReactionWindow({
    resolution: input,
    targetIds: companionIds,
  });
  if (reactionWindow !== null) return reactionWindow;

  // A teleport that fails is still a spell cast.
  const cast = spendConfiguredSpellCastResources({ resolution: input, state });
  if (cast.tag === "invalid") return cast;
  if (arrival === "blocked")
    return resolveBlockedTeleportationArrival({
      opening: state,
      cast: cast.state,
      subject,
      fills,
      handledInterruptTrigger,
      casterId: actorId,
      sourceProcedureRef: invocation.sourceProcedureRef,
      companionId: companion?.combatantId ?? null,
      damage: invocation.teleportation.blockedArrivalDamage,
      teleportationHoleId: fill.holeId,
      spatialFacts: fill.spatialFacts ?? [],
    });

  const arrivedState = battleWithoutEnclosingBarrier(cast.state, actorId);
  return {
    ...cast,
    state: arrivedState,
    snapshot: snapshotBattle(arrivedState),
    teleports: teleportationOutcomes(fill.value),
  };
}

export const accompaniedTeleportationProfile: SpellProcedureDeclaration<
  typeof PROCEDURE,
  Invocation,
  AdmittedSpellFacts<typeof admitMechanics>
> = {
  procedure: PROCEDURE,
  executionSchema: spellProcedureExecutionSchema(
    Schema.Struct({
      access: LeveledSpellAccessSchema,
      resource: LeveledSpellInvocationResourceSchema,
      procedure: Schema.Literal(PROCEDURE),
      spellRuleFacts: SpellRuleExecutionFactsSchema,
      actionCost: Schema.Literals(["magicAction", "bonusAction"]),
      teleportation: Schema.Struct({
        maxDistanceFeet: MovementFeet,
        companion: Schema.Struct({
          withinFeet: MovementFeet,
          arrivesWithinFeet: MovementFeet,
        }),
        blockedArrivalDamage: Schema.Struct({
          expr: DiceExprSchema,
          damageType: DamageTypeSchema,
        }),
      }),
    }),
  ),
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "unused",
  }),
  admitMechanics,
  discoverCastAct,
  resolve,
};
