// A readied spell's damage, released on another creature's turn, asks for the
// Resistance spell's die of a warded target: the creature "reduces the total
// damage taken by 1d4" (spells.md:4632).
import { describe, expect, test } from "vitest";
import { requireResolved } from "./battle-runtime.test-support.ts";
import type { DamageType } from "@dnd/shared/types";
import type {
  BattleFill,
  BattleResolutionResult,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  requireCombatant,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  requireSpellDamageReductionHole,
  spellAct,
  spellTargetFill,
  withResistanceEffect,
  withSyntheticConcentration,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

const TARGET_HP = 30;

/** Fire Bolt readied by the caster, released on the target's turn. */
function releasedFireBolt(
  wardedAgainst: DamageType,
  { targetConcentrates = false } = {},
) {
  const session = spellBattle({
    cantrips: [spellRecord("fire_bolt")],
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
  });
  const { subject } = spellAct({ session, spellId: "fire_bolt" });
  const held = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: { ...subject, mode: { tag: "ready", trigger: "saveFailed" } },
      fills: [],
    }),
  ).state;
  const warded = withResistanceEffect(
    requireResolved(endTurn({ state: held, actorId: spellCasterId })).state,
    spellTargetId,
    wardedAgainst,
    false,
  );
  const state = targetConcentrates
    ? withSyntheticConcentration(warded, spellTargetId)
    : warded;
  const release: BattleSubject = {
    tag: "runtimeCommand",
    actorId: spellTargetId,
    command: "releaseReadiedSpell",
    readiedSpellCasterId: spellCasterId,
    procedureRef: subject.procedureRef,
  };
  const resolve = (...fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject: release, fills: [...fills] });
  const target = spellTargetFill(
    requireResultHole(resolve(), "targetChoice"),
    "fire_bolt",
    spellCasterId,
    spellTargetId,
  );
  const attack = attackRollFill(
    requireResultHole(resolve(target), "attackRoll"),
    { total: 25, naturalD20: 15 },
  );
  const damage = damageRollFillWithGroups(
    requireResultHole(resolve(target, attack), "rolledDice"),
    [[4]],
  );
  return {
    hit: (...fills: readonly BattleFill[]) =>
      resolve(target, attack, damage, ...fills),
  };
}

function dieQuestion(result: BattleResolutionResult) {
  if (result.tag !== "needsHoles" || result.frontier.kind !== "holes") {
    throw new Error(`Expected the Resistance die: ${result.tag}`);
  }
  return requireSpellDamageReductionHole(result.frontier.holes);
}

describe("a readied spell's damage and the Resistance die", () => {
  test("a released Fire Bolt asks for the die of a target warded against Fire", () => {
    const { hit } = releasedFireBolt("fire");
    const die = dieQuestion(hit());
    for (const { wrong, message } of [
      { wrong: [5], message: "filled die roll 5 is outside d4" },
      {
        wrong: [1, 1],
        message: "filled dice count does not match current phase",
      },
    ] as const) {
      expect(hit(damageRollFillWithGroups(die, [wrong]))).toMatchObject({
        tag: "invalid",
        message,
      });
    }
    const released = requireResolved(hit(damageRollFillWithGroups(die, [[1]])));
    // 30, less 4 Fire lowered by 1.
    expect(Number(requireCombatant(released.state, spellTargetId).hp)).toBe(
      TARGET_HP - 3,
    );
  });

  test("the target's Concentration save is for the damage left after the die", () => {
    const { hit } = releasedFireBolt("fire", { targetConcentrates: true });
    const die = damageRollFillWithGroups(dieQuestion(hit()), [[1]]);
    // 4 Fire lowered by 1.
    expect(
      requireResultHole(hit(die), "concentrationSavingThrow"),
    ).toMatchObject({ combatantId: spellTargetId, damageAmount: 3 });
  });

  test("a released Fire Bolt asks for no die against a Cold ward, and refuses one", () => {
    const die = dieQuestion(releasedFireBolt("fire").hit());
    const { hit } = releasedFireBolt("cold");
    expect(
      Number(requireCombatant(requireResolved(hit()).state, spellTargetId).hp),
    ).toBe(TARGET_HP - 4);
    expect(hit(damageRollFillWithGroups(die, [[1]]))).toMatchObject({
      tag: "invalid",
      message:
        "Spell damage reduction roll does not match an unused matching damage-reduction spell effect.",
    });
  });
});
