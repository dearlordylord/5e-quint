// Which facts of the table a question asks for, read from the question itself,
// and which facts an answer says. The engine refuses a fact that its question
// didn't ask for: a volunteered one hides that a question forgot to ask.
//
// Every field of every question, of its requests and of its facts stands in a
// table here, so a new one doesn't compile until it says what it asks for.
import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import type {
  BattleFill,
  BattleHole,
  BattleMovementFillValue,
  BattleOngoingSpellTargetWithinRangeFact,
  BattleOpportunityAttackFactRequest,
  BattleOpportunityAttackReactor,
  BattleProcedureRelationshipFact,
  BattleTargetSpatialFact,
} from "./battle-state-execution.ts";
import { factAnswersRequest } from "./battle-reducer/chosen-target-fact.ts";
import { COMPANION_TOUCH_DELIVERY_TARGET_LABEL } from "./companion-subjects.ts";
import type { BattleAttackExecutionSelection } from "./battle-subjects.ts";

type TableFact =
  | BattleTargetSpatialFact
  | BattleOngoingSpellTargetWithinRangeFact
  | BattleProcedureRelationshipFact;
type FactKind = TableFact["kind"];
type KeyOf<T> = T extends unknown ? keyof T : never;
type FieldOf<T, Key> = T extends unknown
  ? Key extends keyof T
    ? Exclude<T[Key], undefined>
    : never
  : never;
type OptionalKeyOf<T> = T extends unknown
  ? {
      [Key in keyof T]-?: Record<never, never> extends Pick<T, Key>
        ? Key
        : never;
    }[keyof T]
  : never;
/**
 * What a fact can go without, except the fields that only repeat the attack. A
 * question asks for each of these on its own.
 */
type FactDetailOf<Kind extends FactKind> = Extract<
  Exclude<
    OptionalKeyOf<Extract<TableFact, { readonly kind: Kind }>>,
    KeyOf<BattleAttackExecutionSelection>
  >,
  string
>;
type DetailedFactKind = {
  [Kind in FactKind]: [FactDetailOf<Kind>] extends [never] ? never : Kind;
}[FactKind];
type WalkField = KeyOf<BattleMovementFillValue>;

/** A fact by its kind, or a part of one that is asked for on its own. */
export type AskedTableFact =
  | FactKind
  | { [Kind in FactKind]: `${Kind}.${FactDetailOf<Kind>}` }[FactKind]
  | `movement.${WalkField}`
  | "casterSightFacts";
type Facts = readonly AskedTableFact[];

const FACT_DETAILS: {
  readonly [Kind in DetailedFactKind]: Readonly<
    Record<FactDetailOf<Kind>, `${Kind}.${FactDetailOf<Kind>}`>
  >;
} = {
  attackObjectTarget: {
    projectileDeflectedBy: "attackObjectTarget.projectileDeflectedBy",
    flammability: "attackObjectTarget.flammability",
  },
  attackTargetDistance: {
    cover: "attackTargetDistance.cover",
    attackerCover: "attackTargetDistance.attackerCover",
    targetSightFacts: "attackTargetDistance.targetSightFacts",
    projectileDeflectedBy: "attackTargetDistance.projectileDeflectedBy",
  },
  spellTarget: {
    distanceFeet: "spellTarget.distanceFeet",
    cover: "spellTarget.cover",
    attackerCover: "spellTarget.attackerCover",
    targetSightFacts: "spellTarget.targetSightFacts",
  },
  unitFeatureVisibleTargetWithinRange: {
    sightFacts: "unitFeatureVisibleTargetWithinRange.sightFacts",
  },
  visibleSecondaryDamageTarget: {
    sightFacts: "visibleSecondaryDamageTarget.sightFacts",
  },
  spawnedCompanionTouchSpellTarget: {
    cover: "spawnedCompanionTouchSpellTarget.cover",
  },
  spatialMeleeSpellAttackProxyTargetWithinReach: {
    cover: "spatialMeleeSpellAttackProxyTargetWithinReach.cover",
  },
  spellObjectTarget: { cover: "spellObjectTarget.cover" },
  spellLeapTargetWithinRange: { cover: "spellLeapTargetWithinRange.cover" },
  meleeRedirectTargetWithin5Feet: {
    sightFacts: "meleeRedirectTargetWithin5Feet.sightFacts",
  },
  rangedRedirectTargetWithin60FeetWithoutTotalCover: {
    sightFacts: "rangedRedirectTargetWithin60FeetWithoutTotalCover.sightFacts",
  },
  bardicInspirationTargetWithinRange: {
    sightFacts: "bardicInspirationTargetWithinRange.sightFacts",
  },
};

/** What each field of a question or a request asks for. */
type FactsByField<T> = {
  readonly [Key in KeyOf<T>]:
    | ((value: FieldOf<T, Key>, asked: T) => Facts)
    | "nothing";
};

function factsByField<T extends object>(
  asked: T,
  byField: FactsByField<T>,
): Facts {
  return Object.entries(asked).flatMap(([field, value]) => {
    const facts = byField[field as KeyOf<T>];
    return facts === "nothing" || value === undefined
      ? []
      : facts(value, asked);
  });
}

const askForNothing = <const Field extends string>(
  ...fields: readonly Field[]
) =>
  Object.fromEntries(
    fields.map((field) => [field, "nothing" as const]),
  ) as Readonly<Record<Field, "nothing">>;

const kindOf = ({ kind }: { readonly kind: FactKind }): Facts => [kind];
const kindsOf = (requests: readonly { readonly kind: FactKind }[]): Facts =>
  requests.map(({ kind }) => kind);
/** A request that names a part of a fact asks for the fact with that part. */
const kindsAndFieldsOf = (
  requests: readonly (
    | { readonly kind: FactKind; readonly field?: never }
    | {
        readonly kind: "attackTargetDistance";
        readonly field: FactDetailOf<"attackTargetDistance">;
      }
    | {
        readonly kind: "spellTarget";
        readonly field: FactDetailOf<"spellTarget">;
      }
  )[],
): Facts =>
  requests.flatMap((request): Facts => {
    if (request.field === undefined) return [request.kind];
    return request.kind === "spellTarget"
      ? [request.kind, FACT_DETAILS.spellTarget[request.field]]
      : [request.kind, FACT_DETAILS.attackTargetDistance[request.field]];
  });

type RequestOf<Field extends KeyOf<BattleHole>> = FieldOf<BattleHole, Field>;
type AttackRequest = Extract<
  RequestOf<"attack">,
  { readonly targetConstraint: unknown }
>;

const ATTACK_FACTS: FactsByField<AttackRequest> = {
  ...askForNothing("actorId", "selection"),
  targetConstraint: ({ kind }) => [
    "attackTargetDistance",
    ...(kind === "rangedRange" ? ["rangedAttackEnemyProximity" as const] : []),
  ],
  projectileDeflectingEffectRefs: () => [
    "attackTargetDistance.projectileDeflectedBy",
    "attackObjectTarget.projectileDeflectedBy",
  ],
  straightMovementRiderMinimumFeet: () => ["attackerMovedStraightTowardTarget"],
  forcedMovementRider: () => ["attackForcedMovement"],
  factRequests: kindsAndFieldsOf,
  // Total Cover ends the Reaction.
  endsReactionIfImpossible: () => ["attackTargetDistance.cover"],
  acceptsObjectTarget: () => ["attackObjectTarget"],
  requiresObjectFlammability: () => ["attackObjectTarget.flammability"],
  requiresThrownWeaponLanding: () => ["thrownWeaponLanding"],
};

const SPELL_TARGET_FACTS: FactsByField<
  RequestOf<"spellTargetSpatialFactRequest">
> = {
  ...askForNothing("casterId", "sourceProcedureRef", "rangeFeet", "visibility"),
  asksForCover: () => ["spellTarget.cover"],
  requiresKnownWillingTarget: () => ["spellTargetKnownWilling"],
  asksWhetherTargetIsWilling: () => ["spellTargetKnownWilling"],
  requiresSpiritDecision: () => ["spellTargetSpiritDecision"],
  requiresExactDistance: () => ["spellTarget.distanceFeet"],
  requiresEnemyProximityQualification: () => ["rangedAttackEnemyProximity"],
  // Where the target stands now can end the release of a readied spell.
  endsReactionIfImpossible: () => [
    "spellTarget.distanceFeet",
    "spellTarget.cover",
  ],
};

const SPELL_OBJECT_FACTS: FactsByField<
  RequestOf<"spellObjectTargetSpatialFactRequest">
> = {
  ...askForNothing(
    "casterId",
    "sourceProcedureRef",
    "rangeFeet",
    "requiresExactDistance",
    "endsReactionIfImpossible",
  ),
  requiresAttackerSight: () => ["spellObjectTargetSight"],
  requiresObjectIgnition: () => ["spellObjectIgnition"],
  requiresEnemyProximityQualification: () => ["rangedAttackEnemyProximity"],
};

const OBJECT_CONTACT_FACTS: FactsByField<RequestOf<"objectContact">> = {
  ...askForNothing(
    "sourceCombatantId",
    "sourceProcedureRef",
    "objectId",
    "rangeFeet",
  ),
  requiresObjectWithinRange: (required) =>
    required ? ["spellObjectWithinSpellRange"] : [],
  requestsHoldingOrWearing: () => ["spellObjectHoldingOrWearing"],
};

const EVERY_WALK: Facts = [
  "movement.speedKind",
  "movement.path",
  "movement.provokedOpportunityAttacks",
];

const FACTS_BY_FIELD: FactsByField<BattleHole> = {
  ...askForNothing(
    // What the question is about, and what can be chosen.
    "holeInstanceKey",
    "holeId",
    "kind",
    "label",
    "targetId",
    "targetIds",
    "choices",
    "acceptsDecline",
    "acceptsNotTaken",
    "procedureRef",
    "sourceProcedureRef",
    "helperId",
    "allyId",
    "allyChoices",
    "skillChoices",
    "actorId",
    "attackerId",
    "casterId",
    "combatantId",
    "companionId",
    "ownerId",
    "rollerId",
    "sourceCombatantId",
    "recipientId",
    "auraRef",
    "auraOriginId",
    "effectRef",
    "useRef",
    "areaId",
    "directionId",
    "objectId",
    "formExecutionRef",
    "occurrenceId",
    "spellBeingCast",
    "mode",
    "form",
    "point",
    "effects",
    "options",
    "occurrences",
    "conditions",
    "candidates",
    "cannotFall",
    "responseChoices",
    "directions",
    "directionRequirement",
    "minTargets",
    "maxTargets",
    "allocationCount",
    "otherCreatureChoices",
    "activeLightIds",
    "area",
    "requiresCasterAmongTargets",
    // The table's word that these ask for is the answer itself.
    "requiresTableSpatialFact",
    "requiresTableItemFact",
    "requiresTableSpellEffectCount",
    "sourceIds",
    "countedThrownGear",
    "objectInteraction",
    "toolIds",
    "coverDegrees",
    "questions",
    "maximumActiveOneMinuteEffects",
    // Distances and amounts.
    "maxDistanceFeet",
    "maxMoveFeet",
    "spacingFeet",
    "rangeFeet",
    "distanceFeet",
    "administerRangeFeet",
    "recipientRangeFeet",
    "damageAmount",
    "grantedTemporaryHitPoints",
    "existingTemporaryHitPoints",
    "healingPool",
    // Rolls, and what is decided about them.
    "ability",
    "skill",
    "dc",
    "rollHoleId",
    "rollHoleInstanceKey",
    "outcomeTargeting",
    "areaChoices",
    "targetRollModes",
    "targetBonuses",
    "targetAutomaticFailures",
    "targetAutomaticSuccesses",
    "targetSavingThrowChoices",
    "automaticSuccess",
    "undecidedRollerIds",
    "saveCover",
    "failedSaveConditions",
    "failurePercent",
    "activeEffectSources",
    "d20TestNaturalOneRerolls",
    "heroicInspirationRerolls",
    "failedSavingThrowRerolls",
    "failedSavingThrowReactionRerolls",
    "failedSavingThrowSuccesses",
    "bardicInspirationDice",
    "d20TestFeatureDice",
    "d20TestDieMinimum",
    "d20RollModifiers",
    "abilitySubstitutions",
    "spellcastingAbilityCheck",
    "attackBonus",
    "rollMode",
    "forfeitsAdvantage",
    "ongoingFeatureActivations",
    "missToHitReplacements",
    "spellAttackRerolls",
    "critical",
    "damageDice",
    "allocatedDamageDice",
    "attackDamageRiders",
    "spellWeaponDamageRiders",
    "spellTargetDamageRiders",
    "weaponDamageDiceRollChoiceProcedureRefs",
    "attackDamageDieFloorChoiceProcedureRefs",
    "attackDamageAbilityModifierChoice",
    "spellDamageRollAbilityModifiers",
    "spellDamageRerolls",
    "dice",
    "position",
    "dieSize",
    "rechargeTargets",
    // What calls for the roll.
    "objectContactSave",
    "objectDrop",
    "grantedAreaSaveDamageAction",
    "glyphExplosiveRune",
    "spellDamageReduction",
    "sourceDamageRollPenalty",
    "duplicateHitInterceptionRoll",
    "rolledTurnBehavior",
    "spellTurnStartDamage",
    "spellTurnEndDamage",
    "woundHitPointLoss",
    "meleeHitRetaliatoryDamage",
    "areaMovementDistanceDamage",
    "persistentAreaSaveDamage",
    "spellTurnStartSave",
    "stagedConditionRepeatSave",
    "saveGatedConditionRepeatSave",
    "persistentAreaSaveCondition",
    "persistentAreaSaveConditionEscape",
    "persistentAreaSaveComposite",
    "directionalPersistentArea",
    "conditionDirectedMoveSave",
    "conditionEndTurnSave",
    "conditionCountedEndTurnSave",
    "turnConstraintEndTurnSave",
    "abilityD20TestRollModeEndTurnSave",
    "protectionRelevantEffectSave",
    "statBlockAttackHitSave",
    "damageOccurrence",
    "damageEventHoleId",
    "damageSourceId",
    "triggeringProcedureRef",
    "triggeringCombatantId",
    "triggeringTargetEventId",
    "wardedCombatantId",
    "replacementTargetKind",
    // A Reaction's choices: what one of them asks comes with its own question.
    "reactionCommands",
    "trigger",
    "eligibleResponders",
    "sourceTurn",
    // A Sphere of targets: see UNNAMED_FACTS.
    "spatialTargeting",
    "speedKinds",
  ),
  // The attack of a roll's question has no target left to ask about.
  attack: (attack) =>
    "targetConstraint" in attack ? factsByField(attack, ATTACK_FACTS) : [],
  spellTargetSpatialFactRequest: (request) => [
    "spellTarget",
    ...factsByField(request, SPELL_TARGET_FACTS),
  ],
  requiresKnownWillingTargets: () => ["spellTargetKnownWilling"],
  requiresCasterSight: () => ["casterSightFacts"],
  spellAttackFactRequests: kindsAndFieldsOf,
  spellLeapTargetSpatialFactRequest: () => [
    "spellLeapTargetWithinRange",
    "spellLeapTargetWithinRange.cover",
  ],
  noLeapTargetRequest: kindOf,
  spellObjectTargetSpatialFactRequest: (request) => [
    "spellObjectTarget",
    "spellObjectTarget.cover",
    ...factsByField(request, SPELL_OBJECT_FACTS),
  ],
  objectContact: (request) => [
    "spellObjectPhysicalContact",
    ...factsByField(request, OBJECT_CONTACT_FACTS),
  ],
  targetSpatialFactRequest: ({ kind }) =>
    kind === "spatialMeleeSpellAttackProxyTargetWithinReach"
      ? [kind, FACT_DETAILS[kind].cover]
      : [kind],
  // A spell's list of creatures has no fact of its own for the sight of them.
  targetSightRequest: (_request, { kind }) =>
    kind === "spellTargetList"
      ? [
          "spellTarget",
          "spellTarget.distanceFeet",
          "spellTarget.cover",
          "spellTarget.targetSightFacts",
        ]
      : [
          "unitFeatureVisibleTargetWithinRange.sightFacts",
          "bardicInspirationTargetWithinRange.sightFacts",
          "meleeRedirectTargetWithin5Feet.sightFacts",
          "rangedRedirectTargetWithin60FeetWithoutTotalCover.sightFacts",
        ],
  targetHearingFactRequest: kindOf,
  visibleSecondaryDamageTargetRequest: ({ kind }) => [
    kind,
    FACT_DETAILS[kind].sightFacts,
  ],
  pushRequest: () => ["attackForcedMovement"],
  linkedEffectFactRequests: kindsOf,
  linkedEffectSeparation: kindOf,
  attachedMonsterReachRequest: kindOf,
  sphereFactRequest: kindOf,
  sizeChangeSpaceRequest: kindOf,
  meleeAttackerDistanceRequest: kindOf,
  targetRangeFactRequest: kindOf,
  helperReachRequest: kindOf,
  relationshipFactRequest: kindOf,
  damageTakenReactionRequests: kindsOf,
  spellCastReactionRequests: kindsOf,
  reactionReductionRangeFactRequests: () => [
    "reactionRollOrDamageReductionTargetWithinRange",
  ],
  areaInput: ({ kind }) =>
    kind === "visiblePointSphereArea" ? ["casterSightFacts"] : [],
  movableZone: (zone) =>
    "destination" in zone && zone.destination !== undefined
      ? ["casterSightFacts"]
      : [],
  movementBudgetFeet: () => EVERY_WALK,
  // Which creature each report is about is checked on its own.
  opportunityAttackReactors: "nothing",
  frightenedSourceIds: () => ["movement.frightenedSourceApproaches"],
  factRequests: (requests) =>
    requests.map(({ kind }) => `movement.${kind}` as const),
  compelledRoute: ({ fact }) => [`movement.${fact}`],
  carriedCreature: () => ["movement.carriedCreaturePlacement"],
  brutalStrikeForcefulBlow: () => [
    "movement.brutalStrikeForcefulBlow",
    "movement.additionalSpeedSegments",
  ],
};

/** The facts that the question asks for. */
export const tableFactsAskedBy = (hole: BattleHole): ReadonlySet<string> =>
  new Set(factsByField(hole, FACTS_BY_FIELD));

type FactLists = {
  readonly kind: string;
  readonly spatialFacts?: readonly TableFact[];
  readonly relationshipFacts?: readonly TableFact[];
  readonly reactionReductionRangeFacts?: readonly TableFact[];
};

const factsOfLists = ({
  spatialFacts,
  relationshipFacts,
  reactionReductionRangeFacts,
}: FactLists): readonly TableFact[] => [
  ...(spatialFacts ?? []),
  ...(relationshipFacts ?? []),
  ...(reactionReductionRangeFacts ?? []),
];

/** The facts in the lists of an answer, and of the new target that it names. */
const factsIn = (fill: BattleFill): readonly TableFact[] => [
  ...factsOfLists(fill),
  ...(fill.kind === "targetingSaveInterdictionOutcome" &&
  fill.value.failedOutcome?.kind === "newTarget"
    ? factsOfLists(fill.value.failedOutcome)
    : []),
];

function detailsOf(fact: TableFact): Facts {
  const details: Readonly<Partial<Record<string, AskedTableFact>>> =
    fact.kind in FACT_DETAILS
      ? FACT_DETAILS[fact.kind as DetailedFactKind]
      : {};
  return Object.entries(fact).flatMap(([field, value]) =>
    value === undefined || details[field] === undefined ? [] : details[field],
  );
}

/** The facts that an answer says, in the order in which it says them. */
export function tableFactsSaidBy(fill: BattleFill): Facts {
  if (fill.kind === "movement")
    return partsOfWalk(fill.value).flatMap(factsOfWalkPart);
  return [
    ...factsIn(fill).flatMap((fact) => [fact.kind, ...detailsOf(fact)]),
    ...(saysWhatCasterSees(fill) ? (["casterSightFacts"] as const) : []),
  ];
}

function saysWhatCasterSees(fill: BattleFill): boolean {
  if (
    fill.kind === "spellAreaChoice" ||
    fill.kind === "movableZoneRepositionMovement"
  )
    return (
      "casterSightFacts" in fill.value &&
      fill.value.casterSightFacts !== undefined
    );
  return (
    fill.kind === "savingThrowOutcome" &&
    "area" in fill.value &&
    "casterSightFacts" in fill.value.area
  );
}

/** The walk, and each later part of it at another Speed. */
const partsOfWalk = (value: BattleMovementFillValue) => [
  value,
  ...(value.additionalSpeedSegments ?? []),
];

const factsOfWalkPart = (part: object): Facts =>
  Object.entries(part).flatMap(([field, said]) =>
    said === undefined || (Array.isArray(said) && said.length === 0)
      ? []
      : [`movement.${field as WalkField}` as const],
  );

/** The creature or the field of a report that no entry of the question asks for. */
function unaskedReport(
  reactors: readonly BattleOpportunityAttackReactor[],
  value: BattleMovementFillValue,
): string | undefined {
  return partsOfWalk(value)
    .flatMap(({ provokedOpportunityAttacks }) => provokedOpportunityAttacks)
    .flatMap((report) => {
      const reactor = reactors.find(
        ({ reactorId }) => reactorId === report.reactorId,
      );
      if (reactor === undefined)
        return [`an Opportunity Attack of ${report.reactorId}`];
      const asked = new Set(reactor.factRequests.map(({ field }) => field));
      return OPPORTUNITY_ATTACK_DETAILS.filter(
        (field) => report[field] !== undefined && !asked.has(field),
      ).map((field) => `${field} of ${report.reactorId}'s Opportunity Attack`);
    })[0];
}
const OPPORTUNITY_ATTACK_DETAILS: readonly BattleOpportunityAttackFactRequest["field"][] =
  ["cover", "moverSightFacts"];

/**
 * What the table reports of a possible Reaction copies one of the question's
 * entries. A wrong copy would count, without a word, as nobody near enough.
 */
function reportOfNoEntry(
  hole: BattleHole,
  fill: BattleFill,
  standing: BattleFill | undefined,
): string | undefined {
  const entries = [
    ...("spellCastReactionRequests" in hole
      ? hole.spellCastReactionRequests.map(
          ({ requiresVisibleCaster: _asked, ...entry }) => entry,
        )
      : []),
    ...("damageTakenReactionRequests" in hole
      ? (hole.damageTakenReactionRequests ?? []).map(
          ({ requiresVisibleSource: _asked, ...entry }) => entry,
        )
      : []),
  ];
  const known = new Set(
    standing === undefined ? [] : reactionReports(standing).map(factKey),
  );
  const unknown = reactionReports(fill).find(
    (report) =>
      !known.has(factKey(report)) &&
      !entries.some((entry) => factAnswersRequest(report, entry)),
  );
  return unknown === undefined
    ? undefined
    : `a ${unknown.kind} fact that copies none of its entries`;
}

const factKey = (fact: TableFact): string => canonicalStructuralKey(fact);

const reactionReports = (fill: BattleFill) =>
  factsIn(fill).filter(
    (fact) =>
      fact.kind === "spellCasterWithinReactionRange" ||
      fact.kind === "damageSourceWithinReactionRange",
  );

/**
 * Facts that the engine still needs and that their question can't name yet. An
 * entry goes when the question names the fact: asked-table-facts.test.ts then
 * fails.
 */
export const UNNAMED_FACTS: readonly {
  readonly fact: AskedTableFact;
  readonly at: string;
  readonly isNeededBy: (hole: BattleHole) => boolean;
}[] = [
  {
    fact: "spellTargetsInPointOriginSphere",
    at: "healing in a Sphere, such as Mass Cure Wounds",
    isNeededBy: (hole) =>
      hole.kind === "spellTargetList" &&
      hole.spatialTargeting.kind === "pointOriginSphere",
  },
  {
    fact: "spawnedCompanionTouchSpellTarget",
    at: "a familiar that delivers a Touch spell",
    isNeededBy: deliversTouchSpell,
  },
  {
    fact: "spawnedCompanionTouchSpellTarget.cover",
    at: "the cover from such a familiar",
    isNeededBy: deliversTouchSpell,
  },
];

function deliversTouchSpell(hole: BattleHole): boolean {
  return (
    hole.kind === "targetChoice" &&
    hole.label === COMPANION_TOUCH_DELIVERY_TARGET_LABEL
  );
}

/**
 * An Opportunity Attack has no question for its target, so these come with the
 * decision to take it, as the tools say of the straight move.
 */
const OPPORTUNITY_ATTACK_FACTS: ReadonlySet<string> = new Set<AskedTableFact>([
  "attackerMovedStraightTowardTarget",
  "attackerAllyWithin5FeetOfTarget",
  "attackTargetCannotSeeAttacker",
]);

/** Why an answer to no open question is refused. */
export function unaskedAnswerIssue(fill: BattleFill): string | null {
  const unasked = tableFactsSaidBy(fill).find(
    (fact) => !OPPORTUNITY_ATTACK_FACTS.has(fact),
  );
  return unasked === undefined
    ? null
    : `No open question asks for ${unasked}. Answer without it.`;
}

/**
 * Why the answer is refused: the first fact that its question doesn't ask for.
 * What the answer that stands for the same question already said is no news.
 */
export function unaskedTableFactIssue(
  hole: BattleHole,
  fill: BattleFill,
  standing: BattleFill | undefined,
): string | null {
  const asked = new Set<string>([
    ...tableFactsAskedBy(hole),
    ...(standing === undefined ? [] : tableFactsSaidBy(standing)),
    ...UNNAMED_FACTS.flatMap(({ fact, isNeededBy }) =>
      isNeededBy(hole) ? [fact] : [],
    ),
  ]);
  const unasked =
    tableFactsSaidBy(fill).find((fact) => !asked.has(fact)) ??
    reportOfNoEntry(hole, fill, standing) ??
    (hole.kind === "movement" && fill.kind === "movement"
      ? unaskedReport(hole.opportunityAttackReactors, fill.value)
      : undefined);
  return unasked === undefined
    ? null
    : `The question "${hole.label}" doesn't ask for ${unasked}. Answer it without that.`;
}
