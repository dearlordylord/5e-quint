import {
  combatantId,
  discoverBattleActs,
  endTurn,
  resolveBattleSubject,
} from "@dnd/battle-runtime";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import {
  advanceCharacterBuildClassLevel,
  characterEquipmentItemId,
  characterEquipmentItemUnitId,
  creationChoiceOptionId,
  decodeStoredCharacterBuild,
  finalizeCharacterDraft,
  retainCharacterBuild,
  restoreCharacterBuild,
} from "@dnd/character-creation-runtime";
import { characterBuildFeatureUnitIds } from "@dnd/character-creation-runtime/consumer-protocol";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { setCharacterSheetEquipmentLoadout } from "@dnd/character-sheet-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Result } from "effect";
import { expect, test } from "vitest";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowTargetModifiers,
} from "../../battle-runtime/src/battle-reducer/saving-throw-modifier-collector.ts";
import {
  attackRollFill,
  attackTargetFill,
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  requireHole,
  requireHoleFromList,
  requireResolved,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const actorId = combatantId("barbarian");
const opponentId = combatantId("opponent");
const dangerSense = unitId("barbarian_danger_sense");
const recklessAttack = unitId("barbarian_reckless_attack");

function success<A, E>(result: Result.Result<A, E>): A {
  if (Result.isFailure(result)) throw new Error(JSON.stringify(result.failure));
  return result.success;
}

function barbarianBuild(level: 1 | 2) {
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:barbarian-level-${level}`,
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_barbarian"), level),
    fixtureOptionIds: ({ choiceKey }) => {
      if (choiceKey === "equipment_purchase")
        return [creationChoiceOptionId("weapon_dagger")];
      if (
        choiceKey === "class_equipment_choice" ||
        choiceKey === "background_equipment_choice"
      )
        return [creationChoiceOptionId("option_b")];
      if (choiceKey === "weapon_mastery_options")
        return ["weapon_longsword", "weapon_spear", "weapon_greataxe"].map(
          creationChoiceOptionId,
        );
      return undefined;
    },
    standardArrayAssignment: {
      str: 10,
      dex: 15,
      con: 14,
      int: 8,
      wis: 13,
      cha: 12,
    },
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready")
    throw new Error(`Expected a ready Barbarian build, got ${result.tag}.`);
  return result.build;
}

function barbarianBattle(build: ReturnType<typeof barbarianBuild>) {
  const dagger = characterEquipmentItemId({
    slot: "main",
    unitId: success(characterEquipmentItemUnitId(unitId("weapon_dagger"))),
  });
  const loadout = success(
    setCharacterSheetEquipmentLoadout({
      build,
      unitLibrary,
      patch: { weapon: { itemId: dagger, grip: "one_handed" } },
    }),
  );
  return battleSessionFromSheets({
    battleIdText: "battle:barbarian-level-2-grants",
    characters: [
      characterSheet({
        characterIdText: "character:barbarian",
        combatantId: actorId,
        build: { ...build, equipment: { ...build.equipment, loadout } },
        initiative: 20,
      }),
    ],
    monsters: [
      monsterBattleInput(
        opponentId,
        10,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
  });
}

function openingAttack(session: ReturnType<typeof barbarianBattle>) {
  const acts = discoverBattleActs(session);
  const attack = acts.find(
    ({ subject, initialHoles }) =>
      subject.actorId === actorId &&
      subject.tag === "action" &&
      subject.action === "attack" &&
      subject.attackAbility === "dex" &&
      initialHoles.some(
        (hole) =>
          hole.kind === "targetChoice" &&
          hole.attack?.targetConstraint.kind === "meleeReach",
      ),
  );
  if (attack === undefined)
    throw new Error(
      "Expected a Dexterity melee weapon attack. Issued choices: " +
        JSON.stringify(
          acts
            .filter(({ subject }) => subject.actorId === actorId)
            .map(({ subject, initialHoles }) => ({ subject, initialHoles })),
        ),
    );
  const target = requireHoleFromList(attack.initialHoles, "targetChoice");
  const selected = attackTargetFill(target, actorId, opponentId, "Dagger");
  const aimed = resolveBattleSubject({
    state: session.state,
    subject: attack.subject,
    fills: [selected],
  });
  if (aimed.tag === "invalid") throw new Error(aimed.message);
  const roll = requireHole(aimed, "attackRoll");
  if (!("attack" in roll)) throw new Error("Expected a weapon attack roll.");
  expect(roll.attack).toMatchObject({
    kind: "weapon",
    weapon: { weaponUnitId: "weapon_dagger" },
  });
  return { attack, selected, roll };
}

function dexteritySaveModes(session: ReturnType<typeof barbarianBattle>) {
  return savingThrowTargetModifiers(
    session.state,
    { ability: "dex", against: AGAINST_NONMAGICAL_EFFECT },
    "everyCombatant",
  ).targetRollModes;
}

test("a level-one Barbarian has neither level-two feature", () => {
  const build = barbarianBuild(1);
  const grants = characterBuildFeatureUnitIds(build, unitLibrary);
  expect(grants).not.toContain(dangerSense);
  expect(grants).not.toContain(recklessAttack);
  const session = barbarianBattle(build);
  expect(dexteritySaveModes(session)).toEqual([]);
  expect(openingAttack(session).roll.ongoingFeatureActivations).toBeUndefined();
});

test("earned and direct Barbarian level two admit Danger Sense and Reckless Attack", () => {
  const starting = barbarianBuild(1);
  const advanced = success(
    advanceCharacterBuildClassLevel({
      build: starting,
      unitLibrary,
      levelGain: {
        tag: "classLevelGain",
        classUnitId: starting.progression.startingClass,
        hitPointRule: { tag: "fixedHigherLevelGain" },
      },
    }),
  );
  const stored = success(
    retainCharacterBuild({ build: advanced, unitLibrary }),
  );
  const reopened = success(
    restoreCharacterBuild({
      retained: success(
        decodeStoredCharacterBuild(JSON.parse(JSON.stringify(stored))),
      ),
      unitLibrary,
    }),
  );
  expect(reopened).toEqual(advanced);

  const direct = barbarianBuild(2);
  expect(characterBuildFeatureUnitIds(reopened, unitLibrary)).toEqual(
    characterBuildFeatureUnitIds(direct, unitLibrary),
  );
  expect(characterBuildFeatureUnitIds(reopened, unitLibrary)).toEqual(
    expect.arrayContaining([dangerSense, recklessAttack]),
  );

  const session = barbarianBattle(reopened);
  const directSession = barbarianBattle(direct);
  expect(dexteritySaveModes(session)).toEqual([
    { targetId: actorId, rollMode: "advantage" },
  ]);
  expect(dexteritySaveModes(directSession)).toEqual(
    dexteritySaveModes(session),
  );

  const opening = openingAttack(session);
  const offered = session.context.characters
    .get(actorId)
    ?.unitProcedureOwnership.find(({ unitId }) => unitId === recklessAttack);
  if (offered === undefined)
    throw new Error("Expected the admitted Reckless Attack procedure.");
  expect(opening.roll.ongoingFeatureActivations).toEqual([
    { procedureRef: offered.procedureRef, rollMode: "normal" },
  ]);
  expect(openingAttack(directSession).roll.ongoingFeatureActivations).toEqual(
    opening.roll.ongoingFeatureActivations,
  );
  expect(opening.roll.rollMode).toBeUndefined();

  const reportedMiss = attackRollFill(opening.roll, {
    total: 1 + opening.roll.attackBonus,
    naturalD20: 1,
    rollMode: "normal",
  });
  const afterOpening = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: opening.attack.subject,
      fills: [
        opening.selected,
        {
          ...reportedMiss,
          value: {
            ...reportedMiss.value,
            activatedOngoingFeatureProcedureRef: offered.procedureRef,
          },
        },
      ],
    }),
  ).state;
  expect(incomingAttackRollMode(session, afterOpening)).toBe("advantage");

  const afterOrdinaryMiss = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: opening.attack.subject,
      fills: [opening.selected, reportedMiss],
    }),
  ).state;
  expect(incomingAttackRollMode(session, afterOrdinaryMiss)).toBeUndefined();
});

function incomingAttackRollMode(
  session: ReturnType<typeof barbarianBattle>,
  state: ReturnType<typeof barbarianBattle>["state"],
) {
  const opponentTurn = requireResolved(endTurn({ state, actorId })).state;
  const opponentSession = battleRuntimeSessionForTest({
    state: opponentTurn,
    context: session.context,
  });
  const opponentAttack = discoverBattleActs(opponentSession).find(
    ({ subject, initialHoles }) =>
      subject.actorId === opponentId &&
      subject.tag === "action" &&
      subject.action === "attack" &&
      initialHoles.some(
        (hole) =>
          hole.kind === "targetChoice" &&
          hole.attack?.targetConstraint.kind === "meleeReach",
      ),
  );
  if (opponentAttack === undefined)
    throw new Error("Expected an ordinary Skeleton attack.");
  const target = requireHoleFromList(
    opponentAttack.initialHoles,
    "targetChoice",
  );
  const roll = requireHole(
    resolveBattleSubject({
      state: opponentTurn,
      subject: opponentAttack.subject,
      fills: [attackTargetFill(target, opponentId, actorId, "Skeleton attack")],
    }),
    "attackRoll",
  );
  return roll.rollMode;
}
