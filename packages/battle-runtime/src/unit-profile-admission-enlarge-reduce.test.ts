import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleFrontierInterruptDecisionForState,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  battleStateWithAllocatedEffectOccurrencesForTest,
  characterSpellInvocationRefForProcedureRefForTest,
  requireCharacterSpellProcedureRefForTest,
} from "./battle-runtime.test-support.ts";
import {
  battleActSpellPresentation,
  battleActSpellSlotPresentation,
} from "./battle-act-composition.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-ENLARGE-REDUCE-CREATURE-RUNTIME enlarge_reduce
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L14G-D03-SORCERER-METAMAGIC-PARTIAL-PROFILE sorcerer_metamagic
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-creature-size-change
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.metamagic-cast-duration-and-concentration
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.metamagic-cast-governor-quickened
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CREATURE_SIZE_CHANGE_LIFECYCLE
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.METAMAGIC_EXTENDED_CAST_DURATION_CONCENTRATION
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.METAMAGIC_QUICKENED_CAST_GOVERNOR
import { abilityModifier } from "@dnd/shared-algebras/armor-class-algebra";
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import {
  characterLevel,
  movementFeet,
  PositiveInteger,
  proficiencyBonus,
  proficiencyBonusForCharacterLevel,
  resourceCount,
  Round,
  spellSlotLevel,
} from "@dnd/shared/types";
import {
  spellActivationAttachmentPath,
  spellActivationEffectPath,
  spellActivationPhasePath,
  spellDurationEndingPath,
  spellDurationExtensionPath,
  spellDurationValuePath,
  spellMaterialComponentPath,
  spellMechanicsHeaderPath,
  spellMechanicsRootPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type {
  Size,
  SpellMechanics,
  SpellRecord,
} from "@dnd/surface/surface/types";
import { describe, expect, expectTypeOf, test } from "vitest";
import { INITIAL_TURN_RESOURCES } from "./battle-reducer/battle-runtime-protocol.ts";
import { concentrationSavingThrowHole } from "./battle-reducer/damage-apply.ts";
import { combatantEffectiveSize } from "./battle-reducer/druid-wild-shape.ts";
import { collectedAbilityCheckRollMode } from "./battle-reducer/ability-check-roll-mode-collector.ts";
import {
  EXTENDED_METAMAGIC_EFFECT_KIND,
  QUICKENED_METAMAGIC_EFFECT_KIND,
} from "./battle-reducer/metamagic.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowTargetModifiers,
} from "./battle-reducer/saving-throw-modifier-collector.ts";
import {
  characterBattleResourceIsPointPool,
  type CharacterBattleMetamagicOptionFact,
} from "./character-battle-resources.ts";
import {
  SPELL_CAST_REACTION_FACTS_HOLE_ID,
  type BattleFill,
  type BattleInterruptSubject,
  type BattleInterruptProcedureChoice,
} from "./index.ts";
import {
  enlargeReduceUnitId,
  levitateUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
  type ActionSpellAct,
  type BonusActionSpellAct,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
  requireResultHole,
  interruptDecisionFill,
  weaponAttackSubject,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  knownWillingSpellTargetFill,
  savingThrowOutcomeFill,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  decodeSpellRecordForTest,
  spellAdmissionSource,
  spellRecord,
} from "./unit-profile-admission-spell-record.test-support.ts";
import {
  battleSpellExecutionSourceFromAdmission,
  type BattleSpellAdmissionSource,
} from "./battle-state-execution.ts";
import type { SpellMechanicsAdmissionSource } from "./battle-reducer/spell-procedure-profiles/spell-mechanics-admission.ts";
import {
  creatureSizeChangeProfile,
  creatureSizeDecreaseProfile,
} from "./battle-reducer/spell-procedure-profiles/creature-size-change.ts";
import { spellAdmissionContextFor } from "./battle-reducer/spell-procedure-profiles/admission-context.ts";
import {
  breakBattleConcentration,
  discoverBattleActs,
  elapsedTimeTicks,
  resolveBattleInterrupt,
  resolveBattleSubject,
  inspectRegisteredSpellMechanicsForTest,
  spellSlotInvocationRef,
  type BattleRuntimeSession,
  type BattleState,
} from "./unit-profile-admission.test-support.ts";

type ActivationSpellMechanics = Extract<
  SpellMechanics,
  { readonly family: "activation" }
>;

function enlargeReduceMechanics(): ActivationSpellMechanics {
  const mechanics = spellRecord(enlargeReduceUnitId).mechanics;
  if (mechanics.family !== "activation")
    throw new Error("Expected Enlarge/Reduce activation mechanics.");
  return mechanics;
}

function syntheticCreatureSizeChangeRecord(
  mechanics: ActivationSpellMechanics,
): SpellRecord {
  return decodeSpellRecordForTest({
    id: "synthetic_creature_size_change",
    kind: "spell",
    name: "Synthetic Creature Size Change",
    provenance: {
      kind: "synthetic-test",
      section: "synthetic_creature_size_change",
    },
    mechanics,
  });
}

function syntheticActivationRecord(
  mechanics: ActivationSpellMechanics,
  section: string,
): SpellRecord {
  return decodeSpellRecordForTest({
    id: `synthetic_${section}`,
    kind: "spell",
    name: `Synthetic ${section}`,
    provenance: { kind: "synthetic-test", section },
    mechanics,
  });
}

function mechanicsSource(
  source: BattleSpellAdmissionSource,
): SpellMechanicsAdmissionSource {
  return {
    mechanics: source.mechanics,
    spellDefinitionRuleFacts: source.spellDefinitionRuleFacts,
  };
}

function malformedCreatureSizeChangeSource(
  mutate: (mechanics: ActivationSpellMechanics) => void,
): SpellMechanicsAdmissionSource {
  const source = spellAdmissionSource(spellRecord(enlargeReduceUnitId));
  const mechanics = structuredClone(enlargeReduceMechanics());
  mutate(mechanics);
  return { ...mechanicsSource(source), mechanics };
}

function creatureSizeAct(
  procedure: "creatureSizeIncrease" | "creatureSizeDecrease",
): {
  readonly session: ReturnType<typeof spellBattle>;
  readonly act: ActionSpellAct;
} {
  const spell = spellRecord(enlargeReduceUnitId);
  const session = spellBattle({
    preparedSpells: [spell],
    spellSlots: [{ spellLevel: 2, count: 1 }],
  });
  return { session, act: creatureSizeActInSession(session, procedure) };
}

function creatureSizeActInSession(
  session: ReturnType<typeof spellBattle>,
  procedure: "creatureSizeIncrease" | "creatureSizeDecrease",
): ActionSpellAct {
  const act = discoverBattleActs(session).find(
    (candidate): candidate is ActionSpellAct =>
      candidate.subject.tag === "actionSpell" &&
      battleActSpellPresentation(candidate)?.invocation.tag === "spellSlot" &&
      battleActSpellPresentation(candidate)?.invocation.spellId ===
        enlargeReduceUnitId &&
      battleActSpellPresentation(candidate)?.invocation.procedure === procedure,
  );
  expect(act).toBeDefined();
  if (act === undefined) {
    throw new Error(`Expected ${procedure} spell act.`);
  }
  return act;
}

function extendedCreatureSizeAct(
  procedure: "creatureSizeIncrease" | "creatureSizeDecrease",
): {
  readonly session: ReturnType<typeof spellBattle>;
  readonly act: ActionSpellAct;
} {
  const spell = spellRecord(enlargeReduceUnitId);
  const session = spellBattle({
    preparedSpells: [spell],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    casterClassLevels: [{ className: "sorcerer", level: 2 }],
    casterResources: [
      {
        unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
        pointsRemaining: resourceCount(2),
      },
    ],
    casterMetamagic: {
      sorceryPointResourceUnitId: parseSharedUnitId("sorcerer_font_of_magic"),
      spellUseLimit: "one_per_spell_unless_option_allows_stacking",
      knownOptions: [extendedMetamagicOption()],
    },
  });
  const act = discoverBattleActs(session).find(
    (candidate): candidate is ActionSpellAct =>
      candidate.subject.tag === "actionSpell" &&
      battleActSpellPresentation(candidate)?.invocation.tag === "spellSlot" &&
      battleActSpellPresentation(candidate)?.invocation.spellId ===
        enlargeReduceUnitId &&
      battleActSpellPresentation(candidate)?.invocation.procedure ===
        procedure &&
      candidate.subject.metamagic?.some(
        (selection) => selection.effectKind === EXTENDED_METAMAGIC_EFFECT_KIND,
      ) === true,
  );
  expect(act).toBeDefined();
  if (act === undefined) {
    throw new Error(`Expected Extended ${procedure} spell act.`);
  }
  return { session, act };
}

function quickenedCreatureSizeAct(input?: {
  readonly targetCanCounterspell?: true;
  readonly castSlotLevel?: 2 | 4;
  readonly procedure?: "creatureSizeIncrease" | "creatureSizeDecrease";
}): {
  readonly session: ReturnType<typeof spellBattle>;
  readonly act: BonusActionSpellAct;
} {
  const spell = spellRecord(enlargeReduceUnitId);
  const castSlotLevel = input?.castSlotLevel ?? 2;
  const casterLevel = castSlotLevel === 4 ? 7 : 3;
  const session = spellBattle({
    preparedSpells: [spell],
    spellSlots: [{ spellLevel: castSlotLevel, count: 1 }],
    casterClassLevels: [{ className: "sorcerer", level: casterLevel }],
    casterProficiencyBonus: proficiencyBonusForCharacterLevel(
      characterLevel(casterLevel),
    ),
    casterResources: [
      {
        unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
        pointsRemaining: resourceCount(2),
      },
    ],
    casterMetamagic: {
      sorceryPointResourceUnitId: parseSharedUnitId("sorcerer_font_of_magic"),
      spellUseLimit: "one_per_spell_unless_option_allows_stacking",
      knownOptions: [quickenedMetamagicOption()],
    },
    ...(input?.targetCanCounterspell === true
      ? {
          targetSpellcasting: {
            spellcastingSource: {
              tag: "classSpellcasting",
              className: "wizard",
              abilityModifier: abilityModifier(3),
            },
            proficiencyBonus: proficiencyBonus(2),
            canCastSpells: true,
            cantrips: [],
            preparedSpells: [spellRecord("counterspell")],
            featurePreparedSpells: [],
            spellAccesses: [],
            spellbookRitualSpellAccesses: [],
            invocationSpellAccesses: [],
            spellSlots: [{ spellLevel: 3, count: 1 }],
          },
        }
      : {}),
  });
  const act = discoverBattleActs(session).find(
    (candidate): candidate is BonusActionSpellAct =>
      candidate.subject.tag === "bonusActionSpell" &&
      battleActSpellPresentation(candidate)?.invocation.spellId ===
        enlargeReduceUnitId &&
      battleActSpellPresentation(candidate)?.invocation.procedure ===
        (input?.procedure ?? "creatureSizeIncrease") &&
      candidate.subject.metamagic?.some(
        (selection) => selection.effectKind === QUICKENED_METAMAGIC_EFFECT_KIND,
      ) === true,
  );
  expect(act).toBeDefined();
  if (act === undefined) {
    throw new Error(
      `Expected Quickened ${input?.procedure ?? "creatureSizeIncrease"} spell act.`,
    );
  }
  return { session, act };
}

describe("creature size-change static mechanics admission", () => {
  test("projects both creature modes with exact partial-root evidence", () => {
    const source = spellAdmissionSource(spellRecord(enlargeReduceUnitId));
    const increase = creatureSizeChangeProfile.admitMechanics(
      mechanicsSource(source),
    );
    const decrease = creatureSizeDecreaseProfile.admitMechanics(
      mechanicsSource(source),
    );

    expect(increase.tag).toBe("supported");
    expect(decrease.tag).toBe("supported");
    if (increase.tag !== "supported" || decrease.tag !== "supported") return;
    expectTypeOf(increase.admitted.facts.duration.upTo.amount).toEqualTypeOf<
      PositiveInteger & 1
    >();
    expectTypeOf(decrease.admitted.facts.duration.upTo.amount).toEqualTypeOf<
      PositiveInteger & 1
    >();
    expect(increase.admitted.facts).toMatchObject({
      level: 2,
      rangeFeet: 30,
      duration: {
        kind: "concentration",
        upTo: { amount: 1, unit: "minute" },
      },
      ability: "con",
      dc: { kind: "caster_spell_save_dc" },
      direction: "increase",
    });
    expect(decrease.admitted.facts).toMatchObject({
      level: 2,
      rangeFeet: 30,
      duration: {
        kind: "concentration",
        upTo: { amount: 1, unit: "minute" },
      },
      ability: "con",
      dc: { kind: "caster_spell_save_dc" },
      direction: "decrease",
    });
    const evidence = {
      consumed: [
        spellMechanicsHeaderPath("level"),
        spellMechanicsHeaderPath("school"),
        spellMechanicsHeaderPath("range"),
        spellMechanicsHeaderPath("components"),
        spellMechanicsHeaderPath("duration"),
        spellMechanicsHeaderPath("castingTime"),
        spellMechanicsHeaderPath("family"),
        spellDurationValuePath(),
        spellActivationPhasePath(PositiveInteger(1)),
        spellActivationEffectPath(PositiveInteger(1), PositiveInteger(1)),
      ],
      unowned: [spellActivationAttachmentPath(PositiveInteger(1))],
    };
    expect(increase.admitted.evidence).toEqual(evidence);
    expect(decrease.admitted.evidence).toEqual(evidence);

    const session = spellBattle({
      preparedSpells: [],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const actor = session.state.combatants.get(spellCasterId);
    if (actor === undefined) throw new Error("Expected the spell caster.");
    const context = spellAdmissionContextFor(actor, session.state);
    if (context === null) throw new Error("Expected spell admission context.");
    const castContext = {
      ...context,
      castingSource: source.castingSource,
      spellCastOptions: [
        {
          spellLevel: spellSlotLevel(1),
          payment: { tag: "slot" as const, slotPool: "spellcasting" as const },
        },
        {
          spellLevel: spellSlotLevel(2),
          payment: { tag: "slot" as const, slotPool: "spellcasting" as const },
        },
      ],
    };
    const executionSource = battleSpellExecutionSourceFromAdmission(source);
    const increaseInvocations = increase.admitted.admit(
      executionSource,
      castContext,
    );
    const decreaseInvocations = decrease.admitted.admit(
      executionSource,
      castContext,
    );
    expect(increaseInvocations).toHaveLength(1);
    expect(decreaseInvocations).toHaveLength(1);
    expect(increaseInvocations[0]).toMatchObject({
      procedure: "creatureSizeIncrease",
      ability: "con",
      rangeFeet: 30,
      activeEffect: {
        kind: "spellCreatureSizeChange",
        direction: "increase",
        expiresAt: { kind: "concentration", durationTicks: 10 },
      },
    });
    expect(decreaseInvocations[0]).toMatchObject({
      procedure: "creatureSizeDecrease",
      activeEffect: {
        kind: "spellCreatureSizeChange",
        direction: "decrease",
      },
    });
    expect(increaseInvocations[0]?.spell).not.toHaveProperty("mechanics");
    expect(decreaseInvocations[0]?.spell).not.toHaveProperty("mechanics");
  });

  test("admits renamed synthetic mechanics without authored identity dispatch", () => {
    const original = spellAdmissionSource(spellRecord(enlargeReduceUnitId));
    const renamedMechanics = structuredClone(enlargeReduceMechanics());
    const phase = renamedMechanics.phases[0];
    if (
      phase?.kind !== "save_gate" ||
      phase.onFail.kind !== "choose_effect_mode"
    )
      throw new Error("Expected the creature size-change mode choice.");
    Reflect.set(phase.onFail, "label", "Synthetic size choice");
    const renamedOptions = [...phase.onFail.options]
      .reverse()
      .map((option, index) => ({
        ...option,
        id: `synthetic_mode_${index + 1}`,
        displayName: `Synthetic Mode ${index + 1}`,
        effects: [...option.effects].reverse(),
      }));
    Reflect.set(phase.onFail, "options", renamedOptions);
    const renamed = spellAdmissionSource(
      syntheticCreatureSizeChangeRecord(renamedMechanics),
    );
    const session = spellBattle({
      preparedSpells: [],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const actor = session.state.combatants.get(spellCasterId);
    if (actor === undefined) throw new Error("Expected the spell caster.");
    const context = spellAdmissionContextFor(actor, session.state);
    if (context === null) throw new Error("Expected spell admission context.");
    const castContext = {
      ...context,
      castingSource: original.castingSource,
      spellCastOptions: [
        {
          spellLevel: spellSlotLevel(2),
          payment: { tag: "slot" as const, slotPool: "spellcasting" as const },
        },
      ],
    };

    for (const profile of [
      creatureSizeChangeProfile,
      creatureSizeDecreaseProfile,
    ] as const) {
      const originalResult = profile.admitMechanics(mechanicsSource(original));
      const renamedResult = profile.admitMechanics(mechanicsSource(renamed));
      expect(originalResult.tag).toBe("supported");
      expect(renamedResult.tag).toBe("supported");
      if (
        originalResult.tag !== "supported" ||
        renamedResult.tag !== "supported"
      )
        continue;
      expect(renamedResult.admitted.facts).toEqual(
        originalResult.admitted.facts,
      );
      expect(renamedResult.admitted.evidence).toEqual(
        originalResult.admitted.evidence,
      );
      const originalInvocation = originalResult.admitted.admit(
        battleSpellExecutionSourceFromAdmission(original),
        castContext,
      )[0];
      const renamedInvocation = renamedResult.admitted.admit(
        battleSpellExecutionSourceFromAdmission(renamed),
        castContext,
      )[0];
      expect(originalInvocation).toBeDefined();
      expect(renamedInvocation).toBeDefined();
      if (originalInvocation === undefined || renamedInvocation === undefined)
        continue;
      const { spell: _originalSpell, ...originalExecution } =
        originalInvocation;
      const { spell: _renamedSpell, ...renamedExecution } = renamedInvocation;
      expect(renamedExecution).toEqual(originalExecution);
      expect(renamedInvocation.spell).not.toHaveProperty("mechanics");
    }
  });

  test("distinguishes creature size-change ownership from unrelated activation roots", () => {
    const canonicalLevitate = spellAdmissionSource(spellRecord(levitateUnitId));
    if (canonicalLevitate.mechanics.family !== "activation") {
      throw new Error("Expected Levitate activation mechanics.");
    }
    const renamedLevitate = spellAdmissionSource(
      syntheticActivationRecord(
        structuredClone(canonicalLevitate.mechanics),
        "levitate-ownership-control",
      ),
    );

    for (const source of [
      spellAdmissionSource(spellRecord("command")),
      canonicalLevitate,
      renamedLevitate,
    ]) {
      expect(
        creatureSizeChangeProfile.admitMechanics(mechanicsSource(source)),
      ).toEqual({ tag: "notRepresented" });
      expect(
        creatureSizeDecreaseProfile.admitMechanics(mechanicsSource(source)),
      ).toEqual({ tag: "notRepresented" });
    }

    for (const profile of [
      creatureSizeChangeProfile,
      creatureSizeDecreaseProfile,
    ] as const) {
      const result = profile.admitMechanics(
        malformedCreatureSizeChangeSource((mechanics) => {
          const phase = mechanics.phases[0];
          if (
            phase?.kind !== "save_gate" ||
            phase.onFail.kind !== "choose_effect_mode"
          )
            throw new Error("Expected the creature size-change mode choice.");
          Reflect.set(phase, "onFail", { kind: "none" });
        }),
      );

      expect(result.tag).toBe("unsupported");
      if (result.tag !== "unsupported") continue;
      expect(
        result.issues.map(({ failedFact, mechanicsPath }) => ({
          failedFact,
          mechanicsPath,
        })),
      ).toEqual([
        {
          failedFact: "modeChoice",
          mechanicsPath: spellActivationEffectPath(
            PositiveInteger(1),
            PositiveInteger(1),
          ),
        },
      ]);
    }
  });

  test("accumulates exact complete-root, attachment, and mode issue paths", () => {
    const result = creatureSizeChangeProfile.admitMechanics(
      malformedCreatureSizeChangeSource((mechanics) => {
        Reflect.set(mechanics, "unexpectedRootFact", true);
        Reflect.set(mechanics.components, "v", false);
        if (mechanics.duration.kind !== "concentration")
          throw new Error("Expected the concentration duration.");
        Reflect.set(mechanics.duration.upTo, "amount", 2);
        const phase = mechanics.phases[0];
        if (
          phase?.kind !== "save_gate" ||
          phase.attachment.kind !== "hole" ||
          phase.attachment.value.kind !== "target" ||
          phase.onFail.kind !== "choose_effect_mode"
        )
          throw new Error("Expected the creature size-change save gate.");
        Reflect.set(phase, "ability", "wis");
        Reflect.set(phase.attachment.value.selection, "mode", "choose_up_to");
        const objectFilter =
          "objectFilter" in phase.attachment.value.selection
            ? phase.attachment.value.selection.objectFilter
            : undefined;
        if (objectFilter === undefined)
          throw new Error("Expected the object target filter.");
        Reflect.set(objectFilter, "targetRelation", "loose");
        const increase = phase.onFail.options.find((option) =>
          option.effects.some(
            (effect) =>
              effect.kind === "modify_size_category" &&
              effect.direction === "increase",
          ),
        );
        const damage = increase?.effects.find(
          (effect) => effect.kind === "modify_damage_numeric",
        );
        if (damage?.kind !== "modify_damage_numeric")
          throw new Error("Expected the increase damage modifier.");
        Reflect.set(damage.delta, "dieSize", 6);
      }),
    );

    expect(result.tag).toBe("unsupported");
    if (result.tag !== "unsupported") return;
    expect(
      result.issues.map(({ failedFact, mechanicsPath }) => ({
        failedFact,
        mechanicsPath,
      })),
    ).toEqual([
      { failedFact: "mechanics", mechanicsPath: spellMechanicsRootPath() },
      {
        failedFact: "components",
        mechanicsPath: spellMechanicsHeaderPath("components"),
      },
      { failedFact: "durationValue", mechanicsPath: spellDurationValuePath() },
      {
        failedFact: "saveAbility",
        mechanicsPath: spellActivationPhasePath(PositiveInteger(1)),
      },
      {
        failedFact: "targetSelection",
        mechanicsPath: spellActivationAttachmentPath(PositiveInteger(1)),
      },
      {
        failedFact: "objectTarget",
        mechanicsPath: spellActivationAttachmentPath(PositiveInteger(1)),
      },
      {
        failedFact: "damageModifier",
        mechanicsPath: spellActivationEffectPath(
          PositiveInteger(1),
          PositiveInteger(1),
        ),
      },
    ]);
  });

  test("selects the characteristic mode gate after a distinct leading modal gate", () => {
    const result = creatureSizeChangeProfile.admitMechanics(
      malformedCreatureSizeChangeSource((mechanics) => {
        const characteristic = mechanics.phases[0];
        if (
          characteristic?.kind !== "save_gate" ||
          characteristic.onFail.kind !== "choose_effect_mode" ||
          characteristic.attachment.kind !== "hole" ||
          characteristic.attachment.value.kind !== "target"
        )
          throw new Error("Expected the creature size-change mode gate.");
        const leading = structuredClone(characteristic);
        if (
          leading.attachment.kind !== "hole" ||
          leading.attachment.value.kind !== "target" ||
          leading.onFail.kind !== "choose_effect_mode"
        )
          throw new Error(
            "Expected the cloned creature size-change mode gate.",
          );
        Reflect.set(leading, "ability", "wis");
        Reflect.set(leading.attachment.value.selection, "targetKinds", [
          "creature",
        ]);
        Reflect.set(leading.onFail, "options", [leading.onFail.options[0]]);
        const characteristicDamage = characteristic.onFail.options
          .flatMap(({ effects }) => effects)
          .find((effect) => effect.kind === "modify_damage_numeric");
        if (characteristicDamage?.kind !== "modify_damage_numeric")
          throw new Error("Expected characteristic size-change damage.");
        Reflect.set(characteristicDamage.delta, "dieSize", 6);
        Reflect.set(mechanics, "phases", [leading, characteristic]);
      }),
    );

    expect(result.tag).toBe("unsupported");
    if (result.tag !== "unsupported") return;
    expect(
      result.issues.map(({ failedFact, mechanicsPath }) => ({
        failedFact,
        mechanicsPath,
      })),
    ).toEqual([
      {
        failedFact: "phaseCount",
        mechanicsPath: spellActivationPhasePath(PositiveInteger(1)),
      },
      {
        failedFact: "damageModifier",
        mechanicsPath: spellActivationEffectPath(
          PositiveInteger(2),
          PositiveInteger(1),
        ),
      },
    ]);
  });

  test("selects a partial size-mode gate after an unrelated leading save gate", () => {
    const result = creatureSizeDecreaseProfile.admitMechanics(
      malformedCreatureSizeChangeSource((mechanics) => {
        const intended = mechanics.phases[0];
        if (
          intended?.kind !== "save_gate" ||
          intended.onFail.kind !== "choose_effect_mode" ||
          intended.attachment.kind !== "hole" ||
          intended.attachment.value.kind !== "target"
        )
          throw new Error("Expected the creature size-change mode gate.");
        const unrelated = structuredClone(intended);
        if (
          unrelated.attachment.kind !== "hole" ||
          unrelated.attachment.value.kind !== "target"
        )
          throw new Error("Expected the cloned unrelated save gate.");
        Reflect.set(unrelated, "ability", "wis");
        Reflect.set(unrelated.attachment.value.selection, "targetKinds", [
          "creature",
        ]);
        Reflect.set(unrelated, "onFail", { kind: "none" });
        const increase = intended.onFail.options.find((option) =>
          option.effects.some(
            (effect) =>
              effect.kind === "modify_size_category" &&
              effect.direction === "increase",
          ),
        );
        if (increase === undefined)
          throw new Error("Expected the increase size-change mode.");
        Reflect.set(intended.onFail, "options", [increase]);
        Reflect.set(mechanics, "phases", [unrelated, intended]);
      }),
    );

    expect(result.tag).toBe("unsupported");
    if (result.tag !== "unsupported") return;
    expect(
      result.issues.map(({ failedFact, mechanicsPath }) => ({
        failedFact,
        mechanicsPath,
      })),
    ).toEqual([
      {
        failedFact: "phaseCount",
        mechanicsPath: spellActivationPhasePath(PositiveInteger(1)),
      },
      {
        failedFact: "modeCount",
        mechanicsPath: spellActivationEffectPath(
          PositiveInteger(2),
          PositiveInteger(1),
        ),
      },
    ]);
  });

  test("reports unsupported material and duration children at nested paths", () => {
    const result = creatureSizeDecreaseProfile.admitMechanics(
      malformedCreatureSizeChangeSource((mechanics) => {
        Reflect.set(mechanics.components, "materialCostGp", 5);
        Reflect.set(mechanics.components, "materialConsumed", true);
        if (mechanics.duration.kind !== "concentration")
          throw new Error("Expected the concentration duration.");
        Reflect.set(mechanics.duration.upTo, "upcastTiers", [
          { atSlot: 3, amount: 2 },
        ]);
        Reflect.set(mechanics.duration, "earlyEnd", [
          { kind: "target_takes_damage" },
        ]);
      }),
    );

    expect(result.tag).toBe("unsupported");
    if (result.tag !== "unsupported") return;
    expect(
      result.issues.map(({ failedFact, mechanicsPath }) => ({
        failedFact,
        mechanicsPath,
      })),
    ).toEqual([
      {
        failedFact: "components",
        mechanicsPath: spellMechanicsHeaderPath("components"),
      },
      {
        failedFact: "components",
        mechanicsPath: spellMaterialComponentPath("cost"),
      },
      {
        failedFact: "components",
        mechanicsPath: spellMaterialComponentPath("consumption"),
      },
      {
        failedFact: "duration",
        mechanicsPath: spellMechanicsHeaderPath("duration"),
      },
      { failedFact: "durationValue", mechanicsPath: spellDurationValuePath() },
      {
        failedFact: "durationExtension",
        mechanicsPath: spellDurationExtensionPath(PositiveInteger(1)),
      },
      {
        failedFact: "durationEnding",
        mechanicsPath: spellDurationEndingPath(PositiveInteger(1)),
      },
    ]);
  });
});

describe("L12G deterministic Enlarge/Reduce creature admission", () => {
  test("rejects synthetic near-misses at the creature size-change admission boundary", () => {
    const spell = spellRecord(enlargeReduceUnitId);
    if (spell.mechanics.family !== "activation") {
      throw new Error("Expected creature size-change activation mechanics.");
    }
    const phase = spell.mechanics.phases[0];
    if (
      phase?.kind !== "save_gate" ||
      phase.onFail.kind !== "choose_effect_mode" ||
      phase.attachment.kind !== "hole" ||
      phase.attachment.value.kind !== "target" ||
      !("objectFilter" in phase.attachment.value.selection)
    ) {
      throw new Error("Expected creature size-change save-gate mechanics.");
    }
    const firstMode = phase.onFail.options[0];
    if (firstMode === undefined) {
      throw new Error("Expected a creature size-change effect mode.");
    }
    const syntheticSpells = [
      decodeSpellRecordForTest({
        ...spell,
        id: "synthetic_size_change_extra_phase",
        name: "Synthetic Size Change Extra Phase",
        provenance: {
          kind: "synthetic-test",
          section: "synthetic-size-change-extra-phase",
        },
        mechanics: {
          ...spell.mechanics,
          phases: [phase, phase],
        },
      }),
      decodeSpellRecordForTest({
        ...spell,
        id: "synthetic_size_change_target_contract",
        name: "Synthetic Size Change Target Contract",
        provenance: {
          kind: "synthetic-test",
          section: "synthetic-size-change-target-contract",
        },
        mechanics: {
          ...spell.mechanics,
          phases: [
            {
              ...phase,
              attachment: {
                ...phase.attachment,
                value: {
                  ...phase.attachment.value,
                  selection: {
                    ...phase.attachment.value.selection,
                    objectFilter: {
                      ...phase.attachment.value.selection.objectFilter,
                      targetRelation: "loose",
                    },
                  },
                },
              },
            },
          ],
        },
      }),
      decodeSpellRecordForTest({
        ...spell,
        id: "synthetic_size_change_incomplete_mode",
        name: "Synthetic Size Change Incomplete Mode",
        provenance: {
          kind: "synthetic-test",
          section: "synthetic-size-change-incomplete-mode",
        },
        mechanics: {
          ...spell.mechanics,
          phases: [
            {
              ...phase,
              onFail: {
                ...phase.onFail,
                options: [
                  {
                    ...firstMode,
                    effects: firstMode.effects.map((effect) =>
                      effect.kind === "modify_damage_numeric"
                        ? {
                            ...effect,
                            delta: {
                              ...effect.delta,
                              dieSize: 6,
                            },
                          }
                        : effect,
                    ),
                  },
                ],
              },
            },
          ],
        },
      }),
    ];

    for (const unsupported of syntheticSpells) {
      expect(inspectRegisteredSpellMechanicsForTest(unsupported).tag).toBe(
        "rejected",
      );
    }
  });

  test("Quickened Enlarge spends the Bonus Action, Spell Slot, and shared Sorcery Points without spending the Magic Action", () => {
    const { session, act } = quickenedCreatureSizeAct();
    const target = requireHole(act.initialHoles, "targetChoice");

    const resolved = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          target,
          enlargeReduceUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Quickened Enlarge cast to resolve.");
    }
    expect(resolved.state.currentTurnResources.currentHasBonusAction).toBe(
      false,
    );
    expect(canSpendAction(resolved.state.currentTurnResources, "magic")).toBe(
      true,
    );
    expect(
      resolved.state.currentTurnResources.spellSlotUsesThisTurn,
    ).toContainEqual({ kind: "committed", combatantId: spellCasterId });
    expect(
      resolved.state.currentTurnResources
        .quickenedLevelOnePlusSpellCastsThisTurn,
    ).toContain(spellCasterId);
    expect(sorceryPointsRemaining(resolved.state)).toBe(0);
    expect(
      combatantEffectiveSize(
        resolved.state,
        requireCombatant(resolved.state, spellTargetId),
      ),
    ).toBe("large");
  });

  test("Quickened Reduce uses the Bonus Action spell route and applies the willing target's size decrease", () => {
    const { session, act } = quickenedCreatureSizeAct({
      procedure: "creatureSizeDecrease",
    });
    const target = requireHole(act.initialHoles, "targetChoice");
    const resolved = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          target,
          enlargeReduceUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Quickened Reduce cast to resolve.");
    }
    expect(resolved.state.currentTurnResources.currentHasBonusAction).toBe(
      false,
    );
    expect(canSpendAction(resolved.state.currentTurnResources, "magic")).toBe(
      true,
    );
    expect(
      combatantEffectiveSize(
        resolved.state,
        requireCombatant(resolved.state, spellTargetId),
      ),
    ).toBe("small");
  });

  test("countered Quickened Enlarge spends its Bonus Action and Sorcery Points and records the same-turn governor without expending its Spell Slot", () => {
    const { session, act } = quickenedCreatureSizeAct({
      targetCanCounterspell: true,
    });
    const castingSession = withExistingCreatureSizeConcentration(session);
    const target = requireHole(act.initialHoles, "targetChoice");
    const awaitingCounterspell = resolveBattleSubject({
      state: castingSession.state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          target,
          enlargeReduceUnitId,
          spellCasterId,
          spellTargetId,
        ),
        spellCastReactionFactsFill([
          spellCastInterruptionReactionTriggerFact(
            castingSession,
            spellTargetId,
            spellCasterId,
          ),
        ]),
      ],
    });
    expect(awaitingCounterspell).toMatchObject({ tag: "needsHoles" });
    if (awaitingCounterspell.tag !== "needsHoles") {
      throw new Error("Expected Quickened Enlarge Counterspell window.");
    }
    expect(
      requireCombatant(awaitingCounterspell.state, spellCasterId).concentration,
    ).toBeNull();
    expect(
      sizeChangeEffects(awaitingCounterspell.state, spellCasterId),
    ).toEqual([]);
    const choice = requireCounterspellChoice(
      awaitingCounterspell,
      battleRuntimeSessionWithState(castingSession, awaitingCounterspell.state),
    );
    const save = requireHole(choice.initialHoles, "savingThrowOutcome");
    const countered = resolveBattleInterrupt({
      state: awaitingCounterspell.state,
      fill: interruptDecisionFill(
        requireHole(
          battleResolutionHolesForTest(awaitingCounterspell),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: spellTargetId,
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: choice.subject.procedureRef,
            fills: [
              savingThrowOutcomeFill(save, [
                {
                  targetId: spellCasterId,
                  succeeded: false,
                  withoutRoll: true as const,
                },
              ]),
            ],
          },
        },
      ),
    });

    expect(countered).toMatchObject({ tag: "resolved" });
    if (countered.tag !== "resolved") {
      throw new Error("Expected Counterspell to end Quickened Enlarge.");
    }
    expect(countered.state.currentTurnResources.currentHasBonusAction).toBe(
      false,
    );
    expect(canSpendAction(countered.state.currentTurnResources, "magic")).toBe(
      true,
    );
    expect(
      countered.state.currentTurnResources.spellSlotUsesThisTurn,
    ).not.toContainEqual({ kind: "committed", combatantId: spellCasterId });
    expect(
      countered.state.currentTurnResources.spellSlotUsesThisTurn,
    ).toContainEqual({ kind: "committed", combatantId: spellTargetId });
    expect(
      countered.state.currentTurnResources
        .quickenedLevelOnePlusSpellCastsThisTurn,
    ).toContain(spellCasterId);
    expect(sorceryPointsRemaining(countered.state)).toBe(0);
    expect(
      combatantEffectiveSize(
        countered.state,
        requireCombatant(countered.state, spellTargetId),
      ),
    ).toBe("medium");
  });

  test("declining Counterspell replays Quickened Enlarge and commits its resources once", () => {
    const { session, act } = quickenedCreatureSizeAct({
      targetCanCounterspell: true,
    });
    const target = requireHole(act.initialHoles, "targetChoice");
    const awaitingCounterspell = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          target,
          enlargeReduceUnitId,
          spellCasterId,
          spellTargetId,
        ),
        spellCastReactionFactsFill([
          spellCastInterruptionReactionTriggerFact(
            session,
            spellTargetId,
            spellCasterId,
          ),
        ]),
      ],
    });
    if (awaitingCounterspell.tag !== "needsHoles") {
      throw new Error("Expected Quickened Enlarge Counterspell window.");
    }
    const resolved = resolveBattleInterrupt({
      state: awaitingCounterspell.state,
      fill: interruptDecisionFill(
        requireHole(
          battleResolutionHolesForTest(awaitingCounterspell),
          "interruptDecision",
        ),
        { kind: "decline", responderId: spellTargetId },
      ),
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected declined Counterspell replay to resolve.");
    }
    expect(resolved.state.currentTurnResources.currentHasBonusAction).toBe(
      false,
    );
    expect(canSpendAction(resolved.state.currentTurnResources, "magic")).toBe(
      true,
    );
    expect(
      resolved.state.currentTurnResources.spellSlotUsesThisTurn,
    ).toContainEqual({ kind: "committed", combatantId: spellCasterId });
    expect(
      resolved.state.currentTurnResources
        .quickenedLevelOnePlusSpellCastsThisTurn,
    ).toEqual([spellCasterId]);
    expect(sorceryPointsRemaining(resolved.state)).toBe(0);
    expect(
      combatantEffectiveSize(
        resolved.state,
        requireCombatant(resolved.state, spellTargetId),
      ),
    ).toBe("large");
  });

  test("a failed lower-level Counterspell replays Quickened Enlarge with its rewrite and Metamagic commitment", () => {
    const { session, act } = quickenedCreatureSizeAct({
      targetCanCounterspell: true,
      castSlotLevel: 4,
    });
    const target = requireHole(act.initialHoles, "targetChoice");
    const awaitingCounterspell = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          target,
          enlargeReduceUnitId,
          spellCasterId,
          spellTargetId,
        ),
        spellCastReactionFactsFill([
          spellCastInterruptionReactionTriggerFact(
            session,
            spellTargetId,
            spellCasterId,
          ),
        ]),
      ],
    });
    if (awaitingCounterspell.tag !== "needsHoles") {
      throw new Error("Expected Quickened Enlarge Counterspell window.");
    }
    const choice = requireCounterspellChoice(
      awaitingCounterspell,
      battleRuntimeSessionWithState(session, awaitingCounterspell.state),
    );
    const save = requireHole(choice.initialHoles, "savingThrowOutcome");
    const resolved = resolveBattleInterrupt({
      state: awaitingCounterspell.state,
      fill: interruptDecisionFill(
        requireHole(
          battleResolutionHolesForTest(awaitingCounterspell),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: spellTargetId,
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: choice.subject.procedureRef,
            fills: [
              savingThrowOutcomeFill(save, [
                {
                  targetId: spellCasterId,
                  succeeded: true,
                  withoutRoll: true as const,
                },
              ]),
            ],
          },
        },
      ),
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected failed Counterspell replay to resolve.");
    }
    expect(resolved.state.currentTurnResources.currentHasBonusAction).toBe(
      false,
    );
    expect(canSpendAction(resolved.state.currentTurnResources, "magic")).toBe(
      true,
    );
    expect(
      resolved.state.currentTurnResources.spellSlotUsesThisTurn,
    ).toContainEqual({ kind: "committed", combatantId: spellCasterId });
    expect(
      resolved.state.currentTurnResources
        .quickenedLevelOnePlusSpellCastsThisTurn,
    ).toEqual([spellCasterId]);
    expect(sorceryPointsRemaining(resolved.state)).toBe(0);
    expect(
      combatantEffectiveSize(
        resolved.state,
        requireCombatant(resolved.state, spellTargetId),
      ),
    ).toBe("large");
  });

  test("admits only creature size increase and decrease spell-slot acts from the creature-or-object Surface target", () => {
    const { session } = creatureSizeAct("creatureSizeIncrease");
    const procedures = discoverBattleActs(session).flatMap((act) => {
      const presentation = battleActSpellSlotPresentation(act);
      return act.subject.tag === "actionSpell" &&
        presentation?.invocation.spellId === enlargeReduceUnitId
        ? [presentation.invocation.procedure]
        : [];
    });

    expect(procedures).toEqual([
      "creatureSizeIncrease",
      "creatureSizeDecrease",
    ]);
    expect(
      procedures.map((procedure) =>
        spellSlotInvocationRef(enlargeReduceUnitId, 2, procedure),
      ),
    ).toEqual([
      {
        tag: "spellSlot",
        spellId: enlargeReduceUnitId,
        slotLevel: 2,
        procedure: "creatureSizeIncrease",
        source: { tag: "classSpellcasting" },
      },
      {
        tag: "spellSlot",
        spellId: enlargeReduceUnitId,
        slotLevel: 2,
        procedure: "creatureSizeDecrease",
        source: { tag: "classSpellcasting" },
      },
    ]);
  });

  test("willing size increase applies size and Strength roll-mode projections", () => {
    const { session, act } = creatureSizeAct("creatureSizeIncrease");
    const state = session.state;
    const target = requireHole(act.initialHoles, "targetChoice");

    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          target,
          enlargeReduceUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Enlarge creature cast to resolve.");
    }
    const targetState = requireCombatant(resolved.state, spellTargetId);
    expect(targetState.activeEffects).toContainEqual(
      expect.objectContaining({
        kind: "spellCreatureSizeChange",
        direction: "increase",
      }),
    );
    expect(combatantEffectiveSize(resolved.state, targetState)).toBe("large");
    expect(
      collectedAbilityCheckRollMode(resolved.state, spellTargetId, "str"),
    ).toBe("advantage");
    expect(
      savingThrowTargetModifiers(
        resolved.state,
        { ability: "str", against: AGAINST_NONMAGICAL_EFFECT },
        "everyCombatant",
      ).targetRollModes,
    ).toContainEqual({ targetId: spellTargetId, rollMode: "advantage" });
  });

  test("unwilling size decrease is gated by Constitution save and records reduce floor", () => {
    const { session, act } = creatureSizeAct("creatureSizeDecrease");
    const state = session.state;
    const target = requireHole(act.initialHoles, "targetChoice");
    const needsSave = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetFill(
          target,
          enlargeReduceUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });
    const save = requireResultHole(needsSave, "savingThrowOutcome");

    const succeeded = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetFill(
          target,
          enlargeReduceUnitId,
          spellCasterId,
          spellTargetId,
        ),
        savingThrowOutcomeFill(save, [
          {
            targetId: spellTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    expect(succeeded).toMatchObject({ tag: "resolved" });
    if (succeeded.tag !== "resolved") {
      throw new Error("Expected successful Reduce save to resolve.");
    }
    expect(
      requireCombatant(succeeded.state, spellCasterId).concentration,
    ).toBeNull();
    expect(
      requireCombatant(succeeded.state, spellTargetId).activeEffects,
    ).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "spellCreatureSizeChange" }),
      ]),
    );

    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        spellTargetFill(
          target,
          enlargeReduceUnitId,
          spellCasterId,
          spellTargetId,
        ),
        savingThrowOutcomeFill(save, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Reduce creature cast to resolve.");
    }
    expect(
      requireCombatant(resolved.state, spellTargetId).activeEffects,
    ).toContainEqual(
      expect.objectContaining({
        kind: "spellCreatureSizeChange",
        direction: "decrease",
      }),
    );
  });

  test("rejects saving-throw outcomes that contradict the selected willingness facts", () => {
    const { session, act } = creatureSizeAct("creatureSizeIncrease");
    const state = session.state;
    const target = requireHole(act.initialHoles, "targetChoice");
    const unwillingTarget = spellTargetFill(
      target,
      enlargeReduceUnitId,
      spellCasterId,
      spellTargetId,
    );
    const needsSave = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [unwillingTarget],
    });
    const save = requireResultHole(needsSave, "savingThrowOutcome");

    const willingWithSave = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          target,
          enlargeReduceUnitId,
          spellCasterId,
          spellTargetId,
        ),
        savingThrowOutcomeFill(save, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    expect(willingWithSave).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Willing creature size-change targets do not make a Saving Throw.",
    });

    const wrongUnwillingSaveTarget = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        unwillingTarget,
        savingThrowOutcomeFill(save, [
          {
            targetId: spellCasterId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    expect(wrongUnwillingSaveTarget).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
  });

  test("opposite-mode recast replaces the prior creature size-change effect", () => {
    const spell = spellRecord(enlargeReduceUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 2 }],
    });
    const state = session.state;
    const enlargeAct = creatureSizeActInSession(
      session,
      "creatureSizeIncrease",
    );
    const enlargeTarget = requireHole(enlargeAct.initialHoles, "targetChoice");
    const enlarged = resolveBattleSubject({
      state,
      subject: enlargeAct.subject,
      fills: [
        knownWillingSpellTargetFill(
          enlargeTarget,
          enlargeReduceUnitId,
          spellCasterId,
          spellCasterId,
        ),
      ],
    });
    expect(enlarged).toMatchObject({ tag: "resolved" });
    if (enlarged.tag !== "resolved") {
      throw new Error("Expected Enlarge self cast to resolve.");
    }
    const enlargedCaster = requireCombatant(enlarged.state, spellCasterId);
    const enlargedEffect = sizeChangeEffects(enlarged.state, spellCasterId)[0];
    expect(enlargedEffect).toHaveProperty("effectRef");

    const recastReady = {
      ...enlarged.state,
      currentTurnResources: INITIAL_TURN_RESOURCES,
    };
    const reduceAct = creatureSizeActInSession(
      battleRuntimeSessionForTest({
        state: recastReady,
        context: session.context,
      }),
      "creatureSizeDecrease",
    );
    const reduceTarget = requireHole(reduceAct.initialHoles, "targetChoice");
    const reduced = resolveBattleSubject({
      state: recastReady,
      subject: reduceAct.subject,
      fills: [
        knownWillingSpellTargetFill(
          reduceTarget,
          enlargeReduceUnitId,
          spellCasterId,
          spellCasterId,
        ),
      ],
    });

    expect(reduced).toMatchObject({ tag: "resolved" });
    if (reduced.tag !== "resolved") {
      throw new Error("Expected Reduce recast to resolve.");
    }
    const reducedCaster = requireCombatant(reduced.state, spellCasterId);
    const reducedEffect = sizeChangeEffects(reduced.state, spellCasterId)[0];
    expect(reducedEffect).toHaveProperty("effectRef");
    const enlargedEffectRef =
      enlargedEffect !== undefined && "effectRef" in enlargedEffect
        ? enlargedEffect.effectRef
        : undefined;
    const reducedEffectRef =
      reducedEffect !== undefined && "effectRef" in reducedEffect
        ? reducedEffect.effectRef
        : undefined;
    expect(reducedEffectRef).not.toBe(enlargedEffectRef);
    expect(Number(reducedCaster.nextEffectOrdinal)).toBe(
      Number(enlargedCaster.nextEffectOrdinal) + 1,
    );
    expect(sizeChangeEffects(reduced.state, spellCasterId)).toEqual([
      expect.objectContaining({
        kind: "spellCreatureSizeChange",
        direction: "decrease",
      }),
    ]);
    expect(
      combatantEffectiveSize(
        reduced.state,
        requireCombatant(reduced.state, spellCasterId),
      ),
    ).toBe("small");
    expect(
      savingThrowTargetModifiers(
        reduced.state,
        { ability: "str", against: AGAINST_NONMAGICAL_EFFECT },
        "everyCombatant",
      ).targetRollModes.filter(
        (projection) => projection.targetId === spellCasterId,
      ),
    ).toEqual([{ targetId: spellCasterId, rollMode: "disadvantage" }]);
  });

  test("creature size projection stays within the SRD Size category bounds", () => {
    const spell = spellRecord(enlargeReduceUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
    });
    const state = session.state;
    const reduceReady = withCombatantSize(state, spellTargetId, "tiny");
    const reduceAct = creatureSizeActInSession(
      battleRuntimeSessionForTest({
        state: reduceReady,
        context: session.context,
      }),
      "creatureSizeDecrease",
    );
    const reduceTarget = requireHole(reduceAct.initialHoles, "targetChoice");
    const reduced = resolveBattleSubject({
      state: reduceReady,
      subject: reduceAct.subject,
      fills: [
        knownWillingSpellTargetFill(
          reduceTarget,
          enlargeReduceUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });
    expect(reduced).toMatchObject({ tag: "resolved" });
    if (reduced.tag !== "resolved") {
      throw new Error("Expected Tiny Reduce cast to resolve.");
    }
    expect(
      combatantEffectiveSize(
        reduced.state,
        requireCombatant(reduced.state, spellTargetId),
      ),
    ).toBe("tiny");

    const enlargeReady = withCombatantSize(state, spellTargetId, "gargantuan");
    const enlargeAct = creatureSizeActInSession(
      battleRuntimeSessionForTest({
        state: enlargeReady,
        context: session.context,
      }),
      "creatureSizeIncrease",
    );
    const enlargeTarget = requireHole(enlargeAct.initialHoles, "targetChoice");
    const enlarged = resolveBattleSubject({
      state: enlargeReady,
      subject: enlargeAct.subject,
      fills: [
        knownWillingSpellTargetFill(
          enlargeTarget,
          enlargeReduceUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });
    expect(enlarged).toMatchObject({ tag: "resolved" });
    if (enlarged.tag !== "resolved") {
      throw new Error("Expected Gargantuan Enlarge cast to resolve.");
    }
    expect(
      combatantEffectiveSize(
        enlarged.state,
        requireCombatant(enlarged.state, spellTargetId),
      ),
    ).toBe("gargantuan");
  });

  test("successful unwilling save still ends prior Concentration spell", () => {
    const spell = spellRecord(enlargeReduceUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 2 }],
    });
    const state = session.state;
    const enlargeAct = creatureSizeActInSession(
      session,
      "creatureSizeIncrease",
    );
    const enlargeTarget = requireHole(enlargeAct.initialHoles, "targetChoice");
    const enlarged = resolveBattleSubject({
      state,
      subject: enlargeAct.subject,
      fills: [
        knownWillingSpellTargetFill(
          enlargeTarget,
          enlargeReduceUnitId,
          spellCasterId,
          spellCasterId,
        ),
      ],
    });
    expect(enlarged).toMatchObject({ tag: "resolved" });
    if (enlarged.tag !== "resolved") {
      throw new Error("Expected Enlarge self cast to resolve.");
    }

    const recastReady = {
      ...enlarged.state,
      currentTurnResources: INITIAL_TURN_RESOURCES,
    };
    const reduceAct = creatureSizeActInSession(
      battleRuntimeSessionForTest({
        state: recastReady,
        context: session.context,
      }),
      "creatureSizeDecrease",
    );
    const reduceTarget = requireHole(reduceAct.initialHoles, "targetChoice");
    const needsSave = resolveBattleSubject({
      state: recastReady,
      subject: reduceAct.subject,
      fills: [
        spellTargetFill(
          reduceTarget,
          enlargeReduceUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });
    const save = requireResultHole(needsSave, "savingThrowOutcome");
    const saved = resolveBattleSubject({
      state: recastReady,
      subject: reduceAct.subject,
      fills: [
        spellTargetFill(
          reduceTarget,
          enlargeReduceUnitId,
          spellCasterId,
          spellTargetId,
        ),
        savingThrowOutcomeFill(save, [
          {
            targetId: spellTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    });

    expect(saved).toMatchObject({ tag: "resolved" });
    if (saved.tag !== "resolved") {
      throw new Error("Expected successful Reduce save to resolve.");
    }
    expect(
      requireCombatant(saved.state, spellCasterId).concentration,
    ).toBeNull();
    expect(sizeChangeEffects(saved.state, spellCasterId)).toEqual([]);
    expect(sizeChangeEffects(saved.state, spellTargetId)).toEqual([]);
  });

  test("size change adjusts affected weapon and Unarmed Strike hit damage", () => {
    const spell = spellRecord(enlargeReduceUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 2 }],
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
    });
    const state = session.state;

    const enlargeAct = creatureSizeActInSession(
      session,
      "creatureSizeIncrease",
    );
    const enlargeTarget = requireHole(enlargeAct.initialHoles, "targetChoice");
    const enlarged = resolveBattleSubject({
      state,
      subject: enlargeAct.subject,
      fills: [
        knownWillingSpellTargetFill(
          enlargeTarget,
          enlargeReduceUnitId,
          spellCasterId,
          spellCasterId,
        ),
      ],
    });
    expect(enlarged).toMatchObject({ tag: "resolved" });
    if (enlarged.tag !== "resolved") {
      throw new Error("Expected Enlarge self cast to resolve.");
    }

    expect(
      resolveAttackHitHp(
        battleRuntimeSessionForTest({
          state: {
            ...enlarged.state,
            currentTurnResources: INITIAL_TURN_RESOURCES,
          },
          context: session.context,
        }),
        "Longsword",
        [[4], [3]],
      ),
    ).toBe(5);
    expect(
      resolveAttackHitHp(
        battleRuntimeSessionForTest({
          state: {
            ...enlarged.state,
            currentTurnResources: INITIAL_TURN_RESOURCES,
          },
          context: session.context,
        }),
        "Unarmed Strike",
        [[3]],
      ),
    ).toBe(8);

    const reduceAct = creatureSizeActInSession(session, "creatureSizeDecrease");
    const reduceTarget = requireHole(reduceAct.initialHoles, "targetChoice");
    const reduced = resolveBattleSubject({
      state,
      subject: reduceAct.subject,
      fills: [
        knownWillingSpellTargetFill(
          reduceTarget,
          enlargeReduceUnitId,
          spellCasterId,
          spellCasterId,
        ),
      ],
    });
    expect(reduced).toMatchObject({ tag: "resolved" });
    if (reduced.tag !== "resolved") {
      throw new Error("Expected Reduce self cast to resolve.");
    }

    expect(
      resolveAttackHitHp(
        battleRuntimeSessionForTest({
          state: {
            ...reduced.state,
            currentTurnResources: INITIAL_TURN_RESOURCES,
          },
          context: session.context,
        }),
        "Longsword",
        [[1], [4]],
      ),
    ).toBe(11);
    expect(
      resolveAttackHitHp(
        battleRuntimeSessionForTest({
          state: {
            ...reduced.state,
            currentTurnResources: INITIAL_TURN_RESOURCES,
          },
          context: session.context,
        }),
        "Unarmed Strike",
        [[4]],
      ),
    ).toBe(11);
  });

  test("low-level injected damage interactions: Reduce damage floor applies before target resistance", () => {
    const spell = spellRecord(enlargeReduceUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
    });
    const state = session.state;
    const reduceAct = creatureSizeActInSession(session, "creatureSizeDecrease");
    const reduceTarget = requireHole(reduceAct.initialHoles, "targetChoice");
    const reduced = resolveBattleSubject({
      state,
      subject: reduceAct.subject,
      fills: [
        knownWillingSpellTargetFill(
          reduceTarget,
          enlargeReduceUnitId,
          spellCasterId,
          spellCasterId,
        ),
      ],
    });
    expect(reduced).toMatchObject({ tag: "resolved" });
    if (reduced.tag !== "resolved") {
      throw new Error("Expected Reduce self cast to resolve.");
    }

    // Reduce is admitted above; the rider and resistance are deliberately
    // injected to isolate damage-modifier ordering rather than spell admission.
    const withRider = withLowLevelInjectedDamageInteractions(
      reduced.state,
      false,
    );
    expect(
      resolveAttackHitHp(
        battleRuntimeSessionForTest({
          state: {
            ...withRider,
            currentTurnResources: INITIAL_TURN_RESOURCES,
          },
          context: session.context,
        }),
        "Longsword",
        [[1], [3], [4]],
      ),
    ).toBe(11);

    const resisted = withLowLevelInjectedDamageInteractions(
      reduced.state,
      true,
    );
    expect(
      resolveAttackHitHp(
        battleRuntimeSessionForTest({
          state: {
            ...resisted,
            currentTurnResources: INITIAL_TURN_RESOURCES,
          },
          context: session.context,
        }),
        "Longsword",
        [[1], [3], [4]],
      ),
    ).toBe(12);
  });

  test("Reduce raises a negative-modifier weapon hit to its one-damage floor", () => {
    const spell = spellRecord(enlargeReduceUnitId);
    const baseAttack = zeroAbilityWeaponAttack("weapon_longsword");
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      attack: {
        ...baseAttack,
        abilityModifier: abilityModifier(-5),
        damageAbilityModifier: abilityModifier(-5),
      },
    });
    const reduceAct = creatureSizeActInSession(session, "creatureSizeDecrease");
    const reduceTarget = requireHole(reduceAct.initialHoles, "targetChoice");
    const reduced = resolveBattleSubject({
      state: session.state,
      subject: reduceAct.subject,
      fills: [
        knownWillingSpellTargetFill(
          reduceTarget,
          enlargeReduceUnitId,
          spellCasterId,
          spellCasterId,
        ),
      ],
    });
    expect(reduced).toMatchObject({ tag: "resolved" });
    if (reduced.tag !== "resolved") {
      throw new Error("Expected Reduce self cast to resolve.");
    }

    expect(
      resolveAttackHitHp(
        battleRuntimeSessionForTest({
          state: {
            ...reduced.state,
            currentTurnResources: INITIAL_TURN_RESOURCES,
          },
          context: session.context,
        }),
        "Longsword",
        [[1], [4]],
        { total: 15, naturalD20: 18 },
      ),
    ).toBe(11);
  });

  test("Reduce subtracts from total attack-hit damage in a low-level marked-rider interaction", () => {
    const spell = spellRecord(enlargeReduceUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
    });
    const state = session.state;
    const reduceAct = creatureSizeActInSession(session, "creatureSizeDecrease");
    const reduceTarget = requireHole(reduceAct.initialHoles, "targetChoice");
    const reduced = resolveBattleSubject({
      state,
      subject: reduceAct.subject,
      fills: [
        knownWillingSpellTargetFill(
          reduceTarget,
          enlargeReduceUnitId,
          spellCasterId,
          spellCasterId,
        ),
      ],
    });
    expect(reduced).toMatchObject({ tag: "resolved" });
    if (reduced.tag !== "resolved") {
      throw new Error("Expected Reduce self cast to resolve.");
    }

    const withMarkedRider = withSyntheticMarkedDamageRider(reduced.state);
    expect(
      resolveAttackHitHp(
        battleRuntimeSessionForTest({
          state: {
            ...withMarkedRider,
            currentTurnResources: INITIAL_TURN_RESOURCES,
          },
          context: session.context,
        }),
        "Longsword",
        [[1], [4], [6]],
      ),
    ).toBe(9);
  });

  test("replacing another caster's size-change effect clears stale concentration", () => {
    const spell = spellRecord(enlargeReduceUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetPreparedSpells: [spell],
      targetSpellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [],
        preparedSpells: [spell],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      },
    });
    const state = session.state;
    const enlargeAct = creatureSizeActInSession(
      session,
      "creatureSizeIncrease",
    );
    const enlargeTarget = requireHole(enlargeAct.initialHoles, "targetChoice");
    const enlarged = resolveBattleSubject({
      state,
      subject: enlargeAct.subject,
      fills: [
        knownWillingSpellTargetFill(
          enlargeTarget,
          enlargeReduceUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });
    expect(enlarged).toMatchObject({ tag: "resolved" });
    if (enlarged.tag !== "resolved") {
      throw new Error("Expected caster Enlarge to resolve.");
    }
    expect(
      requireCombatant(enlarged.state, spellCasterId).concentration,
    ).not.toBeNull();

    const targetTurn = resolveBattleSubject({
      state: enlarged.state,
      subject: {
        tag: "runtimeCommand",
        actorId: spellCasterId,
        command: "endTurn",
      },
      fills: [],
    });
    expect(targetTurn).toMatchObject({ tag: "resolved" });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected caster end turn to resolve.");
    }

    const reduceAct = creatureSizeActInSession(
      battleRuntimeSessionForTest({
        state: targetTurn.state,
        context: session.context,
      }),
      "creatureSizeDecrease",
    );
    const reduceTarget = requireHole(reduceAct.initialHoles, "targetChoice");
    const reduced = resolveBattleSubject({
      state: targetTurn.state,
      subject: reduceAct.subject,
      fills: [
        knownWillingSpellTargetFill(
          reduceTarget,
          enlargeReduceUnitId,
          spellTargetId,
          spellTargetId,
        ),
      ],
    });
    expect(reduced).toMatchObject({ tag: "resolved" });
    if (reduced.tag !== "resolved") {
      throw new Error("Expected target Reduce to resolve.");
    }

    expect(
      requireCombatant(reduced.state, spellCasterId).concentration,
    ).toBeNull();
    expect(
      requireCombatant(reduced.state, spellTargetId).concentration,
    ).not.toBeNull();
    expect(sizeChangeEffects(reduced.state, spellTargetId)).toEqual([
      expect.objectContaining({
        kind: "spellCreatureSizeChange",
        direction: "decrease",
        sourceCombatantId: spellTargetId,
      }),
    ]);
  });

  test("size change cleans up on Concentration break and duration expiry", () => {
    const { session, act } = creatureSizeAct("creatureSizeIncrease");
    const state = session.state;
    const target = requireHole(act.initialHoles, "targetChoice");
    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          target,
          enlargeReduceUnitId,
          spellCasterId,
          spellTargetId,
        ),
      ],
    });
    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Enlarge creature cast to resolve.");
    }

    const broken = breakBattleConcentration(resolved.state, spellCasterId);
    expect(requireCombatant(broken, spellCasterId).concentration).toBeNull();
    expect(requireCombatant(broken, spellTargetId).activeEffects).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "spellCreatureSizeChange" }),
      ]),
    );

    const targetState = requireCombatant(resolved.state, spellTargetId);
    const nearlyExpired: BattleState = {
      ...resolved.state,
      combatants: new Map(resolved.state.combatants).set(spellTargetId, {
        ...targetState,
        activeEffects: targetState.activeEffects.map((effect) =>
          effect.kind === "spellCreatureSizeChange" &&
          effect.expiresAt.kind === "concentration"
            ? {
                ...effect,
                expiresAt: {
                  ...effect.expiresAt,
                  durationTicks: elapsedTimeTicks(1),
                },
              }
            : effect,
        ),
      }),
    };
    const expired = advanceToNextCasterTurn(nearlyExpired);
    expect(requireCombatant(expired, spellCasterId).concentration).toBeNull();
    expect(requireCombatant(expired, spellTargetId).activeEffects).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "spellCreatureSizeChange" }),
      ]),
    );
  });

  test("Extended Spell doubles creature size-change duration and projects Concentration save Advantage", () => {
    const { session, act } = extendedCreatureSizeAct("creatureSizeIncrease");
    const state = session.state;
    const target = requireHole(act.initialHoles, "targetChoice");

    const resolved = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          target,
          enlargeReduceUnitId,
          spellCasterId,
          spellCasterId,
        ),
      ],
    });

    expect(resolved).toMatchObject({ tag: "resolved" });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected Extended Enlarge self cast to resolve.");
    }
    expect(sorceryPointsRemaining(resolved.state)).toBe(1);
    const caster = requireCombatant(resolved.state, spellCasterId);
    expect(caster.concentration).toMatchObject({
      sourceProcedureRef: expect.any(String),
      effectKind: "spellEffect",
      maintenanceSavingThrowRollMode: "advantage",
    });
    expect(sizeChangeEffects(resolved.state, spellCasterId)).toEqual([
      expect.objectContaining({
        kind: "spellCreatureSizeChange",
        direction: "increase",
        expiresAt: expect.objectContaining({
          kind: "concentration",
          durationTicks: elapsedTimeTicks(20),
        }),
      }),
    ]);
    expect(
      concentrationSavingThrowHole(resolved.state, caster, 4)?.rollMode,
    ).toBe("advantage");

    const nearlyExpired = withSizeChangeDurationTicks(
      resolved.state,
      spellCasterId,
      1,
    );
    const expired = advanceToNextCasterTurn(nearlyExpired);
    expect(requireCombatant(expired, spellCasterId).concentration).toBeNull();
    expect(sizeChangeEffects(expired, spellCasterId)).toEqual([]);
  });
});

function resolveAttackHitHp(
  session: BattleRuntimeSession,
  attackName: "Longsword" | "Unarmed Strike",
  damageRolls: readonly (readonly number[])[],
  attackRollValue?: { readonly total: number; readonly naturalD20: number },
): number {
  const state = session.state;
  const subject = weaponAttackSubject(session, attackName);
  const target = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const targetFill = attackTargetFill(target, spellCasterId, spellTargetId);
  const roll = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [targetFill] }),
    "attackRoll",
  );
  const rollFill = attackRollFill(
    roll,
    attackRollValue ?? {
      total: 15,
      naturalD20: 15 - Number(roll.attackBonus),
    },
  );
  const damage = requireResultHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [targetFill, rollFill],
    }),
    "rolledDice",
  );
  const resolved = resolveBattleSubject({
    state,
    subject,
    fills: [
      targetFill,
      rollFill,
      damageRollFillWithGroups(damage, damageRolls),
    ],
  });
  expect(resolved).toMatchObject({ tag: "resolved" });
  if (resolved.tag !== "resolved") {
    throw new Error("Expected Longsword hit to resolve.");
  }
  return requireCombatant(resolved.state, spellTargetId).hp;
}

function withLowLevelInjectedDamageInteractions(
  state: BattleState,
  targetResistsDamage: boolean,
): BattleState {
  const duration = {
    kind: "duration" as const,
    durationTicks: elapsedTimeTicks(600),
  };
  const riderProcedureRef = battleProcedureExecutionRefForTest(
    "synthetic-reduce-floor-rider",
  );
  const resistanceProcedureRef = battleProcedureExecutionRefForTest(
    "synthetic-reduce-floor-resistance",
  );
  return battleStateWithAllocatedEffectOccurrencesForTest({
    state,
    occurrences: [
      {
        kind: "activeEffect",
        ownerId: spellCasterId,
        effect: {
          kind: "spellWeaponDamageRider" as const,
          sourceProcedureRef: riderProcedureRef,
          sourceCombatantId: spellCasterId,
          castOn: { actorId: spellCasterId, round: Round(1) },
          trigger: {
            on: "attackHit" as const,
            filter: { anyOf: [{ attackSource: "weapon" as const }] },
          },
          damage: {
            expr: { dice: 1, dieSize: 4 },
            damageType: "radiant" as const,
          },
          expiresAt: duration,
        },
      },
      ...(targetResistsDamage
        ? ([
            {
              kind: "activeEffect" as const,
              ownerId: spellTargetId,
              effect: {
                kind: "damageResistance" as const,
                sourceProcedureRef: resistanceProcedureRef,
                sourceCombatantId: spellTargetId,
                damageType: "slashing" as const,
                expiresAt: duration,
              },
            },
            {
              kind: "activeEffect" as const,
              ownerId: spellTargetId,
              effect: {
                kind: "damageResistance" as const,
                sourceProcedureRef: resistanceProcedureRef,
                sourceCombatantId: spellTargetId,
                damageType: "radiant" as const,
                expiresAt: duration,
              },
            },
          ] as const)
        : []),
    ],
  }).state;
}

function withSyntheticMarkedDamageRider(state: BattleState): BattleState {
  return battleStateWithAllocatedEffectForTest({
    state,
    ownerId: spellCasterId,
    effect: {
      kind: "spellMarkedDamageRider",
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        "synthetic-reduce-damage-aggregation-mark",
      ),
      sourceCombatantId: spellCasterId,
      castOn: { actorId: spellCasterId, round: Round(1) },
      targetCombatantId: spellTargetId,
      transfer: {
        kind: "awaitingTargetDrop",
        retargetTiming: "sameTurn",
      },
      abilityCheckBehavior: { kind: "none" },
      damage: { expr: { dice: 1, dieSize: 6 }, damageType: "force" },
      expiresAt: {
        kind: "duration",
        durationTicks: elapsedTimeTicks(600),
      },
    },
  });
}

function sizeChangeEffects(
  state: BattleState,
  combatantId: typeof spellCasterId | typeof spellTargetId,
) {
  return requireCombatant(state, combatantId).activeEffects.filter(
    (effect) => effect.kind === "spellCreatureSizeChange",
  );
}

function withCombatantSize(
  state: BattleState,
  combatantId: typeof spellCasterId | typeof spellTargetId,
  size: Size,
): BattleState {
  const combatant = requireCombatant(state, combatantId);
  return {
    ...state,
    combatants: new Map(state.combatants).set(combatantId, {
      ...combatant,
      size,
    }),
  };
}

function withSizeChangeDurationTicks(
  state: BattleState,
  combatantId: typeof spellCasterId | typeof spellTargetId,
  durationTicks: number,
): BattleState {
  const combatant = requireCombatant(state, combatantId);
  return {
    ...state,
    combatants: new Map(state.combatants).set(combatantId, {
      ...combatant,
      activeEffects: combatant.activeEffects.map((effect) =>
        effect.kind === "spellCreatureSizeChange" &&
        effect.expiresAt.kind === "concentration"
          ? {
              ...effect,
              expiresAt: {
                ...effect.expiresAt,
                durationTicks: elapsedTimeTicks(durationTicks),
              },
            }
          : effect,
      ),
    }),
  };
}

function extendedMetamagicOption(): CharacterBattleMetamagicOptionFact {
  return {
    effectKind: EXTENDED_METAMAGIC_EFFECT_KIND,
    stackingMode: "one_per_spell",
    sorceryPointCost: resourceCount(1),
  };
}

function quickenedMetamagicOption(): CharacterBattleMetamagicOptionFact {
  return {
    effectKind: QUICKENED_METAMAGIC_EFFECT_KIND,
    stackingMode: "one_per_spell",
    sorceryPointCost: resourceCount(2),
  };
}

function withExistingCreatureSizeConcentration(
  session: BattleRuntimeSession,
): BattleRuntimeSession {
  const act = creatureSizeActInSession(session, "creatureSizeIncrease");
  const target = requireHole(act.initialHoles, "targetChoice");
  const priorCast = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [
      knownWillingSpellTargetFill(
        target,
        enlargeReduceUnitId,
        spellCasterId,
        spellCasterId,
      ),
    ],
  });
  if (priorCast.tag !== "resolved") {
    throw new Error("Expected prior Enlarge concentration fixture to resolve.");
  }
  const caster = requireCombatant(session.state, spellCasterId);
  const priorCaster = requireCombatant(priorCast.state, spellCasterId);
  return battleRuntimeSessionWithState(session, {
    ...session.state,
    combatants: new Map(session.state.combatants).set(spellCasterId, {
      ...caster,
      concentration: priorCaster.concentration,
      activeEffects: priorCaster.activeEffects,
    }),
  });
}

type CounterspellTriggerFact = Extract<
  Extract<
    BattleFill,
    { readonly kind: "targetSpatialFacts" }
  >["spatialFacts"][number],
  { readonly kind: "spellCasterWithinReactionRange" }
>;

function spellCastInterruptionReactionTriggerFact(
  session: BattleRuntimeSession,
  reactorId: typeof spellTargetId,
  casterId: typeof spellCasterId,
): CounterspellTriggerFact {
  return {
    kind: "spellCasterWithinReactionRange",
    reactorId,
    casterId,
    sourceProcedureRef: requireCharacterSpellProcedureRefForTest(
      session,
      reactorId,
      spellSlotInvocationRef(
        "counterspell",
        3,
        "spellCastInterruptionReaction",
      ),
    ),
    rangeFeet: movementFeet(60),
    reactorCanSeeCaster: true,
  };
}

function spellCastReactionFactsFill(
  facts: readonly CounterspellTriggerFact[],
): Extract<BattleFill, { readonly kind: "targetSpatialFacts" }> {
  return {
    kind: "targetSpatialFacts",
    holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
    spatialFacts: facts,
  };
}

type CounterspellChoice = Extract<
  BattleInterruptProcedureChoice,
  { readonly kind: "nestedProcedure" }
> & {
  readonly subject: Extract<
    BattleInterruptSubject,
    { readonly command: "castTriggeredReactionSpell" }
  >;
};

function requireCounterspellChoice(
  result: Extract<
    ReturnType<typeof resolveBattleSubject>,
    { readonly tag: "needsHoles" }
  >,
  session: BattleRuntimeSession,
): CounterspellChoice {
  const choice = battleFrontierInterruptDecisionForState(
    result.state,
  )?.choices.find((candidate): candidate is CounterspellChoice => {
    if (
      candidate.kind !== "nestedProcedure" ||
      candidate.subject.command !== "castTriggeredReactionSpell" ||
      candidate.subject.reactorId !== spellTargetId
    ) {
      return false;
    }
    const invocation = characterSpellInvocationRefForProcedureRefForTest(
      session,
      candidate.subject.reactorId,
      candidate.subject.procedureRef,
    );
    return (
      invocation.tag === "spellSlot" &&
      invocation.procedure === "spellCastInterruptionReaction" &&
      Number(invocation.slotLevel) === 3
    );
  });
  if (choice === undefined) {
    throw new Error("Expected Counterspell Reaction choice.");
  }
  return choice;
}

function sorceryPointsRemaining(state: BattleState): number {
  const caster = requireCombatant(state, spellCasterId);
  if (caster.origin.kind !== "character") return 0;
  const resourcePoolRef = caster.origin.metamagic?.sorceryPointResourcePoolRef;
  const resource = caster.origin.resources.find(
    (candidate) => candidate.resourcePoolRef === resourcePoolRef,
  );
  if (resource === undefined || !characterBattleResourceIsPointPool(resource)) {
    return 0;
  }
  return Number(resource.pointsRemaining);
}

function advanceToNextCasterTurn(state: BattleState): BattleState {
  const casterEnd = resolveBattleSubject({
    state,
    subject: {
      tag: "runtimeCommand",
      actorId: spellCasterId,
      command: "endTurn",
    },
    fills: [],
  });
  if (casterEnd.tag !== "resolved") {
    throw new Error("Expected caster end turn.");
  }
  const targetEnd = resolveBattleSubject({
    state: casterEnd.state,
    subject: {
      tag: "runtimeCommand",
      actorId: spellTargetId,
      command: "endTurn",
    },
    fills: [],
  });
  if (targetEnd.tag !== "resolved") {
    throw new Error("Expected target end turn.");
  }
  return targetEnd.state;
}
