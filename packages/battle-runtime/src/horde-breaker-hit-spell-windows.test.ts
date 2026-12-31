// What a hit of Horde Breaker keeps while a Reaction window on the casting of
// a spell at it is open (ASSUMPTIONS.md A90), played through the battle's
// transactions. Once a window has opened, the battle is saved and opened again
// before each answer.
// SRD 5.2.1 spells.md:1497, Counterspell: "On a failed save, the spell
// dissipates with no effect, and the action, Bonus Action, or Reaction used to
// cast it is wasted. If that spell was cast with a spell slot, the slot isn't
// expended."
import { unitId } from "@dnd/shared/game-facts";
import { classLevel, movementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import { expect, test } from "vitest";
import {
  admittedWeaponMasteryUnitRef,
  attackExecutionSelectionForSubjectForTest,
  attackTargetSpatialFact,
  battleFrontierInterruptDecisionForState,
  concentrationSavingThrowFill,
  huntersPreyUnitRef,
  pushedTargetFill,
  savingThrowOutcomeFill,
  simultaneousEffectOrderFill,
  syntheticClassFeatureForTest,
  targetFill,
  triggeredUseDecisionFill,
  unitFeatureDecisionFill,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { restoreBattleRuntimeContinuation } from "./battle-runtime-transaction.ts";
import { ATTACK_HIT_EFFECT_SPELL_USE_LABEL } from "./battle-reducer/attack-hit-effect-spells.ts";
import { canSpendBonusAction } from "@dnd/shared-algebras/action-economy-algebra";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  HUNTERS_PREY_HORDE_BREAKER_ATTACK_ROLL_HOLE_ID,
  WEAPON_MASTERY_CLEAVE_ATTACK_ROLL_HOLE_ID,
} from "./battle-reducer/domain-constants.ts";
import { simultaneousEffectOrderHoleId } from "./battle-reducer/triggered-use-stage.ts";
import { zeroHpLifecycleIsTerminal } from "./zero-hp-lifecycle.ts";
import type {
  BattleAttackOutcomePoint,
  BattleInterruptedProcedure,
} from "./battle-state-execution.ts";
import { optionalCombatantConditions } from "./condition-ledger.test-support.ts";
import { battleTablePositionId } from "./identity.ts";
import {
  type BattleFill,
  type BattleHole,
  type BattleInterruptDecision,
  type BattleRuntimeSession,
  type BattleState,
} from "./index.ts";
import {
  huntersMarkUnitId,
  publicBonusActionSpellAct,
} from "./level1-buff-mark-smite.test-support.ts";
import { secondTargetFact } from "./sanctuary-follow-up-attacks.test-support.ts";
import {
  castReactionSpell,
  nobodyReacts,
  playThroughReactions,
  reopenedCast,
  savedCast,
  type SavedCast,
} from "./spell-cast-reactions.test-support.ts";
import {
  divineSmiteUnitId,
  ensnaringStrikeUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  weaponAttackSubject,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  counterspellSeesCasterFact,
  counterspellTargetSpellcasting,
  readyTargetRayOfFrost,
  spellBattle,
  spellBattleWithTargetRayOfFrost,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellTargetFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { combatantId } from "./unit-profile-admission.test-support.ts";

const SECOND_TARGET = combatantId("horde-breaker-window-second-target");
const DAMAGE = "The attack's damage";
const SPELL = ATTACK_HIT_EFFECT_SPELL_USE_LABEL;
const SPELL_THEN_DAMAGE = [SPELL, DAMAGE];
const DAMAGE_THEN_SPELL = [DAMAGE, SPELL];
/** The first hit's own spell waits until Horde Breaker's attack is over. */
const FIRST_HIT_SPELL_LAST = [DAMAGE, "Use Horde Breaker", SPELL];

/** A caster with Horde Breaker and a spell to cast as a weapon hits. */
const hunter = (spellId: string) => ({
  preparedSpells: [spellRecord(spellId)],
  attack: zeroAbilityWeaponAttack("weapon_longsword"),
  casterUnitRefs: [huntersPreyUnitRef("hordeBreaker")],
  extraTargetIds: [SECOND_TARGET],
});

/** The same, with Counterspell known to the target of the first attack. */
const counteredHunter = (
  spellId: string,
  more: Partial<Parameters<typeof spellBattle>[0]> = {},
): BattleRuntimeSession =>
  spellBattle({
    ...hunter(spellId),
    targetSpellcasting: counterspellTargetSpellcasting(),
    ...more,
  });

type Attack = {
  readonly session: BattleRuntimeSession;
  readonly weapon?: string;
  /** The order of the first hit's things, and of Horde Breaker's hit's. */
  readonly firstOrder?: readonly string[];
  readonly secondOrder?: readonly string[];
  /** Horde Breaker's hit is a Critical Hit. */
  readonly critical?: boolean;
  /** What the first target does in a window on the casting. */
  readonly react: "decline" | "counter" | "counterIsSaved" | "releaseRay";
};

/**
 * The attack on the first target and Horde Breaker's on the second: every use
 * at the first hit is declined, and every use at the second is taken.
 */
function attackTwice(attack: Attack) {
  const { session, react } = attack;
  const subject = weaponAttackSubject(
    battleRuntimeSessionForTest(session),
    attack.weapon ?? "Longsword",
  );
  const selection = attackExecutionSelectionForSubjectForTest(subject);
  const asked: string[] = [];
  const damageGroups: unknown[] = [];
  const atWindow: { state: BattleState; saved: SavedCast }[] = [];
  let countering = false;
  let secondAttackIsRolled = false;

  const target = (
    hole: Extract<BattleHole, { kind: "targetChoice" }>,
  ): BattleFill => {
    if (hole.pushRequest !== undefined)
      return pushedTargetFill(hole, PUSHED_TEN_FEET);
    if (hole.spellTargetSpatialFactRequest !== undefined)
      return spellTargetFill(
        hole,
        "ray_of_frost",
        spellTargetId,
        SECOND_TARGET,
      );
    const request = hole.targetSpatialFactRequest;
    const targetId = request === undefined ? spellTargetId : SECOND_TARGET;
    return targetFill(hole, targetId, [
      attackTargetSpatialFact(spellCasterId, targetId, selection),
      ...(request === undefined
        ? []
        : [secondTargetFact(request, SECOND_TARGET)]),
    ]);
  };

  const save = (
    hole: Extract<BattleHole, { kind: "savingThrowOutcome" }>,
  ): BattleFill => {
    const targetId = countering ? spellCasterId : SECOND_TARGET;
    const succeeded = countering && react === "counterIsSaved";
    countering = false;
    return savingThrowOutcomeFill(hole, [
      { targetId, succeeded, withoutRoll: true },
    ]);
  };

  const rolledTwos = (
    hole: Extract<BattleHole, { kind: "rolledDice" }>,
  ): BattleFill => {
    if (!("damageDice" in hole)) return damageRollFillWithGroups(hole, [[2]]);
    const { groups } = hole.damageDice;
    damageGroups.push(groups);
    return damageRollFillWithGroups(
      hole,
      groups.map(({ dice }) => Array<number>(dice).fill(2)),
    );
  };

  const roll = (
    hole: Extract<BattleHole, { kind: "attackRoll" }>,
  ): BattleFill => {
    const isSecond = SECOND_ATTACK_ROLLS.has(hole.holeId);
    secondAttackIsRolled ||= isSecond;
    return attackRollFill(hole, {
      ...(isSecond && attack.critical === true
        ? { total: 25, naturalD20: 20 }
        : { total: 20, naturalD20: 15 }),
      ...(hole.rollMode === undefined ? {} : { rollMode: hole.rollMode }),
    });
  };

  const answer = (hole: BattleHole): BattleFill => {
    const isSecondHit = "point" in hole && isSecondAttackPoint(hole.point);
    asked.push(`${isSecondHit ? "second hit: " : ""}${hole.label}`);
    if (hole.kind === "targetChoice") return target(hole);
    if (hole.kind === "attackRoll") return roll(hole);
    if (hole.kind === "simultaneousEffectOrder")
      return simultaneousEffectOrderFill(
        hole,
        isSecondHit ? attack.secondOrder : attack.firstOrder,
      );
    if (hole.kind === "unitFeatureDecision")
      return unitFeatureDecisionFill(hole, "use");
    if (hole.kind === "triggeredUseDecision")
      return triggeredUseDecisionFill(hole, isSecondHit ? "use" : "decline");
    if (hole.kind === "targetSpatialFacts")
      return {
        kind: "targetSpatialFacts",
        holeId: hole.holeId,
        spatialFacts: [counterspellSeesCasterFact(session)],
      };
    if (hole.kind === "savingThrowOutcome") return save(hole);
    if (hole.kind === "rolledDice") return rolledTwos(hole);
    if (hole.kind === "concentrationSavingThrow")
      return concentrationSavingThrowFill(hole, true);
    throw new Error(`Nobody answers ${hole.kind}: ${hole.label}.`);
  };

  const played = playThroughReactions({
    session,
    subject,
    answer,
    decide: (responderId, state) => {
      if (react === "decline") return nobodyReacts(responderId);
      if (react === "releaseRay")
        return secondAttackIsRolled
          ? releasesSpell(responderId, state)
          : nobodyReacts(responderId);
      countering = true;
      return castReactionSpell(responderId, state);
    },
    reopen: (pending) => {
      const { state } = pending.session;
      if (battleFrontierInterruptDecisionForState(state) !== null)
        atWindow.push({ state, saved: savedCast(pending) });
      return state.interruptStack.length === 0
        ? pending
        : reopenedCast(pending);
    },
  });
  expect(played.outcome).toBe("settled");
  return { ...played, asked, damageGroups, atWindow };
}

const PUSHED_TEN_FEET = {
  kind: "pushed" as const,
  distanceFeet: movementFeet(10),
  destinationId: battleTablePositionId("horde-breaker-window-push"),
  provokesOpportunityAttacks: false as const,
};

/** The attack rolls of the attacks that follow the first: Horde Breaker's, Cleave's. */
const SECOND_ATTACK_ROLLS: ReadonlySet<BattleHole["holeId"]> = new Set([
  HUNTERS_PREY_HORDE_BREAKER_ATTACK_ROLL_HOLE_ID,
  WEAPON_MASTERY_CLEAVE_ATTACK_ROLL_HOLE_ID,
]);

const isSecondAttackPoint = ({
  attackRollHoleId,
}: BattleAttackOutcomePoint): boolean =>
  SECOND_ATTACK_ROLLS.has(attackRollHoleId);

/** The responder releases its Readied spell. */
function releasesSpell(
  responderId: typeof spellTargetId,
  state: BattleState,
): BattleInterruptDecision {
  const choice = battleFrontierInterruptDecisionForState(state)?.choices.find(
    (candidate) =>
      candidate.kind === "nestedProcedure" &&
      candidate.subject.command === "releaseReadiedSpell",
  );
  if (
    choice?.kind !== "nestedProcedure" ||
    choice.subject.command !== "releaseReadiedSpell"
  )
    throw new Error("Expected the Readied spell.");
  return {
    kind: "resolve",
    responderId,
    choice: {
      kind: "releaseReadiedSpell",
      procedureRef: choice.subject.procedureRef,
      fills: [],
    },
  };
}

/** Horde Breaker's attack as each saved window goes on with it. */
function hordeBreakerContinuations(
  states: readonly Pick<BattleState, "interruptStack">[],
) {
  return states
    .flatMap(({ interruptStack }) => interruptStack)
    .flatMap((entry) =>
      entry.kind === "interruptCheckpoint" ? [entry.frame.continuation] : [],
    )
    .filter(
      (
        continuation,
      ): continuation is Extract<
        BattleInterruptedProcedure,
        { kind: "huntersPreyHordeBreaker" }
      > => continuation.kind === "huntersPreyHordeBreaker",
    );
}

const hpOf = (state: BattleState, id: typeof spellTargetId) =>
  Number(requireCombatant(state, id).hp);

const isRestrained = (state: BattleState) =>
  optionalCombatantConditions(state.combatants.get(SECOND_TARGET))
    ?.restrained === true;

function slotsExpended(state: BattleState): number | undefined {
  const { origin } = requireCombatant(state, spellCasterId);
  return origin.kind === "character"
    ? origin.spellcasting?.spellSlots[0]?.expended
    : undefined;
}

/** The session once the creature whose turn it is ends it. */
function afterTurn(session: BattleRuntimeSession): BattleRuntimeSession {
  const { outcome, state } = playThroughReactions({
    session,
    subject: {
      tag: "runtimeCommand",
      command: "endTurn",
      actorId: currentActorId(session.state),
    },
    answer: ({ label }) => {
      throw new Error(`The end of the turn asks ${label}.`);
    },
    decide: nobodyReacts,
  });
  expect(outcome).toBe("settled");
  return battleRuntimeSessionForTest({ ...session, state });
}

/** Each other creature's turn ends, and it is the caster's again. */
function roundToCaster(session: BattleRuntimeSession): BattleRuntimeSession {
  let next = session;
  do next = afterTurn(next);
  while (currentActorId(next.state) !== spellCasterId);
  return next;
}

const REACTIONS = [
  { react: "decline", lands: true },
  { react: "counterIsSaved", lands: true },
  { react: "counter", lands: false },
] as const;

test.each(
  REACTIONS.flatMap((reaction) => [
    { ...reaction, order: "before", secondOrder: SPELL_THEN_DAMAGE },
    { ...reaction, order: "after", secondOrder: DAMAGE_THEN_SPELL },
  ]),
)(
  "a spell $order Horde Breaker's damage ($react): both hits go on, and the first hit's own use still has its turn",
  ({ react, lands, secondOrder }) => {
    const session = counteredHunter(ensnaringStrikeUnitId);
    const { state, windows, asked } = attackTwice({
      session,
      firstOrder: FIRST_HIT_SPELL_LAST,
      secondOrder,
      react,
    });
    expect(windows).toEqual([spellTargetId]);
    expect(asked.at(-1)).toBe(SPELL);
    expect(isRestrained(state)).toBe(lands);
    expect(slotsExpended(state)).toBe(lands ? 1 : 0);
    expect(canSpendBonusAction(state.currentTurnResources)).toBe(false);
    for (const id of [spellTargetId, SECOND_TARGET])
      expect(hpOf(session.state, id) - hpOf(state, id)).toBe(2);
  },
);

// spells.md, Hunter's Mark, and classes.md:5712, Radiant Strikes: each adds
// its die to the hit. A Critical Hit rolls every damage die twice.
test("a Critical Hit and the damage it was offered are kept over the window on a smite", () => {
  const radiantStrikes = unitLibrary.requireUnit("paladin_radiant_strikes");
  if (radiantStrikes.kind !== "class_feature")
    throw new Error("Expected Radiant Strikes to be a class feature.");
  const classLevels = [
    { className: "paladin", level: classLevel(11) },
  ] as const;
  const { feature, unitRef } = syntheticClassFeatureForTest(
    radiantStrikes,
    classLevels,
  );
  const start = counteredHunter(divineSmiteUnitId, {
    preparedSpells: [
      spellRecord(divineSmiteUnitId),
      spellRecord(huntersMarkUnitId),
    ],
    casterClassLevels: classLevels,
    casterUnitRefs: [huntersPreyUnitRef("hordeBreaker"), unitRef],
    casterUnitFeatures: [feature],
    extraTargetHp: 60,
    extraTargetMaxHp: 60,
  });
  const mark = publicBonusActionSpellAct(start, huntersMarkUnitId);
  const marked = playThroughReactions({
    session: start,
    subject: mark.subject,
    firstFills: [
      spellTargetFill(
        requireHole(mark.initialHoles, "targetChoice"),
        huntersMarkUnitId,
        spellCasterId,
        SECOND_TARGET,
      ),
    ],
    answer: ({ holeId }) => ({
      kind: "targetSpatialFacts",
      holeId,
      spatialFacts: [],
    }),
    decide: nobodyReacts,
  });
  const { windows, damageGroups } = attackTwice({
    session: roundToCaster(
      battleRuntimeSessionForTest({ ...start, state: marked.state }),
    ),
    critical: true,
    react: "decline",
  });
  expect(windows).toEqual([spellTargetId]);
  expect(damageGroups.at(-1)).toEqual([
    { dice: 2, dieSize: 8 },
    { dice: 2, dieSize: 8 },
    { dice: 4, dieSize: 8 },
    { dice: 2, dieSize: 6 },
  ]);
});

test("a push before the spell is kept over the window on its casting", () => {
  const warhammer = zeroAbilityWeaponAttack("weapon_warhammer");
  const { shovePushes, atWindow } = attackTwice({
    session: counteredHunter(ensnaringStrikeUnitId, {
      attack: {
        ...warhammer,
        weapon: { ...warhammer.weapon, masteryProperty: "push" as const },
      },
      casterUnitRefs: [
        huntersPreyUnitRef("hordeBreaker"),
        admittedWeaponMasteryUnitRef("mastery_push"),
      ],
      casterWeaponMasteries: [{ weaponUnitId: unitId("weapon_warhammer") }],
    }),
    weapon: "Warhammer",
    secondOrder: ["Use Push", SPELL, DAMAGE],
    react: "decline",
  });
  expect(shovePushes).toEqual([
    { targetId: SECOND_TARGET, disposition: PUSHED_TEN_FEET },
  ]);
  // No later use at a weapon's hit asks where the pushed creature stands now,
  // so only the saved window shows that the hit remembers who moved.
  expect(
    hordeBreakerContinuations(atWindow.map(({ state }) => state)).map(
      ({ followUpHitOrderProgress }) =>
        followUpHitOrderProgress?.relocatedCreatureIds,
    ),
  ).toEqual([[SECOND_TARGET]]);
});

/** The attacker that strikes the second target with Cleave. */
function cleaver() {
  const greataxe = zeroAbilityWeaponAttack("weapon_greataxe");
  return {
    attack: {
      ...greataxe,
      weapon: { ...greataxe.weapon, masteryProperty: "cleave" as const },
    },
    casterUnitRefs: [admittedWeaponMasteryUnitRef("mastery_cleave")],
    casterWeaponMasteries: [{ weaponUnitId: unitId("weapon_greataxe") }],
  };
}

// ASSUMPTIONS.md A190 and A90: an attack already rolled for goes on, and its
// damage applies in its turn to a creature that a Reaction killed.
test.each([
  { use: "Horde Breaker", trigger: "spellCast", weapon: "Longsword", more: {} },
  { use: "Horde Breaker", trigger: "attackHit", weapon: "Longsword", more: {} },
  {
    use: "Cleave",
    trigger: "attackHit",
    weapon: "Greataxe",
    more: cleaver(),
  },
] as const)(
  "$use's attack goes on when a Readied spell for $trigger kills the only creature left to attack",
  ({ use, trigger, weapon, more }) => {
    const session = spellBattleWithTargetRayOfFrost({
      ...hunter(ensnaringStrikeUnitId),
      ...more,
      extraTargetHp: 1,
      extraTargetMaxHp: 1,
    });
    const readied = readyTargetRayOfFrost(afterTurn(session), trigger);
    const { state, asked } = attackTwice({
      session: roundToCaster(readied),
      weapon,
      firstOrder: [DAMAGE, `Use ${use}`, SPELL],
      secondOrder: SPELL_THEN_DAMAGE,
      react: "releaseRay",
    });
    expect(
      zeroHpLifecycleIsTerminal(requireCombatant(state, SECOND_TARGET)),
    ).toBe(true);
    expect(state.readiedSpells.get(spellTargetId)).toBeUndefined();
    expect(asked.at(-1)).toBe(SPELL);
  },
);

test("a saved window is refused when only the first hit's order puts the spell before the damage", () => {
  const { atWindow } = attackTwice({
    session: counteredHunter(ensnaringStrikeUnitId),
    firstOrder: [SPELL, DAMAGE, "Use Horde Breaker"],
    secondOrder: SPELL_THEN_DAMAGE,
    react: "decline",
  });
  const [window] = atWindow;
  if (window === undefined) throw new Error("Expected the saved window.");
  const { saved } = window;
  const orders = hordeBreakerContinuations(
    saved.sessions.map(({ state }) => state),
  )
    .flatMap(({ fills }) => fills)
    .filter((fill) => fill.kind === "simultaneousEffectOrder");
  const secondHitOrder = simultaneousEffectOrderHoleId({
    attackRollHoleId: HUNTERS_PREY_HORDE_BREAKER_ATTACK_ROLL_HOLE_ID,
    outcome: "attackHit",
  });
  expect(orders).toHaveLength(2);
  for (const { holeId, value } of orders)
    if (holeId === secondHitOrder)
      Reflect.set(value, "effects", [...value.effects].reverse());
  expect(restoreBattleRuntimeContinuation(saved)).toEqual(
    Result.fail(
      "Saved hit's order progress does not belong to its attack's fills.",
    ),
  );
});
