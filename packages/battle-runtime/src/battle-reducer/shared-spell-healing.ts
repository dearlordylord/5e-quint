// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SUMMONER_HEALING_LINK
//
// The Hit Points a summoned creature regains when its summoner does
// (ASSUMPTIONS.md A214).
// RAW: .references/srd-5.2.1/spells.md, "Find Steed", Life Bond: "When you
// regain Hit Points from a level 1+ spell, the steed regains the same number of
// Hit Points if you're within 5 feet of it."
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { Hp, movementFeet, type MovementFeet } from "@dnd/shared/types";

import type {
  BattleActDiscoveryCandidate,
  BattleCreatureState,
  BattleCreatureSummoning,
  BattleFill,
  BattleLinkedEffectSeparationFactsHole,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import { combatantsOnBattlefield } from "./away-from-battlefield.ts";
import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import { factAnswersRequest } from "./chosen-target-fact.ts";
import { applyHpHealing } from "./damage-apply.ts";
import { rideOf, subjectIsInProgress } from "./mounted-combat.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";

type HealingLink = {
  readonly summoner: BattleCreatureState;
  readonly creature: BattleCreatureState;
  readonly summoning: BattleCreatureSummoning;
  readonly rangeFeet: MovementFeet;
};

/** The creature that shares what spells restore to this one, if there is any. */
function healingLinkOf(
  battle: Pick<BattleState, "combatants">,
  summonerId: CombatantId,
): HealingLink | undefined {
  const onBattlefield = combatantsOnBattlefield(battle);
  const summoner = onBattlefield.find(
    ({ combatantId }) => combatantId === summonerId,
  );
  if (summoner === undefined) return undefined;
  for (const creature of onBattlefield) {
    const { origin, summoning } = creature;
    const rangeFeet =
      origin.kind === "statBlock"
        ? origin.mechanics.summonerHealingLinkRangeFeet
        : undefined;
    if (summoning?.summonerId === summonerId && rangeFeet !== undefined)
      return { summoner, creature, summoning, rangeFeet };
  }
  return undefined;
}

/**
 * The creature with what a spell just restored to it kept for the one that
 * shares it: only Hit Points up to its maximum ("you regain 6 Hit Points, not
 * 8", playing-the-game.md, "Healing"). No cantrip restores Hit Points.
 */
export function creatureWithSpellHitPointsToShare(
  battle: CombatantConditionsBattle,
  before: BattleCreatureState,
  healed: BattleCreatureState,
): BattleCreatureState {
  const regained = Number(healed.hp) - Number(before.hp);
  return regained > 0 && healingLinkOf(battle, healed.combatantId) !== undefined
    ? {
        ...healed,
        spellHitPointsToShare: Hp(
          regained + Number(before.spellHitPointsToShare ?? 0),
        ),
      }
    : healed;
}

/** The shares that wait for the table to say how far apart the two are. */
function owedShares(
  state: BattleState,
): readonly (HealingLink & { readonly hitPoints: number })[] {
  return [...state.combatants.values()].flatMap(
    ({ combatantId, spellHitPointsToShare }) => {
      const link =
        spellHitPointsToShare === undefined
          ? undefined
          : healingLinkOf(state, combatantId);
      return link === undefined
        ? []
        : [{ ...link, hitPoints: Number(spellHitPointsToShare) }];
    },
  );
}

function battleWithShareSettled(
  state: BattleState,
  summonerId: CombatantId,
): BattleState {
  const summoner = state.combatants.get(summonerId);
  if (summoner?.spellHitPointsToShare === undefined) return state;
  const { spellHitPointsToShare: _settled, ...settled } = summoner;
  return battleWithCreature(state, settled);
}

function battleWithShareGiven(
  state: BattleState,
  { summoner, creature, hitPoints }: ReturnType<typeof owedShares>[number],
): BattleState {
  return battleWithShareSettled(
    battleWithCreature(state, applyHpHealing(state, creature, hitPoints)),
    summoner.combatantId,
  );
}

/**
 * The battle once an act is over, asking the table only what it must: a rider
 * is with its mount, and a creature that can regain nothing needs no answer.
 */
export function battleWithSharesUpToDate(state: BattleState): BattleState {
  return [...state.combatants.values()]
    .filter(({ spellHitPointsToShare }) => spellHitPointsToShare !== undefined)
    .reduce((battle, { combatantId }) => {
      const share = owedShares(battle).find(
        ({ summoner }) => summoner.combatantId === combatantId,
      );
      if (
        share === undefined ||
        applyHpHealing(battle, share.creature, share.hitPoints) ===
          share.creature
      )
        return battleWithShareSettled(battle, combatantId);
      return rideOf(battle, combatantId)?.mount.combatantId ===
        share.creature.combatantId
        ? battleWithShareGiven(battle, share)
        : battle;
    }, state);
}

export type SharedHealingSubject = Extract<
  BattleSubject,
  { readonly command: "shareRegainedHitPoints" }
>;

export function isSharedHealingSubject(
  subject: BattleSubject,
): subject is SharedHealingSubject {
  return (
    subject.tag === "runtimeCommand" &&
    subject.command === "shareRegainedHitPoints"
  );
}

function sharesDueNow(state: BattleState): ReturnType<typeof owedShares> {
  return subjectIsInProgress(state) ? [] : owedShares(state);
}

/** Why a share that is due keeps this subject back, or null. */
export function sharedHealingSubjectIssue(
  state: BattleState,
  subject: BattleSubject,
): string | null {
  return isSharedHealingSubject(subject) || sharesDueNow(state).length === 0
    ? null
    : "The table must first say whether a summoned creature shares the Hit Points its summoner regained.";
}

function distanceHole({
  summoner,
  creature,
  summoning,
  rangeFeet,
}: HealingLink): BattleLinkedEffectSeparationFactsHole {
  const key = `battle:shared-healing:${JSON.stringify([
    summoner.combatantId,
    creature.combatantId,
  ])}`;
  return {
    kind: "targetSpatialFacts",
    holeId: holeId(key),
    holeInstanceKey: holeInstanceKey(key),
    label: `How far the creature is from its summoner: within ${rangeFeet} feet it regains as many Hit Points`,
    requiresTableSpatialFact: true,
    linkedEffectSeparation: {
      kind: "linkedEffectCreaturesDistance",
      casterId: summoner.combatantId,
      targetId: creature.combatantId,
      sourceProcedureRef: summoning.sourceProcedureRef,
      maxDistanceFeet: rangeFeet,
    },
  };
}

/** The shares that are due, whoever's turn it is. */
export function sharedHealingActs(
  state: BattleState,
): readonly BattleActDiscoveryCandidate[] {
  return sharesDueNow(state).map((share) => ({
    subject: {
      tag: "runtimeCommand",
      actorId: share.creature.combatantId,
      command: "shareRegainedHitPoints",
    },
    initialHoles: [distanceHole(share)],
  }));
}

/** How far apart the table says the two are, or undefined for other fills. */
function reportedDistanceFeet(
  hole: BattleLinkedEffectSeparationFactsHole,
  [fill, ...extraFills]: readonly BattleFill[],
): MovementFeet | undefined {
  if (
    extraFills.length > 0 ||
    fill?.kind !== "targetSpatialFacts" ||
    fill.holeId !== hole.holeId ||
    fill.spatialFacts.length !== 1
  )
    return undefined;
  const { maxDistanceFeet: _limit, ...asked } = hole.linkedEffectSeparation;
  return fill.spatialFacts.flatMap((fact) =>
    factAnswersRequest(fact, asked) ? [movementFeet(fact.distanceFeet)] : [],
  )[0];
}

export function resolveSharedHealing({
  state,
  subject,
  fills,
}: {
  readonly state: BattleState;
  readonly subject: SharedHealingSubject;
  readonly fills: readonly BattleFill[];
}): BattleResolutionResult {
  const share = sharesDueNow(state).find(
    ({ creature }) => creature.combatantId === subject.actorId,
  );
  if (share === undefined)
    return invalidResult(
      state,
      "staleSubject",
      "The creature has no regained Hit Points to share.",
    );
  const hole = distanceHole(share);
  if (fills.length === 0) return needsHolesResult(state, subject, [hole]);
  const distanceFeet = reportedDistanceFeet(hole, fills);
  if (distanceFeet === undefined)
    return invalidResult(
      state,
      "invalidFill",
      "Sharing Hit Points takes only the distance between the creature and its summoner.",
    );
  return resolvedResult(
    distanceFeet <= share.rangeFeet
      ? battleWithShareGiven(state, share)
      : battleWithShareSettled(state, share.summoner.combatantId),
  );
}
