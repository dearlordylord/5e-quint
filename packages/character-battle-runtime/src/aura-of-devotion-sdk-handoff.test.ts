// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.EMANATION_AURA_CONDITION_IMMUNITY
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.emanation-aura-member-grant
import {
  battleActSpellPresentation,
  combatantConditions,
  combatantId,
  discoverBattleActs,
  resolveBattleRuntimeSubject,
  spellId,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeResolutionResult,
  type BattleRuntimeSession,
  type CombatantId,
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
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { unitId } from "@dnd/shared/game-facts";
import { expect, test } from "vitest";
import { spellTargetListFill } from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveLegalFighterBuild,
  levelFiveWizardBuild,
  requireCharacterCombatant,
  requireHoleFromList,
  savingThrowOutcomeFill,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const wizardId = combatantId("combatant:devotion-wizard");
const paladinId = combatantId("combatant:devotion-paladin");
const fighterId = combatantId("combatant:devotion-fighter");
const charmPerson = unitId("charm_person");

function earnedDevotionPaladinBuild() {
  const paladin = unitId("class_paladin");
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:devotion-paladin",
    unitLibrary,
    progression: testProgression(unitLibrary, paladin, 7),
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(paladin, "class_subclass_choice")]: [
        creationChoiceOptionId("subclass_paladin_oath_of_devotion"),
      ],
    },
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready")
    throw new Error(`Paladin creation: ${result.tag}`);
  return result.build;
}

function auraBattle(): BattleRuntimeSession {
  const fighter = characterSheet({
    characterIdText: "character:devotion-fighter",
    combatantId: fighterId,
    build: levelFiveLegalFighterBuild(),
    initiative: 10,
  });
  return battleSessionFromSheets({
    battleIdText: "battle:aura-of-devotion",
    characters: [
      characterSheet({
        characterIdText: "character:devotion-wizard",
        combatantId: wizardId,
        build: levelFiveWizardBuild({ preparedSpells: [charmPerson] }),
        initiative: 20,
      }),
      characterSheet({
        characterIdText: "character:devotion-paladin",
        combatantId: paladinId,
        build: earnedDevotionPaladinBuild(),
        initiative: 15,
      }),
      { ...fighter, sheet: { ...fighter.sheet, conditions: ["charmed"] } },
    ],
    monsters: [],
  });
}

function resolve(result: BattleRuntimeResolutionResult) {
  if (result.tag !== "resolved")
    throw new Error(`Expected resolved Battle act, got ${result.tag}.`);
  return result.session;
}

function hole<K extends BattleHole["kind"]>(
  result: BattleRuntimeResolutionResult,
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  if (result.tag !== "needsHoles" || result.envelope.frontier.kind !== "holes")
    throw new Error(`Expected ${kind} Battle hole.`);
  return requireHoleFromList(result.envelope.frontier.holes, kind);
}

function reported(
  session: BattleRuntimeSession,
  memberIds: readonly CombatantId[],
): BattleRuntimeSession {
  const act = discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "reportEmanationAuraMembers" &&
      candidate.subject.originId === paladinId,
  );
  if (
    act?.subject.tag !== "runtimeCommand" ||
    act.subject.command !== "reportEmanationAuraMembers"
  )
    throw new Error("Expected the aura report act.");
  return resolve(
    resolveBattleRuntimeSubject({
      session,
      subject: { ...act.subject, memberIds: [...memberIds] },
      fills: [],
    }),
  );
}

function castCharmPersonAtFighter(session: BattleRuntimeSession) {
  const act = discoverBattleActs(session).find((candidate) => {
    const invocation = battleActSpellPresentation(candidate)?.invocation;
    return (
      invocation?.tag === "spellSlot" &&
      invocation.spellId === spellId(charmPerson) &&
      invocation.slotLevel === 1
    );
  });
  if (act === undefined) throw new Error("Expected prepared Charm Person.");
  const submit = (fills: readonly BattleFill[]) =>
    resolveBattleRuntimeSubject({ session, subject: act.subject, fills });
  const targets = spellTargetListFill(
    hole(submit([]), "spellTargetList"),
    wizardId,
    charmPerson,
    [fighterId],
  );
  const save = hole(submit([targets]), "savingThrowOutcome");
  return resolve(
    submit([
      targets,
      savingThrowOutcomeFill(save, [
        { targetId: fighterId, succeeded: false, withoutRoll: true },
      ]),
    ]),
  );
}

function fighterHas(
  session: BattleRuntimeSession,
  condition: "charmed",
): boolean {
  return hasCondition(
    combatantConditions(
      session.state,
      requireCharacterCombatant(session.state, fighterId),
    ),
    condition,
  );
}

test("an earned level 7 Devotion Paladin's aura shields a reported ally from Charmed", () => {
  const session = auraBattle();
  expect(fighterHas(session, "charmed")).toBe(true);

  const inAura = reported(session, [fighterId]);
  expect(fighterHas(inAura, "charmed")).toBe(false);

  const cast = castCharmPersonAtFighter(inAura);
  expect(
    requireCharacterCombatant(cast.state, fighterId).activeEffects,
  ).not.toContainEqual(
    expect.objectContaining({ kind: "condition", conditions: ["charmed"] }),
  );

  // Leaving the aura: the Charmed condition the fighter kept holds again.
  const left = reported(cast, []);
  expect(fighterHas(left, "charmed")).toBe(true);
});
