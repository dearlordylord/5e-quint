// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L4-FIRE-SHIELD fire_shield
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-melee-hit-retaliatory-damage
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-damage-roll-ability-modifier
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.MELEE_HIT_RETALIATORY_DAMAGE

import {
  classLevel,
  PositiveInteger,
  type DamageType,
} from "@dnd/shared/types";
import { SpellRecordSchema } from "@dnd/surface/surface/schema";
import type {
  SpellMechanics,
  StatBlockRecord,
} from "@dnd/surface/surface/types";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
} from "./battle-runtime-transaction.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  admitSelectedWeaponMasteryForCharacterSeed,
  attackExecutionSelectionForSubjectForTest,
  attackTargetSpatialFact,
  greataxeWeaponMasterySelections,
  masteryCleaveUnitRefs,
  testGreataxeAttack,
  unitFeatureDecisionFill,
  attackDamageDispositionFill,
  battleFrontierInterruptDecisionForState,
  battleProcedureExecutionRefForTest,
  battleResolutionHolesForTest,
  characterAttackSubjectForTest,
  characterBattleFeatureInitForTest,
  concentrationSavingThrowFill,
  damageRollFill,
  damageRollFillWithGroups,
  interruptDecisionFill,
  movementFill,
  rageResource,
  removeBattleCombatantsRight,
  requireCharacterUnitProcedureRefForTest,
  supportedBattleUnitRef,
  testMovementPath,
  opportunityAttackProcedureSelectionForTest,
  targetFill,
} from "./battle-runtime.test-support.ts";
import {
  ELEMENTAL_AFFINITY_CLASS_LEVELS,
  elementalAffinityUnitRef,
} from "./elemental-affinity.test-support.ts";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { spellBattleSupport } from "./spell-battle-support.ts";
import { tickBattleStateDurationEffects } from "./battle-reducer/turn-boundary-lifecycle.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { battleLightEmitters } from "./battle-reducer/spells-active-effects.ts";
import type {
  BattleFill,
  BattleHole,
  BattleResolutionResult,
  BattleState,
  BattleTargetSpatialFact,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import { combatantId, type CombatantId } from "./identity.ts";
import {
  mirrorImageUnitId,
  shieldUnitId,
  spellCasterId as casterId,
  spellTargetId as otherId,
  spikeGrowthUnitId,
  spiritualWeaponUnitId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  type AttackProcedureEntry,
  requireCombatant,
  requireHole,
  requireResultHole,
  statBlockAttackAct,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  damageTypeChoiceFill,
  spatialMeleeSpellAttackProxyPositionFill,
  spatialMeleeSpellAttackProxyTargetFill,
  spellAct,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  assertBattleSnapshotCodecRoundTripForTest,
  battleTablePositionId,
  discoverBattleActCandidates,
  endTurn,
  movementFeet,
  resolveBattleInterrupt,
  resolveBattleSubject,
  snapshotBattle,
} from "./unit-profile-admission.test-support.ts";

const fireShieldUnitId = "fire_shield";
const attackerId = combatantId("unit-profile-fire-shield-attacker");

/** The caster acts first, then a stat-block attacker, then another creature. */
function fireShieldBattle(
  input: {
    readonly attackerStatBlock?: StatBlockRecord;
    readonly battle?: Partial<Parameters<typeof spellBattle>[0]>;
  } = {},
): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(fireShieldUnitId)],
    spellSlots: [
      { spellLevel: 4, count: 2 },
      { spellLevel: 5, count: 1 },
    ],
    statBlockTargets: [
      {
        combatantId: attackerId,
        statBlock: input.attackerStatBlock ?? statBlockWithCreatureType("fey"),
        initiative: 19,
      },
    ],
    ...input.battle,
  });
}

function castFireShield(
  session: BattleRuntimeSession,
  damageType: DamageType,
  slotLevel: 4 | 5 = 4,
): BattleState {
  const act = spellAct({
    session: battleRuntimeSessionForTest(session),
    spellId: fireShieldUnitId,
    slotLevel,
  });
  const cast = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [
      damageTypeChoiceFill(
        requireResultHole(
          resolveBattleSubject({
            state: session.state,
            subject: act.subject,
            fills: [],
          }),
          "damageTypeChoice",
        ),
        damageType,
      ),
    ],
  });
  if (cast.tag !== "resolved") throw new Error(JSON.stringify(cast));
  return cast.state;
}

function turnOf(state: BattleState, actorId: CombatantId): BattleState {
  let turn = state;
  while (currentActorId(turn) !== actorId) {
    const ended = endTurn({ state: turn, actorId: currentActorId(turn) });
    if (ended.tag !== "resolved") throw new Error(JSON.stringify(ended));
    turn = ended.state;
  }
  return turn;
}

type RolledDiceFill = Extract<BattleFill, { readonly kind: "rolledDice" }>;
type Answer = (hole: BattleHole) => BattleFill | undefined;

function defaultAnswer(hole: BattleHole): BattleFill | undefined {
  if (hole.kind === "rolledDice") return damageRollFill(hole, 1);
  if (hole.kind === "concentrationSavingThrow")
    return concentrationSavingThrowFill(hole, true);
  return hole.kind === "attackDamageDisposition"
    ? attackDamageDispositionFill(hole, { kind: "ordinaryDamage" })
    : undefined;
}

/**
 * Resolves a subject, answering each question as given or by default: each
 * roll a 1, each save a success. It stops at a Reaction window.
 */
function resolveAnswering(
  state: BattleState,
  subject: BattleSubject,
  answer: Answer = () => undefined,
) {
  const fills: BattleFill[] = [];
  const asked: BattleHole[] = [];
  for (let step = 0; step < 12; step += 1) {
    const result = resolveBattleSubject({ state, subject, fills });
    if (result.tag !== "needsHoles") return { result, asked, fills };
    const [hole] = battleResolutionHolesForTest(result);
    if (hole === undefined || hole.kind === "interruptDecision")
      return { result, asked, fills };
    asked.push(hole);
    const fill = answer(hole) ?? defaultAnswer(hole);
    if (fill === undefined) throw new Error(`Unanswered hole ${hole.kind}.`);
    fills.push(fill);
  }
  throw new Error("Too many questions.");
}

function requireResolvedState(result: BattleResolutionResult): BattleState {
  if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
  return result.state;
}

function rollFill(
  hole: Extract<BattleHole, { kind: "attackRoll" }>,
  total = 30,
) {
  return attackRollFill(hole, {
    total,
    naturalD20: 15,
    ...(hole.rollMode === undefined ? {} : { rollMode: hole.rollMode }),
  });
}

/** The fill choosing an attack's target at the distance. */
function attackTargetAt(
  hole: Extract<BattleHole, { kind: "targetChoice" }>,
  actorId: CombatantId,
  targetId: CombatantId,
  distanceFeet: number,
): BattleFill {
  const fill = attackTargetFill(hole, actorId, targetId);
  return {
    ...fill,
    spatialFacts: (fill.spatialFacts ?? []).map(
      (fact): BattleTargetSpatialFact =>
        fact.kind === "attackTargetDistance"
          ? { ...fact, distanceFeet: movementFeet(distanceFeet) }
          : fact,
    ),
  };
}

type Swing = {
  readonly attackName?: "Scimitar" | "Shortbow";
  readonly targetId?: CombatantId;
  readonly distanceFeet?: number;
  readonly total?: number;
  readonly answer?: Answer;
};

/** The attacker's turn, and its attack on the shield's owner. */
function attackerSwings(
  session: BattleRuntimeSession,
  state: BattleState,
  swing: Swing = {},
) {
  const turn = turnOf(state, attackerId);
  const { subject } = statBlockAttackAct(
    battleRuntimeSessionForTest({ ...session, state: turn }),
    attackerId,
    swing.attackName ?? "Scimitar",
  );
  return resolveAnswering(turn, subject, (hole) => {
    if (hole.kind === "attackRoll") return rollFill(hole, swing.total);
    if (hole.kind !== "targetChoice") return swing.answer?.(hole);
    const { targetId = casterId, distanceFeet = 5 } = swing;
    return attackTargetAt(hole, attackerId, targetId, distanceFeet);
  });
}

type RetaliationSubject = Extract<
  BattleSubject,
  { readonly command: "resolveMeleeHitRetaliatoryDamage" }
>;

function isRetaliation(subject: BattleSubject): subject is RetaliationSubject {
  return (
    subject.tag === "runtimeCommand" &&
    subject.command === "resolveMeleeHitRetaliatoryDamage"
  );
}

/** The shield's damage, which must be the only thing the battle can do. */
function requireRetaliationAct(state: BattleState) {
  const [act, ...others] = discoverBattleActCandidates(state);
  if (act === undefined || !isRetaliation(act.subject) || others.length > 0)
    throw new Error("Expected only the shield's damage to be resolvable.");
  return { subject: act.subject, initialHoles: act.initialHoles };
}

function expectNoRetaliation(state: BattleState): void {
  expect(state.interruptStack).toEqual([]);
  expect(state.pendingMeleeHitRetaliatoryDamage).toEqual([]);
  expect(
    discoverBattleActCandidates(state).filter(({ subject }) =>
      isRetaliation(subject),
    ),
  ).toEqual([]);
}

function twoDiceFill(hole: BattleHole, dieResult: number): BattleFill {
  return damageRollFillWithGroups(hole, [[dieResult, dieResult]]);
}

/** Resolves the shield's damage, both its dice showing the result. */
function retaliate(state: BattleState, dieResult = 1, answer?: Answer) {
  return resolveAnswering(
    state,
    requireRetaliationAct(state).subject,
    (hole) =>
      answer?.(hole) ??
      (hole.kind === "rolledDice" && "meleeHitRetaliatoryDamage" in hole
        ? twoDiceFill(hole, dieResult)
        : undefined),
  );
}

function hp(state: BattleState, id: CombatantId): number {
  return requireCombatant(state, id).hp;
}

/** The state with the creature's shield as if it had cast the spell itself. */
function shieldedBy(
  session: BattleRuntimeSession,
  ownerId: CombatantId,
): BattleState {
  const shield = requireCombatant(
    castFireShield(fireShieldBattle(), "fire"),
    casterId,
  ).activeEffects.find((effect) => effect.kind === "meleeHitRetaliatoryDamage");
  if (shield === undefined) throw new Error("Expected the shield.");
  const owner = requireCombatant(session.state, ownerId);
  return {
    ...session.state,
    combatants: new Map(session.state.combatants).set(ownerId, {
      ...owner,
      activeEffects: [
        ...owner.activeEffects,
        { ...shield, sourceCombatantId: ownerId },
      ],
    }),
  };
}

/** The stat-block attacker with a Scimitar of a longer reach. */
function statBlockWithMeleeReach(reachFeet: number): StatBlockRecord {
  const base = statBlockWithCreatureType("fey");
  const scimitar = base.statBlock.actions?.find(
    (entry): entry is AttackProcedureEntry =>
      entry.kind === "executable" && entry.procedure.name === "Scimitar",
  );
  if (scimitar?.procedure.attackType !== "melee")
    throw new Error("Expected the Scimitar.");
  const longScimitar: AttackProcedureEntry = {
    ...scimitar,
    procedure: {
      ...scimitar.procedure,
      reachFeet: PositiveInteger(reachFeet),
    },
  };
  return {
    ...base,
    statBlock: {
      ...base.statBlock,
      actions: [longScimitar],
    },
  };
}

/** The creature's one spell that answers damage with a saving throw. */
function requireRebukeProcedureRef(state: BattleState, id: CombatantId) {
  const { origin } = requireCombatant(state, id);
  const binding =
    origin.kind === "character"
      ? origin.execution.procedureBindings.find(
          ({ procedure }) =>
            procedure.kind === "spellInvocation" &&
            procedure.execution.procedure === "saveGatedDamage",
        )
      : undefined;
  if (binding === undefined) throw new Error("Expected Hellish Rebuke.");
  return binding.procedureRef;
}

type OngoingMechanics = Extract<
  SpellMechanics,
  { readonly family: "ongoing_effect" }
>;

/** Fire Shield's mechanics, each time with one thing its procedure lacks. */
function unsupportedMechanics(): readonly {
  readonly variant: string;
  readonly mechanics: SpellMechanics;
}[] {
  const { mechanics } = spellRecord(fireShieldUnitId);
  if (mechanics.family !== "ongoing_effect")
    throw new Error("Expected an ongoing effect.");
  const [light, resistance, retaliation] = mechanics.operations;
  if (resistance === undefined || retaliation === undefined)
    throw new Error("Expected the shield's three operations.");
  if (
    retaliation.trigger.kind !== "on_attached_hit_by_attack_roll" ||
    retaliation.effect.kind !== "retaliatory_damage" ||
    resistance.effect.kind !== "grant_resistance"
  )
    throw new Error("Expected the shield's Resistance and its damage.");
  const withOperations = (
    ...operations: OngoingMechanics["operations"]
  ): SpellMechanics => ({ ...mechanics, operations });
  const { attackerWithinFeet: _, ...anyDistance } = retaliation.trigger;
  const retaliationEffect = retaliation.effect;
  const retaliationAmount = retaliationEffect.amount;
  if (retaliationAmount.kind !== "fixed")
    throw new Error("Expected fixed retaliation dice.");
  return [
    {
      variant: "a Bonus Action to cast",
      mechanics: { ...mechanics, castingTime: { kind: "bonus_action" } },
    },
    {
      variant: "another range",
      mechanics: { ...mechanics, range: { kind: "touch" } },
    },
    {
      variant: "an instantaneous duration",
      mechanics: { ...mechanics, duration: { kind: "instantaneous" } },
    },
    { variant: "no light", mechanics: withOperations(resistance, retaliation) },
    { variant: "no Resistance", mechanics: withOperations(light, retaliation) },
    {
      variant: "two lights",
      mechanics: withOperations(light, light, resistance, retaliation),
    },
    {
      variant: "a Resistance chosen apart from the damage",
      mechanics: withOperations(
        light,
        {
          ...resistance,
          effect: { ...resistance.effect, damageType: "cold" },
        },
        retaliation,
      ),
    },
    {
      variant: "damage dealt back to one creature type",
      mechanics: withOperations(light, resistance, {
        ...retaliation,
        trigger: { ...retaliation.trigger, attackerTypeFilter: ["undead"] },
      }),
    },
    ...([{ spellcastingMod: true }, { abilityModifier: "str" }] as const).map(
      (modifier) => ({
        variant: `retaliation dice with ${Object.keys(modifier)[0]}`,
        mechanics: withOperations(light, resistance, {
          ...retaliation,
          effect: {
            ...retaliationEffect,
            amount: {
              ...retaliationAmount,
              expr: { ...retaliationAmount.expr, ...modifier },
            },
          },
        }),
      }),
    ),
    {
      variant: "no distance the attacker must be within",
      mechanics: withOperations(light, resistance, {
        ...retaliation,
        trigger: anyDistance,
      }),
    },
  ];
}

describe("Fire Shield", () => {
  test("stock retaliation deals the two rolled d8 results", () => {
    const session = fireShieldBattle();
    const state = castFireShield(session, "fire");
    const hit = requireResolvedState(attackerSwings(session, state).result);
    const after = requireResolvedState(retaliate(hit, 2).result);
    expect(hp(state, attackerId) - hp(after, attackerId)).toBe(4);
  });

  test.each([0, 3, -3, -10])(
    "a renamed record preserves flat retaliation damage %i",
    (flat) => {
      const original = spellRecord(fireShieldUnitId);
      if (original.mechanics.family !== "ongoing_effect")
        throw new Error("Expected an ongoing effect.");
      const synthetic = Schema.decodeUnknownSync(SpellRecordSchema)({
        ...original,
        id: `synthetic_retaliation_flat_${flat}`,
        name: `Synthetic retaliation ${flat}`,
        mechanics: {
          ...original.mechanics,
          operations: original.mechanics.operations.map((operation) => {
            if (operation.effect.kind !== "retaliatory_damage")
              return operation;
            if (operation.effect.amount.kind !== "fixed")
              throw new Error("Expected fixed retaliation dice.");
            return {
              ...operation,
              effect: {
                ...operation.effect,
                amount: {
                  ...operation.effect.amount,
                  expr: { ...operation.effect.amount.expr, flat },
                },
              },
            };
          }),
        },
      });
      expect(spellBattleSupport(synthetic.mechanics)).toMatchObject({
        tag: "admitted",
      });
      const session = fireShieldBattle({
        battle: { preparedSpells: [synthetic] },
      });
      const act = spellAct({
        session: battleRuntimeSessionForTest(session),
        spellId: synthetic.id,
        slotLevel: 4,
      });
      const cast = resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [],
      });
      const state = requireResolvedState(
        resolveBattleSubject({
          state: session.state,
          subject: act.subject,
          fills: [
            damageTypeChoiceFill(
              requireResultHole(cast, "damageTypeChoice"),
              "fire",
            ),
          ],
        }),
      );
      const hit = requireResolvedState(attackerSwings(session, state).result);
      const after = requireResolvedState(retaliate(hit, 2).result);
      expect(hp(state, attackerId) - hp(after, attackerId)).toBe(
        Math.max(0, 4 + flat),
      );
    },
  );

  test.each([
    { dealt: "fire", resisted: "cold" },
    { dealt: "cold", resisted: "fire" },
  ] as const)(
    "a shield that deals $dealt grants Resistance to $resisted and sheds light for 10 minutes",
    ({ dealt, resisted }) => {
      const session = fireShieldBattle();
      const act = spellAct({
        session: battleRuntimeSessionForTest(session),
        spellId: fireShieldUnitId,
        slotLevel: 4,
      });
      expect(act.initialHoles).toEqual([
        expect.objectContaining({
          kind: "damageTypeChoice",
          label: "Damage type dealt back to a creature that hits you",
          choices: ["fire", "cold"],
        }),
      ]);
      const state = castFireShield(session, dealt);
      const { activeEffects } = requireCombatant(state, casterId);
      expect(activeEffects).toEqual([
        expect.objectContaining({
          kind: "meleeHitRetaliatoryDamage",
          damage: { expr: { dice: 2, dieSize: 8 }, damageType: dealt },
          attackerWithinFeet: 5,
          expiresAt: { kind: "duration", durationTicks: 100 },
        }),
        expect.objectContaining({
          kind: "damageResistance",
          damageType: resisted,
          expiresAt: { kind: "duration", durationTicks: 100 },
        }),
      ]);
      expect(battleLightEmitters(state)).toEqual([
        expect.objectContaining({
          attachment: { kind: "combatant", combatantId: casterId },
          emission: {
            kind: "brightAndDim",
            brightRadiusFeet: 10,
            dimAdditionalFeet: 10,
          },
        }),
      ]);
    },
  );

  test("a melee hit is followed by the shield's damage to the attacker", () => {
    const session = fireShieldBattle();
    const state = castFireShield(session, "fire");
    const hit = requireResolvedState(attackerSwings(session, state).result);
    expect(hp(hit, attackerId)).toBe(hp(state, attackerId));
    const { subject, initialHoles } = requireRetaliationAct(hit);
    expect(subject).toEqual({
      tag: "runtimeCommand",
      actorId: attackerId,
      command: "resolveMeleeHitRetaliatoryDamage",
      targetId: attackerId,
      retaliatorId: casterId,
    });
    expect(initialHoles).toEqual([
      expect.objectContaining({
        kind: "rolledDice",
        label: "Damage dealt back for a melee hit (2d8)",
      }),
    ]);
    const { result, asked } = retaliate(hit, 2);
    expect(asked).toHaveLength(1);
    const after = requireResolvedState(result);
    expect(hp(after, attackerId)).toBe(hp(state, attackerId) - 4);
    expect(currentActorId(after)).toBe(attackerId);
    expectNoRetaliation(after);
  });

  test("the shield's damage waits for no other subject", () => {
    const session = fireShieldBattle();
    const hit = requireResolvedState(
      attackerSwings(session, castFireShield(session, "fire")).result,
    );
    expect(endTurn({ state: hit, actorId: attackerId })).toMatchObject({
      tag: "invalid",
    });
    const { subject } = requireRetaliationAct(hit);
    for (const stale of [
      { ...subject, targetId: otherId },
      { ...subject, retaliatorId: otherId },
      { ...subject, actorId: casterId },
    ]) {
      expect(
        resolveBattleSubject({ state: hit, subject: stale, fills: [] }),
      ).toMatchObject({ tag: "invalid" });
    }
    const after = requireResolvedState(retaliate(hit).result);
    expect(
      resolveBattleSubject({ state: after, subject, fills: [] }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  test("an answer to another question is refused", () => {
    const session = fireShieldBattle();
    const hit = requireResolvedState(
      attackerSwings(session, castFireShield(session, "fire")).result,
    );
    const { subject, initialHoles } = requireRetaliationAct(hit);
    const [roll] = initialHoles;
    if (roll === undefined) throw new Error("Expected the damage roll.");
    const fill = twoDiceFill(roll, 1);
    for (const fills of [[fill, fill], [damageRollFill(roll, 1)]]) {
      expect(
        resolveBattleSubject({ state: hit, subject, fills }),
      ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    }
  });

  test.each([
    { why: "a ranged hit", swing: { attackName: "Shortbow" } },
    { why: "a miss", swing: { total: 2 } },
    { why: "a hit on another creature", swing: { targetId: otherId } },
  ] satisfies readonly { why: string; swing: Swing }[])(
    "$why gets no damage back",
    ({ swing }) => {
      const session = fireShieldBattle();
      const state = castFireShield(session, "fire");
      expectNoRetaliation(
        requireResolvedState(attackerSwings(session, state, swing).result),
      );
    },
  );

  test("a hit that drops the shield's owner still gets the damage back", () => {
    const session = fireShieldBattle({ battle: { casterHp: 1 } });
    const state = castFireShield(session, "fire");
    const hit = requireResolvedState(attackerSwings(session, state).result);
    expect(hp(hit, casterId)).toBe(0);
    expect(hp(requireResolvedState(retaliate(hit).result), attackerId)).toBe(
      hp(state, attackerId) - 2,
    );
  });

  test("an attacker the damage kills loses its turn", () => {
    const session = fireShieldBattle();
    const hit = requireResolvedState(
      attackerSwings(session, castFireShield(session, "fire")).result,
    );
    const { result } = retaliate(hit, 8);
    const after = requireResolvedState(result);
    expect(hp(after, attackerId)).toBe(0);
    expectNoRetaliation(after);
    expect(currentActorId(after)).toBe(otherId);
  });

  test("the attacker's Resistance halves the damage", () => {
    const session = fireShieldBattle();
    const cast = castFireShield(session, "fire");
    const attacker = requireCombatant(cast, attackerId);
    const resistance = requireCombatant(cast, casterId).activeEffects.find(
      (effect) => effect.kind === "damageResistance",
    );
    if (resistance?.kind !== "damageResistance")
      throw new Error("Expected the shield's Resistance.");
    const state: BattleState = {
      ...cast,
      combatants: new Map(cast.combatants).set(attackerId, {
        ...attacker,
        activeEffects: [{ ...resistance, damageType: "fire" }],
      }),
    };
    const hit = requireResolvedState(attackerSwings(session, state).result);
    expect(hp(requireResolvedState(retaliate(hit, 3).result), attackerId)).toBe(
      hp(state, attackerId) - 3,
    );
  });

  test("the attacker makes a Concentration save against the damage", () => {
    const session = fireShieldBattle();
    const cast = castFireShield(session, "fire");
    const attacker = requireCombatant(cast, attackerId);
    const state: BattleState = {
      ...cast,
      combatants: new Map(cast.combatants).set(attackerId, {
        ...attacker,
        concentration: {
          sourceProcedureRef: battleProcedureExecutionRefForTest("held"),
          effectKind: "spellEffect",
        },
      }),
    };
    const hit = requireResolvedState(attackerSwings(session, state).result);
    const { result, asked } = retaliate(hit, 1, (hole) =>
      hole.kind === "concentrationSavingThrow"
        ? concentrationSavingThrowFill(hole, false)
        : undefined,
    );
    expect(asked.map(({ kind }) => kind)).toEqual([
      "rolledDice",
      "concentrationSavingThrow",
    ]);
    expect(
      requireCombatant(requireResolvedState(result), attackerId).concentration,
    ).toBeNull();
  });

  /** The mover's move, with the attacker's Opportunity Attack hitting it. */
  function resolveHitOnMove(
    state: BattleState,
    subject: BattleSubject,
    answer: Answer,
  ) {
    const awaiting = resolveAnswering(state, subject, answer).result;
    if (awaiting.tag !== "needsHoles")
      throw new Error("Expected movement to offer an Opportunity Attack.");
    const pending = battleFrontierInterruptDecisionForState(awaiting.state);
    const choice = pending?.choices.find(
      (candidate) => candidate.kind === "nestedProcedure",
    );
    if (pending === null || choice?.kind !== "nestedProcedure")
      throw new Error("Expected the Opportunity Attack.");
    const started = resolveBattleInterrupt({
      state: awaiting.state,
      fill: interruptDecisionFill(pending.decisionHole, {
        kind: "resolve",
        responderId: attackerId,
        choice: opportunityAttackProcedureSelectionForTest(choice),
      }),
    });
    if (started.tag !== "needsHoles")
      throw new Error("Expected the Opportunity Attack's roll.");
    const roll = requireResultHole(started, "attackRoll");
    const fills: BattleFill[] = [rollFill(roll)];
    const hit = resolveBattleSubject({
      state: started.state,
      subject: choice.subject,
      fills,
    });
    fills.push(damageRollFill(requireResultHole(hit, "rolledDice"), 1));
    return resolveBattleSubject({
      state: started.state,
      subject: choice.subject,
      fills,
    });
  }

  test("an Opportunity Attack's hit gets the damage back once the move is over", () => {
    const session = fireShieldBattle();
    const cast = castFireShield(session, "fire");
    const scimitar = statBlockAttackAct(
      battleRuntimeSessionForTest({
        ...session,
        state: turnOf(cast, attackerId),
      }),
      attackerId,
      "Scimitar",
    ).subject;
    // The other creatures' turns pass, so the attacker has its Reaction.
    const state = turnOf(turnOf(cast, attackerId), casterId);
    const moveSubject = {
      tag: "runtimeCommand",
      actorId: casterId,
      command: "move",
    } as const;
    const hit = requireResolvedState(
      resolveHitOnMove(state, moveSubject, (hole) =>
        hole.kind === "movement"
          ? movementFill(hole, {
              distanceFeet: 5,
              provokedOpportunityAttacks: [
                {
                  reactorId: attackerId,
                  distanceFeet: movementFeet(5),
                  ...attackExecutionSelectionForSubjectForTest(scimitar),
                },
              ],
            })
          : undefined,
      ),
    );
    expect(requireRetaliationAct(hit).subject).toMatchObject({
      actorId: casterId,
      targetId: attackerId,
      retaliatorId: casterId,
    });
    const after = requireResolvedState(retaliate(hit).result);
    expect(hp(after, attackerId)).toBe(hp(state, attackerId) - 2);
    expect(currentActorId(after)).toBe(casterId);
    expectNoRetaliation(after);
  });

  test("an Opportunity Attack during a feature's move gets the damage back once the move's own damage is rolled", () => {
    const rage = rageResource();
    const session = fireShieldBattle({
      battle: {
        casterClassLevels: [{ className: "druid", level: 3 }],
        preparedSpells: [spellRecord(spikeGrowthUnitId)],
        spellSlots: [{ spellLevel: 2, count: 1 }],
        targetClassLevels: [{ className: "barbarian", level: 7 }],
        targetHp: 60,
        targetMaxHp: 60,
        targetResources: [rage],
        targetUnitRefs: [
          "barbarian_fast_movement",
          "barbarian_feral_instinct",
          "barbarian_instinctive_pounce",
        ].map((id) => supportedBattleUnitRef(unitLibrary.requireUnit(id))),
      },
    });
    const cast = spellAct({
      session: battleRuntimeSessionForTest(session),
      spellId: spikeGrowthUnitId,
      slotLevel: 2,
    });
    const grown = requireResolvedState(
      resolveBattleSubject({
        state: session.state,
        subject: cast.subject,
        fills: [
          spikeGrowthAreaFill(
            requireHole(cast.initialHoles, "spellAreaChoice"),
          ),
        ],
      }),
    );
    const hazard = requireCombatant(grown, casterId).activeEffects.find(
      (effect) => effect.kind === "areaMovementDistanceDamage",
    );
    if (hazard === undefined) throw new Error("Expected Spike Growth.");
    const { subject: scimitar } = statBlockAttackAct(
      battleRuntimeSessionForTest({
        ...session,
        state: turnOf(grown, attackerId),
      }),
      attackerId,
      "Scimitar",
    );
    const shielded = shieldedBy(
      battleRuntimeSessionForTest({ ...session, state: grown }),
      otherId,
    );
    const state = turnOf(shielded, otherId);
    const rageSubject = {
      tag: "unitFeature" as const,
      actorId: otherId,
      procedureRef: requireCharacterUnitProcedureRefForTest(
        session,
        otherId,
        "barbarian_rage",
      ),
    };
    const moving = resolveHitOnMove(state, rageSubject, (hole) => {
      if (hole.kind === "unitFeatureDecision")
        return unitFeatureDecisionFill(hole, "use");
      return hole.kind === "movement"
        ? movementFill(hole, {
            path: testMovementPath({
              distanceFeet: 5,
              difficultTerrain: "areaDifficultTerrain",
            }),
            provokedOpportunityAttacks: [
              {
                reactorId: attackerId,
                distanceFeet: movementFeet(5),
                ...attackExecutionSelectionForSubjectForTest(scimitar),
              },
            ],
            areaDifficultTerrain: {
              kind: "areaDifficultTerrain",
              sources: [
                {
                  kind: "areaMovementDistanceDamage",
                  effectRef: hazard.effectRef,
                  areaId: hazard.areaId,
                  sourceCombatantId: casterId,
                  sourceProcedureRef: hazard.sourceProcedureRef,
                  damageDistanceFeet: movementFeet(5),
                },
              ],
            },
          })
        : undefined;
    });
    // The move still asks for Spike Growth's damage, so the shield's waits.
    const spikes = requireResultHole(moving, "rolledDice");
    if (moving.tag !== "needsHoles")
      throw new Error("Expected Spike Growth's damage roll.");
    expect(moving.state.pendingMeleeHitRetaliatoryDamage).toHaveLength(1);
    const moved = requireResolvedState(
      resolveBattleSubject({
        state: moving.state,
        subject: rageSubject,
        fills: [damageRollFillWithGroups(spikes, [[1, 1]])],
      }),
    );
    expect(requireRetaliationAct(moved).subject).toMatchObject({
      targetId: attackerId,
      retaliatorId: otherId,
    });
    expectNoRetaliation(requireResolvedState(retaliate(moved).result));
  });

  test("a weapon's hit and its Cleave hit each get damage back, the first hit's first", () => {
    const secondId = combatantId("unit-profile-fire-shield-second-owner");
    const session = spellBattle({
      attack: admitSelectedWeaponMasteryForCharacterSeed(
        testGreataxeAttack(),
        greataxeWeaponMasterySelections(),
      ),
      casterUnitRefs: masteryCleaveUnitRefs(),
      casterWeaponMasteries: greataxeWeaponMasterySelections(),
      casterHp: 60,
      casterMaxHp: 60,
      targetHp: 60,
      targetMaxHp: 60,
      extraTargetIds: [secondId],
      extraTargetHp: 60,
      extraTargetMaxHp: 60,
    });
    const state = shieldedBy(
      battleRuntimeSessionForTest({
        ...session,
        state: shieldedBy(session, otherId),
      }),
      secondId,
    );
    const subject = characterAttackSubjectForTest(state, casterId, "Greataxe");
    const hit = requireResolvedState(
      resolveAnswering(state, subject, (hole) => {
        if (hole.kind === "attackRoll") return rollFill(hole);
        if (hole.kind === "unitFeatureDecision")
          return unitFeatureDecisionFill(hole, "use");
        if (hole.kind !== "targetChoice") return undefined;
        const execution = attackExecutionSelectionForSubjectForTest(subject);
        return hole.label.includes("Cleave")
          ? targetFill(hole, secondId, [
              attackTargetSpatialFact(casterId, secondId, execution),
              {
                kind: "cleaveSecondTargetWithin5FeetOfFirstTarget",
                attackerId: casterId,
                firstTargetId: otherId,
                secondTargetId: secondId,
              },
            ])
          : attackTargetFill(hole, casterId, otherId);
      }).result,
    );
    expect(requireRetaliationAct(hit).subject.retaliatorId).toBe(otherId);
    const between = requireResolvedState(retaliate(hit).result);
    expect(requireRetaliationAct(between).subject.retaliatorId).toBe(secondId);
    const after = requireResolvedState(retaliate(between).result);
    expect(hp(after, casterId)).toBe(56);
    expectNoRetaliation(after);
  });

  test("an attacker the first damage kills takes no second", () => {
    const session = fireShieldBattle();
    const hit = requireResolvedState(
      attackerSwings(session, castFireShield(session, "fire")).result,
    );
    const [due] = hit.interruptStack;
    if (due === undefined) throw new Error("Expected the damage due.");
    const twice: BattleState = { ...hit, interruptStack: [due, due] };
    const after = requireResolvedState(retaliate(twice, 8).result);
    expect(hp(after, attackerId)).toBe(0);
    expectNoRetaliation(after);
  });

  test.each([
    { removed: "the attacker", removedId: attackerId, stays: false },
    { removed: "the shield's owner", removedId: casterId, stays: false },
    { removed: "another creature", removedId: otherId, stays: true },
  ])(
    "removing $removed from the battle while the damage is due leaves it due: $stays",
    ({ removedId, stays }) => {
      const session = fireShieldBattle();
      const hit = requireResolvedState(
        attackerSwings(session, castFireShield(session, "fire")).result,
      );
      const after = removeBattleCombatantsRight({
        state: hit,
        combatantIds: [removedId],
      });
      if (stays) {
        expectNoRetaliation(requireResolvedState(retaliate(after).result));
      } else {
        expectNoRetaliation(after);
      }
    },
  );

  test("the battle's transactions settle the attack, then the damage, then other subjects", () => {
    const start = fireShieldBattle();
    const state = turnOf(castFireShield(start, "fire"), attackerId);
    let session = battleRuntimeSessionWithState(start, state);
    // One operation, answering each question by default.
    const settle = (subject: BattleSubject, answer: Answer) => {
      const { fills } = resolveAnswering(session.state, subject, answer);
      const result = settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: { kind: "ordinarySubject", subject, fills },
      });
      if (result.tag !== "settled") throw new Error(JSON.stringify(result));
      session = result.session;
    };
    const { subject: swing } = statBlockAttackAct(
      session,
      attackerId,
      "Scimitar",
    );
    settle(swing, (hole) =>
      hole.kind === "attackRoll"
        ? rollFill(hole)
        : hole.kind === "targetChoice"
          ? attackTargetFill(hole, attackerId, casterId)
          : undefined,
    );
    settle(requireRetaliationAct(session.state).subject, (hole) =>
      twoDiceFill(hole, 1),
    );
    expect(hp(session.state, attackerId)).toBe(hp(state, attackerId) - 2);
    settle(
      { tag: "runtimeCommand", actorId: attackerId, command: "endTurn" },
      () => undefined,
    );
    expect(currentActorId(session.state)).toBe(otherId);
  });

  test("a battle saved with the damage due resumes with it", () => {
    const session = fireShieldBattle();
    const hit = requireResolvedState(
      attackerSwings(session, castFireShield(session, "fire")).result,
    );
    const restored = Result.getOrThrow(
      restoreBattleRuntimeContinuation(
        Result.getOrThrow(
          retainBattleRuntimeContinuation(
            battleRuntimeSessionWithState(session, hit),
            null,
          ),
        ),
      ),
    );
    expect(restored.session.state).toEqual(hit);
    assertBattleSnapshotCodecRoundTripForTest(snapshotBattle(hit));
  });

  test("a second casting replaces the first, whatever its slot", () => {
    const session = fireShieldBattle();
    const first = castFireShield(session, "fire");
    const nextRound = turnOf(turnOf(first, attackerId), casterId);
    const second = castFireShield(
      battleRuntimeSessionForTest({ ...session, state: nextRound }),
      "cold",
      5,
    );
    expect(requireCombatant(second, casterId).activeEffects).toEqual([
      expect.objectContaining({
        kind: "meleeHitRetaliatoryDamage",
        damage: { expr: { dice: 2, dieSize: 8 }, damageType: "cold" },
      }),
      expect.objectContaining({
        kind: "damageResistance",
        damageType: "fire",
      }),
    ]);
  });

  test("the shield ends after 10 minutes", () => {
    let state = castFireShield(fireShieldBattle(), "fire");
    for (let tick = 1; tick < 100; tick += 1)
      state = tickBattleStateDurationEffects(state).value;
    expect(requireCombatant(state, casterId).activeEffects).toHaveLength(2);
    state = tickBattleStateDurationEffects(state).value;
    expect(requireCombatant(state, casterId).activeEffects).toEqual([]);
    expect(battleLightEmitters(state)).toEqual([]);
  });

  test("a damage type the shield doesn't have is refused", () => {
    const session = fireShieldBattle();
    const { subject } = spellAct({
      session: battleRuntimeSessionForTest(session),
      spellId: fireShieldUnitId,
      slotLevel: 4,
    });
    const hole = requireResultHole(
      resolveBattleSubject({ state: session.state, subject, fills: [] }),
      "damageTypeChoice",
    );
    expect(
      resolveBattleSubject({
        state: session.state,
        subject,
        fills: [damageTypeChoiceFill(hole, "acid")],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("a reach the attacker isn't within 5 feet of gets no damage back", () => {
    const session = fireShieldBattle({
      attackerStatBlock: statBlockWithMeleeReach(10),
    });
    const state = castFireShield(session, "fire");
    expectNoRetaliation(
      requireResolvedState(
        attackerSwings(session, state, { distanceFeet: 10 }).result,
      ),
    );
    requireRetaliationAct(
      requireResolvedState(
        attackerSwings(session, state, { distanceFeet: 5 }).result,
      ),
    );
  });

  test("Elemental Affinity adds its modifier to the damage once", () => {
    const session = fireShieldBattle({
      battle: {
        casterClassLevels: ELEMENTAL_AFFINITY_CLASS_LEVELS,
        casterSpellcastingSourceClassName: "sorcerer",
        casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
        casterUnitRefs: [elementalAffinityUnitRef("fire")],
      },
    });
    const state = castFireShield(session, "fire");
    const hit = requireResolvedState(attackerSwings(session, state).result);
    const { subject, initialHoles } = requireRetaliationAct(hit);
    const [hole] = initialHoles;
    if (hole?.kind !== "rolledDice" || !("meleeHitRetaliatoryDamage" in hole))
      throw new Error("Expected the shield's damage roll.");
    const [option, ...others] = hole.spellDamageRollAbilityModifiers ?? [];
    if (option === undefined) throw new Error("Expected the Fire modifier.");
    expect(others).toEqual([]);
    const chosen = {
      procedureRef: option.procedureRef,
      groupIndex: option.groupIndex,
    };
    const roll: RolledDiceFill = {
      ...damageRollFillWithGroups(hole, [[1, 1]]),
      spellDamageRollAbilityModifiers: [chosen],
    };
    const after = requireResolvedState(
      resolveBattleSubject({ state: hit, subject, fills: [roll] }),
    );
    expect(hp(after, attackerId)).toBe(hp(state, attackerId) - 5);
    expect(
      resolveBattleSubject({
        state: hit,
        subject,
        fills: [{ ...roll, spellDamageRollAbilityModifiers: [chosen, chosen] }],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    // The spell has taken its modifier, so its next roll offers none.
    const secondHit = requireResolvedState(
      attackerSwings(session, turnOf(turnOf(after, casterId), attackerId))
        .result,
    );
    expect(requireRetaliationAct(secondHit).initialHoles).toEqual([
      expect.not.objectContaining({
        spellDamageRollAbilityModifiers: expect.anything(),
      }),
    ]);
  });

  test.each([
    { duplicateRoll: [1, 2, 3], struck: false },
    { duplicateRoll: [1, 2, 2], struck: true },
  ])(
    "with Mirror Image a hit deals damage back only if it strikes the caster ($struck)",
    ({ duplicateRoll, struck }) => {
      const session = fireShieldBattle({
        battle: {
          preparedSpells: [
            spellRecord(fireShieldUnitId),
            spellRecord(mirrorImageUnitId),
          ],
          spellSlots: [
            { spellLevel: 2, count: 1 },
            { spellLevel: 4, count: 1 },
          ],
        },
      });
      const shielded = turnOf(
        turnOf(castFireShield(session, "fire"), attackerId),
        casterId,
      );
      const { subject } = spellAct({
        session: battleRuntimeSessionForTest({ ...session, state: shielded }),
        spellId: mirrorImageUnitId,
        slotLevel: 2,
      });
      const state = requireResolvedState(
        resolveAnswering(shielded, subject).result,
      );
      const hit = requireResolvedState(
        attackerSwings(session, state, {
          answer: (hole) =>
            "duplicateHitInterceptionRoll" in hole
              ? damageRollFillWithGroups(hole, [duplicateRoll])
              : undefined,
        }).result,
      );
      if (struck) requireRetaliationAct(hit);
      else expectNoRetaliation(hit);
    },
  );

  describe("a Reaction to the hit", () => {
    // The caster also has Shield prepared, with a slot for it.
    function awaitingShield() {
      const session = fireShieldBattle({
        battle: {
          preparedSpells: [
            spellRecord(fireShieldUnitId),
            spellRecord(shieldUnitId),
          ],
          spellSlots: [
            { spellLevel: 1, count: 1 },
            { spellLevel: 4, count: 1 },
          ],
        },
      });
      const state = castFireShield(session, "fire");
      return (total: number) => {
        const { result } = attackerSwings(session, state, { total });
        if (result.tag !== "needsHoles")
          throw new Error("Expected Shield's window.");
        const pending = battleFrontierInterruptDecisionForState(result.state);
        const choice = pending?.choices.find(
          (candidate) => candidate.kind === "nestedProcedure",
        );
        if (
          pending === null ||
          choice?.kind !== "nestedProcedure" ||
          choice.subject.command !== "castTriggeredReactionSpell"
        )
          throw new Error("Expected Shield.");
        const { procedureRef } = choice.subject;
        return (cast: boolean) =>
          requireResolvedState(
            finishedAfter(
              resolveBattleInterrupt({
                state: result.state,
                fill: interruptDecisionFill(
                  pending.decisionHole,
                  cast
                    ? {
                        kind: "resolve",
                        responderId: casterId,
                        choice: {
                          kind: "castTriggeredReactionSpell",
                          procedureRef,
                          fills: [],
                        },
                      }
                    : { kind: "decline", responderId: casterId },
                ),
              }),
            ),
          );
      };
    }

    /** The rest of the attack, each question answered by default. */
    function finishedAfter(
      result: BattleResolutionResult,
    ): BattleResolutionResult {
      if (result.tag !== "needsHoles") return result;
      if (result.frontier.kind !== "holes")
        throw new Error("Expected the attack's own questions.");
      return resolveAnswering(result.state, result.frontier.replaySubject)
        .result;
    }

    test("that the hit survives leaves one roll of damage back", () => {
      const swing = awaitingShield();
      for (const cast of [true, false]) {
        const hit = swing(30)(cast);
        expect(hit.interruptStack).toHaveLength(1);
        expectNoRetaliation(requireResolvedState(retaliate(hit).result));
      }
    });

    test("that turns the hit into a miss leaves none", () => {
      expectNoRetaliation(awaitingShield()(12)(true));
    });
  });

  test.each([
    { removed: "the attacker", removedId: attackerId, stays: false },
    { removed: "another creature", removedId: otherId, stays: true },
  ])(
    "removing $removed during a Reaction to the hit's damage leaves the shield's damage due: $stays",
    ({ removedId, stays }) => {
      const session = fireShieldBattle({
        battle: {
          casterHp: 60,
          casterMaxHp: 60,
          preparedSpells: [
            spellRecord(fireShieldUnitId),
            spellRecord("hellish_rebuke"),
          ],
          spellSlots: [
            { spellLevel: 1, count: 1 },
            { spellLevel: 4, count: 1 },
          ],
        },
      });
      const state = turnOf(castFireShield(session, "fire"), attackerId);
      const rebuke = requireRebukeProcedureRef(state, casterId);
      const { subject } = statBlockAttackAct(
        battleRuntimeSessionForTest({ ...session, state }),
        attackerId,
        "Scimitar",
      );
      const { result } = resolveAnswering(state, subject, (hole) =>
        hole.kind === "attackRoll"
          ? rollFill(hole)
          : hole.kind === "targetChoice"
            ? attackTargetFill(hole, attackerId, casterId, [
                {
                  kind: "damageSourceWithinReactionRange",
                  reactorId: casterId,
                  damageSourceId: attackerId,
                  sourceProcedureRef: rebuke,
                  rangeFeet: movementFeet(60),
                  reactorCanSeeSource: true,
                },
              ])
            : undefined,
      );
      if (result.tag !== "needsHoles")
        throw new Error("Expected Hellish Rebuke's window.");
      expect(result.state.pendingMeleeHitRetaliatoryDamage).toHaveLength(1);
      const after = removeBattleCombatantsRight({
        state: result.state,
        combatantIds: [removedId],
      });
      if (stays) requireRetaliationAct(after);
      else expectNoRetaliation(after);
      requireResolvedState(
        endTurn({
          state: stays ? requireResolvedState(retaliate(after).result) : after,
          actorId: currentActorId(after),
        }),
      );
    },
  );

  test("the creature that hit can answer the damage with Hellish Rebuke", () => {
    const session = spellBattle({
      preparedSpells: [spellRecord(fireShieldUnitId)],
      spellSlots: [{ spellLevel: 4, count: 1 }],
      casterHp: 60,
      casterMaxHp: 60,
      targetPreparedSpells: [spellRecord("hellish_rebuke")],
    });
    const state = turnOf(castFireShield(session, "fire"), otherId);
    const subject = characterAttackSubjectForTest(
      state,
      otherId,
      "Unarmed Strike",
    );
    const rebuke = requireRebukeProcedureRef(state, otherId);
    const hit = requireResolvedState(
      resolveAnswering(state, subject, (hole) =>
        hole.kind === "attackRoll"
          ? rollFill(hole)
          : hole.kind === "targetChoice"
            ? attackTargetFill(hole, otherId, casterId, [
                {
                  kind: "damageSourceWithinReactionRange",
                  reactorId: otherId,
                  damageSourceId: casterId,
                  sourceProcedureRef: rebuke,
                  rangeFeet: movementFeet(60),
                  reactorCanSeeSource: true,
                },
              ])
            : undefined,
      ).result,
    );
    const { result } = retaliate(hit);
    if (result.tag !== "needsHoles")
      throw new Error("Expected Hellish Rebuke's window.");
    expect(battleFrontierInterruptDecisionForState(result.state)).toMatchObject(
      { trigger: "afterDamage" },
    );
  });

  // classes.md:365 (Retaliation): "When you take damage from a creature that is
  // within 5 feet of you". The shield's owner deals the damage, and the attack
  // that brought it already reported how far away it is.
  test("the creature that hit can answer the damage with Retaliation", () => {
    const session = spellBattle({
      preparedSpells: [spellRecord(fireShieldUnitId)],
      spellSlots: [{ spellLevel: 4, count: 1 }],
      casterHp: 60,
      casterMaxHp: 60,
      targetHp: 60,
      targetMaxHp: 60,
      targetClassLevels: [{ className: "barbarian", level: 10 }],
      targetUnitFeatures: [
        characterBattleFeatureInitForTest(
          unitLibrary.requireUnit("barbarian_retaliation"),
          [{ className: "barbarian", level: classLevel(10) }],
        ),
      ],
      targetUnitRefs: [
        supportedBattleUnitRef(
          unitLibrary.requireUnit("barbarian_retaliation"),
        ),
      ],
    });
    const state = turnOf(castFireShield(session, "fire"), otherId);
    const subject = characterAttackSubjectForTest(
      state,
      otherId,
      "Unarmed Strike",
    );
    const hit = requireResolvedState(
      resolveAnswering(state, subject, (hole) =>
        hole.kind === "attackRoll"
          ? rollFill(hole)
          : hole.kind === "targetChoice"
            ? attackTargetFill(hole, otherId, casterId, [])
            : undefined,
      ).result,
    );
    const { result } = retaliate(hit);
    if (result.tag !== "needsHoles")
      throw new Error("Expected Retaliation's window.");
    expect(battleFrontierInterruptDecisionForState(result.state)).toMatchObject(
      {
        trigger: "afterDamage",
        choices: expect.arrayContaining([
          expect.objectContaining({
            subject: expect.objectContaining({
              command: "retaliationAttack",
              reactorId: otherId,
              targetId: casterId,
            }),
          }),
        ]),
      },
    );
  });

  test.each(unsupportedMechanics())(
    "is not admitted with $variant",
    ({ mechanics }) => {
      expect(spellBattleSupport(mechanics)).toMatchObject({ tag: "rejected" });
    },
  );

  describe("a spell's hit", () => {
    // The caster attacks a creature whose shield is up.
    function spellHits(input: {
      readonly spellId: "chill_touch" | "fire_bolt";
      readonly distanceFeet?: number;
    }): BattleState {
      const session = spellBattle({
        cantrips: [spellRecord(input.spellId)],
        targetHp: 60,
        targetMaxHp: 60,
      });
      const state = shieldedBy(session, otherId);
      const { subject } = spellAct({
        session: battleRuntimeSessionForTest({ ...session, state }),
        spellId: input.spellId,
      });
      const { distanceFeet } = input;
      return requireResolvedState(
        resolveAnswering(state, subject, (hole) => {
          if (hole.kind === "attackRoll") return rollFill(hole);
          if (hole.kind !== "targetChoice") return undefined;
          const fill = targetFill(hole, otherId);
          return distanceFeet === undefined
            ? fill
            : {
                ...fill,
                spatialFacts: (fill.spatialFacts ?? []).map((fact) =>
                  fact.kind === "spellTarget"
                    ? { ...fact, distanceFeet: movementFeet(distanceFeet) }
                    : fact,
                ),
              };
        }).result,
      );
    }

    function distanceFill(hole: BattleHole, distanceFeet: number): BattleFill {
      if (
        hole.kind !== "targetSpatialFacts" ||
        !("meleeAttackerDistanceRequest" in hole)
      )
        throw new Error("Expected the attacker's distance to be asked.");
      return {
        kind: "targetSpatialFacts",
        holeId: hole.holeId,
        spatialFacts: [
          {
            ...hole.meleeAttackerDistanceRequest,
            distanceFeet: movementFeet(distanceFeet),
          },
        ],
      };
    }

    test("is no melee hit when the spell attack is a ranged one", () => {
      expectNoRetaliation(spellHits({ spellId: "fire_bolt" }));
    });

    test.each([
      { distanceFeet: 5, dealt: 2 },
      { distanceFeet: 10, dealt: 0 },
    ])(
      "asks how far the caster is when the hit doesn't say: at $distanceFeet feet it takes $dealt",
      ({ distanceFeet, dealt }) => {
        const hit = spellHits({ spellId: "chill_touch" });
        const { subject, initialHoles } = requireRetaliationAct(hit);
        expect(initialHoles).toEqual([
          expect.objectContaining({
            kind: "targetSpatialFacts",
            meleeAttackerDistanceRequest: {
              kind: "meleeAttackerDistance",
              attackerId: casterId,
              targetId: otherId,
            },
          }),
        ]);
        const { result } = retaliate(hit, 1, (hole) =>
          hole.kind === "targetSpatialFacts"
            ? distanceFill(hole, distanceFeet)
            : undefined,
        );
        const after = requireResolvedState(result);
        expect(hp(after, casterId)).toBe(hp(hit, casterId) - dealt);
        expectNoRetaliation(after);
        const [hole] = initialHoles;
        if (hole === undefined) throw new Error("Expected the distance.");
        const fill = distanceFill(hole, distanceFeet);
        expect(
          resolveBattleSubject({
            state: hit,
            subject,
            fills: [{ ...fill, spatialFacts: [] } as BattleFill],
          }),
        ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
      },
    );

    test("uses the distance the hit states", () => {
      expectNoRetaliation(
        spellHits({ spellId: "chill_touch", distanceFeet: 10 }),
      );
      const near = spellHits({ spellId: "chill_touch", distanceFeet: 5 });
      expect(requireRetaliationAct(near).initialHoles).toEqual([
        expect.objectContaining({ kind: "rolledDice" }),
      ]);
    });

    test("from Spiritual Weapon deals the damage to its caster, if within 5 feet", () => {
      const session = spellBattle({
        preparedSpells: [spellRecord(spiritualWeaponUnitId)],
        spellSlots: [{ spellLevel: 2, count: 1 }],
        targetHp: 60,
        targetMaxHp: 60,
      });
      const state = shieldedBy(session, otherId);
      const positionId = battleTablePositionId("spiritual-weapon-force");
      const { subject } = bonusSpellAct({
        session: battleRuntimeSessionForTest({ ...session, state }),
        spellId: spiritualWeaponUnitId,
        slotLevel: 2,
      });
      const hit = requireResolvedState(
        resolveAnswering(state, subject, (hole) =>
          hole.kind === "spatialMeleeSpellAttackProxyPosition"
            ? spatialMeleeSpellAttackProxyPositionFill({ hole, positionId })
            : hole.kind === "targetChoice"
              ? spatialMeleeSpellAttackProxyTargetFill(
                  hole,
                  spiritualWeaponUnitId,
                  casterId,
                  otherId,
                  positionId,
                )
              : hole.kind === "attackRoll"
                ? rollFill(hole)
                : undefined,
        ).result,
      );
      expect(hp(hit, otherId)).toBeLessThan(60);
      const { result } = retaliate(hit, 1, (hole) =>
        hole.kind === "targetSpatialFacts" ? distanceFill(hole, 5) : undefined,
      );
      expect(hp(requireResolvedState(result), casterId)).toBe(
        hp(hit, casterId) - 2,
      );
    });
  });
});
