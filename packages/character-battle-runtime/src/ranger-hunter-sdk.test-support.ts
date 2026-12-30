import {
  battleActSpellPresentation,
  combatantId,
  discoverBattleActs,
  resolveBattleRuntimeSubject,
  spellId,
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
import { resourceCount } from "@dnd/shared/types";

import {
  battleProcedureExecutionRefForHole,
  type battleSessionFromSheets,
  characterSheet,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

export const rangerId = combatantId("ranger:hunter-sdk");
export const preyId = combatantId("prey:hunter-sdk");
const markSpell = unitLibrary.requireUnit("hunters_mark");
if (markSpell.kind !== "spell") throw new Error("Expected Hunter's Mark.");
export const favoredEnemyMarkSpellId = spellId(markSpell.id);
export const favoredEnemyMark = {
  tag: "spellAccessFreeCast",
  sourceUnitId: unitId("ranger_favored_enemy"),
  spellId: markSpell.id,
} as const;

export function ranger(
  selection = "escape_the_horde",
  level = 7,
  expended = 0,
  speciesUnitId?: ReturnType<typeof unitId>,
) {
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:hunter-sdk",
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_ranger"), level),
    ...(speciesUnitId === undefined ? {} : { speciesUnitId }),
    ...(level >= 8
      ? {
          standardArrayAssignment: {
            str: 13,
            dex: 15,
            con: 14,
            int: 8,
            wis: 12,
            cha: 10,
          },
        }
      : {}),
    fixtureOptionIds: (source) =>
      source.choiceKey === "equipment_purchase"
        ? [creationChoiceOptionId("weapon_longsword")]
        : undefined,
    loadoutOptionIds: {
      weapon: creationChoiceOptionId("weapon_longsword:one_handed"),
    },
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(
        unitId("ranger_weapon_mastery"),
        "weapon_mastery_options",
      )]: [
        creationChoiceOptionId("weapon_longsword"),
        creationChoiceOptionId("weapon_spear"),
      ],
      [testUnitChoiceSourceKey(
        unitId("class_ranger"),
        "class_subclass_choice",
      )]: [creationChoiceOptionId("subclass_ranger_hunter")],
      [testUnitChoiceSourceKey(unitId("ranger_hunters_prey"), "hunters_prey")]:
        [creationChoiceOptionId("colossus_slayer")],
      [testUnitChoiceSourceKey(
        unitId("ranger_ability_score_improvement_l12"),
        "class_feature_ability_score_increase_choice",
      )]: [creationChoiceOptionId("ability_score:wis:+2:max20")],
      [testUnitChoiceSourceKey(
        unitId("ranger_defensive_tactics"),
        "attack_roll_defense_choice",
      )]: [creationChoiceOptionId(selection)],
    },
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready")
    throw new Error(
      `Expected legal Ranger level ${level} build: ${JSON.stringify(finalized)}`,
    );
  return characterSheet({
    characterIdText: "character:hunter-sdk",
    combatantId: rangerId,
    build: finalized.build,
    initiative: 20,
    resourceExpenditures:
      expended === 0
        ? []
        : [{ ...favoredEnemyMark, expended: resourceCount(expended) }],
  });
}

export function discoverFavoredEnemyCast(
  session: ReturnType<typeof battleSessionFromSheets>,
) {
  const pool = session.context.characters
    .get(rangerId)
    ?.resourceOwnership.find(
      (ownership) => ownership.unit.id === favoredEnemyMark.sourceUnitId,
    );
  if (pool === undefined) throw new Error("Expected Favored Enemy resource.");
  return discoverBattleActs(session).find((act) => {
    const invocation = battleActSpellPresentation(act)?.invocation;
    return (
      act.subject.tag === "bonusActionSpell" &&
      act.subject.actorId === rangerId &&
      invocation?.tag === "spellAccessFreeCast" &&
      invocation.resourcePoolRef === pool.resourcePoolRef &&
      invocation.spellId === favoredEnemyMarkSpellId
    );
  });
}

export function castFavoredEnemyMark(
  session: ReturnType<typeof battleSessionFromSheets>,
) {
  const act = discoverFavoredEnemyCast(session);
  if (act === undefined)
    throw new Error("Expected Hunter's Mark SDK spell route.");
  const target = act.initialHoles.find((hole) => hole.kind === "targetChoice");
  if (target === undefined) throw new Error("Expected mark target.");
  const result = resolveBattleRuntimeSubject({
    session,
    subject: act.subject,
    fills: [
      {
        kind: "targetChoice",
        holeId: target.holeId,
        value: preyId,
        spatialFacts: [
          {
            kind: "spellTarget",
            casterId: rangerId,
            targetId: preyId,
            sourceProcedureRef: battleProcedureExecutionRefForHole(target),
          },
        ],
      },
    ],
  });
  if (result.tag !== "resolved")
    throw new Error(`Expected marked state: ${JSON.stringify(result)}`);
  return result.session;
}

export function endFavoredEnemyMark(
  marked: ReturnType<typeof battleSessionFromSheets>,
) {
  const endMark = discoverBattleActs(marked).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "endConcentration" &&
      subject.actorId === rangerId,
  );
  if (endMark === undefined) throw new Error("Expected end Concentration.");
  const ended = resolveBattleRuntimeSubject({
    session: marked,
    subject: endMark.subject,
    fills: [],
  });
  if (ended.tag !== "resolved") throw new Error(JSON.stringify(ended));
  return ended.session;
}
