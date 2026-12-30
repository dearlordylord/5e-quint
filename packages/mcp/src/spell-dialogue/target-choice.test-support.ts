// The table's answers to a question that asks for one creature.
import type {
  BattleFill,
  BattleTargetSpatialFact,
  CombatantId,
} from "@dnd/battle-runtime";
import {
  beyond,
  CASTER,
  inPreference,
  NEAR_FEET,
  NEARBY_FEET,
  nearWithin,
  POSITION_ID,
  UNSEEN,
  world,
  type Asked,
} from "./facts.test-support.ts";
import { endsReaction, type Handling } from "./handling.test-support.ts";
import {
  askedSight,
  attackFacts,
  damageReactionFacts,
  leapFact,
  spellFacts,
  spellTargetFact,
} from "./target-facts.test-support.ts";

type Choice = Asked<"targetChoice">;
type Targeted = {
  readonly fits: (target: CombatantId) => readonly BattleFill[];
  readonly ruledOut: (target: CombatantId) => readonly BattleFill[];
};

const chosen = (
  question: Choice,
  target: CombatantId,
  spatialFacts: readonly BattleTargetSpatialFact[],
): BattleFill => ({
  kind: "targetChoice",
  holeId: question.holeId,
  value: target,
  spatialFacts: [...spatialFacts, ...damageReactionFacts(question)],
  ...enemyFact(question, target),
});

const enemyFact = ({ relationshipFactRequest }: Choice, target: CombatantId) =>
  relationshipFactRequest === undefined
    ? {}
    : {
        relationshipFacts: [
          {
            ...relationshipFactRequest,
            targetId: target,
            targetIsEnemy: target !== CASTER,
          },
        ] as const,
      };

function byAttack(
  question: Choice,
  attack: NonNullable<Choice["attack"]>,
): Targeted {
  const { targetConstraint } = attack;
  const farthest =
    targetConstraint.kind === "meleeReach"
      ? targetConstraint.reachFeet
      : targetConstraint.longFeet;
  const near =
    targetConstraint.kind === "rangedRange" ? NEARBY_FEET : NEAR_FEET;
  const at = (target: CombatantId, distance = near) =>
    chosen(question, target, attackFacts(attack, target, distance));
  return {
    fits: (target) => [at(target)],
    ruledOut: (target) => [
      at(target, beyond(farthest)),
      chosen(question, target, attackFacts(attack, target, near, "total")),
    ],
  };
}

function bySpell(
  question: Choice,
  request: NonNullable<Choice["spellTargetSpatialFactRequest"]>,
): Targeted {
  const near = nearWithin(request.rangeFeet);
  const at = (
    target: CombatantId,
    facts: Parameters<typeof spellTargetFact>[2],
  ) =>
    chosen(question, target, [
      ...spellFacts(request, target, facts),
      ...leapFact(question, target, {}),
      ...bondFacts(question, target),
    ]);
  return {
    fits: (target) => [
      at(target, {
        ...(request.requiresExactDistance === true
          ? { distanceFeet: near }
          : {}),
        ...askedSight(question.targetSightRequest, target),
      }),
    ],
    ruledOut: (target) => [
      at(target, { distanceFeet: beyond(request.rangeFeet) }),
      at(target, { distanceFeet: near, cover: "total" }),
      ...(request.visibility === "requiresSight"
        ? [at(target, { distanceFeet: near, targetSightFacts: UNSEEN })]
        : []),
      ...unwilling(question, request, target),
      ...outOfLeap(question, request, target),
    ],
  };
}

/** The two wear the rings and stand as far apart as they may. */
const bondFacts = (
  { linkedEffectFactRequests }: Choice,
  targetId: CombatantId,
): readonly BattleTargetSpatialFact[] => {
  if (linkedEffectFactRequests === undefined) return [];
  const [worn, { maxDistanceFeet: distanceFeet, ...apart }] =
    linkedEffectFactRequests;
  return [
    { ...worn, targetId },
    { ...apart, targetId, distanceFeet },
  ];
};

const unwilling = (
  question: Choice,
  request: NonNullable<Choice["spellTargetSpatialFactRequest"]>,
  target: CombatantId,
): readonly BattleFill[] =>
  request.requiresKnownWillingTarget === true ||
  request.requiresSpiritDecision === true
    ? [chosen(question, target, [spellTargetFact(request, target, {})])]
    : [];

const outOfLeap = (
  question: Choice,
  request: NonNullable<Choice["spellTargetSpatialFactRequest"]>,
  target: CombatantId,
): readonly BattleFill[] =>
  question.spellLeapTargetSpatialFactRequest === undefined
    ? []
    : [
        chosen(question, target, spellFacts(request, target, {})),
        chosen(question, target, [
          ...spellFacts(request, target, {}),
          ...leapFact(question, target, { cover: "total" }),
        ]),
      ];

/** A target of something that was put in a place, such as a spectral weapon. */
function byReach(
  question: Choice,
  request: Extract<
    NonNullable<Choice["targetSpatialFactRequest"]>,
    { readonly kind: "spatialMeleeSpellAttackProxyTargetWithinReach" }
  >,
): Targeted {
  const reach = (target: CombatantId) =>
    ({ ...request, targetId: target, forcePositionId: POSITION_ID }) as const;
  return {
    fits: (target) => [chosen(question, target, [reach(target)])],
    ruledOut: (target) => [
      chosen(question, target, []),
      chosen(question, target, [{ ...reach(target), cover: "total" }]),
    ],
  };
}

/** Somebody near enough to touch: to shake awake, or to heal. */
const byTouch = (
  question: Choice,
  request: Extract<
    NonNullable<Choice["targetSpatialFactRequest"]>,
    {
      readonly kind:
        | "stagedConditionShakeAwakeActorWithin5Feet"
        | "areaControlShakeAwakePhysicalReachability"
        | "unitFeatureTargetWithinRange";
    }
  >,
): Targeted => ({
  fits: (target) => [
    chosen(question, target, [{ ...request, targetId: target }]),
  ],
  ruledOut: (target) => [chosen(question, target, [])],
});

const byName = (question: Choice): Targeted => ({
  fits: (target) => [chosen(question, target, [])],
  ruledOut: () => [],
});

function targeted(question: Choice): Targeted {
  if (question.attack !== undefined) return byAttack(question, question.attack);
  if (question.spellTargetSpatialFactRequest !== undefined)
    return bySpell(question, question.spellTargetSpatialFactRequest);
  if (
    question.targetSpatialFactRequest?.kind ===
    "spatialMeleeSpellAttackProxyTargetWithinReach"
  )
    return byReach(question, question.targetSpatialFactRequest);
  if (
    question.targetSpatialFactRequest?.kind ===
      "stagedConditionShakeAwakeActorWithin5Feet" ||
    question.targetSpatialFactRequest?.kind ===
      "areaControlShakeAwakePhysicalReachability" ||
    question.targetSpatialFactRequest?.kind === "unitFeatureTargetWithinRange"
  )
    return byTouch(question, question.targetSpatialFactRequest);
  return byName(question);
}

/** The answers the question itself offers for when there is nobody. */
const nobody = (question: Choice): readonly BattleFill[] => [
  ...(question.acceptsNotTaken === true
    ? [{ kind: "notTaken", holeId: question.holeId } as const]
    : []),
  ...(question.acceptsDecline === true
    ? [
        {
          kind: "unitFeatureDecision",
          holeId: question.holeId,
          value: "decline",
        } as const,
      ]
    : []),
];

export function targetChoice(question: Choice): Handling {
  const { fits, ruledOut } = targeted(question);
  const ordered = inPreference(question.choices);
  const [first] = ordered;
  const out = first === undefined ? [] : ruledOut(first);
  // A release that can't reach its target ends with the facts that say so.
  const ends =
    endsReaction(question.attack) ||
    endsReaction(question.spellTargetSpatialFactRequest);
  return world(ordered.flatMap(fits), ends ? [] : out, [
    ...(ends ? out : []),
    ...nobody(question),
  ]);
}
