// RAW: .references/srd-5.2.1/classes.md, Paladin, "Level 9: Abjure Foes"
// ("While Frightened in this way, a target can do only one of the following on
// its turns: move, take an action, or take a Bonus Action.") and "Level 10:
// Aura of Courage" ("If a Frightened ally enters the aura, that condition has
// no effect on that ally while there."); character-origins.md, Halfling,
// "Brave" ("You have Advantage on saving throws you make to avoid or end the
// Frightened condition.").
import {
  battleActUnitPresentation,
  combatantConditions,
  combatantId,
  discoverBattleActs,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  type BattleRuntimeSession,
  type BattleSavingThrowOutcome,
  type CombatantId,
} from "@dnd/battle-runtime";
import { resolveBattleRuntimeSubject } from "@dnd/battle-runtime/consumer-protocol";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { unitId } from "@dnd/shared/game-facts";
import { DieRollResult, movementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import { expect, test } from "vitest";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { paladinLevelPathScenario } from "../../character-creation-runtime/src/paladin-level-path-scenario.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveMartialBuild,
  requireCombatant,
  requireHoleFromList,
  resolvedRuntimeSubject,
  unitLibrary,
  withEmanationAuraMembers,
} from "./sdk-integration.test-support.ts";

const rivalId = combatantId("combatant:abjuring-rival");
const allyId = combatantId("combatant:abjured-ally");
const halflingId = combatantId("combatant:abjured-halfling");
const courageId = combatantId("combatant:courage-paladin");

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

function endTurn(session: BattleRuntimeSession): BattleRuntimeSession {
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === "endTurn",
  );
  if (act === undefined) throw new Error("Expected to end the turn.");
  return resolvedRuntimeSubject(session, act.subject, []);
}

/** The ally's turn, Frightened by the rival, with Aura of Courage near. */
function frightenedAllyTurn(input: { readonly startsInAura: boolean }) {
  const session = battleSessionFromSheets({
    battleIdText: "battle:abjure-foes-aura-of-courage",
    characters: [
      paladin(rivalId, 9, 20),
      fighter(allyId, "species_orc", 15),
      paladin(courageId, 10, 10),
    ],
    monsters: [],
  });
  const cast = abjureFoes(session).resolve([
    { targetId: allyId, succeeded: false, withoutRoll: true },
  ]);
  if (cast.tag !== "resolved") throw new Error(`Abjure Foes: ${cast.tag}`);
  return endTurn(
    input.startsInAura ? inAura(cast.session, true) : cast.session,
  );
}

function inAura(
  session: BattleRuntimeSession,
  inside: boolean,
): BattleRuntimeSession {
  return withEmanationAuraMembers(session, courageId, inside ? [allyId] : []);
}

function frightened(session: BattleRuntimeSession): boolean {
  return hasCondition(
    combatantConditions(session.state, requireCombatant(session.state, allyId)),
    "frightened",
  );
}

/** What the ally can still do of the three, as discovery offers it. */
function offered(session: BattleRuntimeSession): readonly string[] {
  const acts = discoverBattleActs(session).filter(
    ({ subject }) => "actorId" in subject && subject.actorId === allyId,
  );
  return Object.entries({
    move: acts.some(({ subject }) => isMove(subject)),
    action: acts.some(
      ({ subject }) => subject.tag === "action" && subject.action === "dodge",
    ),
    bonusAction: acts.some(
      (act) => battleActUnitPresentation(act)?.unitId === "fighter_second_wind",
    ),
  }).flatMap(([name, isOffered]) => (isOffered ? [name] : []));
}

type Subject = ReturnType<typeof discoverBattleActs>[number]["subject"];

function isMove(subject: Subject): boolean {
  return subject.tag === "runtimeCommand" && subject.command === "move";
}

function moved(session: BattleRuntimeSession): BattleRuntimeSession {
  const act = discoverBattleActs(session).find(({ subject }) =>
    isMove(subject),
  );
  if (act === undefined) throw new Error("Expected the ally's move.");
  const hole = requireHoleFromList(act.initialHoles, "movement");
  return resolvedRuntimeSubject(session, act.subject, [
    {
      kind: "movement",
      holeId: hole.holeId,
      value: {
        speedKind: "walk",
        path: [
          {
            distanceFeet: movementFeet(10),
            activity: "ordinary",
            difficultTerrain: "none",
            movesCloserThroughDirectionalArea: false,
            draggedGrappledTargetIds: [],
          },
        ],
        provokedOpportunityAttacks: [],
        ...(hole.frightenedSourceIds === undefined
          ? {}
          : {
              frightenedSourceApproaches: hole.frightenedSourceIds.map(
                (sourceId) => ({ sourceId, movesCloser: false }),
              ),
            }),
      },
    },
  ]);
}

function dodged(session: BattleRuntimeSession): BattleRuntimeSession {
  return resolvedRuntimeSubject(
    session,
    { tag: "action", actorId: allyId, action: "dodge" },
    [],
  );
}

const ALL = ["move", "action", "bonusAction"];

test("a creature Frightened by Abjure Foes does one of move, action or Bonus Action, but all three in Aura of Courage", () => {
  const outside = frightenedAllyTurn({ startsInAura: false });
  expect(frightened(outside)).toBe(true);
  expect(offered(outside)).toEqual(ALL);
  expect(offered(savedAndRestored(moved(outside)))).toEqual([]);
  expect(offered(savedAndRestored(dodged(outside)))).toEqual([]);

  const inside = frightenedAllyTurn({ startsInAura: true });
  expect(frightened(inside)).toBe(false);
  expect(offered(savedAndRestored(moved(inside)))).toEqual(ALL);
  expect(offered(savedAndRestored(dodged(inside)))).toEqual([
    "move",
    "bonusAction",
  ]);
});

test("a creature that walks into Aura of Courage on its turn is no longer held to one of the three", () => {
  const walked = moved(frightenedAllyTurn({ startsInAura: false }));
  expect(offered(walked)).toEqual([]);
  const entered = savedAndRestored(inAura(walked, true));
  expect(offered(entered)).toEqual(ALL);
  expect(offered(dodged(entered))).toEqual(["move", "bonusAction"]);
});

test("the limit is back when the creature leaves Aura of Courage, and what it did this turn counts", () => {
  const inside = frightenedAllyTurn({ startsInAura: true });

  const left = savedAndRestored(inAura(inside, false));
  expect(frightened(left)).toBe(true);
  expect(offered(left)).toEqual(ALL);
  expect(offered(dodged(left))).toEqual([]);

  expect(offered(savedAndRestored(inAura(moved(inside), false)))).toEqual([]);
  expect(offered(savedAndRestored(inAura(dodged(inside), false)))).toEqual([]);

  // Its next turn, still Frightened and out of the aura.
  const nextTurn = endTurn(endTurn(endTurn(left)));
  expect(offered(nextTurn)).toEqual(ALL);
  expect(offered(moved(nextTurn))).toEqual([]);
});
