// Battles in which a caster rides the steed of Find Steed.
import { battleCreatureStateWithKnockOutPreservedConditions } from "./battle-reducer/creature-state-execution.ts";
import {
  applyCondition,
  hasCondition,
} from "@dnd/shared-algebras/conditions-algebra";
import type { Condition } from "@dnd/shared/types";
import {
  answered,
  begun,
  commandAct,
  openedPlay,
  onlyHole,
  playedThrough,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  savingThrowOutcomeFill,
  testMovementPath,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type { BattleCreatureState } from "./battle-state-execution.ts";
import type { BattleMountAction } from "./battle-subjects.ts";
import { steedBattle, steedId, withSteed } from "./find-steed.test-support.ts";
import {
  discoverBattleActs,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeCommand,
  type BattleRuntimeSession,
  type CombatantId,
} from "./index.ts";
import {
  commandUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellTargetListFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

export const riderId = spellCasterId;
/** The least total of a saving throw that keeps the rider on its mount. */
const STAYS = 10;

type SteedBattle = Parameters<typeof steedBattle>[0];

/** The caster's turn, with its steed beside it. */
export const besideSteed = (input: SteedBattle = {}): BattlePlay =>
  openedPlay(withSteed(steedBattle(input)));

/** The caster's turn, on its steed. */
export const onSteed = (input: SteedBattle = {}): BattlePlay =>
  commanded(besideSteed(input), "mountCreature");

/** The foe has Command, for each of its turns in a long fight. */
const COMMANDING_FOE: SteedBattle = {
  targetSpellcasting: wizardSpellcasting({
    preparedSpells: [spellRecord(commandUnitId)],
    spellSlots: [
      { spellLevel: 1, count: 4 },
      { spellLevel: 2, count: 4 },
    ],
  }),
};
export const besideCommandedSteed = (): BattlePlay =>
  besideSteed(COMMANDING_FOE);
export const onCommandedSteed = (): BattlePlay => onSteed(COMMANDING_FOE);

/** The foe's Command to halt, against which the creature fails its save. */
export function commandedToHalt(
  play: BattlePlay,
  targetId: CombatantId,
): BattlePlay {
  const act = discoverBattleActs(play.session).find(
    ({ subject, initialHoles }) =>
      subject.actorId === spellTargetId &&
      initialHoles.some(({ kind }) => kind === "compelledBehaviorOptionChoice"),
  );
  if (act === undefined) throw new Error("The foe can't cast Command.");
  return playedThrough(play, act, (hole) => {
    if (hole.kind === "compelledBehaviorOptionChoice")
      return { kind: hole.kind, holeId: hole.holeId, value: "halt" };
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
  /** The rider's saving throw against falling off. */
  readonly total?: number;
};

/** The table's answers to what mounting, moving and staying mounted ask. */
export function mountedAnswer(
  play: BattlePlay,
  hole: BattleHole,
  { feet = 0, total = STAYS }: Answers = {},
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
      { targetId: riderId, succeeded: total >= STAYS },
    ]);
  if ("mountReachRequest" in hole)
    return {
      kind: "targetSpatialFacts",
      holeId: hole.holeId,
      spatialFacts: [hole.mountReachRequest],
    };
  throw new Error(`No answer to ${hole.kind}.`);
}

/** The creature that the open movement moves. */
function moverOf({ pending }: BattlePlay): CombatantId {
  const subject = pending?.subject;
  if (subject?.tag !== "runtimeCommand")
    throw new Error("Expected a movement.");
  return subject.command === "moveMount" ? steedId : subject.actorId;
}

export const isProne = (play: BattlePlay, id: CombatantId): boolean =>
  hasCondition(creature(play, id).standaloneConditions, "prone");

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
