// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-damage-roll-ability-modifier
import {
  combatantId,
  resolveBattleSubject,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  type BattleHole,
} from "@dnd/battle-runtime";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import {
  advanceCharacterBuildClassLevel,
  characterBuildUnitRefs,
  classUnitIdFromUnitId,
  creationChoiceOptionId,
  type CharacterBuild,
} from "@dnd/character-creation-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Index } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  buildFor,
  unitLibrary,
  wizardSpellcastingGainChoicesForBuild,
} from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { success } from "../../character-sheet-runtime/src/prepared-spell-rest-replacement.test-support.ts";
import {
  areaSavingThrowOutcomeFill,
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  monsterBattleInput,
  requireHole,
  requireHoleFromList,
  requireResolved,
  spellSlotActForProcedure,
  srdStatBlock,
} from "./sdk-integration.test-support.ts";
import { settleCharacterSheetFromBattle } from "./index.ts";

const wizardId = combatantId("combatant:evoker");
const firstSkeletonId = combatantId("combatant:evoker-skeleton-1");
const secondSkeletonId = combatantId("combatant:evoker-skeleton-2");
// Cone of Cold's 8d8, rolled as eight 1s.
const CONE_OF_COLD_ROLL = [[1, 1, 1, 1, 1, 1, 1, 1]] as const;

function wizardClassId() {
  return success(
    classUnitIdFromUnitId({ unitLibrary, classUnitId: unitId("class_wizard") }),
  );
}

/** A Wizard 8 Evoker who gains level 9 with Cone of Cold prepared. */
function wizardNine(): CharacterBuild {
  const classId = wizardClassId();
  return success(
    advanceCharacterBuildClassLevel({
      build: buildFor("wizard", 8),
      unitLibrary,
      levelGain: {
        tag: "classLevelGain",
        classUnitId: classId,
        hitPointRule: { tag: "fixedHigherLevelGain" },
        gainedChoices: [
          {
            kind: "unitChoice",
            featureUnitId: classId,
            choiceKey: "wizard_spellbook_choices",
            optionIds: ["cloudkill", "telekinesis"].map(creationChoiceOptionId),
          },
          {
            kind: "unitChoice",
            featureUnitId: unitId("wizard_evocation_savant"),
            choiceKey: "wizard_spellbook_choices",
            optionIds: [creationChoiceOptionId("cone_of_cold")],
          },
          {
            kind: "unitChoice",
            featureUnitId: classId,
            choiceKey: "wizard_prepared_spell_choices",
            optionIds: ["cloudkill", "cone_of_cold"].map(
              creationChoiceOptionId,
            ),
          },
        ],
      },
    }),
  );
}

/** A Wizard cantrip the build doesn't know yet, for level 10's new cantrip. */
function newWizardCantrip(build: CharacterBuild): string {
  const known: readonly string[] =
    build.spellcasting?.sources[0]?.cantrips ?? [];
  const cantrip = [
    "ray_of_frost",
    "shocking_grasp",
    "fire_bolt",
    "mage_hand",
  ].find((candidate) => !known.includes(candidate));
  if (cantrip === undefined) throw new Error("Expected an unknown cantrip.");
  return cantrip;
}

/** The level 9 Evoker gaining level 10, which brings Empowered Evocation. */
function wizardTen(): CharacterBuild {
  const nine = wizardNine();
  return success(
    advanceCharacterBuildClassLevel({
      build: nine,
      unitLibrary,
      levelGain: {
        tag: "classLevelGain",
        classUnitId: wizardClassId(),
        hitPointRule: { tag: "fixedHigherLevelGain" },
        gainedChoices: [
          ...wizardSpellcastingGainChoicesForBuild(nine),
          {
            kind: "unitChoice",
            featureUnitId: wizardClassId(),
            choiceKey: "wizard_cantrip_choices",
            optionIds: [creationChoiceOptionId(newWizardCantrip(nine))],
          },
        ],
      },
    }),
  );
}

function evokerBattle(build: CharacterBuild) {
  const sheet = characterSheet({
    characterIdText: "character:evoker",
    combatantId: wizardId,
    build,
    initiative: 20,
    unitLibrary,
  });
  return {
    sheet,
    session: battleSessionFromSheets({
      battleIdText: "battle:evoker",
      characters: [sheet],
      monsters: [firstSkeletonId, secondSkeletonId].map((id) =>
        monsterBattleInput(
          id,
          10,
          srdStatBlock(statBlockId("stat_block_skeleton")),
        ),
      ),
    }),
  };
}

type Session = ReturnType<typeof evokerBattle>["session"];

/** Cone of Cold at both Skeletons, both failing, up to its damage roll. */
function coneOfColdDamageRoll(session: Session) {
  const act = spellSlotActForProcedure(
    session,
    "cone_of_cold",
    5,
    "saveGatedDamage",
  );
  const protectionHole = requireHoleFromList(
    act.initialHoles,
    "spellTargetList",
  );
  const protectionFill = {
    kind: "spellTargetList",
    holeId: protectionHole.holeId,
    value: { targetIds: [] },
    spatialFacts: [],
  } as const;
  const saveFill = areaSavingThrowOutcomeFill(
    requireHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [protectionFill],
      }),
      "savingThrowOutcome",
    ),
    wizardId,
    [firstSkeletonId, secondSkeletonId].map((targetId) => ({
      targetId,
      succeeded: false,
      withoutRoll: true,
    })),
  );
  const hole = requireHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [protectionFill, saveFill],
    }),
    "rolledDice",
  );
  const resolve = (damageRoll: ReturnType<typeof damageRollFillWithGroups>) =>
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [protectionFill, saveFill, damageRoll],
    });
  return { hole, resolve };
}

function offeredModifiers(hole: BattleHole) {
  return "spellDamageRollAbilityModifiers" in hole
    ? hole.spellDamageRollAbilityModifiers
    : undefined;
}

function skeletonHp(
  state: Session["state"],
  id: typeof firstSkeletonId,
): number {
  return Number(state.combatants.get(id)?.hp);
}

describe("Wizard Empowered Evocation through Character Creation and battle", () => {
  test("a level 9 Evoker's Cone of Cold offers no Intelligence modifier and rejects a level 10 Evoker's", () => {
    const [levelTenOption] =
      offeredModifiers(
        coneOfColdDamageRoll(evokerBattle(wizardTen()).session).hole,
      ) ?? [];
    if (levelTenOption === undefined) {
      throw new Error("Expected the level 10 Evoker's Int modifier.");
    }
    const { session } = evokerBattle(wizardNine());
    const { hole, resolve } = coneOfColdDamageRoll(session);
    expect(offeredModifiers(hole)).toBeUndefined();
    expect(
      resolve({
        ...damageRollFillWithGroups(hole, CONE_OF_COLD_ROLL),
        spellDamageRollAbilityModifiers: [
          { procedureRef: levelTenOption.procedureRef, groupIndex: Index(0) },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: "The spell damage roll doesn't offer that ability modifier.",
    });
  });

  test("a level 10 Evoker adds the Intelligence modifier once to Cone of Cold's roll for every creature", () => {
    const ten = wizardTen();
    const owns = (build: CharacterBuild) =>
      characterBuildUnitRefs(build, unitLibrary).some(
        (ref) => ref.unitId === unitId("wizard_empowered_evocation"),
      );
    expect(owns(wizardNine())).toBe(false);
    expect(owns(ten)).toBe(true);
    const { session } = evokerBattle(ten);
    const { hole, resolve } = coneOfColdDamageRoll(session);
    const [option, ...others] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected the Int modifier.");
    expect(others).toEqual([]);
    // The Character Creation fixture's Intelligence modifier is -1.
    expect(option).toMatchObject({
      groupIndex: 0,
      ability: "int",
      abilityModifier: -1,
      label: "Add INT modifier to the cold damage roll",
    });
    const before = skeletonHp(session.state, firstSkeletonId);
    const resolved = requireResolved(
      resolve({
        ...damageRollFillWithGroups(hole, CONE_OF_COLD_ROLL),
        spellDamageRollAbilityModifiers: [
          { procedureRef: option.procedureRef, groupIndex: option.groupIndex },
        ],
      }),
    );
    // Cone of Cold's 8d8 rolled as 1s is 8, plus Intelligence -1.
    expect(skeletonHp(resolved.state, firstSkeletonId)).toBe(before - 7);
    expect(skeletonHp(resolved.state, secondSkeletonId)).toBe(before - 7);
    const repeated = resolve({
      ...damageRollFillWithGroups(hole, CONE_OF_COLD_ROLL),
      spellDamageRollAbilityModifiers: [
        { procedureRef: option.procedureRef, groupIndex: option.groupIndex },
        { procedureRef: option.procedureRef, groupIndex: option.groupIndex },
      ],
    });
    expect(repeated).toMatchObject({
      tag: "invalid",
      message:
        "A spell damage roll ability modifier can be added to only one damage roll, once.",
    });
  });

  test("Empowered Evocation survives a battle save and restore and settles back to the sheet", () => {
    const { sheet, session } = evokerBattle(wizardTen());
    const restored = Result.getOrThrow(
      restoreBattleRuntimeContinuation(
        Result.getOrThrow(retainBattleRuntimeContinuation(session, null)),
      ),
    ).session;
    const { hole, resolve } = coneOfColdDamageRoll(restored);
    const [option] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected the Int modifier.");
    const resolved = requireResolved(
      resolve({
        ...damageRollFillWithGroups(hole, CONE_OF_COLD_ROLL),
        spellDamageRollAbilityModifiers: [
          { procedureRef: option.procedureRef, groupIndex: option.groupIndex },
        ],
      }),
    );
    const settled = success(
      settleCharacterSheetFromBattle({
        battleSession: battleRuntimeSessionForTest({
          state: resolved.state,
          context: restored.context,
        }),
        combatantId: wizardId,
        sheet: sheet.sheet,
        unitLibrary,
      }),
    );
    expect(settled.build).toEqual(sheet.sheet.build);
    expect(settled.spellSlotExpenditures).toEqual(
      expect.arrayContaining([expect.objectContaining({ spellLevel: 5 })]),
    );
  });
});
