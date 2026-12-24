// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-damage-roll-ability-modifier
import {
  combatantId,
  discoverBattleActs,
  resolveBattleSubject,
  type BattleFill,
  type BattleHole,
} from "@dnd/battle-runtime";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import { characterBuildUnitRefs } from "@dnd/character-creation-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import {
  areaSavingThrowOutcomeFill,
  battleProcedureExecutionRefForHole,
  requireCharacterCombatant,
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  monsterBattleInput,
  requireHole,
  requireHoleFromList,
  requireResolved,
  savingThrowOutcomeFill,
  spellSlotActForProcedure,
  srdStatBlock,
} from "./sdk-integration.test-support.ts";

const wizardId = combatantId("combatant:created-evoker");
const ogreId = combatantId("combatant:created-evoker-ogre");
const INT_MODIFIER = 3;

const createdWizardTen = createClassLevelPathBuild(
  wizardLevelPathScenario,
  unitLibrary,
  10,
);

function evokerSession() {
  return battleSessionFromSheets({
    battleIdText: "battle:created-evoker",
    characters: [
      characterSheet({
        characterIdText: "character:created-evoker",
        combatantId: wizardId,
        build: createdWizardTen,
        initiative: 20,
        unitLibrary,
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

type Session = ReturnType<typeof evokerSession>;

function offeredModifiers(hole: BattleHole) {
  return "spellDamageRollAbilityModifiers" in hole
    ? hole.spellDamageRollAbilityModifiers
    : undefined;
}

function ogreHp(state: Session["state"]): number {
  return Number(state.combatants.get(ogreId)?.hp);
}

function fifthLevelSlots(state: Session["state"]) {
  return requireCharacterCombatant(
    state,
    wizardId,
  ).origin.spellcasting?.spellSlots.find(({ spellLevel }) => spellLevel === 5);
}

function endTurn(session: Session): Session {
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === "endTurn",
  );
  if (act === undefined) throw new Error("Expected to end the turn.");
  return battleRuntimeSessionForTest({
    context: session.context,
    state: requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [],
      }),
    ).state,
  });
}

function evocationSpellDamageRollAfterFailedSave(session: Session) {
  const act = spellSlotActForProcedure(
    session,
    "cone_of_cold",
    5,
    "saveGatedDamage",
  );
  const protectionFill = {
    kind: "spellTargetList",
    holeId: requireHoleFromList(act.initialHoles, "spellTargetList").holeId,
    value: { targetIds: [] },
    spatialFacts: [],
  } as const;
  const saveFill = areaSavingThrowOutcomeFill(
    requireHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [protectionFill],
      }),
      "savingThrowOutcome",
    ),
    wizardId,
    [{ targetId: ogreId, succeeded: false, withoutRoll: true }],
  );
  const hole = requireHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [protectionFill, saveFill],
    }),
    "rolledDice",
  );
  return { act, hole, fills: [protectionFill, saveFill] as const };
}

function otherSchoolSpellDamageRollAfterFailedSave(session: Session) {
  const act = spellSlotActForProcedure(
    session,
    "mind_spike",
    2,
    "saveGatedDamage",
  );
  const targetHole = requireHoleFromList(act.initialHoles, "targetChoice");
  const targetFill: Extract<BattleFill, { readonly kind: "targetChoice" }> = {
    kind: "targetChoice",
    holeId: targetHole.holeId,
    value: ogreId,
    spatialFacts: [
      {
        kind: "spellTarget",
        casterId: wizardId,
        targetId: ogreId,
        sourceProcedureRef: battleProcedureExecutionRefForHole(targetHole),
      },
    ],
  };
  const saveFill = savingThrowOutcomeFill(
    requireHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill],
      }),
      "savingThrowOutcome",
    ),
    [{ targetId: ogreId, succeeded: false, withoutRoll: true }],
  );
  const hole = requireHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [targetFill, saveFill],
    }),
    "rolledDice",
  );
  return { act, hole, fills: [targetFill, saveFill] as const };
}

function castEvocationWithIntModifier(session: Session): Session {
  const { act, hole, fills } = evocationSpellDamageRollAfterFailedSave(session);
  const [option, ...others] = offeredModifiers(hole) ?? [];
  if (option === undefined) throw new Error("Expected the Int modifier.");
  expect(others).toEqual([]);
  expect(option).toMatchObject({
    groupIndex: 0,
    ability: "int",
    abilityModifier: INT_MODIFIER,
    label: "Add INT modifier to the cold damage roll",
  });
  const resolved = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        ...fills,
        {
          ...damageRollFillWithGroups(hole, [[1, 1, 1, 1, 1, 1, 1, 1]]),
          spellDamageRollAbilityModifiers: [
            {
              procedureRef: option.procedureRef,
              groupIndex: option.groupIndex,
            },
          ],
        },
      ],
    }),
  );
  return battleRuntimeSessionForTest({
    context: session.context,
    state: resolved.state,
  });
}

describe("Empowered Evocation on a Wizard 10 created directly", () => {
  test("the created build owns Empowered Evocation and has Intelligence 17", () => {
    expect(
      characterBuildUnitRefs(createdWizardTen, unitLibrary).some(
        (ref) => ref.unitId === unitId("wizard_empowered_evocation"),
      ),
    ).toBe(true);
    expect(createdWizardTen.abilityScores.int).toBe(17);
  });

  test("adds the Intelligence modifier once to each Evocation spell's damage roll, spending a 5th-level slot each time", () => {
    const opening = evokerSession();
    const first = castEvocationWithIntModifier(opening);
    expect(ogreHp(first.state)).toBe(
      ogreHp(opening.state) - (8 * 1 + INT_MODIFIER),
    );
    expect(fifthLevelSlots(first.state)).toMatchObject({
      count: 2,
      expended: 1,
    });

    const nextTurn = endTurn(endTurn(first));
    const second = castEvocationWithIntModifier(nextTurn);
    expect(ogreHp(second.state)).toBe(
      ogreHp(nextTurn.state) - (8 * 1 + INT_MODIFIER),
    );
    expect(fifthLevelSlots(second.state)).toMatchObject({
      count: 2,
      expended: 2,
    });
  });

  test("offers nothing on a spell of another school", () => {
    const session = evokerSession();
    const { act, hole, fills } =
      otherSchoolSpellDamageRollAfterFailedSave(session);
    expect(offeredModifiers(hole)).toBeUndefined();
    const resolved = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [...fills, damageRollFillWithGroups(hole, [[1, 1, 1]])],
      }),
    );
    expect(ogreHp(resolved.state)).toBe(ogreHp(session.state) - 3 * 1);
  });
});
