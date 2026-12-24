// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH695-PALADIN-AURA-OF-PROTECTION paladin_aura_of_protection
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH695-PALADIN-AURA-OF-PROTECTION paladin_aura_expansion
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.emanation-aura unit-feature.emanation-aura-radius
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.EMANATION_AURA_SAVING_THROW_BONUS
// RAW: .references/srd-5.2.1/classes.md, Paladin, "Aura of Protection" ("The
// aura is inactive while you have the Incapacitated condition. You and your
// allies in the aura gain a bonus to saving throws equal to your Charisma
// modifier (minimum bonus of +1). If another Paladin is present, a creature
// can benefit from only one Aura of Protection at a time; the creature
// chooses which aura while in them.") and "Aura Expansion" ("Your Aura of
// Protection is now a 30-foot Emanation.").
import { describe, expect, test } from "vitest";
import { Result } from "effect";
import { Hp, movementFeet } from "@dnd/shared/types";
import type { BattleCreatureInit } from "./battle-init.ts";
import {
  concentrationSavingThrowHole,
  deathSavingThrowHole,
} from "./battle-reducer/damage-apply.ts";
import { removeBattleCombatants } from "./battle-reducer/api-lifecycle.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import type { BattleState } from "./battle-state-execution.ts";
import type { BattleProcedureExecutionRef } from "./identity.ts";
import {
  applyCondition,
  battleProcedureExecutionRefForTest,
  characterSeed,
  magicSubject,
  requireHole,
  resolveBattleSubject,
  skeletonId,
  supportedBattleUnitRef,
  testBattleCreatureStateWithConditions,
  testCharacterD20Statistics,
  wizardId,
  wizardVsSkeletonBattle,
} from "./battle-runtime.test-support.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowContributions,
} from "./battle-reducer/saving-throw-modifier-collector.ts";
import { discoverBattleActs } from "./battle-act-composition.ts";
import { combatantId } from "./identity.ts";
import { unitLibrary } from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  battleUnitSupportProfilesForUnit,
  type BattleUnitSupportProfile,
} from "./unit-feature-support.ts";

const auraUnit = unitLibrary.requireUnit("paladin_aura_of_protection");
const expansionUnit = unitLibrary.requireUnit("paladin_aura_expansion");
const paladinId = combatantId("aura-paladin");
const secondPaladinId = combatantId("aura-second-paladin");
const allyId = combatantId("aura-ally");

function paladinSeed(input: {
  readonly id: typeof paladinId;
  readonly level: number;
  readonly cha: number;
  readonly initiative: number;
}): BattleCreatureInit {
  return characterSeed({
    combatantId: input.id,
    displayName: "Paladin",
    initiative: input.initiative,
    classLevels: [{ className: "paladin", level: input.level }],
    d20Statistics: testCharacterD20Statistics({ cha: input.cha }),
    attack: null,
    characterUnitRefs: [
      supportedBattleUnitRef(auraUnit),
      ...(input.level >= 18 ? [supportedBattleUnitRef(expansionUnit)] : []),
    ],
  });
}

function auraBattle(input?: {
  readonly level?: number;
  readonly cha?: number;
  readonly secondPaladinCha?: number;
}) {
  return wizardVsSkeletonBattle({
    extraCombatants: [
      paladinSeed({
        id: paladinId,
        level: input?.level ?? 6,
        cha: input?.cha ?? 16,
        initiative: 15,
      }),
      characterSeed({
        combatantId: allyId,
        displayName: "Ally",
        initiative: 12,
        attack: null,
      }),
      ...(input?.secondPaladinCha === undefined
        ? []
        : [
            paladinSeed({
              id: secondPaladinId,
              level: 6,
              cha: input.secondPaladinCha,
              initiative: 11,
            }),
          ]),
    ],
  });
}

function auraRefOf(state: BattleState, originId: typeof paladinId) {
  const aura = snapshotBattle(state).emanationAuras.find(
    (candidate) => candidate.originId === originId,
  );
  if (aura === undefined) throw new Error("Expected the Paladin's aura.");
  return aura.auraRef;
}

function report(
  state: BattleState,
  originId: typeof paladinId,
  memberIds: readonly (typeof paladinId)[],
  auraRef: BattleProcedureExecutionRef = auraRefOf(state, originId),
) {
  return resolveBattleSubject({
    state,
    subject: {
      tag: "runtimeCommand",
      actorId: wizardId,
      command: "reportEmanationAuraMembers",
      originId,
      auraRef,
      memberIds,
    },
    fills: [],
  });
}

function reported(
  state: BattleState,
  originId: typeof paladinId,
  memberIds: readonly (typeof paladinId)[],
): BattleState {
  const result = report(state, originId, memberIds);
  if (result.tag !== "resolved") throw new Error(JSON.stringify(result));
  return result.state;
}

function removed(state: BattleState, id: typeof paladinId): BattleState {
  const result = removeBattleCombatants({ state, combatantIds: [id] });
  if (Result.isFailure(result)) throw new Error("Expected the removal.");
  return result.success;
}

function auraBonuses(state: BattleState, creatureId: typeof paladinId) {
  return savingThrowContributions(state, requireCombatant(state, creatureId), {
    ability: "wis",
    against: AGAINST_NONMAGICAL_EFFECT,
  }).flatMap((entry) =>
    entry.role === "bonus" && entry.source === "emanationAura"
      ? [
          entry.bonus.kind === "rollModifier" &&
          entry.bonus.source === "emanationAura"
            ? {
                from: entry.bonus.sourceCombatantId,
                amount: entry.bonus.delta.amount,
              }
            : undefined,
        ]
      : [],
  );
}

function withCondition(
  state: BattleState,
  id: typeof paladinId,
  condition: "incapacitated" | "unconscious",
): BattleState {
  const creature = requireCombatant(state, id);
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      id,
      testBattleCreatureStateWithConditions(
        creature,
        applyCondition(creature.standaloneConditions, condition),
      ),
    ),
  };
}

function withDead(state: BattleState, id: typeof paladinId): BattleState {
  const creature = requireCombatant(state, id);
  if (creature.positiveHpUnconscious !== null) {
    throw new Error("Expected a creature that isn't Knocked Out.");
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(id, {
      ...creature,
      hp: Hp(0),
      zeroHpLifecycle: {
        policy: "usesDeathSavingThrows",
        deathSaves: { tag: "dead" },
      },
    }),
  };
}

function concentrating(state: BattleState, id: typeof paladinId) {
  return {
    ...requireCombatant(state, id),
    concentration: {
      sourceProcedureRef:
        battleProcedureExecutionRefForTest("aura-concentration"),
      effectKind: "spellEffect" as const,
    },
  };
}

describe("Aura of Protection", () => {
  test("its records admit an Emanation aura and Aura Expansion's new size", () => {
    expect(
      Result.getOrThrow(battleUnitSupportProfilesForUnit({ unit: auraUnit })),
    ).toEqual<readonly BattleUnitSupportProfile[]>([
      {
        kind: "emanationAura",
        aura: {
          radiusFeet: movementFeet(10),
          members: "selfAndAllies",
          inactiveWhileOriginHas: "incapacitated",
          overlap: "oneAuraOfThisFeature",
          memberGrants: [
            {
              kind: "savingThrowBonus",
              amount: {
                kind: "originAbilityModifier",
                ability: "cha",
                minimum: 1,
              },
            },
          ],
        },
      },
    ]);
    expect(
      Result.getOrThrow(
        battleUnitSupportProfilesForUnit({ unit: expansionUnit }),
      ),
    ).toEqual([
      {
        kind: "emanationAuraRadius",
        auraUnitId: "paladin_aura_of_protection",
        radiusFeet: 30,
      },
    ]);
  });

  test("the Paladin's saves gain its Charisma modifier without a report", () => {
    const { state } = auraBattle();
    expect(auraBonuses(state, paladinId)).toEqual([
      { from: paladinId, amount: 3 },
    ]);
    expect(auraBonuses(state, allyId)).toEqual([]);
    expect(snapshotBattle(state).emanationAuras).toEqual([
      {
        originId: paladinId,
        auraRef: auraRefOf(state, paladinId),
        radiusFeet: 10,
        active: true,
        memberIds: [],
      },
    ]);
  });

  test("Aura Expansion makes the aura a 30-foot Emanation", () => {
    const { state } = auraBattle({ level: 18 });
    expect(snapshotBattle(state).emanationAuras).toMatchObject([
      { originId: paladinId, radiusFeet: 30 },
    ]);
  });

  test("an ally the table reports in the aura gains the bonus, at least +1", () => {
    const { state } = auraBattle({ cha: 8 });
    const withAlly = reported(state, paladinId, [allyId]);
    expect(auraBonuses(withAlly, allyId)).toEqual([
      { from: paladinId, amount: 1 },
    ]);
    expect(auraBonuses(withAlly, skeletonId)).toEqual([]);
    const allyLeft = reported(withAlly, paladinId, []);
    expect(allyLeft.emanationAuraMembers).toEqual([]);
    expect(auraBonuses(allyLeft, allyId)).toEqual([]);
  });

  test("discovery offers the report with the members last reported", () => {
    const session = auraBattle();
    const withAlly = reported(session.state, paladinId, [allyId]);
    const act = discoverBattleActs(
      battleRuntimeSessionForTest({ ...session, state: withAlly }),
    ).find(
      (candidate) =>
        candidate.subject.tag === "runtimeCommand" &&
        candidate.subject.command === "reportEmanationAuraMembers",
    );
    expect(act?.subject).toEqual({
      tag: "runtimeCommand",
      actorId: wizardId,
      command: "reportEmanationAuraMembers",
      originId: paladinId,
      auraRef: auraRefOf(withAlly, paladinId),
      memberIds: [allyId],
    });
  });

  test("the aura gives nothing while the Paladin is Incapacitated", () => {
    const { state } = auraBattle();
    const incapacitated = withCondition(
      reported(state, paladinId, [allyId]),
      paladinId,
      "incapacitated",
    );
    expect(auraBonuses(incapacitated, allyId)).toEqual([]);
    expect(auraBonuses(incapacitated, paladinId)).toEqual([]);
    expect(snapshotBattle(incapacitated).emanationAuras).toMatchObject([
      { active: false, memberIds: [allyId] },
    ]);
  });

  test("the aura gives nothing once the Paladin is dead", () => {
    const { state } = auraBattle();
    const dead = withDead(reported(state, paladinId, [allyId]), paladinId);
    expect(auraBonuses(dead, allyId)).toEqual([]);
    expect(snapshotBattle(dead).emanationAuras).toMatchObject([
      { active: false, memberIds: [allyId] },
    ]);
  });

  test("a creature in two auras benefits from only the one it is reported in", () => {
    const { state } = auraBattle({ secondPaladinCha: 12 });
    const inFirst = reported(state, paladinId, [allyId, secondPaladinId]);
    expect(auraBonuses(inFirst, allyId)).toEqual([
      { from: paladinId, amount: 3 },
    ]);
    // The second Paladin chose the first's aura over its own.
    expect(auraBonuses(inFirst, secondPaladinId)).toEqual([
      { from: paladinId, amount: 3 },
    ]);
    // Choosing the second Paladin's weaker aura moves the ally out of the
    // first.
    const moved = reported(inFirst, secondPaladinId, [allyId]);
    expect(auraBonuses(moved, allyId)).toEqual([
      { from: secondPaladinId, amount: 1 },
    ]);
    expect(moved.emanationAuraMembers).toEqual([
      {
        originId: paladinId,
        auraRef: auraRefOf(moved, paladinId),
        memberIds: [secondPaladinId],
      },
      {
        originId: secondPaladinId,
        auraRef: auraRefOf(moved, secondPaladinId),
        memberIds: [allyId],
      },
    ]);
  });

  test("Concentration and Death Saving Throws carry the bonus", () => {
    const { state } = auraBattle();
    const withAlly = reported(state, paladinId, [allyId]);
    expect(
      concentrationSavingThrowHole(withAlly, concentrating(withAlly, allyId), 4)
        ?.targetBonuses,
    ).toEqual([
      {
        kind: "rollModifier",
        targetId: allyId,
        source: "emanationAura",
        sourceCombatantId: paladinId,
        sourceProcedureRef: auraRefOf(withAlly, paladinId),
        delta: { kind: "fixedNumber", sign: "+", amount: 3 },
      },
    ]);
    expect(
      deathSavingThrowHole(withAlly, requireCombatant(withAlly, allyId))
        .d20RollModifiers,
    ).toEqual([
      {
        source: "emanationAura",
        sourceCombatantId: paladinId,
        sourceProcedureRef: auraRefOf(withAlly, paladinId),
        delta: { kind: "fixedNumber", sign: "+", amount: 3 },
      },
    ]);
  });

  test("a spell's saving throw hole shows the bonus for a member", () => {
    const session = auraBattle();
    const withSkeleton = reported(session.state, paladinId, [skeletonId]);
    const hole = requireHole(
      resolveBattleSubject({
        session: battleRuntimeSessionForTest({
          state: withSkeleton,
          context: session.context,
        }),
        subject: magicSubject("acid_splash"),
        fills: [],
      }),
      "savingThrowOutcome",
    );
    expect(hole.targetBonuses).toContainEqual(
      expect.objectContaining({
        targetId: skeletonId,
        source: "emanationAura",
        delta: { kind: "fixedNumber", sign: "+", amount: 3 },
      }),
    );
  });

  test("a report names a real aura and lists each other creature once", () => {
    const { state } = auraBattle();
    expect(report(state, paladinId, [paladinId])).toMatchObject({
      tag: "invalid",
      reason: "unsupportedActOption",
    });
    expect(report(state, paladinId, [allyId, allyId])).toMatchObject({
      tag: "invalid",
      reason: "unsupportedActOption",
    });
    expect(
      report(state, paladinId, [combatantId("aura-nobody")]),
    ).toMatchObject({ tag: "invalid", reason: "missingCombatant" });
    expect(
      report(
        state,
        paladinId,
        [allyId],
        battleProcedureExecutionRefForTest("aura-missing"),
      ),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  test("removing the Paladin or a member drops it from the aura", () => {
    const { state } = auraBattle({ secondPaladinCha: 12 });
    const withMembers = reported(
      reported(state, paladinId, [allyId]),
      secondPaladinId,
      [skeletonId],
    );
    const allyRemoved = removed(withMembers, allyId);
    expect(allyRemoved.emanationAuraMembers).toEqual([
      {
        originId: secondPaladinId,
        auraRef: auraRefOf(allyRemoved, secondPaladinId),
        memberIds: [skeletonId],
      },
    ]);
    const paladinRemoved = removed(withMembers, secondPaladinId);
    expect(snapshotBattle(paladinRemoved).emanationAuras).toMatchObject([
      { originId: paladinId, memberIds: [allyId] },
    ]);
    expect(auraBonuses(paladinRemoved, skeletonId)).toEqual([]);
    expect(auraBonuses(paladinRemoved, allyId)).toEqual([
      { from: paladinId, amount: 3 },
    ]);
  });

  test("discovery offers the report only between subjects", () => {
    const session = auraBattle();
    const pending = resolveBattleSubject({
      session,
      subject: magicSubject("acid_splash"),
      fills: [],
    });
    if (pending.tag !== "needsHoles") throw new Error(pending.tag);
    expect(pending.state.subjectResolutionPhase.kind).toBe(
      "subjectContinuation",
    );
    expect(
      discoverBattleActs(
        battleRuntimeSessionForTest({ ...session, state: pending.state }),
      ).some(
        (act) =>
          act.subject.tag === "runtimeCommand" &&
          act.subject.command === "reportEmanationAuraMembers",
      ),
    ).toBe(false);
  });
});
