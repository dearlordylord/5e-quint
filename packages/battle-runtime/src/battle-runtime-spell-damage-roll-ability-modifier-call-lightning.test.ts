// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-damage-roll-ability-modifier
//
// Call Lightning's bolts are damage rolls of its casting: the cast's bolt and
// each bolt called later with a Magic action offer a feature's spell damage
// roll modifier until one of them takes it (ASSUMPTIONS.md A95).
import type { DamageType } from "@dnd/shared/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import {
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest,
  battleResolutionHolesForTest,
  requireResolved,
} from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleResolutionResult,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./index.ts";
import type { BattleSpellDamageRollAbilityModifierOption } from "./battle-reducer/spell-damage-roll-ability-modifier.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  ELEMENTAL_AFFINITY_CLASS_LEVELS,
  elementalAffinityUnitRef,
} from "./elemental-affinity.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { BattleHoleSchema, battleAreaId, combatantId } from "./index.ts";
import type { CombatantId } from "./index.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  discoverBattleActCandidates,
  endTurn,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

const TARGET_HP = 100;
const BYSTANDER_HP = 100;
/** A second creature within 5 feet of a bolt. */
const bystanderId = combatantId("call-lightning-bystander");
const STORM_AREA_ID = battleAreaId("call-lightning-modifier-storm");
// 3d10 rolled as 4 each: 12.
const BOLT_ROLL = [[4, 4, 4]] as const;

type RolledDiceHole = Extract<BattleHole, { kind: "rolledDice" }>;
type RolledDiceFill = Extract<BattleFill, { kind: "rolledDice" }>;
type SaveOutcome = {
  readonly targetId: CombatantId;
  readonly succeeded: boolean;
  readonly withoutRoll: true;
};

const TARGET_FAILS: readonly SaveOutcome[] = [
  { targetId: spellTargetId, succeeded: false, withoutRoll: true },
];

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

function saveFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly SaveOutcome[],
): BattleFill {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: {
      area: {
        originAnchorId: spellCasterId,
        affectedTargetIds: outcomes.map((outcome) => outcome.targetId),
      },
      outcomes,
    },
  };
}

function endedTurn(state: BattleState): BattleState {
  return requireResolved(endTurn({ state, actorId: currentActorId(state) }))
    .state;
}

/** Ends turns until the caster is next to act again. */
function casterTurnAfter(state: BattleState): BattleState {
  let next = endedTurn(state);
  while (currentActorId(next) !== spellCasterId) next = endedTurn(next);
  return next;
}

function hp(state: BattleState, id: CombatantId): number {
  return Number(requireCombatant(state, id).hp);
}

/** A bolt's holes up to its damage roll, and how to resolve it. */
type Bolt = {
  readonly subject: BattleSubject;
  readonly state: BattleState;
  readonly hole: RolledDiceHole;
  readonly roll: RolledDiceFill;
  readonly needsRoll: BattleResolutionResult;
  readonly resolveWith: (roll: RolledDiceFill) => BattleResolutionResult;
};

function bolt(
  state: BattleState,
  subject: BattleSubject,
  leadingFills: readonly BattleFill[],
  saveHole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly SaveOutcome[],
): Bolt {
  const save = saveFill(saveHole, outcomes);
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({
      state,
      subject,
      fills: [...leadingFills, save, ...fills],
    });
  const needsRoll = resolve([]);
  const hole = requireResultHole(needsRoll, "rolledDice");
  return {
    subject,
    state,
    hole,
    roll: damageRollFillWithGroups(hole, BOLT_ROLL),
    needsRoll,
    resolveWith: (roll) => resolve([roll]),
  };
}

/**
 * A Sorcerer 6 (Charisma 16) with Elemental Affinity casts Call Lightning
 * (level 3); its first bolt is up to the damage roll.
 */
function castBolt(
  affinity: DamageType,
  outcomes: readonly SaveOutcome[] = TARGET_FAILS,
): Bolt {
  const session = spellBattle({
    preparedSpells: [spellRecord("call_lightning")],
    spellSlots: [{ spellLevel: 3, count: 1 }],
    casterClassLevels: ELEMENTAL_AFFINITY_CLASS_LEVELS,
    casterSpellcastingSourceClassName: "sorcerer",
    casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
    casterUnitRefs: [elementalAffinityUnitRef(affinity)],
    targetHp: TARGET_HP,
    targetMaxHp: TARGET_HP,
    extraTargetIds: [bystanderId],
    extraTargetHp: BYSTANDER_HP,
    extraTargetMaxHp: BYSTANDER_HP,
  });
  const act = spellAct({ session, spellId: "call_lightning", slotLevel: 3 });
  const areaFill: BattleFill = {
    kind: "spellAreaChoice",
    holeId: requireHole(act.initialHoles, "spellAreaChoice").holeId,
    value: { kind: "unanchoredPointOriginCylinderArea", areaId: STORM_AREA_ID },
  };
  const saveHole = requireResultHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [areaFill],
    }),
    "savingThrowOutcome",
  );
  return bolt(session.state, act.subject, [areaFill], saveHole, outcomes);
}

/** On the caster's next turn, a bolt called with the granted Magic action. */
function laterBolt(
  state: BattleState,
  outcomes: readonly SaveOutcome[] = TARGET_FAILS,
): Bolt {
  const turn = casterTurnAfter(state);
  const act = discoverBattleActCandidates(turn).find(
    (candidate) =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "grantedAreaSaveDamageAction" &&
      candidate.subject.actorId === spellCasterId,
  );
  if (act === undefined) throw new Error("Expected the bolt action.");
  return bolt(
    turn,
    act.subject,
    [],
    requireHole(act.initialHoles, "savingThrowOutcome"),
    outcomes,
  );
}

/** The checkpoint codec accepts the bolt's holes for its subject. */
function expectCodecAcceptsHoles(bolt: Bolt): void {
  if (bolt.needsRoll.tag !== "needsHoles") {
    throw new Error("Expected the bolt's damage roll.");
  }
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
    snapshot: bolt.needsRoll.snapshot,
    subject: bolt.subject,
    holes: battleResolutionHolesForTest(bolt.needsRoll),
  });
}

function modifierUses(state: BattleState) {
  const caster = requireCombatant(state, spellCasterId);
  return caster.origin.kind === "character"
    ? caster.origin.spellDamageRollAbilityModifierUses
    : [];
}

describe("battle runtime: the modifier on Call Lightning's bolts", () => {
  test("offers it on the cast's bolt and adds it once", () => {
    const cast = castBolt("lightning");
    const option = requireOption(cast.hole);
    expect(option).toMatchObject({ groupIndex: 0, abilityModifier: 3 });
    expect(
      Schema.decodeUnknownSync(BattleHoleSchema)(
        Schema.encodeSync(BattleHoleSchema)(cast.hole),
      ),
    ).toEqual(cast.hole);
    expectCodecAcceptsHoles(cast);
    const after = requireResolved(
      cast.resolveWith(withChosenModifier(cast.roll, option)),
    ).state;
    // 12 rolled, plus Charisma +3.
    expect(hp(after, spellTargetId)).toBe(TARGET_HP - 15);
    expect(modifierUses(after)).toEqual([
      expect.objectContaining({ featureProcedureRef: option.procedureRef }),
    ]);
  });

  test("offers nothing on a later bolt once the cast's bolt took it", () => {
    const cast = castBolt("lightning");
    const option = requireOption(cast.hole);
    const later = laterBolt(
      requireResolved(cast.resolveWith(withChosenModifier(cast.roll, option)))
        .state,
    );
    expect(offeredModifiers(later.hole)).toBeUndefined();
    expect(
      later.resolveWith(withChosenModifier(later.roll, option)),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "The spell damage roll doesn't offer that ability modifier.",
    });
  });

  test("offers it on a later bolt when the cast's bolt didn't take it", () => {
    const cast = castBolt("lightning");
    const later = laterBolt(requireResolved(cast.resolveWith(cast.roll)).state);
    const option = requireOption(later.hole);
    expectCodecAcceptsHoles(later);
    const after = requireResolved(
      later.resolveWith(withChosenModifier(later.roll, option)),
    ).state;
    expect(hp(after, spellTargetId)).toBe(hp(later.state, spellTargetId) - 15);
    // A third bolt offers nothing: the casting's one modifier is spent.
    expect(offeredModifiers(laterBolt(after).hole)).toBeUndefined();
  });

  test("refuses the modifier twice on one roll", () => {
    const cast = castBolt("lightning");
    const option = requireOption(cast.hole);
    const selection = {
      procedureRef: option.procedureRef,
      groupIndex: option.groupIndex,
    };
    expect(
      cast.resolveWith({
        ...cast.roll,
        spellDamageRollAbilityModifiers: [selection, selection],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A spell damage roll ability modifier can be added to only one damage roll, once.",
    });
  });

  test("adds it to every creature's damage before a successful save halves it", () => {
    const cast = castBolt("lightning", [
      { targetId: spellTargetId, succeeded: false, withoutRoll: true },
      { targetId: bystanderId, succeeded: true, withoutRoll: true },
    ]);
    const after = requireResolved(
      cast.resolveWith(withChosenModifier(cast.roll, requireOption(cast.hole))),
    ).state;
    expect(hp(after, spellTargetId)).toBe(TARGET_HP - 15);
    // (12 + 3) halved; adding the modifier after halving would deal 6 + 3.
    expect(hp(after, bystanderId)).toBe(BYSTANDER_HP - 7);
  });

  test("offers nothing when the affinity is another damage type", () => {
    expect(offeredModifiers(castBolt("fire").hole)).toBeUndefined();
  });
});
