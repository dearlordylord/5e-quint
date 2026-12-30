import type { EnclosingBarrierActiveEffect } from "./active-effect/types.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  answered,
  askedHole,
  begun,
  openedPlay,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import {
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  elapsedTimeTicks,
} from "./battle-runtime.test-support.ts";
import {
  battleAreaId,
  discoverBattleActs,
  type BattleFill,
  type BattleHole,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import { BattleSpellEffectLevel } from "./procedure-execution/spell-effect-level.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  knownWillingSpellTargetFill,
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { combatantId } from "./unit-profile-admission.test-support.ts";

export const resilientSphereUnitId = "resilient_sphere";
export const sphereAllyId = combatantId("unit-profile-resilient-sphere-ally");

export function sphereBattle(
  input: Partial<Parameters<typeof spellBattle>[0]> = {},
): BattleRuntimeSession {
  return spellBattle({
    spellSlots: [
      { spellLevel: 2, count: 2 },
      { spellLevel: 3, count: 2 },
      { spellLevel: 4, count: 2 },
    ],
    extraTargetIds: [sphereAllyId],
    ...input,
    preparedSpells: [
      spellRecord(resilientSphereUnitId),
      ...(input.preparedSpells ?? []),
    ],
  });
}

export function sessionWithState(
  session: BattleRuntimeSession,
  state: BattleState,
): BattleRuntimeSession {
  return battleRuntimeSessionForTest({ ...session, state });
}

/** The same battle on the actor's next turn, with the Slots spent so far. */
export function withFreshTurn(
  session: BattleRuntimeSession,
): BattleRuntimeSession {
  return sessionWithState(session, {
    ...session.state,
    currentTurnResources: sphereBattle().state.currentTurnResources,
  });
}

/** The battle once the act has settled. */
export function settledSession({
  session,
  pending,
}: BattlePlay): BattleRuntimeSession {
  if (pending !== null)
    throw new Error(
      `Expected the act to settle, got ${pending.holes.map(({ kind }) => kind).join(", ")}.`,
    );
  return session;
}

/** Takes an act that the battle offers, up to its first question. */
export function takes(
  session: BattleRuntimeSession,
  matches: (subject: BattleSubject) => boolean,
): BattlePlay {
  const act = discoverBattleActs(session).find(({ subject }) =>
    matches(subject),
  );
  if (act === undefined)
    throw new Error("Expected the battle to offer the act.");
  return begun(openedPlay(session), act);
}

/** Takes an act that asks nothing. */
export const acted = (
  session: BattleRuntimeSession,
  matches: (subject: BattleSubject) => boolean,
): BattleRuntimeSession => settledSession(takes(session, matches));

export const turnEnded = (
  session: BattleRuntimeSession,
): BattleRuntimeSession =>
  acted(
    session,
    (subject) =>
      subject.tag === "runtimeCommand" && subject.command === "endTurn",
  );

/** The cast at a creature that is willing, or that makes this save. */
export function resilientSphereCast(
  session: BattleRuntimeSession,
  targetId: CombatantId,
  save: "willing" | "succeeded" | "failed",
  casterId: CombatantId = spellCasterId,
): BattleRuntimeSession {
  const asked = begun(
    openedPlay(session),
    spellAct({ session, spellId: resilientSphereUnitId, slotLevel: 4 }),
  );
  const targetFill =
    save === "willing" ? knownWillingSpellTargetFill : spellTargetFill;
  const targeted = answered(
    asked,
    targetFill(
      askedHole(asked, "targetChoice"),
      resilientSphereUnitId,
      casterId,
      targetId,
    ),
  );
  return settledSession(
    save === "willing"
      ? targeted
      : answered(
          targeted,
          savingThrowOutcomeFill(askedHole(targeted, "savingThrowOutcome"), [
            { targetId, succeeded: save === "succeeded" },
          ]),
        ),
  );
}

/** The battle once the caster has enclosed the creature. */
export const castResilientSphere = (
  session: BattleRuntimeSession,
  targetId: CombatantId = spellTargetId,
): BattleRuntimeSession => resilientSphereCast(session, targetId, "failed");

/** The same battle with a barrier around the creature. */
export const enclosing = (
  session: BattleRuntimeSession,
  creatureId: CombatantId,
): BattleRuntimeSession =>
  sessionWithState(session, withEnclosingBarrier(session.state, creatureId));

/** Spirit Guardians around its caster, sparing nobody. */
export const spiritGuardiansAreaFill = ({
  holeId,
}: Extract<BattleHole, { readonly kind: "spellAreaChoice" }>): BattleFill => ({
  kind: "spellAreaChoice",
  holeId,
  value: {
    kind: "casterDesignatedSelfEmanationArea",
    areaId: battleAreaId("resilient-sphere-spirit-guardians"),
    unaffectedCreatureIds: [],
  },
});

/** Encloses a creature in a battle where nobody can cast the spell. */
export function withEnclosingBarrier(
  state: BattleState,
  creatureId: CombatantId,
  casterId: CombatantId = creatureId,
): BattleState {
  const barrier: Omit<EnclosingBarrierActiveEffect, "effectRef"> = {
    kind: "enclosingBarrier",
    sourceProcedureRef: battleProcedureExecutionRefForTest("enclosing-barrier"),
    sourceCombatantId: casterId,
    sourceSpellLevel: BattleSpellEffectLevel.make(4),
    expiresAt: {
      kind: "concentration",
      combatantId: casterId,
      durationTicks: elapsedTimeTicks(10),
    },
  };
  return battleStateWithAllocatedEffectForTest({
    state,
    ownerId: creatureId,
    effect: barrier,
  });
}
