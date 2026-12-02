import {
  battleActUnitPresentation,
  combatantId,
  discoverBattleActs,
} from "@dnd/battle-runtime";
import { resolveBattleRuntimeSubject } from "@dnd/battle-runtime/consumer-protocol";
import {
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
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
  restoreCharacterSheet,
  retainCharacterSheetState,
  startLongRest,
  startShortRest,
  type CharacterSheet,
} from "@dnd/character-sheet-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { expect, test } from "vitest";
import { settleCharacterSheetFromBattle } from "./index.ts";
import { requireResultSuccess } from "./result.test-support.ts";
import {
  battleSessionFromSheets,
  characterResources,
  characterSheet,
  requireCharacterCombatant,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const paladinId = combatantId("combatant:devotion-paladin");
const poolId = unitId("paladin_channel_divinity");

function devotionPaladin() {
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:devotion-paladin",
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_paladin"), 3),
    fixtureOptionIds: (source) => {
      if (source.choiceKey === "class_subclass_choice") {
        return [creationChoiceOptionId("subclass_paladin_oath_of_devotion")];
      }
      if (
        source.choiceKey === "class_equipment_choice" ||
        source.choiceKey === "background_equipment_choice"
      ) {
        return [creationChoiceOptionId("option_b")];
      }
      if (source.choiceKey === "equipment_purchase") {
        return [creationChoiceOptionId("weapon_longsword")];
      }
      return undefined;
    },
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") {
    throw new Error(`Paladin creation: ${result.tag}`);
  }
  return characterSheet({
    characterIdText: "character:devotion-paladin",
    combatantId: paladinId,
    build: result.build,
    initiative: 20,
  });
}

function channelDivinity(sheet: CharacterSheet) {
  return requireResultSuccess(
    characterSheetResources(sheet, unitLibrary),
  ).filter(
    (resource) =>
      resource.tag === "useCountResource" && resource.unitId === poolId,
  );
}

function sacredWeapon(session: ReturnType<typeof battleSessionFromSheets>) {
  return discoverBattleActs(session).find(
    (act) => battleActUnitPresentation(act)?.unitId === "paladin_sacred_weapon",
  );
}

function spendChannelDivinity(
  sheet: CharacterSheet,
  session: ReturnType<typeof battleSessionFromSheets>,
) {
  const act = sacredWeapon(session);
  if (act === undefined) throw new Error("Expected earned Sacred Weapon.");
  const resolved = resolveBattleRuntimeSubject({
    session,
    subject: act.subject,
    fills: [],
  });
  if (resolved.tag !== "resolved") {
    throw new Error(`Sacred Weapon: ${resolved.tag}`);
  }
  const dismissal = sacredWeapon(resolved.session);
  if (dismissal === undefined) {
    throw new Error("Expected Sacred Weapon dismissal.");
  }
  const dismissed = resolveBattleRuntimeSubject({
    session: resolved.session,
    subject: dismissal.subject,
    fills: [],
  });
  if (dismissed.tag !== "resolved") {
    throw new Error(`Sacred Weapon dismissal: ${dismissed.tag}`);
  }
  return requireResultSuccess(
    settleCharacterSheetFromBattle({
      sheet,
      battleSession: dismissed.session,
      combatantId: paladinId,
      unitLibrary,
    }),
  );
}

test("earned Sacred Weapon spends Paladin Channel Divinity across battles and rests", () => {
  const paladin = devotionPaladin();
  expect(channelDivinity(paladin.sheet)).toMatchObject([
    { count: 2, expended: 0 },
  ]);
  const first = battleSessionFromSheets({
    battleIdText: "battle:paladin-channel-divinity-first",
    characters: [paladin],
    monsters: [],
  });
  const settled = spendChannelDivinity(paladin.sheet, first);
  expect(settled.resourceExpenditures).toContainEqual({
    tag: "useCountResource",
    unitId: poolId,
    expended: 1,
  });
  const reopened = requireResultSuccess(
    restoreCharacterSheet({
      retained: requireResultSuccess(
        retainCharacterSheetState({ sheet: settled, unitLibrary }),
      ),
      unitLibrary,
    }),
  );
  expect(channelDivinity(reopened)).toMatchObject([{ count: 2, expended: 1 }]);

  const second = battleSessionFromSheets({
    battleIdText: "battle:paladin-channel-divinity-second",
    characters: [{ ...paladin, sheet: reopened }],
    monsters: [],
  });
  const owner = second.context.characters
    .get(paladinId)
    ?.resourceOwnership.find((candidate) => candidate.unit.id === poolId);
  expect(owner).toBeDefined();
  expect(
    characterResources(requireCharacterCombatant(second.state, paladinId)).find(
      (resource) => resource.resourcePoolRef === owner?.resourcePoolRef,
    ),
  ).toMatchObject({ usesRemaining: 1 });
  const spent = spendChannelDivinity(reopened, second);
  expect(channelDivinity(spent)).toMatchObject([{ count: 2, expended: 2 }]);
  const exhausted = battleSessionFromSheets({
    battleIdText: "battle:paladin-channel-divinity-exhausted",
    characters: [{ ...paladin, sheet: spent }],
    monsters: [],
  });
  expect(sacredWeapon(exhausted)).toBeUndefined();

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
    startLongRest({ sheet: spent, timing: { tag: "noPriorLongRest" } }),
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
