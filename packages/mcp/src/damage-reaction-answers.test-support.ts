// What the table answers to the questions of attacks, spells and their Reactions.
import { Schema } from "effect";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  CASTER,
  ifAsked,
  type Json,
} from "./damage-reaction-table.test-support.ts";

const AttackTargetHoleSchema = Schema.Struct({
  attack: Schema.Struct({
    actorId: Schema.String,
    selection: JsonSchema,
    targetConstraint: Schema.Struct({ kind: Schema.String }),
  }),
});

/** Names the attack's target and answers the facts its question asks for. */
export const attacksFrom =
  (
    targetId: string,
    place: number | { readonly distanceFeet: number; readonly cover: string },
    reports: (hole: Json) => readonly Json[] = () => [],
  ): Answer =>
  (hole) => {
    if (hole.kind !== "targetChoice" || hole.attack === undefined)
      return undefined;
    const { attack } = Schema.decodeUnknownSync(AttackTargetHoleSchema)(hole);
    return {
      value: targetId,
      spatialFacts: [
        {
          kind: "attackTargetDistance",
          actorId: attack.actorId,
          targetId,
          ...(typeof place === "number" ? { distanceFeet: place } : place),
          ...attack.selection,
        },
        ...(attack.targetConstraint.kind === "rangedRange"
          ? [
              {
                kind: "rangedAttackEnemyProximity",
                attackerId: attack.actorId,
                procedureRef: attack.selection.procedureRef,
                enemies: [],
              },
            ]
          : []),
        ...reports(hole),
      ],
    };
  };

const ReactionRequestsSchema = Schema.Struct({
  damageTakenReactionRequests: Schema.NonEmptyArray(
    Schema.Struct({
      kind: Schema.String,
      reactorId: Schema.String,
      damageSourceId: Schema.String,
      sourceProcedureRef: Schema.String,
      rangeFeet: Schema.Number,
      requiresVisibleSource: Schema.Boolean,
    }),
  ),
});

const reportsSources =
  (seen: boolean) =>
  (hole: Json): readonly Json[] =>
    Schema.decodeUnknownSync(ReactionRequestsSchema)(
      hole,
    ).damageTakenReactionRequests.map(
      ({ requiresVisibleSource: _asked, ...fact }) => ({
        ...fact,
        reactorCanSeeSource: seen,
      }),
    );

/** Reports every damage source the question asks about as near and seen. */
export function reportsAsAsked(hole: Json): readonly Json[] {
  return reportsSources(true)(hole);
}

/** Reports every damage source the question asks about as near, but unseen. */
export const reportsAsUnseen = reportsSources(false);

const SpellTargetHoleSchema = Schema.Struct({
  spellTargetSpatialFactRequest: Schema.Struct({
    casterId: Schema.String,
    sourceProcedureRef: Schema.String,
    requiresEnemyProximityQualification: Schema.optionalKey(Schema.Boolean),
    requiresKnownWillingTarget: Schema.optionalKey(Schema.Boolean),
    asksWhetherTargetIsWilling: Schema.optionalKey(Schema.Boolean),
  }),
});

/**
 * Chooses a spell's target within its range, or where `place` puts it. A
 * creature that has to be willing is, if the question asks. Reports what `reports` says.
 */
export const castsAt =
  (
    targetId: string,
    reports: (hole: Json) => readonly Json[] = () => [],
    place: { readonly distanceFeet?: number; readonly cover?: string } = {},
  ): Answer =>
  (hole) => {
    if (hole.kind !== "targetChoice" || hole.attack !== undefined)
      return undefined;
    const { casterId, sourceProcedureRef, ...asked } = Schema.decodeUnknownSync(
      SpellTargetHoleSchema,
    )(hole).spellTargetSpatialFactRequest;
    const chosen = { casterId, targetId, sourceProcedureRef };
    return {
      value: targetId,
      spatialFacts: [
        { kind: "spellTarget", ...chosen, ...place },
        ...(asked.requiresEnemyProximityQualification === true
          ? [
              {
                kind: "rangedAttackEnemyProximity",
                attackerId: casterId,
                procedureRef: sourceProcedureRef,
                enemies: [],
              },
            ]
          : []),
        ...(asked.requiresKnownWillingTarget === true && targetId !== casterId
          ? [{ kind: "spellTargetKnownWilling", ...chosen }]
          : []),
        ...reports(hole),
      ],
    };
  };

/** Casts at a creature that wants the spell, which the table says if it is asked. */
export const castsAtWilling = (targetId: string): Answer =>
  castsAt(targetId, (hole) => {
    const { casterId, sourceProcedureRef, asksWhetherTargetIsWilling } =
      Schema.decodeUnknownSync(SpellTargetHoleSchema)(
        hole,
      ).spellTargetSpatialFactRequest;
    return asksWhetherTargetIsWilling === true
      ? [
          {
            kind: "spellTargetKnownWilling",
            casterId,
            targetId,
            sourceProcedureRef,
          },
        ]
      : [];
  });

const DECLINED_REROLLS: Json = {
  d20TestRerolls: [
    { kind: "decline", effectKind: "failed_saving_throw_reaction_reroll" },
  ],
};

/**
 * The target fails the save, with Advantage where the question lists it. A
 * Bard who could have the save rolled again (Countercharm) declines.
 */
export const failsSave = (targetId: string, area?: Json): Answer =>
  rollsSave(targetId, { succeeded: false, face: 2 }, area);

/** The target succeeds on the save, with Advantage where the question lists it. */
export const succeedsOnSave = (targetId: string): Answer =>
  rollsSave(targetId, { succeeded: true, face: 19 });

const rollsSave =
  (
    targetId: string,
    { succeeded, face }: { readonly succeeded: boolean; readonly face: number },
    area?: Json,
  ): Answer =>
  (hole) =>
    hole.kind === "savingThrowOutcome"
      ? {
          value: {
            ...(area === undefined ? {} : { area }),
            outcomes: [
              {
                targetId,
                succeeded,
                d20TestRoll: hasAdvantage(hole, targetId)
                  ? {
                      tag: "multiple",
                      first: face,
                      second: face,
                      rollMode: "advantage",
                    }
                  : { tag: "single", naturalD20: face },
                ...(Array.isArray(hole.failedSavingThrowReactionRerolls)
                  ? DECLINED_REROLLS
                  : {}),
              },
            ],
          },
        }
      : undefined;

const hasAdvantage = (hole: Json, targetId: string): boolean =>
  Schema.decodeUnknownSync(
    Schema.Struct({
      targetRollModes: Schema.Array(
        Schema.Struct({ targetId: Schema.String, rollMode: Schema.String }),
      ),
    }),
  )(hole).targetRollModes.some(
    (mode) => mode.targetId === targetId && mode.rollMode === "advantage",
  );

export const hits: Answer = (hole) =>
  hole.kind === "attackRoll" ? { value: rolled(hole, 25, 15) } : undefined;

/** The roll, with two equal dice for Advantage and Disadvantage. */
const rolled = ({ rollMode }: Json, total: number, face: number): Json => ({
  total,
  d20TestRoll:
    rollMode === "advantage" || rollMode === "disadvantage"
      ? { tag: "multiple", first: face, second: face, rollMode }
      : { tag: "single", naturalD20: face },
});

/** Every attack roll comes to this total, on a 10. */
export const rolls =
  (total: number): Answer =>
  (hole) =>
    hole.kind === "attackRoll" ? { value: rolled(hole, total, 10) } : undefined;

export const misses: Answer = (hole) =>
  hole.kind === "attackRoll" ? { value: rolled(hole, 5, 2) } : undefined;

const DiceSchema = Schema.Struct({
  damageDice: Schema.Struct({
    groups: Schema.Array(
      Schema.Struct({ dice: Schema.Number, dieSize: Schema.Number }),
    ),
  }),
});

export const rollsTwos: Answer = (hole) =>
  hole.kind === "rolledDice"
    ? {
        value: Schema.decodeUnknownSync(DiceSchema)(hole).damageDice.groups.map(
          ({ dice }) => ({
            results: Array<number>(dice).fill(2),
          }),
        ),
      }
    : undefined;

const RecklessRollHoleSchema = Schema.Struct({
  ongoingFeatureActivations: Schema.NonEmptyArray(
    Schema.Struct({ procedureRef: Schema.String }),
  ),
});

/** Hits with Reckless Attack, which the roll's question has to offer. */
export const hitsRecklessly =
  (rollMode: "advantage" | "normal"): Answer =>
  (hole) => {
    if (hole.kind !== "attackRoll") return undefined;
    const [{ procedureRef }] = Schema.decodeUnknownSync(RecklessRollHoleSchema)(
      hole,
    ).ongoingFeatureActivations;
    return {
      value: {
        total: 25,
        d20TestRoll:
          rollMode === "advantage"
            ? { tag: "multiple", first: 15, second: 15, rollMode }
            : { tag: "single", naturalD20: 15 },
        activatedOngoingFeatureProcedureRef: procedureRef,
      },
    };
  };

export const usesBrutalStrike: Answer = (hole) =>
  hole.kind === "unitFeatureDecision" && hole.label === "Use Brutal Strike"
    ? { value: "use" }
    : undefined;

export const choosesHamstringBlow: Answer = (hole) =>
  hole.kind === "triggeredUseDecision" &&
  Array.isArray(hole.choices) &&
  hole.choices.includes("hamstring_blow")
    ? { value: "hamstring_blow" }
    : undefined;

export const keepsListedOrder: Answer = (hole) =>
  hole.kind === "simultaneousEffectOrder"
    ? {
        value: {
          effects: Schema.decodeUnknownSync(
            Schema.Struct({
              effects: Schema.Array(
                Schema.Struct({
                  kind: Schema.String,
                  useRef: Schema.optionalKey(Schema.String),
                }),
              ),
            }),
          )(hole).effects,
        },
      }
    : undefined;

/** Rolls a spell's damage, whose question asks for no dice groups. */
export const rollsSpellDamage =
  (...results: readonly number[]): Answer =>
  (hole) =>
    hole.kind === "rolledDice" && hole.damageDice === undefined
      ? { value: [{ results }] }
      : undefined;

/** Sculpt Spells protects nobody from the Evoker's area. */
export const protectsNobody: Answer = (hole) =>
  hole.kind === "spellTargetList"
    ? { value: { targetIds: [] }, spatialFacts: [] }
    : undefined;

/** Takes no optional use the attack offers. */
export const declines: Answer = (hole) =>
  hole.kind === "unitFeatureDecision" || hole.kind === "triggeredUseDecision"
    ? { value: "decline" }
    : undefined;

/** The Concentration save, with two equal dice where it has Advantage. */
const concentrationSave =
  (succeeded: boolean, face: number): Answer =>
  (hole) =>
    hole.kind === "concentrationSavingThrow"
      ? {
          value: {
            succeeded,
            d20TestRoll: rolled(hole, face, face).d20TestRoll,
          },
        }
      : undefined;

export const keepsConcentration = concentrationSave(true, 15);
export const losesConcentration = concentrationSave(false, 2);

/** The creature that fell lands, and the fall deals it this much. */
export const landsFor =
  (amount: number): Answer =>
  (hole) =>
    hole.kind === "fallDamageLanding"
      ? { value: { kind: "rawFallDamage", amount } }
      : undefined;

const LeapHoleSchema = Schema.Struct({
  spellTargetSpatialFactRequest: Schema.Struct({
    sourceProcedureRef: Schema.String,
  }),
  spellLeapTargetSpatialFactRequest: Schema.Struct({
    previousTargetId: Schema.String,
    rangeFeet: Schema.Number,
  }),
});

/** Chromatic Orb leaps to a creature near its last target. */
export const leapsTo =
  (targetId: string, distanceFeet: number): Answer =>
  (hole) =>
    Schema.is(LeapHoleSchema)(hole)
      ? castsAt(
          targetId,
          () => [
            {
              kind: "spellLeapTargetWithinRange",
              targetId,
              sourceProcedureRef:
                hole.spellTargetSpatialFactRequest.sourceProcedureRef,
              ...hole.spellLeapTargetSpatialFactRequest,
            },
          ],
          { distanceFeet },
        )(hole)
      : undefined;

/** Says what the question beside a leap's target asks: nobody else is near. */
export const leapsToNobody: Answer = (hole) =>
  hole.noLeapTargetRequest === undefined
    ? undefined
    : { spatialFacts: [hole.noLeapTargetRequest] };

/** Gives each answer once, in this order. */
export function inTurn(...answers: readonly Answer[]): Answer {
  const left = [...answers];
  return Object.assign(
    (hole: Json) => {
      const fill = left[0]?.(hole);
      if (fill !== undefined) left.shift();
      return fill;
    },
    { isWaiting: () => left.length > 0 },
  );
}

export const AllocationHoleSchema = Schema.Struct({
  allocationCount: Schema.Number,
  spellTargetSpatialFactRequest: Schema.Struct({
    casterId: Schema.String,
    sourceProcedureRef: Schema.String,
  }),
});

/** Sends all of Magic Missile's darts at one creature, or none at all. */
export const sendsDartsAt =
  (
    targetId: string | undefined,
    place: { readonly cover?: string } = {},
  ): Answer =>
  (hole) => {
    if (hole.kind !== "spellTargetAllocation") return undefined;
    if (targetId === undefined)
      return { value: { allocations: [] }, spatialFacts: [] };
    const { allocationCount: count, spellTargetSpatialFactRequest: asked } =
      Schema.decodeUnknownSync(AllocationHoleSchema)(hole);
    const { casterId, sourceProcedureRef } = asked;
    return {
      value: { allocations: [{ targetId, count }] },
      spatialFacts: [
        {
          kind: "spellTarget",
          casterId,
          targetId,
          sourceProcedureRef,
          ...place,
        },
      ],
    };
  };

/** Teleports to an unoccupied space as far away as the spell allows. */
export const teleportsFarOff: Answer = (hole) =>
  hole.kind === "teleportDestination"
    ? {
        value: {
          kind: "unoccupiedVisibleDestination",
          actorId: hole.actorId,
          sourceProcedureRef: hole.sourceProcedureRef,
          destinationId: "across-the-room",
          distanceFeet: hole.maxDistanceFeet,
          magicSuppressionTransit: [],
        },
      }
    : undefined;

/** A trait that could leave the creature 1 Hit Point isn't used. */
export const dealsOrdinaryDamage: Answer = (hole) =>
  hole.kind === "attackDamageDisposition"
    ? { value: { kind: "ordinaryDamage" } }
    : undefined;

/** The questions of these answers' game, for what an attack offered. */
export const noting = (questions: Json[]): Answer =>
  ifAsked((hole) => {
    questions.push(hole);
    return undefined;
  });

/** Thunderwave catches these creatures and pushes each 10 feet away. */
export const thunderwaveArea = (
  originAnchorId: string,
  targetIds: readonly string[],
) => ({
  kind: "selfOriginCubePushArea",
  originAnchorId,
  affectedTargetIds: targetIds,
  creaturePushes: targetIds.map((targetId) => ({
    targetId,
    disposition: {
      kind: "pushed",
      distanceFeet: 10,
      destinationId: "ten-feet-away",
      provokesOpportunityAttacks: false,
    },
  })),
  unsecuredObjectPushes: [],
  audibleBoom: { sound: "thunderous boom", audibleRadiusFeet: 300 },
});

export const THUNDERWAVE_AREA = thunderwaveArea(CASTER, [BARBARIAN]);

export const FIREBALL_AREA = {
  kind: "pointOriginSphereSaveDamageArea",
  originAnchor: { kind: "combatant", combatantId: BARBARIAN },
  affectedTargetIds: [BARBARIAN],
  objectIgnitionFacts: [],
};
