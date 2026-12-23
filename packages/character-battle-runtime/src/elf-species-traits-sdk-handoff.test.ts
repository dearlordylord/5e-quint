// KERNEL-COVERAGE: parity-witness SHEET.HP_REST_HIT_DICE.TRANSITIONS
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPECIES-ELF-TRAITS species_elf_fey_ancestry
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPECIES-ELF-TRAITS species_elf_trance
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowTargetModifiers,
} from "../../battle-runtime/src/battle-reducer/saving-throw-modifier-collector.ts";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import {
  combatantId,
  endTurn,
  resolveBattleSubject,
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
  combatantPerceptionCommunicationProjection,
} from "@dnd/battle-runtime";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import {
  CHARACTER_SHEET_LONG_REST_BASE_TICKS,
  characterSheetCurrentHp,
  characterSheetHitPointMaximum,
  completeLongRest,
  finishLongRest,
  interruptLongRest,
  startLongRest,
} from "@dnd/character-sheet-runtime";
import {
  elapsedTimeTicks,
  ELAPSED_TIME_TICKS_PER_HOUR,
} from "@dnd/shared-algebras/elapsed-time-algebra";
import {
  characterBuildUnitRefs,
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import { completeSupportedProgressionDraft } from "@dnd/character-creation-runtime/test-support";
import { describe, expect, test } from "vitest";
import {
  assumeFirstKnownWildShapeForm,
  battleSessionFromSheets,
  characterSheet,
  levelFiveDruidWildShapeKnownFormStatBlockIds,
  levelFiveWizardBuild,
  monsterBattleInput,
  requireCombatant,
  requireHoleFromList,
  requireResolved,
  requireSuccess,
  spellSlotActForProcedure,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const elfId = combatantId("combatant:elf-traits");

/** A real-catalog Fighter 1 of `species`, its Keen Senses skill Survival. */
function traitBearerBuild(
  species: "species_elf" | "species_orc",
  classUnit: "class_fighter" | "class_druid" = "class_fighter",
) {
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:elf-traits-${species}`,
    unitLibrary,
    speciesUnitId: unitId(species),
    progression: {
      startingClass: classUnitId(unitId(classUnit)),
      advancements: Array.from(
        { length: classUnit === "class_druid" ? 4 : 0 },
        () => ({
          classUnitId: classUnitId(unitId(classUnit)),
          hitPointRule: { tag: "fixedHigherLevelGain" as const },
        }),
      ),
    },
    fixtureOptionIds: (source) =>
      source.choiceKey === "species_trait_proficiency_choice"
        ? [creationChoiceOptionId("survival")]
        : undefined,
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready")
    throw new Error(`Character creation: ${result.tag}`);
  return result.build;
}

function charmedSaveRollModes(species: "species_elf" | "species_orc") {
  const session = battleSessionFromSheets({
    battleIdText: `battle:elf-traits-${species}`,
    characters: [
      characterSheet({
        characterIdText: `character:elf-traits-${species}`,
        combatantId: elfId,
        build: traitBearerBuild(species),
        initiative: 20,
      }),
    ],
    monsters: [
      monsterBattleInput(
        combatantId("opponent"),
        10,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
  });
  return {
    charmed: savingThrowTargetModifiers(
      session.state,
      {
        ability: "wis",
        against: AGAINST_NONMAGICAL_EFFECT,
        avoidsConditions: ["charmed"],
      },
      "everyCombatant",
    ).targetRollModes,
    frightened: savingThrowTargetModifiers(
      session.state,
      {
        ability: "wis",
        against: AGAINST_NONMAGICAL_EFFECT,
        avoidsConditions: ["frightened"],
      },
      "everyCombatant",
    ).targetRollModes,
  };
}

const wizardId = combatantId("combatant:sleep-caster");
const orcId = combatantId("combatant:orc-sleeper");

/** A Wizard's Sleep cast on an Elf and an Orc built from sheets. */
function sleepOnElfAndOrc(inWildShape = false) {
  const started = battleSessionFromSheets({
    battleIdText: "battle:elf-trance-sleep",
    characters: [
      characterSheet({
        characterIdText: "character:sleep-caster",
        combatantId: wizardId,
        build: levelFiveWizardBuild({ preparedSpells: [unitId("sleep")] }),
        initiative: 20,
      }),
      characterSheet({
        characterIdText: "character:elf-trance",
        combatantId: elfId,
        build: traitBearerBuild(
          "species_elf",
          inWildShape ? "class_druid" : "class_fighter",
        ),
        initiative: inWildShape ? 30 : 10,
        ...(inWildShape
          ? {
              druidWildShapeKnownFormStatBlockIds:
                levelFiveDruidWildShapeKnownFormStatBlockIds,
              druidCircleLand: { land: "temperate" },
            }
          : {}),
      }),
      characterSheet({
        characterIdText: "character:orc-sleeper",
        combatantId: orcId,
        build: traitBearerBuild("species_orc"),
        initiative: 5,
      }),
    ],
    monsters: [],
  });
  const session = inWildShape
    ? battleRuntimeSessionForTest({
        context: started.context,
        state: requireResolved(
          endTurn({
            state: assumeFirstKnownWildShapeForm(started).state,
            actorId: elfId,
          }),
        ).state,
      })
    : started;
  const act = spellSlotActForProcedure(
    session,
    "sleep",
    1,
    "stagedSaveCondition",
  );
  const hole = requireHoleFromList(act.initialHoles, "savingThrowOutcome");
  return (
    outcomeTargetIds: readonly (typeof elfId)[],
  ): ReturnType<typeof resolveBattleSubject> =>
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        {
          kind: "savingThrowOutcome",
          holeId: hole.holeId,
          value: {
            area: {
              originAnchorId: wizardId,
              affectedTargetIds: [elfId, orcId],
            },
            outcomes: outcomeTargetIds.map((targetId) => ({
              targetId,
              succeeded: false,
              withoutRoll: true as const,
            })),
          },
        },
      ],
    });
}

describe("Elf species traits real-catalog SDK handoff", () => {
  test("an Elf's Keen Senses skill choice becomes a proficiency of the build", () => {
    const build = traitBearerBuild("species_elf");
    expect(build.proficiencyChoices).toContainEqual({
      kind: "skill",
      skill: "survival",
    });
    expect(
      characterBuildUnitRefs(build, unitLibrary).map((ref) => ref.unitId),
    ).toEqual(
      expect.arrayContaining([
        "species_elf_fey_ancestry",
        "species_elf_keen_senses",
      ]),
    );
  });

  test("an Elf built from a sheet has Advantage on saves against Charmed, and only those", () => {
    expect(charmedSaveRollModes("species_elf")).toEqual({
      charmed: [{ targetId: elfId, rollMode: "advantage" }],
      frightened: [],
    });
  });

  test("an Orc from the same sheet has no Charmed save Advantage", () => {
    expect(charmedSaveRollModes("species_orc")).toEqual({
      charmed: [],
      frightened: [],
    });
  });

  test("Trance can complete a four-hour Long Rest", () => {
    const elf = characterSheet({
      characterIdText: "character:elf-trance-rest",
      combatantId: elfId,
      build: traitBearerBuild("species_elf"),
      initiative: 20,
      currentHp: 4,
    });
    const fourHours = elapsedTimeTicks(4 * ELAPSED_TIME_TICKS_PER_HOUR);
    const ordinary = requireSuccess(
      startLongRest({ sheet: elf.sheet, timing: { tag: "noPriorLongRest" } }),
    );
    expect(ordinary.requiredRestTicks).toBe(
      CHARACTER_SHEET_LONG_REST_BASE_TICKS,
    );
    expect(
      finishLongRest({ rest: ordinary, restedTicks: fourHours })._tag,
    ).toBe("Failure");
    const rest = requireSuccess(
      startLongRest({
        sheet: elf.sheet,
        timing: { tag: "noPriorLongRest" },
        method: { kind: "trancelikeMeditation", unitLibrary },
      }),
    );
    expect(rest.requiredRestTicks).toBe(fourHours);
    expect(rest.sheet.conditions).toEqual(elf.sheet.conditions);
    expect(
      finishLongRest({
        rest,
        restedTicks: elapsedTimeTicks(Number(fourHours) - 1),
      })._tag,
    ).toBe("Failure");
    const healed = requireSuccess(
      completeLongRest({
        completion: requireSuccess(
          finishLongRest({ rest, restedTicks: fourHours }),
        ),
        unitLibrary,
      }),
    );
    expect(characterSheetCurrentHp(healed)).toBe(
      requireSuccess(
        characterSheetHitPointMaximum({ sheet: healed, unitLibrary }),
      ),
    );

    const oneHour = elapsedTimeTicks(ELAPSED_TIME_TICKS_PER_HOUR);
    const interrupted = requireSuccess(
      interruptLongRest({
        rest,
        unitLibrary,
        interruption: "rollInitiative",
        timing: {
          cumulativeRestedTicks: oneHour,
          elapsedSincePreviousInterruptionTicks: oneHour,
        },
      }),
    );
    const fiveHours = elapsedTimeTicks(5 * ELAPSED_TIME_TICKS_PER_HOUR);
    expect(interrupted.requiredLongRestTicks).toBe(fiveHours);
    expect(
      finishLongRest({ rest: interrupted.rest, restedTicks: fourHours })._tag,
    ).toBe("Failure");
    expect(
      finishLongRest({ rest: interrupted.rest, restedTicks: fiveHours })._tag,
    ).toBe("Success");
  });

  test("Trancelike meditation requires an earned species trait", () => {
    const orc = characterSheet({
      characterIdText: "character:orc-trance-rest",
      combatantId: orcId,
      build: traitBearerBuild("species_orc"),
      initiative: 20,
    });
    expect(
      startLongRest({
        sheet: orc.sheet,
        timing: { tag: "noPriorLongRest" },
        method: { kind: "trancelikeMeditation", unitLibrary },
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: { message: expect.stringContaining("earned species trait") },
    });
  });

  test("Trance makes an Elf from a sheet succeed on Sleep's save without a roll", () => {
    const castSleep = sleepOnElfAndOrc();
    const resolved = requireResolved(castSleep([orcId])).state;
    expect(
      combatantConditions(
        BATTLE_WITHOUT_AURAS,
        requireCombatant(resolved, elfId),
      ).directIncapacitated,
    ).toBe(false);
    expect(
      combatantConditions(
        BATTLE_WITHOUT_AURAS,
        requireCombatant(resolved, orcId),
      ).directIncapacitated,
    ).toBe(true);
    expect(castSleep([elfId, orcId])).toMatchObject({
      tag: "invalid",
      message: expect.stringContaining("automatically succeed"),
    });
  });
  test("Sleep needs an outcome for an Elf in a sleeping Wild Shape form", () => {
    const castSleep = sleepOnElfAndOrc(true);
    expect(castSleep([orcId])).toMatchObject({
      tag: "invalid",
      message: expect.stringContaining("must cover every selected target"),
    });
    const resolved = requireResolved(castSleep([elfId, orcId])).state;
    expect(
      combatantConditions(
        BATTLE_WITHOUT_AURAS,
        requireCombatant(resolved, elfId),
      ).directIncapacitated,
    ).toBe(true);
  });

  test("a Wild Shape form sets the Orc's species Darkvision aside", () => {
    // An Elf's Darkvision comes from its Elven Lineage choice, which a battle
    // doesn't keep; the Orc's is a plain species trait.
    const started = battleSessionFromSheets({
      battleIdText: "battle:orc-wild-shape-senses",
      characters: [
        characterSheet({
          characterIdText: "character:orc-wild-shape-senses",
          combatantId: orcId,
          build: traitBearerBuild("species_orc", "class_druid"),
          initiative: 20,
          druidWildShapeKnownFormStatBlockIds:
            levelFiveDruidWildShapeKnownFormStatBlockIds,
          druidCircleLand: { land: "temperate" },
        }),
      ],
      monsters: [],
    });
    const senses = (session: typeof started) =>
      combatantPerceptionCommunicationProjection(
        session.state,
        requireCombatant(session.state, orcId),
        session.context,
      ).specialSenses;
    expect(senses(started)).toEqual([{ kind: "darkvision", rangeFeet: 120 }]);
    // The first known form is the Rat, whose own Darkvision reaches 30 feet.
    expect(senses(assumeFirstKnownWildShapeForm(started))).toEqual([
      { kind: "darkvision", rangeFeet: 30 },
    ]);
  });
});
