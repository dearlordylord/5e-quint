// The Bonus Actions of a creature that a spell brought, mostly those of Find
// Steed's, and how the table answers them.
import {
  begun,
  openedPlay,
  playedThrough,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import {
  battleEffectExecutionRefForTest,
  battleProcedureExecutionRefForTest,
  damageRollFillWithGroups,
  savingThrowOutcomeFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  damaged,
  FORMS,
  snapshotOf,
  steedBattle,
  steedId,
  withSteed,
} from "./find-steed.test-support.ts";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import { movementFeet, type Condition } from "@dnd/shared/types";
import {
  battleTablePositionId,
  discoverBattleActs,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
  type CombatantId,
} from "./index.ts";
import {
  commanded,
  creature,
  enclosed,
  riderId,
  withCreature,
} from "./mounted-combat.test-support.ts";
import {
  slowUnitId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { resilientSphereUnitId } from "./resilient-sphere.test-support.ts";
import { linkedCreaturesDistance } from "./linked-creatures-distance.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

export const cureWoundsId = "cure_wounds";
type SteedBattle = Parameters<typeof steedBattle>[0];
export type SteedForm = keyof typeof FORMS;

export const ended = (play: BattlePlay): BattlePlay =>
  commanded(play, "endTurn");
export const hpOf = ({ session }: BattlePlay, id: CombatantId): number =>
  Number(snapshotOf(session, id).hp);
export const withHitPoints = (
  play: BattlePlay,
  id: CombatantId,
  hp: number,
): BattlePlay => openedPlay(damaged(play.session, id, hp));

/** The caster's turn, beside its steed of this kind. */
export const beside = (
  form: SteedForm,
  input: SteedBattle = {},
  slotLevel = 2,
): BattlePlay =>
  openedPlay(
    withSteed(steedBattle(input), { formOrdinal: FORMS[form] }, slotLevel),
  );

/** The caster's turn, on its steed of this kind. */
export const riding = (
  form: SteedForm,
  input: SteedBattle = {},
  slotLevel = 2,
): BattlePlay => commanded(beside(form, input, slotLevel), "mountCreature");

/** The foe can cast Cure Wounds four times, Slow and Resilient Sphere once. */
export const SPELLCASTING_FOE: SteedBattle = {
  targetSpellcasting: wizardSpellcasting({
    preparedSpells: [cureWoundsId, slowUnitId, resilientSphereUnitId].map(
      (unitId) => spellRecord(unitId),
    ),
    spellSlots: [
      { spellLevel: 1, count: 4 },
      { spellLevel: 3, count: 1 },
      { spellLevel: 4, count: 1 },
    ],
  }),
};

export const bonusActionAct = ({
  session,
}: BattlePlay): AvailableBattleAct | undefined =>
  discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "takeStatBlockBonusAction",
  );

export function bonusActionBegun(play: BattlePlay): BattlePlay {
  const act = bonusActionAct(play);
  if (act === undefined) throw new Error("The creature has no Bonus Action.");
  return begun(play, act);
}

type Answers = {
  readonly targetId?: CombatantId;
  readonly dice?: readonly number[];
  readonly succeeded?: boolean;
  readonly feet?: number;
  /** How near the table says that the target is; what the rule asks if omitted. */
  readonly targetWithinFeet?: number;
};

/** What the table says when the creature takes its Bonus Action. */
export function bonusActionAnswer(
  hole: BattleHole,
  {
    targetId = spellTargetId,
    dice = [3, 4],
    succeeded = false,
    feet = 60,
    targetWithinFeet,
  }: Answers = {},
): BattleFill {
  if (
    hole.kind === "targetChoice" &&
    hole.targetSpatialFactRequest?.kind === "unitFeatureTargetWithinRange"
  )
    return {
      kind: "targetChoice",
      holeId: hole.holeId,
      value: targetId,
      spatialFacts: [{ ...hole.targetSpatialFactRequest, targetId }],
    };
  if (hole.kind === "rolledDice") return damageRollFillWithGroups(hole, [dice]);
  if (hole.kind === "savingThrowOutcome" && "targetSpatialFactRequest" in hole)
    return {
      ...savingThrowOutcomeFill(hole, [{ targetId, succeeded }]),
      spatialFacts: [
        {
          ...hole.targetSpatialFactRequest,
          targetId,
          rangeFeet:
            targetWithinFeet === undefined
              ? hole.targetSpatialFactRequest.rangeFeet
              : movementFeet(targetWithinFeet),
        },
      ],
    };
  if (hole.kind === "teleportDestination")
    return {
      kind: "teleportDestination",
      holeId: hole.holeId,
      value: {
        kind: hole.destinationKind,
        actorId: hole.actorId,
        sourceProcedureRef: hole.sourceProcedureRef,
        destinationId: battleTablePositionId("steed-destination"),
        distanceFeet: movementFeet(feet),
        magicSuppressionTransit: [],
      },
    };
  throw new Error(`No answer to ${hole.kind}.`);
}

export function bonusActionTaken(
  play: BattlePlay,
  answers: Answers = {},
): BattlePlay {
  const act = bonusActionAct(play);
  if (act === undefined) throw new Error("The creature has no Bonus Action.");
  return playedThrough(play, act, (hole) => bonusActionAnswer(hole, answers));
}

/** Cure Wounds of the acting creature on the rider, for these dice. */
export function curedRider(
  play: BattlePlay,
  casterId: CombatantId,
  dice: readonly number[],
): BattlePlay {
  const act = spellAct({
    session: play.session,
    spellId: cureWoundsId,
    slotLevel: 1,
  });
  return playedThrough(play, act, (hole) =>
    hole.kind === "targetChoice"
      ? spellTargetFill(hole, cureWoundsId, casterId, riderId)
      : damageRollFillWithGroups(hole, [dice]),
  );
}

/** How far the rider is from its steed, for the healing it may share. */
export function sharedAt(hole: BattleHole, distanceFeet: number): BattleFill {
  if (!("linkedEffectSeparation" in hole))
    throw new Error("Expected the distance to the steed.");
  return {
    kind: "targetSpatialFacts",
    holeId: hole.holeId,
    spatialFacts: [
      linkedCreaturesDistance(hole.linkedEffectSeparation, distanceFeet),
    ],
  };
}

/** The caster's turn, with its steed in the Resilient Sphere of the foe. */
export function besideEnclosedSteed(
  form: SteedForm,
  input: SteedBattle = {},
): BattlePlay {
  const start = beside(form, { ...input, ...SPELLCASTING_FOE });
  return ended(enclosed(ended(ended(start)), steedId));
}

/** The steed under a foe's effect that limits its turns. */
export const withLimitedSteed = (
  play: BattlePlay,
  kind: "noActionOrBonusAction" | "moveActionOrBonusAction",
): BattlePlay =>
  withCreature(play, steedId, (steed) => ({
    ...steed,
    activeEffects: [
      ...steed.activeEffects,
      {
        kind: "condition",
        effectRef: battleEffectExecutionRefForTest("steed-poison"),
        sourceProcedureRef: battleProcedureExecutionRefForTest("steed-poison"),
        sourceCombatantId: spellTargetId,
        conditions: ["poisoned"],
        end: { kind: "expiry" },
        turnStartDamage: null,
        turnRestriction: { kind },
        speed: null,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(100) },
      },
    ],
  }));

/** From the caster's turn to its next, with the foe's Slow on the steed. */
export function withSlowedSteed(play: BattlePlay): BattlePlay {
  const foesTurn = ended(ended(play));
  const act = spellAct({
    session: foesTurn.session,
    spellId: slowUnitId,
    slotLevel: 3,
  });
  return ended(
    playedThrough(foesTurn, act, ({ holeId }) => ({
      kind: "savingThrowOutcome",
      holeId,
      value: {
        area: {
          kind: "saveGatedTurnConstraintBundleArea",
          originAnchorId: spellTargetId,
          affectedTargetIds: [steedId],
          cubeSideFeet: 40,
          affectedCreatureWitnesses: [
            { targetId: steedId, inCube: true, chosenByCaster: true },
          ],
        },
        outcomes: [{ targetId: steedId, succeeded: false, withoutRoll: true }],
      },
    })),
  );
}

const has =
  (condition: Condition) =>
  (play: BattlePlay, id: CombatantId): boolean =>
    hasCondition(
      combatantConditions(play.session.state, creature(play, id)),
      condition,
    );
export const isFrightened = has("frightened");
export const isPoisoned = has("poisoned");
