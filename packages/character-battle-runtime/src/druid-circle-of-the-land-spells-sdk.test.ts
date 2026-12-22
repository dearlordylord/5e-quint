// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-damage-save-or-attack
import {
  combatantId,
  resolveBattleSubject,
  type BattleFill,
} from "@dnd/battle-runtime";
import {
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";
import {
  battleProcedureExecutionRefForHole,
  battleSessionFromSheets,
  characterSheet,
  levelFiveDruidWildShapeKnownFormStatBlockIds,
  monsterBattleInput,
  requireHole,
  requireHoleFromList,
  spellSlotActForProcedure,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const druidId = combatantId("druid:circle-of-the-land");
const shrubId = combatantId("awakened-shrub:circle-of-the-land");

/** A Circle of the Land Druid 7 of the given land. */
function landDruidBattle(land: "arid" | "polar") {
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:land-druid-${land}`,
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_druid"), 7),
    fixtureOptionIds: (source) =>
      source.choiceKey === "class_subclass_choice"
        ? [creationChoiceOptionId("subclass_druid_circle_of_the_land")]
        : undefined,
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") throw new Error(JSON.stringify(finalized));
  return battleSessionFromSheets({
    battleIdText: `battle:land-druid-${land}`,
    characters: [
      characterSheet({
        characterIdText: `character:land-druid-${land}`,
        combatantId: druidId,
        build: finalized.build,
        initiative: 20,
        druidCircleLand: { land },
        druidWildShapeKnownFormStatBlockIds:
          levelFiveDruidWildShapeKnownFormStatBlockIds,
      }),
    ],
    monsters: [
      monsterBattleInput(
        shrubId,
        10,
        srdStatBlock(statBlockId("stat_block_awakened_shrub")),
      ),
    ],
  });
}

describe("Circle of the Land Druid 7 land spells in battle", () => {
  // dearlordylord/5e-quint#970: the arid land's granted Blight had no
  // installed Unit, so the Druid couldn't enter battle.
  test("an arid Druid casts Blight, and an Awakened Shrub (a Plant) fails without rolling", () => {
    const session = landDruidBattle("arid");
    const act = spellSlotActForProcedure(
      session,
      "blight",
      4,
      "saveGatedDamage",
    );
    const targetHole = requireHoleFromList(act.initialHoles, "targetChoice");
    const targetFill: BattleFill = {
      kind: "targetChoice",
      holeId: targetHole.holeId,
      value: shrubId,
      spatialFacts: [
        {
          kind: "spellTarget",
          casterId: druidId,
          targetId: shrubId,
          sourceProcedureRef: battleProcedureExecutionRefForHole(targetHole),
        },
      ],
    };
    const saveHole = requireHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    );

    expect(saveHole.targetAutomaticFailures).toEqual([
      { targetId: shrubId, creatureType: "plant" },
    ]);
  });

  // Ice Storm was installed, but its Difficult Terrain phase failed spell
  // admission, so a polar Druid couldn't enter battle either.
  test("a polar Druid casts Ice Storm", () => {
    const session = landDruidBattle("polar");
    const act = spellSlotActForProcedure(
      session,
      "ice_storm",
      4,
      "saveGatedDamage",
    );

    expect(
      requireHoleFromList(act.initialHoles, "savingThrowOutcome"),
    ).toMatchObject({
      ability: "dex",
    });
  });
});
