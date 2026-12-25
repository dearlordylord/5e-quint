// The table's answers to the questions of a spell that names several targets.
import {
  battleObjectId,
  type BattleFill,
  type BattleTargetSpatialFact,
  type CombatantId,
} from "@dnd/battle-runtime";
import {
  AREA_ID,
  beyond,
  CASTER,
  inPreference,
  nearWithin,
  UNSEEN,
  world,
  type Asked,
} from "./facts.test-support.ts";
import { endsReaction, type Handling } from "./handling.test-support.ts";
import {
  askedSight,
  damageReactionFacts,
  knownWilling,
  spellTargetFact,
} from "./target-facts.test-support.ts";

type BattleSpellTargetListSpatialFact = Extract<
  BattleFill,
  { readonly kind: "spellTargetList" }
>["spatialFacts"][number];

type List = Asked<"spellTargetList">;
type Allocation = Asked<"spellTargetAllocation">;
type Ruling = Parameters<typeof spellTargetFact>[2];
type Request = Allocation["spellTargetSpatialFactRequest"];

/** A release that can't reach anybody any more ends with these answers. */
const ruledOutOrOffered = (
  request: object | undefined,
  answers: readonly BattleFill[],
): readonly [readonly BattleFill[], readonly BattleFill[]] =>
  endsReaction(request) ? [[], answers] : [answers, []];

/** Too far, behind Total Cover, and not seen. */
const outOfReach = ({
  rangeFeet,
  visibility,
}: {
  readonly rangeFeet: Request["rangeFeet"];
  readonly visibility: NonNullable<
    List["spellTargetSpatialFactRequest"]
  >["visibility"];
}): readonly Ruling[] => [
  { distanceFeet: beyond(rangeFeet) },
  { distanceFeet: nearWithin(rangeFeet), cover: "total" },
  ...(visibility === "requiresSight"
    ? [{ distanceFeet: nearWithin(rangeFeet), targetSightFacts: UNSEEN }]
    : []),
];

const listed = (
  question: List,
  targetIds: readonly CombatantId[],
  spatialFacts: readonly BattleSpellTargetListSpatialFact[],
): BattleFill => ({
  kind: "spellTargetList",
  holeId: question.holeId,
  value: { targetIds },
  spatialFacts,
});

function listFacts(
  question: List,
  target: CombatantId,
  ruling: Ruling,
): readonly BattleSpellTargetListSpatialFact[] {
  const request = question.spellTargetSpatialFactRequest;
  if (request === undefined) return sphereFacts(question, target);
  return [
    spellTargetFact(request, target, ruling),
    ...(question.requiresKnownWillingTargets === true && target !== CASTER
      ? [knownWilling(request, target)]
      : []),
    ...sphereFacts(question, target),
  ];
}

const sphereFacts = (
  { spatialTargeting, sourceProcedureRef }: List,
  target: CombatantId,
): readonly BattleSpellTargetListSpatialFact[] =>
  spatialTargeting.kind === "pointOriginSphere"
    ? [
        {
          kind: "spellTargetsInPointOriginSphere",
          casterId: CASTER,
          sourceProcedureRef,
          areaId: AREA_ID,
          radiusFeet: spatialTargeting.radiusFeet,
          targetIds: [target],
        },
      ]
    : [];

function fitting(question: List, target: CombatantId): BattleFill {
  const request = question.spellTargetSpatialFactRequest;
  const ruling = {
    ...(request?.requiresExactDistance === true
      ? { distanceFeet: nearWithin(request.rangeFeet) }
      : {}),
    ...askedSight(question.targetSightRequest, target),
  };
  const targets =
    question.requiresCasterAmongTargets === true && target !== CASTER
      ? [CASTER, target]
      : [target];
  const fill = listed(
    question,
    targets,
    targets.flatMap((id) => listFacts(question, id, ruling)),
  );
  const asked = question.relationshipFactRequest;
  return asked === undefined || fill.kind !== "spellTargetList"
    ? fill
    : {
        ...fill,
        relationshipFacts: [
          { ...asked, targetId: target, targetIsHostileToCaster: false },
        ],
      };
}

export function spellTargetList(question: List): Handling {
  const ordered = inPreference(question.choices);
  const [first] = ordered;
  const request = question.spellTargetSpatialFactRequest;
  return world(
    ordered.map((target) => fitting(question, target)),
    ...ruledOutOrOffered(request, [
      listed(question, [], []),
      ...(first === undefined || request === undefined
        ? []
        : outOfReach(request).map((ruling) =>
            listed(question, [first], listFacts(question, first, ruling)),
          )),
    ]),
  );
}

const allocated = (
  question: Allocation,
  targets: readonly CombatantId[],
  facts: readonly Extract<
    BattleTargetSpatialFact,
    { readonly kind: "spellTarget" | "damageSourceWithinReactionRange" }
  >[],
): BattleFill => ({
  kind: "spellTargetAllocation",
  holeId: question.holeId,
  value: {
    allocations: targets.map((targetId) => ({
      targetId,
      count: question.allocationCount,
    })),
  },
  spatialFacts: facts,
});

export function spellTargetAllocation(question: Allocation): Handling {
  const request = question.spellTargetSpatialFactRequest;
  const ordered = inPreference(question.choices);
  const [first] = ordered;
  const at = (target: CombatantId, ruling: Ruling) =>
    allocated(
      question,
      [target],
      [
        spellTargetFact(request, target, ruling),
        ...damageReactionFacts(question),
      ],
    );
  const near =
    request.requiresExactDistance === true
      ? { distanceFeet: nearWithin(request.rangeFeet) }
      : {};
  return world(
    ordered.map((target) => at(target, near)),
    first === undefined
      ? []
      : outOfReach(request).map((ruling) => at(first, ruling)),
    // A release that can't reach anybody any more sends nothing.
    endsReaction(request) ? [allocated(question, [], [])] : [],
  );
}

export function objectContactTargets(
  question: Asked<"objectContactTargets">,
): Handling {
  const { sourceCombatantId, sourceProcedureRef, objectId, ...contact } =
    question.objectContact;
  const about = { sourceCombatantId, sourceProcedureRef, objectId };
  const touching = (targetId: CombatantId): BattleFill => ({
    kind: "objectContactTargets",
    holeId: question.holeId,
    value: { targetIds: [targetId] },
    spatialFacts: [
      { kind: "spellObjectPhysicalContact", ...about, targetId },
      ...(contact.requiresObjectWithinRange
        ? [
            {
              kind: "spellObjectWithinSpellRange",
              ...about,
              rangeFeet: contact.rangeFeet,
            } as const,
          ]
        : []),
    ],
  });
  return world(inPreference(question.choices).map(touching), [
    {
      kind: "objectContactTargets",
      holeId: question.holeId,
      value: { targetIds: [] },
      spatialFacts: [],
    },
  ]);
}

export function ongoingSpellTargetChoice(
  question: Asked<"ongoingSpellTargetChoice">,
): Handling {
  const { targetSpatialFactRequest, holeId } = question;
  const chosen = question.choices.map(
    (target) =>
      ({
        kind: "ongoingSpellTargetChoice",
        holeId,
        value: target,
        spatialFacts: [{ ...targetSpatialFactRequest, target }],
      }) as const,
  );
  return world(
    chosen,
    chosen.slice(0, 1).map((fill) => ({ ...fill, spatialFacts: [] })),
  );
}

export const weaponItem = (
  question: Asked<"weaponAttackDamageEnhancementTargetItem">,
): Handling =>
  world(
    [
      {
        kind: "weaponAttackDamageEnhancementTargetItem",
        holeId: question.holeId,
        value: {
          kind: "nonmagicalWeaponItem",
          holderCombatantId: CASTER,
          itemId: battleObjectId("main:weapon_longsword"),
        },
      },
    ],
    [],
  );
