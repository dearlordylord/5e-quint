// A character leaves the battle: what still runs on it is named for the table,
// and the battle keeps none of it (ASSUMPTIONS.md A183).
import type { Condition, Hp } from "@dnd/shared/types";
import {
  ELAPSED_TIME_TICKS_PER_DAY,
  ELAPSED_TIME_TICKS_PER_HOUR,
  ELAPSED_TIME_TICKS_PER_MINUTE,
  type ElapsedTimeTicks,
  elapsedTimeTicks,
  formatElapsedTimeTicks,
} from "@dnd/shared-algebras/elapsed-time-algebra";
import { Match } from "effect";
import { isConditionActiveEffect } from "./active-effect/condition-ledger.ts";
import { battleProcedureSourceName } from "./battle-act-composition.ts";
import {
  conditionsAfterBattle,
  creatureAfterBattle,
} from "./battle-reducer/battle-departure.ts";
import {
  type BattleRuntimeSession,
  battleRuntimeSessionWithState,
} from "./battle-runtime-context.ts";
import type {
  ActiveOngoingFeatureOccurrence,
  BattleActiveEffect,
  BattleCreatureState,
} from "./battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "./identity.ts";
import { battleCreaturePresentationDisplayName } from "./stat-block-presentation.ts";

export type BattleParticipant = {
  readonly combatantId: CombatantId;
  /** Absent once the creature has left the battle. */
  readonly displayName?: string;
};

/** Something that still ran on a character when it left the battle. */
export type BattleLastingEffect = {
  readonly name: string;
  readonly on: BattleParticipant;
  readonly from: BattleParticipant;
  readonly timeLeft: string;
  /** The character itself concentrated on it. */
  readonly concentration?: true;
  /** The conditions it gives the character. */
  readonly conditions?: readonly Condition[];
  /** Those of them that the Character Sheet keeps. */
  readonly conditionsKept?: readonly Condition[];
};

export type BattleHitPointsCut = {
  readonly on: BattleParticipant;
  readonly from: Hp;
  readonly to: Hp;
};

export type CharacterBattleDeparture = {
  /** The same battle, with nothing running on the character any more. */
  readonly session: BattleRuntimeSession;
  readonly lastingEffects: readonly BattleLastingEffect[];
  readonly hitPointsCut?: BattleHitPointsCut;
};

/** Ends all that runs on the character, and names it. */
export function characterLeavesBattle(
  session: BattleRuntimeSession,
  combatantId: CombatantId,
): CharacterBattleDeparture {
  const creature = session.state.combatants.get(combatantId);
  if (creature === undefined) return { session, lastingEffects: [] };
  const after = creatureAfterBattle(creature);
  return {
    session: battleRuntimeSessionWithState(session, {
      ...session.state,
      combatants: new Map(session.state.combatants).set(combatantId, after),
    }),
    lastingEffects: runningCauses(creature).map((cause) =>
      lastingEffect(session, creature, cause),
    ),
    ...(after.hp < creature.hp
      ? {
          hitPointsCut: {
            on: participant(session, combatantId),
            from: creature.hp,
            to: after.hp,
          },
        }
      : {}),
  };
}

/** One spell or feature that runs on a creature, with all it does there. */
type RunningCause = {
  readonly sourceCombatantId: CombatantId;
  /** Absent for a companion's shared senses, which no procedure of a source gives. */
  readonly sourceProcedureRef?: BattleProcedureExecutionRef;
  readonly effects: readonly BattleActiveEffect[];
  readonly occurrence?: ActiveOngoingFeatureOccurrence;
  readonly concentration?: NonNullable<BattleCreatureState["concentration"]>;
};

function runningCauses(creature: BattleCreatureState): readonly RunningCause[] {
  const causes = new Map<string, RunningCause>();
  const add = ({
    effects,
    ...cause
  }: RunningCause): Map<string, RunningCause> => {
    const key = `${cause.sourceCombatantId} ${cause.sourceProcedureRef}`;
    const known = causes.get(key);
    return causes.set(key, {
      ...known,
      ...cause,
      effects: [...(known?.effects ?? []), ...effects],
    });
  };
  const { combatantId: sourceCombatantId, concentration } = creature;
  for (const effect of creature.activeEffects)
    add({
      sourceCombatantId: effect.sourceCombatantId,
      ...("sourceProcedureRef" in effect
        ? { sourceProcedureRef: effect.sourceProcedureRef }
        : {}),
      effects: [effect],
    });
  for (const [
    sourceProcedureRef,
    occurrence,
  ] of creature.activeOngoingFeatureOccurrences)
    add({ sourceCombatantId, sourceProcedureRef, effects: [], occurrence });
  if (concentration !== null)
    add({
      sourceCombatantId,
      sourceProcedureRef: concentration.sourceProcedureRef,
      effects: [],
      concentration,
    });
  return [...causes.values()];
}

function lastingEffect(
  session: BattleRuntimeSession,
  { combatantId }: BattleCreatureState,
  cause: RunningCause,
): BattleLastingEffect {
  const conditions = uniqueConditions(cause.effects, (effect) =>
    isConditionActiveEffect(effect) ? effect.conditions : [],
  );
  const conditionsKept = uniqueConditions(cause.effects, conditionsAfterBattle);
  return {
    name: causeName(session, cause, conditions),
    on: participant(session, combatantId),
    from: participant(session, cause.sourceCombatantId),
    timeLeft: timeLeft(session, cause),
    ...(cause.concentration === undefined ? {} : { concentration: true }),
    ...(conditions.length === 0 ? {} : { conditions }),
    ...(conditionsKept.length === 0 ? {} : { conditionsKept }),
  };
}

const uniqueConditions = (
  effects: readonly BattleActiveEffect[],
  conditionsOf: (effect: BattleActiveEffect) => readonly Condition[],
): readonly Condition[] => [...new Set(effects.flatMap(conditionsOf))];

function causeName(
  { state, context }: BattleRuntimeSession,
  cause: RunningCause,
  conditions: readonly Condition[],
): string {
  const name =
    cause.sourceProcedureRef === undefined
      ? undefined
      : battleProcedureSourceName(
          state,
          context,
          cause.sourceCombatantId,
          cause.sourceProcedureRef,
        );
  if (cause.concentration?.effectKind === "readiedSpell")
    return `Readied ${name ?? "spell"}`;
  return name ?? describedCause(cause, conditions);
}

/** Names what nothing in the battle names any more, such as after its source left. */
function describedCause(
  { effects }: RunningCause,
  conditions: readonly Condition[],
): string {
  const words =
    conditions.length > 0
      ? conditions.join(" and ")
      : (effects[0]?.kind ?? "effect").replace(
          /[A-Z]/g,
          (letter) => ` ${letter.toLowerCase()}`,
        );
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
}

function participant(
  { state, context }: BattleRuntimeSession,
  combatantId: CombatantId,
): BattleParticipant {
  const displayName = battleCreaturePresentationDisplayName(
    state,
    context,
    combatantId,
  );
  return { combatantId, ...(displayName === null ? {} : { displayName }) };
}

function timeLeft(session: BattleRuntimeSession, cause: RunningCause): string {
  if (cause.occurrence !== undefined)
    return occurrenceTimeLeft(session, cause.occurrence);
  if (cause.concentration?.effectKind === "readiedSpell")
    return "until the start of its caster's next turn";
  const effects =
    cause.concentration === undefined
      ? cause.effects
      : effectsOfCause(session, cause);
  const [longest] = effects
    .map(({ expiresAt }) => expiresAt)
    .sort((left, right) => ticksLeft(right) - ticksLeft(left));
  return longest === undefined
    ? "while Concentration lasts"
    : expirationTimeLeft(session, longest);
}

/** What the cause does to anyone, its Concentration's targets included. */
const effectsOfCause = (
  { state }: BattleRuntimeSession,
  cause: RunningCause,
): readonly BattleActiveEffect[] =>
  [...state.combatants.values()]
    .flatMap(({ activeEffects }) => activeEffects)
    .filter(
      (effect) =>
        effect.sourceCombatantId === cause.sourceCombatantId &&
        "sourceProcedureRef" in effect &&
        effect.sourceProcedureRef === cause.sourceProcedureRef,
    );

type Expiration = BattleActiveEffect["expiresAt"];

const ticksLeft = (expiresAt: Expiration): number =>
  "durationTicks" in expiresAt ? Number(expiresAt.durationTicks ?? 0) : 0;

function expirationTimeLeft(
  session: BattleRuntimeSession,
  expiresAt: Expiration,
): string {
  return Match.value(expiresAt).pipe(
    Match.when({ kind: "duration" }, ({ durationTicks }) =>
      formatTime(durationTicks),
    ),
    Match.when({ kind: "concentration" }, ({ durationTicks }) =>
      durationTicks === undefined
        ? "while Concentration lasts"
        : `up to ${formatTime(durationTicks)}, while Concentration lasts`,
    ),
    Match.when(
      { kind: "startOfTurn" },
      ({ combatantId }) =>
        `until the start of ${nameOf(session, combatantId)}'s next turn`,
    ),
    Match.when({ kind: "endOfTurn" }, ({ combatantId, round }) =>
      endOfTurnTimeLeft(session, combatantId, round),
    ),
    Match.when(
      { kind: "startOfSourceTurn" },
      () => "until the start of its source's next turn",
    ),
    Match.when({ kind: "untilDispelled" }, () => "until dispelled"),
    Match.when(
      { kind: "untilExtinguished" },
      () => "until the fire is put out",
    ),
    Match.when({ kind: "untilDetached" }, () => "until it detaches"),
    Match.when({ kind: "untilGrappleEnds" }, () => "until the grapple ends"),
    Match.exhaustive,
  );
}

function occurrenceTimeLeft(
  session: BattleRuntimeSession,
  occurrence: ActiveOngoingFeatureOccurrence,
): string {
  const { expiresAt } = occurrence;
  if (expiresAt.kind === "startOfTurn")
    return `until the start of ${nameOf(session, expiresAt.combatantId)}'s next turn`;
  const left = endOfTurnTimeLeft(
    session,
    expiresAt.combatantId,
    expiresAt.round,
  );
  return occurrence.kind === "roundExtended"
    ? `${left}, or up to ${roundsLeft(session, occurrence.maxExpiresAt.round)} if it is extended each turn`
    : left;
}

function endOfTurnTimeLeft(
  session: BattleRuntimeSession,
  combatantId: CombatantId,
  round: number,
): string {
  const rounds = round - Number(session.state.initiative.round);
  return rounds > 1
    ? roundsLeft(session, round)
    : `until the end of ${nameOf(session, combatantId)}'s ${rounds === 1 ? "next" : "current"} turn`;
}

const roundsLeft = ({ state }: BattleRuntimeSession, round: number): string =>
  formatTime(elapsedTimeTicks(round - Number(state.initiative.round)));

const nameOf = (session: BattleRuntimeSession, id: CombatantId): string =>
  participant(session, id).displayName ?? id;

/** The time in its two largest units: "7 hours 59 minutes". */
function formatTime(ticks: ElapsedTimeTicks): string {
  const parts: string[] = [];
  let rest = Number(ticks);
  for (const unit of [
    ELAPSED_TIME_TICKS_PER_DAY,
    ELAPSED_TIME_TICKS_PER_HOUR,
    ELAPSED_TIME_TICKS_PER_MINUTE,
    1,
  ]) {
    const whole = Math.floor(rest / unit) * unit;
    rest -= whole;
    if (whole > 0) parts.push(formatElapsedTimeTicks(elapsedTimeTicks(whole)));
  }
  return parts.slice(0, 2).join(" ");
}
