// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-damage-roll-ability-modifier
//
// A lasting spell effect's later damage rolls are damage rolls of its casting:
// each one offers a feature's spell damage roll modifier until one of the
// casting's rolls takes it (ASSUMPTIONS.md A95).
import type { DamageType } from "@dnd/shared/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { requireResolved } from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleState,
} from "./battle-state-execution.ts";
import type { CombatantId } from "./index.ts";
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
import { BattleHoleSchema, combatantId } from "./index.ts";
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
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  discoverBattleActCandidates,
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

const CASTER_HP = 100;
const BYSTANDER_HP = 100;
/** A creature with no Resistance, caught in the exhalation's cone too. */
const bystanderId = combatantId("later-effects-exhalation-bystander");

type RolledDiceHole = Extract<BattleHole, { kind: "rolledDice" }>;
type RolledDiceFill = Extract<BattleFill, { kind: "rolledDice" }>;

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

/** Ends turns until the target, who exhales, is next to act again. */
function targetTurnAfter(state: BattleState): BattleState {
  let next = endedTurn(state);
  while (currentActorId(next) !== spellTargetId) next = endedTurn(next);
  return next;
}

function casterHp(state: BattleState): number {
  return Number(requireCombatant(state, spellCasterId).hp);
}

function bystanderHp(state: BattleState): number {
  return Number(requireCombatant(state, bystanderId).hp);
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
    preparedSpells: [spellRecord(dragonsBreathUnitId)],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    casterClassLevels: ELEMENTAL_AFFINITY_CLASS_LEVELS,
    casterSpellcastingSourceClassName: "sorcerer",
    casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
    casterUnitRefs: [elementalAffinityUnitRef(affinity)],
    casterHp: CASTER_HP,
    casterMaxHp: CASTER_HP,
    extraTargetIds: [bystanderId],
    extraTargetHp: BYSTANDER_HP,
    extraTargetMaxHp: BYSTANDER_HP,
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

type ExhalationSaveOutcome = {
  readonly targetId: CombatantId;
  readonly succeeded: boolean;
  readonly withoutRoll: true;
};

const CASTER_FAILS: readonly ExhalationSaveOutcome[] = [
  { targetId: spellCasterId, succeeded: false, withoutRoll: true },
];

/** The target exhales (by default at the caster, who fails); up to the roll. */
function exhaleDamageRoll(
  state: BattleState,
  outcomes: readonly ExhalationSaveOutcome[] = CASTER_FAILS,
) {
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
        affectedTargetIds: outcomes.map((outcome) => outcome.targetId),
      },
      outcomes,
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
    const nextTargetTurn = targetTurnAfter(
      requireResolved(first.resolveWith(withChosenModifier(first.roll, option)))
        .state,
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
    const nextTargetTurn = targetTurnAfter(
      requireResolved(first.resolveWith(first.roll)).state,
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

  test("adds it to every target's damage before a successful save halves it", () => {
    const targetTurn = dragonsBreathTargetTurn("lightning", "lightning");
    const { hole, roll, resolveWith } = exhaleDamageRoll(targetTurn, [
      { targetId: spellCasterId, succeeded: false, withoutRoll: true },
      { targetId: bystanderId, succeeded: true, withoutRoll: true },
    ]);
    const option = requireOption(hole);
    const after = requireResolved(
      resolveWith(withChosenModifier(roll, option)),
    ).state;
    // (9 + 3) halved by the bystander's successful save; adding the modifier
    // after halving would deal 4 + 3 = 7.
    expect(bystanderHp(after)).toBe(BYSTANDER_HP - 6);
    // (9 + 3) halved by the caster's own Resistance.
    expect(casterHp(after)).toBe(CASTER_HP - 6);
    const caster = requireCombatant(after, spellCasterId);
    expect(
      caster.origin.kind === "character"
        ? caster.origin.spellDamageRollAbilityModifierUses
        : [],
    ).toEqual([
      expect.objectContaining({ featureProcedureRef: option.procedureRef }),
    ]);
  });

  test("offers nothing when the chosen type isn't the affinity's", () => {
    const targetTurn = dragonsBreathTargetTurn("lightning", "fire");
    expect(offeredModifiers(exhaleDamageRoll(targetTurn).hole)).toBeUndefined();
  });
});
