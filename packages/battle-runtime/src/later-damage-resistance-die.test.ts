// The Resistance cantrip lowers damage of its type by 1d4, once per turn
// (spells.md:4632). Damage that comes later than its casting asks for the die
// too: at the start or end of a turn, from an area and from a move. A caster
// under Ray of Enfeeblement "subtracts 1d8 from all its damage rolls"
// (spells.md:4499), so its spell's later damage asks for the 1d8 first.
import type { DamageType } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  requireResolved,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { type CombatantId, combatantId } from "./identity.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import type {
  BattleFill,
  BattleHole,
  BattleResolutionResult,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  battleProcedureExecutionRefForTest,
  withAttackHitEffectSpellUse,
} from "./battle-runtime.test-support.ts";
import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import {
  acidArrowUnitId,
  cloudkillUnitId,
  ensnaringStrikeUnitId,
  flamingSphereUnitId,
  moonbeamUnitId,
  spellCasterId,
  spellTargetId,
  spikeGrowthUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
  weaponAttackSubject,
  zeroAbilityWeaponAttackWithSyntheticMastery,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  cloudkillAreaFill,
  cloudkillAreaHazardSaveAct,
  flamingSphereAreaFill,
  flamingSphereEndTurnAct,
  flamingSphereRamAct,
  flamingSphereRamMovementFill,
  moonbeamAreaFill,
  moonbeamEndTurnSaveAct,
  requireSpellDamageReductionHole,
  savingThrowOutcomeFill,
  singleTargetSavingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
  spikeGrowthAreaFill,
  withResistanceEffect,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  guardianOfFaithCast,
  guardianOfFaithTurnStartSave,
  spikeGrowthMoveFill,
} from "./later-damage-resistance-die.test-support.ts";
import {
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

const TARGET_HP = 100;

type RolledDiceHole = Extract<BattleHole, { kind: "rolledDice" }>;
type RolledDiceFill = Extract<BattleFill, { kind: "rolledDice" }>;

function hp(state: BattleState): number {
  return Number(requireCombatant(state, spellTargetId).hp);
}

function endedTurn(state: BattleState): BattleState {
  return requireResolved(endTurn({ state, actorId: currentActorId(state) }))
    .state;
}

function dieQuestion(result: BattleResolutionResult): RolledDiceHole {
  if (result.tag !== "needsHoles") {
    throw new Error(`Expected a question, got ${result.tag}.`);
  }
  const holes =
    result.frontier.kind === "holes" ? result.frontier.holes : ([] as const);
  return requireSpellDamageReductionHole(holes);
}

function wards(
  state: BattleState,
  damageType: DamageType,
  usedThisTurn = false,
  targetId: CombatantId = spellTargetId,
): BattleState {
  return withResistanceEffect(state, targetId, damageType, usedThisTurn);
}

function resistanceUsed(
  state: BattleState,
  targetId: CombatantId = spellTargetId,
): boolean | undefined {
  const effect = requireCombatant(state, targetId).activeEffects.find(
    (candidate) => candidate.kind === "spellDamageReduction",
  );
  return effect?.kind === "spellDamageReduction"
    ? effect.usedThisTurn
    : undefined;
}

/**
 * One later damage, sent through `resolve`: it asks for the die after the
 * damage roll, refuses a wrong die, and takes the die off the damage.
 */
function expectDieLowers(input: {
  readonly warded: BattleState;
  readonly resolve: (
    state: BattleState,
    fills: readonly BattleFill[],
  ) => BattleResolutionResult;
  readonly roll: (state: BattleState) => RolledDiceFill;
  readonly rolled: number;
  /** False when the damage ends the turn: the next turn frees the spell. */
  readonly usedAfter?: boolean;
}) {
  const roll = input.roll(input.warded);
  const die = dieQuestion(input.resolve(input.warded, [roll]));
  expect(die).toMatchObject({
    spellDamageReduction: { targetId: spellTargetId },
  });
  for (const { wrong, message } of [
    { wrong: [5], message: "filled die roll 5 is outside d4" },
    {
      wrong: [1, 1],
      message: "filled dice count does not match current phase",
    },
  ]) {
    expect(
      input.resolve(input.warded, [
        roll,
        damageRollFillWithGroups(die, [wrong]),
      ]),
    ).toMatchObject({ tag: "invalid", message });
  }
  const lowered = requireResolved(
    input.resolve(input.warded, [roll, damageRollFillWithGroups(die, [[3]])]),
  ).state;
  expect(hp(lowered)).toBe(hp(input.warded) - (input.rolled - 3));
  expect(resistanceUsed(lowered)).toBe(input.usedAfter ?? true);
  return { die, lowered };
}

/**
 * The same damage once the spell helped this turn: no die is asked, and a die
 * sent anyway is refused.
 */
function expectNoDieOnceUsed(input: {
  readonly state: BattleState;
  readonly damageType: DamageType;
  readonly die: RolledDiceHole;
  readonly resolve: (
    state: BattleState,
    fills: readonly BattleFill[],
  ) => BattleResolutionResult;
  readonly roll: (state: BattleState) => RolledDiceFill;
  readonly rolled: number;
}) {
  const used = wards(input.state, input.damageType, true);
  const roll = input.roll(used);
  const plain = requireResolved(input.resolve(used, [roll])).state;
  expect(hp(plain)).toBe(hp(used) - input.rolled);
  expect(
    input.resolve(used, [roll, damageRollFillWithGroups(input.die, [[3]])]),
  ).toMatchObject({ tag: "invalid" });
}

/** The caster is under another creature's Ray of Enfeeblement. */
function enfeebled(state: BattleState): BattleState {
  return battleStateWithAllocatedEffectForTest({
    state,
    ownerId: spellCasterId,
    effect: {
      kind: "sourceDamageRollPenalty",
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        "ray-of-enfeeblement",
      ),
      sourceCombatantId: spellTargetId,
      amount: { dice: 1, dieSize: 8 },
      expiresAt: { kind: "concentration", combatantId: spellTargetId },
    },
  });
}

function questionWith(
  result: BattleResolutionResult,
  key: "sourceDamageRollPenalty" | "spellDamageReduction",
): RolledDiceHole {
  const holes =
    result.tag === "needsHoles" && result.frontier.kind === "holes"
      ? result.frontier.holes
      : [];
  const hole = holes.find(
    (candidate) => candidate.kind === "rolledDice" && key in candidate,
  );
  if (hole?.kind !== "rolledDice")
    throw new Error(`Expected a ${key} question.`);
  return hole;
}

/**
 * One later damage of an enfeebled caster's spell to a warded creature: the
 * 1d8 is asked after the damage roll and refuses a wrong die or a second
 * answer, then the Resistance die is asked, and both come off the damage.
 */
function expectEnfeebledDamage(input: {
  readonly state: BattleState;
  readonly damageType: DamageType;
  readonly resolve: (
    state: BattleState,
    fills: readonly BattleFill[],
  ) => BattleResolutionResult;
  readonly roll: (state: BattleState) => RolledDiceFill;
  readonly rolled: number;
}) {
  const state = wards(enfeebled(input.state), input.damageType);
  const roll = input.roll(state);
  const penalty = questionWith(
    input.resolve(state, [roll]),
    "sourceDamageRollPenalty",
  );
  expect(penalty).toMatchObject({
    sourceDamageRollPenalty: { affectedCombatantId: spellCasterId },
  });
  for (const { wrong, message } of [
    { wrong: [9], message: "filled die roll 9 is outside d8" },
    {
      wrong: [1, 1],
      message: "filled dice count does not match current phase",
    },
  ]) {
    expect(
      input.resolve(state, [roll, damageRollFillWithGroups(penalty, [wrong])]),
    ).toMatchObject({ tag: "invalid", message });
  }
  const lowered = damageRollFillWithGroups(penalty, [[1]]);
  expect(input.resolve(state, [roll, lowered, lowered])).toMatchObject({
    tag: "invalid",
    message: "Source damage roll penalty roll was filled twice.",
  });
  const die = questionWith(
    input.resolve(state, [roll, lowered]),
    "spellDamageReduction",
  );
  const dealt = requireResolved(
    input.resolve(state, [roll, lowered, damageRollFillWithGroups(die, [[1]])]),
  ).state;
  expect(hp(dealt)).toBe(hp(state) - (input.rolled - 1 - 1));
}

describe("the Resistance die on damage at the start of a turn", () => {
  function ensnared() {
    const spell = spellRecord(ensnaringStrikeUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      attack: zeroAbilityWeaponAttackWithSyntheticMastery("weapon_shortbow"),
      targetHp: 20,
      targetMaxHp: 20,
    });
    const subject = weaponAttackSubject(session, "Shortbow");
    const targetFill = attackTargetFill(
      requireResultHole(
        resolveBattleSubject({ state: session.state, subject, fills: [] }),
        "targetChoice",
      ),
      spellCasterId,
      spellTargetId,
    );
    const rollFill = attackRollFill(
      requireResultHole(
        resolveBattleSubject({
          state: session.state,
          subject,
          fills: [targetFill],
        }),
        "attackRoll",
      ),
      { total: 15, naturalD20: 10 },
    );
    const ensnaring = withAttackHitEffectSpellUse({
      state: session.state,
      subject,
      fills: [targetFill, rollFill],
    });
    const fills = [
      ...ensnaring.fills,
      savingThrowOutcomeFill(
        requireResultHole(ensnaring.result, "savingThrowOutcome"),
        [{ targetId: spellTargetId, succeeded: false, withoutRoll: true }],
      ),
    ];
    const damage = requireResultHole(
      resolveBattleSubject({ state: session.state, subject, fills }),
      "rolledDice",
    );
    return requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject,
        fills: [...fills, damageRollFillWithGroups(damage, [[3]])],
      }),
    ).state;
  }

  const resolve = (state: BattleState, fills: readonly BattleFill[]) =>
    endTurn({ state, actorId: spellCasterId, fills: [...fills] });
  // The vines' 1d6 rolled as 4.
  const roll = (state: BattleState) =>
    damageRollFillWithGroups(
      requireResultHole(resolve(state, []), "rolledDice"),
      [[4]],
    );

  test("Ensnaring Strike's vines ask for the die and take it off the damage", () => {
    expectDieLowers({
      warded: wards(ensnared(), "piercing"),
      resolve,
      roll,
      rolled: 4,
    });
    // An enfeebled caster's 1d8 comes off first (spells.md:4499).
    expectEnfeebledDamage({
      state: ensnared(),
      damageType: "piercing",
      resolve,
      roll,
      rolled: 4,
    });
  });

  test("damage of another type asks for no die and refuses one", () => {
    const state = ensnared();
    const { die } = expectDieLowers({
      warded: wards(state, "piercing"),
      resolve,
      roll,
      rolled: 4,
    });
    const warded = wards(state, "fire");
    const plain = requireResolved(resolve(warded, [roll(warded)])).state;
    expect(hp(plain)).toBe(hp(warded) - 4);
    expect(resistanceUsed(plain)).toBe(false);
    expect(
      resolve(warded, [roll(warded), damageRollFillWithGroups(die, [[3]])]),
    ).toMatchObject({ tag: "invalid" });
  });
});

function acidArrowHit(session: BattleRuntimeSession, targetId: CombatantId) {
  const act = spellAct({ session, spellId: acidArrowUnitId, slotLevel: 2 });
  const target = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    acidArrowUnitId,
    act.subject.actorId,
    targetId,
  );
  const attack = attackRollFill(
    requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [target],
      }),
      "attackRoll",
    ),
    { total: 18, naturalD20: 12 },
  );
  const damage = requireResultHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [target, attack],
    }),
    "rolledDice",
  );
  return requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [target, attack, damageRollFillWithGroups(damage, [[1, 1, 1, 1]])],
    }),
  ).state;
}

describe("the Resistance die on damage at the end of a turn", () => {
  function burning() {
    const session = spellBattle({
      preparedSpells: [spellRecord(acidArrowUnitId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetHp: TARGET_HP,
      targetMaxHp: TARGET_HP,
    });
    return endedTurn(acidArrowHit(session, spellTargetId));
  }

  const resolve = (state: BattleState, fills: readonly BattleFill[]) =>
    endTurn({ state, actorId: spellTargetId, fills: [...fills] });
  // The acid's 2d4 rolled as 2 and 2.
  const roll = (state: BattleState) =>
    damageRollFillWithGroups(
      requireResultHole(resolve(state, []), "rolledDice"),
      [[2, 2]],
    );

  test("Acid Arrow's later acid asks for the die and takes it off the damage", () => {
    const state = burning();
    const { die } = expectDieLowers({
      warded: wards(state, "acid"),
      resolve,
      roll,
      rolled: 4,
      usedAfter: false,
    });
    expectNoDieOnceUsed({
      state,
      damageType: "acid",
      die,
      resolve,
      roll,
      rolled: 4,
    });
  });

  test("an enfeebled caster's later acid asks for the 1d8, then the die", () => {
    expectEnfeebledDamage({
      state: burning(),
      damageType: "acid",
      resolve,
      roll,
      rolled: 4,
    });
  });

  test("two Acid Arrows ending at once ask for one die, and it lowers one of them", () => {
    const spell = spellRecord(acidArrowUnitId);
    const sharedTargetId = combatantId(
      "resistance-die-acid-arrow-shared-target",
    );
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetSpellcasting: wizardSpellcasting({
        preparedSpells: [spell],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      }),
      extraTargetIds: [sharedTargetId],
      extraTargetHp: 40,
      extraTargetMaxHp: 40,
    });
    const casterTurnEnded = endedTurn(acidArrowHit(session, sharedTargetId));
    const secondCast = acidArrowHit(
      battleRuntimeSessionForTest({
        state: casterTurnEnded,
        context: session.context,
      }),
      sharedTargetId,
    );
    const state = wards(endedTurn(secondCast), "acid", false, sharedTargetId);
    const subject = {
      tag: "runtimeCommand" as const,
      actorId: sharedTargetId,
      command: "endTurn" as const,
    };
    const asked = resolveBattleSubject({ state, subject, fills: [] });
    if (asked.tag !== "needsHoles" || asked.frontier.kind !== "holes") {
      throw new Error("Expected the two delayed-damage rolls.");
    }
    const rolls = asked.frontier.holes
      .filter((hole) => hole.kind === "rolledDice")
      .map((hole) => damageRollFillWithGroups(hole, [[2, 2]]));
    expect(rolls).toHaveLength(2);
    const dice = resolveBattleSubject({ state, subject, fills: rolls });
    if (dice.tag !== "needsHoles" || dice.frontier.kind !== "holes") {
      throw new Error("Expected the Resistance die.");
    }
    expect(dice.frontier.holes).toHaveLength(1);
    const die = requireSpellDamageReductionHole(dice.frontier.holes);
    const after = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [...rolls, damageRollFillWithGroups(die, [[3]])],
      }),
    ).state;
    // 4 and 4, one of them lowered by 3.
    expect(Number(requireCombatant(after, sharedTargetId).hp)).toBe(
      Number(requireCombatant(state, sharedTargetId).hp) - 5,
    );
  });
  test("two enfeebled casters' Acid Arrows each lose a 1d8, and one die lowers one", () => {
    const spell = spellRecord(acidArrowUnitId);
    const sharedTargetId = combatantId("enfeebled-acid-arrow-shared-target");
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetSpellcasting: wizardSpellcasting({
        preparedSpells: [spell],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      }),
      extraTargetIds: [sharedTargetId],
      extraTargetHp: 40,
      extraTargetMaxHp: 40,
    });
    const casterTurnEnded = endedTurn(acidArrowHit(session, sharedTargetId));
    const secondCast = acidArrowHit(
      battleRuntimeSessionForTest({
        state: casterTurnEnded,
        context: session.context,
      }),
      sharedTargetId,
    );
    const state = battleStateWithAllocatedEffectForTest({
      state: wards(
        enfeebled(endedTurn(secondCast)),
        "acid",
        false,
        sharedTargetId,
      ),
      ownerId: spellTargetId,
      effect: {
        kind: "sourceDamageRollPenalty",
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          "second-ray-of-enfeeblement",
        ),
        sourceCombatantId: spellCasterId,
        amount: { dice: 1, dieSize: 8 },
        expiresAt: { kind: "concentration", combatantId: spellCasterId },
      },
    });
    const subject = {
      tag: "runtimeCommand" as const,
      actorId: sharedTargetId,
      command: "endTurn" as const,
    };
    const asked: string[] = [];
    let fills: readonly BattleFill[] = [];
    let result = resolveBattleSubject({ state, subject, fills });
    while (result.tag === "needsHoles" && result.frontier.kind === "holes") {
      const answers = result.frontier.holes.flatMap((hole) => {
        if (hole.kind !== "rolledDice") return [];
        const kind =
          "sourceDamageRollPenalty" in hole
            ? "1d8"
            : "spellDamageReduction" in hole
              ? "d4"
              : "damage";
        asked.push(kind);
        const dice = kind === "1d8" ? [1] : kind === "d4" ? [2] : [2, 2];
        return [damageRollFillWithGroups(hole, [dice])];
      });
      if (answers.length === 0) break;
      fills = [...fills, ...answers];
      result = resolveBattleSubject({ state, subject, fills });
    }
    expect([...asked].sort()).toEqual(["1d8", "1d8", "d4", "damage", "damage"]);
    // 4 and 4, each less a 1d8 of 1, and one of them less a die of 2.
    expect(
      Number(
        requireCombatant(requireResolved(result).state, sharedTargetId).hp,
      ),
    ).toBe(Number(requireCombatant(state, sharedTargetId).hp) - 4);
  });
});

describe("the Resistance die asked beside another damage roll", () => {
  const phantasmalKiller = "phantasmal_killer";
  const endTurnOf = (actorId: CombatantId) => ({
    tag: "runtimeCommand" as const,
    actorId,
    command: "endTurn" as const,
  });
  const openHoles = (result: BattleResolutionResult) => {
    if (result.tag !== "needsHoles" || result.frontier.kind !== "holes") {
      throw new Error(`Expected questions, got ${JSON.stringify(result)}.`);
    }
    return result.frontier.holes;
  };

  /** The target ends its turn under Phantasmal Killer with acid on it. */
  function acidAndNightmare() {
    const session = spellBattle({
      preparedSpells: [
        spellRecord(acidArrowUnitId),
        spellRecord(phantasmalKiller),
      ],
      spellSlots: [
        { spellLevel: 2, count: 1 },
        { spellLevel: 4, count: 1 },
      ],
      targetHp: TARGET_HP,
      targetMaxHp: TARGET_HP,
    });
    const answers = (hole: BattleHole): BattleFill => {
      if (hole.kind === "targetChoice")
        return spellTargetFill(
          hole,
          phantasmalKiller,
          spellCasterId,
          spellTargetId,
        );
      if (hole.kind === "savingThrowOutcome")
        return singleTargetSavingThrowOutcomeFill(hole, spellTargetId, false);
      if (hole.kind === "rolledDice")
        return damageRollFillWithGroups(hole, [[1, 1, 1, 1]]);
      throw new Error(`Unexpected ${hole.kind}.`);
    };
    const settles = (
      state: BattleState,
      subject: BattleSubject,
      fills: readonly BattleFill[] = [],
    ): BattleState => {
      const result = resolveBattleSubject({ state, subject, fills });
      if (result.tag !== "needsHoles") return requireResolved(result).state;
      const [hole] = openHoles(result);
      if (hole === undefined) throw new Error("Expected a question.");
      return settles(state, subject, [...fills, answers(hole)]);
    };
    const cast = spellAct({ session, spellId: phantasmalKiller, slotLevel: 4 });
    const haunted = endedTurn(settles(session.state, cast.subject));
    const again = settles(haunted, endTurnOf(spellTargetId));
    return endedTurn(
      acidArrowHit(
        battleRuntimeSessionForTest({ ...session, state: again }),
        spellTargetId,
      ),
    );
  }

  test("a wrong die is refused while the other roll is still open", () => {
    const state = wards(acidAndNightmare(), "acid");
    const subject = endTurnOf(spellTargetId);
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state, subject, fills });
    const first = openHoles(resolve([]));
    const fills = first.map((hole) =>
      hole.kind === "savingThrowOutcome"
        ? singleTargetSavingThrowOutcomeFill(hole, spellTargetId, false)
        : damageRollFillWithGroups(requireHole([hole], "rolledDice"), [[4, 4]]),
    );
    const both = openHoles(resolve(fills));
    expect(both).toHaveLength(2);
    const die = requireSpellDamageReductionHole(both);
    const nightmare = requireHole(
      both.filter((hole) => hole !== die),
      "rolledDice",
    );
    expect(
      resolve([...fills, damageRollFillWithGroups(die, [[5]])]),
    ).toMatchObject({
      tag: "invalid",
      message: "filled die roll 5 is outside d4",
    });
    expect(
      resolve([...fills, damageRollFillWithGroups(nightmare, [[11, 1, 1, 1]])]),
    ).toMatchObject({ tag: "invalid" });
    const after = requireResolved(
      resolve([
        ...fills,
        damageRollFillWithGroups(die, [[3]]),
        damageRollFillWithGroups(nightmare, [[2, 2, 2, 2]]),
      ]),
    ).state;
    // 8 acid lowered by 3, and 8 psychic.
    expect(hp(after)).toBe(hp(state) - 13);
  });

  test("a wrong die sent after the other roll is refused", () => {
    const state = wards(acidAndNightmare(), "acid");
    const subject = endTurnOf(spellTargetId);
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state, subject, fills });
    const fills = openHoles(resolve([])).map((hole) =>
      hole.kind === "savingThrowOutcome"
        ? singleTargetSavingThrowOutcomeFill(hole, spellTargetId, false)
        : damageRollFillWithGroups(requireHole([hole], "rolledDice"), [[4, 4]]),
    );
    const both = openHoles(resolve(fills));
    const die = requireSpellDamageReductionHole(both);
    const nightmare = requireHole(
      both.filter((hole) => hole !== die),
      "rolledDice",
    );
    const rolled = [
      ...fills,
      damageRollFillWithGroups(nightmare, [[2, 2, 2, 2]]),
    ];
    expect(openHoles(resolve(rolled))).toEqual([die]);
    // A 5 on the d4, and two dice where one is asked.
    expect(
      resolve([...rolled, damageRollFillWithGroups(die, [[5]])]),
    ).toMatchObject({
      tag: "invalid",
      message: "filled die roll 5 is outside d4",
    });
    expect(
      resolve([...rolled, damageRollFillWithGroups(die, [[3, 3]])]),
    ).toMatchObject({
      tag: "invalid",
      message: "filled dice count does not match current phase",
    });
  });
});

describe("the Resistance die on a standing area's damage", () => {
  function cloudkill() {
    const session = spellBattle({
      preparedSpells: [spellRecord(cloudkillUnitId)],
      spellSlots: [{ spellLevel: 5, count: 1 }],
      targetHp: TARGET_HP,
      targetMaxHp: TARGET_HP,
    });
    const act = spellAct({ session, spellId: cloudkillUnitId, slotLevel: 5 });
    const cast = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          cloudkillAreaFill(requireHole(act.initialHoles, "spellAreaChoice")),
        ],
      }),
    ).state;
    return { session, state: endedTurn(cast) };
  }

  test("Cloudkill at the end of a turn asks for the die and takes it off the damage", () => {
    const { session, state } = cloudkill();
    const saveAct = (at: BattleState) =>
      cloudkillAreaHazardSaveAct(
        battleRuntimeSessionForTest({ ...session, state: at }),
        spellTargetId,
        "endsTurnInArea",
      );
    const saveFill = (at: BattleState) =>
      singleTargetSavingThrowOutcomeFill(
        requireHole(saveAct(at).initialHoles, "savingThrowOutcome"),
        spellTargetId,
        false,
      );
    const resolve = (at: BattleState, fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: at,
        subject: saveAct(at).subject,
        fills: [saveFill(at), ...fills],
      });
    // 5d8 rolled as 6 each.
    const roll = (at: BattleState) =>
      damageRollFillWithGroups(
        requireResultHole(resolve(at, []), "rolledDice"),
        [[6, 6, 6, 6, 6]],
      );
    const { die } = expectDieLowers({
      warded: wards(state, "poison"),
      resolve,
      roll,
      rolled: 30,
    });
    // An enfeebled caster's 1d8 comes off first (spells.md:4499).
    expectEnfeebledDamage({
      state: state,
      damageType: "poison",
      resolve,
      roll,
      rolled: 30,
    });
    expectNoDieOnceUsed({
      state,
      damageType: "poison",
      die,
      resolve,
      roll,
      rolled: 30,
    });
  });
});

describe("the Resistance die on a standing area's fixed damage", () => {
  test("Guardian of Faith's 20 Radiant asks for the die and takes it off", () => {
    const session = spellBattle({
      preparedSpells: [spellRecord("guardian_of_faith")],
      spellSlots: [{ spellLevel: 4, count: 1 }],
      targetHp: TARGET_HP,
      targetMaxHp: TARGET_HP,
    });
    const state = endedTurn(
      requireResolved(guardianOfFaithCast(session)).state,
    );
    const subject = guardianOfFaithTurnStartSave(
      state,
      spellTargetId,
      spellCasterId,
    );
    const saveFill = (at: BattleState) =>
      singleTargetSavingThrowOutcomeFill(
        requireResultHole(
          resolveBattleSubject({ state: at, subject, fills: [] }),
          "savingThrowOutcome",
        ),
        spellTargetId,
        false,
      );
    const resolve = (at: BattleState, fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: at,
        subject,
        fills: [saveFill(at), ...fills],
      });
    const warded = wards(state, "radiant");
    const die = dieQuestion(resolve(warded, []));
    // Fixed damage is no damage roll, so an enfeebled caster loses no 1d8.
    expect(dieQuestion(resolve(enfeebled(warded), []))).toEqual(die);
    for (const { wrong, message } of [
      { wrong: [5], message: "filled die roll 5 is outside d4" },
      {
        wrong: [1, 1],
        message: "filled dice count does not match current phase",
      },
    ]) {
      expect(
        resolve(warded, [damageRollFillWithGroups(die, [wrong])]),
      ).toMatchObject({ tag: "invalid", message });
    }
    const lowered = requireResolved(
      resolve(warded, [damageRollFillWithGroups(die, [[3]])]),
    ).state;
    expect(hp(lowered)).toBe(TARGET_HP - 17);
    expect(resistanceUsed(lowered)).toBe(true);

    const used = wards(state, "radiant", true);
    expect(hp(requireResolved(resolve(used, [])).state)).toBe(TARGET_HP - 20);
    expect(resolve(used, [damageRollFillWithGroups(die, [[3]])])).toMatchObject(
      { tag: "invalid" },
    );
  });
});

describe("the Resistance die on a moved area's damage", () => {
  function moved(spellId: string) {
    const session = spellBattle({
      preparedSpells: [spellRecord(spellId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetHp: TARGET_HP,
      targetMaxHp: TARGET_HP,
    });
    const act = spellAct({ session, spellId, slotLevel: 2 });
    const area = requireHole(act.initialHoles, "spellAreaChoice");
    const fill =
      spellId === flamingSphereUnitId
        ? flamingSphereAreaFill(area)
        : spellId === moonbeamUnitId
          ? moonbeamAreaFill(area)
          : spikeGrowthAreaFill(area);
    const cast = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [fill],
      }),
    ).state;
    return { session, cast };
  }

  function endOfTurnSave(session: BattleRuntimeSession, spellId: string) {
    const saveAct = (at: BattleState) => {
      const turnSession = battleRuntimeSessionForTest({
        ...session,
        state: at,
      });
      return spellId === flamingSphereUnitId
        ? flamingSphereEndTurnAct(turnSession)
        : moonbeamEndTurnSaveAct(turnSession);
    };
    const resolve = (at: BattleState, fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: at,
        subject: saveAct(at).subject,
        fills: [
          singleTargetSavingThrowOutcomeFill(
            requireHole(saveAct(at).initialHoles, "savingThrowOutcome"),
            spellTargetId,
            false,
          ),
          ...fills,
        ],
      });
    // 2d6 or 2d10 rolled as 3 and 4.
    const roll = (at: BattleState) =>
      damageRollFillWithGroups(
        requireResultHole(resolve(at, []), "rolledDice"),
        [[3, 4]],
      );
    return { resolve, roll };
  }

  test.each([
    { spellId: flamingSphereUnitId, damageType: "fire" as const },
    { spellId: moonbeamUnitId, damageType: "radiant" as const },
  ])(
    "$spellId at the end of a turn asks for the die and takes it off the damage",
    ({ spellId, damageType }) => {
      const { session, cast } = moved(spellId);
      const state = endedTurn(cast);
      const { resolve, roll } = endOfTurnSave(session, spellId);
      const { die } = expectDieLowers({
        warded: wards(state, damageType),
        resolve,
        roll,
        rolled: 7,
        usedAfter: false,
      });
      // An enfeebled caster's 1d8 comes off first (spells.md:4499).
      expectEnfeebledDamage({
        state: state,
        damageType,
        resolve,
        roll,
        rolled: 7,
      });
      expectNoDieOnceUsed({ state, damageType, die, resolve, roll, rolled: 7 });
    },
  );

  test("Moonbeam on a creature that enters it asks for the die, and refuses one once used", () => {
    const { cast } = moved(moonbeamUnitId);
    const state = endedTurn(cast);
    const moonbeam = requireCombatant(state, spellCasterId).activeEffects.find(
      (effect) => effect.kind === "persistentAreaSaveDamage",
    );
    if (moonbeam === undefined) throw new Error("Expected Moonbeam.");
    const subject = {
      tag: "runtimeCommand" as const,
      actorId: spellTargetId,
      command: "movableZoneSave" as const,
      areaId: moonbeam.areaId,
      effectRef: moonbeam.effectRef,
      trigger: "entersArea" as const,
    };
    const resolve = (at: BattleState, fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: at,
        subject,
        fills: [
          singleTargetSavingThrowOutcomeFill(
            requireResultHole(
              resolveBattleSubject({ state: at, subject, fills: [] }),
              "savingThrowOutcome",
            ),
            spellTargetId,
            false,
          ),
          ...fills,
        ],
      });
    const roll = (at: BattleState) =>
      damageRollFillWithGroups(
        requireResultHole(resolve(at, []), "rolledDice"),
        [[3, 4]],
      );
    const { die } = expectDieLowers({
      warded: wards(state, "radiant"),
      resolve,
      roll,
      rolled: 7,
    });
    // An enfeebled caster's 1d8 comes off first (spells.md:4499).
    expectEnfeebledDamage({
      state: state,
      damageType: "radiant",
      resolve,
      roll,
      rolled: 7,
    });
    expectNoDieOnceUsed({
      state,
      damageType: "radiant",
      die,
      resolve,
      roll,
      rolled: 7,
    });
  });

  test("Flaming Sphere's ram asks for the die and takes it off the damage", () => {
    const { session, cast } = moved(flamingSphereUnitId);
    const ram = flamingSphereRamAct(
      battleRuntimeSessionForTest({ ...session, state: cast }),
    );
    const ramFills = [
      flamingSphereRamMovementFill(
        requireHole(ram.initialHoles, "movableZoneRamMovement"),
      ),
      singleTargetSavingThrowOutcomeFill(
        requireHole(ram.initialHoles, "savingThrowOutcome"),
        spellTargetId,
        false,
      ),
    ];
    const resolve = (at: BattleState, fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: at,
        subject: ram.subject,
        fills: [...ramFills, ...fills],
      });
    const roll = (at: BattleState) =>
      damageRollFillWithGroups(
        requireResultHole(resolve(at, []), "rolledDice"),
        [[3, 4]],
      );
    const { die } = expectDieLowers({
      warded: wards(cast, "fire"),
      resolve,
      roll,
      rolled: 7,
    });
    // An enfeebled caster's 1d8 comes off first (spells.md:4499).
    expectEnfeebledDamage({
      state: cast,
      damageType: "fire",
      resolve,
      roll,
      rolled: 7,
    });
    expectNoDieOnceUsed({
      state: cast,
      damageType: "fire",
      die,
      resolve,
      roll,
      rolled: 7,
    });
  });
});

describe("the Resistance die on Spike Growth's damage", () => {
  test("a move through the thorns asks for the die and takes it off the damage", () => {
    const session = spellBattle({
      preparedSpells: [spellRecord(spikeGrowthUnitId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetHp: TARGET_HP,
      targetMaxHp: TARGET_HP,
    });
    const act = spellAct({ session, spellId: spikeGrowthUnitId, slotLevel: 2 });
    const state = endedTurn(
      requireResolved(
        resolveBattleSubject({
          state: session.state,
          subject: act.subject,
          fills: [
            spikeGrowthAreaFill(
              requireHole(act.initialHoles, "spellAreaChoice"),
            ),
          ],
        }),
      ).state,
    );
    const subject = {
      tag: "runtimeCommand" as const,
      actorId: spellTargetId,
      command: "move" as const,
    };
    const move = (at: BattleState) =>
      spikeGrowthMoveFill({
        state: at,
        subject,
        casterId: spellCasterId,
        feet: 5,
      });
    const resolve = (at: BattleState, fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state: at, subject, fills: [move(at), ...fills] });
    // 2d4 rolled as 2 and 2.
    const roll = (at: BattleState) =>
      damageRollFillWithGroups(
        requireResultHole(resolve(at, []), "rolledDice"),
        [[2, 2]],
      );
    const { die } = expectDieLowers({
      warded: wards(state, "piercing"),
      resolve,
      roll,
      rolled: 4,
    });
    // An enfeebled caster's 1d8 comes off first (spells.md:4499).
    expectEnfeebledDamage({
      state: state,
      damageType: "piercing",
      resolve,
      roll,
      rolled: 4,
    });
    expectNoDieOnceUsed({
      state,
      damageType: "piercing",
      die,
      resolve,
      roll,
      rolled: 4,
    });
  });
});

describe("the order of an enfeebled caster's 1d8 and the save", () => {
  // Cloudkill's 5d8 against a warded target, with a 1d8 and then a die of 2.
  test.each([
    {
      name: "the 1d8 comes off before a successful save halves",
      succeeded: true,
      rolled: [6, 6, 6, 6, 6],
      penalty: 3,
      // 30 less 3 is 27, halved to 13, less 2.
      taken: 11,
    },
    {
      name: "a 1d8 above the roll leaves no damage and asks no die",
      succeeded: false,
      rolled: [1, 1, 1, 1, 1],
      penalty: 8,
      taken: 0,
    },
  ])("$name", ({ succeeded, rolled, penalty, taken }) => {
    const session = spellBattle({
      preparedSpells: [spellRecord(cloudkillUnitId)],
      spellSlots: [{ spellLevel: 5, count: 1 }],
      targetHp: TARGET_HP,
      targetMaxHp: TARGET_HP,
    });
    const act = spellAct({ session, spellId: cloudkillUnitId, slotLevel: 5 });
    const at = wards(
      enfeebled(
        endedTurn(
          requireResolved(
            resolveBattleSubject({
              state: session.state,
              subject: act.subject,
              fills: [
                cloudkillAreaFill(
                  requireHole(act.initialHoles, "spellAreaChoice"),
                ),
              ],
            }),
          ).state,
        ),
      ),
      "poison",
    );
    const saveAct = cloudkillAreaHazardSaveAct(
      battleRuntimeSessionForTest({ ...session, state: at }),
      spellTargetId,
      "endsTurnInArea",
    );
    const resolve = (...fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: at,
        subject: saveAct.subject,
        fills: [
          singleTargetSavingThrowOutcomeFill(
            requireHole(saveAct.initialHoles, "savingThrowOutcome"),
            spellTargetId,
            succeeded,
          ),
          ...fills,
        ],
      });
    const roll = damageRollFillWithGroups(
      requireResultHole(resolve(), "rolledDice"),
      [rolled],
    );
    const lowered = damageRollFillWithGroups(
      questionWith(resolve(roll), "sourceDamageRollPenalty"),
      [[penalty]],
    );
    const afterPenalty = resolve(roll, lowered);
    const after =
      taken === 0
        ? requireResolved(afterPenalty).state
        : requireResolved(
            resolve(
              roll,
              lowered,
              damageRollFillWithGroups(
                questionWith(afterPenalty, "spellDamageReduction"),
                [[2]],
              ),
            ),
          ).state;
    expect(hp(after)).toBe(TARGET_HP - taken);
  });
});

describe("the order of the die, the save and a Resistance", () => {
  /** The target also has Resistance to poison of its own. */
  const resistant = (state: BattleState) =>
    battleStateWithAllocatedEffectForTest({
      state,
      ownerId: spellTargetId,
      effect: {
        kind: "damageResistance",
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          "synthetic-poison-resistance",
        ),
        sourceCombatantId: spellTargetId,
        damageType: "poison",
        expiresAt: { kind: "concentration", combatantId: spellCasterId },
      },
    });

  // Cloudkill's 5d8 rolled as 30, less a die of 3.
  test.each([
    {
      name: "a successful save halves first",
      succeeded: true,
      own: false,
      taken: 12,
    },
    {
      name: "the die comes before a Resistance",
      succeeded: false,
      own: true,
      taken: 13,
    },
  ])("$name", ({ succeeded, own, taken }) => {
    const session = spellBattle({
      preparedSpells: [spellRecord(cloudkillUnitId)],
      spellSlots: [{ spellLevel: 5, count: 1 }],
      targetHp: TARGET_HP,
      targetMaxHp: TARGET_HP,
    });
    const act = spellAct({ session, spellId: cloudkillUnitId, slotLevel: 5 });
    const cast = endedTurn(
      requireResolved(
        resolveBattleSubject({
          state: session.state,
          subject: act.subject,
          fills: [
            cloudkillAreaFill(requireHole(act.initialHoles, "spellAreaChoice")),
          ],
        }),
      ).state,
    );
    const warded = wards(cast, "poison");
    const at = own ? resistant(warded) : warded;
    const saveAct = cloudkillAreaHazardSaveAct(
      battleRuntimeSessionForTest({ ...session, state: at }),
      spellTargetId,
      "endsTurnInArea",
    );
    const resolve = (...fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: at,
        subject: saveAct.subject,
        fills: [
          singleTargetSavingThrowOutcomeFill(
            requireHole(saveAct.initialHoles, "savingThrowOutcome"),
            spellTargetId,
            succeeded,
          ),
          ...fills,
        ],
      });
    const roll = damageRollFillWithGroups(
      requireResultHole(resolve(), "rolledDice"),
      [[6, 6, 6, 6, 6]],
    );
    const die = dieQuestion(resolve(roll));
    const after = requireResolved(
      resolve(roll, damageRollFillWithGroups(die, [[3]])),
    ).state;
    expect(hp(after)).toBe(TARGET_HP - taken);
  });
});
