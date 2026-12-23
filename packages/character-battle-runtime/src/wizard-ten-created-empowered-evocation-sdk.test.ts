// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-damage-roll-ability-modifier
import {
  combatantId,
  resolveBattleSubject,
  type BattleFill,
  type BattleHole,
} from "@dnd/battle-runtime";
import { characterBuildUnitRefs } from "@dnd/character-creation-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import {
  areaSavingThrowOutcomeFill,
  battleProcedureExecutionRefForHole,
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
const skeletonId = combatantId("combatant:created-evoker-skeleton");

/** The Evoker created directly at level 10 through create/fill/finalize. */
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
        skeletonId,
        10,
        srdStatBlock(statBlockId("stat_block_skeleton")),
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

function skeletonHp(state: Session["state"]): number {
  return Number(state.combatants.get(skeletonId)?.hp);
}

/** Cone of Cold (Evocation) at the Skeleton, which fails, up to its damage roll. */
function coneOfColdDamageRoll(session: Session) {
  const act = spellSlotActForProcedure(
    session,
    "cone_of_cold",
    5,
    "saveGatedDamage",
  );
  const saveFill = areaSavingThrowOutcomeFill(
    requireHoleFromList(act.initialHoles, "savingThrowOutcome"),
    wizardId,
    [{ targetId: skeletonId, succeeded: false, withoutRoll: true }],
  );
  const hole = requireHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [saveFill],
    }),
    "rolledDice",
  );
  return { act, hole, fills: [saveFill] as const };
}

/** Mind Spike (Divination) at the Skeleton, which fails, up to its damage roll. */
function mindSpikeDamageRoll(session: Session) {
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
    value: skeletonId,
    spatialFacts: [
      {
        kind: "spellTarget",
        casterId: wizardId,
        targetId: skeletonId,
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
    [{ targetId: skeletonId, succeeded: false, withoutRoll: true }],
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

describe("Empowered Evocation on a Wizard 10 created directly", () => {
  test("the created build owns Empowered Evocation and has Intelligence 17", () => {
    expect(
      characterBuildUnitRefs(createdWizardTen, unitLibrary).some(
        (ref) => ref.unitId === unitId("wizard_empowered_evocation"),
      ),
    ).toBe(true);
    expect(createdWizardTen.abilityScores.int).toBe(17);
  });

  test("adds the Intelligence modifier once to an Evocation spell's damage roll", () => {
    const session = evokerSession();
    const { act, hole, fills } = coneOfColdDamageRoll(session);
    const [option, ...others] = offeredModifiers(hole) ?? [];
    if (option === undefined) throw new Error("Expected the Int modifier.");
    expect(others).toEqual([]);
    expect(option).toMatchObject({
      groupIndex: 0,
      ability: "int",
      abilityModifier: 3,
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
    // Eight 1s on 8d8 plus Intelligence +3.
    expect(skeletonHp(resolved.state)).toBe(skeletonHp(session.state) - 11);
  });

  test("offers nothing on a spell of another school", () => {
    const session = evokerSession();
    const { act, hole, fills } = mindSpikeDamageRoll(session);
    expect(offeredModifiers(hole)).toBeUndefined();
    const resolved = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [...fills, damageRollFillWithGroups(hole, [[1, 1, 1]])],
      }),
    );
    // Mind Spike's 3d6 rolled as 1s, with nothing added.
    expect(skeletonHp(resolved.state)).toBe(skeletonHp(session.state) - 3);
  });
});
