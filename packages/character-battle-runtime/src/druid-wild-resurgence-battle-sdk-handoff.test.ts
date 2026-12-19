// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH964-WILD-RESURGENCE-OWN-TURN-EXCHANGE druid_wild_resurgence
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-slot-feature-use-exchange
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.SPELL_SLOT_FOR_FEATURE_USE_EXCHANGE
import {
  combatantId,
  discoverBattleActs,
  resolveBattleRuntimeSubject,
  type BattleRuntimeSession,
  type BattleSubject,
} from "@dnd/battle-runtime";
import { finalizeCharacterDraft } from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { characterSheetSpellSlots } from "@dnd/character-sheet-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { resourceCount } from "@dnd/shared/types";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import { Result } from "effect";
import { expect, test } from "vitest";

import { settleCharacterSheetFromBattle } from "./index.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveDruidWildShapeKnownFormStatBlockIds,
  monsterBattleInput,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const druidId = combatantId("druid:wild-resurgence-battle");
const opponentId = combatantId("opponent:wild-resurgence-battle");
const wildShape = unitId("druid_wild_shape");

function druidSheet() {
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:wild-resurgence-battle",
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_druid"), 5),
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") throw new Error(JSON.stringify(finalized));
  return characterSheet({
    characterIdText: "character:wild-resurgence-battle",
    combatantId: druidId,
    build: finalized.build,
    initiative: 20,
    druidCircleLand: { land: "temperate" },
    druidWildShapeKnownFormStatBlockIds:
      levelFiveDruidWildShapeKnownFormStatBlockIds,
    resourceExpenditures: [
      {
        tag: "useCountResource",
        unitId: wildShape,
        expended: resourceCount(2),
      },
    ],
  });
}

function druidBattle(druid: ReturnType<typeof druidSheet>) {
  return battleSessionFromSheets({
    battleIdText: "battle:wild-resurgence",
    characters: [druid],
    monsters: [
      monsterBattleInput(
        opponentId,
        10,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
  });
}

function exchangeSubjects(session: BattleRuntimeSession) {
  return discoverBattleActs(session).flatMap(({ subject }) =>
    subject.tag === "runtimeCommand" &&
    subject.command === "exchangeSpellSlotForFeatureUse"
      ? [subject]
      : [],
  );
}

function resolved(session: BattleRuntimeSession, subject: BattleSubject) {
  const result = resolveBattleRuntimeSubject({ session, subject, fills: [] });
  if (result.tag !== "resolved") {
    throw new Error(`Expected resolved, got ${JSON.stringify(result)}`);
  }
  return result.session;
}

function assumedForm(session: BattleRuntimeSession, subject: BattleSubject) {
  const asked = resolveBattleRuntimeSubject({ session, subject, fills: [] });
  if (asked.tag !== "needsHoles" || asked.envelope.frontier.kind !== "holes") {
    throw new Error("Expected the Wild Shape object handling hole.");
  }
  const hole = asked.envelope.frontier.holes.find(
    (candidate) => candidate.kind === "wildShapeEquipmentDisposition",
  );
  if (hole?.kind !== "wildShapeEquipmentDisposition") {
    throw new Error("Expected the Wild Shape object handling hole.");
  }
  const result = resolveBattleRuntimeSubject({
    session,
    subject,
    fills: [
      {
        kind: "wildShapeEquipmentDisposition",
        holeId: hole.holeId,
        value: {
          formLimbs: { kind: "canHandleObjects" },
          choices: hole.candidates.map((item) => ({
            item,
            disposition: "merges",
          })),
        },
      },
    ],
  });
  if (result.tag !== "resolved") {
    throw new Error(`Expected Wild Shape, got ${JSON.stringify(result)}`);
  }
  return result.session;
}

function endTurn(session: BattleRuntimeSession, actorId: typeof druidId) {
  return resolved(session, {
    tag: "runtimeCommand",
    actorId,
    command: "endTurn",
  });
}

function wildShapeUsesRemaining(session: BattleRuntimeSession) {
  const poolRef = session.context.characters
    .get(druidId)
    ?.resourceOwnership.find(
      ({ unit }) => unit.id === wildShape,
    )?.resourcePoolRef;
  const druid = session.state.combatants.get(druidId);
  if (druid?.origin.kind !== "character") throw new Error("Expected Druid.");
  return druid.origin.resources.find(
    (resource) => resource.resourcePoolRef === poolRef,
  )?.usesRemaining;
}

test("a Druid with no Wild Shape uses left spends a Spell Slot for one, once on each of its turns", () => {
  const druid = druidSheet();
  const opening = druidBattle(druid);
  const offered = exchangeSubjects(opening);
  expect(offered.map((subject) => subject.spellSlotLevel)).toEqual([1, 2, 3]);
  const levelOne = offered.find((subject) => subject.spellSlotLevel === 1);
  if (levelOne === undefined) throw new Error("Expected a level 1 exchange.");

  const exchanged = resolved(opening, levelOne);
  expect(wildShapeUsesRemaining(exchanged)).toBe(1);
  expect(exchangeSubjects(exchanged)).toEqual([]);

  const settled = Result.getOrThrow(
    settleCharacterSheetFromBattle({
      sheet: druid.sheet,
      battleSession: exchanged,
      combatantId: druidId,
      unitLibrary,
      statBlockCatalog: srdStatBlockCatalog,
    }),
  );
  expect(settled.resourceExpenditures).toContainEqual({
    tag: "useCountResource",
    unitId: wildShape,
    expended: 1,
  });
  expect(
    characterSheetSpellSlots(settled)?.find((slot) => slot.spellLevel === 1)
      ?.expended,
  ).toBe(1);

  const assumeForm = discoverBattleActs(exchanged).find(
    ({ subject }) =>
      subject.tag === "druidWildShape" && subject.action === "assumeForm",
  );
  if (assumeForm === undefined) throw new Error("Expected Wild Shape.");
  const shaped = assumedForm(exchanged, assumeForm.subject);
  expect(wildShapeUsesRemaining(shaped)).toBe(0);
  expect(exchangeSubjects(shaped)).toEqual([]);
  expect(
    resolveBattleRuntimeSubject({
      session: shaped,
      subject: levelOne,
      fills: [],
    }),
  ).toMatchObject({
    tag: "invalid",
    message: "The character already made this exchange this turn.",
  });

  const opponentTurn = endTurn(shaped, druidId);
  expect(
    resolveBattleRuntimeSubject({
      session: opponentTurn,
      subject: levelOne,
      fills: [],
    }),
  ).toMatchObject({
    tag: "invalid",
    message: "Subject actor is not the current actor.",
  });

  const nextDruidTurn = endTurn(opponentTurn, opponentId);
  expect(nextDruidTurn.state.initiative.round).toBe(2);
  const nextOffers = exchangeSubjects(nextDruidTurn);
  expect(nextOffers.map((subject) => subject.spellSlotLevel)).toEqual([
    1, 2, 3,
  ]);
  expect(wildShapeUsesRemaining(resolved(nextDruidTurn, levelOne))).toBe(1);
});
