// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.MARKED_SECONDARY_DAMAGE
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.marked-secondary-damage
import { invalidResult } from "./result-helpers.ts";
import { allocateBattleEffectExecutionRefForCreature } from "../effect-execution-ref.ts";
import { factAnswersRequest } from "./chosen-target-fact.ts";
import { damageTakenReactionRequestsField } from "./damage-taken-reaction-requests.ts";
import { reactionSpellTargetFactsForAfterDamage } from "./reaction-triggered-spells.ts";
// SRD 5.2.1 classes.md:6833–6835; spells.md:3231–3244; rules-glossary.md:553.
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";
import {
  damageAmount as canonicalDamageAmount,
  movementFeet,
} from "@dnd/shared/types";
import {
  validateRolledDiceFillForDiceExpr,
  type BattleAfterDamageEvent,
  type BattleDamageResult,
  type BattleResolutionResult,
  type BattleCreatureState,
  type CharacterBattleCreatureState,
  type BattleFill,
  type BattleHoleId,
  type BattleOrdinaryHole,
  type BattleState,
  type BattleSecondaryDamageTargetRequest,
  type BattleTargetSpatialFact,
  type SpellMarkedDamageRider,
} from "../battle-state-execution.ts";
import {
  battleEffectExecutionRefBelongsToScope,
  type BattleProcedureExecutionRef,
  type CombatantId,
} from "../identity.ts";
import { battleResubmittedFillKeepsAcceptedFill } from "./battle-fill-equality.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import {
  type AttackDamageApplication,
  attackHitPointDamageApplication,
  finishAttackDamageApplication,
  concentrationSavingThrowHole,
  damageLifecycleConcentrationSavingThrowHoles,
  damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles,
  resolveSaveGatedConditionDamageRepeatSave,
} from "./damage-apply.ts";
import type { AnsweredHitPointDamageApplication } from "./damage-lifecycle-answers.ts";
import {
  damageDispositionFillsValidation,
  zeroHitPointReplacementDispositionHole,
} from "./attack-damage-apply.ts";
import {
  damageRollAdjustmentRefusal,
  type DamageRollAdjustmentInvalid,
  applyAvailableSourceDamageRollPenalty,
  applyAvailableSpellDamageReduction,
  damageTakenByTarget,
} from "./damage-helpers.ts";
import {
  resolveDamageRelationshipApplication,
  damageRelationshipFillBelongsToEvent,
  isDamageRelationshipAnswer,
  type DamageRelationshipApplicationInput,
} from "./damage-relationship-decisions.ts";
import { optionalProperty } from "../optional-property.ts";
import { saveGatedConditionDamageOccurrenceKeyForHoleTarget } from "./staged-condition-repeat-save.ts";
import {
  currentActorId,
  zeroHpLifecycleIsTerminal,
} from "./creature-state-leaves.ts";
import { combatantsReachableBy } from "./enclosing-barrier.ts";
import type {
  BattleObserverSenses,
  ObserverSightSpatialFacts,
} from "./observer-sight.ts";
import {
  creatureChoiceSight,
  creatureChoiceSightIssue,
  targetSightIssueMessage,
  targetSightRequest,
} from "./visible-creature-choice.ts";

type MarkedSecondaryDamageOffer = {
  readonly owner: BattleCreatureState;
  readonly originalTargetId: CombatantId;
  readonly featureRef: BattleProcedureExecutionRef;
  readonly mark: SpellMarkedDamageRider;
  readonly rangeFeet: 30;
  readonly turn: {
    readonly actorId: CombatantId;
    readonly round: BattleState["initiative"]["round"];
  };
};

function markedSecondaryDamageOffer(input: {
  readonly state: BattleState;
  readonly damageSourceId: CombatantId;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
}): MarkedSecondaryDamageOffer | undefined {
  const owner = input.state.combatants.get(input.damageSourceId);
  if (
    !isCharacterBattleCreatureState(owner) ||
    input.damageAmount <= 0 ||
    zeroHpLifecycleIsTerminal(input.target)
  )
    return undefined;
  return markedSecondaryDamageOfferForOwner(input, owner);
}

function markedSecondaryDamageOfferForOwner(
  input: { readonly state: BattleState; readonly target: BattleCreatureState },
  owner: CharacterBattleCreatureState,
): MarkedSecondaryDamageOffer | undefined {
  for (const { procedureRef, procedure } of owner.origin.execution
    .procedureBindings) {
    if (
      procedure.kind !== "unitSupportProfile" ||
      procedure.source.kind !== "intrinsic"
    )
      continue;
    const feature = markedSecondaryDamageFeature(procedure);
    if (
      feature === undefined ||
      input.state.currentTurnResources.markedDamageSecondaryTargetUses?.includes(
        procedureRef,
      )
    )
      continue;
    const mark = markedDamageRiderForTarget({
      owner,
      targetId: input.target.combatantId,
      feature,
    });
    if (mark !== undefined)
      return {
        owner,
        originalTargetId: input.target.combatantId,
        featureRef: procedureRef,
        rangeFeet: feature.secondaryRangeFeet,
        turn: {
          actorId: currentActorId(input.state),
          round: input.state.initiative.round,
        },
        mark,
      };
  }
  return undefined;
}

function markedSecondaryDamageFeature(
  procedure:
    | CharacterBattleCreatureState["origin"]["execution"]["procedureBindings"][number]["procedure"]
    | undefined,
) {
  return procedure?.kind === "unitSupportProfile" &&
    typeof procedure.execution === "object" &&
    procedure.execution.kind === "markedDamageSecondaryTarget"
    ? procedure.execution
    : undefined;
}

function markedDamageRiderForTarget(input: {
  readonly owner: CharacterBattleCreatureState;
  readonly targetId: CombatantId;
  readonly feature: NonNullable<
    ReturnType<typeof markedSecondaryDamageFeature>
  >;
}): SpellMarkedDamageRider | undefined {
  const { owner, targetId, feature } = input;
  return owner.activeEffects.find(
    (effect): effect is SpellMarkedDamageRider =>
      effect.kind === "spellMarkedDamageRider" &&
      effect.sourceCombatantId === owner.combatantId &&
      effect.targetCombatantId === targetId &&
      feature.markSpellProcedureRefs.includes(effect.sourceProcedureRef),
  );
}

const MARKED_DAMAGE_HOLE_PREFIX = "battle:marked-secondary-damage:";

export function belongsToMarkedSecondaryDamage(input: {
  readonly holeId: BattleHoleId;
}): boolean {
  return input.holeId.startsWith(MARKED_DAMAGE_HOLE_PREFIX);
}

type MarkedDamageKeyFacts = Pick<
  MarkedSecondaryDamageOffer,
  "turn" | "featureRef" | "originalTargetId"
> & {
  readonly mark: Pick<SpellMarkedDamageRider, "effectRef">;
};
function secondaryHoleKey(
  offer: MarkedDamageKeyFacts,
  occurrence: BattleHoleId,
  step: "decision" | "target" | "damage",
  targetId?: CombatantId,
) {
  const key =
    MARKED_DAMAGE_HOLE_PREFIX +
    JSON.stringify([
      occurrence,
      offer.turn.actorId,
      offer.turn.round,
      offer.featureRef,
      offer.mark.effectRef,
      offer.originalTargetId,
      step,
      targetId ?? null,
    ]);
  return { holeId: holeId(key), holeInstanceKey: holeInstanceKey(key) };
}

type AcceptedMarkedDamageFills = readonly [
  Extract<BattleFill, { kind: "unitFeatureDecision" }>,
  Extract<BattleFill, { kind: "targetChoice" }>,
  Extract<BattleFill, { kind: "rolledDice" }>,
];

type MarkedSecondaryDamageSelection =
  | { readonly tag: "pass" }
  | {
      readonly tag: "needsHoles";
      readonly holes: readonly [BattleOrdinaryHole, ...BattleOrdinaryHole[]];
    }
  | { readonly tag: "invalid"; readonly message: string }
  | {
      readonly tag: "damage";
      readonly featureRef: BattleProcedureExecutionRef;
      readonly ownerId: CombatantId;
      readonly target: BattleCreatureState;
      readonly accepted: AcceptedMarkedDamageFills;
      readonly damageRollId: BattleHoleId;
      readonly lifecycleFills: readonly BattleFill[];
      readonly reactionSpellTargetFacts: BattleAfterDamageEvent["reactionSpellTargetFacts"];
      readonly damageByType: ReadonlyMap<
        SpellMarkedDamageRider["damage"]["damageType"],
        number
      >;
    };

function selectMarkedSecondaryDamage(input: {
  readonly stateAfterPrimary: BattleState;
  readonly offer: MarkedSecondaryDamageOffer;
  readonly occurrence: BattleHoleId;
  readonly fills: readonly BattleFill[];
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): MarkedSecondaryDamageSelection {
  const { offer, occurrence, stateAfterPrimary: state, fills } = input;
  const { battleObserverSenses } = input;
  const choices = combatantsReachableBy(state, offer.owner.combatantId)
    .filter(
      (candidate) =>
        candidate.combatantId !== offer.originalTargetId &&
        !zeroHpLifecycleIsTerminal(candidate) &&
        creatureChoiceSight({
          state,
          observerId: offer.owner.combatantId,
          targetId: candidate.combatantId,
          battleObserverSenses,
        }).tag !== "cannotSee",
    )
    .map((candidate) => candidate.combatantId);
  if (choices.length === 0)
    return fills.length === 0
      ? { tag: "pass" }
      : {
          tag: "invalid",
          message: "Secondary damage has no eligible creature.",
        };
  const decision = {
    ...secondaryHoleKey(offer, occurrence, "decision"),
    kind: "unitFeatureDecision",
    choices: ["use", "decline"],
    label: "Deal the mark’s extra damage to another creature?",
  } as const satisfies BattleOrdinaryHole;
  const [answer, ...remaining] = fills;
  if (answer === undefined) return { tag: "needsHoles", holes: [decision] };
  if (!matchesMarkedDamageDecision(answer, decision.holeId))
    return {
      tag: "invalid",
      message: "Answer the current marked damage decision.",
    };
  if (answer.value === "decline")
    return fills.length === 1
      ? { tag: "pass" }
      : {
          tag: "invalid",
          message: "Declining secondary damage takes no further fills.",
        };
  return selectMarkedSecondaryTarget({
    state,
    offer,
    occurrence,
    choices,
    answer,
    fills: remaining,
    battleObserverSenses,
  });
}

function matchesMarkedDamageDecision(
  answer: BattleFill,
  expectedHoleId: BattleHoleId,
): answer is AcceptedMarkedDamageFills[0] {
  return (
    answer.kind === "unitFeatureDecision" &&
    answer.holeId === expectedHoleId &&
    (answer.value === "use" || answer.value === "decline")
  );
}

function selectMarkedSecondaryTarget(input: {
  readonly state: BattleState;
  readonly offer: MarkedSecondaryDamageOffer;
  readonly occurrence: BattleHoleId;
  readonly choices: readonly CombatantId[];
  readonly answer: AcceptedMarkedDamageFills[0];
  readonly fills: readonly BattleFill[];
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): MarkedSecondaryDamageSelection {
  const { state, offer, occurrence, choices, answer, fills } = input;
  const { battleObserverSenses } = input;
  const [selected, ...remaining] = fills;
  const targetHole = {
    ...secondaryHoleKey(offer, occurrence, "target"),
    kind: "targetChoice",
    label: "Choose a visible creature within range of the marked creature",
    procedureRef: offer.featureRef,
    choices,
    acceptsDecline: true,
    requiresTableSpatialFact: true,
    targetSightRequest: targetSightRequest({
      kind: "actorSeesTarget",
      state,
      actorId: offer.owner.combatantId,
      targetIds: choices,
      battleObserverSenses,
    }),
    visibleSecondaryDamageTargetRequest: secondaryDamageTargetRequest({
      ...offer,
      ownerId: offer.owner.combatantId,
    }),
    ...damageTakenReactionRequestsField(state, {
      damageSourceId: offer.owner.combatantId,
      damagedIds: choices,
      distanceIsAsked: false,
    }),
  } as const satisfies BattleOrdinaryHole;
  if (selected === undefined) return { tag: "needsHoles", holes: [targetHole] };
  if (findsNoSecondaryTarget(fills, targetHole.holeId)) return { tag: "pass" };
  if (
    selected.kind !== "targetChoice" ||
    selected.holeId !== targetHole.holeId ||
    !choices.includes(selected.value) ||
    selected.relationshipFacts !== undefined
  )
    return {
      tag: "invalid",
      message:
        "Choose a different visible creature for this damage occurrence.",
    };
  const placed = markedSecondaryTargetPlacement({
    state,
    offer,
    selected,
    battleObserverSenses,
  });
  if (placed.tag === "invalid") return placed;
  return selectMarkedSecondaryRoll({
    offer,
    occurrence,
    target: placed.target,
    answer,
    selected,
    reactionSpellTargetFacts: placed.reactionSpellTargetFacts,
    fills: remaining,
  });
}

/** Whether the table says that nobody can be the target, which ends the use unspent. */
function findsNoSecondaryTarget(
  [selected, ...remaining]: readonly BattleFill[],
  targetHoleId: BattleHoleId,
): boolean {
  return (
    selected?.kind === "unitFeatureDecision" &&
    selected.holeId === targetHoleId &&
    selected.value === "decline" &&
    remaining.length === 0
  );
}

/** The chosen creature, when the table places it within range and the Hunter sees it. */
function markedSecondaryTargetPlacement(input: {
  readonly state: BattleState;
  readonly offer: MarkedSecondaryDamageOffer;
  readonly selected: AcceptedMarkedDamageFills[1];
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}):
  | {
      readonly tag: "placed";
      readonly target: BattleCreatureState;
      readonly reactionSpellTargetFacts: BattleAfterDamageEvent["reactionSpellTargetFacts"];
    }
  | { readonly tag: "invalid"; readonly message: string } {
  const { state, offer, selected, battleObserverSenses } = input;
  const facts = markedSecondaryTargetFacts(offer, selected);
  const target = state.combatants.get(selected.value);
  if (target === undefined || facts === undefined)
    return {
      tag: "invalid",
      message:
        "Secondary damage requires the Hunter’s sight and the distance from the marked creature to the chosen creature.",
    };
  const { sightFacts, reactionSpellTargetFacts } = facts;
  const sightIssue = creatureChoiceSightIssue({
    state,
    observerId: offer.owner.combatantId,
    targetId: selected.value,
    battleObserverSenses,
    sightFacts,
  });
  return sightIssue === null
    ? { tag: "placed", target, reactionSpellTargetFacts }
    : { tag: "invalid", message: targetSightIssueMessage(sightIssue) };
}

/** The target's sight facts and Reaction facts, when it is placed within range. */
function markedSecondaryTargetFacts(
  offer: MarkedSecondaryDamageOffer,
  selected: AcceptedMarkedDamageFills[1],
):
  | {
      readonly sightFacts: ObserverSightSpatialFacts | undefined;
      readonly reactionSpellTargetFacts: BattleAfterDamageEvent["reactionSpellTargetFacts"];
    }
  | undefined {
  const secondaryFacts = selected.spatialFacts ?? [];
  const [fact, duplicate] = secondaryFacts.filter(
    (candidate) => candidate.kind === "visibleSecondaryDamageTarget",
  );
  const reactionSpellTargetFacts = reactionSpellTargetFactsForAfterDamage({
    facts: secondaryFacts,
    damagedId: selected.value,
    damageSourceId: offer.owner.combatantId,
  });
  if (
    duplicate !== undefined ||
    secondaryFacts.length !== 1 + reactionSpellTargetFacts.length ||
    fact === undefined ||
    !answersSecondaryDamageTarget(
      fact,
      secondaryDamageTargetRequest({
        ...offer,
        ownerId: offer.owner.combatantId,
      }),
      selected.value,
    )
  )
    return undefined;
  return { sightFacts: fact.sightFacts, reactionSpellTargetFacts };
}

type SecondaryDamageTargetFact = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "visibleSecondaryDamageTarget" }
>;

/** What the table is asked about the second creature. */
function secondaryDamageTargetRequest(input: {
  readonly ownerId: CombatantId;
  readonly originalTargetId: CombatantId;
  readonly featureRef: BattleProcedureExecutionRef;
  readonly rangeFeet: number;
}): BattleSecondaryDamageTargetRequest {
  return {
    kind: "visibleSecondaryDamageTarget",
    observerId: input.ownerId,
    originalTargetId: input.originalTargetId,
    sourceProcedureRef: input.featureRef,
    rangeFromOriginalTargetFeet: movementFeet(input.rangeFeet),
  };
}

/** Whether the table's fact answers the request and places this creature in range. */
function answersSecondaryDamageTarget(
  fact: SecondaryDamageTargetFact,
  request: BattleSecondaryDamageTargetRequest,
  targetId: CombatantId,
): boolean {
  const { rangeFromOriginalTargetFeet, ...asked } = request;
  return (
    factAnswersRequest(fact, asked) &&
    fact.targetId === targetId &&
    fact.distanceFromOriginalTargetFeet <= rangeFromOriginalTargetFeet
  );
}

function selectMarkedSecondaryRoll(input: {
  readonly offer: MarkedSecondaryDamageOffer;
  readonly occurrence: BattleHoleId;
  readonly target: BattleCreatureState;
  readonly answer: AcceptedMarkedDamageFills[0];
  readonly selected: AcceptedMarkedDamageFills[1];
  readonly reactionSpellTargetFacts: BattleAfterDamageEvent["reactionSpellTargetFacts"];
  readonly fills: readonly BattleFill[];
}): MarkedSecondaryDamageSelection {
  const {
    offer,
    occurrence,
    target,
    answer,
    selected,
    reactionSpellTargetFacts,
    fills,
  } = input;
  const [roll, ...lifecycleFills] = fills;
  const { expr, damageType } = offer.mark.damage;
  const damageHole = {
    ...secondaryHoleKey(offer, occurrence, "damage", selected.value),
    kind: "rolledDice",
    label: `Marked creature secondary damage (${expr.dice}d${expr.dieSize} ${damageType})`,
  } as const satisfies BattleOrdinaryHole;
  if (roll === undefined) return { tag: "needsHoles", holes: [damageHole] };
  if (
    roll.kind !== "rolledDice" ||
    roll.holeId !== damageHole.holeId ||
    roll.weaponDamageDiceRollChoice !== undefined
  )
    return {
      tag: "invalid",
      message: "Roll only the mark’s extra damage for this creature.",
    };
  const issue = validateRolledDiceFillForDiceExpr(roll, expr);
  return issue === null
    ? {
        tag: "damage",
        featureRef: offer.featureRef,
        ownerId: offer.owner.combatantId,
        target,
        accepted: [answer, selected, roll],
        damageRollId: damageHole.holeId,
        lifecycleFills,
        reactionSpellTargetFacts,
        damageByType: new Map([[damageType, rolledDiceTotal(roll.value)]]),
      }
    : { tag: "invalid", message: issue };
}

type AttributedDamageResult =
  | {
      readonly tag: "settled";
      readonly state: BattleState;
      readonly consumed: number;
      readonly consumedRelationships?: readonly BattleFill[];
      readonly secondaryDamageEvent?: BattleAfterDamageEvent;
      readonly damageResult?: BattleDamageResult;
      readonly deferredMarkedSecondary?: BattleDeferredMarkedSecondaryDamage;
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: readonly [BattleOrdinaryHole, ...BattleOrdinaryHole[]];
    }
  | { readonly tag: "invalid"; readonly message: string };

type PrimaryDamage = AnsweredHitPointDamageApplication & {
  readonly damageSourceId: CombatantId;
};

export type BattleDeferredMarkedSecondaryDamage = Pick<
  SecondaryHit,
  "featureRef" | "ownerId" | "accepted" | "lifecycleFills"
> & {
  readonly originalTargetId: CombatantId;
  readonly markProcedureRef: BattleProcedureExecutionRef;
  readonly markEffectRef: SpellMarkedDamageRider["effectRef"];
  readonly occurrence: BattleHoleId;
  readonly spatialFacts: NonNullable<PrimaryDamage["spatialFacts"]>;
};

export function deferredMarkedDamageAnswerOffset(
  work: BattleDeferredMarkedSecondaryDamage,
  fills: readonly BattleFill[],
): number | null {
  const start = fills.findIndex(
    (fill) => fill.holeId === work.accepted[0].holeId,
  );
  if (start < 0) return null;
  return work.accepted.every((accepted, index) => {
    const submitted = fills[start + index];
    return (
      submitted !== undefined &&
      battleResubmittedFillKeepsAcceptedFill(accepted, submitted)
    );
  })
    ? start + work.accepted.length
    : null;
}

/** An answer that the damage itself asks for, and not a mark's extra damage. */
export function isPrimaryDamageRelationshipAnswer(fill: BattleFill): boolean {
  return (
    !belongsToMarkedSecondaryDamage(fill) && isDamageRelationshipAnswer(fill)
  );
}

// Hosts replay from their original state until all damage consequences have been answered.
export function settleAttributedCreatureDamage(
  primary: PrimaryDamage,
  occurrence:
    | BattleHoleId
    | { readonly kind: "attackDamage"; readonly damageRollId: BattleHoleId },
  fills: readonly BattleFill[],
  battleObserverSenses: BattleObserverSenses | undefined,
  timing: "immediate" | "afterPrimaryReaction" = "immediate",
  scope?: DamageRelationshipApplicationInput["scope"],
): AttributedDamageResult {
  const offer = markedSecondaryDamageOffer(primary);
  const prepared =
    offer === undefined
      ? {
          primary,
          occurrence:
            typeof occurrence === "string"
              ? occurrence
              : occurrence.damageRollId,
        }
      : prepareMarkedDamageOccurrence(primary, offer.owner, occurrence);
  const event =
    typeof occurrence === "string" ? occurrence : occurrence.damageRollId;
  const related = resolveDamageRelationshipApplication({
    application: prepared.primary,
    damageEventHoleId: event,
    fills,
    ...optionalProperty("scope", scope),
  });
  if (related.tag !== "ok") return related;
  const { state, damageResult, consumedFills: consumedRelationships } = related;
  if (offer === undefined)
    return {
      tag: "settled",
      state,
      consumed: 0,
      consumedRelationships,
      damageResult,
    };
  return settleMarkedDamageConsequence({
    state,
    damageResult,
    offer,
    occurrence: prepared.occurrence,
    fills,
    timing,
    spatialFacts: primary.spatialFacts ?? [],
    consumedRelationships,
    battleObserverSenses,
  });
}

function settleMarkedDamageConsequence(input: {
  readonly state: BattleState;
  readonly damageResult: BattleDamageResult;
  readonly offer: MarkedSecondaryDamageOffer;
  readonly occurrence: BattleHoleId;
  readonly fills: readonly BattleFill[];
  readonly timing: "immediate" | "afterPrimaryReaction";
  readonly spatialFacts: NonNullable<PrimaryDamage["spatialFacts"]>;
  readonly consumedRelationships: readonly BattleFill[];
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): AttributedDamageResult {
  const {
    state,
    damageResult,
    offer,
    occurrence,
    fills,
    timing,
    spatialFacts,
    consumedRelationships,
  } = input;
  const markedFills = fills.filter(belongsToMarkedSecondaryDamage);
  const selection = selectMarkedSecondaryDamage({
    stateAfterPrimary: state,
    offer,
    occurrence: occurrence,
    fills: markedFills,
    battleObserverSenses: input.battleObserverSenses,
  });
  if (selection.tag === "pass")
    return {
      tag: "settled",
      state,
      consumed: markedFills.length,
      consumedRelationships,
      damageResult,
    };
  if (selection.tag !== "damage") return selection;
  if (timing === "afterPrimaryReaction") {
    return {
      tag: "settled",
      state,
      consumed: markedFills.length,
      consumedRelationships,
      damageResult,
      deferredMarkedSecondary: {
        featureRef: selection.featureRef,
        ownerId: selection.ownerId,
        accepted: selection.accepted,
        lifecycleFills: selection.lifecycleFills,
        originalTargetId: offer.originalTargetId,
        markProcedureRef: offer.mark.sourceProcedureRef,
        markEffectRef: offer.mark.effectRef,
        occurrence: occurrence,
        spatialFacts,
      },
    };
  }
  const secondary = settleMarkedSecondaryHit(state, selection, spatialFacts);
  return secondary.tag === "settled"
    ? {
        ...secondary,
        consumed: markedFills.length,
        consumedRelationships,
        damageResult,
      }
    : secondary;
}

function prepareMarkedDamageOccurrence(
  primary: PrimaryDamage,
  owner: BattleCreatureState,
  occurrence: Parameters<typeof settleAttributedCreatureDamage>[1],
) {
  if (typeof occurrence === "string") return { primary, occurrence };
  const { damageRollId } = occurrence;
  const allocation = allocateBattleEffectExecutionRefForCreature({ owner });
  return {
    occurrence: holeId(JSON.stringify([damageRollId, allocation.effectRef])),
    primary: {
      ...primary,
      state: {
        ...primary.state,
        combatants: new Map(primary.state.combatants).set(
          owner.combatantId,
          allocation.owner,
        ),
      },
      target:
        primary.target.combatantId === owner.combatantId
          ? allocation.owner
          : primary.target,
    },
  };
}

export type SettleAttackDamage = (
  damage: AttackDamageApplication,
  rollId: BattleHoleId,
) => AttributedDamageResult;

export function withMarkedAttackDamage<
  Input extends {
    readonly state: BattleState;
    readonly fills: readonly BattleFill[];
    readonly battleObserverSenses?: BattleObserverSenses | undefined;
  },
>(
  input: Input,
  resolve: (input: Input, settle: SettleAttackDamage) => BattleResolutionResult,
): BattleResolutionResult {
  const featureFills = input.fills.filter(belongsToMarkedSecondaryDamage);
  const relatedFills = input.fills.filter(isPrimaryDamageRelationshipAnswer);
  const consumedRelationships = new Set<BattleFill>();
  const relationshipEvents = new Set<BattleHoleId>();
  let reachedDamage = false;
  const primary =
    featureFills.length === 0
      ? input
      : {
          ...input,
          fills: input.fills.filter(
            (fill) => !belongsToMarkedSecondaryDamage(fill),
          ),
        };
  const result = resolve(primary, (damage, rollId) => {
    reachedDamage = true;
    relationshipEvents.add(rollId);
    const settled = settleAttributedAttackDamage(
      damage,
      rollId,
      [...featureFills, ...relatedFills],
      input.battleObserverSenses,
    );
    if (settled.tag === "settled")
      for (const fill of settled.consumedRelationships ?? [])
        consumedRelationships.add(fill);
    return settled;
  });
  if (
    result.tag === "resolved" &&
    relatedFills.some(
      (fill) =>
        [...relationshipEvents].some((event) =>
          damageRelationshipFillBelongsToEvent(fill, event),
        ) && !consumedRelationships.has(fill),
    )
  )
    return invalidResult(
      input.state,
      "invalidFill",
      "Damage relationship answers require their completed damage occurrence.",
    );
  return featureFills.length > 0 && !reachedDamage
    ? invalidResult(
        input.state,
        "invalidFill",
        "Marked damage answers require a settled damage occurrence on a creature.",
      )
    : result;
}

export function settleAttributedAttackDamage(
  input: AttackDamageApplication,
  damageRollId: BattleHoleId,
  fills: readonly BattleFill[],
  battleObserverSenses: BattleObserverSenses | undefined,
): AttributedDamageResult {
  const damage = attackHitPointDamageApplication(input);
  if (damage === undefined)
    return {
      tag: "invalid",
      message: "The damaged attack target has left the Battle.",
    };
  const applied = settleAttributedCreatureDamage(
    damage,
    { kind: "attackDamage", damageRollId },
    fills,
    battleObserverSenses,
    "afterPrimaryReaction",
  );
  if (applied.tag !== "settled") return applied;
  if (applied.consumed !== fills.filter(belongsToMarkedSecondaryDamage).length)
    return invalidLifecycleAnswer();
  return {
    ...applied,
    state: finishAttackDamageApplication(input, applied.state),
  };
}

type SecondaryHit = Extract<
  MarkedSecondaryDamageSelection,
  { readonly tag: "damage" }
>;

export function markedSecondaryWorkMatchesOwner(
  state: BattleState,
  work: BattleDeferredMarkedSecondaryDamage,
): boolean {
  const owner = state.combatants.get(work.ownerId);
  if (
    !isCharacterBattleCreatureState(owner) ||
    work.originalTargetId === work.accepted[1].value
  )
    return false;
  const feature = markedSecondaryDamageFeature(
    owner.origin.execution.procedureBindings.find(
      ({ procedureRef }) => procedureRef === work.featureRef,
    )?.procedure,
  );
  return (
    feature !== undefined &&
    feature.markSpellProcedureRefs.includes(work.markProcedureRef) &&
    retainedMarkedOperationMatches(
      state,
      owner,
      work,
      feature.secondaryRangeFeet,
    )
  );
}

function retainedMarkedOperationMatches(
  state: BattleState,
  owner: CharacterBattleCreatureState,
  work: BattleDeferredMarkedSecondaryDamage,
  rangeFeet: number,
): boolean {
  return (
    battleEffectExecutionRefBelongsToScope(
      work.markEffectRef,
      owner.origin.execution.scopeRef,
    ) &&
    markedSecondaryCastDamage(owner, work) !== undefined &&
    retainedMarkedSelectionMatches(state, work, rangeFeet)
  );
}

function markedSecondaryCastDamage(
  owner: CharacterBattleCreatureState,
  work: BattleDeferredMarkedSecondaryDamage,
) {
  const cast = owner.origin.execution.procedureBindings.find(
    ({ procedureRef }) => procedureRef === work.markProcedureRef,
  )?.procedure;
  if (
    cast?.kind !== "spellInvocation" ||
    cast.execution.procedure !== "markedDamageRider" ||
    cast.execution.action !== "cast"
  )
    return undefined;
  const roll = work.accepted[2];
  if (
    validateRolledDiceFillForDiceExpr(roll, cast.execution.damage.expr) !== null
  )
    return undefined;
  return new Map([
    [cast.execution.damage.damageType, rolledDiceTotal(roll.value)],
  ]);
}

function retainedMarkedSelectionMatches(
  state: BattleState,
  work: BattleDeferredMarkedSecondaryDamage,
  rangeFeet: number,
): boolean {
  const [decision, selected, roll] = work.accepted;
  const facts: MarkedDamageKeyFacts = {
    turn: { actorId: currentActorId(state), round: state.initiative.round },
    featureRef: work.featureRef,
    originalTargetId: work.originalTargetId,
    mark: { effectRef: work.markEffectRef },
  };
  return (
    decision.value === "use" &&
    decision.holeId ===
      secondaryHoleKey(facts, work.occurrence, "decision").holeId &&
    selected.holeId ===
      secondaryHoleKey(facts, work.occurrence, "target").holeId &&
    roll.holeId ===
      secondaryHoleKey(facts, work.occurrence, "damage", selected.value)
        .holeId &&
    retainedMarkedSelectionFactMatches(work, rangeFeet)
  );
}

function retainedMarkedSelectionFactMatches(
  work: BattleDeferredMarkedSecondaryDamage,
  rangeFeet: number,
): boolean {
  const selected = work.accepted[1];
  const [fact, duplicate] = (selected.spatialFacts ?? []).filter(
    (candidate) => candidate.kind === "visibleSecondaryDamageTarget",
  );
  return (
    fact !== undefined &&
    duplicate === undefined &&
    answersSecondaryDamageTarget(
      fact,
      secondaryDamageTargetRequest({ ...work, rangeFeet }),
      selected.value,
    )
  );
}

export function settleDeferredMarkedSecondaryDamage(
  state: BattleState,
  work: BattleDeferredMarkedSecondaryDamage,
  fills: readonly BattleFill[],
) {
  if (!markedSecondaryWorkMatchesOwner(state, work))
    return invalidLifecycleAnswer();
  const selected = work.accepted[1];
  const target = state.combatants.get(selected.value);
  if (target === undefined || zeroHpLifecycleIsTerminal(target)) {
    return { tag: "skipped" as const };
  }
  const owner = state.combatants.get(work.ownerId);
  const damageByType = isCharacterBattleCreatureState(owner)
    ? markedSecondaryCastDamage(owner, work)
    : undefined;
  if (damageByType === undefined) return invalidLifecycleAnswer();
  return settleMarkedSecondaryHit(
    state,
    {
      ...work,
      target,
      tag: "damage",
      damageByType,
      damageRollId: work.accepted[2].holeId,
      reactionSpellTargetFacts: reactionSpellTargetFactsForAfterDamage({
        facts: selected.spatialFacts ?? [],
        damagedId: selected.value,
        damageSourceId: work.ownerId,
      }),
      lifecycleFills: fills,
    },
    work.spatialFacts,
  );
}

class SecondaryDamageAnswers {
  private index = 0;
  readonly #event: BattleHoleId;
  readonly #fills: readonly BattleFill[];
  constructor(event: BattleHoleId, fills: readonly BattleFill[]) {
    this.#event = event;
    this.#fills = fills;
  }

  read(
    hole: BattleOrdinaryHole,
  ):
    | { readonly tag: "answered"; readonly fill: BattleFill }
    | Exclude<AttributedDamageResult, { readonly tag: "settled" }> {
    const scope =
      MARKED_DAMAGE_HOLE_PREFIX +
      JSON.stringify([this.#event, hole.holeInstanceKey]);
    const emitted = {
      ...hole,
      holeId: holeId(scope),
      holeInstanceKey: holeInstanceKey(scope),
    };
    const answer = this.#fills[this.index];
    if (answer === undefined) return { tag: "needsHoles", holes: [emitted] };
    if (answer.kind !== hole.kind || answer.holeId !== emitted.holeId)
      return invalidLifecycleAnswer();
    this.index++;
    return { tag: "answered", fill: { ...answer, holeId: hole.holeId } };
  }

  get complete(): boolean {
    return this.index === this.#fills.length;
  }
}

function settleMarkedSecondaryHit(
  state: BattleState,
  hit: SecondaryHit,
  spatialFacts: NonNullable<PrimaryDamage["spatialFacts"]>,
):
  | Exclude<AttributedDamageResult, { readonly tag: "settled" }>
  | {
      readonly tag: "settled";
      readonly state: BattleState;
      readonly secondaryDamageEvent: BattleAfterDamageEvent;
    } {
  const answers = new SecondaryDamageAnswers(
    hit.damageRollId,
    hit.lifecycleFills,
  );
  const penalized = secondaryDamageRollAdjustment(answers, (roll) =>
    applyAvailableSourceDamageRollPenalty(
      state.combatants.get(hit.ownerId),
      hit.damageByType,
      hit.damageRollId,
      roll,
    ),
  );
  if (penalized.tag !== "ok") return penalized;
  const reduced = secondaryDamageRollAdjustment(answers, (roll) =>
    applyAvailableSpellDamageReduction(
      hit.target,
      penalized.damageByType,
      roll,
    ),
  );
  if (reduced.tag !== "ok") return reduced;
  const damage = damageTakenByTarget(
    state,
    reduced.target,
    reduced.damageByType,
  );
  const amount = canonicalDamageAmount(damage.damageAmount);
  const application = {
    state,
    target: reduced.target,
    damageAmount: amount,
    damageTypes: damage.damageTypes,
  };
  const repeat = readSecondaryDamageRepeatSaves(answers, hit, application);
  if (repeat.tag !== "ok") return repeat;
  const concentration = readSecondaryDamageConcentration(answers, application);
  if (concentration.tag !== "ok") return concentration;
  const { concentrationFills } = concentration;
  const disposition = readSecondaryDamageDisposition(answers, hit, application);
  if (disposition.tag !== "ok") return disposition;
  const { damageDisposition } = disposition;
  const direct = concentrationSavingThrowHole(state, reduced.target, amount);
  const relationship = readSecondaryDamageRelationship(
    answers,
    hit.damageRollId,
    {
      ...application,
      state: spendMarkedSecondaryDamage(state, hit.featureRef),
      damageSourceId: hit.ownerId,
      deathFailuresAtZeroHp: 1,
      damageDisposition,
      saveGatedConditionDamageRepeatSave: repeat.context,
      concentrationSavingThrow: concentrationFills.find(
        (fill) => fill.holeId === direct?.holeId,
      ),
      linkedDefenseResistanceDamageShareConcentrationSavingThrows:
        concentrationFills,
      spatialFacts,
    },
  );
  if (relationship.tag !== "ok") return relationship;
  if (!answers.complete) return invalidLifecycleAnswer();
  return {
    tag: "settled",
    secondaryDamageEvent: {
      damageSourceId: hit.ownerId,
      damagedId: hit.target.combatantId,
      damageAmount: amount,
      reactionSpellTargetFacts: hit.reactionSpellTargetFacts,
    },
    state: relationship.state,
  };
}

function spendMarkedSecondaryDamage(
  state: BattleState,
  featureRef: BattleProcedureExecutionRef,
): BattleState {
  const uses = state.currentTurnResources.markedDamageSecondaryTargetUses ?? [];
  return {
    ...state,
    currentTurnResources: {
      ...state.currentTurnResources,
      markedDamageSecondaryTargetUses: [featureRef, ...uses],
    },
  };
}

type SecondaryDamageApplication = Pick<PrimaryDamage, "state" | "target"> & {
  readonly damageAmount: BattleAfterDamageEvent["damageAmount"];
};

type PendingSecondaryDamage = Exclude<
  AttributedDamageResult,
  { readonly tag: "settled" }
>;

function readSecondaryDamageRepeatSaves(
  answers: SecondaryDamageAnswers,
  hit: SecondaryHit,
  application: SecondaryDamageApplication,
) {
  const damageOccurrenceKey =
    saveGatedConditionDamageOccurrenceKeyForHoleTarget({
      holeId: hit.damageRollId,
      targetId: hit.target.combatantId,
    });
  const repeatFills: Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[] = [];
  for (const hole of damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles(
    { ...application, damageOccurrenceKey },
  )) {
    const answer = answers.read(hole);
    if (answer.tag !== "answered") return answer;
    if (answer.fill.kind !== "savingThrowOutcome")
      return invalidLifecycleAnswer();
    repeatFills.push(answer.fill);
  }
  const repeat = resolveSaveGatedConditionDamageRepeatSave({
    ...application,
    damageOccurrenceKey,
    fills: repeatFills,
  });
  if (repeat.tag !== "ok")
    return repeat.tag === "invalid" ? repeat : invalidLifecycleAnswer();
  return repeat;
}

function readSecondaryDamageConcentration(
  answers: SecondaryDamageAnswers,
  application: SecondaryDamageApplication,
) {
  const concentrationFills: Extract<
    BattleFill,
    { readonly kind: "concentrationSavingThrow" }
  >[] = [];
  for (const hole of damageLifecycleConcentrationSavingThrowHoles(
    application,
  )) {
    const answer = answers.read(hole);
    if (answer.tag !== "answered") return answer;
    if (answer.fill.kind !== "concentrationSavingThrow")
      return invalidLifecycleAnswer();
    concentrationFills.push(answer.fill);
  }
  return { tag: "ok", concentrationFills } as const;
}

function readSecondaryDamageDisposition(
  answers: SecondaryDamageAnswers,
  hit: SecondaryHit,
  application: SecondaryDamageApplication,
):
  | PendingSecondaryDamage
  | {
      readonly tag: "ok";
      readonly damageDisposition: PrimaryDamage["damageDisposition"];
    } {
  const dispositionHole = zeroHitPointReplacementDispositionHole({
    ...application,
    damageSourceId: hit.ownerId,
  });
  let damageDisposition: PrimaryDamage["damageDisposition"];
  if (dispositionHole !== null) {
    const answer = answers.read(dispositionHole);
    if (answer.tag !== "answered") return answer;
    if (
      answer.fill.kind !== "attackDamageDisposition" ||
      damageDispositionFillsValidation({
        holes: [dispositionHole],
        fills: [answer.fill],
      }) !== null
    )
      return invalidLifecycleAnswer();
    damageDisposition = answer.fill.value;
  }
  return { tag: "ok", damageDisposition };
}

function readSecondaryDamageRelationship(
  answers: SecondaryDamageAnswers,
  event: BattleHoleId,
  application: PrimaryDamage,
):
  | PendingSecondaryDamage
  | { readonly tag: "ok"; readonly state: BattleState } {
  const fills: BattleFill[] = [];
  for (;;) {
    const related = resolveDamageRelationshipApplication({
      application,
      damageEventHoleId: event,
      fills,
    });
    if (related.tag === "invalid") return related;
    if (related.tag === "ok") return { tag: "ok", state: related.state };
    const answer = answers.read(related.holes[0]);
    if (answer.tag !== "answered") return answer;
    fills.push(answer.fill);
  }
}

function invalidLifecycleAnswer(): {
  readonly tag: "invalid";
  readonly message: string;
} {
  return {
    tag: "invalid",
    message:
      "The answer does not settle the offered secondary damage lifecycle.",
  };
}

function secondaryDamageRollAdjustment<T extends { readonly tag: "ok" }>(
  answers: SecondaryDamageAnswers,
  resolve: (roll?: Extract<BattleFill, { readonly kind: "rolledDice" }>) =>
    | T
    | DamageRollAdjustmentInvalid
    | {
        readonly tag: "needsHoles";
        readonly holes: readonly [BattleOrdinaryHole, ...BattleOrdinaryHole[]];
      },
): T | Exclude<AttributedDamageResult, { readonly tag: "settled" }> {
  const first = resolve();
  if (first.tag === "ok") return first;
  if (first.tag === "invalid")
    return {
      tag: "invalid",
      message: damageRollAdjustmentRefusal(
        first,
        invalidLifecycleAnswer().message,
      ),
    };
  const answer = answers.read(first.holes[0]);
  if (answer.tag !== "answered") return answer;
  if (answer.fill.kind !== "rolledDice") return invalidLifecycleAnswer();
  const resolved = resolve(answer.fill);
  return resolved.tag === "ok"
    ? resolved
    : resolved.tag === "invalid"
      ? {
          tag: "invalid",
          message: damageRollAdjustmentRefusal(
            resolved,
            invalidLifecycleAnswer().message,
          ),
        }
      : invalidLifecycleAnswer();
}
