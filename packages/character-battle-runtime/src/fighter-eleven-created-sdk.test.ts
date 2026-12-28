import {
  combatantId,
  discoverBattleActs,
  snapshotBattle,
  type BattleFill,
} from "@dnd/battle-runtime";
import { resolveBattleRuntimeSubject } from "@dnd/battle-runtime/consumer-protocol";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";
import {
  classChoice,
  createClassLevelPathBuild,
} from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { fighterLevelPathScenario } from "../../character-creation-runtime/src/fighter-level-path-scenario.test-support.ts";
import { EQUIPMENT_PURCHASE_CHOICE_KEY } from "../../character-creation-runtime/src/phase1-manifest.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  attackRollFill,
  attackSubject,
  attackTargetFill,
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  resolvedRuntimeSubject,
  runtimeResolutionHole,
  srdStatBlock,
  unitFeatureDecisionFill,
} from "./sdk-integration.test-support.ts";

const fighterId = combatantId("combatant:created-fighter");
const skeletonId = combatantId("combatant:skeleton");

const longswordFighterScenario = {
  ...fighterLevelPathScenario,
  levels: {
    ...fighterLevelPathScenario.levels,
    8: {
      choices: [
        ...fighterLevelPathScenario.levels[8].choices,
        classChoice(
          unitId("class_fighter"),
          EQUIPMENT_PURCHASE_CHOICE_KEY,
        )(["weapon_longsword"]),
      ],
    },
  },
};

function createdFighterSession(level: 10 | 11) {
  const session = battleSessionFromSheets({
    battleIdText: `battle:created-fighter-${level}`,
    characters: [
      characterSheet({
        characterIdText: "character:created-fighter",
        combatantId: fighterId,
        build: createClassLevelPathBuild(
          longswordFighterScenario,
          unitLibrary,
          level,
        ),
        initiative: 20,
        unitLibrary,
      }),
    ],
    monsters: [
      monsterBattleInput(
        skeletonId,
        10,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
  });
  // Heroic Warrior asks at the start of the turn; the Fighter declines.
  const start = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === "startTurn",
  );
  if (start === undefined) throw new Error("Expected the start of the turn.");
  const { subject } = start;
  const choice = runtimeResolutionHole(
    resolveBattleRuntimeSubject({ session, subject, fills: [] }),
    "turnStartHeroicInspirationChoice",
  );
  return resolvedRuntimeSubject(session, subject, [
    { kind: choice.kind, holeId: choice.holeId, value: "decline" },
  ]);
}

type Session = ReturnType<typeof createdFighterSession>;

/** A Longsword attack that misses, with this Tactical Master answer. */
function missedLongswordAttack(
  session: Session,
  mastery: "push" | "sap" | "slow" | "decline",
): Session {
  const subject = attackSubject(session, fighterId, "Longsword");
  const resolve = (fills: readonly BattleFill[]) =>
    resolveBattleRuntimeSubject({ session, subject, fills });
  const target = attackTargetFill(
    runtimeResolutionHole(resolve([]), "targetChoice"),
    fighterId,
    skeletonId,
    "Longsword",
  );
  const tacticalMaster = runtimeResolutionHole(
    resolve([target]),
    "unitFeatureDecision",
  );
  expect(tacticalMaster.label).toBe("Tactical Master mastery replacement");
  const choice = unitFeatureDecisionFill(tacticalMaster, mastery);
  const roll = attackRollFill(
    runtimeResolutionHole(resolve([target, choice]), "attackRoll"),
    { total: 1, naturalD20: 1 },
  );
  return resolvedRuntimeSubject(session, subject, [target, choice, roll]);
}

const offeredActions = (session: Session) =>
  discoverBattleActs(session).flatMap(({ subject }) =>
    subject.tag === "action" && subject.actorId === fighterId
      ? [subject.action]
      : [],
  );

const attacksLeft = (session: Session) =>
  snapshotBattle(session.state).turn.actionResources.flatMap((resource) =>
    resource.source === "classFeatureExtraAttack"
      ? [resource.remainingAttacks]
      : [],
  );

// classes.md (Fighter, Extra Attack): "You can attack twice instead of once
// whenever you take the Attack action on your turn."
// classes.md (Fighter, Two Extra Attacks): "You can attack three times instead
// of once whenever you take the Attack action on your turn."
describe("a created Fighter 10 and 11 after sheet handoff", () => {
  test.each([
    { level: 10, attacks: 2 },
    { level: 11, attacks: 3 },
  ] as const)(
    "a Fighter $level attacks $attacks times per Attack action, with Tactical Master on each, and spends one action",
    ({ level, attacks }) => {
      let session = createdFighterSession(level);
      expect(offeredActions(session)).toContain("dash");
      const masteries = (["push", "sap", "slow"] as const).slice(0, attacks);
      for (const [index, mastery] of masteries.entries()) {
        session = missedLongswordAttack(session, mastery);
        const left = attacks - index - 1;
        expect(attacksLeft(session)).toEqual(left === 0 ? [] : [left]);
        // The one action is spent: only its attacks, which a Grapple or a
        // Shove can replace, are left of it.
        expect(new Set(offeredActions(session))).toEqual(
          new Set(left === 0 ? [] : ["attack", "grapple", "shove"]),
        );
      }
    },
  );
});
