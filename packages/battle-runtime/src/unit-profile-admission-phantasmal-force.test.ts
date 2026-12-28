// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L2-PHANTASMAL-FORCE phantasmal_force
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-phantasm
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.PHANTASM
// RAW: .references/srd-5.2.1/spells.md, "Phantasmal Force", and "Combining
// Spell Effects": castings of one spell don't combine, the most recent applies.
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  ELAPSED_TIME_TICKS_PER_MINUTE,
  elapsedTimeTicks,
} from "@dnd/shared-algebras/elapsed-time-algebra";
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { resourceCount } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import type { PhantasmActiveEffect } from "./active-effect/types.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import {
  CAREFUL_METAMAGIC_EFFECT_KIND,
  HEIGHTENED_METAMAGIC_EFFECT_KIND,
  QUICKENED_METAMAGIC_EFFECT_KIND,
} from "./battle-reducer/metamagic.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  abilityCheckFill,
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest,
  battleStateWithAllocatedEffectForTest,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  requireResolved,
} from "./battle-runtime.test-support.ts";
import { battleAreaId, combatantId, type CombatantId } from "./identity.ts";
import {
  battleFrontierInterruptDecisionForState,
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
  type BattleRuntimeSession,
  type BattleState,
} from "./index.ts";
import type { BattleTargetSpatialFact } from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import {
  spellCasterId,
  spellTargetId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  interruptDecisionFill,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  counterspellSeesCasterFact,
  counterspellTargetSpellcasting,
  endCasterTurnAndReadyTargetRayOfFrost,
  spellBattle,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  discoverBattleActCandidates,
  discoverBattleActs,
  endTurn,
  movementFeet,
  resolveBattleInterrupt,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

const phantasmalForceUnitId = "phantasmal_force";
const bystanderId = combatantId("unit-profile-phantasmal-force-bystander");

type BattleInput = Partial<Parameters<typeof spellBattle>[0]>;
type DealSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "dealPhantasmDamage";
  }
>;
type StudySubject = Extract<
  BattleSubject,
  { readonly tag: "action"; readonly action: "studyPhantasm" }
>;

function phantasmBattle(input: BattleInput = {}): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(phantasmalForceUnitId)],
    spellSlots: [{ spellLevel: 2, count: 3 }],
    casterHp: 40,
    casterMaxHp: 40,
    targetHp: 40,
    targetMaxHp: 40,
    ...input,
  });
}

type CastAct = {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "actionSpell" | "bonusActionSpell" }
  >;
  readonly initialHoles: readonly BattleHole[];
};

/** One casting, asked a step at a time. */
function casting(
  session: BattleRuntimeSession,
  act: CastAct = spellAct({
    session,
    spellId: phantasmalForceUnitId,
    slotLevel: 2,
  }),
) {
  const target = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    phantasmalForceUnitId,
    spellCasterId,
    spellTargetId,
  );
  const resolve = (...fills: readonly BattleFill[]) =>
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [target, ...fills],
    });
  const saveHole = requireResultHole(resolve(), "savingThrowOutcome");
  const save = (succeeded: boolean) =>
    savingThrowOutcomeFill(saveHole, [
      { targetId: spellTargetId, succeeded, withoutRoll: true },
    ]);
  return { act, resolve, saveHole, save };
}

/** Casts the spell on the target, which fails its save. */
function castOnTarget(session = phantasmBattle()): BattleState {
  const cast = casting(session);
  return requireResolved(cast.resolve(cast.save(false))).state;
}

function targetPhantasms(state: BattleState) {
  return requireCombatant(state, spellTargetId).activeEffects.filter(
    (effect) => effect.kind === "phantasm",
  );
}

function requirePhantasm(state: BattleState) {
  const [phantasm] = targetPhantasms(state);
  if (phantasm === undefined) throw new Error("Expected a phantasm.");
  return phantasm;
}

function afterTurnOf(state: BattleState, actorId: CombatantId): BattleState {
  return requireResolved(endTurn({ state, actorId })).state;
}

function studyActs(state: BattleState) {
  return discoverBattleActCandidates(state).flatMap(
    ({ subject, initialHoles }) =>
      subject.tag === "action" && subject.action === "studyPhantasm"
        ? [{ subject, initialHoles }]
        : [],
  );
}

function damageActs(state: BattleState) {
  return discoverBattleActCandidates(state).flatMap(
    ({ subject, initialHoles }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "dealPhantasmDamage"
        ? [{ subject, initialHoles }]
        : [],
  );
}

function only<Item>(items: readonly Item[]): Item {
  const [item, ...others] = items;
  if (item === undefined || others.length > 0)
    throw new Error(`Expected one item, got ${items.length}.`);
  return item;
}

function study(state: BattleState, subject: StudySubject, total: number) {
  const hole = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "abilityCheck",
  );
  return resolveBattleSubject({
    state,
    subject,
    fills: [abilityCheckFill(hole, total)],
  });
}

function reachHoleOf(state: BattleState, subject: DealSubject) {
  const hole = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetSpatialFacts",
  );
  if (!("phantasmReachRequest" in hole))
    throw new Error("Expected the question of the phantasm's reach.");
  return hole;
}

function reachFill(
  hole: ReturnType<typeof reachHoleOf>,
  answer: { readonly dangerous?: boolean; readonly distanceFeet?: number } = {},
  reactionFacts: readonly BattleTargetSpatialFact[] = [],
): BattleFill {
  return {
    kind: "targetSpatialFacts",
    holeId: hole.holeId,
    spatialFacts: [
      {
        ...hole.phantasmReachRequest,
        dangerous: answer.dangerous ?? true,
        distanceFeet: movementFeet(answer.distanceFeet ?? 0),
      },
      ...reactionFacts,
    ],
  };
}

/** The phantasm's damage, with these results on its two dice. */
function dealDamage(
  state: BattleState,
  dice: readonly [number, number] = [3, 4],
  answers: {
    readonly reactionFacts?: readonly BattleTargetSpatialFact[];
    readonly more?: (hole: BattleHole) => BattleFill;
  } = {},
): BattleResolutionResult {
  const { subject } = only(damageActs(state));
  const reach = reachFill(
    reachHoleOf(state, subject),
    {},
    answers.reactionFacts,
  );
  const roll = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [reach] }),
    "rolledDice",
  );
  const fills = [reach, damageRollFillWithGroups(roll, [dice])];
  const result = resolveBattleSubject({ state, subject, fills });
  if (answers.more === undefined || result.tag !== "needsHoles") return result;
  if (result.frontier.kind !== "holes") return result;
  return resolveBattleSubject({
    state,
    subject,
    fills: [...fills, ...result.frontier.holes.map(answers.more)],
  });
}

function slotsExpended(state: BattleState): number {
  const { origin } = requireCombatant(state, spellCasterId);
  if (origin.kind !== "character" || origin.spellcasting === undefined)
    throw new Error("Expected a character spellcaster.");
  return origin.spellcasting.spellSlots.reduce(
    (total, { expended }) => total + expended,
    0,
  );
}

const STALE = { tag: "invalid", reason: "staleSubject" };
const REFUSED = { tag: "invalid", reason: "invalidFill" };

describe("casting Phantasmal Force", () => {
  test("asks for a creature the caster can see, then for its Intelligence save", () => {
    const cast = casting(phantasmBattle());
    expect(
      cast.act.initialHoles.map((hole) =>
        hole.kind === "targetChoice"
          ? hole.spellTargetSpatialFactRequest
          : null,
      ),
    ).toEqual([
      expect.objectContaining({
        casterId: spellCasterId,
        rangeFeet: 60,
        visibility: "requiresSight",
      }),
    ]);
    expect(cast.saveHole).toMatchObject({
      ability: "int",
      dc: { kind: "fixed", dc: 13 },
    });
  });

  test.each([
    { distanceFeet: 60, inRange: true },
    { distanceFeet: 61, inRange: false },
  ])(
    "a target $distanceFeet feet away is in range: $inRange",
    ({ distanceFeet, inRange }) => {
      const session = phantasmBattle();
      const { act } = casting(session);
      const target = spellTargetFill(
        requireHole(act.initialHoles, "targetChoice"),
        phantasmalForceUnitId,
        spellCasterId,
        spellTargetId,
      );
      const result = resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          {
            ...target,
            spatialFacts: (target.spatialFacts ?? []).map((fact) =>
              fact.kind === "spellTarget"
                ? { ...fact, distanceFeet: movementFeet(distanceFeet) }
                : fact,
            ),
          },
        ],
      });
      expect(result.tag).toBe(inRange ? "needsHoles" : "invalid");
    },
  );

  test("a target that fails its save has the phantasm while the caster concentrates", () => {
    const session = phantasmBattle();
    const cast = casting(session);
    const { state } = requireResolved(cast.resolve(cast.save(false)));
    expect(targetPhantasms(state)).toEqual([
      {
        kind: "phantasm",
        effectRef: requirePhantasm(state).effectRef,
        sourceCombatantId: spellCasterId,
        sourceProcedureRef: cast.act.subject.procedureRef,
        spellCombiningKey: phantasmalForceUnitId,
        disbeliefCheck: { ability: "int", skill: "investigation" },
        damage: { expr: { dice: 2, dieSize: 8 }, damageType: "psychic" },
        damageWithinFeet: 5,
        sourceSpellLevel: 2,
        castOn: { actorId: spellCasterId, round: 1 },
        lastDamagedOn: null,
        expiresAt: {
          kind: "concentration",
          combatantId: spellCasterId,
          durationTicks: elapsedTimeTicks(ELAPSED_TIME_TICKS_PER_MINUTE),
        },
      },
    ]);
    expect(requireCombatant(state, spellCasterId).concentration).toEqual({
      effectKind: "spellEffect",
      sourceProcedureRef: cast.act.subject.procedureRef,
    });
    expect(slotsExpended(state)).toBe(1);
  });

  test("a target that saves has no phantasm, and the slot is spent", () => {
    const cast = casting(phantasmBattle());
    const { state } = requireResolved(cast.resolve(cast.save(true)));
    expect(targetPhantasms(state)).toEqual([]);
    expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
    expect(slotsExpended(state)).toBe(1);
    expect(damageActs(state)).toEqual([]);
  });

  test("refuses a save of another creature and an answer to another question", () => {
    const session = phantasmBattle({ extraTargetIds: [bystanderId] });
    const cast = casting(session);
    expect(
      cast.resolve(
        savingThrowOutcomeFill(cast.saveHole, [
          { targetId: bystanderId, succeeded: false, withoutRoll: true },
        ]),
      ),
    ).toMatchObject(REFUSED);
    const state = castOnTarget();
    const { subject } = only(damageActs(state));
    expect(cast.resolve(reachFill(reachHoleOf(state, subject)))).toMatchObject(
      REFUSED,
    );
  });

  test("the phantasm ends after a minute", () => {
    let state = castOnTarget();
    const perceivedAfterRound: boolean[] = [];
    for (let round = 1; round <= 10; round += 1) {
      state = afterTurnOf(state, spellCasterId);
      state = afterTurnOf(state, spellTargetId);
      perceivedAfterRound.push(targetPhantasms(state).length > 0);
    }
    expect(perceivedAfterRound).toEqual([...Array(9).fill(true), false]);
    expect(requireCombatant(state, spellCasterId).concentration).toBeNull();
  });

  describe("with Metamagic", () => {
    /** The spell cast with the one Metamagic option its caster knows. */
    function metamagicCasting(
      effectKind:
        | typeof CAREFUL_METAMAGIC_EFFECT_KIND
        | typeof HEIGHTENED_METAMAGIC_EFFECT_KIND
        | typeof QUICKENED_METAMAGIC_EFFECT_KIND,
    ) {
      const session = phantasmBattle({
        casterClassLevels: [{ className: "sorcerer", level: 7 }],
        casterResources: [
          {
            unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
            pointsRemaining: resourceCount(4),
          },
        ],
        casterMetamagic: {
          sorceryPointResourceUnitId: parseSharedUnitId(
            "sorcerer_font_of_magic",
          ),
          spellUseLimit: "one_per_spell_unless_option_allows_stacking",
          knownOptions: [
            {
              effectKind,
              stackingMode: "one_per_spell",
              sorceryPointCost: resourceCount(2),
            },
          ],
        },
      });
      const act = only(
        discoverBattleActs(session).flatMap((candidate) =>
          (candidate.subject.tag === "actionSpell" ||
            candidate.subject.tag === "bonusActionSpell") &&
          candidate.subject.metamagic !== undefined &&
          battleActSpellPresentation(candidate)?.invocation.spellId ===
            phantasmalForceUnitId
            ? [{ ...candidate, subject: candidate.subject }]
            : [],
        ),
      );
      return { session, act };
    }

    test("Quickened Spell casts it with a Bonus Action", () => {
      const { session, act } = metamagicCasting(
        QUICKENED_METAMAGIC_EFFECT_KIND,
      );
      const cast = casting(session, act);
      const { state } = requireResolved(cast.resolve(cast.save(false)));
      expect(targetPhantasms(state)).toHaveLength(1);
      expect(state.currentTurnResources).toMatchObject({
        actionTakenThisTurn: false,
        currentHasBonusAction: false,
      });
    });

    test("Heightened Spell gives the target Disadvantage on the save", () => {
      const { session, act } = metamagicCasting(
        HEIGHTENED_METAMAGIC_EFFECT_KIND,
      );
      const cast = casting(session, act);
      expect(cast.saveHole.targetRollModes).toEqual([
        { targetId: spellTargetId, rollMode: "disadvantage" },
      ]);
    });

    test("Careful Spell protects another creature, not the caster itself", () => {
      const { session, act } = metamagicCasting(CAREFUL_METAMAGIC_EFFECT_KIND);
      const cast = casting(session, act);
      const rolledFailure = savingThrowOutcomeFill(cast.saveHole, [
        { targetId: spellTargetId, succeeded: false, naturalD20: 5 },
      ]);
      expect(cast.resolve(rolledFailure)).toMatchObject(REFUSED);
      const { state } = requireResolved(cast.resolve(cast.save(true)));
      expect(targetPhantasms(state)).toEqual([]);
      const onSelf = spellTargetFill(
        requireHole(act.initialHoles, "targetChoice"),
        phantasmalForceUnitId,
        spellCasterId,
        spellCasterId,
      );
      expect(
        resolveBattleSubject({
          state: session.state,
          subject: act.subject,
          fills: [onSelf],
        }),
      ).toMatchObject(REFUSED);
    });
  });

  test("asks for each Reaction once: to the casting, then to the failed save", () => {
    const readied = endCasterTurnAndReadyTargetRayOfFrost({
      session: phantasmBattle({
        targetSpellcasting: {
          ...counterspellTargetSpellcasting(),
          cantrips: [spellRecord("ray_of_frost")],
        },
      }),
      casterId: spellCasterId,
    });
    const session = battleRuntimeSessionForTest({
      ...readied,
      state: afterTurnOf(readied.state, spellTargetId),
    });
    const act = spellAct({
      session,
      spellId: phantasmalForceUnitId,
      slotLevel: 2,
    });
    const fills: BattleFill[] = [
      spellTargetFill(
        requireHole(act.initialHoles, "targetChoice"),
        phantasmalForceUnitId,
        spellCasterId,
        spellTargetId,
      ),
      {
        kind: "targetSpatialFacts",
        holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
        spatialFacts: [counterspellSeesCasterFact(session)],
      },
    ];
    const castingWindow = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills,
    });
    expect(castingWindow).toMatchObject({ frontier: { trigger: "spellCast" } });
    const awaitingSave = decline(castingWindow);
    if (awaitingSave.tag !== "needsHoles") throw new Error("Expected a save.");
    const failedSave = savingThrowOutcomeFill(
      requireResultHole(awaitingSave, "savingThrowOutcome"),
      [{ targetId: spellTargetId, succeeded: false, withoutRoll: true }],
    );
    const saveWindow = resolveBattleSubject({
      state: awaitingSave.state,
      subject: act.subject,
      fills: [...fills, failedSave],
    });
    expect(saveWindow).toMatchObject({ frontier: { trigger: "saveFailed" } });
    const { state } = requireResolved(decline(saveWindow));
    expect(targetPhantasms(state)).toHaveLength(1);
  });
});

function decline(result: BattleResolutionResult): BattleResolutionResult {
  if (result.tag !== "needsHoles") throw new Error("Expected a window.");
  const decision = battleFrontierInterruptDecisionForState(result.state);
  if (decision === null) throw new Error("Expected a Reaction decision.");
  return resolveBattleInterrupt({
    state: result.state,
    fill: interruptDecisionFill(decision.decisionHole, {
      kind: "decline",
      responderId: spellTargetId,
    }),
  });
}

describe("the target's Study action", () => {
  const targetTurn = (state = castOnTarget()) =>
    afterTurnOf(state, spellCasterId);

  test("asks for Intelligence (Investigation) against the spell save DC", () => {
    const state = targetTurn();
    expect(only(studyActs(state))).toEqual({
      subject: {
        tag: "action",
        actorId: spellTargetId,
        action: "studyPhantasm",
        effectRef: requirePhantasm(state).effectRef,
      },
      initialHoles: [
        expect.objectContaining({
          kind: "abilityCheck",
          ability: "int",
          skill: "investigation",
          dc: 13,
        }),
      ],
    });
  });

  test("a check that meets the DC ends the spell and costs the action", () => {
    const state = targetTurn();
    const studied = requireResolved(
      study(state, only(studyActs(state)).subject, 13),
    ).state;
    expect(targetPhantasms(studied)).toEqual([]);
    expect(requireCombatant(studied, spellCasterId).concentration).toBeNull();
    expect(studied.currentTurnResources.actionResources).toEqual([]);
    expect(damageActs(afterTurnOf(studied, spellTargetId))).toEqual([]);
  });

  test("a failed check costs the action and leaves the phantasm", () => {
    const state = targetTurn();
    const { subject } = only(studyActs(state));
    const studied = requireResolved(study(state, subject, 12)).state;
    expect(targetPhantasms(studied)).toHaveLength(1);
    expect(studied.currentTurnResources.actionResources).toEqual([]);
    expect(studyActs(studied)).toEqual([]);
    expect(
      resolveBattleSubject({ state: studied, subject, fills: [] }),
    ).toMatchObject(STALE);
  });

  test("is only the target's, on its own turn", () => {
    const state = castOnTarget(
      phantasmBattle({ extraTargetIds: [bystanderId] }),
    );
    expect(studyActs(state)).toEqual([]);
    const next = targetTurn(state);
    expect(studyActs(next)).toHaveLength(1);
    expect(studyActs(afterTurnOf(next, spellTargetId))).toEqual([]);
  });

  test("isn't offered to a target that can't take actions", () => {
    const state = targetTurn();
    const target = requireCombatant(state, spellTargetId);
    if (target.positiveHpUnconscious !== null)
      throw new Error("Expected a conscious target.");
    const incapacitated: BattleState = {
      ...state,
      combatants: new Map(state.combatants).set(spellTargetId, {
        ...target,
        standaloneConditions: applyCondition(
          target.standaloneConditions,
          "incapacitated",
        ),
      }),
    };
    expect(studyActs(incapacitated)).toEqual([]);
  });

  test("refuses an answer to another question and a phantasm that ended", () => {
    const state = targetTurn();
    const { subject } = only(studyActs(state));
    const hole = requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "abilityCheck",
    );
    const check = abilityCheckFill(hole, 20);
    expect(
      resolveBattleSubject({ state, subject, fills: [check, check] }),
    ).toMatchObject(REFUSED);
    const ended = requireResolved(
      resolveBattleSubject({ state, subject, fills: [check] }),
    ).state;
    expect(
      resolveBattleSubject({ state: ended, subject, fills: [] }),
    ).toMatchObject(STALE);
  });
});

describe("the phantasm's damage", () => {
  test("asks whether it is dangerous and how far it is, then for 2d8", () => {
    const state = castOnTarget();
    const { subject, initialHoles } = only(damageActs(state));
    const { sourceProcedureRef } = requirePhantasm(state);
    expect(subject).toEqual({
      tag: "runtimeCommand",
      actorId: spellCasterId,
      command: "dealPhantasmDamage",
      targetId: spellTargetId,
    });
    const reach = reachHoleOf(state, subject);
    expect(initialHoles).toEqual([reach]);
    expect(reach.phantasmReachRequest).toEqual({
      kind: "phantasmReach",
      casterId: spellCasterId,
      targetId: spellTargetId,
      sourceProcedureRef,
    });
    expect(
      requireResultHole(
        resolveBattleSubject({ state, subject, fills: [reachFill(reach)] }),
        "rolledDice",
      ),
    ).toMatchObject({
      phantasmDamage: {
        targetId: spellTargetId,
        sourceCombatantId: spellCasterId,
        sourceProcedureRef,
        damage: { expr: { dice: 2, dieSize: 8 }, damageType: "psychic" },
      },
    });
  });

  test("is dealt once on each of the caster's turns, the casting's own included, and costs nothing", () => {
    const state = castOnTarget();
    const { subject } = only(damageActs(state));
    const damaged = requireResolved(dealDamage(state, [3, 4])).state;
    expect(requireCombatant(damaged, spellTargetId).hp).toBe(33);
    expect(damaged.currentTurnResources).toEqual(state.currentTurnResources);
    expect(damageActs(damaged)).toEqual([]);
    expect(
      resolveBattleSubject({ state: damaged, subject, fills: [] }),
    ).toMatchObject(STALE);
    const targetTurn = afterTurnOf(damaged, spellCasterId);
    expect(damageActs(targetTurn)).toEqual([]);
    const nextTurn = afterTurnOf(targetTurn, spellTargetId);
    const again = requireResolved(dealDamage(nextTurn, [8, 8])).state;
    expect(requireCombatant(again, spellTargetId).hp).toBe(17);
  });

  test.each([
    { distanceFeet: 0, dangerous: true, dealt: true },
    { distanceFeet: 5, dangerous: true, dealt: true },
    { distanceFeet: 6, dangerous: true, dealt: false },
    { distanceFeet: 0, dangerous: false, dealt: false },
  ])(
    "at $distanceFeet feet from the target, dangerous $dangerous: dealt $dealt",
    ({ dealt, ...answer }) => {
      const state = castOnTarget();
      const { subject } = only(damageActs(state));
      const fill = reachFill(reachHoleOf(state, subject), answer);
      expect(
        resolveBattleSubject({ state, subject, fills: [fill] }),
      ).toMatchObject(dealt ? { tag: "needsHoles" } : REFUSED);
    },
  );

  test("refuses facts about another creature, and no fact", () => {
    const state = castOnTarget(
      phantasmBattle({ extraTargetIds: [bystanderId] }),
    );
    const { subject } = only(damageActs(state));
    const hole = reachHoleOf(state, subject);
    const about = (spatialFacts: readonly BattleTargetSpatialFact[]) =>
      resolveBattleSubject({
        state,
        subject,
        fills: [
          { kind: "targetSpatialFacts", holeId: hole.holeId, spatialFacts },
        ],
      });
    const fact = {
      ...hole.phantasmReachRequest,
      dangerous: true,
      distanceFeet: movementFeet(0),
    };
    expect(about([{ ...fact, targetId: bystanderId }])).toMatchObject(REFUSED);
    expect(about([{ ...fact, casterId: bystanderId }])).toMatchObject(REFUSED);
    expect(about([fact, fact])).toMatchObject(REFUSED);
    expect(about([])).toMatchObject(REFUSED);
  });

  test("refuses an answer to a question it doesn't ask", () => {
    const state = castOnTarget();
    const { subject } = only(damageActs(state));
    const reach = reachFill(reachHoleOf(state, subject));
    const roll = damageRollFillWithGroups(
      requireResultHole(
        resolveBattleSubject({ state, subject, fills: [reach] }),
        "rolledDice",
      ),
      [[1, 1]],
    );
    expect(
      resolveBattleSubject({ state, subject, fills: [reach, reach, roll] }),
    ).toMatchObject(REFUSED);
  });

  test("the target makes a Concentration save against it", () => {
    const state = castOnTarget();
    const target = requireCombatant(state, spellTargetId);
    const concentrating: BattleState = {
      ...state,
      combatants: new Map(state.combatants).set(spellTargetId, {
        ...target,
        concentration: {
          sourceProcedureRef: requirePhantasm(state).sourceProcedureRef,
          effectKind: "spellEffect",
        },
      }),
    };
    const { state: damaged } = requireResolved(
      dealDamage(concentrating, [3, 4], {
        more: (hole) => {
          if (hole.kind !== "concentrationSavingThrow")
            throw new Error(`Expected a Concentration save, got ${hole.kind}.`);
          return concentrationSavingThrowFill(hole, false);
        },
      }),
    );
    expect(requireCombatant(damaged, spellTargetId).concentration).toBeNull();
  });

  test("the target can answer it with Hellish Rebuke", () => {
    const state = castOnTarget(
      phantasmBattle({ targetPreparedSpells: [spellRecord("hellish_rebuke")] }),
    );
    const { subject } = only(damageActs(state));
    const request = only(
      reachHoleOf(state, subject).damageTakenReactionRequests ?? [],
    );
    expect(request).toMatchObject({
      reactorId: spellTargetId,
      damageSourceId: spellCasterId,
      rangeFeet: 60,
      requiresVisibleSource: true,
    });
    const { requiresVisibleSource: _sight, ...reactionRange } = request;
    const result = dealDamage(state, [3, 4], {
      reactionFacts: [{ ...reactionRange, reactorCanSeeSource: true }],
    });
    if (result.tag !== "needsHoles")
      throw new Error("Expected Hellish Rebuke's window.");
    expect(battleFrontierInterruptDecisionForState(result.state)).toMatchObject(
      { trigger: "afterDamage" },
    );
    const { state: declined } = requireResolved(decline(result));
    expect(requireCombatant(declined, spellTargetId).hp).toBe(33);
    expect(damageActs(declined)).toEqual([]);
  });

  test("isn't dealt to a dead target", () => {
    const state = castOnTarget(phantasmBattle({ targetHp: 1, targetMaxHp: 1 }));
    const dead = requireResolved(dealDamage(state, [8, 8])).state;
    expect(requireCombatant(dead, spellTargetId).hp).toBe(0);
    const later = afterTurnOf(dead, spellCasterId);
    expect(damageActs(later)).toEqual([]);
  });
});

describe("a phantasm that doesn't apply", () => {
  /** The state with a bystander's later casting of the spell on the target. */
  function withLaterCasting(state: BattleState): BattleState {
    const { effectRef: _effectRef, ...first } = requirePhantasm(state);
    const later: Omit<PhantasmActiveEffect, "effectRef"> = {
      ...first,
      sourceCombatantId: bystanderId,
      expiresAt: { ...first.expiresAt, combatantId: bystanderId },
    };
    return battleStateWithAllocatedEffectForTest({
      state,
      ownerId: spellTargetId,
      effect: later,
    });
  }

  test("because a later casting's applies deals no damage and can't be studied", () => {
    const state = withLaterCasting(
      castOnTarget(phantasmBattle({ extraTargetIds: [bystanderId] })),
    );
    expect(damageActs(state)).toEqual([]);
    const [first, later] = targetPhantasms(state);
    const targetTurn = afterTurnOf(state, spellCasterId);
    expect(
      studyActs(targetTurn).map(({ subject }) => subject.effectRef),
    ).toEqual([later?.effectRef]);
    expect(first?.effectRef).not.toBe(later?.effectRef);
    const bystanderTurn = afterTurnOf(targetTurn, spellTargetId);
    expect(damageActs(bystanderTurn).map(({ subject }) => subject)).toEqual([
      {
        tag: "runtimeCommand",
        actorId: bystanderId,
        command: "dealPhantasmDamage",
        targetId: spellTargetId,
      },
    ]);
  });

  test("because its target is in an Antimagic Field deals no damage and can't be studied", () => {
    const state = castOnTarget(
      phantasmBattle({ extraTargetIds: [bystanderId] }),
    );
    const { sourceProcedureRef } = requirePhantasm(state);
    const suppressed = battleStateWithAllocatedEffectForTest({
      state,
      ownerId: bystanderId,
      effect: {
        kind: "magicSuppressionEmanation",
        sourceCombatantId: bystanderId,
        sourceProcedureRef,
        areaId: battleAreaId("phantasm-suppression"),
        auraMembership: {
          kind: "magicSuppressionEmanationMembership",
          originIncluded: true,
          nonOriginCombatantIds: [spellTargetId],
        },
        suppressedOngoingSpellEffects: [],
        expiresAt: {
          kind: "concentration",
          combatantId: bystanderId,
          durationTicks: elapsedTimeTicks(ELAPSED_TIME_TICKS_PER_MINUTE),
        },
      },
    });
    expect(damageActs(suppressed)).toEqual([]);
    expect(studyActs(afterTurnOf(suppressed, spellCasterId))).toEqual([]);
  });
});

describe("Dispel Magic", () => {
  /** A phantasm on a target whose turn it is, and which can cast Dispel Magic. */
  function phantasmOnDispeller(slotLevel: 2 | 4): BattleState {
    const session = phantasmBattle({
      spellSlots: [{ spellLevel: slotLevel, count: 1 }],
      targetSpellcasting: {
        ...counterspellTargetSpellcasting(),
        preparedSpells: [spellRecord("dispel_magic")],
      },
    });
    const cast = casting(
      session,
      spellAct({ session, spellId: phantasmalForceUnitId, slotLevel }),
    );
    return afterTurnOf(
      requireResolved(cast.resolve(cast.save(false))).state,
      spellCasterId,
    );
  }

  /** The target's Dispel Magic, a step at a time. */
  function dispelling(state: BattleState) {
    const { subject } = only(
      discoverBattleActCandidates(state).filter(
        (act) => act.subject.tag === "actionSpell",
      ),
    );
    const hole = requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "ongoingSpellTargetChoice",
    );
    const resolve = (
      target: (typeof hole.choices)[number],
      ...fills: readonly BattleFill[]
    ) =>
      resolveBattleSubject({
        state,
        subject,
        fills: [
          {
            kind: "ongoingSpellTargetChoice",
            holeId: hole.holeId,
            value: target,
            spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
          },
          ...fills,
        ],
      });
    return { hole, resolve };
  }

  const ONE_WITH_PHANTASM = {
    kind: "combatant",
    combatantId: spellTargetId,
  } as const;

  test("offers the phantasm beside the creatures, and either choice ends it and the Concentration", () => {
    const state = phantasmOnDispeller(2);
    const { hole, resolve } = dispelling(state);
    const phantasm = {
      kind: "magicalEffect",
      effect: {
        kind: "spellActiveEffect",
        activeEffectKind: "phantasm",
        effectRef: requirePhantasm(state).effectRef,
      },
    } as const;
    expect(hole.choices).toEqual([
      { kind: "combatant", combatantId: spellCasterId },
      ONE_WITH_PHANTASM,
      phantasm,
    ]);
    for (const target of [ONE_WITH_PHANTASM, phantasm]) {
      const ended = requireResolved(resolve(target)).state;
      expect(targetPhantasms(ended)).toEqual([]);
      expect(requireCombatant(ended, spellCasterId).concentration).toBeNull();
    }
  });

  test("on the caster leaves the phantasm", () => {
    const state = phantasmOnDispeller(2);
    const { resolve } = dispelling(state);
    const after = requireResolved(
      resolve({ kind: "combatant", combatantId: spellCasterId }),
    ).state;
    expect(targetPhantasms(after)).toEqual(targetPhantasms(state));
  });

  test.each([
    { total: 14, left: 0 },
    { total: 13, left: 1 },
  ])(
    "from a level 3 slot needs a check of 14 against a phantasm cast at level 4: $total leaves $left",
    ({ total, left }) => {
      const { resolve } = dispelling(phantasmOnDispeller(4));
      const asked = resolve(ONE_WITH_PHANTASM);
      if (asked.tag !== "needsHoles" || asked.frontier.kind !== "holes")
        throw new Error("Expected the spellcasting ability check.");
      const check = requireResultHole(asked, "spellcastingAbilityCheck");
      expect(check).toMatchObject({
        dc: 14,
        spellcastingAbilityCheck: { contestedSpellLevel: 4 },
      });
      assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
        snapshot: asked.snapshot,
        subject: asked.frontier.replaySubject,
        holes: asked.frontier.holes,
      });
      const after = requireResolved(
        resolve(
          ONE_WITH_PHANTASM,
          abilityCheckFill(check, { total, naturalD20: 10 }),
        ),
      ).state;
      expect(targetPhantasms(after)).toHaveLength(left);
    },
  );
});
