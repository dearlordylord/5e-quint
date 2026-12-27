import {
  battleActSpellSlotPresentation,
  combatantId,
  discoverBattleActs,
  resolveBattleSubject,
  type BattleFill,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { sorcererLevelPathScenario } from "../../character-creation-runtime/src/sorcerer-level-path-scenario.test-support.ts";
import {
  areaSavingThrowOutcomeFill,
  battleSessionFromSheets,
  characterResources,
  characterSheet,
  damageRollFillWithGroups,
  monsterBattleInput,
  requireCharacterCombatant,
  requireHole,
  requireResolved,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const sorcererId = combatantId("combatant:created-sorcerer");
const ogreId = combatantId("combatant:created-sorcerer-ogre");

function createdSorcererBattle(level: 9 | 10): BattleRuntimeSession {
  return battleSessionFromSheets({
    battleIdText: `battle:created-sorcerer-${level}`,
    characters: [
      characterSheet({
        characterIdText: "character:created-sorcerer",
        combatantId: sorcererId,
        build: createClassLevelPathBuild(
          sorcererLevelPathScenario,
          unitLibrary,
          level,
        ),
        initiative: 20,
      }),
    ],
    monsters: [
      monsterBattleInput(
        ogreId,
        10,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
    ],
  });
}

function burningHandsActs(session: BattleRuntimeSession, effectKind: string) {
  return discoverBattleActs(session).filter(
    (act) =>
      act.subject.tag === "actionSpell" &&
      act.subject.metamagic?.length === 1 &&
      act.subject.metamagic[0]?.effectKind === effectKind &&
      battleActSpellSlotPresentation(act)?.invocation.spellId ===
        "burning_hands" &&
      battleActSpellSlotPresentation(act)?.invocation.slotLevel === 1,
  );
}

function sorceryPoints(state: BattleRuntimeSession["state"]): number {
  const pool = characterResources(
    requireCharacterCombatant(state, sorcererId),
  ).find((resource) => "pointsRemaining" in resource);
  if (pool === undefined || !("pointsRemaining" in pool))
    throw new Error("Expected the Sorcery Point pool.");
  return Number(pool.pointsRemaining);
}

function firstLevelSlots(state: BattleRuntimeSession["state"]) {
  return requireCharacterCombatant(
    state,
    sorcererId,
  ).origin.spellcasting?.spellSlots.find(({ spellLevel }) => spellLevel === 1);
}

const HEIGHTENED = "saving_throw_disadvantage";

describe("Metamagic on a Sorcerer created directly at 9 and 10", () => {
  test("the Sorcerer 9 starts a battle and is offered no Heightened Spell yet", () => {
    const session = createdSorcererBattle(9);
    expect(burningHandsActs(session, HEIGHTENED)).toEqual([]);
    expect(sorceryPoints(session.state)).toBe(9);
  });

  test("Heightened Spell, gained at 10, gives its target Disadvantage on the save and spends 2 Sorcery Points", () => {
    const session = createdSorcererBattle(10);
    const [act, ...others] = burningHandsActs(session, HEIGHTENED);
    if (act === undefined)
      throw new Error("Expected Heightened Burning Hands.");
    expect(others).toEqual([]);
    const resolveWith = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills,
      });

    const heightenedTarget = requireHole(resolveWith([]), "targetChoice");
    const targetFill: BattleFill = {
      kind: "targetChoice",
      holeId: heightenedTarget.holeId,
      value: ogreId,
    };
    const saveHole = requireHole(
      resolveWith([targetFill]),
      "savingThrowOutcome",
    );
    expect(saveHole.targetRollModes).toContainEqual({
      targetId: ogreId,
      rollMode: "disadvantage",
    });
    const saveFill = areaSavingThrowOutcomeFill(saveHole, sorcererId, [
      { targetId: ogreId, succeeded: false, withoutRoll: true },
    ]);
    const damageHole = requireHole(
      resolveWith([targetFill, saveFill]),
      "rolledDice",
    );
    const resolved = requireResolved(
      resolveWith([
        targetFill,
        saveFill,
        damageRollFillWithGroups(damageHole, [[1, 2, 3]]),
      ]),
    );

    expect(sorceryPoints(session.state)).toBe(10);
    expect(sorceryPoints(resolved.state)).toBe(8);
    expect(firstLevelSlots(resolved.state)).toMatchObject({
      count: 4,
      expended: 1,
    });
    expect(Number(resolved.state.combatants.get(ogreId)?.hp)).toBe(
      Number(session.state.combatants.get(ogreId)?.hp) - 6,
    );
  });
});
