// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-damage-roll-ability-modifier
//
// A spell's own damage added to a weapon attack's damage roll (a smite's,
// Conjure Minor Elementals' extra damage) is a damage roll of that spell: the
// attack's damage roll offers a feature's spell damage roll modifier on it
// until one of the casting's rolls takes it (ASSUMPTIONS.md A95).
import { statBlockId } from "@dnd/shared/game-facts";
import type { DamageType } from "@dnd/shared/types";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  admitSelectedWeaponMasteryForCharacterSeed,
  attackDamageSpellUseHoles,
  attackExecutionSelectionForSubjectForTest,
  attackTargetSpatialFact,
  battleFrontierInterruptDecisionForState,
  battleResolutionHolesForTest,
  characterAttackSubjectForTest,
  greataxeWeaponMasterySelections,
  interruptDecisionFill,
  masteryCleaveUnitRefs,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  reactionChoiceWithSubject,
  statBlockCatalog,
  targetFill,
  testGreataxeAttack,
  triggeredUseDecisionFill,
  unitFeatureDecisionFill,
} from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleSpellDamageRollAbilityModifierOption } from "./battle-reducer/spell-damage-roll-ability-modifier.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  ELEMENTAL_AFFINITY_CLASS_LEVELS,
  elementalAffinityUnitRef,
  syntheticElementalAffinityRecord,
} from "./elemental-affinity.test-support.ts";
import { BattleHoleSchema, combatantId, type CombatantId } from "./index.ts";
import {
  searingSmiteUnitId,
  spellCasterId,
  spellTargetId,
  trueStrikeUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackDamageDispositionFill,
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  requireCombatant,
  requireResultHole,
  weaponAttackSubject,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  decodeSpellRecordForTest,
  spellRecord,
} from "./unit-profile-admission-spell-record.test-support.ts";
import conjureMinorElementalsInput from "../../surface/content/conjure_minor_elementals.json";
import {
  endTurn,
  movementFeet,
  resolveBattleInterrupt,
  resolveBattleSubject,
  trueStrikeInput,
} from "./unit-profile-admission.test-support.ts";

const TARGET_HP = 60;
/** Charisma 16: the modifier is +3. */
const CHARISMA_MODIFIER = 3;
const CONJURE_MINOR_ELEMENTALS_ID = "conjure_minor_elementals";
const HUNTERS_MARK_ID = "hunters_mark";
const SECOND_TARGET_ID = combatantId("unit-profile-modifier-second-target");

type RolledDiceHole = Extract<BattleHole, { readonly kind: "rolledDice" }>;
type RolledDiceFill = Extract<BattleFill, { readonly kind: "rolledDice" }>;

function offeredModifiers(
  hole: RolledDiceHole,
): readonly BattleSpellDamageRollAbilityModifierOption[] {
  return "spellDamageRollAbilityModifiers" in hole
    ? (hole.spellDamageRollAbilityModifiers ?? [])
    : [];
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

type ResolveResult = ReturnType<typeof resolveBattleSubject>;

function damageTypeFill(result: ResolveResult, value: DamageType): BattleFill {
  if (result.tag !== "needsHoles") throw new Error(JSON.stringify(result));
  const hole = battleResolutionHolesForTest(result).find(
    (candidate) => candidate.kind === "damageTypeChoice",
  );
  if (hole === undefined) throw new Error("Expected the Emanation's type.");
  return { kind: "damageTypeChoice", holeId: hole.holeId, value };
}

/** The castings the caster's modifier uses name. */
function castingsUsed(state: BattleState) {
  const caster = requireCombatant(state, spellCasterId);
  return (
    caster.origin.kind === "character"
      ? caster.origin.spellDamageRollAbilityModifierUses
      : []
  ).map((use) => use.casting.spellProcedureRef);
}

function auraRefOf(state: BattleState) {
  return snapshotBattle(state).emanationAuras[0]?.auraRef;
}

function hpOf(state: BattleState, id: CombatantId): number {
  return Number(requireCombatant(state, id).hp);
}

/**
 * A Sorcerer 6 (Charisma 16) with an Elemental Affinity (fire by default), a
 * Longsword (no ability modifier) and Searing Smite prepared, with one level 1
 * slot; with `elementals`, Conjure Minor Elementals and a level 4 slot too.
 */
function affinityBattle(
  affinity: DamageType = "fire",
  elementals = false,
): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [
      spellRecord(searingSmiteUnitId),
      ...(elementals
        ? [decodeSpellRecordForTest(conjureMinorElementalsInput)]
        : []),
    ],
    cantrips: elementals ? [decodeSpellRecordForTest(trueStrikeInput)] : [],
    spellSlots: [
      { spellLevel: 1, count: 1 },
      ...(elementals ? [{ spellLevel: 4 as const, count: 1 }] : []),
    ],
    casterClassLevels: ELEMENTAL_AFFINITY_CLASS_LEVELS,
    casterSpellcastingSourceClassName: "sorcerer",
    casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
    casterUnitRefs: [elementalAffinityUnitRef(affinity)],
    casterWeaponProficiencies: [
      { kind: "weapon_category", category: "martial" },
    ],
    attack: zeroAbilityWeaponAttack("weapon_longsword"),
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
  });
}

/** Casts Conjure Minor Elementals, the table reports the members in it. */
function withElementals(
  session: BattleRuntimeSession,
  memberIds: readonly CombatantId[] = [spellTargetId],
): BattleState {
  const act = spellAct({
    session: battleRuntimeSessionForTest(session),
    spellId: CONJURE_MINOR_ELEMENTALS_ID,
    slotLevel: 4,
  });
  const cast = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [],
  });
  if (cast.tag !== "resolved") throw new Error(JSON.stringify(cast));
  const aura = snapshotBattle(cast.state).emanationAuras.find(
    (candidate) => candidate.originId === spellCasterId,
  );
  if (aura === undefined) throw new Error("Expected the Emanation.");
  const reported = resolveBattleSubject({
    state: cast.state,
    subject: {
      tag: "runtimeCommand",
      actorId: currentActorId(cast.state),
      command: "reportEmanationAuraMembers",
      originId: spellCasterId,
      auraRef: aura.auraRef,
      memberIds,
    },
    fills: [],
  });
  if (reported.tag !== "resolved") throw new Error(JSON.stringify(reported));
  return reported.state;
}

/** Ends turns until the given creature is next to act. */
function turnOf(state: BattleState, actorId: CombatantId): BattleState {
  let turn = state;
  do {
    const ended = endTurn({ state: turn, actorId: currentActorId(turn) });
    if (ended.tag !== "resolved") throw new Error(JSON.stringify(ended));
    turn = ended.state;
  } while (currentActorId(turn) !== actorId);
  return turn;
}

/**
 * The caster's Longsword hit on the target with Searing Smite cast on it
 * (and, with `elementalsType`, Conjure Minor Elementals' extra damage of that
 * type), up to the damage roll.
 */
function smiteHit(
  session: BattleRuntimeSession,
  state: BattleState,
  elementalsType?: DamageType,
) {
  const subject = weaponAttackSubject(
    battleRuntimeSessionForTest({ ...session, state }),
    "Longsword",
  );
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
  const typeFills = (fills: readonly BattleFill[]): readonly BattleFill[] => {
    if (elementalsType === undefined) return [];
    const hole = battleResolutionHolesForTest(
      run([target, roll, ...fills]) as Extract<
        ReturnType<typeof run>,
        { readonly tag: "needsHoles" }
      >,
    ).find((candidate) => candidate.kind === "damageTypeChoice");
    if (hole === undefined) throw new Error("Expected the Emanation's type.");
    return [
      { kind: "damageTypeChoice", holeId: hole.holeId, value: elementalsType },
    ];
  };
  const picked = typeFills([]);
  const afterHit = run([target, roll, ...picked]);
  // Searing Smite is offered at each slot level the caster has left: only
  // level 1, a 1d6 roll.
  const [smiteOffer] = attackDamageSpellUseHoles(afterHit);
  if (smiteOffer === undefined) throw new Error("Expected Searing Smite.");
  const fills = [
    target,
    roll,
    ...picked,
    triggeredUseDecisionFill(smiteOffer, "use"),
  ];
  const damage = requireResultHole(run(fills), "rolledDice");
  return {
    damage,
    smiteRef: smiteOffer.useRef,
    resolve: (damageRoll: RolledDiceFill) => run([...fills, damageRoll]),
  };
}

/**
 * A Sorcerer 6 (Charisma 16) with a synthetic Force Elemental Affinity, a
 * Longsword and Hunter's Mark, facing a Cat (which one Longsword hit drops)
 * and a second target.
 */
function markBattle(): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(HUNTERS_MARK_ID)],
    spellSlots: [{ spellLevel: 1, count: 1 }],
    casterClassLevels: ELEMENTAL_AFFINITY_CLASS_LEVELS,
    casterSpellcastingSourceClassName: "sorcerer",
    casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
    casterUnitRefs: [
      elementalAffinityUnitRef(
        "force",
        syntheticElementalAffinityRecord("force"),
      ),
    ],
    casterWeaponProficiencies: [
      { kind: "weapon_category", category: "martial" },
    ],
    attack: zeroAbilityWeaponAttack("weapon_longsword"),
    targetStatBlock: assertStatBlockForTest(
      statBlockCatalog,
      statBlockId("stat_block_cat"),
    ),
    extraTargetIds: [SECOND_TARGET_ID],
    extraTargetHp: TARGET_HP,
    extraTargetMaxHp: TARGET_HP,
  });
}

/** The caster's hit with its weapon on the target, up to the damage roll. */
function weaponHit(
  session: BattleRuntimeSession,
  state: BattleState,
  targetId: CombatantId,
  weaponName = "Longsword",
) {
  const subject = weaponAttackSubject(
    battleRuntimeSessionForTest({ ...session, state }),
    weaponName,
  );
  const run = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills });
  const target = attackTargetFill(
    requireResultHole(run([]), "targetChoice"),
    spellCasterId,
    targetId,
  );
  const roll = attackRollFill(requireResultHole(run([target]), "attackRoll"), {
    total: 25,
    naturalD20: 10,
  });
  return { subject, run, fills: [target, roll] as const };
}

/** Casts or moves Hunter's Mark onto the target with the caster's Bonus Action. */
function markOn(
  session: BattleRuntimeSession,
  state: BattleState,
  targetId: CombatantId,
): BattleState {
  const act = bonusSpellAct({
    session: battleRuntimeSessionForTest({ ...session, state }),
    spellId: HUNTERS_MARK_ID,
  });
  const hole = act.initialHoles.find(
    (candidate) => candidate.kind === "targetChoice",
  );
  if (hole === undefined) throw new Error("Expected the mark's target.");
  const marked = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [targetFill(hole, targetId)],
  });
  if (marked.tag !== "resolved") throw new Error(JSON.stringify(marked));
  return marked.state;
}

/**
 * Hunter's Mark's hit that drops the Cat, taking the modifier on the mark's
 * roll or not, then the mark moved to the second target on the caster's next
 * turn: that target's hit's damage roll.
 */
function movedMarkHit(takeModifier: boolean) {
  const session = markBattle();
  const marked = markOn(session, session.state, spellTargetId);
  const hit = weaponHit(session, marked, spellTargetId);
  const damage = requireResultHole(hit.run(hit.fills), "rolledDice");
  const options = offeredModifiers(damage);
  // The Longsword's roll is group 0, the mark's 1d6 Force group 1.
  expect(options.map((option) => option.groupIndex)).toEqual([1]);
  const roll = damageRollFillWithGroups(damage, [[5], [1]]);
  const damageFills = [
    ...hit.fills,
    takeModifier ? withModifiers(roll, options) : roll,
  ];
  // The Cat drops: the hit kills it rather than knocking it out.
  const disposition = attackDamageDispositionFill(
    requireResultHole(hit.run(damageFills), "attackDamageDisposition"),
    { kind: "ordinaryDamage" },
  );
  const dropped = hit.run([...damageFills, disposition]);
  if (dropped.tag !== "resolved") throw new Error(JSON.stringify(dropped));
  expect(hpOf(dropped.state, spellTargetId)).toBe(0);
  const moved = markOn(
    session,
    turnOf(dropped.state, spellCasterId),
    SECOND_TARGET_ID,
  );
  const next = weaponHit(session, moved, SECOND_TARGET_ID);
  return requireResultHole(next.run(next.fills), "rolledDice");
}

function damageGroupCount(hole: RolledDiceHole): number {
  return "damageDice" in hole ? hole.damageDice.groups.length : 0;
}

describe("battle runtime: the modifier on a spell's damage added to a weapon attack", () => {
  test("offers it on Searing Smite's Fire roll, not the weapon's, and adds it once", () => {
    const session = affinityBattle();
    const hit = smiteHit(session, session.state);
    const options = offeredModifiers(hit.damage);
    // The Longsword's roll is group 0, the smite's 1d6 (level 1) group 1.
    expect(options).toEqual([
      expect.objectContaining({
        groupIndex: 1,
        ability: "cha",
        abilityModifier: CHARISMA_MODIFIER,
      }),
    ]);
    const roll = damageRollFillWithGroups(hit.damage, [[5], [4]]);
    const resolved = hit.resolve(withModifiers(roll, options));
    if (resolved.tag !== "resolved") throw new Error(JSON.stringify(resolved));
    expect(hpOf(resolved.state, spellTargetId)).toBe(
      TARGET_HP - 5 - 4 - CHARISMA_MODIFIER,
    );
    const caster = requireCombatant(resolved.state, spellCasterId);
    expect(
      caster.origin.kind === "character"
        ? caster.origin.spellDamageRollAbilityModifierUses
        : [],
    ).toEqual([
      {
        featureProcedureRef: options[0]?.procedureRef,
        casting: {
          spellProcedureRef: hit.smiteRef,
          castOn: {
            actorId: spellCasterId,
            round: session.state.initiative.round,
          },
        },
      },
    ]);
  });

  test("the smite's burning offers nothing once its hit's roll took it", () => {
    const session = affinityBattle();
    const hit = smiteHit(session, session.state);
    const resolved = hit.resolve(
      withModifiers(
        damageRollFillWithGroups(hit.damage, [[5], [4]]),
        offeredModifiers(hit.damage),
      ),
    );
    if (resolved.tag !== "resolved") throw new Error(JSON.stringify(resolved));
    const burning = requireResultHole(
      endTurn({ state: resolved.state, actorId: spellCasterId }),
      "rolledDice",
    );
    expect(offeredModifiers(burning)).toEqual([]);
  });

  test("the smite's burning offers it when its hit's roll didn't take it", () => {
    const session = affinityBattle();
    const hit = smiteHit(session, session.state);
    const resolved = hit.resolve(
      damageRollFillWithGroups(hit.damage, [[5], [4]]),
    );
    if (resolved.tag !== "resolved") throw new Error(JSON.stringify(resolved));
    const burning = requireResultHole(
      endTurn({ state: resolved.state, actorId: spellCasterId }),
      "rolledDice",
    );
    expect(offeredModifiers(burning)).toEqual([
      expect.objectContaining({ groupIndex: 0, ability: "cha" }),
    ]);
  });

  test("offers nothing when the smite's type isn't the affinity's", () => {
    const session = affinityBattle("cold");
    const hit = smiteHit(session, session.state);
    expect(offeredModifiers(hit.damage)).toEqual([]);
  });

  test("refuses it on the weapon's roll", () => {
    const session = affinityBattle();
    const hit = smiteHit(session, session.state);
    const [option] = offeredModifiers(hit.damage);
    if (option === undefined) throw new Error("Expected the modifier.");
    const refused = hit.resolve({
      ...damageRollFillWithGroups(hit.damage, [[5], [4]]),
      spellDamageRollAbilityModifiers: [
        { procedureRef: option.procedureRef, groupIndex: 0 as never },
      ],
    });
    expect(refused).toMatchObject({
      tag: "invalid",
      message:
        "The attack's damage roll doesn't offer that spell damage roll ability modifier.",
    });
  });

  test("refuses it twice on one roll", () => {
    const session = affinityBattle();
    const hit = smiteHit(session, session.state);
    const [option] = offeredModifiers(hit.damage);
    if (option === undefined) throw new Error("Expected the modifier.");
    const refused = hit.resolve(
      withModifiers(damageRollFillWithGroups(hit.damage, [[5], [4]]), [
        option,
        option,
      ]),
    );
    expect(refused).toMatchObject({ tag: "invalid" });
  });

  test("Searing Smite and Conjure Minor Elementals' Fire each take it on one hit", () => {
    const session = affinityBattle("fire", true);
    const state = turnOf(withElementals(session), spellCasterId);
    const hit = smiteHit(session, state, "fire");
    const options = offeredModifiers(hit.damage);
    // The Longsword's roll is group 0, the smite's group 1 and the
    // Emanation's 2d8 group 2: two castings, one modifier each.
    expect(options.map((option) => option.groupIndex)).toEqual([1, 2]);
    const roll = damageRollFillWithGroups(hit.damage, [[5], [4], [3, 3]]);
    const resolved = hit.resolve(withModifiers(roll, options));
    if (resolved.tag !== "resolved") throw new Error(JSON.stringify(resolved));
    expect(hpOf(resolved.state, spellTargetId)).toBe(
      TARGET_HP - 5 - 4 - 6 - 2 * CHARISMA_MODIFIER,
    );
    // Each casting used it: the Emanation's later hits offer nothing for it.
    expect(castingsUsed(resolved.state)).toEqual([
      hit.smiteRef,
      auraRefOf(state),
    ]);
  });

  test("a True Strike hit records the smite's and Emanation's uses for their own castings, not True Strike's", () => {
    const session = affinityBattle("fire", true);
    const state = turnOf(withElementals(session), spellCasterId);
    const act = spellAct({
      session: battleRuntimeSessionForTest({ ...session, state }),
      spellId: trueStrikeUnitId,
    });
    const spellType = act.initialHoles.find(
      (hole) => hole.kind === "damageTypeChoice",
    );
    if (spellType === undefined)
      throw new Error("Expected True Strike's type.");
    const run = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state, subject: act.subject, fills });
    const spellTypeFill: BattleFill = {
      kind: "damageTypeChoice",
      holeId: spellType.holeId,
      value: "radiant",
    };
    const chosen = attackTargetFill(
      requireResultHole(run([spellTypeFill]), "targetChoice"),
      spellCasterId,
      spellTargetId,
    );
    const rolled = attackRollFill(
      requireResultHole(run([spellTypeFill, chosen]), "attackRoll"),
      { total: 25, naturalD20: 10 },
    );
    const typeFill = damageTypeFill(
      run([spellTypeFill, chosen, rolled]),
      "fire",
    );
    // Searing Smite is cast on the hit too.
    const [smiteOffer] = attackDamageSpellUseHoles(
      run([spellTypeFill, chosen, rolled, typeFill]),
    );
    if (smiteOffer === undefined) throw new Error("Expected Searing Smite.");
    const fills = [
      spellTypeFill,
      chosen,
      rolled,
      typeFill,
      triggeredUseDecisionFill(smiteOffer, "use"),
    ];
    const damage = requireResultHole(run(fills), "rolledDice");
    const options = offeredModifiers(damage);
    // The smite's roll and the Emanation's: True Strike's own Radiant roll
    // isn't Fire.
    expect(options).toHaveLength(2);
    const groups =
      damage.kind === "rolledDice" && "damageDice" in damage
        ? damage.damageDice.groups.map((group) =>
            Array.from({ length: group.dice }, () => 1),
          )
        : [];
    const resolved = run([
      ...fills,
      withModifiers(damageRollFillWithGroups(damage, groups), options),
    ]);
    if (resolved.tag !== "resolved") throw new Error(JSON.stringify(resolved));
    expect(castingsUsed(resolved.state)).toEqual([
      smiteOffer.useRef,
      auraRefOf(state),
    ]);
  });

  test("an Opportunity Attack hit offers it on the Emanation's roll and records it", () => {
    const session = affinityBattle("fire", true);
    const cast = withElementals(session);
    const targetTurn = turnOf(cast, spellTargetId);
    const move = {
      tag: "runtimeCommand",
      actorId: spellTargetId,
      command: "move",
    } as const;
    const movement = requireResultHole(
      resolveBattleSubject({ state: targetTurn, subject: move, fills: [] }),
      "movement",
    );
    const provoked = resolveBattleSubject({
      state: targetTurn,
      subject: move,
      fills: [
        movementFill(movement, {
          distanceFeet: 5,
          provokedOpportunityAttacks: [
            {
              reactorId: spellCasterId,
              distanceFeet: movementFeet(5),
              ...attackExecutionSelectionForSubjectForTest(
                characterAttackSubjectForTest(
                  targetTurn,
                  spellCasterId,
                  "Longsword",
                ),
              ),
            },
          ],
        }),
      ],
    });
    if (provoked.tag !== "needsHoles")
      throw new Error(JSON.stringify(provoked));
    const decision = battleFrontierInterruptDecisionForState(provoked.state);
    if (decision === null || decision === undefined) {
      throw new Error("Expected the Opportunity Attack decision.");
    }
    const choice = reactionChoiceWithSubject(decision.choices);
    const started = resolveBattleInterrupt({
      state: provoked.state,
      fill: interruptDecisionFill(decision.decisionHole, {
        kind: "resolve",
        responderId: spellCasterId,
        choice: opportunityAttackProcedureSelectionForTest(choice),
      }),
    });
    if (started.tag !== "needsHoles") throw new Error(JSON.stringify(started));
    const rolled = attackRollFill(requireResultHole(started, "attackRoll"), {
      total: 25,
      naturalD20: 10,
    });
    const run = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: started.state,
        subject: choice.subject,
        fills: [rolled, ...fills],
      });
    const typeFill = damageTypeFill(run([]), "fire");
    const damage = requireResultHole(run([typeFill]), "rolledDice");
    const options = offeredModifiers(damage);
    // The Longsword's roll is group 0, the Emanation's 2d8 group 1.
    expect(options.map((option) => option.groupIndex)).toEqual([1]);
    const resolved = run([
      typeFill,
      withModifiers(damageRollFillWithGroups(damage, [[5], [3, 3]]), options),
    ]);
    if (resolved.tag === "invalid") throw new Error(JSON.stringify(resolved));
    expect(hpOf(resolved.state, spellTargetId)).toBe(
      TARGET_HP - 5 - 6 - CHARISMA_MODIFIER,
    );
    expect(castingsUsed(resolved.state)).toEqual([auraRefOf(cast)]);
  });

  test("the hole carrying the smite and its offer passes the hole codec", () => {
    const session = affinityBattle();
    const hit = smiteHit(session, session.state);
    const encoded = Schema.encodeSync(BattleHoleSchema)(hit.damage);
    expect(Schema.decodeUnknownSync(BattleHoleSchema)(encoded)).toEqual(
      hit.damage,
    );
  });

  test("a moved Hunter's Mark keeps its casting: once a roll took it, the new target's hits offer none", () => {
    const damage = movedMarkHit(true);
    expect(damageGroupCount(damage)).toBe(2);
    expect(offeredModifiers(damage)).toEqual([]);
  });

  test("a moved Hunter's Mark offers it on the new target when no roll took it", () => {
    const damage = movedMarkHit(false);
    expect(offeredModifiers(damage)).toEqual([
      expect.objectContaining({ groupIndex: 1, ability: "cha" }),
    ]);
  });

  test("a Cleave hit offers it on the Emanation's roll and records it", () => {
    const session = spellBattle({
      preparedSpells: [decodeSpellRecordForTest(conjureMinorElementalsInput)],
      spellSlots: [{ spellLevel: 4, count: 1 }],
      casterClassLevels: ELEMENTAL_AFFINITY_CLASS_LEVELS,
      casterSpellcastingSourceClassName: "sorcerer",
      // Strength 13 or more: the Heavy Greataxe has no Disadvantage.
      casterD20Statistics: testCharacterD20Statistics({ str: 16, cha: 16 }),
      casterUnitRefs: [
        elementalAffinityUnitRef("fire"),
        ...masteryCleaveUnitRefs(),
      ],
      casterWeaponMasteries: greataxeWeaponMasterySelections(),
      casterWeaponProficiencies: [
        { kind: "weapon_category", category: "martial" },
      ],
      attack: admitSelectedWeaponMasteryForCharacterSeed(
        testGreataxeAttack(),
        greataxeWeaponMasterySelections(),
      ),
      targetHp: TARGET_HP,
      targetMaxHp: TARGET_HP,
      extraTargetIds: [SECOND_TARGET_ID],
      extraTargetHp: TARGET_HP,
      extraTargetMaxHp: TARGET_HP,
    });
    const state = turnOf(
      withElementals(session, [spellTargetId, SECOND_TARGET_ID]),
      spellCasterId,
    );
    const hit = weaponHit(session, state, spellTargetId, "Greataxe");
    const firstType = damageTypeFill(hit.run(hit.fills), "fire");
    const firstDamage = requireResultHole(
      hit.run([...hit.fills, firstType]),
      "rolledDice",
    );
    // The first hit's roll leaves the casting's modifier unused.
    const firstFills = [
      ...hit.fills,
      firstType,
      damageRollFillWithGroups(firstDamage, [[6], [3, 3]]),
    ];
    const cleave = requireResultHole(
      hit.run(firstFills),
      "unitFeatureDecision",
    );
    const used = [...firstFills, unitFeatureDecisionFill(cleave, "use")];
    const cleaveTarget = targetFill(
      requireResultHole(hit.run(used), "targetChoice"),
      SECOND_TARGET_ID,
      [
        attackTargetSpatialFact(
          spellCasterId,
          SECOND_TARGET_ID,
          attackExecutionSelectionForSubjectForTest(hit.subject),
        ),
        {
          kind: "cleaveSecondTargetWithin5FeetOfFirstTarget",
          attackerId: spellCasterId,
          firstTargetId: spellTargetId,
          secondTargetId: SECOND_TARGET_ID,
        },
      ],
    );
    const cleaveRoll = attackRollFill(
      requireResultHole(hit.run([...used, cleaveTarget]), "attackRoll"),
      { total: 25, naturalD20: 10 },
    );
    const cleaveFills = [...used, cleaveTarget, cleaveRoll];
    const afterCleaveHit = hit.run(cleaveFills);
    const cleaveType =
      afterCleaveHit.tag === "needsHoles" &&
      battleResolutionHolesForTest(afterCleaveHit).some(
        (candidate) => candidate.kind === "damageTypeChoice",
      )
        ? [damageTypeFill(afterCleaveHit, "fire")]
        : [];
    const damage = requireResultHole(
      hit.run([...cleaveFills, ...cleaveType]),
      "rolledDice",
    );
    const options = offeredModifiers(damage);
    // The Greataxe's roll is group 0, the Emanation's 2d8 group 1.
    expect(options.map((option) => option.groupIndex)).toEqual([1]);
    const resolved = hit.run([
      ...cleaveFills,
      ...cleaveType,
      withModifiers(damageRollFillWithGroups(damage, [[6], [3, 3]]), options),
    ]);
    if (resolved.tag !== "resolved") throw new Error(JSON.stringify(resolved));
    expect(hpOf(resolved.state, SECOND_TARGET_ID)).toBe(
      TARGET_HP - 6 - 6 - CHARISMA_MODIFIER,
    );
    expect(castingsUsed(resolved.state)).toEqual([auraRefOf(state)]);
  });

  test("a smite's addition with a misnamed procedure doesn't decode as a kindless component", () => {
    const session = affinityBattle();
    const hit = smiteHit(session, session.state);
    const encoded = Schema.encodeSync(BattleHoleSchema)(hit.damage);
    // A typo in the smite's addition's procedure.
    const misnamed = JSON.parse(
      JSON.stringify(encoded).replace(
        /"sourceProcedure":"(\w+)"/,
        '"sourceProcedure":"$1Typo"',
      ),
    );
    expect(JSON.stringify(misnamed)).toContain("Typo");
    // Saved continuations decode with excess keys refused (as
    // parseContinuationGraph does), so no rolledDice member may take the hole
    // by dropping the riders: the typo fails to decode instead of turning the
    // addition into a change to the weapon's own damage.
    const decodeSaved = Schema.decodeUnknownSync(BattleHoleSchema, {
      onExcessProperty: "error",
    });
    expect(decodeSaved(encoded)).toEqual(hit.damage);
    expect(() => decodeSaved(misnamed)).toThrow();
  });
});
