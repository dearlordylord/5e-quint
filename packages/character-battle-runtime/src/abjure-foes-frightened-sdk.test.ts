// RAW: .references/srd-5.2.1/character-origins.md, Halfling, "Brave" ("You have
// Advantage on saving throws you make to avoid or end the Frightened
// condition."); classes.md, Paladin, "Level 9: Abjure Foes".
import {
  battleActUnitPresentation,
  combatantId,
  discoverBattleActs,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  type BattleRuntimeSession,
  type BattleSavingThrowOutcome,
  type CombatantId,
} from "@dnd/battle-runtime";
import { resolveBattleRuntimeSubject } from "@dnd/battle-runtime/consumer-protocol";
import { unitId } from "@dnd/shared/game-facts";
import { DieRollResult } from "@dnd/shared/types";
import { Result } from "effect";
import { expect, test } from "vitest";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { paladinLevelPathScenario } from "../../character-creation-runtime/src/paladin-level-path-scenario.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveMartialBuild,
  requireHoleFromList,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const rivalId = combatantId("combatant:abjuring-rival");
const allyId = combatantId("combatant:abjured-ally");
const halflingId = combatantId("combatant:abjured-halfling");

function paladin(id: CombatantId, level: 9 | 10, initiative: number) {
  return characterSheet({
    characterIdText: `character:${id}`,
    combatantId: id,
    build: createClassLevelPathBuild(
      paladinLevelPathScenario,
      unitLibrary,
      level,
    ),
    initiative,
  });
}

function fighter(
  id: CombatantId,
  species: "species_halfling" | "species_orc",
  initiative: number,
) {
  return characterSheet({
    characterIdText: `character:${id}`,
    combatantId: id,
    build: {
      ...levelFiveMartialBuild({
        classUnitId: unitId("class_fighter"),
        weaponUnitId: unitId("weapon_longsword"),
      }),
      species: unitId(species),
      originLanguages: ["Common", "Halfling", "Dwarvish"],
    },
    initiative,
  });
}

function savedAndRestored(session: BattleRuntimeSession): BattleRuntimeSession {
  return Result.getOrThrow(
    restoreBattleRuntimeContinuation(
      Result.getOrThrow(retainBattleRuntimeContinuation(session, null)),
    ),
  ).session;
}

function abjureFoes(session: BattleRuntimeSession) {
  const act = discoverBattleActs(session).find(
    (candidate) =>
      battleActUnitPresentation(candidate)?.unitId === "paladin_abjure_foes",
  );
  if (act === undefined) throw new Error("Expected Abjure Foes.");
  const hole = requireHoleFromList(act.initialHoles, "savingThrowOutcome");
  if (
    !("targetSpatialFactRequest" in hole) ||
    hole.targetSpatialFactRequest === undefined
  )
    throw new Error("Expected the visibility and range request.");
  const { targetSpatialFactRequest } = hole;
  return {
    targetRollModes: hole.targetRollModes,
    resolve: (outcomes: readonly BattleSavingThrowOutcome[]) =>
      resolveBattleRuntimeSubject({
        session,
        subject: act.subject,
        fills: [
          {
            kind: "savingThrowOutcome",
            holeId: hole.holeId,
            value: { outcomes },
            spatialFacts: outcomes.map(({ targetId }) => ({
              ...targetSpatialFactRequest,
              targetId,
            })),
          },
        ],
      }),
  };
}

test("a Halfling's Brave gives Advantage on the save against Abjure Foes, saved and restored", () => {
  const session = battleSessionFromSheets({
    battleIdText: "battle:abjure-foes-brave",
    characters: [
      paladin(rivalId, 9, 20),
      fighter(halflingId, "species_halfling", 15),
      fighter(allyId, "species_orc", 10),
    ],
    monsters: [],
  });
  const brave = [{ targetId: halflingId, rollMode: "advantage" }];
  expect(abjureFoes(session).targetRollModes).toEqual(brave);
  const restored = abjureFoes(savedAndRestored(session));
  expect(restored.targetRollModes).toEqual(brave);

  const withAdvantage = {
    succeeded: false,
    d20TestRoll: {
      tag: "multiple",
      rollMode: "advantage",
      first: DieRollResult(2),
      second: DieRollResult(4),
    },
  } as const;
  expect(
    restored.resolve([{ targetId: halflingId, ...withAdvantage }]).tag,
  ).toBe("resolved");
  expect(restored.resolve([{ targetId: allyId, ...withAdvantage }]).tag).toBe(
    "invalid",
  );
});
