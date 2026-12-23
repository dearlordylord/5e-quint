// Ice Knife's attack deals its damage before its burst's saves, and each answer
// after a Reaction window replays the cast. However many Reactions open on the
// way, the attack deals its damage once and no window opens twice.
import { expect, test } from "vitest";
import * as Result from "effect/Result";
import { battleRuntimeSessionForTest } from "../../battle-runtime/src/battle-runtime-session.test-support.ts";
import {
  settleBattleRuntimeTransaction,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  battlePendingTransactionEnvelopeForSession,
  type BattleRuntimeTransactionResult,
} from "../../battle-runtime/src/battle-runtime-transaction.ts";
import {
  attackRollFill,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  endTurn,
  interruptDecisionFill,
  requireCharacterSpellProcedureRefForTest,
  requireResolved,
  resolveReadySpellForTest,
} from "../../battle-runtime/src/battle-runtime.test-support.ts";
import {
  snapshotBattle,
  cantripSpellInvocationRef,
  combatantId,
  type BattleFill,
  type BattleHole,
  type BattleInterruptDecision,
  type BattleRuntimeSession,
  type BattleState,
  type CombatantId,
} from "../../battle-runtime/src/index.ts";
import {
  rayOfFrostUnitId,
  spellCasterId as defenderId,
  spellTargetId as attackerId,
} from "../../battle-runtime/src/unit-profile-admission-catalog.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";

const ICE_KNIFE = "ice_knife";
const watcherId = combatantId("ice-knife-reactions-watcher");
const HIT = { total: 18, naturalD20: 10 } as const;
const ATTACK_DAMAGE = 1;
const BURST_DAMAGE = [1, 1] as const;
const RAY_DAMAGE = 3;
const DAMAGE_ROLLS: Readonly<
  Record<string, readonly (readonly number[])[] | undefined>
> = {
  "Spell damage (1d10-piercing)": [[ATTACK_DAMAGE]],
  "Spell burst damage (2d6-cold)": [BURST_DAMAGE],
  "Spell damage (1d8-cold)": [[RAY_DAMAGE]],
  "Spell damage (2d8-cold)": [[1, 2]],
};

/** The answer to a question of Ice Knife's, or of the watcher's ray. */
function answerTo(
  hole: BattleHole,
  casterId: CombatantId,
  targetId: CombatantId,
): BattleFill {
  if (hole.kind === "targetChoice") {
    return spellTargetFill(hole, ICE_KNIFE, casterId, targetId);
  }
  if (hole.kind === "attackRoll") return attackRollFill(hole, HIT);
  if (hole.kind === "savingThrowOutcome") {
    return savingThrowOutcomeFill(hole, [{ targetId, succeeded: false }]);
  }
  if (hole.kind === "concentrationSavingThrow") {
    return concentrationSavingThrowFill(hole, true);
  }
  const rolls =
    hole.kind === "rolledDice" ? DAMAGE_ROLLS[hole.label] : undefined;
  if (rolls === undefined) {
    throw new Error(`Unexpected question: ${hole.label}.`);
  }
  return damageRollFillWithGroups(hole, rolls);
}

type Window = Extract<BattleHole, { readonly kind: "interruptDecision" }>;

/** More questions than any cast here asks, so a repeated window ends the test. */
const QUESTION_LIMIT = 24;

/**
 * Casts Ice Knife at the defender, who fails the burst's save, answering each
 * Reaction window with `decide`. A released ray goes for `rayTargetId`.
 */
function castIceKnife(
  session: BattleRuntimeSession,
  decide: (window: Window, state: BattleState) => BattleInterruptDecision,
  rayTargetId: CombatantId = defenderId,
  options: {
    readonly roundTrip?: boolean;
    readonly initialFills?: readonly BattleFill[];
    readonly observeHole?: (hole: BattleHole, state: BattleState) => void;
    readonly observeAnswer?: (fill: BattleFill) => void;
    readonly concentration?: (
      hole: Extract<BattleHole, { kind: "concentrationSavingThrow" }>,
    ) => boolean;
    readonly observeFinalState?: (state: BattleState) => void;
    readonly tamper?: (
      saved: Parameters<typeof restoreBattleRuntimeContinuation>[0],
    ) => void;
  } = {},
) {
  const { subject } = spellAct({ session, spellId: ICE_KNIFE });
  const windows: Window["trigger"][] = [];
  let latest: BattleRuntimeTransactionResult = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject,
      fills: options.initialFills ?? [],
    },
  });
  for (
    let asked = 0;
    latest.tag === "needsHoles" && asked < QUESTION_LIMIT;
    asked++
  ) {
    if (options.roundTrip) latest = roundTripPending(latest, options.tamper);
    const { envelope, session: current } = latest.resolution;
    const { frontier } = envelope;
    if (frontier.kind === "interruptDecision") {
      windows.push(frontier.decisionHole.trigger);
    }
    if (frontier.kind === "holes")
      options.observeHole?.(frontier.holes[0], current.state);
    latest = settleBattleRuntimeTransaction({
      session: current,
      transaction: latest.transaction,
      operation:
        frontier.kind === "interruptDecision"
          ? {
              kind: "interruptDecision",
              fill: interruptDecisionFill(
                frontier.decisionHole,
                decide(frontier.decisionHole, current.state),
              ),
            }
          : {
              kind: "ordinarySubject",
              subject: frontier.replaySubject,
              fills: [
                recordAnswer(
                  frontier.holes[0].kind === "concentrationSavingThrow" &&
                    options.concentration !== undefined
                    ? concentrationSavingThrowFill(
                        frontier.holes[0],
                        options.concentration(frontier.holes[0]),
                      )
                    : frontier.replaySubject.tag === "runtimeCommand"
                      ? answerTo(frontier.holes[0], watcherId, rayTargetId)
                      : answerTo(frontier.holes[0], attackerId, defenderId),
                  options.observeAnswer,
                ),
              ],
            },
    });
  }
  if (latest.tag === "invalid")
    throw new Error(
      JSON.stringify({
        reason: latest.resolution.reason,
        message: latest.resolution.message,
      }),
    );
  options.observeFinalState?.(latest.resolution.session.state);
  return {
    outcome: latest.tag,
    windows,
    damage:
      hitPoints(session.state) - hitPoints(latest.resolution.session.state),
  };
}

function recordAnswer(
  fill: BattleFill,
  observe?: (fill: BattleFill) => void,
): BattleFill {
  observe?.(fill);
  return fill;
}

function hitPoints(state: BattleState): number {
  const defender = state.combatants.get(defenderId);
  if (defender === undefined) throw new Error("Expected the defender.");
  return Number(defender.hp);
}

function roundTripPending(
  result: Extract<BattleRuntimeTransactionResult, { tag: "needsHoles" }>,
  tamper?: (
    saved: Parameters<typeof restoreBattleRuntimeContinuation>[0],
  ) => void,
): Extract<BattleRuntimeTransactionResult, { tag: "needsHoles" }> {
  const retained = retainBattleRuntimeContinuation(
    result.resolution.session,
    result.transaction,
  );
  if (Result.isFailure(retained)) throw new Error(retained.failure);
  tamper?.(retained.success);
  const restored = restoreBattleRuntimeContinuation(
    JSON.parse(
      JSON.stringify(retained.success, (_key, value) =>
        value instanceof Map
          ? { testMapEntries: [...value] }
          : value instanceof Set
            ? { testSetValues: [...value] }
            : value,
      ),
      (_key, value) =>
        value?.testMapEntries !== undefined
          ? new Map(value.testMapEntries)
          : value?.testSetValues !== undefined
            ? new Set(value.testSetValues)
            : value,
    ),
  );
  if (Result.isFailure(restored)) throw new Error(restored.failure);
  if (restored.success.transaction === null)
    throw new Error("Expected pending cast after JSON restore.");
  const envelope = battlePendingTransactionEnvelopeForSession(
    restored.success.transaction,
    restored.success.session,
  );
  if (envelope.tag !== "valid")
    throw new Error("Expected the restored cast's frontier.");
  if (envelope.envelope.frontier.kind === "acts")
    throw new Error("Expected the pending cast to keep its question.");
  return {
    ...result,
    transaction: restored.success.transaction,
    resolution: {
      ...result.resolution,
      session: restored.success.session,
      envelope: { ...envelope.envelope, frontier: envelope.envelope.frontier },
    },
  };
}

function releaseRay(state: BattleState): BattleInterruptDecision {
  const readied = state.readiedSpells.get(watcherId);
  if (readied === undefined) throw new Error("Expected the Readied ray.");
  return {
    kind: "resolve",
    responderId: watcherId,
    choice: {
      kind: "releaseReadiedSpell",
      procedureRef: readied.procedureRef,
      fills: [],
    },
  };
}

import assert from "node:assert/strict";
import { Hp, abilityScore } from "@dnd/shared/types";
import { unitId } from "@dnd/shared/game-facts";
import {
  rebuildCharacterSheet,
  characterSheetHitPointMaximum,
} from "@dnd/character-sheet-runtime";
import {
  ownedWornItem,
  attunedWornItem,
} from "../../character-creation-runtime/src/worn-item.test-support.ts";
import { zeroHpLifecycleIsTerminal } from "../../battle-runtime/src/zero-hp-lifecycle.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveWizardBuild,
  requireCharacterCombatant,
  requireSuccess,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

function headbandCastBattle(): BattleRuntimeSession {
  const item = ownedWornItem(
    "headband:paused-caster",
    "magic_item_headband_of_intellect",
  );
  const base = levelFiveWizardBuild({ preparedSpells: [unitId(ICE_KNIFE)] });
  const build = {
    ...base,
    abilityScores: {
      ...base.abilityScores,
      int: abilityScore(14),
      con: abilityScore(14),
      str: abilityScore(8),
    },
    equipment: {
      ...base.equipment,
      owned: [...base.equipment.owned, item],
      loadout: {
        ...base.equipment.loadout,
        wornItems: [item.instanceId] as const,
      },
      attunements: [attunedWornItem(item.instanceId)] as const,
    },
  };
  const opening = characterSheet({
    characterIdText: "character:paused-headband-caster",
    combatantId: attackerId,
    initiative: 20,
    currentHp: 1,
    build,
  });
  const maximum = requireSuccess(
    characterSheetHitPointMaximum({ sheet: opening.sheet, unitLibrary }),
  );
  const drained = requireSuccess(
    rebuildCharacterSheet({
      characterId: opening.sheet.characterId,
      build,
      unitLibrary,
      hitPointMaximumReduction: Hp(Number(maximum) - 1),
      currentHp: Hp(1),
      tempHp: Hp(0),
      conditions: [],
      companion: { tag: "none" },
    }),
  );
  const session = battleSessionFromSheets({
    battleIdText: "battle:paused-headband-death",
    characters: [
      { ...opening, sheet: drained },
      characterSheet({
        characterIdText: "character:paused-headband-watcher",
        combatantId: watcherId,
        initiative: 30,
        build: levelFiveWizardBuild({ preparedSpells: [] }),
      }),
      characterSheet({
        characterIdText: "character:paused-headband-defender",
        combatantId: defenderId,
        initiative: 10,
        build: levelFiveWizardBuild({ preparedSpells: [] }),
      }),
    ],
    monsters: [],
  });
  const caster = requireCharacterCombatant(session.state, attackerId);
  expect(caster.maxHp).toBe(1);
  expect(caster.origin.spellcasting?.classSpellcastings).toMatchObject([
    { abilityModifier: 4 },
  ]);
  const ready = requireResolved(
    resolveReadySpellForTest({
      state: session.state,
      actorId: watcherId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        watcherId,
        cantripSpellInvocationRef(rayOfFrostUnitId, "spellAttackDamage"),
      ),
      trigger: "afterDamage",
    }),
  );
  const passed = requireResolved(
    endTurn({ state: ready.state, actorId: watcherId }),
  );
  return battleRuntimeSessionForTest({ ...session, state: passed.state });
}

test("a paid Ice Knife loses its caster's Headband benefits at the paused death checkpoint without paying or hitting twice", () => {
  let sawBurst = false;
  const result = castIceKnife(
    headbandCastBattle(),
    (window, state) => {
      if (
        window.trigger === "afterDamage" &&
        window.eligibleResponders.includes(watcherId)
      )
        return releaseRay(state);
      const responderId = window.eligibleResponders[0];
      assert(responderId !== undefined);
      return { kind: "decline", responderId };
    },
    attackerId,
    {
      roundTrip: true,
      observeHole: (hole, state) => {
        if (hole.kind !== "savingThrowOutcome") return;
        sawBurst = true;
        const caster = requireCharacterCombatant(state, attackerId);
        expect(zeroHpLifecycleIsTerminal(caster)).toBe(true);
        expect(caster.origin.attunement).toEqual({ kind: "ended" });
        expect(caster.origin.spellcasting?.classSpellcastings).toMatchObject([
          { abilityModifier: 2 },
        ]);
        expect(caster.origin.spellcasting?.spellSlots).toEqual([
          { slotPool: "spellcasting", spellLevel: 1, count: 4, expended: 1 },
          { slotPool: "spellcasting", spellLevel: 2, count: 3, expended: 0 },
          { slotPool: "spellcasting", spellLevel: 3, count: 2, expended: 0 },
        ]);
      },
      observeFinalState: (state) => {
        const caster = requireCharacterCombatant(state, attackerId);
        expect(zeroHpLifecycleIsTerminal(caster)).toBe(true);
        expect(caster.origin.attunement).toEqual({ kind: "ended" });
        expect(caster.origin.spellcasting?.spellSlots).toEqual([
          { slotPool: "spellcasting", spellLevel: 1, count: 4, expended: 1 },
          { slotPool: "spellcasting", spellLevel: 2, count: 3, expended: 0 },
          { slotPool: "spellcasting", spellLevel: 3, count: 2, expended: 0 },
        ]);
        expect(snapshotBattle(state).currentActorId).toBe(defenderId);
        expect(state.combatants.get(watcherId)?.reactionAvailable).toBe(false);
      },
    },
  );
  assert(sawBurst);
  expect(result).toEqual({
    outcome: "settled",
    windows: ["attackHit", "afterDamage"],
    damage: 3,
  });
}, 60_000);
