// The table's answers to a question that asks for an object.
import {
  battleObjectId,
  type BattleFill,
  type BattleTargetSpatialFact,
} from "@dnd/battle-runtime";
import { armorClass } from "@dnd/shared-algebras/armor-class-values";
import {
  beyond,
  nearWithin,
  NOT_ASKED_HERE,
  world,
  type Asked,
} from "./facts.test-support.ts";
import { endsReaction, type Handling } from "./handling.test-support.ts";

type ObjectChoice = Asked<"objectTargetChoice">;
type Request = NonNullable<ObjectChoice["spellObjectTargetSpatialFactRequest"]>;
type ObjectFill = Extract<BattleFill, { readonly kind: "objectTargetChoice" }>;

const ROCK = battleObjectId("rock");

const chosen = (
  question: ObjectChoice,
  spatialFacts: ObjectFill["spatialFacts"],
): ObjectFill => ({
  kind: "objectTargetChoice",
  holeId: question.holeId,
  value: ROCK,
  spatialFacts,
});

type Ruling = Partial<
  Pick<
    Extract<BattleTargetSpatialFact, { readonly kind: "spellObjectTarget" }>,
    "distanceFeet" | "cover"
  >
>;

const enemyProximity = (request: Request): ObjectFill["spatialFacts"] =>
  request.requiresEnemyProximityQualification === true
    ? [
        {
          kind: "rangedAttackEnemyProximity",
          attackerId: request.casterId,
          procedureRef: request.sourceProcedureRef,
          enemies: [],
        },
      ]
    : [];

function requested(
  question: ObjectChoice,
  request: Request,
  ruling: Ruling,
  seen = true,
): ObjectFill {
  const about = {
    casterId: request.casterId,
    objectId: ROCK,
    sourceProcedureRef: request.sourceProcedureRef,
  };
  return chosen(question, [
    {
      kind: "spellObjectTarget",
      ...about,
      rangeFeet: request.rangeFeet,
      distanceFeet: nearWithin(request.rangeFeet),
      armorClass: armorClass(10),
      damageDisposition: { kind: "tableResolved" },
      ...ruling,
    },
    {
      kind: "spellObjectTargetSight",
      ...about,
      attackerCanSeeObject: seen,
    },
    ...(request.requiresObjectIgnition === true
      ? [
          {
            kind: "spellObjectIgnition",
            ...about,
            disposition: { kind: "notFlammable" },
          } as const,
        ]
      : []),
    ...enemyProximity(request),
  ]);
}

/** Lights or heats the rock, which nobody carries. */
function confirmed(
  question: ObjectChoice,
  request: NonNullable<ObjectChoice["targetSpatialFactRequest"]>,
): ObjectFill {
  if (!("maxSize" in request))
    return chosen(question, [{ ...request, objectId: ROCK }]);
  const { maxSize: size, ...asked } = request;
  return chosen(question, [
    {
      ...asked,
      objectId: ROCK,
      size,
      wornOrCarried: { kind: "nobody" },
    },
  ]);
}

export function objectTargetChoice(question: ObjectChoice): Handling {
  const request = question.spellObjectTargetSpatialFactRequest;
  if (question.targetSpatialFactRequest !== undefined)
    return world(
      [confirmed(question, question.targetSpatialFactRequest)],
      [chosen(question, [])],
    );
  if (request === undefined) return NOT_ASKED_HERE;
  const out = [
    requested(question, request, { distanceFeet: beyond(request.rangeFeet) }),
    requested(question, request, { cover: "total" }),
    requested(question, request, {}, false),
  ];
  const ends = endsReaction(request);
  return world(
    [requested(question, request, {})],
    ends ? [] : out,
    ends ? out : [],
  );
}
