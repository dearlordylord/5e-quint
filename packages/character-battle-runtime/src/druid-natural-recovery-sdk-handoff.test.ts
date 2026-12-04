// UNIT-IDENTITY-EVIDENCE: selected-identity-replay GH573-DRUID-NATURAL-RECOVERY druid_natural_recovery
// UNIT-IDENTITY-REPLAY: GH573-DRUID-NATURAL-RECOVERY druid_natural_recovery doCastAndRecoverWithNaturalRecovery
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH573-DRUID-NATURAL-RECOVERY druid_natural_recovery
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.short-rest-spell-slot-recovery character-sheet.class-feature-use-count-resource battle.spell-access-source-scoped-casting character-sheet.druid-circle-land-spell-access
import {
  battleActSpellPresentation,
  battleId,
  battleInitializationIssueMessage,
  initiativeScore,
  startBattle,
  combatantId,
  characterId,
  discoverBattleActs,
  resolveBattleRuntimeSubject,
} from "@dnd/battle-runtime";
import {
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
  testUnitChoiceSourceKey,
} from "@dnd/character-creation-runtime/test-support";
import {
  CHARACTER_SHEET_LONG_REST_BASE_TICKS,
  CHARACTER_SHEET_SHORT_REST_TICKS,
  characterSheetSpellSlots,
  completeLongRest,
  completeShortRest,
  finishLongRest,
  finishShortRest,
  startLongRest,
  startShortRest,
} from "@dnd/character-sheet-runtime";
import { resourceCount, spellSlotLevel } from "@dnd/shared/types";
import { unitId } from "@dnd/shared/game-facts";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import { Option, Result } from "effect";
import { expect, test } from "vitest";
import { buildFor } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";

import { defineSelectedIdentityReplayWitness } from "../../battle-runtime/src/selected-identity-witness.test-support.ts";
import {
  battleCreatureInitFromCharacterBuild,
  characterSheetBattleInit,
  settleCharacterSheetFromBattle,
} from "./index.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveDruidWildShapeKnownFormStatBlockIds,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

test("rejects a retained Circle Spells land without its owning feature", () => {
  expect(
    battleCreatureInitFromCharacterBuild({
      combatantId: combatantId("druid:without-circle-spells"),
      characterId: characterId("character:without-circle-spells"),
      displayName: "Druid",
      build: buildFor("druid", 1),
      initiative: initiativeScore(20),
      ammunitionStocks: [],
      resourceExpenditures: [],
      druidCircleLand: { land: "arid" },
      unitLibrary,
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: {
      message:
        "Circle of the Land selected land requires the Circle Spells feature.",
    },
  });
});

function castAndRecoverWithNaturalRecovery() {
  const druidUnitId = unitId("class_druid");
  const naturalRecovery = unitId("druid_natural_recovery");
  const actorId = combatantId("druid:natural-recovery");
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:natural-recovery",
    unitLibrary,
    progression: testProgression(unitLibrary, druidUnitId, 6),
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(druidUnitId, "class_subclass_choice")]: [
        creationChoiceOptionId("subclass_druid_circle_of_the_land"),
      ],
    },
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") {
    throw new Error(
      `Expected legal level-six Druid: ${JSON.stringify(finalized)}`,
    );
  }
  const buildEntry = {
    combatantId: actorId,
    characterId: characterId("character:natural-recovery"),
    displayName: "Land Druid",
    build: finalized.build,
    initiative: initiativeScore(20),
    ammunitionStocks: [],
    resourceExpenditures: [],
    unitLibrary,
  };
  expect(battleCreatureInitFromCharacterBuild(buildEntry)).toMatchObject({
    _tag: "Failure",
    failure: {
      message:
        "Natural Recovery requires a retained Circle Spells land choice.",
    },
  });
  expect(
    battleCreatureInitFromCharacterBuild({
      ...buildEntry,
      druidCircleLand: { land: "arid" },
      unitLibrary: {
        getUnit: (id) =>
          id === unitId("blur") ? Option.none() : unitLibrary.getUnit(id),
        listUnits: () => unitLibrary.listUnits(),
        requireUnit: (id) => unitLibrary.requireUnit(id),
      },
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: { message: expect.stringContaining("blur") },
  });

  expect(
    battleCreatureInitFromCharacterBuild({
      ...buildEntry,
      druidCircleLand: { land: "arid" },
      unitLibrary: {
        getUnit: (id) =>
          unitLibrary.getUnit(id === unitId("blur") ? druidUnitId : id),
        listUnits: () => unitLibrary.listUnits(),
        requireUnit: (id) => unitLibrary.requireUnit(id),
      },
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: { message: "Expected spell Unit: blur" },
  });

  const druid = characterSheet({
    characterIdText: "character:natural-recovery",
    combatantId: actorId,
    initiative: 20,
    build: finalized.build,
    druidCircleLand: { land: "arid" },
    druidWildShapeKnownFormStatBlockIds:
      levelFiveDruidWildShapeKnownFormStatBlockIds,
  });
  const enter = (sheet: typeof druid.sheet, name: string) =>
    battleSessionFromSheets({
      battleIdText: name,
      characters: [{ ...druid, sheet }],
      monsters: [],
    });
  const creature = Result.getOrThrow(
    characterSheetBattleInit({
      sheet: druid.sheet,
      unitLibrary,
      statBlockCatalog: srdStatBlockCatalog,
      combatantId: actorId,
      displayName: "Land Druid",
      initiative: initiativeScore(20),
      ammunitionStocks: [],
    }),
  );
  const spellcasting = creature.creatureInit.spellcasting;
  if (spellcasting === undefined)
    throw new Error("Expected Druid Spellcasting.");
  const { druidCircleLandSpells: omitted, ...withoutLand } = spellcasting;
  expect(omitted?.land).toBe("arid");
  const missingLand = startBattle({
    battleId: battleId("battle:natural-recovery-missing-land"),
    combatants: [
      {
        ...creature,
        creatureInit: { ...creature.creatureInit, spellcasting: withoutLand },
      },
    ],
  });
  if (Result.isSuccess(missingLand))
    throw new Error("Expected missing land to reject Battle entry.");
  expect(battleInitializationIssueMessage(missingLand.failure)).toContain(
    "Natural Recovery requires a retained Circle Spells land choice.",
  );

  const initial = enter(druid.sheet, "battle:natural-recovery-first");
  const poolRef = initial.context.characters
    .get(actorId)
    ?.resourceOwnership.find(
      ({ unit }) => unit.id === naturalRecovery,
    )?.resourcePoolRef;
  expect(poolRef).toBeDefined();
  const freeCasts = (session: typeof initial) =>
    discoverBattleActs(session).flatMap((act) => {
      const invocation = battleActSpellPresentation(act)?.invocation;
      return invocation?.tag === "spellAccessFreeCast"
        ? [{ act, invocation }]
        : [];
    });
  const firstOffers = freeCasts(initial);
  expect(firstOffers.map(({ invocation }) => invocation.spellId)).toEqual(
    expect.arrayContaining(["blur", "burning_hands", "fireball"]),
  );
  expect(
    firstOffers.every(
      ({ invocation }) => invocation.resourcePoolRef === poolRef,
    ),
  ).toBe(true);
  const initialInvocations = discoverBattleActs(initial).flatMap((act) => {
    const invocation = battleActSpellPresentation(act)?.invocation;
    return invocation === undefined ? [] : [invocation];
  });
  expect(initialInvocations).toContainEqual(
    expect.objectContaining({ tag: "cantrip", spellId: "fire_bolt" }),
  );
  const circleSpellIds = new Set(["blur", "burning_hands", "fireball"]);
  const ordinarySpell = initialInvocations.find(
    (invocation) =>
      invocation.tag === "spellSlot" && !circleSpellIds.has(invocation.spellId),
  );
  expect(ordinarySpell).toBeDefined();
  expect(
    firstOffers.every(({ invocation }) =>
      circleSpellIds.has(invocation.spellId),
    ),
  ).toBe(true);
  const blur = firstOffers.find(
    ({ invocation }) => invocation.spellId === "blur",
  );
  if (blur === undefined) throw new Error("Expected the Circle's Blur.");
  const result = resolveBattleRuntimeSubject({
    session: initial,
    subject: blur.act.subject,
    fills: [],
  });
  if (result.tag !== "resolved") {
    throw new Error(`Expected Blur resolved, got ${result.tag}.`);
  }
  function settleBlur(session: typeof initial, sheet: typeof druid.sheet) {
    const end = discoverBattleActs(session).find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" &&
        subject.command === "endConcentration" &&
        subject.actorId === actorId,
    );
    if (end === undefined)
      throw new Error("Expected the option to end Concentration.");
    const ended = resolveBattleRuntimeSubject({
      session,
      subject: end.subject,
      fills: [],
    });
    if (ended.tag !== "resolved")
      throw new Error(`Expected Concentration to end, got ${ended.tag}.`);
    return Result.getOrThrow(
      settleCharacterSheetFromBattle({
        sheet,
        battleSession: ended.session,
        combatantId: actorId,
        unitLibrary,
        statBlockCatalog: srdStatBlockCatalog,
      }),
    );
  }
  const settled = settleBlur(result.session, druid.sheet);
  expect(settled.resourceExpenditures).toContainEqual({
    tag: "useCountResource",
    unitId: naturalRecovery,
    expended: 1,
  });
  expect(settled.spellSlotExpenditures).toEqual(
    druid.sheet.spellSlotExpenditures,
  );
  const nextBattle = enter(settled, "battle:natural-recovery-second");
  expect(freeCasts(nextBattle)).toEqual([]);
  const ordinaryBlur = discoverBattleActs(nextBattle).find((act) => {
    const invocation = battleActSpellPresentation(act)?.invocation;
    return (
      invocation?.tag === "spellSlot" &&
      invocation.spellId === "blur" &&
      invocation.slotLevel === 2
    );
  });
  if (ordinaryBlur === undefined)
    throw new Error("Expected the Circle's ordinary Blur.");
  const ordinary = resolveBattleRuntimeSubject({
    session: nextBattle,
    subject: ordinaryBlur.subject,
    fills: [],
  });
  if (ordinary.tag !== "resolved")
    throw new Error(`Expected ordinary Blur resolved, got ${ordinary.tag}.`);
  const afterOrdinary = settleBlur(ordinary.session, settled);
  const shortRest = Result.getOrThrow(startShortRest({ sheet: afterOrdinary }));
  const afterShortRest = Result.getOrThrow(
    completeShortRest({
      completion: Result.getOrThrow(
        finishShortRest({
          rest: shortRest,
          restedTicks: CHARACTER_SHEET_SHORT_REST_TICKS,
        }),
      ),
      unitLibrary,
      spellSlotRecoveries: [
        {
          featureUnitId: naturalRecovery,
          refundSpellSlots: [
            { spellLevel: spellSlotLevel(2), count: resourceCount(1) },
          ],
        },
      ],
    }),
  );
  expect(characterSheetSpellSlots(afterOrdinary)).toContainEqual(
    expect.objectContaining({ spellLevel: 2, expended: 1 }),
  );
  expect(characterSheetSpellSlots(afterShortRest)).toEqual(
    characterSheetSpellSlots(druid.sheet),
  );
  expect(afterShortRest.restFeatureUses).toContainEqual({
    tag: "spellSlotRecovery",
    featureUnitId: naturalRecovery,
    usedSinceLongRest: true,
  });
  expect(
    freeCasts(
      enter(afterShortRest, "battle:natural-recovery-after-short-rest"),
    ),
  ).toEqual([]);
  const longRest = Result.getOrThrow(
    startLongRest({
      sheet: afterShortRest,
      timing: { tag: "noPriorLongRest" },
    }),
  );
  const afterLongRest = Result.getOrThrow(
    completeLongRest({
      completion: Result.getOrThrow(
        finishLongRest({
          rest: longRest,
          restedTicks: CHARACTER_SHEET_LONG_REST_BASE_TICKS,
        }),
      ),
      unitLibrary,
      druidCircleLandChoice: "polar",
    }),
  );
  expect(afterLongRest.restFeatureUses).toEqual([]);
  const refreshed = freeCasts(
    enter(afterLongRest, "battle:natural-recovery-after-long-rest"),
  );
  return {
    preparedFreeCastSpellIds: [
      ...new Set(refreshed.map(({ invocation }) => String(invocation.spellId))),
    ].sort(),
  };
}

defineSelectedIdentityReplayWitness({
  describeLabel:
    "Natural Recovery lets a level-six Land Druid cast and recover",
  taskId: "GH573-DRUID-NATURAL-RECOVERY",
  initialProjection: { preparedFreeCastSpellIds: [] as readonly string[] },
  units: [
    {
      unitId: "druid_natural_recovery",
      procedures: [
        {
          actionName: "doCastAndRecoverWithNaturalRecovery",
          discover: castAndRecoverWithNaturalRecovery,
          projectionAfter: {
            preparedFreeCastSpellIds: [
              "fog_cloud",
              "hold_person",
              "sleet_storm",
            ],
          },
        },
      ],
    },
  ],
});
