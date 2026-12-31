// A caster holds a readied spell, and another creature a readied Ray of Frost
// for a failed save. A third one damages the spell's target, which sets the
// spell off; the Ray can then hit the caster while its spell is released. All
// of it goes through the host's transactions.
import { Match } from "effect";

import { battleActSpellPresentation } from "./battle-act-composition.ts";
import {
  begun,
  openedPlay,
  turnEnded,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import {
  attackRollFill,
  battleFrontierInterruptDecisionForState,
  concentrationSavingThrowFill,
  interruptDecisionFill,
  spellInvocationRefsEqualForTest,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionOperation,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  cantripSpellInvocationRef,
  combatantId,
  discoverBattleActs,
  spellSlotInvocationRef,
  type BattleFill,
  type BattleHole,
  type BattleInterruptDecision,
  type BattleReadiedSpellTrigger,
  type BattleRuntimeSession,
  type BattleState,
  type CombatantId,
  type SpellInvocationRef,
} from "./index.ts";
import {
  reopenedCast,
  type PendingCast,
} from "./spell-cast-reactions.test-support.ts";
import {
  mindSpikeUnitId,
  phantasmalKillerUnitId,
  rayOfFrostUnitId,
  sacredFlameUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  singleTargetSavingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const strikerId = combatantId("striker");
const watcherId = combatantId("watcher");
export const RELEASE_HIT_POINTS = 40;
/** What every damage die shows. */
const DAMAGE_DIE = 4;

const RELEASED_SPELLS = {
  mindSpike: spellSlotInvocationRef(mindSpikeUnitId, 2, "saveGatedDamage"),
  phantasmalKiller: spellSlotInvocationRef(
    phantasmalKillerUnitId,
    4,
    "saveGatedDamage",
  ),
  sacredFlame: cantripSpellInvocationRef(sacredFlameUnitId, "saveGatedDamage"),
} as const;
export type ReleasedSpell = keyof typeof RELEASED_SPELLS;

export type Release = {
  readonly spell: ReleasedSpell;
  readonly casterHp?: number;
  /** Whom the spell is released at, when it isn't the creature that was hit. */
  readonly targetId?: CombatantId;
};

const turnsEnded = (play: BattlePlay, turns: number): BattlePlay =>
  Array.from({ length: turns }).reduce<BattlePlay>(turnEnded, play);

/** The acting creature readies the spell, as the battle offers it. */
function readied(
  play: BattlePlay,
  spell: SpellInvocationRef,
  trigger: BattleReadiedSpellTrigger,
): BattlePlay {
  const act = discoverBattleActs(play.session).find((candidate) => {
    const presentation = battleActSpellPresentation(candidate);
    return (
      candidate.subject.tag === "actionSpell" &&
      candidate.subject.mode.tag === "ready" &&
      candidate.subject.mode.trigger === trigger &&
      presentation !== undefined &&
      spellInvocationRefsEqualForTest(presentation.invocation, spell)
    );
  });
  if (act === undefined) throw new Error("Expected to ready the spell.");
  return begun(play, act);
}

/** The striker's turn, with both spells readied. */
export function battleBeforeRelease(
  { spell, casterHp = RELEASE_HIT_POINTS }: Release,
  overrides: Partial<Parameters<typeof spellBattle>[0]> = {},
): BattleRuntimeSession {
  const session = spellBattle({
    cantrips: [spellRecord(sacredFlameUnitId)],
    preparedSpells: [
      spellRecord(mindSpikeUnitId),
      spellRecord(phantasmalKillerUnitId),
    ],
    spellSlots: [
      { spellLevel: 2, count: 1 },
      { spellLevel: 4, count: 1 },
    ],
    casterHp,
    casterMaxHp: RELEASE_HIT_POINTS,
    targetHp: RELEASE_HIT_POINTS,
    targetMaxHp: RELEASE_HIT_POINTS,
    extraTargetIds: [strikerId, watcherId],
    extraTargetSpellcasting: wizardSpellcasting({
      cantrips: [spellRecord(rayOfFrostUnitId)],
      preparedSpells: [],
    }),
    ...overrides,
  });
  const watched = readied(
    turnsEnded(openedPlay(session), 3),
    cantripSpellInvocationRef(rayOfFrostUnitId, "spellAttackDamage"),
    "saveFailed",
  );
  const held = readied(
    turnEnded(watched),
    RELEASED_SPELLS[spell],
    "afterDamage",
  );
  return turnsEnded(held, 2).session;
}

/** The battle, and the watcher's window if the release waits for it. */
export type ReleasePlay = {
  readonly state: BattleState;
  readonly window: PendingCast | null;
  /** Who was offered a Reaction, in order. */
  readonly offered: readonly CombatantId[];
};

/** The striker's hit sets the spell off. Stops at the watcher's window. */
export function released(
  session: BattleRuntimeSession,
  { targetId = spellTargetId }: Pick<Release, "targetId">,
  succeeded: boolean,
): ReleasePlay {
  return playedOn(
    settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: spellAct({ session, spellId: rayOfFrostUnitId }).subject,
        fills: [],
      },
    }),
    { targetId, succeeded },
  );
}

export type WatcherReaction = "declines" | "hits";

/** The watcher decides, in the battle that was saved and opened again. */
export function afterWatcher(
  { window }: ReleasePlay,
  reaction: WatcherReaction,
  keepsConcentration: boolean,
  targetId: CombatantId = spellTargetId,
): ReleasePlay {
  if (window === null) throw new Error("Expected the watcher's window.");
  const reopened = reopenedCast(window);
  return playedOn(
    settleBattleRuntimeTransaction({
      ...reopened,
      operation: decision(
        reopened.session,
        reaction === "hits"
          ? releases(watcherId, reopened.session.state)
          : { kind: "decline", responderId: watcherId },
      ),
    }),
    { targetId, succeeded: false, keepsConcentration },
  );
}

type TableAnswers = {
  readonly targetId: CombatantId;
  readonly succeeded: boolean;
  readonly keepsConcentration?: boolean;
};

type Asking = Extract<
  BattleRuntimeTransactionResult,
  { readonly tag: "needsHoles" }
>;

function playedOn(
  started: BattleRuntimeTransactionResult,
  answers: TableAnswers,
): ReleasePlay {
  let latest = started;
  const offered: CombatantId[] = [];
  while (latest.tag === "needsHoles") {
    const pending = {
      session: latest.resolution.session,
      transaction: latest.transaction,
    };
    const responderId = firstResponder(latest);
    if (responderId !== undefined) offered.push(responderId);
    if (responderId === watcherId)
      return { state: pending.session.state, window: pending, offered };
    latest = settleBattleRuntimeTransaction({
      ...pending,
      operation: nextOperation(latest, answers),
    });
  }
  if (latest.tag !== "settled")
    throw new Error(`Expected the act to end, got ${JSON.stringify(latest)}.`);
  return { state: latest.session.state, window: null, offered };
}

const firstResponder = ({ resolution }: Asking): CombatantId | undefined =>
  resolution.envelope.frontier.kind === "interruptDecision"
    ? resolution.envelope.frontier.decisionHole.eligibleResponders[0]
    : undefined;

/** The caster releases its spell, and nobody else but the watcher reacts. */
function nextOperation(
  asking: Asking,
  answers: TableAnswers,
): BattleRuntimeTransactionOperation {
  const { session, envelope } = asking.resolution;
  if (envelope.frontier.kind === "holes")
    return {
      kind: "ordinarySubject",
      subject: envelope.frontier.replaySubject,
      fills: [answer(envelope.frontier.holes[0], answers)],
    };
  const responderId = firstResponder(asking);
  if (responderId === undefined) throw new Error("Expected a responder.");
  return decision(
    session,
    responderId === spellCasterId &&
      session.state.readiedSpells.has(responderId)
      ? releases(responderId, session.state)
      : { kind: "decline", responderId },
  );
}

function decision(
  session: BattleRuntimeSession,
  value: BattleInterruptDecision,
): BattleRuntimeTransactionOperation {
  const frontier = battleFrontierInterruptDecisionForState(session.state);
  if (frontier === null) throw new Error("Expected a Reaction window.");
  return {
    kind: "interruptDecision",
    fill: interruptDecisionFill(frontier.decisionHole, value),
  };
}

function releases(
  responderId: CombatantId,
  { readiedSpells }: BattleState,
): BattleInterruptDecision {
  const spell = readiedSpells.get(responderId);
  if (spell === undefined) throw new Error("Expected a readied spell.");
  return {
    kind: "resolve",
    responderId,
    choice: {
      kind: "releaseReadiedSpell",
      procedureRef: spell.procedureRef,
      fills: [],
    },
  };
}

/** The striker hits the target, the caster's spell this one, and the watcher the caster. */
const answer = (
  question: BattleHole,
  { targetId, succeeded, keepsConcentration = true }: TableAnswers,
): BattleFill =>
  Match.value(question).pipe(
    Match.discriminators("kind")({
      targetChoice: (hole) => {
        const casterId = hole.spellTargetSpatialFactRequest?.casterId;
        if (casterId === undefined) throw new Error("Expected a spell.");
        return spellTargetFill(
          hole,
          "",
          casterId,
          casterId === strikerId
            ? spellTargetId
            : casterId === watcherId
              ? spellCasterId
              : targetId,
        );
      },
      attackRoll: (hole) => attackRollFill(hole, { total: 25, naturalD20: 15 }),
      savingThrowOutcome: (hole) =>
        singleTargetSavingThrowOutcomeFill(hole, targetId, succeeded),
      rolledDice: (hole) =>
        damageRollFillWithGroups(
          hole,
          [...hole.label.matchAll(/(\d+)d\d+/gu)].map(([, dice]) =>
            Array<number>(Number(dice)).fill(DAMAGE_DIE),
          ),
        ),
      concentrationSavingThrow: (hole) =>
        concentrationSavingThrowFill(hole, keepsConcentration),
    }),
    Match.orElse((hole) => {
      throw new Error(`Unexpected question: ${hole.kind}.`);
    }),
  );

/** What the release leaves of the spell and of the creatures' Hit Points. */
export function releaseOutcome(state: BattleState) {
  const caster = requireCombatant(state, spellCasterId);
  const effects = [...state.combatants.values()].flatMap(
    ({ activeEffects }) => activeEffects,
  );
  return {
    concentration: caster.concentration?.effectKind ?? null,
    lastingEffects: effects.filter(
      ({ expiresAt }) =>
        expiresAt.kind === "concentration" &&
        expiresAt.combatantId === spellCasterId,
    ).length,
    holdsSpell: state.readiedSpells.has(spellCasterId),
    casterHp: Number(caster.hp),
    targetHp: Number(requireCombatant(state, spellTargetId).hp),
  };
}
