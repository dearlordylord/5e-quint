// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.FAILED_SAVE_DAMAGE_ROLL
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.feature-failed-save-damage-roll
import {
  battleActUnitPresentation,
  combatantConditions,
  combatantId,
  discoverBattleActs,
  resolveBattleSubject,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type CombatantId,
} from "@dnd/battle-runtime";
import { resolveBattleRuntimeSubject } from "@dnd/battle-runtime/consumer-protocol";
import { finalizeCharacterDraft } from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { characterSheetResources } from "@dnd/character-sheet-runtime";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { expect, test } from "vitest";
import { settleCharacterSheetFromBattle } from "./index.ts";
import { requireResultSuccess } from "./result.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  monsterBattleInput,
  requireCharacterCombatant,
  requireHole,
  requireHoleFromList,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const clericId = combatantId("combatant:sear-cleric");
const zombieId = combatantId("combatant:sear-zombie");
const skeletonId = combatantId("combatant:sear-skeleton");

function earnedClericSheet() {
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:sear-cleric",
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_cleric"), 5),
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") throw new Error(`Cleric creation: ${result.tag}`);
  return characterSheet({
    characterIdText: "character:sear-cleric",
    combatantId: clericId,
    build: result.build,
    initiative: 20,
  });
}

function turnUndeadAct(session: BattleRuntimeSession) {
  const act = discoverBattleActs(session).find(
    (candidate) =>
      battleActUnitPresentation(candidate)?.unitId === "cleric_turn_undead",
  );
  if (act === undefined) throw new Error("Expected Turn Undead act.");
  return act;
}

function savingThrowFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly {
    readonly targetId: CombatantId;
    readonly succeeded: boolean;
  }[],
): BattleFill {
  if (!("targetSpatialFactRequest" in hole)) {
    throw new Error("Expected Turn Undead's range request.");
  }
  const request = hole.targetSpatialFactRequest;
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: {
      outcomes: outcomes.map((outcome) => ({
        ...outcome,
        withoutRoll: true as const,
      })),
    },
    spatialFacts: outcomes.map(({ targetId }) => ({ ...request, targetId })),
  };
}

function hitPoints(session: BattleRuntimeSession, id: CombatantId): number {
  return Number(session.state.combatants.get(id)?.hp);
}

function turned(session: BattleRuntimeSession, id: CombatantId): boolean {
  const combatant = session.state.combatants.get(id);
  if (combatant === undefined) throw new Error(`Expected ${id}.`);
  return hasCondition(
    combatantConditions(session.state, combatant),
    "incapacitated",
  );
}

test("an earned level 5 Cleric sears the Undead that fail Turn Undead's save", () => {
  const cleric = earnedClericSheet();
  const session = battleSessionFromSheets({
    battleIdText: "battle:sear-undead",
    characters: [cleric],
    monsters: [
      monsterBattleInput(
        zombieId,
        10,
        srdStatBlock(statBlockId("stat_block_zombie")),
      ),
      monsterBattleInput(
        skeletonId,
        9,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
  });
  const act = turnUndeadAct(session);
  const decision = requireHoleFromList(act.initialHoles, "unitFeatureDecision");
  expect(decision.choices).toEqual(["use", "decline"]);
  const fills: BattleFill[] = [
    savingThrowFill(
      requireHoleFromList(act.initialHoles, "savingThrowOutcome"),
      [
        { targetId: zombieId, succeeded: false },
        { targetId: skeletonId, succeeded: true },
      ],
    ),
    { kind: "unitFeatureDecision", holeId: decision.holeId, value: "use" },
  ];
  const roll = requireHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills,
    }),
    "rolledDice",
  );
  const wisdom = requireCharacterCombatant(session.state, clericId).origin
    .d20Statistics.abilityScores.wis;
  const diceCount = Math.max(1, Math.floor((wisdom - 10) / 2));
  expect(roll.label).toContain(`${diceCount}d8`);

  const resolved = resolveBattleRuntimeSubject({
    session,
    subject: act.subject,
    fills: [
      ...fills,
      damageRollFillWithGroups(roll, [
        Array.from({ length: diceCount }, () => 1),
      ]),
    ],
  });
  if (resolved.tag !== "resolved")
    throw new Error(`Turn Undead: ${resolved.tag}`);

  expect(hitPoints(resolved.session, zombieId)).toBe(
    hitPoints(session, zombieId) - diceCount,
  );
  expect(turned(resolved.session, zombieId)).toBe(true);
  expect(hitPoints(resolved.session, skeletonId)).toBe(
    hitPoints(session, skeletonId),
  );
  expect(turned(resolved.session, skeletonId)).toBe(false);
  const settled = requireResultSuccess(
    settleCharacterSheetFromBattle({
      sheet: cleric.sheet,
      battleSession: resolved.session,
      combatantId: clericId,
      unitLibrary,
    }),
  );
  expect(
    requireResultSuccess(characterSheetResources(settled, unitLibrary)).filter(
      (resource) =>
        resource.tag === "useCountResource" &&
        resource.unitId === unitId("cleric_channel_divinity"),
    ),
  ).toMatchObject([{ expended: 1 }]);
});
