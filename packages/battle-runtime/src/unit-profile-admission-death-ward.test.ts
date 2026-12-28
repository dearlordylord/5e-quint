// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH-944 death_ward
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-damage-zero-hit-point-protection
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.DAMAGE_ZERO_HP_PROTECTION

import { classLevel, Hp, movementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { expect, test } from "vitest";
import {
  discoverBattleActCandidates,
  endTurn,
  resolveBattleSubject,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  snapshotBattle,
  type BattleState,
} from "./index.ts";
import {
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest,
  battleAreaId,
  battleId,
  battleProcedureExecutionRefForTest,
  characterSeed,
  characterBattleFeatureInitForTest,
  combatantId,
  concentrationSavingThrowFill,
  damageRollFill,
  requireElapsedHours,
  requireHole,
  requireResolved,
  savingThrowOutcomeFill,
  spellRecord,
  startBattleRight,
  startBattleSessionRight,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  testCharacterD20Statistics,
  targetFill,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { resolveDamageRelationshipApplication } from "./battle-reducer/damage-relationship-decisions.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  applyBattleHitPointDamage,
  breakBattleConcentration,
  concentrationSavingThrowHole,
  prepareBattleHitPointDamage,
  type BattleHitPointDamageApplication,
} from "./battle-reducer/damage-apply.ts";
import { zeroHitPointReplacementChoices } from "./battle-reducer/attack-damage-apply.ts";
import { tickBattleStateDurationEffects } from "./battle-reducer/turn-boundary-lifecycle.ts";
import { spellBattleSupport } from "./spell-battle-support.ts";
import {
  castDeathWard,
  damageProtections,
  deathWardClericSeed,
  discoverDeathWardCast,
} from "./death-ward.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { unitId } from "@dnd/shared/game-facts";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";

const cleric = combatantId("ward-cleric");
const secondCleric = combatantId("second-ward-cleric");
const foe = combatantId("ward-foe");
const spell = spellRecord("death_ward");

function selfWard(initialHp: number, tempHp = 0): BattleState {
  return castDeathWard(
    startBattleRight({
      battleId: battleId("self-ward"),
      combatants: [
        deathWardClericSeed({
          combatantId: cleric,
          initiative: 20,
          currentHp: initialHp,
          maxHp: 20,
          tempHp,
        }),
        characterSeed({ combatantId: foe, initiative: 10 }),
      ],
    }),
    cleric,
    cleric,
  ).state;
}

function damageInput(
  state: BattleState,
  damageAmount: number,
  targetId = cleric,
): BattleHitPointDamageApplication {
  return {
    state,
    target: requireCombatant(state, targetId),
    damageAmount,
    damageTypes: ["slashing"],
    deathFailuresAtZeroHp: 1,
    saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
  };
}

test.each([
  { damage: 2, hp: 3, retained: true },
  { damage: 4, hp: 1, retained: true },
  { damage: 5, hp: 1, retained: false },
  { damage: 25, hp: 1, retained: false },
])(
  "post-buffer damage $damage settles at $hp HP and ward retention $retained",
  (scenario) => {
    const warded = selfWard(3, 2);
    const application = damageInput(warded, scenario.damage);
    const prepared = prepareBattleHitPointDamage(application);
    const damaged = applyBattleHitPointDamage(application);
    expect(prepared.targetReducedToZeroHitPoints).toBe(false);
    expect(requireCombatant(damaged, cleric)).toMatchObject({
      hp: scenario.hp,
      tempHp: 0,
    });
    expect(damageProtections(damaged, cleric)).toHaveLength(
      scenario.retained ? 1 : 0,
    );
    expect(
      snapshotBattle(damaged).combatants.find(
        (creature) => creature.combatantId === cleric,
      )?.conditions,
    ).not.toContain("unconscious");
  },
);

test("a chosen Knock Out retains the ward and applies Unconscious", () => {
  const warded = selfWard(3);
  const prepared = prepareBattleHitPointDamage({
    ...damageInput(warded, 3),
    damageDisposition: { kind: "knockOut" },
  });
  expect(prepared.targetReducedToZeroHitPoints).toBe(false);
  expect(requireCombatant(prepared.state, cleric)).toMatchObject({ hp: 1 });
  expect(
    snapshotBattle(prepared.state).combatants.find(
      (creature) => creature.combatantId === cleric,
    )?.conditions,
  ).toContain("unconscious");
  expect(damageProtections(prepared.state, cleric)).toEqual(
    damageProtections(warded, cleric),
  );
});

test("damage at zero imposes a Death Saving Throw failure and retains the ward", () => {
  const start = startBattleRight({
    battleId: battleId("ward-already-zero"),
    combatants: [
      deathWardClericSeed({ combatantId: cleric, initiative: 20 }),
      characterSeed({
        combatantId: foe,
        initiative: 10,
        currentHp: 0,
        maxHp: 20,
      }),
    ],
  });
  const warded = castDeathWard(start, cleric, foe).state;
  const damaged = applyBattleHitPointDamage(damageInput(warded, 1, foe));
  expect(requireCombatant(damaged, foe)).toMatchObject({
    hp: 0,
    zeroHpLifecycle: {
      policy: "usesDeathSavingThrows",
      deathSaves: { tag: "dying", deathSaves: { failures: 1 } },
    },
  });
  expect(damageProtections(damaged, foe)).toHaveLength(1);
});

test("the latest overlapping casting ends first across casters after continuation restore", () => {
  const start = startBattleSessionRight({
    battleId: battleId("ward-overlap"),
    combatants: [
      deathWardClericSeed({
        combatantId: cleric,
        initiative: 20,
        currentHp: 3,
        maxHp: 20,
      }),
      deathWardClericSeed({ combatantId: secondCleric, initiative: 10 }),
    ],
  });
  const first = castDeathWard(start.state, cleric, cleric).state;
  const nextTurn = requireResolved(
    endTurn({ state: first, actorId: cleric }),
  ).state;
  const both = castDeathWard(nextTurn, secondCleric, cleric).state;
  const effects = damageProtections(both, cleric);
  expect(effects.map(({ sourceCombatantId }) => sourceCombatantId)).toEqual([
    cleric,
    secondCleric,
  ]);
  const saved = Result.getOrThrow(
    retainBattleRuntimeContinuation(
      battleRuntimeSessionWithState(start, both),
      null,
    ),
  );
  const restored = Result.getOrThrow(restoreBattleRuntimeContinuation(saved))
    .session.state;
  expect(damageProtections(restored, cleric)).toEqual(effects);
  const firstHit = applyBattleHitPointDamage(damageInput(restored, 3));
  expect(damageProtections(firstHit, cleric)).toEqual(effects.slice(0, 1));
  const secondHit = applyBattleHitPointDamage(damageInput(firstHit, 1));
  expect(damageProtections(secondHit, cleric)).toEqual([]);
  expect(requireCombatant(secondHit, cleric).hp).toBe(Hp(1));
});

test("eight elapsed hours expire the ward", () => {
  let state = selfWard(3);
  const ticks = requireElapsedHours(8);
  expect(damageProtections(state, cleric)[0]?.expiresAt.durationTicks).toBe(
    ticks,
  );
  for (let tick = 1; tick < ticks; tick += 1)
    state = tickBattleStateDurationEffects(state).value;
  expect(damageProtections(state, cleric)).toHaveLength(1);
  state = tickBattleStateDurationEffects(state).value;
  expect(damageProtections(state, cleric)).toEqual([]);
  expect(
    requireCombatant(applyBattleHitPointDamage(damageInput(state, 3)), cleric)
      .hp,
  ).toBe(Hp(0));
});

test("mechanical admission accepts an independent name and rejects missing or malformed protection", () => {
  expect(spellBattleSupport(spell.mechanics)).toEqual({ tag: "admitted" });
  const renamed = decodeUnitRecordSync({
    ...spell,
    id: unitId("synthetic_timed_damage_protection"),
    name: "Timed damage protection",
  });
  if (renamed.kind !== "spell") throw new Error("Expected a synthetic spell.");
  const start = startBattleRight({
    battleId: battleId("mechanical-ward-admission"),
    combatants: [
      deathWardClericSeed({ combatantId: cleric, initiative: 20 }, renamed),
      characterSeed({ combatantId: foe, initiative: 10 }),
    ],
  });
  expect(
    damageProtections(castDeathWard(start, cleric, cleric).state, cleric),
  ).toHaveLength(1);

  const mechanics = spell.mechanics;
  if (mechanics.family !== "ongoing_effect")
    throw new Error("Expected ongoing Death Ward mechanics.");
  const [first, ...rest] = mechanics.operations;
  if (first.effect.kind !== "prevent_drop_to_0_hp")
    throw new Error("Expected damage protection.");
  expect(
    spellBattleSupport({ ...mechanics, operations: [first] }),
  ).toMatchObject({ tag: "rejected" });
  expect(
    spellBattleSupport({
      ...mechanics,
      operations: [
        { ...first, effect: { ...first.effect, replacementHp: 2 } },
        ...rest,
      ],
    }),
  ).toMatchObject({ tag: "rejected" });
  expect(
    spellBattleSupport({ ...mechanics, range: { kind: "self" } }),
  ).toMatchObject({ tag: "rejected" });
});

test("an invalid target spends neither the Magic Action nor the slot and an expended slot blocks a later cast", () => {
  const state = startBattleRight({
    battleId: battleId("ward-cast-admission"),
    combatants: [
      deathWardClericSeed({ combatantId: cleric, initiative: 20 }),
      characterSeed({ combatantId: foe, initiative: 10 }),
    ],
  });
  const subject = discoverDeathWardCast(state, cleric);
  const target = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const request = target.spellTargetSpatialFactRequest;
  expect(request).toBeDefined();
  if (request === undefined)
    throw new Error("Expected a spell targeting request.");
  const rejected = resolveBattleSubject({
    state,
    subject,
    fills: [
      targetFill(target, foe, [
        {
          kind: "spellTarget",
          casterId: cleric,
          targetId: foe,
          sourceProcedureRef: request.sourceProcedureRef,
          distanceFeet: movementFeet(6),
        },
      ]),
    ],
  });
  expect(rejected.tag).toBe("invalid");
  expect(snapshotBattle(state).turn.actionTakenThisTurn).toBe(false);

  const cast = castDeathWard(state, cleric, cleric);
  const otherTurn = requireResolved(
    endTurn({ state: cast.state, actorId: cleric }),
  ).state;
  const nextTurn = requireResolved(
    endTurn({ state: otherTurn, actorId: foe }),
  ).state;
  expect(
    discoverBattleActCandidates(nextTurn).some(
      ({ subject }) => subject.tag === "actionSpell",
    ),
  ).toBe(false);
  expect(
    resolveBattleSubject({
      state: nextTurn,
      subject,
      fills: [targetFill(target, cleric)],
    }).tag,
  ).toBe("invalid");
});

test("a ward keeps a monster at 1 HP instead of resolving Monster Death", () => {
  const state = startBattleRight({
    battleId: battleId("monster-ward"),
    combatants: [
      deathWardClericSeed({ combatantId: cleric, initiative: 20 }),
      statBlockCreatureInit({ combatantId: foe, initiative: 10, currentHp: 3 }),
    ],
  });
  const warded = castDeathWard(state, cleric, foe).state;
  const damaged = applyBattleHitPointDamage(damageInput(warded, 100, foe));
  expect(requireCombatant(damaged, foe).hp).toBe(1);
  expect(damageProtections(damaged, foe)).toEqual([]);
});

test("the ward withholds Relentless Endurance and preserves its resource", () => {
  const endurance = unitLibrary.requireUnit("orc_relentless_endurance");
  const state = startBattleRight({
    battleId: battleId("ward-endurance-priority"),
    combatants: [
      deathWardClericSeed({
        combatantId: cleric,
        initiative: 20,
        currentHp: 3,
        maxHp: 20,
        resources: [{ unit: endurance }],
      }),
      characterSeed({ combatantId: foe, initiative: 10 }),
    ],
  });
  expect(
    zeroHitPointReplacementChoices(state, requireCombatant(state, cleric), 3),
  ).toHaveLength(1);
  const warded = castDeathWard(state, cleric, cleric).state;
  expect(
    zeroHitPointReplacementChoices(warded, requireCombatant(warded, cleric), 3),
  ).toEqual([]);
  const damaged = applyBattleHitPointDamage(damageInput(warded, 3));
  expect(
    zeroHitPointReplacementChoices(
      damaged,
      requireCombatant(damaged, cleric),
      1,
    ),
  ).toHaveLength(1);
});

test("damage that consumes the ward still breaks Concentration on a failed save", () => {
  const state = selfWard(3);
  const target = {
    ...requireCombatant(state, cleric),
    concentration: {
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        "other-concentration",
      ),
      effectKind: "spellEffect" as const,
    },
  };
  const concentratingState = {
    ...state,
    combatants: new Map(state.combatants).set(cleric, target),
  };
  const hole = concentrationSavingThrowHole(concentratingState, target, 3);
  if (hole === null) throw new Error("Expected a Concentration save.");
  const fill = concentrationSavingThrowFill(hole, {
    succeeded: false,
    naturalD20: 1,
  });
  if (fill.kind !== "concentrationSavingThrow")
    throw new Error("Expected a Concentration fill.");
  const damaged = applyBattleHitPointDamage({
    ...damageInput(concentratingState, 3),
    concentrationSavingThrow: fill,
  });
  expect(requireCombatant(damaged, cleric)).toMatchObject({
    hp: 1,
    concentration: null,
  });
  expect(damageProtections(damaged, cleric)).toHaveLength(0);
});

test("Antimagic Field suppresses a tracked ward without spending it and the ward resumes after teardown", () => {
  const state = startBattleRight({
    battleId: battleId("ward-antimagic"),
    combatants: [
      deathWardClericSeed({
        combatantId: cleric,
        initiative: 20,
        currentHp: 3,
        maxHp: 20,
      }),
      characterSeed({
        combatantId: foe,
        initiative: 10,
        classLevel: 15,
        spellcasting: {
          ...wizardSpellcasting({
            preparedSpells: [spellRecord("antimagic_field")],
            cantrips: [],
          }),
          spellSlots: [{ spellLevel: 8, count: 1 }],
        },
      }),
    ],
  });
  const warded = castDeathWard(state, cleric, cleric).state;
  const [ward] = damageProtections(warded, cleric);
  if (ward === undefined) throw new Error("Expected a live ward.");
  const nextTurn = requireResolved(
    endTurn({ state: warded, actorId: cleric }),
  ).state;
  const act = discoverBattleActCandidates(nextTurn).find(
    ({ subject }) => subject.tag === "actionSpell" && subject.actorId === foe,
  );
  if (act === undefined) throw new Error("Expected Antimagic Field.");
  const { subject } = act;
  const hole = requireHole(
    resolveBattleSubject({ state: nextTurn, subject, fills: [] }),
    "spellAreaChoice",
  );
  const suppressed = requireResolved(
    resolveBattleSubject({
      state: nextTurn,
      subject,
      fills: [
        {
          kind: "spellAreaChoice",
          holeId: hole.holeId,
          value: {
            kind: "magicSuppressionSelfEmanation",
            areaId: battleAreaId("ward-suppression"),
            auraMembership: {
              kind: "magicSuppressionEmanationMembership",
              originIncluded: true,
              nonOriginCombatantIds: [cleric],
            },
            affectedOngoingSpellEffects: [
              {
                kind: "magicSuppressionAffectedOngoingSpellEffect",
                effect: {
                  kind: "spellActiveEffect",
                  activeEffectKind: ward.kind,
                  effectRef: ward.effectRef,
                },
                sourceKind: "ordinarySpell",
              },
            ],
          },
        },
      ],
    }),
  ).state;
  const ineffective = prepareBattleHitPointDamage(damageInput(suppressed, 3));
  expect(ineffective.targetReducedToZeroHitPoints).toBe(true);
  expect(requireCombatant(ineffective.state, cleric).hp).toBe(0);
  expect(
    damageProtections(ineffective.state, cleric).map(
      ({ effectRef }) => effectRef,
    ),
  ).toEqual([ward.effectRef]);

  const elapsed = tickBattleStateDurationEffects(suppressed).value;
  const [aged] = damageProtections(elapsed, cleric);
  expect(aged?.expiresAt.durationTicks).toBe(
    (damageProtections(suppressed, cleric)[0]?.expiresAt.durationTicks ?? 0) -
      1,
  );
  const resumed = breakBattleConcentration(elapsed, foe);
  const intercepted = prepareBattleHitPointDamage(damageInput(resumed, 3));
  expect(intercepted.targetReducedToZeroHitPoints).toBe(false);
  expect(requireCombatant(intercepted.state, cleric).hp).toBe(1);
  expect(damageProtections(intercepted.state, cleric)).toEqual([]);
});

test("ward prevention offers no Dark One's Blessing receipt, but the later reduction to zero does", () => {
  const blessing = unitLibrary.requireUnit("warlock_dark_ones_blessing");
  const classLevels = [{ className: "warlock", level: classLevel(3) }] as const;
  const start = startBattleRight({
    battleId: battleId("ward-blessing-occurrence"),
    combatants: [
      deathWardClericSeed({
        combatantId: cleric,
        initiative: 20,
        currentHp: 3,
        maxHp: 20,
      }),
      characterSeed({
        combatantId: foe,
        initiative: 10,
        classLevels,
        tempHp: 8,
        d20Statistics: testCharacterD20Statistics({ cha: 16 }),
        characterUnitRefs: [supportedBattleUnitRef(blessing)],
        unitFeatures: [
          characterBattleFeatureInitForTest(blessing, classLevels),
        ],
      }),
    ],
  });
  const warded = castDeathWard(start, cleric, cleric).state;
  const first = resolveDamageRelationshipApplication({
    application: { ...damageInput(warded, 3), damageSourceId: foe },
    damageEventHoleId: holeId("ward-intercepted-hit"),
    fills: [],
  });
  if (first.tag !== "ok")
    throw new Error(
      "Ward interception must settle without a Blessing question or receipt.",
    );
  expect(requireCombatant(first.state, cleric).hp).toBe(1);
  expect(requireCombatant(first.state, foe).tempHp).toBe(8);

  const application = { ...damageInput(first.state, 1), damageSourceId: foe };
  const damageEventHoleId = holeId("ordinary-hit-after-ward");
  const second = resolveDamageRelationshipApplication({
    application,
    damageEventHoleId,
    fills: [],
  });
  if (second.tag !== "needsHoles")
    throw new Error("Expected a Blessing relationship question.");
  const relation = second.holes.find(
    (hole) => hole.kind === "damageRelationshipDecisions",
  );
  if (relation === undefined)
    throw new Error("Expected a damage relationship hole.");
  expect(relation.questions).toMatchObject([
    {
      kind: "enemyZeroHitPointTemporaryHitPoints",
      beneficiaryId: foe,
      targetId: cleric,
    },
  ]);
  const answer = {
    kind: "damageRelationshipDecisions" as const,
    holeId: relation.holeId,
    answers: [
      { questionId: relation.questions[0].questionId, answer: true },
    ] as const,
  };
  const pending = resolveDamageRelationshipApplication({
    application,
    damageEventHoleId,
    fills: [answer],
  });
  if (pending.tag !== "needsHoles")
    throw new Error("Expected a Temporary HP receipt.");
  const receipt = pending.holes.find(
    (hole) => hole.kind === "temporaryHitPointChoice",
  );
  if (receipt === undefined)
    throw new Error("Expected a Blessing receipt choice.");
  expect(receipt).toMatchObject({
    existingTemporaryHitPoints: 8,
    grantedTemporaryHitPoints: 6,
  });
  const completed = resolveDamageRelationshipApplication({
    application,
    damageEventHoleId,
    fills: [
      answer,
      {
        kind: "temporaryHitPointChoice",
        holeId: receipt.holeId,
        value: "replaceWithGranted",
      },
    ],
  });
  if (completed.tag !== "ok")
    throw new Error("Expected the Blessing receipt to settle.");
  expect(requireCombatant(completed.state, cleric).hp).toBe(0);
  expect(requireCombatant(completed.state, foe).tempHp).toBe(6);
});

test("public Sacred Flame damage triggers the same ward", () => {
  const state = startBattleRight({
    battleId: battleId("ward-sacred-flame"),
    combatants: [
      deathWardClericSeed({
        combatantId: cleric,
        initiative: 20,
        currentHp: 3,
        maxHp: 20,
      }),
      characterSeed({
        combatantId: foe,
        initiative: 10,
        spellcasting: {
          ...wizardSpellcasting({
            cantrips: [spellRecord("sacred_flame")],
            preparedSpells: [],
            spellSlots: [],
          }),
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "cleric",
            abilityModifier: 3,
          },
        },
      }),
    ],
  });
  const warded = castDeathWard(state, cleric, cleric).state;
  const active = requireResolved(
    endTurn({ state: warded, actorId: cleric }),
  ).state;
  const act = discoverBattleActCandidates(active).find(
    ({ subject }) => subject.tag === "actionSpell" && subject.actorId === foe,
  );
  if (act === undefined) throw new Error("Expected Sacred Flame.");
  const { subject } = act;
  const target = requireHole(
    resolveBattleSubject({ state: active, subject, fills: [] }),
    "targetChoice",
  );
  const selected = targetFill(target, cleric);
  const save = requireHole(
    resolveBattleSubject({ state: active, subject, fills: [selected] }),
    "savingThrowOutcome",
  );
  const failedSave = savingThrowOutcomeFill(save, [
    { targetId: cleric, succeeded: false, withoutRoll: true },
  ]);
  const damage = requireHole(
    resolveBattleSubject({
      state: active,
      subject,
      fills: [selected, failedSave],
    }),
    "rolledDice",
  );
  const result = requireResolved(
    resolveBattleSubject({
      state: active,
      subject,
      fills: [selected, failedSave, damageRollFill(damage, 6)],
    }),
  );
  expect(requireCombatant(result.state, cleric).hp).toBe(1);
  expect(damageProtections(result.state, cleric)).toEqual([]);
});

/** The ward's target chosen for a Dispel Magic from a slot of this level. */
function dispelledWardTarget(slotLevel: number) {
  const state = startBattleRight({
    battleId: battleId("ward-dispel"),
    combatants: [
      deathWardClericSeed({
        combatantId: cleric,
        initiative: 20,
        currentHp: 3,
        maxHp: 20,
      }),
      characterSeed({
        combatantId: foe,
        initiative: 10,
        classLevel: 7,
        spellcasting: wizardSpellcasting({
          cantrips: [],
          preparedSpells: [spellRecord("dispel_magic")],
          spellSlots: [{ spellLevel: slotLevel, count: 1 }],
        }),
      }),
    ],
  });
  const warded = castDeathWard(state, cleric, cleric).state;
  const active = requireResolved(
    endTurn({ state: warded, actorId: cleric }),
  ).state;
  const act = discoverBattleActCandidates(active).find(
    ({ subject }) => subject.tag === "actionSpell" && subject.actorId === foe,
  );
  if (act === undefined) throw new Error("Expected Dispel Magic.");
  const { subject } = act;
  const hole = requireHole(
    resolveBattleSubject({ state: active, subject, fills: [] }),
    "ongoingSpellTargetChoice",
  );
  const target = { kind: "combatant", combatantId: cleric } as const;
  return resolveBattleSubject({
    state: active,
    subject,
    fills: [
      {
        kind: "ongoingSpellTargetChoice",
        holeId: hole.holeId,
        value: target,
        spatialFacts: [
          {
            kind: "ongoingSpellTargetWithinRange",
            casterId: foe,
            sourceProcedureRef: hole.procedureRef,
            target,
            rangeFeet: movementFeet(120),
          },
        ],
      },
    ],
  });
}

test("a fourth-level Dispel Magic ends the ward on its target", () => {
  const result = requireResolved(dispelledWardTarget(4));
  expect(damageProtections(result.state, cleric)).toEqual([]);
  expect(requireCombatant(result.state, cleric).hp).toBe(3);
});

test("a third-level Dispel Magic asks for a check against the ward on its target", () => {
  const asked = dispelledWardTarget(3);
  if (asked.tag !== "needsHoles" || asked.frontier.kind !== "holes")
    throw new Error("Expected the spellcasting ability check.");
  expect(requireHole(asked, "spellcastingAbilityCheck")).toMatchObject({
    dc: 14,
  });
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
    snapshot: asked.snapshot,
    subject: asked.frontier.replaySubject,
    holes: asked.frontier.holes,
  });
});
