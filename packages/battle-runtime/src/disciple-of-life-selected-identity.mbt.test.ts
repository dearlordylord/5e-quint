import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt unit-feature.spell-slot-healing-modifier
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3PUTB-03 cleric_disciple_of_life
// UNIT-IDENTITY-REPLAY: L3PUTB-03 cleric_disciple_of_life doSlotHealingModifier doNonModifierSlotHealing doNonSlotHealingExcluded doEachCreatureHealed
import { abilityModifier, Hp } from "@dnd/shared/types";
import { classSpellListForSpellcastingClassRecord } from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";

import {
  characterBattleFeatureInitForTest,
  damageRollFillWithGroups,
  type BattleState,
  type CombatantId,
} from "./battle-runtime.test-support.ts";
import { defineSelectedIdentityReplayAndQntReplay } from "./selected-identity-witness.test-support.ts";
import { mbtSpecPath } from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  clericDiscipleOfLifeUnitId,
  cureWoundsUnitId,
  massHealingTargetIds,
  massHealingWordUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
  type ActionSpellAct,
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
  battleSpellSlotHealingModifierSupportForUnit,
  battleUnitRefWithSupportProfiles,
  classLevel,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";
import {
  battleActSpellPresentation,
  discoverBattleActs,
  type BattleResolutionResult,
  type BattleUnitRef,
} from "./index.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";

type DiscipleOfLifeLastResult =
  | "init"
  | "slotHealingModifier"
  | "nonModifierSlotHealing"
  | "nonSlotHealingExcluded"
  | "eachCreatureHealed";

const DISCIPLE_OF_LIFE_SCENARIO_OUTCOME_BY_TAG = {
  Init: "init",
  SlotHealingModifier: "slotHealingModifier",
  NonModifierSlotHealing: "nonModifierSlotHealing",
  NonSlotHealingExcluded: "nonSlotHealingExcluded",
  EachCreatureHealed: "eachCreatureHealed",
} as const;

type DiscipleOfLifeProjection = {
  readonly targetHp: number;
  readonly secondTargetHp: number;
  readonly spellSlotsRemaining: number;
  readonly lastResult: DiscipleOfLifeLastResult;
};

const discipleOfLifeUnit = unitLibrary.requireUnit(clericDiscipleOfLifeUnitId);
const magicInitiateClericUnit = unitLibrary.requireUnit(
  "feat_magic_initiate_cleric",
);
const discipleOfLifeUnitRef = requireDiscipleOfLifeUnitRef();
const [secondTargetId] = massHealingTargetIds.slice(1);
if (secondTargetId === undefined) {
  throw new Error("Disciple of Life selected identity requires two targets.");
}

defineSelectedIdentityReplayAndQntReplay({
  describeLabel: "Disciple of Life selected identity replay",
  taskId: "L3PUTB-03",
  specFile: mbtSpecPath(
    import.meta.dirname,
    "battle-runtime-disciple-of-life.mbt.qnt",
  ),
  quintStateField: "qState",
  quintStateFieldPrefix: "q",
  witnessProtocolField: "protocol",
  quintFieldNames: { lastResult: "qScenarioOutcome" },
  quintVariantFieldTags: {
    lastResult: DISCIPLE_OF_LIFE_SCENARIO_OUTCOME_BY_TAG,
  },
  projectionSchema: {
    targetHp: "int",
    secondTargetHp: "int",
    spellSlotsRemaining: "int",
    lastResult: "variant",
  },
  initialProjection: projectBattleState(discipleOfLifeBattle().state, "init"),
  units: [
    {
      unitId: clericDiscipleOfLifeUnitId,
      procedures: [
        {
          actionName: "doSlotHealingModifier",
          discover: () =>
            projectBattleState(
              resolveCureWounds(discipleOfLifeBattle(), {
                targetId: spellTargetId,
                dice: [1, 1],
              }),
              "slotHealingModifier",
            ),
        },
        {
          actionName: "doNonModifierSlotHealing",
          discover: () =>
            projectBattleState(
              resolveCureWounds(healingBattleWithoutModifier(), {
                targetId: spellTargetId,
                dice: [1, 1],
              }),
              "nonModifierSlotHealing",
            ),
        },
        {
          actionName: "doNonSlotHealingExcluded",
          discover: () =>
            projectBattleState(
              resolveCureWounds(magicInitiateCureWoundsBattle(), {
                targetId: spellTargetId,
                dice: [1, 1],
                act: cureWoundsFreeCastAct,
              }),
              "nonSlotHealingExcluded",
            ),
        },
        {
          actionName: "doEachCreatureHealed",
          discover: () =>
            projectBattleState(
              resolveMassHealingWord({
                dice: [1, 1],
              }),
              "eachCreatureHealed",
            ),
        },
      ],
    },
  ],
});

function projectBattleState(
  state: BattleState,
  lastResult: DiscipleOfLifeLastResult,
): DiscipleOfLifeProjection {
  return {
    targetHp: currentHp(state, spellTargetId),
    secondTargetHp: currentHp(state, secondTargetId),
    spellSlotsRemaining: spellSlotsRemaining(state),
    lastResult,
  };
}

function discipleOfLifeBattle(): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(cureWoundsUnitId)],
    casterClassLevels: [{ className: "cleric", level: classLevel(3) }],
    casterUnitRefs: [discipleOfLifeUnitRef],
    casterUnitFeatures: [
      characterBattleFeatureInitForTest(discipleOfLifeUnit, [
        { className: "cleric", level: classLevel(3) },
      ]),
    ],
    spellSlots: [{ spellLevel: 1, count: 1 }],
    targetHp: 1,
    targetMaxHp: 20,
    extraTargetHp: 1,
    extraTargetMaxHp: 20,
    extraTargetIds: [secondTargetId],
  });
}

function healingBattleWithoutModifier(): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(cureWoundsUnitId)],
    casterClassLevels: [{ className: "cleric", level: classLevel(3) }],
    spellSlots: [{ spellLevel: 1, count: 1 }],
    targetHp: 1,
    targetMaxHp: 20,
    extraTargetHp: 1,
    extraTargetMaxHp: 20,
    extraTargetIds: [secondTargetId],
  });
}

// Magic Initiate casts its level 1 spell once without a spell slot
// (feats.md:39), so Disciple of Life does not apply (classes.md:2966).
function magicInitiateCureWoundsBattle(): BattleRuntimeSession {
  const cureWounds = spellRecord(cureWoundsUnitId);
  const cleric = unitLibrary.requireUnit("class_cleric");
  if (
    magicInitiateClericUnit.kind !== "feat" ||
    magicInitiateClericUnit.mechanics.family !== "magic_initiate" ||
    cleric.kind !== "class" ||
    cleric.className !== "cleric" ||
    cleric.spellcasting === undefined
  ) {
    throw new Error(
      "Expected Magic Initiate (Cleric) and its published spell list.",
    );
  }
  return spellBattle({
    casterClassLevels: [{ className: "cleric", level: classLevel(3) }],
    casterUnitRefs: [
      discipleOfLifeUnitRef,
      { unit: magicInitiateClericUnit, supportProfiles: [] },
    ],
    casterUnitFeatures: [
      characterBattleFeatureInitForTest(discipleOfLifeUnit, [
        { className: "cleric", level: classLevel(3) },
      ]),
    ],
    casterResources: [
      {
        unit: magicInitiateClericUnit,
        spellAccessFreeCast: { spellId: cureWounds.id, count: 1 },
        usesRemaining: 1,
      },
    ],
    casterSpellAccesses: [
      {
        source: {
          tag: "feat",
          sourceUnit: magicInitiateClericUnit,
          spellList: {
            className: "cleric",
            ...classSpellListForSpellcastingClassRecord(cleric),
          },
        },
        spellcastingAbilityModifier: abilityModifier(3),
        cantrips: [spellRecord("sacred_flame"), spellRecord("spare_the_dying")],
        levelOneSpell: cureWounds,
      },
    ],
    spellSlots: [{ spellLevel: 1, count: 1 }],
    targetHp: 1,
    targetMaxHp: 20,
    extraTargetHp: 1,
    extraTargetMaxHp: 20,
    extraTargetIds: [secondTargetId],
  });
}

function cureWoundsFreeCastAct(session: BattleRuntimeSession): ActionSpellAct {
  const act = discoverBattleActs(session).find(
    (candidate): candidate is ActionSpellAct => {
      const invocation = battleActSpellPresentation(candidate)?.invocation;
      return (
        candidate.subject.tag === "actionSpell" &&
        invocation?.spellId === cureWoundsUnitId &&
        invocation.tag === "spellAccessFreeCast"
      );
    },
  );
  if (act === undefined) {
    throw new Error("Expected the Magic Initiate free cast of Cure Wounds.");
  }
  return act;
}

function resolveCureWounds(
  session: BattleRuntimeSession,
  input: {
    readonly targetId: CombatantId;
    readonly dice: readonly number[];
    readonly act?: (session: BattleRuntimeSession) => ActionSpellAct;
  },
): BattleState {
  const act =
    input.act?.(session) ?? spellAct({ session, spellId: cureWoundsUnitId });
  const targetHole = requireHole(act.initialHoles, "targetChoice");
  const target = spellTargetFill(
    targetHole,
    cureWoundsUnitId,
    spellCasterId,
    input.targetId,
  );
  const awaitingHealing = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [target],
  });
  if (awaitingHealing.tag !== "needsHoles") {
    throw new Error(
      `Expected Cure Wounds healing roll, got ${awaitingHealing.tag}.`,
    );
  }
  const healingRoll = requireHole(
    battleResolutionHolesForTest(awaitingHealing),
    "rolledDice",
  );
  return recordResolvedState(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [target, damageRollFillWithGroups(healingRoll, [input.dice])],
    }),
  );
}

function resolveMassHealingWord(input: {
  readonly dice: readonly number[];
}): BattleState {
  const session = spellBattle({
    preparedSpells: [spellRecord(massHealingWordUnitId)],
    casterClassLevels: [{ className: "cleric", level: classLevel(3) }],
    casterUnitRefs: [discipleOfLifeUnitRef],
    casterUnitFeatures: [
      characterBattleFeatureInitForTest(discipleOfLifeUnit, [
        { className: "cleric", level: classLevel(3) },
      ]),
    ],
    spellSlots: [{ spellLevel: 3, count: 1 }],
    targetHp: 1,
    targetMaxHp: 20,
    extraTargetHp: 1,
    extraTargetMaxHp: 20,
    extraTargetIds: [secondTargetId],
  });
  const act = bonusSpellAct({
    session,
    spellId: massHealingWordUnitId,
    slotLevel: 3,
  });
  const targetListHole = requireHole(act.initialHoles, "spellTargetList");
  const targets = spellTargetListFill(
    targetListHole,
    spellCasterId,
    massHealingWordUnitId,
    [spellTargetId, secondTargetId],
  );
  const awaitingHealing = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [targets],
  });
  if (awaitingHealing.tag !== "needsHoles") {
    throw new Error(
      `Expected Mass Healing Word healing roll, got ${awaitingHealing.tag}.`,
    );
  }
  const healingRoll = requireHole(
    battleResolutionHolesForTest(awaitingHealing),
    "rolledDice",
  );
  return recordResolvedState(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targets, damageRollFillWithGroups(healingRoll, [input.dice])],
    }),
  );
}

function recordResolvedState(result: BattleResolutionResult): BattleState {
  if (result.tag !== "resolved") {
    throw new Error(`Expected resolved spell healing, got ${result.tag}.`);
  }
  return result.state;
}

function currentHp(state: BattleState, combatantId: CombatantId): number {
  return Number(state.combatants.get(combatantId)?.hp ?? Hp(0));
}

function spellSlotsRemaining(state: BattleState): number {
  const caster = state.combatants.get(spellCasterId);
  if (caster?.origin.kind !== "character") {
    throw new Error("Disciple of Life witness requires a character caster.");
  }
  return (
    caster.origin.spellcasting?.spellSlots.reduce(
      (remaining, slot) => remaining + Number(slot.count - slot.expended),
      0,
    ) ?? 0
  );
}

function requireDiscipleOfLifeSupport(): Exclude<
  ReturnType<typeof battleSpellSlotHealingModifierSupportForUnit>,
  null | "unsupported"
> {
  const support =
    battleSpellSlotHealingModifierSupportForUnit(discipleOfLifeUnit);
  if (support === null || support === "unsupported") {
    throw new Error("Disciple of Life support profile is required.");
  }
  return support;
}

function requireDiscipleOfLifeUnitRef(): BattleUnitRef {
  const support = requireDiscipleOfLifeSupport();
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: parseSharedUnitId(clericDiscipleOfLifeUnitId) },
    unit: discipleOfLifeUnit,
  });
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  return { ...unitRef.success, supportProfiles: [support] };
}
