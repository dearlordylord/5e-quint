// The facts about a creature that the table states when it names it.
import type { BattleTargetSpatialFact, CombatantId } from "@dnd/battle-runtime";
import type { MovementFeet } from "@dnd/shared/types";
import { SEEN, type Asked } from "./facts.test-support.ts";

type Choice = Asked<"targetChoice">;
type SpellRequest = NonNullable<Choice["spellTargetSpatialFactRequest"]>;
type ListRequest = NonNullable<
  Asked<"spellTargetList">["spellTargetSpatialFactRequest"]
>;
type Request = SpellRequest | ListRequest;
type SpellFact = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "spellTarget" }
>;

export const spellTargetFact = (
  { casterId, sourceProcedureRef }: Request,
  targetId: CombatantId,
  facts: Partial<
    Pick<SpellFact, "distanceFeet" | "cover" | "targetSightFacts">
  >,
): SpellFact => ({
  kind: "spellTarget",
  casterId,
  targetId,
  sourceProcedureRef,
  ...facts,
});

/** Everything a spell's request asks about a creature that fits. */
export const spellFacts = (
  request: Request,
  targetId: CombatantId,
  facts: Parameters<typeof spellTargetFact>[2],
): readonly BattleTargetSpatialFact[] => [
  spellTargetFact(request, targetId, facts),
  ...enemyProximity(request),
  ...willing(request, targetId),
  ...spirit(request, targetId),
];

const enemyProximity = (
  request: Request,
): readonly BattleTargetSpatialFact[] =>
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

const willing = (
  request: Request,
  targetId: CombatantId,
): readonly BattleTargetSpatialFact[] =>
  "requiresKnownWillingTarget" in request &&
  request.requiresKnownWillingTarget === true
    ? [knownWilling(request, targetId)]
    : [];

export const knownWilling = (
  { casterId, sourceProcedureRef }: Request,
  targetId: CombatantId,
): Extract<
  BattleTargetSpatialFact,
  { readonly kind: "spellTargetKnownWilling" }
> => ({
  kind: "spellTargetKnownWilling",
  casterId,
  targetId,
  sourceProcedureRef,
});

/** The caster speaks to the creature, which hears and understands it. */
export const hearsAndUnderstands = (
  { casterId, sourceProcedureRef }: Request,
  targetId: CombatantId,
): Extract<
  BattleTargetSpatialFact,
  { readonly kind: "spellTargetHearsAndUnderstandsCaster" }
> => ({
  kind: "spellTargetHearsAndUnderstandsCaster",
  casterId,
  targetId,
  sourceProcedureRef,
});

const spirit = (
  request: Request,
  targetId: CombatantId,
): readonly BattleTargetSpatialFact[] =>
  "requiresSpiritDecision" in request && request.requiresSpiritDecision === true
    ? [
        {
          kind: "spellTargetSpiritDecision",
          casterId: request.casterId,
          targetId,
          sourceProcedureRef: request.sourceProcedureRef,
          decision: "returns",
        },
      ]
    : [];

export const leapFact = (
  {
    spellLeapTargetSpatialFactRequest: leap,
    spellTargetSpatialFactRequest: request,
  }: Choice,
  targetId: CombatantId,
  facts: { readonly cover?: "total" },
): readonly BattleTargetSpatialFact[] =>
  leap === undefined || request === undefined
    ? []
    : [
        {
          kind: "spellLeapTargetWithinRange",
          previousTargetId: leap.previousTargetId,
          targetId,
          sourceProcedureRef: request.sourceProcedureRef,
          rangeFeet: leap.rangeFeet,
          ...facts,
        },
      ];

export const attackFacts = (
  { actorId, selection, targetConstraint }: NonNullable<Choice["attack"]>,
  targetId: CombatantId,
  distanceFeet: MovementFeet,
  cover?: "total",
): readonly BattleTargetSpatialFact[] => [
  {
    kind: "attackTargetDistance",
    actorId,
    targetId,
    distanceFeet,
    ...(cover === undefined ? {} : { cover }),
    ...selection,
  },
  ...(targetConstraint.kind === "rangedRange"
    ? [
        {
          kind: "rangedAttackEnemyProximity",
          attackerId: actorId,
          procedureRef: selection.procedureRef,
          enemies: [],
        } as const,
      ]
    : []),
];

/** Whoever could react to the damage sees where it comes from. */
export const damageReactionFacts = ({
  damageTakenReactionRequests = undefined,
}: Pick<Choice, "damageTakenReactionRequests">): readonly Extract<
  BattleTargetSpatialFact,
  { readonly kind: "damageSourceWithinReactionRange" }
>[] =>
  (damageTakenReactionRequests ?? []).map(
    ({ requiresVisibleSource: _asked, ...fact }) => ({
      ...fact,
      reactorCanSeeSource: true,
    }),
  );

/** The sight facts the question asks for about this creature, if it does. */
export const askedSight = (
  request: Choice["targetSightRequest"],
  targetId: CombatantId,
): Pick<SpellFact, "targetSightFacts"> =>
  request?.sightFactsRequiredFor.includes(targetId) === true
    ? { targetSightFacts: SEEN }
    : {};
