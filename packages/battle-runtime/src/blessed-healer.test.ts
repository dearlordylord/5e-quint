// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-slot-healing-caster-recovery
import { unitId } from "@dnd/shared/game-facts";
import { Round } from "@dnd/shared/types";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Result } from "effect";
import { expect, test } from "vitest";

import {
  battleResolutionHolesForTest,
  cantripSpellInvocationRef,
  characterBattleFeatureInitForTest,
  damageRollFillWithGroups,
  requireCharacterSpellProcedureRefForTest,
} from "./battle-runtime.test-support.ts";
import {
  cureWoundsUnitId,
  massHealingTargetIds,
  massHealingWordUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  spellAct,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  battleUnitRefWithSupportProfiles,
  classLevel,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";
import {
  battleActSpellPresentation,
  type BattleResolutionInput,
  type BattleRuntimeSession,
  type BattleUnitRef,
} from "./index.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { allocateBattleEffectOccurrenceForCreature } from "./effect-execution-ref.ts";

const blessedHealer = unitLibrary.requireUnit("cleric_blessed_healer");
const discipleOfLife = unitLibrary.requireUnit("cleric_disciple_of_life");
const clericLevels = [{ className: "cleric", level: classLevel(6) }] as const;

function supportedUnitRef(unit: UnitRecord): BattleUnitRef {
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  return unitRef.success;
}

function healingBattle(
  input: Parameters<typeof spellBattle>[0],
  {
    features = [blessedHealer],
    extraUnitRefs = [],
  }: {
    readonly features?: readonly UnitRecord[];
    readonly extraUnitRefs?: readonly BattleUnitRef[];
  } = {},
) {
  return spellBattle({
    casterClassLevels: clericLevels,
    casterUnitRefs: [...features.map(supportedUnitRef), ...extraUnitRefs],
    casterUnitFeatures: features.map((feature) =>
      characterBattleFeatureInitForTest(feature, [...clericLevels]),
    ),
    casterHp: 1,
    casterMaxHp: 20,
    targetHp: 1,
    targetMaxHp: 20,
    extraTargetHp: 1,
    extraTargetMaxHp: 20,
    ...input,
  });
}

function settleHealing(
  session: BattleRuntimeSession,
  subject: BattleResolutionInput["subject"],
  targets: BattleResolutionInput["fills"][number],
  dice: readonly number[],
) {
  const pending = resolveBattleSubject({
    state: session.state,
    subject,
    fills: [targets],
  });
  if (pending.tag !== "needsHoles") {
    throw new Error(`Expected healing dice, got ${pending.tag}.`);
  }
  const roll = requireHole(battleResolutionHolesForTest(pending), "rolledDice");
  const result = resolveBattleSubject({
    state: session.state,
    subject,
    fills: [targets, damageRollFillWithGroups(roll, [dice])],
  });
  if (result.tag !== "resolved") {
    throw new Error(`Expected spell settlement, got ${result.tag}.`);
  }
  return result.state.combatants;
}

test("a second-level Cure Wounds restores four HP to the caster", () => {
  const session = healingBattle({
    preparedSpells: [spellRecord(cureWoundsUnitId)],
    spellSlots: [{ spellLevel: 2, count: 1 }],
  });
  const act = spellAct({ session, spellId: cureWoundsUnitId, slotLevel: 2 });
  const targets = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    cureWoundsUnitId,
    spellCasterId,
    spellTargetId,
  );
  const combatants = settleHealing(session, act.subject, targets, [1, 1, 1, 1]);
  expect(combatants.get(spellTargetId)?.hp).toBe(8);
  expect(combatants.get(spellCasterId)?.hp).toBe(5);
});

test.each([
  { targetId: spellTargetId, expectedCasterHp: 1, expectedTargetHp: 20 },
  { targetId: spellCasterId, expectedCasterHp: 6, expectedTargetHp: 6 },
])("no caster recovery when only $targetId is targeted", (scenario) => {
  const session = healingBattle({
    preparedSpells: [spellRecord(cureWoundsUnitId)],
    targetHp: 20,
  });
  const act = spellAct({ session, spellId: cureWoundsUnitId });
  const targets = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    cureWoundsUnitId,
    spellCasterId,
    scenario.targetId,
  );
  const combatants = settleHealing(session, act.subject, targets, [1, 1]);
  expect(combatants.get(scenario.targetId)?.hp).toBe(scenario.expectedTargetHp);
  expect(combatants.get(spellCasterId)?.hp).toBe(scenario.expectedCasterHp);
});

test("Mass Healing Word grants one caster recovery across two wounded targets", () => {
  const secondTargetId = massHealingTargetIds[1];
  if (secondTargetId === undefined) {
    throw new Error("Mass healing fixture requires a second target.");
  }
  const session = healingBattle({
    preparedSpells: [spellRecord(massHealingWordUnitId)],
    spellSlots: [{ spellLevel: 3, count: 1 }],
    extraTargetIds: [secondTargetId],
  });
  const act = bonusSpellAct({
    session,
    spellId: massHealingWordUnitId,
    slotLevel: 3,
  });
  const targets = spellTargetListFill(
    requireHole(act.initialHoles, "spellTargetList"),
    spellCasterId,
    massHealingWordUnitId,
    [spellTargetId, secondTargetId],
  );
  const combatants = settleHealing(session, act.subject, targets, [1, 1]);
  expect(combatants.get(spellTargetId)?.hp).toBe(6);
  expect(combatants.get(secondTargetId)?.hp).toBe(6);
  expect(combatants.get(spellCasterId)?.hp).toBe(6);
});

test("a Cure Wounds cast without a Spell Slot gets nothing from Disciple of Life or Blessed Healer", () => {
  const spell = spellRecord(cureWoundsUnitId);
  const source = {
    acquiredAtLevel: 3,
    className: "cleric",
    id: unitId("cleric_synthetic_healing_reserve"),
    kind: "class_feature",
    name: "Synthetic Healing Reserve",
    provenance: { kind: "synthetic-test", section: "no-slot healing" },
    mechanics: {
      family: "passive",
      grants: [
        { kind: "grant_spell_access", mode: "prepared", spellId: spell.id },
        {
          kind: "grant_spell_free_casts",
          spellId: spell.id,
          count: 1,
          resetCadence: "long_rest",
        },
      ],
    },
  } as const satisfies UnitRecord;
  const session = healingBattle(
    {
      spellSlots: [],
      casterResources: [
        {
          unit: source,
          spellAccessFreeCast: { spellId: spell.id, count: 1 },
          usesRemaining: 1,
        },
      ],
      casterFeaturePreparedSpells: [{ sourceUnitId: source.id, spell }],
    },
    {
      features: [discipleOfLife, blessedHealer],
      extraUnitRefs: [{ unit: source, supportProfiles: [] }],
    },
  );
  const act = spellAct({ session, spellId: cureWoundsUnitId });
  expect(battleActSpellPresentation(act)?.invocation.tag).toBe(
    "spellAccessFreeCast",
  );
  const target = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    cureWoundsUnitId,
    spellCasterId,
    spellTargetId,
  );
  const combatants = settleHealing(session, act.subject, target, [1, 1]);
  expect(combatants.get(spellTargetId)?.hp).toBe(6);
  expect(combatants.get(spellCasterId)?.hp).toBe(1);
});

test.each([
  { preventedId: spellTargetId, expectedTargetHp: 1 },
  { preventedId: spellCasterId, expectedTargetHp: 6 },
])(
  "no caster recovery while $preventedId cannot regain Hit Points",
  (scenario) => {
    const session = healingBattle({
      cantrips: [spellRecord("chill_touch")],
      preparedSpells: [spellRecord(cureWoundsUnitId)],
    });
    const creature = session.state.combatants.get(scenario.preventedId);
    if (creature === undefined)
      throw new Error("Expected creature in healing witness.");
    const occurrence = allocateBattleEffectOccurrenceForCreature({
      owner: creature,
      effect: {
        kind: "hitPointRegainPrevented",
        sourceProcedureRef: requireCharacterSpellProcedureRefForTest(
          session,
          spellCasterId,
          cantripSpellInvocationRef("chill_touch", "spellAttackDamage"),
        ),
        sourceCombatantId: spellCasterId,
        expiresAt: {
          kind: "endOfTurn",
          combatantId: spellCasterId,
          round: Round(2),
        },
      },
    });
    const state = {
      ...session.state,
      combatants: new Map(session.state.combatants).set(scenario.preventedId, {
        ...occurrence.owner,
        activeEffects: [occurrence.effect],
      }),
    };
    const blockedSession = battleRuntimeSessionForTest({
      context: session.context,
      state,
    });
    const act = spellAct({
      session: blockedSession,
      spellId: cureWoundsUnitId,
    });
    const target = spellTargetFill(
      requireHole(act.initialHoles, "targetChoice"),
      cureWoundsUnitId,
      spellCasterId,
      spellTargetId,
    );
    const combatants = settleHealing(
      blockedSession,
      act.subject,
      target,
      [1, 1],
    );
    expect(combatants.get(spellTargetId)?.hp).toBe(scenario.expectedTargetHp);
    expect(combatants.get(spellCasterId)?.hp).toBe(1);
  },
);
