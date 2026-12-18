// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-damage-roll-ability-modifier
//
// A lasting spell effect's later damage rolls are damage rolls of its casting:
// each one offers a feature's spell damage roll modifier until one of the
// casting's rolls takes it (ASSUMPTIONS.md A95).
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { SpellRecord } from "@dnd/surface/surface/types";
import type { DamageType } from "@dnd/shared/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import dragonsBreathInput from "../../surface/content/dragons_breath.json";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { requireResolved } from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleSpellDamageRollAbilityModifierOption } from "./battle-reducer/spell-damage-roll-ability-modifier.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  ELEMENTAL_AFFINITY_CLASS_LEVELS,
  elementalAffinityUnitRef,
} from "./elemental-affinity.test-support.ts";
import {
  dragonsBreathUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { BattleHoleSchema } from "./index.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  damageTypeChoiceFill,
  knownWillingSpellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  discoverBattleActCandidates,
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

const CASTER_HP = 100;

type RolledDiceHole = Extract<BattleHole, { kind: "rolledDice" }>;
type RolledDiceFill = Extract<BattleFill, { kind: "rolledDice" }>;

function spellRecordFrom(input: unknown): SpellRecord {
  const unit = decodeUnitRecordSync(input);
  if (unit.kind !== "spell") throw new Error("Expected a spell.");
  return unit;
}

function offeredModifiers(hole: RolledDiceHole) {
  return "spellDamageRollAbilityModifiers" in hole
    ? hole.spellDamageRollAbilityModifiers
    : undefined;
}

function requireOption(hole: RolledDiceHole) {
  const [option, ...others] = offeredModifiers(hole) ?? [];
  if (option === undefined) throw new Error("Expected an offered modifier.");
  expect(others).toEqual([]);
  return option;
}

function withChosenModifier(
  roll: RolledDiceFill,
  option: BattleSpellDamageRollAbilityModifierOption,
): RolledDiceFill {
  return {
    ...roll,
    spellDamageRollAbilityModifiers: [
      { procedureRef: option.procedureRef, groupIndex: option.groupIndex },
    ],
  };
}

function endedTurn(state: BattleState): BattleState {
  return requireResolved(endTurn({ state, actorId: currentActorId(state) }))
    .state;
}

function casterHp(state: BattleState): number {
  return Number(requireCombatant(state, spellCasterId).hp);
}

/**
 * A Sorcerer 6 (Charisma 16) with Elemental Affinity casts Dragon's Breath
 * (level 2) on the target, choosing the damage type; it is the target's turn.
 */
function dragonsBreathTargetTurn(
  affinity: DamageType,
  damageType: DamageType,
): BattleState {
  const session = spellBattle({
    preparedSpells: [spellRecordFrom(dragonsBreathInput)],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    casterClassLevels: ELEMENTAL_AFFINITY_CLASS_LEVELS,
    casterSpellcastingSourceClassName: "sorcerer",
    casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
    casterUnitRefs: [elementalAffinityUnitRef(affinity)],
    casterHp: CASTER_HP,
    casterMaxHp: CASTER_HP,
  });
  const act = bonusSpellAct({
    session,
    spellId: dragonsBreathUnitId,
    slotLevel: 2,
  });
  const cast = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetListFill(
          requireHole(act.initialHoles, "spellTargetList"),
          spellCasterId,
          dragonsBreathUnitId,
          [spellTargetId],
        ),
        damageTypeChoiceFill(
          requireHole(act.initialHoles, "damageTypeChoice"),
          damageType,
        ),
      ],
    }),
  ).state;
  return endedTurn(cast);
}

/** The target exhales at the caster, who fails the save; up to the roll. */
function exhaleDamageRoll(state: BattleState) {
  const exhaleAct = discoverBattleActCandidates(state).find(
    (act) =>
      act.subject.tag === "runtimeCommand" &&
      act.subject.command === "grantedAreaSaveDamageAction",
  );
  if (exhaleAct === undefined) throw new Error("Expected the exhale action.");
  const saveFill: BattleFill = {
    kind: "savingThrowOutcome",
    holeId: requireHole(exhaleAct.initialHoles, "savingThrowOutcome").holeId,
    value: {
      area: {
        originAnchorId: spellTargetId,
        affectedTargetIds: [spellCasterId],
      },
      outcomes: [
        { targetId: spellCasterId, succeeded: false, withoutRoll: true },
      ],
    },
  };
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({
      state,
      subject: exhaleAct.subject,
      fills: [saveFill, ...fills],
    });
  const hole = requireResultHole(resolve([]), "rolledDice");
  return {
    hole,
    // 3d6 rolled as 3 each: 9.
    roll: damageRollFillWithGroups(hole, [[3, 3, 3]]),
    /** Resolves the exhale with the roll, keeping the caster's Concentration. */
    resolveWith: (roll: RolledDiceFill) => {
      const concentration = requireResultHole(
        resolve([roll]),
        "concentrationSavingThrow",
      );
      return resolve([
        roll,
        {
          kind: "concentrationSavingThrow",
          holeId: concentration.holeId,
          value: { succeeded: true, withoutRoll: true },
        },
      ]);
    },
    resolveFirst: (roll: RolledDiceFill) => resolve([roll]),
  };
}

describe("battle runtime: the modifier on Dragon's Breath exhalations", () => {
  test("offers it on an exhalation of a matching type and adds it once", () => {
    const targetTurn = dragonsBreathTargetTurn("lightning", "lightning");
    const { hole, roll, resolveWith } = exhaleDamageRoll(targetTurn);
    const option = requireOption(hole);
    expect(option).toMatchObject({ groupIndex: 0, abilityModifier: 3 });
    expect(
      Schema.decodeUnknownSync(BattleHoleSchema)(
        Schema.encodeSync(BattleHoleSchema)(hole),
      ),
    ).toEqual(hole);
    const after = requireResolved(
      resolveWith(withChosenModifier(roll, option)),
    ).state;
    // 9 rolled, plus Charisma +3, halved by the caster's own Resistance
    // from Elemental Affinity (9 alone would deal 4).
    expect(casterHp(after)).toBe(CASTER_HP - 6);
  });

  test("offers nothing on a later exhalation once an earlier one took it", () => {
    const targetTurn = dragonsBreathTargetTurn("lightning", "lightning");
    const first = exhaleDamageRoll(targetTurn);
    const option = requireOption(first.hole);
    const nextTargetTurn = endedTurn(
      endedTurn(
        requireResolved(
          first.resolveWith(withChosenModifier(first.roll, option)),
        ).state,
      ),
    );
    const later = exhaleDamageRoll(nextTargetTurn);
    expect(offeredModifiers(later.hole)).toBeUndefined();
    expect(
      later.resolveFirst(withChosenModifier(later.roll, option)),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "The spell damage roll doesn't offer that ability modifier.",
    });
  });

  test("offers it on a later exhalation when an earlier one didn't take it", () => {
    const targetTurn = dragonsBreathTargetTurn("lightning", "lightning");
    const first = exhaleDamageRoll(targetTurn);
    const nextTargetTurn = endedTurn(
      endedTurn(requireResolved(first.resolveWith(first.roll)).state),
    );
    const later = exhaleDamageRoll(nextTargetTurn);
    const after = requireResolved(
      later.resolveWith(
        withChosenModifier(later.roll, requireOption(later.hole)),
      ),
    ).state;
    // (9 + 3) halved by the caster's Resistance.
    expect(casterHp(after)).toBe(casterHp(nextTargetTurn) - 6);
  });

  test("offers nothing when the chosen type isn't the affinity's", () => {
    const targetTurn = dragonsBreathTargetTurn("lightning", "fire");
    expect(offeredModifiers(exhaleDamageRoll(targetTurn).hole)).toBeUndefined();
  });
});
