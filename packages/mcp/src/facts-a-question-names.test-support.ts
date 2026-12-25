// Which table facts a question names, so that a play which says another one fails.
// It reads an answer's `spatialFacts` and `relationshipFacts`, the fields of a
// walk, and `casterSightFacts`. Other fields inside `value` aren't checked.
import { Schema } from "effect";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";

type Json = Readonly<Record<string, unknown>>;

/**
 * Facts that the engine needs and its question doesn't name. A play may say one
 * of them there and nowhere else. An entry goes when its question names the
 * fact: the play that uses it then fails. If the question names it by a new
 * field instead of its kind, add that field to RequestsSchema and `namedBy`.
 */
const KNOWN_GAPS: readonly {
  readonly fact: string;
  /** The question's label. */
  readonly question: string;
  readonly why: string;
}[] = [
  {
    fact: "cleaveSecondTargetWithin5FeetOfFirstTarget",
    question: "Cleave second target",
    why: "The target is refused without it (#1319, #1351).",
  },
  {
    fact: "attackTargetDistance",
    question: "Cleave second target",
    why: "The target is refused without it: the question has no attack request (#1351).",
  },
  {
    fact: "hordeBreakerSecondTargetEligible",
    question: "Horde Breaker second target",
    why: "The target is refused without it (#1351).",
  },
  {
    fact: "meleeRedirectTargetWithin5Feet",
    question: "Attack damage reduction redirect target",
    why: "The target of Deflect Attacks is refused without it (#1319).",
  },
  {
    fact: "ongoingSpellTargetWithinRange",
    question: "Ongoing spell target",
    why: "The target of Dispel Magic is refused without it (#1319).",
  },
  {
    fact: "spatialMeleeSpellAttackProxyTargetWithinReach",
    question: "Spell target",
    why: "The target of Spiritual Weapon is refused without it (#1319).",
  },
  {
    fact: "spellDistantObjectLightTarget",
    question: "Spell object target",
    why: "The object of Light is refused without it (#1319).",
  },
  {
    fact: "spellTargetKnownWilling",
    question: "Spell target",
    why: "The target of Haste or Resistance is refused without it (#1357).",
  },
  {
    fact: "spellCasterWithinReactionRange",
    question: "Spell-cast Reaction facts",
    why: "Counterspell isn't offered without it, and the question names only the spell that is cast.",
  },
  {
    fact: "weaponMasteryPushDisposition",
    question: "Attack target",
    why: "The hit is refused without it once the attacker uses Push, and no question asks where the target ends.",
  },
  {
    fact: "casterSightFacts",
    question: "Spell area",
    why: "The space of Guardian of Faith is refused without it, and only the argument schema asks for it.",
  },
];

const Present = Schema.optionalKey(Schema.Unknown);
/** The fields by which a question asks for a fact without repeating its kind. */
const RequestsSchema = Schema.Struct({
  attack: Schema.optionalKey(
    Schema.Struct({
      /** Only a question for the attack's target has it. */
      targetConstraint: Schema.optionalKey(
        Schema.Struct({ kind: Schema.String }),
      ),
      factRequests: Schema.optionalKey(
        Schema.Array(
          Schema.Struct({ field: Schema.optionalKey(Schema.String) }),
        ),
      ),
      forcedMovementRider: Present,
      straightMovementRiderMinimumFeet: Present,
      acceptsObjectTarget: Present,
      requiresThrownWeaponLanding: Present,
    }),
  ),
  spellTargetSpatialFactRequest: Schema.optionalKey(
    Schema.Struct({
      requiresEnemyProximityQualification: Present,
      requiresKnownWillingTarget: Present,
      requiresSpiritDecision: Present,
    }),
  ),
  requiresKnownWillingTargets: Present,
  spellObjectTargetSpatialFactRequest: Schema.optionalKey(
    Schema.Struct({ requiresEnemyProximityQualification: Present }),
  ),
  spellLeapTargetSpatialFactRequest: Present,
  pushRequest: Present,
  objectContact: Schema.optionalKey(
    Schema.Struct({ requiresObjectWithinRange: Schema.Boolean }),
  ),
  targetSightRequest: Present,
  compelledRoute: Schema.optionalKey(Schema.Struct({ fact: Schema.String })),
  frightenedSourceIds: Present,
  opportunityAttackReactors: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({
        reactorId: Schema.String,
        factRequests: Schema.Array(Schema.Struct({ field: Schema.String })),
      }),
    ),
  ),
});

type Requests = typeof RequestsSchema.Type;

const factsOfAttack = ({ attack }: Requests): readonly (string | false)[] =>
  attack?.targetConstraint === undefined
    ? []
    : [
        "attackTargetDistance",
        attack.targetConstraint.kind === "rangedRange" &&
          "rangedAttackEnemyProximity",
        attack.factRequests?.some(
          ({ field }) => field === "targetSightFacts",
        ) === true && "attackTargetDistance.targetSightFacts",
        attack.forcedMovementRider !== undefined && "attackForcedMovement",
        attack.straightMovementRiderMinimumFeet !== undefined &&
          "attackerMovedStraightTowardTarget",
        attack.acceptsObjectTarget === true && "attackObjectTarget",
        attack.requiresThrownWeaponLanding === true && "thrownWeaponLanding",
      ];

const factsOfSpell = ({
  spellTargetSpatialFactRequest: target,
  spellObjectTargetSpatialFactRequest: object,
  ...asked
}: Requests): readonly (string | false)[] => [
  target !== undefined && "spellTarget",
  object !== undefined && "spellObjectTarget",
  object !== undefined && "spellObjectTargetSight",
  (target ?? object)?.requiresEnemyProximityQualification === true &&
    "rangedAttackEnemyProximity",
  (target?.requiresKnownWillingTarget ?? asked.requiresKnownWillingTargets) ===
    true && "spellTargetKnownWilling",
  target?.requiresSpiritDecision === true && "spellTargetSpiritDecision",
  asked.spellLeapTargetSpatialFactRequest !== undefined &&
    "spellLeapTargetWithinRange",
  asked.pushRequest !== undefined && "attackForcedMovement",
  ...(asked.objectContact === undefined
    ? []
    : [
        "spellObjectPhysicalContact",
        "spellObjectHoldingOrWearing",
        asked.objectContact.requiresObjectWithinRange &&
          "spellObjectWithinSpellRange",
      ]),
];

/** The kinds that a question's requests repeat, for example in `factRequests`. */
const kindsWithin = (value: unknown): readonly string[] =>
  typeof value !== "object" || value === null
    ? []
    : Object.entries(value).flatMap(([key, inner]) =>
        key === "kind" && typeof inner === "string"
          ? [inner]
          : kindsWithin(inner),
      );

function namedBy(hole: Json): ReadonlySet<string> {
  const requests = Schema.decodeUnknownSync(RequestsSchema)(hole);
  return new Set(
    [
      ...Object.values(hole).flatMap(kindsWithin),
      ...factsOfAttack(requests),
      ...factsOfSpell(requests),
      requests.targetSightRequest !== undefined && "sightFacts",
      ...(hole.kind === "movement"
        ? [
            ...EVERY_WALK,
            ...(requests.opportunityAttackReactors ?? []).flatMap(
              ({ factRequests }) => [
                ...REACH_LEFT,
                ...factRequests.map(
                  ({ field }) => `opportunityAttack.${field}`,
                ),
              ],
            ),
            requests.compelledRoute?.fact ?? false,
            requests.frightenedSourceIds !== undefined &&
              "frightenedSourceApproaches",
          ]
        : []),
    ].filter((fact) => typeof fact === "string"),
  );
}

const EVERY_WALK = ["speedKind", "path", "provokedOpportunityAttacks"];
/** What the question asks of each reach that the walk leaves. */
const REACH_LEFT = [
  "opportunityAttack.reactorId",
  "opportunityAttack.distanceFeet",
];

const FillSchema = Schema.Struct({
  spatialFacts: Schema.optionalKey(Schema.Array(JsonSchema)),
  relationshipFacts: Schema.optionalKey(Schema.Array(JsonSchema)),
});
/** A point or a space that the caster picks. */
const PointSchema = Schema.Struct({
  value: Schema.Struct({ casterSightFacts: Schema.Unknown }),
});
const WalkSchema = Schema.Struct({
  value: Schema.StructWithRest(
    Schema.Struct({ provokedOpportunityAttacks: Schema.Array(JsonSchema) }),
    [Schema.Record(Schema.String, Schema.Unknown)],
  ),
});

/** The facts of an answer, each by its kind, and by a field that is asked for on its own. */
function saidIn(hole: Json, fill: Json): readonly string[] {
  const { spatialFacts = [], relationshipFacts = [] } =
    Schema.decodeUnknownSync(FillSchema)(fill);
  const facts = [...spatialFacts, ...relationshipFacts].flatMap((fact) => [
    String(fact.kind),
    ...("targetSightFacts" in fact
      ? [`${String(fact.kind)}.targetSightFacts`]
      : []),
    ...("sightFacts" in fact ? ["sightFacts"] : []),
  ]);
  if (Schema.is(PointSchema)(fill)) return [...facts, "casterSightFacts"];
  if (hole.kind !== "movement" || !Schema.is(WalkSchema)(fill)) return facts;
  return [...facts, ...Object.keys(fill.value)];
}

/** Each reach that the walk leaves is an answer to its own creature's entry. */
function reachesSaidIn(
  hole: Json,
  fill: Json,
): readonly { readonly hole: Json; readonly said: readonly string[] }[] {
  if (hole.kind !== "movement" || !Schema.is(WalkSchema)(fill)) return [];
  const { opportunityAttackReactors = [] } =
    Schema.decodeUnknownSync(RequestsSchema)(hole);
  return fill.value.provokedOpportunityAttacks.map((threat) => ({
    hole: {
      ...hole,
      opportunityAttackReactors: opportunityAttackReactors.filter(
        ({ reactorId }) => reactorId === threat.reactorId,
      ),
    },
    said: Object.keys(threat).map((field) => `opportunityAttack.${field}`),
  }));
}

/**
 * Fails if the answer says a fact that its question doesn't name, unless the
 * engine has that gap or the play says that it volunteers this fact.
 */
export function expectOnlyNamedFacts(
  hole: Json,
  fill: Json,
  volunteered: string | undefined,
): void {
  const answers = [
    { hole, said: saidIn(hole, fill) },
    ...reachesSaidIn(hole, fill),
  ];
  if (
    volunteered !== undefined &&
    !answers.some(({ said }) => said.includes(volunteered))
  )
    throw new Error(`The answer doesn't volunteer ${volunteered}.`);
  for (const answer of answers) expectNamed(answer, volunteered);
}

function expectNamed(
  { hole, said }: { readonly hole: Json; readonly said: readonly string[] },
  volunteered: string | undefined,
): void {
  const named = namedBy(hole);
  for (const fact of said) {
    const isException =
      fact === volunteered ||
      KNOWN_GAPS.some(
        (gap) => gap.fact === fact && gap.question === hole.label,
      );
    if (named.has(fact) === isException)
      throw new Error(
        isException
          ? `${String(hole.label)} names ${fact} now: it is no exception any more.`
          : `${String(hole.label)} doesn't ask for ${fact}.`,
      );
  }
}
