// KERNEL-COVERAGE: parity-witness CREATION.SPELL_ACCESS.WIZARD_PROGRESSION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-creation.wizard-spellcasting-advancement
import { combatantId, resolveBattleSubject } from "@dnd/battle-runtime";
import {
  advanceCharacterBuildClassLevel,
  classUnitIdFromUnitId,
  creationChoiceOptionId,
} from "@dnd/character-creation-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import {
  elapsedTimeTicks,
  ELAPSED_TIME_TICKS_PER_HOUR,
} from "@dnd/shared/elapsed-time";
import {
  completeShortRest,
  finishShortRest,
  startShortRest,
} from "@dnd/character-sheet-runtime";
import { expect, test } from "vitest";
import {
  buildFor,
  unitLibrary,
} from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  wizardSpellcastingGainChoices,
  fixture,
  success,
} from "../../character-sheet-runtime/src/prepared-spell-rest-replacement.test-support.ts";
import {
  areaSavingThrowOutcomeFill,
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  monsterBattleInput,
  requireCharacterCombatant,
  requireHole,
  requireHoleFromList,
  requireResolved,
  spellSlotActForProcedure,
  srdStatBlock,
} from "./sdk-integration.test-support.ts";
import { settleCharacterSheetFromBattle } from "./index.ts";

test("Wizard4 gains level5 and replaces preparation at Short Rest before SDK battle roundtrip", () => {
  const actorId = combatantId("combatant:memorize-sdk");
  const before = characterSheet({
    characterIdText: "character:memorize-sdk",
    combatantId: actorId,
    build: buildFor("wizard", 4),
    initiative: 20,
    unitLibrary,
  });
  const classId = success(
    classUnitIdFromUnitId({ unitLibrary, classUnitId: unitId("class_wizard") }),
  );
  const build = success(
    advanceCharacterBuildClassLevel({
      build: before.sheet.build,
      unitLibrary,
      levelGain: {
        tag: "classLevelGain",
        classUnitId: classId,
        hitPointRule: { tag: "fixedHigherLevelGain" },
        gainedChoices: wizardSpellcastingGainChoices(before.sheet),
      },
    }),
  );
  const gained = characterSheet({
    ...before,
    characterIdText: before.sheet.characterId,
    build,
    unitLibrary,
  });
  const { source, replacement } = fixture(gained.sheet);
  const start = success(startShortRest({ sheet: gained.sheet }));
  const completion = success(
    finishShortRest({
      rest: start,
      restedTicks: elapsedTimeTicks(ELAPSED_TIME_TICKS_PER_HOUR),
    }),
  );
  const after = success(
    completeShortRest({
      completion,
      unitLibrary,
      preparedSpellReplacement: replacement,
    }),
  );
  expect(after.build.spellcasting?.sources[0]?.preparedSpells).toContain(
    replacement.addedSpellUnitId,
  );
  expect(after.build.spellcasting?.sources[0]?.preparedSpells).not.toContain(
    replacement.removedSpellUnitId,
  );
  expect(after.build.spellcasting?.sources[0]?.spellbook).toEqual(
    source.spellbook,
  );
  const session = battleSessionFromSheets({
    battleIdText: "battle:memorize-sdk",
    characters: [{ ...gained, sheet: after }],
    monsters: [],
  });
  const settled = success(
    settleCharacterSheetFromBattle({
      battleSession: session,
      combatantId: actorId,
      sheet: after,
      unitLibrary,
    }),
  );
  expect(settled.build.spellcasting).toEqual(after.build.spellcasting);
  expect(settled.spellSlotExpenditures).toEqual(after.spellSlotExpenditures);
});

test("Wizard gains level 9, prepares fifth-level spells and spends the new slot on Cone of Cold", () => {
  const actorId = combatantId("combatant:wizard-nine");
  const targetId = combatantId("combatant:wizard-nine-target");
  const before = buildFor("wizard", 8);
  const classId = success(
    classUnitIdFromUnitId({ unitLibrary, classUnitId: unitId("class_wizard") }),
  );
  const build = success(
    advanceCharacterBuildClassLevel({
      build: before,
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
  expect(build.spellcasting?.sources[0]?.spellbook).toHaveLength(
    (before.spellcasting?.sources[0]?.spellbook.length ?? 0) + 3,
  );
  expect(build.spellcasting?.sources[0]?.preparedSpells).toHaveLength(14);
  expect(build.spellcasting?.sources[0]?.preparedSpells).toEqual(
    expect.arrayContaining([unitId("cloudkill"), unitId("cone_of_cold")]),
  );
  expect(build.spellcasting?.sources[0]?.cantrips).toEqual(
    before.spellcasting?.sources[0]?.cantrips,
  );

  const session = battleSessionFromSheets({
    battleIdText: "battle:wizard-nine",
    characters: [
      characterSheet({
        characterIdText: "character:wizard-nine",
        combatantId: actorId,
        build,
        initiative: 20,
        unitLibrary,
      }),
    ],
    monsters: [
      monsterBattleInput(
        targetId,
        10,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
  });
  const { state } = session;
  const act = spellSlotActForProcedure(
    session,
    "cone_of_cold",
    5,
    "saveGatedDamage",
  );
  // The default Wizard is an Evoker: protect no creature with Sculpt Spells.
  const protectionFill = {
    kind: "spellTargetList",
    holeId: requireHoleFromList(act.initialHoles, "spellTargetList").holeId,
    value: { targetIds: [] },
    spatialFacts: [],
  } as const;
  const save = requireHole(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [protectionFill],
    }),
    "savingThrowOutcome",
  );
  const saveFill = areaSavingThrowOutcomeFill(save, actorId, [
    { targetId, succeeded: false, withoutRoll: true },
  ]);
  const damage = requireHole(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [protectionFill, saveFill],
    }),
    "rolledDice",
  );
  const resolved = requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        protectionFill,
        saveFill,
        damageRollFillWithGroups(damage, [[1, 1, 1, 1, 1, 1, 1, 1]]),
      ],
    }),
  );
  expect(
    requireCharacterCombatant(resolved.state, actorId).origin.spellcasting
      ?.spellSlots,
  ).toEqual([
    { slotPool: "spellcasting", spellLevel: 1, count: 4, expended: 0 },
    { slotPool: "spellcasting", spellLevel: 2, count: 3, expended: 0 },
    { slotPool: "spellcasting", spellLevel: 3, count: 3, expended: 0 },
    { slotPool: "spellcasting", spellLevel: 4, count: 3, expended: 0 },
    { slotPool: "spellcasting", spellLevel: 5, count: 1, expended: 1 },
  ]);
});
