// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.ongoing-feature-metamagic-options-per-spell
import {
  combatantId,
  discoverBattleActs,
  resolveBattleRuntimeSubject,
  type BattleRuntimeResolutionResult,
  type BattleRuntimeSession,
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
import { unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";

import { metamagicOptionsPerSpell } from "../../battle-runtime/src/battle-reducer/ongoing-feature-augment.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveWizardBuild,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const sorcererId = combatantId("sorcerer:sorcery-incarnate");
const wizardId = combatantId("wizard:sorcery-incarnate-witness");

function sorcererBattle(level: number) {
  const sorcerer = unitId("class_sorcerer");
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:sorcery-incarnate-${level}`,
    unitLibrary,
    progression: testProgression(unitLibrary, sorcerer, level),
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(sorcerer, "class_subclass_choice")]: [
        creationChoiceOptionId("subclass_sorcerer_draconic_sorcery"),
      ],
    },
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready")
    throw new Error(
      `Expected a level ${level} Sorcerer, got ${finalized.tag}.`,
    );
  return battleSessionFromSheets({
    battleIdText: `sorcery-incarnate-sdk-${level}`,
    characters: [
      characterSheet({
        characterIdText: `character:sorcery-incarnate-${level}`,
        combatantId: sorcererId,
        initiative: 20,
        build: finalized.build,
      }),
      characterSheet({
        characterIdText: "character:sorcery-incarnate-witness",
        combatantId: wizardId,
        initiative: 10,
        build: levelFiveWizardBuild({ preparedSpells: [] }),
      }),
    ],
    monsters: [],
  });
}

function resolve(result: BattleRuntimeResolutionResult) {
  if (result.tag !== "resolved")
    throw new Error(`Expected resolved Battle act, got ${result.tag}.`);
  return result.session;
}

function activateInnateSorcery(session: BattleRuntimeSession) {
  const procedureRef = session.context.characters
    .get(sorcererId)
    ?.unitProcedureOwnership.find(
      ({ unitId }) => unitId === "sorcerer_innate_sorcery",
    )?.procedureRef;
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "unitFeature" && subject.procedureRef === procedureRef,
  );
  if (act === undefined) throw new Error("Expected bound Innate Sorcery act.");
  return resolve(
    resolveBattleRuntimeSubject({ session, subject: act.subject, fills: [] }),
  );
}

function optionsPerSpell(session: BattleRuntimeSession) {
  return metamagicOptionsPerSpell(
    session.state,
    session.state.combatants.get(sorcererId),
  );
}

describe("Sorcery Incarnate's Metamagic limit", () => {
  test("allows two Metamagic options on each spell only while Innate Sorcery is active", () => {
    const session = sorcererBattle(7);
    expect(optionsPerSpell(session)).toBe(1);
    expect(optionsPerSpell(activateInnateSorcery(session))).toBe(2);
  });

  test("leaves a Sorcerer without Sorcery Incarnate at one option during Innate Sorcery", () => {
    const session = sorcererBattle(6);
    expect(optionsPerSpell(activateInnateSorcery(session))).toBe(1);
  });
});
