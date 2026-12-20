import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { statBlockId } from "@dnd/shared/game-facts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.AFTER_HIT_DAMAGE_RIDERS BATTLE.SPELL.WEAPON_HOSTED_ATTACK_AND_RIDERS
// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.OUTCOME_TRIGGER
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV31F true_strike
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV31C divine_smite
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-after-hit-damage spell.invocation-spell-hosted-weapon-attack
import {
  battleFrontierInterruptDecisionForState,
  requireCharacterSpellProcedureRefForTest,
  withAttackHitEffectSpellUse,
} from "./battle-runtime.test-support.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
} from "./battle-runtime-transaction.ts";
import {
  ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
  SPELL_CAST_REACTION_FACTS_HOLE_ID,
  type BattleSubject,
} from "./index.ts";
import { characterAttackSubjectForTest } from "./battle-runtime.test-support.ts";
import {
  divineSmiteUnitId,
  ensnaringStrikeUnitId,
  searingSmiteUnitId,
  shiningSmiteUnitId,
  monkMartialArtsUnitId,
  unitLibrary,
  rayOfFrostUnitId,
  spellCasterId,
  spellTargetId,
  statBlockCatalog,
  trueStrikeUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  interruptDecisionFill,
  requireCombatant,
  requireHole,
  requireResultHole,
  sameClubMainAndOffHandLoadout,
  statBlockWithCreatureType,
  weaponAttackSubject,
  zeroAbilityWeaponAttack,
  zeroAbilityWeaponAttackWithSyntheticMastery,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  admittedWeaponMasteryUnitRef,
  characterBattleFeatureInitForTest,
  characterBonusAttackSubjectForTest,
  supportedBattleUnitRef,
  attackDamageSpellUseFill,
  savingThrowOutcomeFill,
  attackDamageSpellUseHoles,
  testVexShortswordAttack,
  vexShortswordMasteries,
} from "./battle-runtime.test-support.ts";
import {
  counterspellSeesCasterFact,
  counterspellTargetSpellcasting,
  spellBattle,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  decodeSpellRecordForTest,
  spellRecord,
} from "./unit-profile-admission-spell-record.test-support.ts";
import {
  abilityModifier,
  attackBonus,
  battleObjectId,
  cantripSpellInvocationRef,
  classLevel,
  combatantId,
  decodeUnitRecordSync,
  DieRollResult,
  discoverBattleActs,
  endTurn,
  Hp,
  proficiencyBonus,
  resolveBattleInterrupt,
  resolveBattleSubject,
  spellSlotInvocationRef,
  trueStrikeInput,
} from "./unit-profile-admission.test-support.ts";
import type { BattleFill } from "./unit-profile-admission.test-support.ts";
import type { BattleAttackHitOrderProgress } from "./battle-state-execution.ts";

describe("SRDINV31 deterministic True Strike and Divine Smite admission", () => {
  test("true_strike casts through its material weapon using spellcasting ability and cantrip Radiant scaling", () => {
    assertTrueStrikeWeaponDamage(false);
  });

  test("true_strike casts through its material weapon using spellcasting ability and cantrip Radiant scaling with Vex Shortsword", () => {
    assertTrueStrikeWeaponDamage(true);
  });

  function assertTrueStrikeWeaponDamage(withVex: boolean): void {
    const unit = decodeUnitRecordSync(trueStrikeInput);
    expect(unit.kind).toBe("spell");
    if (unit.kind !== "spell") return;
    const spell = unit;
    const state = spellBattle({
      cantrips: [spell],
      spellSlots: [],
      attack: withVex
        ? testVexShortswordAttack()
        : zeroAbilityWeaponAttackWithSyntheticMastery("weapon_dagger"),
      casterClassLevels: [
        { className: "wizard", level: classLevel(5) },
        ...(withVex
          ? [{ className: "fighter" as const, level: classLevel(1) }]
          : []),
      ],
      ...(withVex
        ? {
            casterSpellcastingSourceClassName: "wizard",
            casterUnitRefs: [admittedWeaponMasteryUnitRef("mastery_vex")],
            casterWeaponMasteries: vexShortswordMasteries,
          }
        : {}),
      casterProficiencyBonus: proficiencyBonus(3),
      casterWeaponProficiencies: [
        { kind: "weapon_category", category: withVex ? "martial" : "simple" },
      ],
      targetHp: 20,
      targetMaxHp: 20,
    });
    const act = spellAct({ session: state, spellId: trueStrikeUnitId });
    const damageType = requireHole(act.initialHoles, "damageTypeChoice");

    expect({
      ...act.subject,
      invocation: battleActSpellPresentation(act)?.invocation,
    }).toMatchObject({
      tag: "actionSpell",
      actorId: spellCasterId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        state,
        spellCasterId,
        cantripSpellInvocationRef(trueStrikeUnitId, "spellHostedWeaponAttack"),
      ),
      mode: { tag: "cast" },
    });
    expect(damageType.choices).toEqual(["radiant", "piercing"]);

    const damageTypeFill: Extract<
      BattleFill,
      { readonly kind: "damageTypeChoice" }
    > = {
      kind: "damageTypeChoice",
      holeId: damageType.holeId,
      value: "radiant",
    };
    const target = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [damageTypeFill],
      }),
      "targetChoice",
    );
    const targetFill = attackTargetFill(target, spellCasterId, spellTargetId);

    const attack = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [damageTypeFill, targetFill],
      }),
      "attackRoll",
    );
    expect(attack.attackBonus).toBe(attackBonus(6));

    const attackFill: Extract<BattleFill, { readonly kind: "attackRoll" }> = {
      kind: "attackRoll",
      holeId: attack.holeId,
      value: {
        total: 15,
        d20TestRoll: { tag: "single", naturalD20: DieRollResult(12) },
      },
    };
    const awaitingDamage = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        {
          kind: "damageTypeChoice",
          holeId: damageType.holeId,
          value: "radiant",
        },
        targetFill,
        attackFill,
      ],
    });
    const damage = requireResultHole(awaitingDamage, "rolledDice");
    if (!("attack" in damage)) {
      throw new Error("Expected True Strike weapon attack damage hole.");
    }
    expect(damage.spellWeaponDamageRiders).toEqual([
      {
        kind: "attackSpellDamageAddition",
        sourceProcedureRef: expect.any(String),
        sourceCombatantId: spellCasterId,
        castOn: {
          actorId: spellCasterId,
          round: state.state.initiative.round,
        },
        sourceProcedure: "spellHostedWeaponAttack",
        damage: {
          expr: { dice: 1, dieSize: 6 },
          damageType: "radiant",
        },
      },
    ]);

    const resolved = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        {
          kind: "damageTypeChoice",
          holeId: damageType.holeId,
          value: "radiant",
        },
        targetFill,
        attackFill,
        damageRollFillWithGroups(damage, [[4], [5]]),
      ],
    });
    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected True Strike to resolve.");
    }
    expect(requireCombatant(resolved.state, spellTargetId).hp).toBe(Hp(8));
    expect(
      requireCombatant(resolved.state, spellCasterId).activeEffects.filter(
        (effect) => effect.kind === "vexNextAttackRoll",
      ),
    ).toEqual(
      withVex ? [expect.objectContaining({ targetId: spellTargetId })] : [],
    );
  }
  test("true_strike preserves the selected held-weapon identity for matching main- and off-hand weapons", () => {
    const spell = spellRecord(trueStrikeUnitId);
    const clubAttack = zeroAbilityWeaponAttack("weapon_club");
    const state = spellBattle({
      cantrips: [spell],
      spellSlots: [],
      attack: clubAttack,
      offHandAttack: clubAttack,
      selectedLoadout: sameClubMainAndOffHandLoadout(),
      casterClassLevels: [{ className: "wizard", level: classLevel(1) }],
      casterWeaponProficiencies: [
        { kind: "weapon_category", category: "simple" },
      ],
    });
    const mainHandAct = spellAct({
      session: state,
      spellId: trueStrikeUnitId,
      componentWeaponObjectId: battleObjectId("main:weapon_club"),
    });
    const offHandAct = spellAct({
      session: state,
      spellId: trueStrikeUnitId,
      componentWeaponObjectId: battleObjectId("off:weapon_club"),
    });

    expect(mainHandAct.subject.procedureRef).not.toBe(
      offHandAct.subject.procedureRef,
    );
    expect(
      requireResultHole(
        resolveBattleSubject({
          state: state.state,
          subject: offHandAct.subject,
          fills: [],
        }),
        "damageTypeChoice",
      ).choices,
    ).toEqual(["radiant", "bludgeoning"]);
  });
  test("true_strike is not offered for a non-proficient material weapon", () => {
    const unit = decodeUnitRecordSync(trueStrikeInput);
    expect(unit.kind).toBe("spell");
    if (unit.kind !== "spell") return;
    const state = spellBattle({
      cantrips: [unit],
      spellSlots: [],
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
      casterClassLevels: [{ className: "wizard", level: classLevel(5) }],
      casterWeaponProficiencies: [
        { kind: "weapon_category", category: "simple" },
      ],
    });

    expect(
      discoverBattleActs(state).some(
        (act) =>
          act.subject.tag === "actionSpell" &&
          battleActSpellPresentation(act)?.invocation.spellId ===
            trueStrikeUnitId,
      ),
    ).toBe(false);
  });
  test("divine_smite is not offered as an ordinary Spell act", () => {
    const spell = spellRecord(divineSmiteUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
    });

    expect(
      discoverBattleActs(state).some(
        (act) =>
          (act.subject.tag === "actionSpell" ||
            act.subject.tag === "bonusActionSpell") &&
          battleActSpellPresentation(act)?.invocation.spellId ===
            divineSmiteUnitId,
      ),
    ).toBe(false);
  });
  test("divine_smite cannot be manually readied through the ordinary Spell resolver path", () => {
    const spell = spellRecord(divineSmiteUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
    });

    const readied = resolveBattleSubject({
      state: state.state,
      subject: {
        tag: "actionSpell",
        actorId: spellCasterId,
        procedureRef: requireCharacterSpellProcedureRefForTest(
          state,
          spellCasterId,
          spellSlotInvocationRef(divineSmiteUnitId, 1, "afterHitDamage"),
        ),
        mode: { tag: "ready", trigger: "attackHit" },
      },
      fills: [],
    });

    expect(readied).toMatchObject({
      tag: "invalid",
      reason: "unsupportedSubject",
    });
    expect(state.state.readiedSpells.has(spellCasterId)).toBe(false);
  });
  /**
   * The Longsword (or Unarmed Strike) hit on the target, and the fills that
   * got it there: the attack's target and its roll.
   */
  function smiteBattleHit(input: {
    readonly state: ReturnType<typeof spellBattle>;
    readonly battle?: ReturnType<typeof spellBattle>["state"];
    readonly weapon: "Longsword" | "Unarmed Strike";
    readonly targetId?: ReturnType<typeof combatantId>;
    readonly roll?: { readonly total: number; readonly naturalD20: number };
  }) {
    const battle = input.battle ?? input.state.state;
    const subject =
      input.weapon === "Unarmed Strike"
        ? characterAttackSubjectForTest(battle, spellCasterId, "Unarmed Strike")
        : weaponAttackSubject(
            battleRuntimeSessionForTest({ ...input.state, state: battle }),
            "Longsword",
          );
    const target = requireResultHole(
      resolveBattleSubject({ state: battle, subject, fills: [] }),
      "targetChoice",
    );
    const targetFill = attackTargetFill(
      target,
      spellCasterId,
      input.targetId ?? spellTargetId,
    );
    const roll = requireResultHole(
      resolveBattleSubject({ state: battle, subject, fills: [targetFill] }),
      "attackRoll",
    );
    const fills = [
      targetFill,
      attackRollFill(roll, input.roll ?? { total: 15, naturalD20: 10 }),
    ];
    return {
      battle,
      subject,
      fills,
      afterHit: resolveBattleSubject({ state: battle, subject, fills }),
    };
  }

  /** The hit with Divine Smite taken at its damage: the roll the attack asks. */
  function divineSmiteTaken(hit: ReturnType<typeof smiteBattleHit>) {
    const fills = [...hit.fills, attackDamageSpellUseFill(hit.afterHit)];
    const afterSmite = resolveBattleSubject({
      state: hit.battle,
      subject: hit.subject,
      fills,
    });
    if (afterSmite.tag !== "needsHoles") {
      throw new Error("Expected Divine Smite to leave the damage roll.");
    }
    return { fills, afterSmite };
  }

  test("divine_smite is admitted after an Unarmed Strike hit", () => {
    const state = spellBattle({
      preparedSpells: [spellRecord(divineSmiteUnitId)],
      attack: null,
    });
    const { afterHit } = smiteBattleHit({ state, weapon: "Unarmed Strike" });

    expect(attackDamageSpellUseHoles(afterHit)).toEqual([
      expect.objectContaining({
        actorId: spellCasterId,
        point: expect.objectContaining({ outcome: "attackHit" }),
      }),
    ]);
  });
  test("divine_smite on a base Unarmed Strike keeps the strike Bludgeoning and adds Radiant dice", () => {
    const skeletonTargetId = combatantId("unit-profile-divine-smite-skeleton");
    const state = spellBattle({
      preparedSpells: [spellRecord(divineSmiteUnitId)],
      attack: null,
      statBlockTargets: [
        {
          combatantId: skeletonTargetId,
          statBlock: assertStatBlockForTest(
            statBlockCatalog,
            statBlockId("stat_block_skeleton"),
          ),
          initiative: 9,
        },
      ],
    });
    const hit = smiteBattleHit({
      state,
      weapon: "Unarmed Strike",
      targetId: skeletonTargetId,
    });
    const { fills, afterSmite } = divineSmiteTaken(hit);
    const damage = requireHole(
      battleResolutionHolesForTest(afterSmite),
      "rolledDice",
    );
    expect(damage).toEqual(
      expect.objectContaining({
        spellWeaponDamageRiders: [
          expect.objectContaining({
            sourceProcedureRef: expect.any(String),
            damage: {
              expr: { dice: 3, dieSize: 8 },
              damageType: "radiant",
            },
          }),
        ],
      }),
    );

    const resolved = resolveBattleSubject({
      state: hit.battle,
      subject: hit.subject,
      fills: [...fills, damageRollFillWithGroups(damage, [[1, 1, 1]])],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Divine Smite Unarmed Strike to resolve.");
    }
    expect(requireCombatant(resolved.state, skeletonTargetId).hp).toBe(Hp(8));
  });
  test("divine_smite is not offered on a Bonus Action Unarmed Strike's hit", () => {
    const martialArts = unitLibrary.requireUnit(monkMartialArtsUnitId);
    const state = spellBattle({
      preparedSpells: [spellRecord(divineSmiteUnitId)],
      attack: null,
      casterClassLevels: [
        { className: "paladin", level: classLevel(2) },
        { className: "monk", level: classLevel(1) },
      ],
      casterSpellcastingSourceClassName: "paladin",
      casterUnitRefs: [supportedBattleUnitRef(martialArts)],
      casterUnitFeatures: [
        characterBattleFeatureInitForTest(martialArts, [
          { className: "monk", level: classLevel(1) },
        ]),
      ],
    });
    const subject = characterBonusAttackSubjectForTest(
      state.state,
      spellCasterId,
      "martialArtsUnarmedStrike",
    );
    const target = requireResultHole(
      resolveBattleSubject({ state: state.state, subject, fills: [] }),
      "targetChoice",
    );
    const targetFill = attackTargetFill(target, spellCasterId, spellTargetId);
    const roll = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject,
        fills: [targetFill],
      }),
      "attackRoll",
    );
    const afterHit = resolveBattleSubject({
      state: state.state,
      subject,
      fills: [targetFill, attackRollFill(roll, { total: 15, naturalD20: 10 })],
    });

    // spells.md Divine Smite is cast with a Bonus Action, which this attack
    // already took: its hit resolves without offering it, while the same
    // Unarmed Strike made with the Attack action offers it.
    expect(afterHit).toMatchObject({
      tag: "resolved",
      snapshot: { turn: { bonusActionQuotaAvailable: false } },
    });
    expect(
      attackDamageSpellUseHoles(
        smiteBattleHit({ state, weapon: "Unarmed Strike" }).afterHit,
      ),
    ).toHaveLength(1);
  });
  test("divine_smite is not admitted after a ranged weapon hit", () => {
    const spell = spellRecord(divineSmiteUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      attack: zeroAbilityWeaponAttackWithSyntheticMastery("weapon_shortbow"),
    });
    const subject = weaponAttackSubject(state, "Shortbow");
    const target = requireResultHole(
      resolveBattleSubject({ state: state.state, subject, fills: [] }),
      "targetChoice",
    );
    const targetFill = attackTargetFill(target, spellCasterId, spellTargetId);
    const roll = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject,
        fills: [targetFill],
      }),
      "attackRoll",
    );
    const afterHit = resolveBattleSubject({
      state: state.state,
      subject,
      fills: [targetFill, attackRollFill(roll, { total: 15, naturalD20: 10 })],
    });

    expect(afterHit).toMatchObject({
      tag: "needsHoles",
    });
    if (afterHit.tag !== "needsHoles") {
      throw new Error("Expected Divine Smite ranged attack frontier.");
    }
    expect(battleFrontierInterruptDecisionForState(afterHit.state)).toBeNull();
  });
  test("an after-hit smite is offered only after a hit its trigger fires for", () => {
    const divineSmite = spellRecord(divineSmiteUnitId);
    const unarmedStrikesOnly = decodeSpellRecordForTest({
      ...divineSmite,
      mechanics: {
        ...divineSmite.mechanics,
        castingTime: {
          kind: "bonus_action",
          trigger: {
            kind: "attack_outcome",
            on: "attack_hit",
            filter: { anyOf: [{ attackSource: "unarmed_strike" }] },
          },
        },
      },
    });
    const smiteOfferedAfterALongswordHit = (spell: typeof divineSmite) =>
      attackDamageSpellUseHoles(
        smiteBattleHit({
          state: spellBattle({
            preparedSpells: [spell],
            attack: zeroAbilityWeaponAttack("weapon_longsword"),
          }),
          weapon: "Longsword",
        }).afterHit,
      ).length > 0;

    expect(smiteOfferedAfterALongswordHit(divineSmite)).toBe(true);
    expect(smiteOfferedAfterALongswordHit(unarmedStrikesOnly)).toBe(false);
  });
  test("divine_smite is admitted after a melee weapon hit and adds Radiant damage to the attack's", () => {
    const state = spellBattle({
      preparedSpells: [spellRecord(divineSmiteUnitId)],
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
    });
    const hit = smiteBattleHit({ state, weapon: "Longsword" });
    if (hit.afterHit.tag !== "needsHoles") {
      throw new Error("Expected the Longsword hit to ask about Divine Smite.");
    }
    expect(
      battleFrontierInterruptDecisionForState(hit.afterHit.state),
    ).toBeNull();
    const { fills, afterSmite } = divineSmiteTaken(hit);

    expect(afterSmite).toMatchObject({
      tag: "needsHoles",
      snapshot: {
        turn: {
          bonusActionQuotaAvailable: false,
          spellSlotUsesThisTurn: [
            { kind: "committed", combatantId: spellCasterId },
          ],
        },
      },
    });
    expect(
      battleFrontierInterruptDecisionForState(afterSmite.state),
    ).toBeNull();
    const damage = requireHole(
      battleResolutionHolesForTest(afterSmite),
      "rolledDice",
    );
    expect(damage).toEqual(
      expect.objectContaining({
        spellWeaponDamageRiders: [
          expect.objectContaining({
            sourceProcedureRef: expect.any(String),
            damage: {
              expr: { dice: 2, dieSize: 8 },
              damageType: "radiant",
            },
          }),
        ],
      }),
    );

    const resolved = resolveBattleSubject({
      state: hit.battle,
      subject: hit.subject,
      fills: [...fills, damageRollFillWithGroups(damage, [[4], [3, 4]])],
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          expect.anything(),
          expect.objectContaining({ combatantId: spellTargetId, hp: 1 }),
        ],
      },
    });
  });
  test("divine_smite is offered only with its Bonus Action and Spell Slot, and a Readied spell is released after its casting", () => {
    const divineSmite = spellRecord(divineSmiteUnitId);
    const rayOfFrost = spellRecord(rayOfFrostUnitId);
    const initialState = spellBattle({
      preparedSpells: [divineSmite],
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
      targetSpellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [rayOfFrost],
        preparedSpells: [],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [],
      },
    });
    const targetTurn = endTurn({
      state: initialState.state,
      actorId: spellCasterId,
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected target turn to begin.");
    }
    const readiedRay = resolveBattleSubject({
      state: targetTurn.state,
      subject: {
        tag: "actionSpell",
        actorId: spellTargetId,
        procedureRef: requireCharacterSpellProcedureRefForTest(
          battleRuntimeSessionForTest({
            state: targetTurn.state,
            context: initialState.context,
          }),
          spellTargetId,
          cantripSpellInvocationRef(rayOfFrostUnitId, "spellAttackDamage"),
        ),
        mode: { tag: "ready", trigger: "spellCast" },
      },
      fills: [],
    });
    if (readiedRay.tag !== "resolved") {
      throw new Error("Expected target to ready Ray of Frost.");
    }
    const casterTurn = endTurn({
      state: readiedRay.state,
      actorId: spellTargetId,
    });
    if (casterTurn.tag !== "resolved") {
      throw new Error("Expected caster turn to resume.");
    }
    const smiteOffered = (battle: typeof casterTurn.state) =>
      attackDamageSpellUseHoles(
        smiteBattleHit({ state: initialState, battle, weapon: "Longsword" })
          .afterHit,
      ).length > 0;
    const caster = requireCombatant(casterTurn.state, spellCasterId);
    if (
      caster.origin.kind !== "character" ||
      caster.origin.spellcasting === undefined
    ) {
      throw new Error("Expected spellcasting character caster.");
    }
    const spellcasting = caster.origin.spellcasting;

    expect(smiteOffered(casterTurn.state)).toBe(true);
    expect(
      smiteOffered({
        ...casterTurn.state,
        currentTurnResources: {
          ...casterTurn.state.currentTurnResources,
          currentHasBonusAction: false,
        },
      }),
    ).toBe(false);
    expect(
      smiteOffered({
        ...casterTurn.state,
        currentTurnResources: {
          ...casterTurn.state.currentTurnResources,
          spellSlotUsesThisTurn: [
            { kind: "committed", combatantId: spellCasterId },
          ],
          levelOnePlusSpellCastsThisTurn: [spellCasterId],
        },
      }),
    ).toBe(false);
    expect(
      smiteOffered({
        ...casterTurn.state,
        combatants: new Map(casterTurn.state.combatants).set(spellCasterId, {
          ...caster,
          origin: {
            ...caster.origin,
            spellcasting: {
              ...spellcasting,
              spellSlots: spellcasting.spellSlots.map((slot) => ({
                ...slot,
                expended: slot.count,
              })),
            },
          },
        }),
      }),
    ).toBe(false);

    const hit = smiteBattleHit({
      state: initialState,
      battle: casterTurn.state,
      weapon: "Longsword",
    });
    const { fills: smiteFills, afterSmite } = divineSmiteTaken(hit);
    // The Readied spell's window, after the casting, saves and restores too.
    expectSavedSmiteWindowRestore({
      session: battleRuntimeSessionForTest({
        ...initialState,
        state: casterTurn.state,
      }),
      subject: hit.subject,
      fills: smiteFills,
      step: "cast",
    });

    expect(afterSmite).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "interruptDecision",
        trigger: "spellCast",
        decisionHole: {
          kind: "interruptDecision",
          trigger: "spellCast",
        },
      },
      snapshot: {
        turn: {
          bonusActionQuotaAvailable: false,
          spellSlotUsesThisTurn: [
            { kind: "committed", combatantId: spellCasterId },
          ],
        },
      },
    });
    const readyWindow = battleFrontierInterruptDecisionForState(
      afterSmite.state,
    );
    expect(readyWindow).toMatchObject({
      trigger: "spellCast",
      choices: [
        expect.objectContaining({
          kind: "nestedProcedure",
          subject: expect.objectContaining({
            command: "releaseReadiedSpell",
            readiedSpellCasterId: spellTargetId,
          }),
        }),
      ],
    });
    if (readyWindow === null) {
      throw new Error("Expected the Readied spell window after the casting.");
    }
    const afterReadyDecline = resolveBattleInterrupt({
      state: afterSmite.state,
      fill: interruptDecisionFill(readyWindow.decisionHole, {
        kind: "decline",
        responderId: spellTargetId,
      }),
    });
    expect(afterReadyDecline).toMatchObject({
      tag: "needsHoles",
      frontier: { kind: "holes", holes: [{ kind: "rolledDice" }] },
    });
    if (afterReadyDecline.tag !== "needsHoles") {
      throw new Error("Expected Divine Smite replay to need attack damage.");
    }
    expect(
      battleFrontierInterruptDecisionForState(afterReadyDecline.state),
    ).toBeNull();
    expect(
      requireHole(
        battleResolutionHolesForTest(afterReadyDecline),
        "rolledDice",
      ),
    ).toEqual(
      expect.objectContaining({
        spellWeaponDamageRiders: [
          expect.objectContaining({
            sourceProcedureRef: expect.any(String),
            damage: {
              expr: { dice: 2, dieSize: 8 },
              damageType: "radiant",
            },
          }),
        ],
      }),
    );
  });
  /**
   * The Paladin's Longsword hit taking Divine Smite, with the target able to
   * cast Counterspell: the result the smite's decision gives, and the fills
   * with the table's facts that the Paladin is seen casting it.
   */
  function counterspellableSmite(
    spellId: string = divineSmiteUnitId,
    spellLevel: 1 | 2 = 1,
  ) {
    const state = spellBattle({
      preparedSpells: [spellRecord(spellId)],
      spellSlots: [{ spellLevel, count: 1 }],
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
      targetSpellcasting: counterspellTargetSpellcasting(),
    });
    const hit = smiteBattleHit({ state, weapon: "Longsword" });
    const smiteFills = [...hit.fills, attackDamageSpellUseFill(hit.afterHit)];
    const asksFacts = resolveBattleSubject({
      state: hit.battle,
      subject: hit.subject,
      fills: smiteFills,
    });
    const windowFills: readonly BattleFill[] = [
      ...smiteFills,
      {
        kind: "targetSpatialFacts",
        holeId: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
        spatialFacts: [counterspellSeesCasterFact(state)],
      },
    ];
    return { state, hit, asksFacts, windowFills };
  }

  /** The window on the smite's casting, with Counterspell in it. */
  function smiteCastWindow(input: {
    readonly hit: ReturnType<typeof smiteBattleHit>;
    readonly windowFills: readonly BattleFill[];
  }) {
    const castWindow = resolveBattleSubject({
      state: input.hit.battle,
      subject: input.hit.subject,
      fills: input.windowFills,
    });
    expect(castWindow).toMatchObject({
      tag: "needsHoles",
      frontier: { kind: "interruptDecision", trigger: "spellCast" },
      snapshot: { turn: { bonusActionQuotaAvailable: true } },
    });
    if (castWindow.tag !== "needsHoles") {
      throw new Error("Expected the window on the smite's casting.");
    }
    const window = battleFrontierInterruptDecisionForState(castWindow.state);
    if (window === null) throw new Error("Expected the window's decision.");
    return { castWindow, window };
  }

  /**
   * The target casts Counterspell, and the smite's caster fails its save:
   * the smite's Bonus Action is wasted, its Spell Slot isn't expended, and
   * the attack's damage goes on without it (spells.md Counterspell).
   */
  function smiteCountered(input: ReturnType<typeof smiteCastWindow>) {
    const choice = input.window.choices.find(
      (candidate) =>
        candidate.kind === "nestedProcedure" &&
        candidate.subject.command === "castTriggeredReactionSpell" &&
        candidate.subject.reactorId === spellTargetId,
    );
    if (
      choice?.kind !== "nestedProcedure" ||
      choice.subject.command !== "castTriggeredReactionSpell"
    ) {
      throw new Error("Expected Counterspell in the window.");
    }
    const countered = resolveBattleInterrupt({
      state: input.castWindow.state,
      fill: interruptDecisionFill(input.window.decisionHole, {
        kind: "resolve",
        responderId: spellTargetId,
        choice: {
          kind: "castTriggeredReactionSpell",
          procedureRef: choice.subject.procedureRef,
          fills: [
            savingThrowOutcomeFill(
              requireHole(choice.initialHoles, "savingThrowOutcome"),
              [
                {
                  targetId: spellCasterId,
                  succeeded: false,
                  withoutRoll: true,
                },
              ],
            ),
          ],
        },
      }),
    });
    expect(countered).toMatchObject({
      tag: "needsHoles",
      frontier: { kind: "holes", holes: [{ kind: "rolledDice" }] },
      snapshot: { turn: { bonusActionQuotaAvailable: false } },
    });
    if (countered.tag !== "needsHoles") {
      throw new Error("Expected the attack's damage after the counter.");
    }
    const caster = requireCombatant(countered.state, spellCasterId);
    if (
      caster.origin.kind !== "character" ||
      caster.origin.spellcasting === undefined
    ) {
      throw new Error("Expected the spellcasting caster.");
    }
    expect(
      caster.origin.spellcasting.spellSlots.map((slot) => slot.expended),
    ).toEqual([0]);
    expect(
      requireHole(battleResolutionHolesForTest(countered), "rolledDice"),
    ).not.toHaveProperty("spellWeaponDamageRiders");
    return countered;
  }

  /**
   * The window a spell's casting at the hit opened at `step` of its hit's
   * order, saved and restored: a saved replay restores, and one naming a
   * spell its attack's fills did not take, or one its hit never offered (in
   * `offeredAs`, a smite's damage spell uses by default), or a spell cast on
   * the creature hit that its order puts after the damage, is refused.
   */
  function expectSavedSmiteWindowRestore(input: {
    readonly session: ReturnType<typeof battleRuntimeSessionForTest>;
    readonly subject: BattleSubject;
    readonly fills: readonly BattleFill[];
    readonly step: "castWindowClosed" | "cast";
    readonly offeredAs?: "damageSpellUses" | "hitEffectSpellUses";
  }): void {
    const window = settleBattleRuntimeTransaction({
      session: input.session,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: input.subject,
        fills: input.fills,
      },
    });
    if (window.tag !== "needsHoles") {
      throw new Error(`Expected the spellCast window, got ${window.tag}.`);
    }
    const saved = retainBattleRuntimeContinuation(
      window.resolution.session,
      window.transaction,
    );
    if (Result.isFailure(saved)) throw new Error(saved.failure);
    expect(
      Result.isSuccess(
        restoreBattleRuntimeContinuation(structuredClone(saved.success)),
      ),
    ).toBe(true);

    type Corruption = (
      progress: BattleAttackHitOrderProgress,
      fills: readonly BattleFill[],
    ) => void;
    const corruptions: Corruption[] = [
      (progress) =>
        Reflect.set(progress.resumeAfter, "useRef", "not-a-spell-it-took"),
      (progress) =>
        Reflect.set(progress.hit, input.offeredAs ?? "damageSpellUses", []),
      // A spell cast on the creature hit comes before the damage in the
      // order when its casting's window opens before the damage.
      ...(input.offeredAs === "hitEffectSpellUses"
        ? [
            (
              _progress: BattleAttackHitOrderProgress,
              fills: readonly BattleFill[],
            ) => {
              for (const fill of fills) {
                if (fill.kind === "simultaneousEffectOrder") {
                  Reflect.set(
                    fill.value,
                    "effects",
                    [...fill.value.effects].reverse(),
                  );
                }
              }
            },
          ]
        : []),
    ];
    for (const corrupt of corruptions) {
      const corrupted = structuredClone(saved.success);
      const frame = corrupted.sessions
        .flatMap(({ state: saved }) => saved.interruptStack)
        .flatMap((entry) =>
          entry.kind === "interruptCheckpoint" &&
          entry.frame.trigger === "spellCast"
            ? [entry.frame]
            : [],
        )[0];
      const replay = frame?.continuation;
      const progress =
        replay?.kind === "replay" ? replay.attackHitOrderProgress : undefined;
      expect(progress).toMatchObject({
        resumeAfter: { kind: "spellCastUse", step: input.step },
      });
      if (progress === undefined) {
        throw new Error("Expected the saved hit's order progress.");
      }
      corrupt(progress, replay?.kind === "replay" ? replay.fills : []);
      expect(restoreBattleRuntimeContinuation(corrupted)).toEqual(
        Result.fail(
          "Saved hit's order progress does not belong to its attack's fills.",
        ),
      );
    }
  }

  test("restoring a saved window on divine_smite's casting refuses hit order progress for a spell its attack did not offer and take", () => {
    const { state, hit, windowFills } = counterspellableSmite();
    expectSavedSmiteWindowRestore({
      session: battleRuntimeSessionForTest(state),
      subject: hit.subject,
      fills: windowFills,
      step: "castWindowClosed",
    });
  });

  test("restoring a saved window on ensnaring_strike's casting refuses hit order progress for a spell its attack did not offer and take", () => {
    const state = spellBattle({
      preparedSpells: [spellRecord(ensnaringStrikeUnitId)],
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
      targetSpellcasting: counterspellTargetSpellcasting(),
    });
    const hit = smiteBattleHit({ state, weapon: "Longsword" });
    const ensnaring = withAttackHitEffectSpellUse({
      state: hit.battle,
      subject: hit.subject,
      fills: hit.fills,
    });
    expectSavedSmiteWindowRestore({
      session: battleRuntimeSessionForTest(state),
      subject: hit.subject,
      fills: [
        ...ensnaring.fills,
        {
          kind: "targetSpatialFacts",
          holeId: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
          spatialFacts: [counterspellSeesCasterFact(state)],
        },
      ],
      step: "castWindowClosed",
      offeredAs: "hitEffectSpellUses",
    });
  });

  test("divine_smite's casting at the hit asks the table's facts and opens Counterspell's window, and a countered smite wastes its Bonus Action, keeps its Spell Slot and adds no damage", () => {
    const { hit, asksFacts, windowFills } = counterspellableSmite();
    // spells.md Counterspell: its trigger is seeing the caster within 60
    // feet, a fact the table declares before the window opens.
    expect(asksFacts).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [
          {
            kind: "targetSpatialFacts",
            holeId: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
            spellBeingCast: { casterId: spellCasterId },
          },
        ],
      },
      snapshot: { turn: { bonusActionQuotaAvailable: true } },
    });
    const { castWindow, window } = smiteCastWindow({ hit, windowFills });
    const declined = resolveBattleInterrupt({
      state: castWindow.state,
      fill: interruptDecisionFill(window.decisionHole, {
        kind: "decline",
        responderId: spellTargetId,
      }),
    });
    // The damage roll waits on the battle as the window left it: the smite's
    // casting runs again with the roll, so it spends its Bonus Action and
    // Spell Slot once, as the attack ends.
    expect(declined).toMatchObject({
      tag: "needsHoles",
      frontier: { kind: "holes", holes: [{ kind: "rolledDice" }] },
      snapshot: {
        turn: { bonusActionQuotaAvailable: true, spellSlotUsesThisTurn: [] },
      },
    });
    if (declined.tag !== "needsHoles") {
      throw new Error(
        "Expected the attack's damage after the declined window.",
      );
    }
    const damage = requireHole(
      battleResolutionHolesForTest(declined),
      "rolledDice",
    );
    expect(damage).toEqual(
      expect.objectContaining({
        spellWeaponDamageRiders: [
          expect.objectContaining({
            damage: { expr: { dice: 2, dieSize: 8 }, damageType: "radiant" },
          }),
        ],
      }),
    );
    const smitten = resolveBattleSubject({
      state: declined.state,
      subject: hit.subject,
      fills: [...windowFills, damageRollFillWithGroups(damage, [[3], [4, 4]])],
    });
    expect(smitten).toMatchObject({
      tag: "resolved",
      snapshot: {
        turn: {
          bonusActionQuotaAvailable: false,
          spellSlotUsesThisTurn: [
            { kind: "committed", combatantId: spellCasterId },
          ],
        },
      },
    });
    if (smitten.tag !== "resolved") {
      throw new Error("Expected the smite's damage dealt.");
    }
    const caster = requireCombatant(smitten.state, spellCasterId);
    expect(
      caster.origin.kind === "character"
        ? caster.origin.spellcasting?.spellSlots.map((slot) => slot.expended)
        : undefined,
    ).toEqual([1]);
    expect(
      Number(requireCombatant(hit.battle, spellTargetId).hp) -
        Number(requireCombatant(smitten.state, spellTargetId).hp),
    ).toBe(11);
    smiteCountered({ castWindow, window });
  });

  test.each([
    { spellId: searingSmiteUnitId, spellLevel: 1 },
    { spellId: shiningSmiteUnitId, spellLevel: 2 },
  ] as const)(
    "a countered $spellId leaves no effect on its target or caster, keeps its Spell Slot and adds no damage",
    ({ spellId, spellLevel }) => {
      const { hit, windowFills } = counterspellableSmite(spellId, spellLevel);
      const countered = smiteCountered(smiteCastWindow({ hit, windowFills }));

      // spells.md Counterspell: the spell "dissipates with no effect", so
      // no burning, no light, and no Concentration.
      expect(
        requireCombatant(countered.state, spellTargetId).activeEffects,
      ).toEqual(requireCombatant(hit.battle, spellTargetId).activeEffects);
      expect(
        requireCombatant(countered.state, spellCasterId).concentration,
      ).toBeNull();
      expect(countered.state.lightEmitters).toEqual(hit.battle.lightEmitters);
    },
  );

  test("divine_smite on a True Strike hit asks the Reaction facts for its own casting under the hit's own hole", () => {
    const trueStrike = decodeUnitRecordSync(trueStrikeInput);
    if (trueStrike.kind !== "spell") throw new Error("Expected True Strike.");
    const state = spellBattle({
      cantrips: [trueStrike],
      preparedSpells: [spellRecord(divineSmiteUnitId)],
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
      casterWeaponProficiencies: [
        { kind: "weapon_category", category: "martial" },
      ],
      targetSpellcasting: counterspellTargetSpellcasting(),
    });
    const act = spellAct({ session: state, spellId: trueStrikeUnitId });
    const damageType = requireHole(act.initialHoles, "damageTypeChoice");
    // True Strike's own casting asks its facts under the ordinary casting's
    // hole, and the table says no one sees it cast. That says nothing about
    // the smite cast as its attack hits, which asks under the hit's own hole.
    const trueStrikeFacts = requireHole(act.initialHoles, "targetSpatialFacts");
    expect(trueStrikeFacts.holeId).toBe(SPELL_CAST_REACTION_FACTS_HOLE_ID);
    const damageTypeFill: BattleFill = {
      kind: "damageTypeChoice",
      holeId: damageType.holeId,
      value: "radiant",
    };
    const trueStrikeFills: readonly BattleFill[] = [
      damageTypeFill,
      attackTargetFill(
        requireResultHole(
          resolveBattleSubject({
            state: state.state,
            subject: act.subject,
            fills: [damageTypeFill],
          }),
          "targetChoice",
        ),
        spellCasterId,
        spellTargetId,
      ),
      {
        kind: "targetSpatialFacts",
        holeId: trueStrikeFacts.holeId,
        spatialFacts: [],
      },
    ];
    const roll = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: trueStrikeFills,
      }),
      "attackRoll",
    );
    const hitFills = [
      ...trueStrikeFills,
      attackRollFill(roll, { total: 15, naturalD20: 10 }),
    ];
    const afterHit = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: hitFills,
    });
    const smiteFills = [...hitFills, attackDamageSpellUseFill(afterHit)];
    expect(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: smiteFills,
      }),
    ).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [
          {
            kind: "targetSpatialFacts",
            holeId: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
            spellBeingCast: { casterId: spellCasterId },
          },
        ],
      },
    });

    const castWindow = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        ...smiteFills,
        {
          kind: "targetSpatialFacts",
          holeId: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
          spatialFacts: [counterspellSeesCasterFact(state)],
        },
      ],
    });
    if (castWindow.tag !== "needsHoles") {
      throw new Error("Expected the window on Divine Smite's casting.");
    }
    const window = battleFrontierInterruptDecisionForState(castWindow.state);
    expect(window).toMatchObject({ trigger: "spellCast" });
    if (window === null) throw new Error("Expected Counterspell's window.");
    const declined = resolveBattleInterrupt({
      state: castWindow.state,
      fill: interruptDecisionFill(window.decisionHole, {
        kind: "decline",
        responderId: spellTargetId,
      }),
    });
    if (declined.tag !== "needsHoles") {
      throw new Error("Expected True Strike's damage after the window.");
    }
    // The replay asks the spell's damage type again, as every replay of a
    // spell's weapon attack does; the attack goes on to its damage.
    expect(declined).toMatchObject({
      frontier: { kind: "holes", holes: [{ kind: "damageTypeChoice" }] },
    });
    const damage = resolveBattleSubject({
      state: declined.state,
      subject: act.subject,
      fills: [damageTypeFill],
    });
    if (damage.tag !== "needsHoles") {
      throw new Error("Expected True Strike's damage roll.");
    }
    // True Strike's Radiant weapon damage takes the smite's dice.
    expect(
      requireHole(battleResolutionHolesForTest(damage), "rolledDice"),
    ).toEqual(
      expect.objectContaining({
        attack: expect.objectContaining({
          weapon: expect.objectContaining({
            damage: expect.objectContaining({ damageType: "radiant" }),
          }),
        }),
        spellWeaponDamageRiders: [
          expect.objectContaining({
            sourceProcedure: "afterHitDamage",
            damage: { expr: { dice: 2, dieSize: 8 }, damageType: "radiant" },
          }),
        ],
      }),
    );
  });

  test("divine_smite scales by slot level and doubles smite dice on critical hits", () => {
    const state = spellBattle({
      preparedSpells: [spellRecord(divineSmiteUnitId)],
      spellSlots: [{ spellLevel: 3, count: 1 }],
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
    });
    const { afterSmite } = divineSmiteTaken(
      smiteBattleHit({
        state,
        weapon: "Longsword",
        roll: { total: 25, naturalD20: 20 },
      }),
    );

    expect(
      requireHole(battleResolutionHolesForTest(afterSmite), "rolledDice"),
    ).toEqual(
      expect.objectContaining({
        critical: true,
        label: expect.stringContaining("8d8"),
        spellWeaponDamageRiders: [
          expect.objectContaining({
            sourceProcedureRef: expect.any(String),
            damage: {
              expr: { dice: 4, dieSize: 8 },
              damageType: "radiant",
            },
          }),
        ],
      }),
    );
  });
  test("divine_smite adds the SRD Fiend or Undead bonus die", () => {
    const undeadId = combatantId("unit-profile-divine-smite-undead");
    const state = spellBattle({
      preparedSpells: [spellRecord(divineSmiteUnitId)],
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
      statBlockTargets: [
        {
          combatantId: undeadId,
          statBlock: statBlockWithCreatureType("undead"),
          initiative: 9,
        },
      ],
    });
    const { afterSmite } = divineSmiteTaken(
      smiteBattleHit({ state, weapon: "Longsword", targetId: undeadId }),
    );

    expect(
      requireHole(battleResolutionHolesForTest(afterSmite), "rolledDice"),
    ).toEqual(
      expect.objectContaining({
        spellWeaponDamageRiders: [
          expect.objectContaining({
            sourceProcedureRef: expect.any(String),
            damage: {
              expr: { dice: 3, dieSize: 8 },
              damageType: "radiant",
            },
          }),
        ],
      }),
    );
  });
});
