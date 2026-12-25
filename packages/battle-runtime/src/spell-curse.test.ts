// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-bestow-curse
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CURSE_EFFECTS
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay SPELLS-L3-BESTOW-CURSE bestow_curse
// UNIT-IDENTITY-REPLAY: SPELLS-L3-BESTOW-CURSE bestow_curse doAbilityCurse doAttackCurse doDodgeCurse doDayLongCurse doLaterCurse doDamageCurse

import {
  attackCurse,
  cursedTargetAttackRollMode,
  curse,
  curseBattle,
  curseBystanderId,
  damageCurse,
  dodgeCurse,
  startCursedTurn,
  startTargetTurn,
  targetCurses,
  targetSaveRollMode,
  wisdomCurse,
  withFreshTurn,
} from "./bestow-curse.test-support.ts";
import { hpOf, playScene } from "./bestow-curse-damage.test-support.ts";
import { requireResolved } from "./battle-runtime.test-support.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import {
  flameStrikeUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  weaponAttackSubject,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const initial = {
  index: 0,
  wisdomDisadvantage: false,
  intelligenceDisadvantage: false,
  attackCasterDisadvantage: false,
  attackBystanderDisadvantage: false,
  forcedToDodge: false,
  casterConcentrates: false,
  durationTicks: 0,
  casterAttackDamage: 0,
  casterHalvedSpellDamage: 0,
};

const threeCreatureBattle = () =>
  curseBattle({
    extraTargetIds: [curseBystanderId],
    attack: zeroAbilityWeaponAttack("weapon_longsword"),
    preparedSpells: [
      spellRecord("bestow_curse"),
      spellRecord(flameStrikeUnitId),
    ],
    spellSlots: ([3, 4, 5, 6, 7, 8, 9] as const).map((spellLevel) => ({
      spellLevel,
      count: 2,
    })),
  });

const NO_DURATION_TICKS = -1;

/** What the target takes from the caster's Longsword, rolled as a 4. */
function casterAttackDamage(session: BattleRuntimeSession): number {
  const { state } = playScene(
    session.state,
    weaponAttackSubject(session, "Longsword"),
    { ownDice: [[[4]]] },
  );
  return hpOf(session.state) - hpOf(state);
}

/** What it takes from the caster's Flame Strike, rolled as 20 and halved. */
function casterHalvedSpellDamage(session: BattleRuntimeSession): number {
  const { state } = playScene(
    session.state,
    spellAct({ session, spellId: flameStrikeUnitId, slotLevel: 5 }).subject,
    {
      saves: [{ targetId: spellTargetId, succeeded: true }],
      ownDice: [
        [
          [2, 2, 2, 2, 2],
          [2, 2, 2, 2, 2],
        ],
      ],
    },
  );
  return hpOf(session.state) - hpOf(state);
}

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
    casterAttackDamage: casterAttackDamage(withFreshTurn(session)),
    casterHalvedSpellDamage: casterHalvedSpellDamage(withFreshTurn(session)),
  };
}

defineSelectedIdentityReplayWitness({
  describeLabel:
    "Bestow Curse's curses and durations agree with the Quint core",
  taskId: "SPELLS-L3-BESTOW-CURSE",
  initialProjection: initial,
  expectedInitialProjection: {
    index: 0,
    wisdomDisadvantage: false,
    intelligenceDisadvantage: false,
    attackCasterDisadvantage: false,
    attackBystanderDisadvantage: false,
    forcedToDodge: false,
    casterConcentrates: false,
    durationTicks: 0,
    casterAttackDamage: 0,
    casterHalvedSpellDamage: 0,
  },
  units: [
    {
      unitId: "bestow_curse",
      procedures: [
        {
          projectionAfter: {
            index: 1,
            wisdomDisadvantage: true,
            intelligenceDisadvantage: false,
            attackCasterDisadvantage: false,
            attackBystanderDisadvantage: false,
            forcedToDodge: false,
            casterConcentrates: true,
            durationTicks: 10,
            casterAttackDamage: 4,
            casterHalvedSpellDamage: 10,
          },
          actionName: "doAbilityCurse",
          discover: () =>
            observeCurses(1, curse(threeCreatureBattle(), wisdomCurse)),
        },
        {
          projectionAfter: {
            index: 2,
            wisdomDisadvantage: false,
            intelligenceDisadvantage: false,
            attackCasterDisadvantage: true,
            attackBystanderDisadvantage: false,
            forcedToDodge: false,
            casterConcentrates: true,
            durationTicks: 100,
            casterAttackDamage: 4,
            casterHalvedSpellDamage: 10,
          },
          actionName: "doAttackCurse",
          discover: () =>
            observeCurses(2, curse(threeCreatureBattle(), attackCurse, 4)),
        },
        {
          projectionAfter: {
            index: 3,
            wisdomDisadvantage: false,
            intelligenceDisadvantage: false,
            attackCasterDisadvantage: false,
            attackBystanderDisadvantage: false,
            forcedToDodge: true,
            casterConcentrates: false,
            durationTicks: 4800,
            casterAttackDamage: 4,
            casterHalvedSpellDamage: 10,
          },
          actionName: "doDodgeCurse",
          discover: () =>
            observeCurses(3, curse(threeCreatureBattle(), dodgeCurse, 5)),
        },
        {
          projectionAfter: {
            index: 4,
            wisdomDisadvantage: false,
            intelligenceDisadvantage: true,
            attackCasterDisadvantage: false,
            attackBystanderDisadvantage: false,
            forcedToDodge: false,
            casterConcentrates: false,
            durationTicks: 14400,
            casterAttackDamage: 4,
            casterHalvedSpellDamage: 10,
          },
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
          projectionAfter: {
            index: 5,
            wisdomDisadvantage: false,
            intelligenceDisadvantage: false,
            attackCasterDisadvantage: true,
            attackBystanderDisadvantage: false,
            forcedToDodge: false,
            casterConcentrates: false,
            durationTicks: -1,
            casterAttackDamage: 4,
            casterHalvedSpellDamage: 10,
          },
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
        {
          projectionAfter: {
            index: 6,
            wisdomDisadvantage: false,
            intelligenceDisadvantage: false,
            attackCasterDisadvantage: false,
            attackBystanderDisadvantage: false,
            forcedToDodge: false,
            casterConcentrates: false,
            durationTicks: 4800,
            casterAttackDamage: 9,
            casterHalvedSpellDamage: 15,
          },
          actionName: "doDamageCurse",
          discover: () =>
            observeCurses(6, curse(threeCreatureBattle(), damageCurse, 6)),
        },
      ],
    },
  ],
});
