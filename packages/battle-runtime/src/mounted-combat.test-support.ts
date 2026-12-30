// Battles in which a caster rides the steed of Find Steed.
import { battleCreatureStateWithKnockOutPreservedConditions } from "./battle-reducer/creature-state-execution.ts";
import {
  applyCondition,
  hasCondition,
} from "@dnd/shared-algebras/conditions-algebra";
import { DieRollResult, movementFeet, type Condition } from "@dnd/shared/types";
import {
  answered,
  begun,
  commandAct,
  openedPlay,
  onlyHole,
  playedThrough,
  submitToBattle,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  damageRollFillWithGroups,
  interruptDecisionFill,
  movementFill,
  readyDeclarationFillForTest,
  savingThrowOutcomeFill,
  testMovementPath,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import type { BattleCreatureState } from "./battle-state-execution.ts";
import type { BattleMountAction } from "./battle-subjects.ts";
import {
  actOf,
  findSteedUnitId,
  steedBattle,
  steedId,
  withSteed,
} from "./find-steed.test-support.ts";
import { gaseousFormUnitId } from "./gaseous-form.test-support.ts";
import {
  battleTablePositionId,
  discoverBattleActs,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeCommand,
  type BattleRuntimeSession,
  type CombatantId,
} from "./index.ts";
import {
  catalogStatBlocks,
  POLYMORPH,
  polymorphed,
} from "./polymorph.test-support.ts";
import {
  resilientSphereCast,
  resilientSphereUnitId,
} from "./resilient-sphere.test-support.ts";
import {
  commandUnitId,
  spellCasterId,
  spellTargetId,
  thunderwaveUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  accompaniedTeleportationFill,
  knownWillingSpellTargetFill,
  maybeSpellAct,
  selfOriginCubePushArea,
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

export const riderId = spellCasterId;
type SteedBattle = Parameters<typeof steedBattle>[0];

/** The caster's turn, with its steed beside it. */
export const besideSteed = (input: SteedBattle = {}): BattlePlay =>
  openedPlay(withSteed(steedBattle(input)));

/** The caster's turn, on its steed. */
export const onSteed = (input: SteedBattle = {}): BattlePlay =>
  commanded(besideSteed(input), "mountCreature");

export const dimensionDoorUnitId = "dimension_door";
const blinkUnitId = "blink";

/** The foe has a spell for each of its turns in a long fight. */
const CASTING_FOE: SteedBattle = {
  targetSpellcasting: {
    ...wizardSpellcasting({
      preparedSpells: [
        commandUnitId,
        thunderwaveUnitId,
        gaseousFormUnitId,
        resilientSphereUnitId,
        dimensionDoorUnitId,
        POLYMORPH,
      ].map((unitId) => spellRecord(unitId)),
      spellSlots: [
        { spellLevel: 1, count: 4 },
        { spellLevel: 2, count: 4 },
        { spellLevel: 3, count: 1 },
        { spellLevel: 4, count: 5 },
      ],
    }),
    shapeShiftStatBlocks: catalogStatBlocks,
  },
};
export const besideSteedAndCaster = (): BattlePlay => besideSteed(CASTING_FOE);

/** A Small caster's turn beside its steed, once it has cast Blink. */
export function blinkingBesideSteedAndCaster(): BattlePlay {
  const play = nextRound(
    besideSteed({
      ...CASTING_FOE,
      preparedSpells: [findSteedUnitId, blinkUnitId].map((unitId) =>
        spellRecord(unitId),
      ),
      spellSlots: [
        { spellLevel: 2, count: 1 },
        { spellLevel: 3, count: 1 },
      ],
    }),
  );
  return begun(
    withCreature(play, riderId, (rider) => ({ ...rider, size: "small" })),
    spellAct({ session: play.session, spellId: blinkUnitId, slotLevel: 3 }),
  );
}
export const onSteedBesideCaster = (): BattlePlay => onSteed(CASTING_FOE);

/**
 * The foe's Thunderwave over the rider and its steed. Those that it pushes
 * failed their saves.
 */
export function thunderwaved(
  play: BattlePlay,
  pushed: readonly CombatantId[],
): BattlePlay {
  const cast = (slotLevel: number) =>
    maybeSpellAct({
      session: play.session,
      spellId: thunderwaveUnitId,
      slotLevel,
    });
  const lowest = cast(1);
  const act = lowest ?? cast(2);
  if (act === undefined) throw new Error("The foe can't cast Thunderwave.");
  return playedThrough(play, act, (hole) =>
    hole.kind === "savingThrowOutcome"
      ? {
          kind: hole.kind,
          holeId: hole.holeId,
          value: {
            area: {
              ...selfOriginCubePushArea([riderId, steedId], pushed),
              originAnchorId: spellTargetId,
            },
            outcomes: [riderId, steedId].map((targetId) => ({
              targetId,
              succeeded: !pushed.includes(targetId),
              withoutRoll: true as const,
            })),
          },
        }
      : damageRollFillWithGroups(hole, [
          lowest === undefined ? [1, 1, 1] : [1, 1],
        ]),
  );
}

/** The foe's Gaseous Form on a creature that is willing. */
export const turnedToMist = (
  play: BattlePlay,
  targetId: CombatantId,
): BattlePlay =>
  playedThrough(
    play,
    spellAct({
      session: play.session,
      spellId: gaseousFormUnitId,
      slotLevel: 3,
    }),
    (hole) =>
      knownWillingSpellTargetFill(
        requireHole([hole], "targetChoice"),
        gaseousFormUnitId,
        spellTargetId,
        targetId,
      ),
  );

/** The foe's Resilient Sphere, against which the creature fails its save. */
export const enclosed = (
  { session }: BattlePlay,
  targetId: CombatantId,
): BattlePlay =>
  openedPlay(resilientSphereCast(session, targetId, "failed", spellTargetId));

/** A Beast of Challenge Rating 0 that is larger than a Small rider. */
export const HYENA = "stat_block_hyena";

/** The foe's Polymorph, against which the steed fails its save. */
export const steedMadeBeast = ({ session }: BattlePlay): BattlePlay =>
  openedPlay(polymorphed(session, HYENA, steedId, spellTargetId));

/** Dimension Door of whoever's turn it is, which brings a willing creature. */
export const broughtAlong = (
  play: BattlePlay,
  companionId: CombatantId,
): BattlePlay =>
  playedThrough(
    play,
    spellAct({
      session: play.session,
      spellId: dimensionDoorUnitId,
      slotLevel: 4,
    }),
    (hole) =>
      accompaniedTeleportationFill(
        requireHole([hole], "accompaniedTeleportation"),
        {
          companion: {
            combatantId: companionId,
            disposition: "willing",
            destinationId: battleTablePositionId("brought-along"),
            distanceFromCasterFeet: movementFeet(5),
            distanceFromDestinationFeet: movementFeet(5),
            magicSuppressionTransit: [],
          },
        },
      ),
  );

/** The rider's Ready action, for a movement. */
export const movementReadied = (play: BattlePlay): BattlePlay =>
  playedThrough(
    play,
    actOf(
      play.session,
      ({ subject }) => subject.tag === "action" && subject.action === "ready",
    ),
    (hole) =>
      readyDeclarationFillForTest(hole, "the foe acts", { kind: "movement" }),
  );

/** The Reaction window for its Readied movement once the foe acts, or null. */
export function readiedMovementOf(play: BattlePlay) {
  const report = commandAct(play, "reportReadyTrigger");
  if (report === undefined) return null;
  const opened = submitToBattle(play.session, null, {
    kind: "ordinarySubject",
    subject: report.subject,
    fills: [],
  });
  // Nobody can respond.
  if (opened.tag === "settled") return null;
  if (opened.tag !== "needsHoles")
    throw new Error(`Expected a Reaction window, got ${opened.tag}.`);
  const { frontier } = opened.resolution.envelope;
  if (frontier.kind !== "interruptDecision")
    throw new Error(`Expected a Reaction window, got ${frontier.kind}.`);
  const holes = frontier.choices.flatMap((choice) =>
    choice.kind === "nestedProcedure" ? choice.initialHoles : [],
  );
  return {
    opened,
    decision: frontier.decisionHole,
    movement: requireHole(holes, "movement"),
  };
}

/** The Readied movement that the caster releases as a Reaction. */
export function tryReadiedMovement(play: BattlePlay, feet: number) {
  const window = readiedMovementOf(play);
  if (window === null) throw new Error("No Readied movement to release.");
  const { opened, decision, movement } = window;
  return submitToBattle(opened.resolution.session, opened.transaction, {
    kind: "interruptDecision",
    fill: interruptDecisionFill(decision, {
      kind: "resolve",
      responderId: riderId,
      choice: {
        kind: "releaseReadiedMovement",
        fills: [
          movementFill(movement, {
            path: testMovementPath({
              distanceFeet: feet,
              activity: isProne(play, riderId) ? "crawling" : "ordinary",
            }),
            provokedOpportunityAttacks: [],
          }),
        ],
      },
    }),
  });
}

export function readiedMovementReleased(
  play: BattlePlay,
  feet: number,
): BattlePlay {
  const result = tryReadiedMovement(play, feet);
  if (result.tag !== "settled")
    throw new Error(`Expected the movement to settle, got ${result.tag}.`);
  return openedPlay(result.session);
}

export const commandedToHalt = (
  play: BattlePlay,
  targetId: CombatantId,
): BattlePlay => givenOrder(play, targetId, "halt");

/** The foe's Command, against which the creature fails its save. */
export function givenOrder(
  play: BattlePlay,
  targetId: CombatantId,
  order: "halt" | "flee",
): BattlePlay {
  const act = discoverBattleActs(play.session).find(
    ({ subject, initialHoles }) =>
      subject.actorId === spellTargetId &&
      initialHoles.some(({ kind }) => kind === "compelledBehaviorOptionChoice"),
  );
  if (act === undefined) throw new Error("The foe can't cast Command.");
  return playedThrough(play, act, (hole) => {
    if (hole.kind === "compelledBehaviorOptionChoice")
      return { kind: hole.kind, holeId: hole.holeId, value: order };
    if (hole.kind === "savingThrowOutcome")
      return savingThrowOutcomeFill(hole, [{ targetId, succeeded: false }]);
    return spellTargetListFill(
      requireHole([hole], "spellTargetList"),
      spellTargetId,
      commandUnitId,
      [targetId],
    );
  });
}

type Answers = {
  readonly feet?: number;
  /** The rider's saving throw against falling off, a success if left out. */
  readonly total?: number;
  /** Whether the rider's Blink takes it away as its turn ends. */
  readonly vanishes?: boolean;
};

/** The table's answers to what a turn of the rider and its steed asks. */
export function mountedAnswer(
  play: BattlePlay,
  hole: BattleHole,
  { feet = 0, total = Infinity, vanishes = false }: Answers = {},
): BattleFill {
  if (hole.kind === "movement")
    return {
      kind: "movement",
      holeId: hole.holeId,
      value: {
        speedKind: "walk",
        path: testMovementPath({
          distanceFeet: feet,
          activity: isProne(play, moverOf(play)) ? "crawling" : "ordinary",
        }),
        provokedOpportunityAttacks: [],
      },
    };
  if (hole.kind === "savingThrowOutcome")
    return savingThrowOutcomeFill(hole, [
      { targetId: riderId, succeeded: total >= fixedDcOf(hole) },
    ]);
  if ("turnEndEtherealPhase" in hole) {
    const { phasesOnAtLeast } = hole.turnEndEtherealPhase.roll;
    return {
      kind: "rolledDice",
      holeId: hole.holeId,
      value: [
        {
          results: [
            DieRollResult(vanishes ? phasesOnAtLeast : phasesOnAtLeast - 1),
          ],
        },
      ],
    };
  }
  if ("mountReachRequest" in hole)
    return {
      kind: "targetSpatialFacts",
      holeId: hole.holeId,
      spatialFacts: [hole.mountReachRequest],
    };
  throw new Error(`No answer to ${hole.kind}.`);
}

/** The DC the battle asks to beat, so that a wrong one shows. */
function fixedDcOf({
  dc,
}: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>): number {
  if (dc.kind !== "fixed")
    throw new Error(`Expected a fixed DC, got ${dc.kind}.`);
  return Number(dc.dc);
}

/** The creature that the open movement moves. */
function moverOf(play: BattlePlay): CombatantId {
  const subject = play.pending?.subject;
  if (subject?.tag !== "runtimeCommand")
    throw new Error("Expected a movement.");
  const { actorId, command } = subject;
  const mountId = creature(play, actorId).riding?.mountId;
  return command === "moveMount" && mountId !== undefined ? mountId : actorId;
}

export const isProne = (play: BattlePlay, id: CombatantId): boolean =>
  hasCondition(
    combatantConditions(play.session.state, creature(play, id)),
    "prone",
  );

export function offered(
  play: BattlePlay,
  command: BattleRuntimeCommand,
): AvailableBattleAct {
  const act = commandAct(play, command);
  if (act === undefined) throw new Error(`${command} isn't offered.`);
  return act;
}

export const commanded = (
  play: BattlePlay,
  command: BattleRuntimeCommand,
  answers: Answers = {},
): BattlePlay => {
  let current = begun(play, offered(play, command));
  while (current.pending !== null)
    current = answered(
      current,
      mountedAnswer(current, onlyHole(current), answers),
    );
  return current;
};

export const nextRound = (play: BattlePlay): BattlePlay =>
  commanded(commanded(commanded(play, "endTurn"), "endTurn"), "endTurn");

export const mountActionAct = (
  { session }: BattlePlay,
  mountAction: BattleMountAction,
): AvailableBattleAct | undefined =>
  discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "directMount" &&
      subject.mountAction === mountAction,
  );

export function mountActed(
  play: BattlePlay,
  mountAction: BattleMountAction,
): BattlePlay {
  const act = mountActionAct(play, mountAction);
  if (act === undefined) throw new Error(`${mountAction} isn't offered.`);
  return begun(play, act);
}

/** The battle with a creature changed by hand, while it asks for nothing. */
export function withCreature(
  { session }: BattlePlay,
  id: CombatantId,
  change: (creature: BattleCreatureState) => BattleCreatureState,
): BattlePlay {
  const { state } = session;
  return openedPlay(
    battleRuntimeSessionWithState(session, {
      ...state,
      combatants: new Map(state.combatants).set(
        id,
        change(requireCombatant(state, id)),
      ),
    }),
  );
}

export const withCondition = (
  play: BattlePlay,
  id: CombatantId,
  condition: Condition,
): BattlePlay =>
  withCreature(play, id, (creature) =>
    battleCreatureStateWithKnockOutPreservedConditions(
      creature,
      applyCondition(creature.standaloneConditions, condition),
    ),
  );

export const creature = (
  { session }: BattlePlay,
  id: CombatantId,
): BattleCreatureState => requireCombatant(session.state, id);

export const isRiding = (
  play: BattlePlay | BattleRuntimeSession,
  id: CombatantId = riderId,
): boolean => {
  const { state } = "session" in play ? play.session : play;
  return requireCombatant(state, id).riding?.mountId === steedId;
};
