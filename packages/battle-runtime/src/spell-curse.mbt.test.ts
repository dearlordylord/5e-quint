// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-bestow-curse
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CURSE_EFFECTS
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay SPELLS-L3-BESTOW-CURSE bestow_curse
// UNIT-IDENTITY-REPLAY: SPELLS-L3-BESTOW-CURSE bestow_curse doAbilityCurse doAttackCurse doDodgeCurse doDayLongCurse doLaterCurse

import { mbtSpecPath } from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  attackCurse,
  cursedTargetAttackRollMode,
  curse,
  curseBattle,
  curseBystanderId,
  dodgeCurse,
  startCursedTurn,
  startTargetTurn,
  targetCurses,
  targetSaveRollMode,
  wisdomCurse,
  withFreshTurn,
} from "./bestow-curse.test-support.ts";
import { requireResolved } from "./battle-runtime.test-support.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { defineSelectedIdentityReplayAndQntReplay } from "./selected-identity-witness.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

const initial = {
  index: 0,
  wisdomDisadvantage: false,
  intelligenceDisadvantage: false,
  attackCasterDisadvantage: false,
  attackBystanderDisadvantage: false,
  forcedToDodge: false,
  casterConcentrates: false,
  durationTicks: 0,
};

const threeCreatureBattle = () =>
  curseBattle({ extraTargetIds: [curseBystanderId] });

const NO_DURATION_TICKS = -1;

function observeCurses(index: number, session: BattleRuntimeSession) {
  const { state } = session;
  const curses = targetCurses(state);
  const latest = curses.at(-1);
  if (latest === undefined) throw new Error("Expected a cursed target.");
  // The attacks are read on a turn the target is free to act in: one whose
  // save, if any, succeeded. The Dodge is read on one whose save failed.
  const turn = (succeeded: boolean) =>
    curses.some(({ curse }) => curse.kind === "turnStartDodge")
      ? startCursedTurn(state, succeeded)
      : requireResolved(startTargetTurn(state)).state;
  return {
    index,
    wisdomDisadvantage: targetSaveRollMode(state, "wis") === "disadvantage",
    intelligenceDisadvantage:
      targetSaveRollMode(state, "int") === "disadvantage",
    attackCasterDisadvantage:
      cursedTargetAttackRollMode(session, turn(true), spellCasterId) ===
      "disadvantage",
    attackBystanderDisadvantage:
      cursedTargetAttackRollMode(session, turn(true), curseBystanderId) ===
      "disadvantage",
    forcedToDodge: requireCombatant(turn(false), spellTargetId).dodging,
    casterConcentrates:
      requireCombatant(state, spellCasterId).concentration !== null,
    durationTicks:
      latest.expiresAt.kind === "untilDispelled"
        ? NO_DURATION_TICKS
        : Number(latest.expiresAt.durationTicks),
  };
}

defineSelectedIdentityReplayAndQntReplay({
  describeLabel:
    "Bestow Curse's curses and durations agree with the Quint core",
  taskId: "SPELLS-L3-BESTOW-CURSE",
  specFile: mbtSpecPath(import.meta.dirname, "spell-curse.mbt.qnt"),
  qntStepActions: [
    { stepAction: "replayAbilityCurse", observedAction: "doAbilityCurse" },
    { stepAction: "replayAttackCurse", observedAction: "doAttackCurse" },
    { stepAction: "replayDodgeCurse", observedAction: "doDodgeCurse" },
    { stepAction: "replayDayLongCurse", observedAction: "doDayLongCurse" },
    { stepAction: "replayLaterCurse", observedAction: "doLaterCurse" },
  ],
  quintStateFieldPrefix: "q",
  projectionSchema: {
    index: "int",
    wisdomDisadvantage: "bool",
    intelligenceDisadvantage: "bool",
    attackCasterDisadvantage: "bool",
    attackBystanderDisadvantage: "bool",
    forcedToDodge: "bool",
    casterConcentrates: "bool",
    durationTicks: "int",
  },
  initialProjection: initial,
  units: [
    {
      unitId: "bestow_curse",
      procedures: [
        {
          actionName: "doAbilityCurse",
          discover: () =>
            observeCurses(1, curse(threeCreatureBattle(), wisdomCurse)),
        },
        {
          actionName: "doAttackCurse",
          discover: () =>
            observeCurses(2, curse(threeCreatureBattle(), attackCurse, 4)),
        },
        {
          actionName: "doDodgeCurse",
          discover: () =>
            observeCurses(3, curse(threeCreatureBattle(), dodgeCurse, 5)),
        },
        {
          actionName: "doDayLongCurse",
          discover: () =>
            observeCurses(
              4,
              curse(
                threeCreatureBattle(),
                { kind: "abilityDisadvantage", ability: "int" },
                8,
              ),
            ),
        },
        {
          actionName: "doLaterCurse",
          discover: () =>
            observeCurses(
              5,
              curse(
                withFreshTurn(curse(threeCreatureBattle(), wisdomCurse, 5)),
                attackCurse,
                9,
              ),
            ),
        },
      ],
    },
  ],
});
