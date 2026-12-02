// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.SLOTTED_SPELL_CASTER_RECOVERY
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay GH572-CLERIC-BLESSED-HEALER cleric_blessed_healer
// UNIT-IDENTITY-REPLAY: GH572-CLERIC-BLESSED-HEALER cleric_blessed_healer doRecoverCasterWithBlessedHealer
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH572-CLERIC-BLESSED-HEALER cleric_blessed_healer
import {
  battleActSpellPresentation,
  combatantId,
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
import { unitId } from "@dnd/shared/game-facts";

import { defineSelectedIdentityReplayWitness } from "../../battle-runtime/src/selected-identity-witness.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  knownWillingSpellTargetFill,
  legalFighterBuild,
  requireHoleFromList,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

function recoverCasterWithBlessedHealer() {
  const clericUnitId = unitId("class_cleric");
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:blessed-healer",
    unitLibrary,
    progression: testProgression(unitLibrary, clericUnitId, 6),
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(clericUnitId, "class_subclass_choice")]: [
        creationChoiceOptionId("subclass_cleric_life_domain"),
      ],
    },
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") {
    throw new Error(
      `Expected a legal Life Domain Cleric, got ${finalized.tag}.`,
    );
  }
  const casterId = combatantId("cleric:blessed-healer");
  const allyId = combatantId("fighter:wounded-ally");
  const session = battleSessionFromSheets({
    battleIdText: "blessed-healer-sdk",
    characters: [
      characterSheet({
        characterIdText: "character:blessed-healer",
        combatantId: casterId,
        initiative: 20,
        build: finalized.build,
        currentHp: 1,
      }),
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
  const spell = discoverBattleActs(session).find((act) => {
    const invocation = battleActSpellPresentation(act)?.invocation;
    return (
      invocation?.tag === "spellSlot" &&
      invocation.spellId === "cure_wounds" &&
      invocation.slotLevel === 2
    );
  });
  if (spell === undefined)
    throw new Error("Expected an upcast Cure Wounds act.");
  const resolve = (
    fills: Parameters<typeof resolveBattleRuntimeSubject>[0]["fills"],
  ) => resolveBattleRuntimeSubject({ session, subject: spell.subject, fills });
  const pendingTarget = resolve([]);
  if (
    pendingTarget.tag !== "needsHoles" ||
    pendingTarget.envelope.frontier.kind !== "holes"
  ) {
    throw new Error(`Expected target choice, got ${pendingTarget.tag}.`);
  }
  const target = knownWillingSpellTargetFill(
    requireHoleFromList(pendingTarget.envelope.frontier.holes, "targetChoice"),
    "cure_wounds",
    casterId,
    allyId,
  );
  const pendingRoll = resolve([target]);
  if (
    pendingRoll.tag !== "needsHoles" ||
    pendingRoll.envelope.frontier.kind !== "holes"
  ) {
    throw new Error(`Expected healing roll, got ${pendingRoll.tag}.`);
  }
  const roll = requireHoleFromList(
    pendingRoll.envelope.frontier.holes,
    "rolledDice",
  );
  const resolved = resolve([
    target,
    damageRollFillWithGroups(roll, [[1, 1, 1, 1]]),
  ]);
  if (resolved.tag !== "resolved") {
    throw new Error(`Expected resolved Cure Wounds, got ${resolved.tag}.`);
  }
  return {
    casterHp: Number(resolved.session.state.combatants.get(casterId)?.hp),
    allyHp: Number(resolved.session.state.combatants.get(allyId)?.hp),
  };
}

defineSelectedIdentityReplayWitness({
  describeLabel:
    "Blessed Healer restores the caster after a slotted healing spell",
  taskId: "GH572-CLERIC-BLESSED-HEALER",
  initialProjection: { casterHp: 1, allyHp: 1 },
  units: [
    {
      unitId: "cleric_blessed_healer",
      procedures: [
        {
          actionName: "doRecoverCasterWithBlessedHealer",
          discover: recoverCasterWithBlessedHealer,
          projectionAfter: { casterHp: 5, allyHp: 9 },
        },
      ],
    },
  ],
});
