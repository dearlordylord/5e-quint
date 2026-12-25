// The table's answers to a question that asks for an object.
import {
  battleObjectId,
  type BattleFill,
  type BattleTargetSpatialFact,
} from "@dnd/battle-runtime";
import { armorClass } from "@dnd/shared-algebras/armor-class-values";
import { movementFeet } from "@dnd/shared/types";
import {
  beyond,
  CASTER,
  nearWithin,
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
    ...enemyProximity(request),
  ]);
}

/** A question without a request doesn't say which fact about the object it wants. */
function unrequested(question: ObjectChoice): readonly ObjectFill[] {
  const about = {
    casterId: CASTER,
    objectId: ROCK,
    sourceProcedureRef: question.sourceProcedureRef,
  };
  return [
    chosen(question, [
      {
        kind: "spellObjectLightTarget",
        ...about,
        size: "small",
        wornOrCarried: { kind: "nobody" },
      },
    ]),
    chosen(question, [{ kind: "spellTouchedObjectTarget", ...about }]),
    chosen(question, [
      {
        kind: "spellManufacturedMetalObjectTarget",
        ...about,
        rangeFeet: movementFeet(60),
        casterCanSeeObject: true,
      },
    ]),
  ];
}

export function objectTargetChoice(question: ObjectChoice): Handling {
  const request = question.spellObjectTargetSpatialFactRequest;
  if (request === undefined) return world(unrequested(question), []);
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
