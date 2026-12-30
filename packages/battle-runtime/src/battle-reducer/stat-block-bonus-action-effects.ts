// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.BONUS_ACTION_EFFECT
//
// A Stat Block's Bonus Actions that do something by themselves: heal a
// creature, teleport, or give one a condition (ASSUMPTIONS.md A214, A222).
// RAW: .references/srd-5.2.1/spells.md, "Find Steed", Otherworldly Steed:
// "Fell Glare", "Fey Step" and "Healing Touch"; "Giant Insect": "Venomous Spew".
import {
  canSpendBonusAction,
  spendActivationResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { Match, Result } from "effect";

import { battleCreatureWithActiveEffects } from "../active-effect/condition-ledger.ts";
import {
  validateRolledDiceFillForDiceExpr,
  type BattleActDiscoveryCandidate,
  type BattleActiveEffectExpiration,
  type BattleChosenTargetFactRequest,
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
  type BattleState,
  type BattleTargetChoiceHole,
  type BattleTeleportDestinationHole,
  type BattleTeleportOutcome,
  type BattleUnitFeatureRollHole,
  type BattleUnitFeatureSavingThrowOutcomeHole,
  type StatBlockBattleCreatureState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import type {
  BattleStatBlockProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import {
  statBlockBonusActionEffectBindings,
  statBlockProcedureResourcesAvailable,
  type StatBlockBonusActionEffect,
} from "../stat-block-execution-state.ts";
import { arrivalSpaceIssue } from "./arrival-space-issue.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import {
  combatantCanTakeActions,
  currentActorId,
} from "./creature-state-leaves.ts";
import { savingThrowOutcomesThatStand } from "./d20-test-rolls-that-stand.ts";
import { applyHpHealing } from "./damage-apply.ts";
import { fillsAnswerDistinctHoles } from "./damage-lifecycle-answers.ts";
import { battleWithoutEnclosingBarrier } from "./enclosing-barrier-end.ts";
import { livingCombatantIdsReachableBy } from "./enclosing-barrier.ts";
import { featureTargetEvidenceIssue } from "./feature-target-evidence.ts";
import { healingDiceTotal } from "./healing-dice.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-membership.ts";
import { magicSuppressionTransitInvalidReason } from "./magic-suppression-transit-blocking.ts";
import { mountTurnHasLeft } from "./mount-turn-limits.ts";
import {
  directedRide,
  rideOnMount,
  type BattleDirectedRide,
} from "./mounted-combat.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";
import { AGAINST_NONMAGICAL_EFFECT } from "./saving-throw-modifier-collector.ts";
import { conditionIsKeptFromCreature } from "./spell-condition-effects-helpers.ts";
import {
  END_OF_NEXT_TURN_DURING_TURN,
  endOfNextTurnExpiration,
} from "./spell-end-target-state.ts";
import { grapplePreventsTeleportation } from "./stat-block-grapple.ts";
import { updateStatBlockActorResources } from "./statblock.ts";
import { unitFeatureSavingThrowProjection } from "./unit-feature-saving-throw.ts";
import {
  creatureChoiceSight,
  targetSightRequest,
} from "./visible-creature-choice.ts";

export type StatBlockBonusActionSubject = Extract<
  BattleSubject,
  { readonly command: "takeStatBlockBonusAction" }
>;

export function isStatBlockBonusActionSubject(
  subject: BattleSubject,
): subject is StatBlockBonusActionSubject {
  return (
    subject.tag === "runtimeCommand" &&
    subject.command === "takeStatBlockBonusAction"
  );
}

/** Who takes the Bonus Action, and the ride it is directed on, if on one. */
type Taker = {
  readonly creature: StatBlockBattleCreatureState;
  readonly ride: BattleDirectedRide | undefined;
};

type FillOf<Kind extends BattleFill["kind"]> = Extract<
  BattleFill,
  { readonly kind: Kind }
>;

type EffectOf<Kind extends StatBlockBonusActionEffect["kind"]> = Extract<
  StatBlockBonusActionEffect,
  { readonly kind: Kind }
>;

type Taking<
  Effect extends StatBlockBonusActionEffect = StatBlockBonusActionEffect,
> = {
  readonly state: BattleState;
  readonly taker: Taker;
  readonly procedureRef: BattleStatBlockProcedureExecutionRef;
  readonly effect: Effect;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
};

type Resolving<Effect extends StatBlockBonusActionEffect> = Taking<Effect> & {
  readonly subject: StatBlockBonusActionSubject;
  readonly fills: readonly BattleFill[];
};

/** The current actor with its own Bonus Action left. */
function ownTurnTaker(
  state: BattleState,
  actorId: CombatantId,
): Taker | undefined {
  const creature = state.combatants.get(actorId);
  return creature?.origin.kind === "statBlock" &&
    actorId === currentActorId(state) &&
    canSpendBonusAction(state.currentTurnResources)
    ? { creature: { ...creature, origin: creature.origin }, ride: undefined }
    : undefined;
}

/** The mount the current actor directs, with its Bonus Action left. */
function directedTaker(
  state: BattleState,
  riderId: CombatantId,
): Taker | undefined {
  const ride = directedRide(state, riderId);
  return ride?.mount.origin.kind === "statBlock" &&
    mountTurnHasLeft(state, ride, "bonusAction")
    ? { creature: { ...ride.mount, origin: ride.mount.origin }, ride }
    : undefined;
}

function takingsOf(
  state: BattleState,
  taker: Taker | undefined,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly Taking[] {
  if (taker === undefined || !combatantCanTakeActions(state, taker.creature))
    return [];
  const { execution } = taker.creature.origin;
  return statBlockBonusActionEffectBindings(execution).flatMap(
    ({ procedureRef, procedure: { effect } }) =>
      statBlockProcedureResourcesAvailable(execution, procedureRef)
        ? [{ state, taker, procedureRef, effect, battleObserverSenses }]
        : [],
  );
}

export function statBlockBonusActionEffectActs(
  state: BattleState,
  actorId: CombatantId,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly BattleActDiscoveryCandidate[] {
  return [
    ...takingsOf(state, ownTurnTaker(state, actorId), battleObserverSenses),
    ...takingsOf(state, directedTaker(state, actorId), battleObserverSenses),
  ].flatMap((taking) => {
    const hole = firstHole(taking);
    const { taker, procedureRef } = taking;
    return hole === undefined
      ? []
      : [
          {
            subject: {
              tag: "runtimeCommand" as const,
              actorId,
              command: "takeStatBlockBonusAction" as const,
              ...(taker.ride === undefined
                ? {}
                : { mountId: taker.creature.combatantId }),
              procedureRef,
            },
            initialHoles: [hole],
          },
        ];
  });
}

function firstHole(taking: Taking) {
  return Match.value(taking.effect).pipe(
    Match.discriminatorsExhaustive("kind")({
      healing: (effect) => healingTargetHole({ ...taking, effect }),
      savingThrowCondition: (effect) => savingThrowHole({ ...taking, effect }),
      relocationWithRider: (effect) => destinationHole({ ...taking, effect }),
    }),
  );
}

export function resolveStatBlockBonusActionEffect({
  state,
  subject,
  fills,
  battleObserverSenses,
}: {
  readonly state: BattleState;
  readonly subject: StatBlockBonusActionSubject;
  readonly fills: readonly BattleFill[];
  readonly battleObserverSenses?: BattleObserverSenses | undefined;
}): BattleResolutionResult {
  const { actorId, mountId, procedureRef } = subject;
  const taker =
    mountId === undefined
      ? ownTurnTaker(state, actorId)
      : directedTaker(state, actorId);
  const taking =
    taker?.creature.combatantId === (mountId ?? actorId)
      ? takingsOf(state, taker, battleObserverSenses).find(
          (candidate) => candidate.procedureRef === procedureRef,
        )
      : undefined;
  if (taking === undefined)
    return invalidResult(
      state,
      "staleSubject",
      "The creature can't take this Bonus Action now.",
    );
  const input = { ...taking, subject, fills };
  return Match.value(taking.effect).pipe(
    Match.discriminatorsExhaustive("kind")({
      healing: (effect) => resolveHealing({ ...input, effect }),
      savingThrowCondition: (effect) =>
        resolveSavingThrow({ ...input, effect }),
      relocationWithRider: (effect) => resolveRelocation({ ...input, effect }),
    }),
  );
}

/** The battle once the Bonus Action and the effect's use are spent. */
function paidBattle({ state, taker, procedureRef }: Taking): BattleState {
  const { creature, ride } = taker;
  return updateStatBlockActorResources(
    ride === undefined
      ? {
          ...state,
          currentTurnResources: Result.getOrElse(
            spendActivationResource(state.currentTurnResources, {
              kind: "bonusAction",
            }),
            () => state.currentTurnResources,
          ),
        }
      : battleWithCreature(state, {
          ...ride.mount,
          turnAsMount: { ...ride.turn, used: true, bonusActionTaken: true },
        }),
    creature,
    procedureRef,
  );
}

function holeKey(
  { taker, procedureRef }: Taking,
  question: "target" | "roll" | "saving-throw" | "destination",
): string {
  return `battle:stat-block-bonus-action:${JSON.stringify([
    taker.creature.combatantId,
    procedureRef,
  ])}:${question}`;
}

function refused(state: BattleState, message: string): BattleResolutionResult {
  return invalidResult(state, "invalidFill", message);
}

/** "One creature within 5 feet of the steed": the steed itself is one. */
function healingTargetHole(taking: Taking<EffectOf<"healing">>): Omit<
  BattleTargetChoiceHole,
  "targetSpatialFactRequest"
> & {
  readonly targetSpatialFactRequest: BattleChosenTargetFactRequest<"unitFeatureTargetWithinRange">;
} {
  const key = holeKey(taking, "target");
  const { rangeFeet } = taking.effect;
  const actorId = taking.taker.creature.combatantId;
  return {
    kind: "targetChoice",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `One creature within ${rangeFeet} feet to regain Hit Points`,
    choices: livingCombatantIdsReachableBy(taking.state, actorId),
    requiresTableSpatialFact: true,
    targetSpatialFactRequest: {
      kind: "unitFeatureTargetWithinRange",
      actorId,
      sourceProcedureRef: taking.procedureRef,
      rangeFeet,
    },
  };
}

function healingRollHole(
  taking: Taking<EffectOf<"healing">>,
): BattleUnitFeatureRollHole {
  const key = holeKey(taking, "roll");
  const { dice, dieSize, flat } = taking.effect.amount;
  return {
    kind: "rolledDice",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `Hit Points regained (${dice}d${dieSize} + ${flat})`,
  };
}

function resolveHealing(
  input: Resolving<EffectOf<"healing">>,
): BattleResolutionResult {
  const { state, subject, fills } = input;
  const targetHole = healingTargetHole(input);
  const rollHole = healingRollHole(input);
  if (!fillsAnswerDistinctHoles(fills, [targetHole.holeId, rollHole.holeId]))
    return refused(state, "Healing takes one target and one healing roll.");
  const target = fills.find(({ holeId }) => holeId === targetHole.holeId);
  if (target === undefined)
    return needsHolesResult(state, subject, [targetHole]);
  if (target.kind !== "targetChoice")
    return refused(state, "Healing takes the choice of its target first.");
  const targetIssue = healingTargetIssue(input, targetHole, target);
  if (targetIssue !== null) return refused(state, targetIssue);
  const roll = fills.find(({ holeId }) => holeId === rollHole.holeId);
  if (roll === undefined) return needsHolesResult(state, subject, [rollHole]);
  if (roll.kind !== "rolledDice")
    return refused(state, "The healing roll needs its rolled dice.");
  const { amount } = input.effect;
  const rollIssue = validateRolledDiceFillForDiceExpr(roll, amount);
  if (rollIssue !== null) return refused(state, rollIssue);
  const paid = paidBattle(input);
  return resolvedResult(battleAfterHealing(paid, target.value, amount, roll));
}

function healingTargetIssue(
  { state, battleObserverSenses }: Taking,
  hole: ReturnType<typeof healingTargetHole>,
  { value: targetId, spatialFacts }: FillOf<"targetChoice">,
): string | null {
  return hole.choices.includes(targetId)
    ? featureTargetEvidenceIssue({
        state,
        spatialFacts,
        request: hole.targetSpatialFactRequest,
        targetId,
        battleObserverSenses,
      })
    : "The target must be a creature on the battlefield.";
}

function battleAfterHealing(
  state: BattleState,
  targetId: CombatantId,
  amount: EffectOf<"healing">["amount"],
  roll: FillOf<"rolledDice">,
): BattleState {
  const target = state.combatants.get(targetId);
  return target === undefined
    ? state
    : battleWithCreature(
        state,
        applyHpHealing(
          state,
          target,
          healingDiceTotal(target, roll, amount) + amount.flat,
        ),
      );
}

type VisibleTargetSavingThrowHole = Extract<
  BattleUnitFeatureSavingThrowOutcomeHole,
  { readonly targetSpatialFactRequest: object }
>;

/** The choice of the target with its save, or undefined if it can see none. */
function savingThrowHole(
  taking: Taking<EffectOf<"savingThrowCondition">>,
): VisibleTargetSavingThrowHole | undefined {
  const { state, effect, battleObserverSenses } = taking;
  const actorId = taking.taker.creature.combatantId;
  const targetIds = livingCombatantIdsReachableBy(state, actorId).filter(
    (targetId) =>
      targetId !== actorId &&
      creatureChoiceSight({
        state,
        observerId: actorId,
        targetId,
        battleObserverSenses,
      }).tag !== "cannotSee",
  );
  if (targetIds.length === 0) return undefined;
  const key = holeKey(taking, "saving-throw");
  return {
    kind: "savingThrowOutcome",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `${effect.ability.toUpperCase()} Saving Throw of one creature within ${effect.rangeFeet} feet against ${effect.condition}`,
    targetSpatialFactRequest: {
      kind: "unitFeatureVisibleTargetWithinRange",
      actorId,
      sourceProcedureRef: taking.procedureRef,
      rangeFeet: effect.rangeFeet,
    },
    targetSightRequest: targetSightRequest({
      kind: "actorSeesTarget",
      state,
      actorId,
      targetIds,
      battleObserverSenses,
    }),
    ...unitFeatureSavingThrowProjection({
      state,
      actorId,
      targetIds,
      ability: effect.ability,
      dc: { kind: "fixed", dc: effect.dc },
      against: AGAINST_NONMAGICAL_EFFECT,
      avoidsConditions: [effect.condition],
    }),
  };
}

function resolveSavingThrow(
  input: Resolving<EffectOf<"savingThrowCondition">>,
): BattleResolutionResult {
  const { state, subject } = input;
  const hole = savingThrowHole(input);
  if (hole === undefined)
    return invalidResult(
      state,
      "staleSubject",
      "There is no creature it can see.",
    );
  if (input.fills.length === 0) return needsHolesResult(state, subject, [hole]);
  const fill = onlyAnswer(input.fills, hole);
  if (fill?.kind !== "savingThrowOutcome")
    return refused(state, "This takes only the target's saving throw.");
  const outcome = theOnlyOutcome(hole, fill);
  if (outcome === undefined)
    return refused(
      state,
      "Exactly one of the creatures that the question lists saves.",
    );
  const evidenceIssue = featureTargetEvidenceIssue({
    state,
    spatialFacts: fill.spatialFacts,
    request: hole.targetSpatialFactRequest,
    targetId: outcome.targetId,
    battleObserverSenses: input.battleObserverSenses,
  });
  if (evidenceIssue !== null) return refused(state, evidenceIssue);
  const paid = paidBattle(input);
  return resolvedResult(
    outcome.succeeded
      ? paid
      : battleAfterFailedSave(input, paid, outcome.targetId),
  );
}

/** The one fill, if it answers this question. */
function onlyAnswer(
  [fill, ...extraFills]: readonly BattleFill[],
  hole: Pick<BattleHole, "holeId">,
): BattleFill | undefined {
  return extraFills.length === 0 && fill?.holeId === hole.holeId
    ? fill
    : undefined;
}

function theOnlyOutcome(
  hole: VisibleTargetSavingThrowHole,
  fill: FillOf<"savingThrowOutcome">,
) {
  const [outcome, ...others] = savingThrowOutcomesThatStand(
    fill.value,
  ).outcomes;
  return outcome !== undefined &&
    others.length === 0 &&
    hole.targetIds.includes(outcome.targetId)
    ? outcome
    : undefined;
}

/** The target has the condition for as long as the Bonus Action says. */
function battleAfterFailedSave(
  { taker, procedureRef, effect }: Taking<EffectOf<"savingThrowCondition">>,
  state: BattleState,
  targetId: CombatantId,
): BattleState {
  const { combatantId: sourceCombatantId } = taker.creature;
  const target = state.combatants.get(targetId);
  const expiresAt = conditionExpiration(state, taker.creature, effect.until);
  if (
    target === undefined ||
    expiresAt === undefined ||
    conditionIsKeptFromCreature(
      state,
      sourceCombatantId,
      target,
      effect.condition,
    )
  )
    return state;
  const { owner, effect: condition } =
    allocateBattleEffectOccurrenceForCreature({
      owner: target,
      effect: {
        kind: "condition",
        conditions: [effect.condition],
        end: { kind: "expiry" },
        turnStartDamage: null,
        turnRestriction: null,
        speed: null,
        sourceCombatantId,
        sourceProcedureRef: procedureRef,
        expiresAt,
      },
    });
  return battleWithCreature(
    state,
    battleCreatureWithActiveEffects(owner, [...owner.activeEffects, condition]),
  );
}

/** Undefined for the turn of a summoner that the creature doesn't have. */
function conditionExpiration(
  state: BattleState,
  { combatantId, summoning }: StatBlockBattleCreatureState,
  until: EffectOf<"savingThrowCondition">["until"],
): BattleActiveEffectExpiration | undefined {
  return Match.value(until).pipe(
    Match.when("ownNextTurnStart", () => ({
      kind: "startOfTurn" as const,
      combatantId,
    })),
    Match.when("summonerNextTurnEnd", () =>
      summoning === undefined
        ? undefined
        : endOfNextTurnExpiration(
            state,
            summoning.summonerId,
            END_OF_NEXT_TURN_DURING_TURN,
          ),
    ),
    Match.exhaustive,
  );
}

/**
 * Where it teleports, or undefined when it or its rider is kept from it.
 * Teleportation is magical (rules-glossary.md, "Teleportation"), and "an
 * unoccupied space" needn't be one that it can see.
 */
function destinationHole(
  taking: Taking<EffectOf<"relocationWithRider">>,
): BattleTeleportDestinationHole | undefined {
  const { state, procedureRef, effect } = taking;
  const actorId = taking.taker.creature.combatantId;
  const riderId = rideOnMount(state, actorId)?.rider.combatantId;
  if (
    [actorId, ...(riderId === undefined ? [] : [riderId])].some(
      (id) =>
        grapplePreventsTeleportation(state, id) ||
        combatantInsideActiveMagicSuppressionEmanation(state, id),
    )
  )
    return undefined;
  const key = holeKey(taking, "destination");
  return {
    kind: "teleportDestination",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `Unoccupied space within ${effect.maxDistanceFeet} feet to appear in${riderId === undefined ? "" : ", along with its rider"}`,
    sourceProcedureRef: procedureRef,
    actorId,
    destinationKind: "unoccupiedDestination",
    maxDistanceFeet: effect.maxDistanceFeet,
    requiresTableSpatialFact: true,
  };
}

function resolveRelocation(
  input: Resolving<EffectOf<"relocationWithRider">>,
): BattleResolutionResult {
  const { state, subject } = input;
  const hole = destinationHole(input);
  if (hole === undefined)
    return invalidResult(
      state,
      "staleSubject",
      "Something keeps it or its rider from teleporting.",
    );
  if (input.fills.length === 0) return needsHolesResult(state, subject, [hole]);
  const fill = onlyAnswer(input.fills, hole);
  if (fill?.kind !== "teleportDestination")
    return refused(state, "Teleporting takes only the destination.");
  const issue = arrivalSpaceIssue(hole, fill.value);
  if (issue !== null) return refused(state, issue);
  const transitIssue = magicSuppressionTransitInvalidReason({
    state,
    actorId: hole.actorId,
    witnesses: fill.value.magicSuppressionTransit,
  });
  if (transitIssue !== null) return refused(state, transitIssue);
  return {
    ...resolvedResult(
      battleWithoutEnclosingBarrier(paidBattle(input), hole.actorId),
    ),
    teleports: [relocationOutcome(state, fill.value)],
  };
}

function relocationOutcome(
  state: BattleState,
  {
    kind,
    actorId,
    sourceProcedureRef,
    destinationId,
    distanceFeet,
  }: FillOf<"teleportDestination">["value"],
): BattleTeleportOutcome {
  const riderId = rideOnMount(state, actorId)?.rider.combatantId;
  return {
    kind: "selfTeleport",
    actorId,
    ...(riderId === undefined ? {} : { riderId }),
    sourceProcedureRef,
    destination: { kind, destinationId, distanceFeet },
    spendsMovement: false,
    provokesOpportunityAttacks: false,
    transportsWornAndCarriedEquipment: true,
  };
}
