// Combatants leave the battle, or it ends: what stops running is named for the
// table, and the battle keeps none of it (ASSUMPTIONS.md A183).
import type { Condition, Hp } from "@dnd/shared/types";
import type { UnitId } from "@dnd/shared/game-facts";
import {
  ELAPSED_TIME_TICKS_PER_DAY,
  ELAPSED_TIME_TICKS_PER_HOUR,
  ELAPSED_TIME_TICKS_PER_MINUTE,
  type ElapsedTimeTicks,
  elapsedTimeTicks,
  formatElapsedTimeTicks,
} from "@dnd/shared-algebras/elapsed-time-algebra";
import { Match } from "effect";
import {
  creatureInTrueForm,
  trueFormOrigin,
} from "./active-effect/assumed-form.ts";
import { activeEffectConditions } from "./active-effect/condition-ledger.ts";
import { activeEffectWords } from "./active-effect/effect-words.ts";
import {
  battleHeldItemDefinitionId,
  battleProcedureSourceName,
} from "./battle-act-composition.ts";
import {
  cannotRightItselfAfterBattle,
  conditionsAfterBattle,
  creatureAfterBattle,
} from "./battle-reducer/battle-departure.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { effectiveHitPointMaximum } from "./battle-reducer/hit-point-maximum.ts";
import { isCoveringEffect } from "./battle-reducer/monster-holds.ts";
import {
  type BattleRuntimeSession,
  battleRuntimeSessionWithState,
} from "./battle-runtime-context.ts";
import type {
  ActiveOngoingFeatureOccurrence,
  BattleActiveEffect,
  BattleAmmunitionStock,
  BattleCreatureState,
  BattleGrappleLink,
  BattleState,
  BattleStoredLightEmitter,
} from "./battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "./identity.ts";
import { battleCreaturePresentationDisplayName } from "./stat-block-presentation.ts";

export type BattleParticipant = {
  readonly combatantId: CombatantId;
  /** Absent once the creature has left the battle. */
  readonly displayName?: string;
};

/** Something that ran on a creature until it, its source or the battle was gone. */
export type BattleLastingEffect = {
  readonly name: string;
  readonly on: BattleParticipant;
  readonly from: BattleParticipant;
  readonly timeLeft: string;
  /** The creature itself concentrated on it. */
  readonly concentration?: true;
  /** The conditions it gives the creature. */
  readonly conditions?: readonly Condition[];
  /** Those of them that the Character Sheet keeps. */
  readonly conditionsKept?: readonly Condition[];
  /** The Exhaustion levels that suffocating under it gave, which end with it. */
  readonly exhaustionLevelsEnded?: number;
};

export type BattleHitPointsCut = {
  readonly on: BattleParticipant;
  readonly from: Hp;
  readonly to: Hp;
  /** A drain took its own maximum: only the increase that still lasts keeps it alive. */
  readonly diesWhenIncreaseEnds?: true;
};

/** What a character has left of one kind of ammunition, which no sheet counts. */
export type BattleAmmunitionLeft = BattleAmmunitionStock & {
  readonly on: BattleParticipant;
};

export type BattleDeparture = {
  readonly lastingEffects: readonly BattleLastingEffect[];
  readonly hitPointsCut: readonly BattleHitPointsCut[];
  readonly ammunitionLeft: readonly BattleAmmunitionLeft[];
  /** The characters who leave Prone, which their sheets don't keep (A187). */
  readonly leftProne: readonly BattleParticipant[];
};

/** The same battle, with nothing running on the character any more. */
export function battleWithCharacterAfterBattle(
  session: BattleRuntimeSession,
  combatantId: CombatantId,
): BattleRuntimeSession {
  const creature = session.state.combatants.get(combatantId);
  return creature === undefined
    ? session
    : battleRuntimeSessionWithState(session, {
        ...session.state,
        combatants: new Map(session.state.combatants).set(
          combatantId,
          creatureAfterBattle(creature),
        ),
      });
}

type DepartureInput = {
  readonly session: BattleRuntimeSession;
  /** The battle that goes on without the removed combatants, unless it is over. */
  readonly remaining?: BattleState;
  /** The name of an item that somebody held, such as a potion. */
  readonly itemName: (definitionId: UnitId) => string | undefined;
};

/** A creature of the battle, before and after the departure. */
type CreatureDeparture = {
  readonly before: BattleCreatureState;
  readonly after: BattleCreatureState;
  /** Whether the creature itself goes, and doesn't only lose an effect. */
  readonly leaves: boolean;
};

/**
 * Names what ends when combatants leave a battle, or with the whole battle. It
 * compares every creature with what is left of it, so an effect that a removed
 * creature gave to another is listed as well, and nothing ends unnamed but what
 * lasted until a turn that is over.
 */
export function battleDeparture(input: DepartureInput): BattleDeparture {
  const departures = [...input.session.state.combatants.values()].map(
    (before): CreatureDeparture => {
      const staying = input.remaining?.combatants.get(before.combatantId);
      return {
        before,
        after: staying ?? creatureAfterBattle(before),
        leaves: staying === undefined,
      };
    },
  );
  return {
    lastingEffects: departures.flatMap((departure) =>
      endedCauses(input, departure).map((cause) =>
        lastingEffect(input, departure, cause),
      ),
    ),
    hitPointsCut: departures
      .filter(
        (departure) =>
          livesByIncreaseAlone(departure) ||
          (departure.after.hp < departure.before.hp &&
            effectiveHitPointMaximum(departure.after) <
              effectiveHitPointMaximum(departure.before)),
      )
      .map((departure) => ({
        on: participant(input.session, departure.before.combatantId),
        from: departure.before.hp,
        to: departure.after.hp,
        ...(livesByIncreaseAlone(departure)
          ? { diesWhenIncreaseEnds: true }
          : {}),
      })),
    ammunitionLeft: departures.flatMap(({ before, leaves }) =>
      leaves && trueFormOrigin(before).kind === "character"
        ? creatureInTrueForm(before).ammunitionStocks.map((stock) => ({
            on: participant(input.session, before.combatantId),
            ...stock,
          }))
        : [],
    ),
    leftProne: departures
      .filter(leavesProne)
      .map(({ before }) => participant(input.session, before.combatantId)),
  };
}

/** Whether its Prone ends with the battle. 0 Hit Points and a knock-out say it themselves. */
const leavesProne = ({ before, after, leaves }: CreatureDeparture): boolean =>
  leaves &&
  trueFormOrigin(before).kind === "character" &&
  before.standaloneConditions.prone &&
  !before.standaloneConditions.unconscious &&
  !cannotRightItselfAfterBattle(after);

/** Whether less of a drain is left on the creature, so that losing the increase doesn't kill it. */
const livesByIncreaseAlone = ({ before, after }: CreatureDeparture): boolean =>
  after.hitPointMaximumReduction < before.hitPointMaximumReduction;

/** One spell, feature, item or hold that ran on a creature, with all it did there. */
type EndedCause = {
  readonly sourceCombatantId: CombatantId;
  /** Absent for a grapple in a hand and for a companion's shared senses. */
  readonly sourceProcedureRef?: BattleProcedureExecutionRef;
  readonly effects: readonly BattleActiveEffect[];
  readonly lights: readonly BattleStoredLightEmitter[];
  readonly grapple?: BattleGrappleLink;
  readonly occurrence?: ActiveOngoingFeatureOccurrence;
  readonly concentration?: NonNullable<BattleCreatureState["concentration"]>;
};

const NO_EFFECTS = { effects: [], lights: [] } as const;

function endedCauses(
  { session, remaining }: DepartureInput,
  departure: CreatureDeparture,
): readonly EndedCause[] {
  const causes = new Map<string, EndedCause>();
  for (const cause of [
    ...endedOnCreature({ session, remaining }, departure),
    ...endedGrapples(session.state, remaining, departure.before),
    ...endedLights(session.state, remaining, departure.before),
  ]) {
    const key = causeKey(cause);
    causes.set(key, joinedCause(causes.get(key), cause));
  }
  return [...causes.values()];
}

const causeKey = ({
  sourceCombatantId,
  sourceProcedureRef,
  grapple,
}: EndedCause): string =>
  `${sourceCombatantId} ${sourceProcedureRef ?? (grapple === undefined ? "senses" : "grapple")}`;

const joinedCause = (
  known: EndedCause | undefined,
  cause: EndedCause,
): EndedCause =>
  known === undefined
    ? cause
    : {
        ...known,
        ...cause,
        effects: [...known.effects, ...cause.effects],
        lights: [...known.lights, ...cause.lights],
      };

/**
 * Whether the effect lasted until a point of a turn that is over: the turn of the
 * creature that leaves on it, or one that passes with it. Nothing of it is left for
 * the table.
 */
function ranOut(
  { state }: BattleRuntimeSession,
  remaining: BattleState,
  effect: BattleActiveEffect,
): boolean {
  if (!("expiresAt" in effect)) return false;
  const { expiresAt } = effect;
  if (expiresAt.kind !== "startOfTurn" && expiresAt.kind !== "endOfTurn")
    return false;
  return remaining.combatants.has(expiresAt.combatantId)
    ? remaining.combatants.has(effect.sourceCombatantId)
    : expiresAt.kind === "endOfTurn" &&
        state.currentTurnStart === "started" &&
        expiresAt.combatantId === currentActorId(state) &&
        Number(expiresAt.round) <= Number(state.initiative.round);
}

function endedOnCreature(
  {
    session,
    remaining,
  }: Pick<DepartureInput, "session"> & {
    readonly remaining: BattleState | undefined;
  },
  { before, after, leaves }: CreatureDeparture,
): readonly EndedCause[] {
  const { combatantId: sourceCombatantId, concentration } = before;
  const lasting = new Set(
    after.activeEffects.map(({ effectRef }) => effectRef),
  );
  return [
    ...before.activeEffects
      .filter(({ effectRef }) => !lasting.has(effectRef))
      .filter(
        (effect) =>
          leaves ||
          remaining === undefined ||
          !ranOut(session, remaining, effect),
      )
      .map((effect) => ({
        sourceCombatantId: effect.sourceCombatantId,
        ...("sourceProcedureRef" in effect
          ? { sourceProcedureRef: effect.sourceProcedureRef }
          : {}),
        ...NO_EFFECTS,
        effects: [effect],
      })),
    ...[...before.activeOngoingFeatureOccurrences]
      .filter(([ref]) => !after.activeOngoingFeatureOccurrences.has(ref))
      .map(([sourceProcedureRef, occurrence]) => ({
        sourceCombatantId,
        sourceProcedureRef,
        ...NO_EFFECTS,
        occurrence,
      })),
    ...(concentration === null || after.concentration !== null
      ? []
      : [
          {
            sourceCombatantId,
            sourceProcedureRef: concentration.sourceProcedureRef,
            ...NO_EFFECTS,
            concentration,
          },
        ]),
  ];
}

/** The grapples on a creature that end because it or its grappler goes. */
const endedGrapples = (
  { grapples }: BattleState,
  remaining: BattleState | undefined,
  { combatantId }: BattleCreatureState,
): readonly EndedCause[] =>
  grapples
    .filter(
      ({ targetId, grapplerId }) =>
        targetId === combatantId &&
        !(
          remaining?.combatants.has(targetId) === true &&
          remaining.combatants.has(grapplerId)
        ),
    )
    .map((grapple) => ({
      sourceCombatantId: grapple.grapplerId,
      ...("attackProcedureRef" in grapple
        ? { sourceProcedureRef: grapple.attackProcedureRef }
        : {}),
      ...NO_EFFECTS,
      grapple,
    }));

/** The spells' lights that end, on the creature that carries or cast them. */
const endedLights = (
  { lightEmitters }: BattleState,
  remaining: BattleState | undefined,
  { combatantId }: BattleCreatureState,
): readonly EndedCause[] =>
  lightEmitters
    .filter(
      (light) =>
        emitterHostId(light) === combatantId &&
        remaining?.lightEmitters.some(
          ({ effectRef }) => effectRef === light.effectRef,
        ) !== true,
    )
    .map((light) => ({
      sourceCombatantId: light.sourceCombatantId,
      sourceProcedureRef: light.sourceProcedureRef,
      ...NO_EFFECTS,
      lights: [light],
    }));

const emitterHostId = (light: BattleStoredLightEmitter): CombatantId =>
  light.kind === "spellLightEmitter" && light.attachment.kind === "combatant"
    ? light.attachment.combatantId
    : light.sourceCombatantId;

function lastingEffect(
  input: DepartureInput,
  departure: CreatureDeparture,
  cause: EndedCause,
): BattleLastingEffect {
  const { session } = input;
  const conditions = causeConditions(cause);
  const conditionsKept = keptConditions(departure, cause);
  const exhaustionLevelsEnded = endedExhaustionLevels(departure, cause);
  return {
    name: causeName(input, cause, conditions),
    on: participant(session, departure.before.combatantId),
    from: participant(session, cause.sourceCombatantId),
    timeLeft: timeLeft(session, cause),
    ...(cause.concentration === undefined ? {} : { concentration: true }),
    ...(conditions.length === 0 ? {} : { conditions }),
    ...(conditionsKept.length === 0 ? {} : { conditionsKept }),
    ...(exhaustionLevelsEnded === 0 ? {} : { exhaustionLevelsEnded }),
  };
}

const causeConditions = ({
  effects,
  grapple,
}: EndedCause): readonly Condition[] => [
  ...new Set([
    ...(grapple === undefined ? [] : (["grappled"] as const)),
    ...(grapple !== undefined &&
    "attackProcedureRef" in grapple &&
    grapple.conditionWhileGrappled !== undefined
      ? [grapple.conditionWhileGrappled]
      : []),
    ...effects.flatMap(activeEffectConditions),
  ]),
];

const keptConditions = (
  { before, leaves }: CreatureDeparture,
  { effects }: EndedCause,
): readonly Condition[] =>
  leaves && trueFormOrigin(before).kind === "character"
    ? [...new Set(effects.flatMap(conditionsAfterBattle))]
    : [];

/** At most as many as the creature lost: another monster may still cover it. */
const endedExhaustionLevels = (
  { before, after }: CreatureDeparture,
  { effects }: EndedCause,
): number =>
  Math.min(
    before.exhaustionLevel - after.exhaustionLevel,
    effects
      .filter(isCoveringEffect)
      .reduce((sum, { covering }) => sum + covering.exhaustionLevelsGained, 0),
  );

function causeName(
  input: DepartureInput,
  cause: EndedCause,
  conditions: readonly Condition[],
): string {
  const name = sourceName(input, cause);
  if (cause.concentration?.effectKind === "readiedSpell")
    return `Readied ${name ?? "spell"}`;
  return name ?? describedCause(cause, conditions);
}

function sourceName(
  { session: { state, context }, itemName }: DepartureInput,
  { sourceCombatantId, sourceProcedureRef }: EndedCause,
): string | undefined {
  if (sourceProcedureRef === undefined) return undefined;
  const definitionId = battleHeldItemDefinitionId(
    state,
    sourceCombatantId,
    sourceProcedureRef,
  );
  return definitionId === undefined
    ? battleProcedureSourceName(
        state,
        context,
        sourceCombatantId,
        sourceProcedureRef,
      )
    : itemName(definitionId);
}

/** Names what nothing in the battle names any more, such as after its source left. */
function describedCause(
  { effects, grapple }: EndedCause,
  conditions: readonly Condition[],
): string {
  if (grapple !== undefined) return "Grapple";
  const words =
    conditions.length > 0
      ? conditions.join(" and ")
      : effects.length === 0
        ? "ongoing effect"
        : [...new Set(effects.map(activeEffectWords))].join(", ");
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

function timeLeft(session: BattleRuntimeSession, cause: EndedCause): string {
  if (cause.occurrence !== undefined)
    return occurrenceTimeLeft(session, cause.occurrence);
  if (cause.concentration?.effectKind === "readiedSpell")
    return "until the start of its caster's next turn";
  if (cause.grapple !== undefined) return "until the grapple ends";
  const expiresAt = longestExpiration(session, cause);
  return expiresAt === undefined
    ? "while Concentration lasts"
    : expirationTimeLeft(session, expiresAt);
}

function longestExpiration(
  session: BattleRuntimeSession,
  cause: EndedCause,
): Expiration | undefined {
  const effects =
    cause.concentration === undefined
      ? cause.effects
      : effectsOfCause(session, cause);
  const [longest] = [...effects, ...cause.lights]
    .map(({ expiresAt }) => expiresAt)
    .sort((left, right) => ticksLeft(right) - ticksLeft(left));
  return longest;
}

/** What the cause does to anyone, its Concentration's targets included. */
const effectsOfCause = (
  { state }: BattleRuntimeSession,
  cause: EndedCause,
): readonly BattleActiveEffect[] =>
  [...state.combatants.values()]
    .flatMap(({ activeEffects }) => activeEffects)
    .filter(
      (effect) =>
        effect.sourceCombatantId === cause.sourceCombatantId &&
        "sourceProcedureRef" in effect &&
        effect.sourceProcedureRef === cause.sourceProcedureRef,
    );

type Expiration = (BattleActiveEffect | BattleStoredLightEmitter)["expiresAt"];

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
  if (rounds > 1) return roundsLeft(session, round);
  const isItsTurn = currentActorId(session.state) === combatantId;
  const turn =
    rounds === 1
      ? isItsTurn
        ? "next turn"
        : "turn in the next round"
      : isItsTurn
        ? "current turn"
        : "next turn";
  return `until the end of ${nameOf(session, combatantId)}'s ${turn}`;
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
