import {
  combatantId,
  D20_TEST_FEATURE_DIE_EFFECT_KIND,
  type BattleSavingThrowOutcome,
} from "@dnd/battle-runtime";
import {
  resolveBattleRuntimeSubject,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime/consumer-protocol";
import {
  classUnitId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import { completeSupportedProgressionDraft } from "@dnd/character-creation-runtime/test-support";
import {
  CHARACTER_SHEET_SHORT_REST_TICKS,
  characterSheetResources,
  completeLongRest,
  completeShortRest,
  finishLongRest,
  finishShortRest,
  startLongRest,
  startShortRest,
  type CharacterSheet,
} from "@dnd/character-sheet-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { DieRollResult } from "@dnd/shared/types";
import { expect, test } from "vitest";
import { settleCharacterSheetFromBattle } from "./index.ts";
import { requireResultSuccess } from "./result.test-support.ts";
import {
  areaSavingThrowOutcomeFill,
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  levelFiveWizardBuild,
  requireHoleFromList,
  spellSlotActForProcedure,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const wizardId = combatantId("wizard");
const warlockId = combatantId("warlock");
const ownLuckUnit = unitId("warlock_dark_ones_own_luck");

function fiendWarlockBuild(charisma: 15 | 8) {
  const warlockClass = classUnitId(unitId("class_warlock"));
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:fiend-warlock-${charisma}`,
    unitLibrary,
    progression: {
      startingClass: warlockClass,
      advancements: Array.from({ length: 5 }, () => ({
        classUnitId: warlockClass,
        hitPointRule: { tag: "fixedHigherLevelGain" as const },
      })),
    },
    standardArrayAssignment: {
      str: charisma === 15 ? 8 : 15,
      dex: 13,
      con: 14,
      int: 10,
      wis: 12,
      cha: charisma,
    },
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") throw new Error("Expected a Fiend Warlock.");
  return finalized.build;
}

const failedSave = {
  targetId: warlockId,
  succeeded: false,
  d20TestRoll: { tag: "single", naturalD20: DieRollResult(4) },
} as const satisfies BattleSavingThrowOutcome;

function burningHandsAttempt(session: BattleRuntimeSession) {
  const act = spellSlotActForProcedure(
    session,
    "burning_hands",
    1,
    "saveGatedDamage",
  );
  const save = requireHoleFromList(act.initialHoles, "savingThrowOutcome");
  const firstFill = areaSavingThrowOutcomeFill(save, wizardId, [failedSave]);
  const beforeEffects = resolveBattleRuntimeSubject({
    session,
    subject: act.subject,
    fills: [firstFill],
  });
  if (
    beforeEffects.tag !== "needsHoles" ||
    beforeEffects.envelope.frontier.kind !== "holes"
  ) {
    throw new Error("Expected Burning Hands resolution holes.");
  }
  return {
    act,
    save,
    holes: beforeEffects.envelope.frontier.holes,
  };
}

function spendLuck(session: BattleRuntimeSession) {
  const { act, save, holes } = burningHandsAttempt(session);
  const offered = requireHoleFromList(holes, "savingThrowOutcome");
  const procedureRef = offered.d20TestFeatureDice?.[0]?.procedureRef;
  if (procedureRef === undefined)
    throw new Error("Expected the offered feature procedure.");
  expect(offered.d20TestFeatureDice).toMatchObject([
    { effectKind: D20_TEST_FEATURE_DIE_EFFECT_KIND, rollerId: warlockId },
  ]);
  const modified = areaSavingThrowOutcomeFill(save, wizardId, [
    {
      ...failedSave,
      d20TestAddedDice: [
        {
          kind: "addDie",
          effectKind: D20_TEST_FEATURE_DIE_EFFECT_KIND,
          procedureRef,
          dieRoll: DieRollResult(9),
          succeeded: true,
        },
      ] as const,
    },
  ]);
  const withModifier = resolveBattleRuntimeSubject({
    session,
    subject: act.subject,
    fills: [modified],
  });
  if (
    withModifier.tag !== "needsHoles" ||
    withModifier.envelope.frontier.kind !== "holes"
  ) {
    throw new Error(
      "Expected Burning Hands damage roll after the modified save.",
    );
  }
  const damage = requireHoleFromList(
    withModifier.envelope.frontier.holes,
    "rolledDice",
  );
  const resolved = resolveBattleRuntimeSubject({
    session,
    subject: act.subject,
    fills: [modified, damageRollFillWithGroups(damage, [[1, 1, 1]])],
  });
  if (resolved.tag !== "resolved")
    throw new Error(`Burning Hands: ${resolved.tag}.`);
  return resolved.session;
}

function luckPool(sheet: CharacterSheet) {
  return requireResultSuccess(characterSheetResources(sheet, unitLibrary)).find(
    (resource) =>
      resource.tag === "useCountResource" && resource.unitId === ownLuckUnit,
  );
}

test("Dark One's Own Luck retains spends across Battles and recovers on a Long Rest", () => {
  const warlock = characterSheet({
    characterIdText: "character:fiend",
    combatantId: warlockId,
    build: fiendWarlockBuild(15),
    initiative: 10,
  });
  const wizard = characterSheet({
    characterIdText: "character:wizard",
    combatantId: wizardId,
    build: levelFiveWizardBuild({ preparedSpells: [] }),
    initiative: 20,
  });
  const start = (id: string, sheet: typeof warlock.sheet) =>
    battleSessionFromSheets({
      battleIdText: id,
      characters: [wizard, { ...warlock, sheet }],
      monsters: [],
    });
  const spendAndSettle = (id: string, sheet: typeof warlock.sheet) =>
    requireResultSuccess(
      settleCharacterSheetFromBattle({
        sheet,
        battleSession: spendLuck(start(id, sheet)),
        combatantId: warlockId,
        unitLibrary,
      }),
    );

  expect(luckPool(warlock.sheet)).toMatchObject({ count: 2, expended: 0 });
  const first = spendAndSettle("battle:fiend-first", warlock.sheet);
  expect(luckPool(first)).toMatchObject({ count: 2, expended: 1 });
  const second = spendAndSettle("battle:fiend-second", first);
  expect(luckPool(second)).toMatchObject({ count: 2, expended: 2 });

  const short = requireResultSuccess(startShortRest({ sheet: second }));
  const afterShort = requireResultSuccess(
    completeShortRest({
      completion: requireResultSuccess(
        finishShortRest({
          rest: short,
          restedTicks: CHARACTER_SHEET_SHORT_REST_TICKS,
        }),
      ),
      unitLibrary,
    }),
  );
  expect(luckPool(afterShort)).toMatchObject({ count: 2, expended: 2 });
  const exhausted = burningHandsAttempt(
    start("battle:fiend-exhausted", afterShort),
  );
  expect(requireHoleFromList(exhausted.holes, "rolledDice")).toBeDefined();
  expect(
    exhausted.holes.some((hole) => hole.kind === "savingThrowOutcome"),
  ).toBe(false);

  const long = requireResultSuccess(
    startLongRest({ sheet: afterShort, timing: { tag: "noPriorLongRest" } }),
  );
  const recovered = requireResultSuccess(
    completeLongRest({
      completion: requireResultSuccess(
        finishLongRest({ rest: long, restedTicks: long.requiredRestTicks }),
      ),
      unitLibrary,
    }),
  );
  expect(luckPool(recovered)).toMatchObject({ count: 2, expended: 0 });
  const rested = spendAndSettle("battle:fiend-rested", recovered);
  expect(luckPool(rested)).toMatchObject({ count: 2, expended: 1 });
});

test("Dark One's Own Luck grants a minimum of one at a negative Charisma modifier", () => {
  const { sheet } = characterSheet({
    characterIdText: "character:fiend-low-charisma",
    combatantId: warlockId,
    build: fiendWarlockBuild(8),
    initiative: 10,
  });
  expect(luckPool(sheet)).toMatchObject({ count: 1, expended: 0 });
});
