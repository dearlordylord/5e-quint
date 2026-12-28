import type { MistCloudFormEffect } from "./active-effect/types.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { BattleSpellEffectLevel } from "./battle-reducer/spells-effective-level.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  elapsedTimeTicks,
  movementFeet,
} from "./battle-runtime.test-support.ts";
import {
  begun,
  commandAct,
  onlyHole,
  openedPlay,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import type {
  AvailableBattleAct,
  BattleActiveEffect,
  BattleFill,
  BattleHole,
  BattleState,
  CombatantId,
} from "./index.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  knownWillingSpellTargetFill,
  knownWillingSpellTargetListFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { combatantId } from "./unit-profile-admission.test-support.ts";

type FlySpeedEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "specialSpeedGrant"; readonly speedKind: "fly" }
>;

export const gaseousFormUnitId = "gaseous_form";
export const gaseousAllyId = combatantId("unit-profile-gaseous-form-ally");

/** The effects one casting gives each target, in order. */
export const GASEOUS_FORM_EFFECTS = [
  "mistCloudForm",
  "specialSpeedGrant",
  "damageResistance",
  "damageResistance",
  "damageResistance",
  "conditionImmunity",
  "savingThrowRollMode",
  "savingThrowRollMode",
  "savingThrowRollMode",
];

export function gaseousBattle(
  input: Partial<Parameters<typeof spellBattle>[0]> = {},
): BattleRuntimeSession {
  return spellBattle({
    spellSlots: [
      { spellLevel: 1, count: 1 },
      { spellLevel: 3, count: 3 },
      { spellLevel: 4, count: 1 },
      { spellLevel: 5, count: 1 },
    ],
    extraTargetIds: [gaseousAllyId],
    ...input,
    preparedSpells: [
      spellRecord(gaseousFormUnitId),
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
    currentTurnResources: gaseousBattle().state.currentTurnResources,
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

/** Takes an act that asks nothing. */
export function acted(
  session: BattleRuntimeSession,
  act: AvailableBattleAct | undefined,
): BattleRuntimeSession {
  if (act === undefined)
    throw new Error("Expected the battle to offer the act.");
  return settledSession(begun(openedPlay(session), act));
}

export const turnEnded = (
  session: BattleRuntimeSession,
): BattleRuntimeSession =>
  acted(session, commandAct(openedPlay(session), "endTurn"));

/** Names the cast's targets, and says which of them are willing. */
export function formTargetsFill(
  hole: BattleHole,
  targetIds: readonly CombatantId[],
  willingIds: readonly CombatantId[] = targetIds,
): BattleFill {
  const [onlyTarget] = targetIds;
  if (onlyTarget === undefined) throw new Error("Expected a target.");
  const unwilling = (fact: { readonly kind: string }) =>
    fact.kind === "spellTargetKnownWilling" &&
    "targetId" in fact &&
    !willingIds.some((id) => id === fact.targetId);
  if (hole.kind === "spellTargetList") {
    const fill = knownWillingSpellTargetListFill(
      hole,
      spellCasterId,
      gaseousFormUnitId,
      targetIds,
    );
    return {
      ...fill,
      spatialFacts: (fill.spatialFacts ?? []).filter(
        (fact) => !unwilling(fact),
      ),
    };
  }
  if (hole.kind !== "targetChoice")
    throw new Error(`Expected the spell's targets, got ${hole.kind}.`);
  const fill = knownWillingSpellTargetFill(
    hole,
    gaseousFormUnitId,
    spellCasterId,
    onlyTarget,
  );
  return {
    ...fill,
    spatialFacts: (fill.spatialFacts ?? []).filter((fact) => !unwilling(fact)),
  };
}

/** The question for the cast's targets, and what the battle says of the answer. */
export function gaseousFormCast(
  session: BattleRuntimeSession,
  targetIds: readonly CombatantId[],
  slotLevel = 3,
) {
  const asked = begun(
    openedPlay(session),
    spellAct({ session, spellId: gaseousFormUnitId, slotLevel }),
  );
  const hole = onlyHole(asked);
  return { hole, answer: tryAnswer(asked, formTargetsFill(hole, targetIds)) };
}

export function castGaseousForm(
  session: BattleRuntimeSession,
  targetIds: readonly CombatantId[] = [spellTargetId],
  slotLevel = 3,
): BattleRuntimeSession {
  const { answer } = gaseousFormCast(session, targetIds, slotLevel);
  if (answer.tag === "refused") throw new Error(answer.message);
  return settledSession(answer.play);
}

export const effectKinds = (state: BattleState, id: CombatantId) =>
  requireCombatant(state, id).activeEffects.map(({ kind }) => kind);

/** The creatures whose fall the battle still has to ask about. */
export const fallsPending = (state: BattleState) =>
  state.interruptStack.flatMap((frame) =>
    frame.kind === "grantedFlightEndFallCleanup" ? [frame.targetId] : [],
  );

/** Turns a creature to mist in a battle where nobody can cast the spell. */
export function withMistCloudForm(
  state: BattleState,
  creatureId: CombatantId,
): BattleState {
  const source = {
    sourceProcedureRef: battleProcedureExecutionRefForTest("mist-cloud-form"),
    sourceCombatantId: creatureId,
    expiresAt: {
      kind: "concentration" as const,
      combatantId: creatureId,
      durationTicks: elapsedTimeTicks(600),
    },
  };
  const form: Omit<MistCloudFormEffect, "effectRef"> = {
    ...source,
    kind: "mistCloudForm",
    sourceSpellLevel: BattleSpellEffectLevel.make(3),
  };
  const flySpeed: Omit<FlySpeedEffect, "effectRef"> = {
    ...source,
    kind: "specialSpeedGrant",
    speedKind: "fly",
    speed: { kind: "fixed", speedFeet: movementFeet(10) },
    hover: true,
  };
  return battleStateWithAllocatedEffectForTest({
    state: battleStateWithAllocatedEffectForTest({
      state,
      ownerId: creatureId,
      effect: form,
    }),
    ownerId: creatureId,
    effect: flySpeed,
  });
}
