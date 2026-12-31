// SRD 5.2.1 spells.md:1877, Divine Smite: "Bonus Action, which you take
// immediately after hitting a target with a Melee weapon or an Unarmed
// Strike". classes.md, Hunter's Prey, Horde Breaker: the extra attack hits a
// target with the same weapon, so its hit offers the smite too (#1539).
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  attackDamageSpellUseFill,
  attackDamageSpellUseHoles,
  attackExecutionSelectionForSubjectForTest,
  attackTargetSpatialFact,
  battleFrontierInterruptDecisionForState,
  battleResolutionHolesForTest,
  huntersPreyUnitRef,
  savingThrowOutcomeFill,
  simultaneousEffectOrderFill,
  targetFill,
  withAttackHitEffectSpellUse,
  triggeredUseDecisionFill,
  unitFeatureDecisionFill,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
} from "./battle-runtime-transaction.ts";
import type {
  BattleAttackHitOrderProgress,
  BattleFill,
  BattleHordeBreakerDamage,
} from "./battle-state-execution.ts";
import { ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID } from "./index.ts";
import { ATTACK_HIT_EFFECT_SPELL_USE_LABEL } from "./battle-reducer/attack-hit-effect-spells.ts";
import { optionalCombatantConditions } from "./condition-ledger.test-support.ts";
import { secondTargetFact } from "./sanctuary-follow-up-attacks.test-support.ts";
import {
  divineSmiteUnitId,
  ensnaringStrikeUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  interruptDecisionFill,
  requireCombatant,
  requireHole,
  weaponAttackSubject,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  counterspellSeesCasterFact,
  counterspellTargetSpellcasting,
  spellBattle,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  combatantId,
  resolveBattleInterrupt,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";

const SECOND_TARGET = combatantId("horde-breaker-smite-second-target");
const HIT = { total: 15, naturalD20: 10 } as const;

/** A caster with Divine Smite and Horde Breaker, and a target with Counterspell. */
function smitingHordeBreaker(spellId: string = divineSmiteUnitId) {
  const session = spellBattle({
    preparedSpells: [spellRecord(spellId)],
    spellSlots: [{ spellLevel: 1, count: 2 }],
    attack: zeroAbilityWeaponAttack("weapon_longsword"),
    casterUnitRefs: [huntersPreyUnitRef("hordeBreaker")],
    extraTargetIds: [SECOND_TARGET],
    targetSpellcasting: counterspellTargetSpellcasting(),
  });
  const battle = session.state;
  const subject = weaponAttackSubject(
    battleRuntimeSessionForTest(session),
    "Longsword",
  );
  const selection = attackExecutionSelectionForSubjectForTest(subject);
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state: battle, subject, fills });
  const holes = (fills: readonly BattleFill[]) => {
    const result = resolve(fills);
    if (result.tag !== "needsHoles") {
      throw new Error(`Expected a question, got ${result.tag}.`);
    }
    return battleResolutionHolesForTest(result);
  };
  return { session, battle, subject, selection, resolve, holes };
}

type Fixture = ReturnType<typeof smitingHordeBreaker>;

/**
 * The first hit on the target, its smite taken or declined, its damage, then
 * Horde Breaker's hit on the second target: the fills that got there.
 */
function hordeBreakerHit(
  fixture: Fixture,
  firstSmite: "use" | "decline",
  hordeBreakerRoll: {
    readonly total: number;
    readonly naturalD20: number;
  } = HIT,
): readonly BattleFill[] {
  const { holes, resolve, selection } = fixture;
  const target = targetFill(
    requireHole(holes([]), "targetChoice"),
    spellTargetId,
    [attackTargetSpatialFact(spellCasterId, spellTargetId, selection)],
  );
  const hit = [
    target,
    attackRollFill(requireHole(holes([target]), "attackRoll"), HIT),
  ];
  const decided =
    firstSmite === "use"
      ? [
          ...hit,
          triggeredUseDecisionFill(
            attackDamageSpellUseHoles(resolve(hit))[0],
            "use",
          ),
          {
            kind: "targetSpatialFacts",
            holeId: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
            spatialFacts: [],
          } satisfies BattleFill,
        ]
      : usesDeclined(fixture, hit);
  const damaged = [
    ...decided,
    damageRollFillWithGroups(
      requireHole(holes(decided), "rolledDice"),
      firstSmite === "use" ? [[1], [1, 1]] : [[1]],
    ),
  ];
  const horde = [
    ...damaged,
    unitFeatureDecisionFill(
      requireHole(holes(damaged), "unitFeatureDecision"),
      "use",
    ),
  ];
  const second = requireHole(holes(horde), "targetChoice");
  const aimed = [
    ...horde,
    targetFill(second, SECOND_TARGET, [
      attackTargetSpatialFact(spellCasterId, SECOND_TARGET, selection),
      secondTargetFact(requestOf(second), SECOND_TARGET),
    ]),
  ];
  return [
    ...aimed,
    attackRollFill(requireHole(holes(aimed), "attackRoll"), hordeBreakerRoll),
  ];
}

function requestOf(hole: ReturnType<typeof requireHole>) {
  if (
    hole.kind !== "targetChoice" ||
    hole.targetSpatialFactRequest === undefined
  ) {
    throw new Error("Expected Horde Breaker's second target question.");
  }
  return hole.targetSpatialFactRequest;
}

/** The hit's order kept as listed and each use at it declined. */
function usesDeclined(
  fixture: Fixture,
  fills: readonly BattleFill[],
): readonly BattleFill[] {
  const [hole] = fixture
    .holes(fills)
    .filter(
      (candidate) =>
        candidate.kind === "simultaneousEffectOrder" ||
        candidate.kind === "triggeredUseDecision",
    );
  if (hole === undefined) return fills;
  return usesDeclined(fixture, [
    ...fills,
    hole.kind === "simultaneousEffectOrder"
      ? simultaneousEffectOrderFill(hole)
      : triggeredUseDecisionFill(hole, "decline"),
  ]);
}

/** Horde Breaker's hit with its smite taken, and the facts that the target sees it cast. */
function hordeBreakerSmiteTaken(fixture: Fixture) {
  const hit = hordeBreakerHit(fixture, "decline");
  const taken = [...hit, attackDamageSpellUseFill(fixture.resolve(hit))];
  const asksFacts = fixture.resolve(taken);
  const windowFills: readonly BattleFill[] = [
    ...taken,
    {
      kind: "targetSpatialFacts",
      holeId: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
      spatialFacts: [counterspellSeesCasterFact(fixture.session)],
    },
  ];
  return { taken, asksFacts, windowFills };
}

function castWindow(fixture: Fixture, fills: readonly BattleFill[]) {
  const opened = fixture.resolve(fills);
  expect(opened).toMatchObject({
    tag: "needsHoles",
    frontier: { kind: "interruptDecision", trigger: "spellCast" },
    snapshot: { turn: { bonusActionQuotaAvailable: true } },
  });
  if (opened.tag !== "needsHoles") throw new Error("Expected the window.");
  const window = battleFrontierInterruptDecisionForState(opened.state);
  if (window === null) throw new Error("Expected the window's decision.");
  return { opened, window };
}

function slotsExpended(state: Fixture["battle"]): readonly number[] {
  const caster = requireCombatant(state, spellCasterId);
  if (
    caster.origin.kind !== "character" ||
    caster.origin.spellcasting === undefined
  ) {
    throw new Error("Expected the spellcasting caster.");
  }
  return caster.origin.spellcasting.spellSlots.map((slot) => slot.expended);
}

describe("Horde Breaker's hit and the spells cast on a hit", () => {
  test("Horde Breaker's hit offers Divine Smite, whose damage joins its own", () => {
    const fixture = smitingHordeBreaker();
    const hit = hordeBreakerHit(fixture, "decline");
    expect(attackDamageSpellUseHoles(fixture.resolve(hit))).toEqual([
      expect.objectContaining({
        actorId: spellCasterId,
        point: expect.objectContaining({ outcome: "attackHit" }),
      }),
    ]);
    const taken = [
      ...hit,
      attackDamageSpellUseFill(fixture.resolve(hit)),
      {
        kind: "targetSpatialFacts",
        holeId: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
        spatialFacts: [],
      } satisfies BattleFill,
    ];
    const damage = requireHole(fixture.holes(taken), "rolledDice");
    expect(damage).toMatchObject({
      spellWeaponDamageRiders: [
        { damage: { expr: { dice: 2, dieSize: 8 }, damageType: "radiant" } },
      ],
    });
    const resolved = fixture.resolve([
      ...taken,
      damageRollFillWithGroups(damage, [[1], [1, 1]]),
    ]);
    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") throw new Error("Expected the attack.");
    expect(slotsExpended(resolved.state)).toEqual([1]);
  });

  test("a smite on the first hit leaves none for Horde Breaker's hit", () => {
    const fixture = smitingHordeBreaker();
    const hit = hordeBreakerHit(fixture, "use");
    requireHole(fixture.holes(hit), "rolledDice");
    expect(attackDamageSpellUseHoles(fixture.resolve(hit))).toEqual([]);
  });

  test("Horde Breaker's miss offers no smite", () => {
    const fixture = smitingHordeBreaker();
    const missed = fixture.resolve(
      hordeBreakerHit(fixture, "decline", { total: 2, naturalD20: 2 }),
    );
    expect(missed).toMatchObject({ tag: "resolved" });
    if (missed.tag !== "resolved") throw new Error("Expected the attack.");
    expect(slotsExpended(missed.state)).toEqual([0]);
  });

  test("a smite at Horde Breaker's Critical Hit rolls its dice twice", () => {
    const fixture = smitingHordeBreaker();
    const hit = hordeBreakerHit(fixture, "decline", {
      total: 25,
      naturalD20: 20,
    });
    const taken = [
      ...hit,
      attackDamageSpellUseFill(fixture.resolve(hit)),
      {
        kind: "targetSpatialFacts",
        holeId: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
        spatialFacts: [],
      } satisfies BattleFill,
    ];
    expect(requireHole(fixture.holes(taken), "rolledDice")).toMatchObject({
      damageDice: {
        groups: [
          { dice: 2, dieSize: 8 },
          { dice: 4, dieSize: 8 },
        ],
      },
    });
  });

  test("Counterspell's window opens on the smite at Horde Breaker's hit, and the smite lands once it closes", () => {
    const fixture = smitingHordeBreaker();
    const { asksFacts, windowFills } = hordeBreakerSmiteTaken(fixture);
    expect(asksFacts).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [
          {
            kind: "targetSpatialFacts",
            holeId: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
          },
        ],
      },
    });
    const { opened, window } = castWindow(fixture, windowFills);
    const declined = resolveBattleInterrupt({
      state: opened.state,
      fill: interruptDecisionFill(window.decisionHole, {
        kind: "decline",
        responderId: spellTargetId,
      }),
    });
    expect(declined).toMatchObject({
      tag: "needsHoles",
      frontier: { kind: "holes", holes: [{ kind: "rolledDice" }] },
    });
    if (declined.tag !== "needsHoles") throw new Error("Expected damage.");
    const damage = requireHole(
      battleResolutionHolesForTest(declined),
      "rolledDice",
    );
    expect(damage).toMatchObject({
      spellWeaponDamageRiders: [
        { damage: { expr: { dice: 2, dieSize: 8 }, damageType: "radiant" } },
      ],
    });
    const before = Number(requireCombatant(declined.state, SECOND_TARGET).hp);
    const resolved = resolveBattleSubject({
      state: declined.state,
      subject: fixture.subject,
      fills: [damageRollFillWithGroups(damage, [[2], [2, 2]])],
    });
    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") throw new Error("Expected the attack.");
    expect(
      before - Number(requireCombatant(resolved.state, SECOND_TARGET).hp),
    ).toBe(6);
    expect(slotsExpended(resolved.state)).toEqual([1]);
  });

  test("a countered smite at Horde Breaker's hit wastes the Bonus Action, keeps the slot, and the hit deals its own damage", () => {
    const fixture = smitingHordeBreaker();
    const { windowFills } = hordeBreakerSmiteTaken(fixture);
    const { opened, window } = castWindow(fixture, windowFills);
    const choice = window.choices.find(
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
      state: opened.state,
      fill: interruptDecisionFill(window.decisionHole, {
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
    if (countered.tag !== "needsHoles") throw new Error("Expected damage.");
    const damage = requireHole(
      battleResolutionHolesForTest(countered),
      "rolledDice",
    );
    expect(damage).not.toHaveProperty("spellWeaponDamageRiders");
    expect(slotsExpended(countered.state)).toEqual([0]);
    const before = Number(requireCombatant(countered.state, SECOND_TARGET).hp);
    const resolved = resolveBattleSubject({
      state: countered.state,
      subject: fixture.subject,
      fills: [damageRollFillWithGroups(damage, [[2]])],
    });
    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") throw new Error("Expected the attack.");
    expect(
      before - Number(requireCombatant(resolved.state, SECOND_TARGET).hp),
    ).toBe(2);
  });

  test("the window on Horde Breaker's smite is saved and restored, and progress that names another spell is refused", () => {
    const fixture = smitingHordeBreaker();
    const { windowFills } = hordeBreakerSmiteTaken(fixture);
    const window = settleBattleRuntimeTransaction({
      session: battleRuntimeSessionForTest(fixture.session),
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: fixture.subject,
        fills: windowFills,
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
    const corruptions: readonly ((
      progress: BattleAttackHitOrderProgress,
    ) => void)[] = [
      (progress) =>
        Reflect.set(progress.resumeAfter, "useRef", "not-a-spell-it-took"),
      (progress) => Reflect.set(progress.hit, "damageSpellUses", []),
    ];
    for (const corrupt of corruptions) {
      const corrupted = structuredClone(saved.success);
      const progress = corrupted.sessions
        .flatMap(({ state }) => state.interruptStack)
        .flatMap((entry) =>
          entry.kind === "interruptCheckpoint" &&
          entry.frame.trigger === "spellCast" &&
          entry.frame.continuation.kind === "huntersPreyHordeBreaker" &&
          entry.frame.continuation.followUpHitOrderProgress !== undefined
            ? [entry.frame.continuation.followUpHitOrderProgress]
            : [],
        );
      expect(progress).toHaveLength(1);
      for (const each of progress) corrupt(each);
      expect(
        Result.isFailure(restoreBattleRuntimeContinuation(corrupted)),
      ).toBe(true);
    }
  });

  /**
   * Ensnaring Strike taken at Horde Breaker's hit, in the order given: the
   * window on its casting, declined or with Counterspell cast.
   */
  function ensnaringAtHordeBreaker(labels: readonly string[]) {
    const fixture = smitingHordeBreaker(ensnaringStrikeUnitId);
    const hit = hordeBreakerHit(fixture, "decline");
    const atDamage = labels[0] === "The attack's damage";
    const beforeFacts = atDamage
      ? ensnaringAfterDamage(fixture, hit, labels)
      : withAttackHitEffectSpellUse(
          { state: fixture.battle, subject: fixture.subject, fills: hit },
          labels,
        ).fills;
    const windowFills: readonly BattleFill[] = [
      ...beforeFacts,
      {
        kind: "targetSpatialFacts",
        holeId: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
        spatialFacts: [counterspellSeesCasterFact(fixture.session)],
      },
    ];
    return {
      fixture,
      atDamage,
      windowFills,
      ...castWindow(fixture, windowFills),
    };
  }

  /** The hit's damage first, then Ensnaring Strike taken when its turn comes. */
  function ensnaringAfterDamage(
    fixture: Fixture,
    hit: readonly BattleFill[],
    labels: readonly string[],
  ): readonly BattleFill[] {
    const ordered = [
      ...hit,
      simultaneousEffectOrderFill(
        requireHole(fixture.holes(hit), "simultaneousEffectOrder"),
        labels,
      ),
    ];
    const damaged = [
      ...ordered,
      damageRollFillWithGroups(
        requireHole(fixture.holes(ordered), "rolledDice"),
        [[2]],
      ),
    ];
    const decision = fixture
      .holes(damaged)
      .find(
        (hole) =>
          hole.kind === "triggeredUseDecision" &&
          hole.label === ATTACK_HIT_EFFECT_SPELL_USE_LABEL,
      );
    if (decision === undefined) throw new Error("Expected Ensnaring Strike.");
    return [...damaged, triggeredUseDecisionFill(decision, "use")];
  }

  function restrained(state: Fixture["battle"]): boolean {
    return (
      optionalCombatantConditions(state.combatants.get(SECOND_TARGET))
        ?.restrained === true
    );
  }

  test.each([
    {
      order: "before",
      labels: [ATTACK_HIT_EFFECT_SPELL_USE_LABEL, "The attack's damage"],
    },
    {
      order: "after",
      labels: ["The attack's damage", ATTACK_HIT_EFFECT_SPELL_USE_LABEL],
    },
  ])(
    "Ensnaring Strike ordered $order Horde Breaker's damage opens Counterspell's window, then restrains the second target",
    ({ labels }) => {
      const { fixture, atDamage, opened, window } =
        ensnaringAtHordeBreaker(labels);
      const declined = resolveBattleInterrupt({
        state: opened.state,
        fill: interruptDecisionFill(window.decisionHole, {
          kind: "decline",
          responderId: spellTargetId,
        }),
      });
      if (declined.tag !== "needsHoles") {
        throw new Error(`Expected the save, got ${declined.tag}.`);
      }
      const save = savingThrowOutcomeFill(
        requireHole(
          battleResolutionHolesForTest(declined),
          "savingThrowOutcome",
        ),
        [{ targetId: SECOND_TARGET, succeeded: false, withoutRoll: true }],
      );
      const saved = resolveBattleSubject({
        state: declined.state,
        subject: fixture.subject,
        fills: [save],
      });
      const resolved =
        atDamage || saved.tag !== "needsHoles"
          ? saved
          : resolveBattleSubject({
              state: saved.state,
              subject: fixture.subject,
              fills: [
                damageRollFillWithGroups(
                  requireHole(
                    battleResolutionHolesForTest(saved),
                    "rolledDice",
                  ),
                  [[2]],
                ),
              ],
            });
      expect(resolved).toMatchObject({ tag: "resolved" });
      if (resolved.tag !== "resolved") throw new Error("Expected the attack.");
      expect(restrained(resolved.state)).toBe(true);
      expect(slotsExpended(resolved.state)).toEqual([1]);
    },
  );

  test("the window on Ensnaring Strike after Horde Breaker's damage is saved and restored, and a resume that names another spell is refused", () => {
    const { fixture, windowFills } = ensnaringAtHordeBreaker([
      "The attack's damage",
      ATTACK_HIT_EFFECT_SPELL_USE_LABEL,
    ]);
    const window = settleBattleRuntimeTransaction({
      session: battleRuntimeSessionForTest(fixture.session),
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: fixture.subject,
        fills: windowFills,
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
    const corruptions: readonly ((damage: BattleHordeBreakerDamage) => void)[] =
      [
        (damage) =>
          Reflect.set(
            damage.resumeAfter ?? {},
            "useRef",
            "not-a-spell-it-took",
          ),
        (damage) =>
          Reflect.set(damage.hitAfterDamage, "hitEffectSpellUses", []),
      ];
    for (const corrupt of corruptions) {
      const corrupted = structuredClone(saved.success);
      const damages = corrupted.sessions
        .flatMap(({ state }) => state.interruptStack)
        .flatMap((entry) =>
          entry.kind === "interruptCheckpoint" &&
          entry.frame.trigger === "spellCast" &&
          entry.frame.continuation.kind ===
            "afterDamageSequenceWithPrimaryAttackFollowUp" &&
          entry.frame.continuation.hordeBreakerDamage?.resumeAfter !== undefined
            ? [entry.frame.continuation.hordeBreakerDamage]
            : [],
        );
      expect(damages).toHaveLength(1);
      for (const each of damages) corrupt(each);
      expect(
        Result.isFailure(restoreBattleRuntimeContinuation(corrupted)),
      ).toBe(true);
    }
  });

  test.each([
    {
      order: "before",
      labels: [ATTACK_HIT_EFFECT_SPELL_USE_LABEL, "The attack's damage"],
    },
    {
      order: "after",
      labels: ["The attack's damage", ATTACK_HIT_EFFECT_SPELL_USE_LABEL],
    },
  ])(
    "a countered Ensnaring Strike ordered $order Horde Breaker's damage asks no save and restrains no one",
    ({ labels }) => {
      const { fixture, atDamage, opened, window } =
        ensnaringAtHordeBreaker(labels);
      const choice = window.choices.find(
        (candidate) =>
          candidate.kind === "nestedProcedure" &&
          candidate.subject.command === "castTriggeredReactionSpell",
      );
      if (
        choice?.kind !== "nestedProcedure" ||
        choice.subject.command !== "castTriggeredReactionSpell"
      ) {
        throw new Error("Expected Counterspell in the window.");
      }
      const countered = resolveBattleInterrupt({
        state: opened.state,
        fill: interruptDecisionFill(window.decisionHole, {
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
      const resolved = atDamage
        ? countered
        : countered.tag === "needsHoles"
          ? resolveBattleSubject({
              state: countered.state,
              subject: fixture.subject,
              fills: [
                damageRollFillWithGroups(
                  requireHole(
                    battleResolutionHolesForTest(countered),
                    "rolledDice",
                  ),
                  [[2]],
                ),
              ],
            })
          : countered;
      expect(resolved).toMatchObject({ tag: "resolved" });
      if (resolved.tag !== "resolved") throw new Error("Expected the attack.");
      expect(restrained(resolved.state)).toBe(false);
      expect(slotsExpended(resolved.state)).toEqual([0]);
    },
  );
});
