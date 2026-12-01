import {
  battleActUnitPresentation,
  combatantId,
  discoverBattleActs,
} from "@dnd/battle-runtime";
import { resolveBattleRuntimeSubject } from "@dnd/battle-runtime/consumer-protocol";
import {
  advanceCharacterBuildClassLevel,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  isClassLevelThresholdTiers,
  thresholdTierValueAtClassLevel,
} from "@dnd/character-creation-runtime/consumer-protocol";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import {
  CHARACTER_SHEET_SHORT_REST_TICKS,
  characterSheetResources,
  completeLongRest,
  completeShortRest,
  finishLongRest,
  finishShortRest,
  rebuildCharacterSheet,
  startLongRest,
  startShortRest,
  type CharacterSheet,
} from "@dnd/character-sheet-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { Hp, resourceCount } from "@dnd/shared/types";
import { Option } from "effect";
import { expect, test } from "vitest";
import { settleCharacterSheetFromBattle } from "./index.ts";
import { requireResultSuccess } from "./result.test-support.ts";
import {
  battleSessionFromSheets,
  characterResources,
  characterSheet,
  requireCharacterCombatant,
  requireHoleFromList,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const clericId = combatantId("combatant:life-cleric");
const poolId = unitId("cleric_channel_divinity");

function clericBuild(classLevel: number) {
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:life-cleric",
    unitLibrary,
    progression: testProgression(
      unitLibrary,
      unitId("class_cleric"),
      classLevel,
    ),
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") throw new Error(`Cleric creation: ${result.tag}`);
  return result.build;
}

function channelDivinity(sheet: CharacterSheet) {
  return requireResultSuccess(
    characterSheetResources(sheet, unitLibrary),
  ).filter(
    (resource) =>
      resource.tag === "useCountResource" && resource.unitId === poolId,
  );
}

function usePreserveLife(
  sheet: CharacterSheet,
  session: ReturnType<typeof battleSessionFromSheets>,
) {
  const act = discoverBattleActs(session).find(
    (candidate) =>
      battleActUnitPresentation(candidate)?.unitId === "cleric_preserve_life",
  );
  if (act === undefined) throw new Error("Expected Preserve Life act.");
  const hole = requireHoleFromList(
    act.initialHoles,
    "hitPointHealingDistribution",
  );
  const resolved = resolveBattleRuntimeSubject({
    session,
    subject: act.subject,
    fills: [
      {
        kind: "hitPointHealingDistribution",
        holeId: hole.holeId,
        value: { allocations: [{ targetId: clericId, hitPoints: Hp(1) }] },
        spatialFacts: [],
      },
    ],
  });
  if (resolved.tag !== "resolved")
    throw new Error(`Preserve Life: ${resolved.tag}`);
  return requireResultSuccess(
    settleCharacterSheetFromBattle({
      sheet,
      battleSession: resolved.session,
      combatantId: clericId,
      unitLibrary,
    }),
  );
}

test("Preserve Life spends the same Channel Divinity pool across battles and rests", () => {
  const cleric = characterSheet({
    characterIdText: "character:life-cleric",
    combatantId: clericId,
    build: clericBuild(3),
    initiative: 20,
    currentHp: 1,
  });
  const session = battleSessionFromSheets({
    battleIdText: "battle:preserve-life",
    characters: [cleric],
    monsters: [],
  });
  const settled = usePreserveLife(cleric.sheet, session);
  expect(channelDivinity(cleric.sheet)).toMatchObject([
    { count: 2, expended: 0 },
  ]);
  expect(settled.resourceExpenditures).toContainEqual({
    tag: "useCountResource",
    unitId: poolId,
    expended: 1,
  });
  const next = battleSessionFromSheets({
    battleIdText: "battle:preserve-life-next",
    characters: [{ ...cleric, sheet: settled }],
    monsters: [],
  });
  const owner = next.context.characters
    .get(clericId)
    ?.resourceOwnership.find((candidate) => candidate.unit.id === poolId);
  expect(owner).toBeDefined();
  expect(
    characterResources(requireCharacterCombatant(next.state, clericId)).find(
      (resource) => resource.resourcePoolRef === owner?.resourcePoolRef,
    ),
  ).toMatchObject({ usesRemaining: 1 });
  const spent = usePreserveLife(settled, next);
  expect(channelDivinity(spent)).toMatchObject([{ count: 2, expended: 2 }]);

  const shortRest = requireResultSuccess(startShortRest({ sheet: spent }));
  const afterShortRest = requireResultSuccess(
    completeShortRest({
      completion: requireResultSuccess(
        finishShortRest({
          rest: shortRest,
          restedTicks: CHARACTER_SHEET_SHORT_REST_TICKS,
        }),
      ),
      unitLibrary,
    }),
  );
  expect(channelDivinity(afterShortRest)).toMatchObject([
    { count: 2, expended: 1 },
  ]);

  const longRest = requireResultSuccess(
    startLongRest({
      sheet: spent,
      timing: { tag: "noPriorLongRest" },
    }),
  );
  const afterLongRest = requireResultSuccess(
    completeLongRest({
      completion: requireResultSuccess(
        finishLongRest({
          rest: longRest,
          restedTicks: longRest.requiredRestTicks,
        }),
      ),
      unitLibrary,
    }),
  );
  expect(channelDivinity(afterLongRest)).toMatchObject([
    { count: 2, expended: 0 },
  ]);
});

test("Cleric level six increases capacity while preserving an expenditure", () => {
  const { sheet } = characterSheet({
    characterIdText: "character:advancing-cleric",
    combatantId: clericId,
    build: clericBuild(5),
    initiative: 20,
    resourceExpenditures: [
      {
        tag: "useCountResource",
        unitId: poolId,
        expended: resourceCount(1),
      },
    ],
  });
  expect(channelDivinity(sheet)).toMatchObject([{ count: 2, expended: 1 }]);
  const build = requireResultSuccess(
    advanceCharacterBuildClassLevel({
      build: sheet.build,
      unitLibrary,
      levelGain: {
        tag: "classLevelGainWithListPreparedSpellcasting",
        classUnitId: sheet.build.progression.startingClass,
        hitPointRule: { tag: "fixedHigherLevelGain" },
        preparedSpellcasting: { gainedPreparedSpells: [unitId("water_walk")] },
      },
    }),
  );
  const advanced = requireResultSuccess(
    rebuildCharacterSheet({
      characterId: sheet.characterId,
      build,
      hitPointMaximumReduction: Hp(0),
      tempHp: Hp(0),
      conditions: [],
      companion: { tag: "none" },
      unitLibrary,
      resourceExpenditures: sheet.resourceExpenditures,
    }),
  );
  expect(channelDivinity(advanced)).toMatchObject([{ count: 3, expended: 1 }]);
});

test("the authored Channel Divinity cap increases at Cleric level eighteen", () => {
  const unit = Option.getOrThrow(unitLibrary.getUnit(poolId));
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "resource_container" ||
    unit.mechanics.resource.kind !== "use_count"
  ) {
    throw new Error("Expected a Channel Divinity use-count container.");
  }
  const { cap } = unit.mechanics.resource;
  if (cap.kind !== "threshold_tiers" || !isClassLevelThresholdTiers(cap)) {
    throw new Error("Expected Channel Divinity to scale by Cleric level.");
  }
  expect(thresholdTierValueAtClassLevel(cap, 17)).toBe(3);
  expect(thresholdTierValueAtClassLevel(cap, 18)).toBe(4);
});
