import {
  battleActSpellPresentation,
  combatantId,
  discoverBattleActs,
  resolveBattleRuntimeSubject,
  spellSaveDcForCaster,
} from "@dnd/battle-runtime";
import {
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testUnitChoiceSourceKey,
} from "@dnd/character-creation-runtime/test-support";
import { unitId } from "@dnd/shared/game-facts";
import { expect, test } from "vitest";

import { settleCharacterSheetFromBattle } from "./index.ts";
import { requireResultSuccess } from "./result.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  knownWillingSpellTargetFill,
  legalFighterBuild,
  requireCharacterCombatant,
  requireHoleFromList,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

test("a Fighter / Cleric casts its Cleric spells in battle and keeps the spent slot", () => {
  const clericUnitId = classUnitId(unitId("class_cleric"));
  const finalized = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: "draft:fighter-cleric",
      unitLibrary,
      progression: {
        startingClass: classUnitId(unitId("class_fighter")),
        advancements: [
          {
            classUnitId: clericUnitId,
            hitPointRule: { tag: "fixedHigherLevelGain" },
          },
        ],
      },
      standardArrayAssignment: {
        str: 15,
        dex: 13,
        con: 12,
        int: 10,
        wis: 14,
        cha: 8,
      },
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(clericUnitId, "class_prepared_spell_choices")]:
          ["bless", "command", "cure_wounds", "healing_word"].map(
            creationChoiceOptionId,
          ),
      },
    }),
    unitLibrary,
  });
  if (finalized.tag !== "ready") {
    throw new Error(
      `Expected a legal Fighter / Cleric: ${JSON.stringify(finalized)}`,
    );
  }
  const casterId = combatantId("fighter-cleric:caster");
  const allyId = combatantId("fighter:wounded-ally");
  const caster = characterSheet({
    characterIdText: "character:fighter-cleric",
    combatantId: casterId,
    initiative: 20,
    build: finalized.build,
    currentHp: 5,
  });
  const session = battleSessionFromSheets({
    battleIdText: "battle:fighter-cleric",
    characters: [
      caster,
      characterSheet({
        characterIdText: "character:wounded-ally",
        combatantId: allyId,
        initiative: 10,
        build: legalFighterBuild(4),
        currentHp: 1,
      }),
    ],
    monsters: [],
  });
  // 8 + Proficiency Bonus 2 + Wisdom modifier 2.
  expect(Number(spellSaveDcForCaster(session.state, casterId))).toBe(12);

  const cureWounds = discoverBattleActs(session).find((act) => {
    const invocation = battleActSpellPresentation(act)?.invocation;
    return (
      invocation?.tag === "spellSlot" && invocation.spellId === "cure_wounds"
    );
  });
  if (cureWounds === undefined) throw new Error("Expected a Cure Wounds act.");
  const resolve = (
    fills: Parameters<typeof resolveBattleRuntimeSubject>[0]["fills"],
  ) =>
    resolveBattleRuntimeSubject({
      session,
      subject: cureWounds.subject,
      fills,
    });
  const pendingHoles = (result: ReturnType<typeof resolve>) => {
    if (
      result.tag !== "needsHoles" ||
      result.envelope.frontier.kind !== "holes"
    ) {
      throw new Error(`Expected holes, got ${result.tag}.`);
    }
    return result.envelope.frontier.holes;
  };
  const target = knownWillingSpellTargetFill(
    requireHoleFromList(pendingHoles(resolve([])), "targetChoice"),
    "cure_wounds",
    casterId,
    allyId,
  );
  const resolved = resolve([
    target,
    damageRollFillWithGroups(
      requireHoleFromList(pendingHoles(resolve([target])), "rolledDice"),
      [[3, 4]],
    ),
  ]);
  if (resolved.tag !== "resolved") {
    throw new Error(`Expected resolved Cure Wounds, got ${resolved.tag}.`);
  }

  // 1 + 2d8 (3 and 4) + Wisdom modifier 2.
  expect(Number(resolved.session.state.combatants.get(allyId)?.hp)).toBe(10);
  expect(
    requireCharacterCombatant(resolved.session.state, casterId).origin
      .spellcasting?.spellSlots,
  ).toEqual([
    { slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 },
  ]);
  expect(
    requireResultSuccess(
      settleCharacterSheetFromBattle({
        battleSession: resolved.session,
        combatantId: casterId,
        sheet: caster.sheet,
        unitLibrary,
      }),
    ).spellSlotExpenditures,
  ).toEqual([{ spellLevel: 1, expended: 1 }]);
});
