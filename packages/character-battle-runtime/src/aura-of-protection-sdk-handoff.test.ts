// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.EMANATION_AURA_SAVING_THROW_BONUS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.emanation-aura
import {
  combatantId,
  discoverBattleActs,
  type BattleRuntimeSession,
  type BattleSubject,
  type CombatantId,
} from "@dnd/battle-runtime";
import { resolveBattleRuntimeSubject } from "@dnd/battle-runtime/consumer-protocol";
import { finalizeCharacterDraft } from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { unitId } from "@dnd/shared/game-facts";
import { expect, test } from "vitest";
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveLegalFighterBuild,
  levelFiveWizardBuild,
  requireCharacterCombatant,
  requireHoleFromList,
  spellSlotActForProcedure,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const wizardId = combatantId("combatant:aura-wizard");
const paladinId = combatantId("combatant:aura-paladin");
const fighterId = combatantId("combatant:aura-fighter");

function earnedPaladinBuild() {
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:aura-paladin",
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_paladin"), 6),
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready")
    throw new Error(`Paladin creation: ${result.tag}`);
  return result.build;
}

function auraBattle(): BattleRuntimeSession {
  return battleSessionFromSheets({
    battleIdText: "battle:aura-of-protection",
    characters: [
      characterSheet({
        characterIdText: "character:aura-wizard",
        combatantId: wizardId,
        build: levelFiveWizardBuild({ preparedSpells: [] }),
        initiative: 20,
      }),
      characterSheet({
        characterIdText: "character:aura-paladin",
        combatantId: paladinId,
        build: earnedPaladinBuild(),
        initiative: 15,
      }),
      characterSheet({
        characterIdText: "character:aura-fighter",
        combatantId: fighterId,
        build: levelFiveLegalFighterBuild(),
        initiative: 10,
      }),
    ],
    monsters: [],
  });
}

function reportAct(session: BattleRuntimeSession) {
  const act = discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "reportEmanationAuraMembers" &&
      candidate.subject.originId === paladinId,
  );
  if (act === undefined) throw new Error("Expected the aura report act.");
  return act.subject;
}

function withMembers(
  subject: BattleSubject,
  memberIds: readonly CombatantId[],
): BattleSubject {
  if (
    subject.tag !== "runtimeCommand" ||
    subject.command !== "reportEmanationAuraMembers"
  )
    throw new Error("Expected the aura report subject.");
  return { ...subject, memberIds: [...memberIds] };
}

test("an earned level 6 Paladin's Aura of Protection reaches a reported ally's save", () => {
  const session = auraBattle();
  const subject = reportAct(session);
  expect(subject).toMatchObject({ originId: paladinId, memberIds: [] });
  const resolved = resolveBattleRuntimeSubject({
    session,
    subject: withMembers(subject, [fighterId]),
    fills: [],
  });
  if (resolved.tag !== "resolved")
    throw new Error(`Aura report: ${resolved.tag}`);
  expect(reportAct(resolved.session)).toMatchObject({
    memberIds: [fighterId],
  });

  const charisma = requireCharacterCombatant(session.state, paladinId).origin
    .d20Statistics.abilityScores.cha;
  const bonus = Math.max(1, Math.floor((charisma - 10) / 2));
  const save = requireHoleFromList(
    spellSlotActForProcedure(
      resolved.session,
      "burning_hands",
      1,
      "saveGatedDamage",
    ).initialHoles,
    "savingThrowOutcome",
  );
  const auraTerm = (targetId: CombatantId) =>
    expect.objectContaining({
      targetId,
      source: "emanationAura",
      sourceCombatantId: paladinId,
      delta: { kind: "fixedNumber", sign: "+", amount: bonus },
    });
  expect(save.targetBonuses).toEqual(
    expect.arrayContaining([auraTerm(paladinId), auraTerm(fighterId)]),
  );
  expect(save.targetBonuses).not.toContainEqual(auraTerm(wizardId));
});
