// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-damage-roll-ability-modifier
//
// Spiritual Weapon's attacks and Ensnaring Strike's start-of-turn damage are
// damage rolls of their casting: each roll offers a feature's spell damage
// roll modifier until one of the casting's rolls takes it, on its casting
// turn or a later one (ASSUMPTIONS.md A95). Neither spell deals a type
// Elemental Affinity can choose, so a synthetic affinity stands in.
import { DieRollResult, type DamageType } from "@dnd/shared/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import {
  requireResolved,
  withAttackHitEffectSpellUse,
} from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleState,
} from "./battle-state-execution.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import type { BattleSpellDamageRollAbilityModifierOption } from "./battle-reducer/spell-damage-roll-ability-modifier.ts";
import { EMPOWERED_SPELL_REROLL_UNSUPPORTED_DAMAGE_ROLL_OWNER_MESSAGE } from "./battle-reducer/spell-reroll-issues.ts";
import {
  ELEMENTAL_AFFINITY_CLASS_LEVELS,
  elementalAffinityUnitRef,
  syntheticElementalAffinityRecord,
} from "./elemental-affinity.test-support.ts";
import {
  BattleHoleSchema,
  type BattleProcedureExecutionRef,
  type CombatantId,
} from "./index.ts";
import {
  ensnaringStrikeUnitId,
  spellCasterId,
  spellTargetId,
  spiritualWeaponUnitId,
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
  bonusSpellAct,
  savingThrowOutcomeFill,
  spatialMeleeSpellAttackProxyPositionFill,
  spatialMeleeSpellAttackProxyTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  assertBattleSnapshotCodecRoundTripForTest,
  type BattleSubject,
  battleTablePositionId,
  discoverBattleActs,
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";

const TARGET_HP = 100;
/** Charisma 16: the modifier is +3. */
const CHARISMA_MODIFIER = 3;
const FORCE_POSITION = "modifier-spiritual-weapon-force";
const MOVED_FORCE_POSITION = "modifier-spiritual-weapon-force-moved";

type RolledDiceHole = Extract<BattleHole, { readonly kind: "rolledDice" }>;
type RolledDiceFill = Extract<BattleFill, { readonly kind: "rolledDice" }>;
type ResolveResult = ReturnType<typeof resolveBattleSubject>;

function offeredModifiers(
  hole: RolledDiceHole,
): readonly BattleSpellDamageRollAbilityModifierOption[] {
  return "spellDamageRollAbilityModifiers" in hole
    ? (hole.spellDamageRollAbilityModifiers ?? [])
    : [];
}

function requireOption(
  hole: RolledDiceHole,
): BattleSpellDamageRollAbilityModifierOption {
  const [option, ...others] = offeredModifiers(hole);
  if (option === undefined) throw new Error("Expected an offered modifier.");
  expect(others).toEqual([]);
  return option;
}

function withModifiers(
  roll: RolledDiceFill,
  options: readonly BattleSpellDamageRollAbilityModifierOption[],
): RolledDiceFill {
  const [first, ...rest] = options.map((option) => ({
    procedureRef: option.procedureRef,
    groupIndex: option.groupIndex,
  }));
  if (first === undefined) throw new Error("Expected a modifier to choose.");
  return { ...roll, spellDamageRollAbilityModifiers: [first, ...rest] };
}

function resolvedState(result: ResolveResult): BattleState {
  if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
  return result.state;
}

function hpOf(state: BattleState, id: CombatantId): number {
  return Number(requireCombatant(state, id).hp);
}

function modifierUses(state: BattleState) {
  const caster = requireCombatant(state, spellCasterId);
  return caster.origin.kind === "character"
    ? caster.origin.spellDamageRollAbilityModifierUses
    : [];
}

/** Ends turns until the given creature is next to act. */
function turnOf(state: BattleState, actorId: CombatantId): BattleState {
  let turn = state;
  do {
    turn = requireResolved(
      endTurn({ state: turn, actorId: currentActorId(turn) }),
    ).state;
  } while (currentActorId(turn) !== actorId);
  return turn;
}

/**
 * A Sorcerer 6 (Charisma 16) with an Elemental Affinity of the given type
 * (synthetic for a type the feature doesn't offer) and the given spell
 * prepared, with one slot of its level.
 */
function affinityBattle(input: {
  readonly affinity: DamageType;
  readonly spellId: string;
  readonly slotLevel: 1 | 2 | 4;
}): BattleRuntimeSession {
  const synthetic = !["acid", "cold", "fire", "lightning", "poison"].includes(
    input.affinity,
  );
  return spellBattle({
    preparedSpells: [spellRecord(input.spellId)],
    spellSlots: [{ spellLevel: input.slotLevel, count: 1 }],
    casterClassLevels: ELEMENTAL_AFFINITY_CLASS_LEVELS,
    casterSpellcastingSourceClassName: "sorcerer",
    casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
    casterUnitRefs: [
      synthetic
        ? elementalAffinityUnitRef(
            input.affinity,
            syntheticElementalAffinityRecord(input.affinity),
          )
        : elementalAffinityUnitRef(input.affinity),
    ],
    attack: zeroAbilityWeaponAttackWithSyntheticMastery("weapon_shortbow"),
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
  });
}

/** A Spiritual Weapon attack up to its attack roll, and the run after it. */
type SpiritualWeaponAttack = {
  readonly procedureRef: BattleProcedureExecutionRef;
  /** Resolves the attack as a miss. */
  readonly miss: () => BattleState;
  /** The hit's damage roll hole and how to resolve it with a roll. */
  readonly hit: (critical?: boolean) => {
    readonly damage: RolledDiceHole;
    readonly resolve: (roll: RolledDiceFill) => ResolveResult;
  };
};

function spiritualWeaponAttack(
  state: BattleState,
  subject: BattleSubject,
  procedureRef: BattleProcedureExecutionRef,
  placementFills: readonly BattleFill[],
): SpiritualWeaponAttack {
  const run = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({
      state,
      subject,
      fills: [...placementFills, ...fills],
    });
  const attackRoll = requireResultHole(run([]), "attackRoll");
  return {
    procedureRef,
    miss: () =>
      resolvedState(
        run([attackRollFill(attackRoll, { total: 3, naturalD20: 2 })]),
      ),
    hit: (critical = false) => {
      const hitFill = attackRollFill(attackRoll, {
        total: 25,
        naturalD20: critical ? 20 : 10,
      });
      return {
        damage: requireResultHole(run([hitFill]), "rolledDice"),
        resolve: (roll) => run([hitFill, roll]),
      };
    },
  };
}

/** The caster casts Spiritual Weapon on the target, up to its attack roll. */
function castSpiritualWeapon(
  session: BattleRuntimeSession,
  slotLevel: 2 | 4 = 2,
): SpiritualWeaponAttack {
  const act = bonusSpellAct({
    session,
    spellId: spiritualWeaponUnitId,
    slotLevel,
  });
  return spiritualWeaponAttack(
    session.state,
    act.subject,
    act.subject.procedureRef,
    [
      spatialMeleeSpellAttackProxyPositionFill({
        hole: requireHole(
          act.initialHoles,
          "spatialMeleeSpellAttackProxyPosition",
        ),
        positionId: FORCE_POSITION,
      }),
      spatialMeleeSpellAttackProxyTargetFill(
        requireHole(act.initialHoles, "targetChoice"),
        spiritualWeaponUnitId,
        spellCasterId,
        spellTargetId,
        battleTablePositionId(FORCE_POSITION),
      ),
    ],
  );
}

/**
 * On a later turn of the caster's, the force moves and repeats the attack on
 * the target, up to its attack roll.
 */
function repeatSpiritualWeapon(
  session: BattleRuntimeSession,
  state: BattleState,
): SpiritualWeaponAttack {
  const casterTurn = turnOf(state, spellCasterId);
  const act = discoverBattleActs(
    battleRuntimeSessionForTest({
      state: casterTurn,
      context: session.context,
    }),
  ).find(
    (candidate) =>
      candidate.subject.tag === "bonusActionSpell" &&
      battleActSpellPresentation(candidate)?.invocation.tag === "spellEffect" &&
      battleActSpellPresentation(candidate)?.invocation.spellId ===
        spiritualWeaponUnitId,
  );
  if (act === undefined || act.subject.tag !== "bonusActionSpell") {
    throw new Error("Expected Spiritual Weapon's repeat attack.");
  }
  return spiritualWeaponAttack(
    casterTurn,
    act.subject,
    act.subject.procedureRef,
    [
      spatialMeleeSpellAttackProxyPositionFill({
        hole: requireHole(
          act.initialHoles,
          "spatialMeleeSpellAttackProxyPosition",
        ),
        positionId: MOVED_FORCE_POSITION,
        moveDistanceFeet: 20,
      }),
      spatialMeleeSpellAttackProxyTargetFill(
        requireHole(act.initialHoles, "targetChoice"),
        spiritualWeaponUnitId,
        spellCasterId,
        spellTargetId,
        battleTablePositionId(MOVED_FORCE_POSITION),
      ),
    ],
  );
}

function spiritualWeaponBattle(affinity: DamageType = "force") {
  return affinityBattle({
    affinity,
    spellId: spiritualWeaponUnitId,
    slotLevel: 2,
  });
}

describe("battle runtime: the modifier on Spiritual Weapon's attacks", () => {
  test.each([2, 4] as const)(
    "level %i casting and later critical attacks accept doubled dice and add modifiers once",
    (slotLevel) => {
      const session = affinityBattle({
        affinity: "force",
        spellId: spiritualWeaponUnitId,
        slotLevel,
      });
      const cast = castSpiritualWeapon(session, slotLevel);
      const diceCount = slotLevel === 2 ? 2 : 6;
      const faces = Array<number>(diceCount).fill(4);
      const critical = cast.hit(true);
      expect(critical.damage).toMatchObject({ critical: true });
      expect(critical.damage.label).toContain(`${diceCount}d8`);
      expect(
        critical.resolve(
          damageRollFillWithGroups(critical.damage, [faces.slice(0, -1)]),
        ),
      ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
      const option = requireOption(critical.damage);
      const castState = resolvedState(
        critical.resolve(
          withModifiers(damageRollFillWithGroups(critical.damage, [faces]), [
            option,
          ]),
        ),
      );
      expect(hpOf(castState, spellTargetId)).toBe(
        TARGET_HP - diceCount * 4 - CHARISMA_MODIFIER * 2,
      );
      const later = repeatSpiritualWeapon(session, castState).hit(true);
      expect(offeredModifiers(later.damage)).toEqual([]);
      expect(
        later.resolve(
          damageRollFillWithGroups(later.damage, [faces.slice(0, -1)]),
        ),
      ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
      const laterState = resolvedState(
        later.resolve(damageRollFillWithGroups(later.damage, [faces])),
      );
      expect(
        hpOf(castState, spellTargetId) - hpOf(laterState, spellTargetId),
      ).toBe(diceCount * 4 + CHARISMA_MODIFIER);
      expect(modifierUses(laterState)).toEqual(modifierUses(castState));
      const ordinary = repeatSpiritualWeapon(session, laterState).hit();
      expect(ordinary.damage).toMatchObject({ critical: false });
      expect(
        ordinary.resolve(damageRollFillWithGroups(ordinary.damage, [faces])),
      ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
      expect(
        ordinary.resolve(
          damageRollFillWithGroups(ordinary.damage, [
            faces.slice(0, diceCount / 2),
          ]),
        ).tag,
      ).toBe("resolved");
    },
  );

  test("the cast attack offers it, adds it once and records the casting's use", () => {
    const session = spiritualWeaponBattle();
    const cast = castSpiritualWeapon(session);
    const { damage, resolve } = cast.hit();
    const option = requireOption(damage);
    expect(option).toMatchObject({
      groupIndex: 0,
      ability: "cha",
      abilityModifier: CHARISMA_MODIFIER,
    });
    const roll = damageRollFillWithGroups(damage, [[5]]);
    const declined = resolvedState(resolve(roll));
    const taken = resolvedState(resolve(withModifiers(roll, [option])));
    expect(hpOf(declined, spellTargetId) - hpOf(taken, spellTargetId)).toBe(
      CHARISMA_MODIFIER,
    );
    expect(modifierUses(declined)).toEqual([]);
    expect(modifierUses(taken)).toEqual([
      {
        featureProcedureRef: option.procedureRef,
        casting: {
          spellProcedureRef: cast.procedureRef,
          castOn: {
            actorId: spellCasterId,
            round: session.state.initiative.round,
          },
        },
      },
    ]);
  });

  test("a later attack offers nothing once the cast attack took it, and refuses it", () => {
    const session = spiritualWeaponBattle();
    const cast = castSpiritualWeapon(session);
    const { damage, resolve } = cast.hit();
    const option = requireOption(damage);
    const taken = resolvedState(
      resolve(withModifiers(damageRollFillWithGroups(damage, [[5]]), [option])),
    );
    const repeat = repeatSpiritualWeapon(session, taken).hit();
    expect(offeredModifiers(repeat.damage)).toEqual([]);
    expect(
      repeat.resolve(
        withModifiers(damageRollFillWithGroups(repeat.damage, [[5]]), [option]),
      ),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("a later attack offers it when no earlier roll took it, and records it for the original casting", () => {
    const session = spiritualWeaponBattle();
    const cast = castSpiritualWeapon(session);
    const missed = cast.miss();
    const repeat = repeatSpiritualWeapon(session, missed);
    const { damage, resolve } = repeat.hit();
    const option = requireOption(damage);
    expect(option).toMatchObject({ abilityModifier: CHARISMA_MODIFIER });
    const roll = damageRollFillWithGroups(damage, [[5]]);
    const declined = resolvedState(resolve(roll));
    const taken = resolvedState(resolve(withModifiers(roll, [option])));
    expect(hpOf(declined, spellTargetId) - hpOf(taken, spellTargetId)).toBe(
      CHARISMA_MODIFIER,
    );
    // The repeat's own procedure isn't a casting: the use names the cast
    // procedure and the turn it was cast on, not the repeat's turn.
    expect(repeat.procedureRef).not.toBe(cast.procedureRef);
    expect(modifierUses(taken)).toEqual([
      {
        featureProcedureRef: option.procedureRef,
        casting: {
          spellProcedureRef: cast.procedureRef,
          castOn: {
            actorId: spellCasterId,
            round: session.state.initiative.round,
          },
        },
      },
    ]);
    const third = repeatSpiritualWeapon(session, taken).hit();
    expect(offeredModifiers(third.damage)).toEqual([]);
    const afterDeclined = repeatSpiritualWeapon(session, declined).hit();
    expect(requireOption(afterDeclined.damage)).toMatchObject({
      procedureRef: option.procedureRef,
    });
  });

  test("refuses it twice on one roll", () => {
    const session = spiritualWeaponBattle();
    const { damage, resolve } = castSpiritualWeapon(session).hit();
    const option = requireOption(damage);
    expect(
      resolve(
        withModifiers(damageRollFillWithGroups(damage, [[5]]), [
          option,
          option,
        ]),
      ),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("refuses an Empowered Spell reroll on the attack's roll", () => {
    const session = spiritualWeaponBattle();
    const { damage, resolve } = castSpiritualWeapon(session).hit();
    expect(
      resolve({
        ...damageRollFillWithGroups(damage, [[5]]),
        spellDamageReroll: {
          kind: "reroll",
          effectKind: "damage_dice_reroll",
          dice: [{ original: DieRollResult(5), replacement: DieRollResult(8) }],
        },
      }),
    ).toMatchObject({
      tag: "invalid",
      message: EMPOWERED_SPELL_REROLL_UNSUPPORTED_DAMAGE_ROLL_OWNER_MESSAGE,
    });
  });

  test("offers nothing when Force isn't the affinity's type, and refuses a forged one", () => {
    const session = spiritualWeaponBattle("fire");
    const { damage, resolve } = castSpiritualWeapon(session).hit();
    expect(offeredModifiers(damage)).toEqual([]);
    const forged = requireOption(
      castSpiritualWeapon(spiritualWeaponBattle()).hit().damage,
    );
    expect(
      resolve(withModifiers(damageRollFillWithGroups(damage, [[5]]), [forged])),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("the later attack's hole with its offer passes the hole codec", () => {
    const session = spiritualWeaponBattle();
    const missed = castSpiritualWeapon(session).miss();
    const { damage } = repeatSpiritualWeapon(session, missed).hit();
    expect(
      Schema.decodeUnknownSync(BattleHoleSchema)(
        Schema.encodeSync(BattleHoleSchema)(damage),
      ),
    ).toEqual(damage);
  });
});

/**
 * The caster's Shortbow hit on the target with Ensnaring Strike cast on it;
 * the target fails its save and is Restrained, and the weapon's damage is
 * dealt. Returns the state and the Ensnaring Strike casting's procedure.
 */
function ensnaredTarget(affinity: DamageType = "piercing") {
  const session = affinityBattle({
    affinity,
    spellId: ensnaringStrikeUnitId,
    slotLevel: 1,
  });
  const state = session.state;
  const subject = weaponAttackSubject(session, "Shortbow");
  const run = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills });
  const target = attackTargetFill(
    requireResultHole(run([]), "targetChoice"),
    spellCasterId,
    spellTargetId,
  );
  const roll = attackRollFill(requireResultHole(run([target]), "attackRoll"), {
    total: 25,
    naturalD20: 10,
  });
  const ensnaring = withAttackHitEffectSpellUse({
    state,
    subject,
    fills: [target, roll],
  });
  const save = requireResultHole(ensnaring.result, "savingThrowOutcome");
  const ensnared = [
    ...ensnaring.fills,
    savingThrowOutcomeFill(save, [
      { targetId: spellTargetId, succeeded: false, withoutRoll: true as const },
    ]),
  ];
  const weaponDamage = requireResultHole(run(ensnared), "rolledDice");
  return {
    state: resolvedState(
      run([...ensnared, damageRollFillWithGroups(weaponDamage, [[3]])]),
    ),
    castRound: state.initiative.round,
    ensnaringRef: ensnaring.useRef,
  };
}

/**
 * Ends turns until the next one starts with the target's Ensnaring Strike
 * damage roll: the roll's hole and how to resolve it with a roll.
 */
function turnStartDamage(state: BattleState) {
  let turn = state;
  for (;;) {
    const actorId = currentActorId(turn);
    const ended = endTurn({ state: turn, actorId });
    if (ended.tag !== "resolved") {
      const lastTurn = turn;
      return {
        hole: requireResultHole(ended, "rolledDice"),
        resolve: (roll: RolledDiceFill) =>
          endTurn({ state: lastTurn, actorId, fills: [roll] }),
      };
    }
    turn = ended.state;
  }
}

describe("battle runtime: the modifier on Ensnaring Strike's start-of-turn damage", () => {
  test("the first roll offers it, adds it once and records the casting's use", () => {
    const { state, castRound, ensnaringRef } = ensnaredTarget();
    const { hole, resolve } = turnStartDamage(state);
    const option = requireOption(hole);
    expect(option).toMatchObject({
      groupIndex: 0,
      ability: "cha",
      abilityModifier: CHARISMA_MODIFIER,
    });
    const roll = damageRollFillWithGroups(hole, [[4]]);
    const declined = requireResolved(resolve(roll)).state;
    const taken = requireResolved(resolve(withModifiers(roll, [option]))).state;
    expect(hpOf(declined, spellTargetId) - hpOf(taken, spellTargetId)).toBe(
      CHARISMA_MODIFIER,
    );
    expect(modifierUses(taken)).toEqual([
      {
        featureProcedureRef: option.procedureRef,
        casting: {
          spellProcedureRef: ensnaringRef,
          castOn: { actorId: spellCasterId, round: castRound },
        },
      },
    ]);
  });

  test("a later turn's roll offers nothing once a roll took it, and refuses it", () => {
    const { state } = ensnaredTarget();
    const first = turnStartDamage(state);
    const option = requireOption(first.hole);
    const taken = requireResolved(
      first.resolve(
        withModifiers(damageRollFillWithGroups(first.hole, [[4]]), [option]),
      ),
    ).state;
    const second = turnStartDamage(taken);
    expect(offeredModifiers(second.hole)).toEqual([]);
    expect(
      second.resolve(
        withModifiers(damageRollFillWithGroups(second.hole, [[4]]), [option]),
      ),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "The spell damage roll doesn't offer that ability modifier.",
    });
  });

  test("a later turn's roll offers it when no earlier roll took it", () => {
    const { state } = ensnaredTarget();
    const first = turnStartDamage(state);
    const option = requireOption(first.hole);
    const declined = requireResolved(
      first.resolve(damageRollFillWithGroups(first.hole, [[4]])),
    ).state;
    const second = turnStartDamage(declined);
    expect(requireOption(second.hole)).toEqual(option);
  });

  test("refuses it twice on one roll", () => {
    const { state } = ensnaredTarget();
    const { hole, resolve } = turnStartDamage(state);
    const option = requireOption(hole);
    expect(
      resolve(
        withModifiers(damageRollFillWithGroups(hole, [[4]]), [option, option]),
      ),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "A spell damage roll ability modifier can be added to only one damage roll, once.",
    });
  });

  test("offers nothing when Piercing isn't the affinity's type, and refuses a forged one", () => {
    const { state } = ensnaredTarget("fire");
    const { hole, resolve } = turnStartDamage(state);
    expect(offeredModifiers(hole)).toEqual([]);
    const forged = requireOption(turnStartDamage(ensnaredTarget().state).hole);
    expect(
      resolve(withModifiers(damageRollFillWithGroups(hole, [[4]]), [forged])),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "The spell damage roll doesn't offer that ability modifier.",
    });
  });

  test("the Restrained effect keeps its casting turn through a snapshot", () => {
    const { state, castRound } = ensnaredTarget();
    const restraint = requireCombatant(state, spellTargetId).activeEffects.find(
      (effect) =>
        effect.kind === "condition" && effect.turnStartDamage !== null,
    );
    expect(restraint).toMatchObject({
      turnStartDamage: {
        expr: { dice: 1, dieSize: 6 },
        damageType: "piercing",
        castOn: { actorId: spellCasterId, round: castRound },
      },
    });
    assertBattleSnapshotCodecRoundTripForTest(snapshotBattle(state));
  });
});
