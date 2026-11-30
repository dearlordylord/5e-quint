// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.d20-test-die-minimum
// KERNEL-COVERAGE: parity-witness BATTLE.D20_TEST.DIE_MINIMUM
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH695-D20-TEST-DIE-MINIMUM rogue_reliable_talent
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay GH695-D20-TEST-DIE-MINIMUM rogue_reliable_talent
// UNIT-IDENTITY-REPLAY: GH695-D20-TEST-DIE-MINIMUM rogue_reliable_talent doOfferAbilityCheckDieMinimum
import { defineSelectedIdentityReplayWitness } from "../../battle-runtime/src/selected-identity-witness.test-support.ts";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import {
  combatantD20AbilityModifier,
  combatantId,
  combatantSavingThrowModifier,
  D20_TEST_DIE_MINIMUM_EFFECT_KIND,
  resolveBattleSubject,
  spellSaveDcForCaster,
  type BattleFill,
  type BattleHole,
  type BattleSubject,
} from "@dnd/battle-runtime";
import {
  advanceCharacterBuildClassLevel,
  characterBuildProficiencies,
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
  restoreCharacterBuild,
  retainCharacterBuild,
} from "@dnd/character-creation-runtime";
import { completeSupportedProgressionDraft } from "@dnd/character-creation-runtime/test-support";
import {
  DieRollResult,
  difficultyClass,
  movementFeet,
} from "@dnd/shared/types";
import { Option } from "effect";
import { describe, expect, test } from "vitest";
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveBardBuild,
  monsterBattleInput,
  requireCharacterCombatant,
  requireHole,
  requireHoleFromList,
  requireResolved,
  requireSuccess,
  spellSlotActForProcedure,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const rogueId = combatantId("rogue-7");

const hide = {
  tag: "action",
  actorId: rogueId,
  action: "hide",
} satisfies BattleSubject;

/** A real-catalog Rogue built to `level`, proficient in Stealth. */
function rogueBuildAtCreation(level: number) {
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:rogue-${level}`,
    unitLibrary,
    progression: {
      startingClass: classUnitId(unitId("class_rogue")),
      advancements: Array.from({ length: level - 1 }, () => ({
        classUnitId: classUnitId(unitId("class_rogue")),
        hitPointRule: { tag: "fixedHigherLevelGain" as const },
      })),
    },
    fixtureOptionIds: (source) => {
      if (source.choiceKey === "class_skill_proficiency_choice")
        return ["stealth", "perception", "acrobatics", "insight"].map(
          creationChoiceOptionId,
        );
      if (source.choiceKey === "equipment_purchase")
        return [creationChoiceOptionId("weapon_dagger")];
      if (
        source.choiceKey === "class_equipment_choice" ||
        source.choiceKey === "background_equipment_choice"
      )
        return [creationChoiceOptionId("option_b")];
      return undefined;
    },
    standardArrayAssignment: {
      str: 8,
      dex: 15,
      con: 13,
      int: 12,
      wis: 14,
      cha: 10,
    },
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") throw new Error(`Rogue creation: ${result.tag}`);
  return result.build;
}

function rogueSession(level: number) {
  return battleSessionFromSheets({
    battleIdText: `battle:rogue-${level}`,
    characters: [
      characterSheet({
        characterIdText: `character:rogue-${level}`,
        combatantId: rogueId,
        build: rogueBuildAtCreation(level),
        initiative: 20,
      }),
    ],
    monsters: [
      monsterBattleInput(
        combatantId("opponent"),
        10,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
    hidePrerequisites: new Map([
      [rogueId, { kind: "heavilyObscuredOutOfEnemyLineOfSight" }],
    ]),
  });
}

function hideCheck(session: ReturnType<typeof rogueSession>) {
  return requireHole(
    resolveBattleSubject({ state: session.state, subject: hide, fills: [] }),
    "abilityCheck",
  );
}

function hideFill(
  hole: Extract<BattleHole, { readonly kind: "abilityCheck" }>,
  input: {
    readonly total: number;
    readonly naturalD20: number;
    readonly decision?: "use" | "decline";
  },
): Extract<BattleFill, { readonly kind: "abilityCheck" }> {
  return {
    kind: "abilityCheck",
    holeId: hole.holeId,
    value: {
      total: input.total,
      d20TestRoll: {
        tag: "single",
        naturalD20: DieRollResult(input.naturalD20),
      },
      ...(input.decision === undefined
        ? {}
        : {
            d20TestDieMinimum: {
              kind: input.decision,
              effectKind: D20_TEST_DIE_MINIMUM_EFFECT_KIND,
            },
          }),
    },
  };
}

describe("Rogue Reliable Talent real-catalog SDK handoff", () => {
  test("a Rogue 7 proficient in Stealth is offered the d20 minimum on Hide, and the table's total counts it", () => {
    const session = rogueSession(7);
    const check = hideCheck(session);
    expect(check).toMatchObject({
      skill: "stealth",
      d20TestDieMinimum: {
        effectKind: D20_TEST_DIE_MINIMUM_EFFECT_KIND,
        minimumDieFace: 10,
      },
    });
    // Natural 2 counted as 10; the table's total with the minimum is 17.
    const hidden = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: hide,
        fills: [hideFill(check, { total: 17, naturalD20: 2, decision: "use" })],
      }),
    ).state;
    expect(hidden.combatants.get(rogueId)?.hidden).toEqual({
      discoveryDc: difficultyClass(17),
    });
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: hide,
        fills: [hideFill(check, { total: 17, naturalD20: 2 })],
      }),
    ).toMatchObject({ tag: "invalid" });
  });

  test("a Rogue 6 has no d20 minimum on the same check", () => {
    const session = rogueSession(6);
    const check = hideCheck(session);
    expect(check.skill).toBe("stealth");
    expect(check.d20TestDieMinimum).toBeUndefined();
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: hide,
        fills: [hideFill(check, { total: 17, naturalD20: 2, decision: "use" })],
      }),
    ).toMatchObject({ tag: "invalid" });
  });
});

defineSelectedIdentityReplayWitness({
  describeLabel: "Reliable Talent selected identity replay",
  taskId: "GH695-D20-TEST-DIE-MINIMUM",
  initialProjection: { selectedOffered: false, unselectedNotOffered: false },
  units: [
    {
      unitId: "rogue_reliable_talent",
      procedures: [
        {
          actionName: "doOfferAbilityCheckDieMinimum",
          discover: () => ({
            selectedOffered:
              hideCheck(rogueSession(7)).d20TestDieMinimum?.minimumDieFace ===
              10,
            unselectedNotOffered:
              hideCheck(rogueSession(6)).d20TestDieMinimum === undefined,
          }),
          projectionAfter: {
            selectedOffered: true,
            unselectedNotOffered: true,
          },
        },
      ],
    },
  ],
});

function retainedRogueBuild(level: number) {
  const rogueClassId = classUnitId(unitId("class_rogue"));
  let build = rogueBuildAtCreation(10);
  for (let gainedLevel = 11; gainedLevel <= level; gainedLevel++) {
    const advanced = requireSuccess(
      advanceCharacterBuildClassLevel({
        build,
        unitLibrary,
        levelGain: {
          tag: "classLevelGain",
          classUnitId: rogueClassId,
          hitPointRule: { tag: "fixedHigherLevelGain" },
        },
      }),
    );
    build = requireSuccess(
      restoreCharacterBuild({
        retained: retainCharacterBuild({ build: advanced, unitLibrary }),
        unitLibrary,
      }),
    );
  }
  return build;
}

test.each([
  { level: 14, savingThrows: ["dex", "int"], saveProficiencyBonus: 0 },
  {
    level: 15,
    savingThrows: ["dex", "int", "wis", "cha"],
    saveProficiencyBonus: 5,
  },
])(
  "Slippery Mind: retained Rogue $level brings its save training into Battle",
  ({ level, savingThrows, saveProficiencyBonus }) => {
    const bardId = combatantId("slow-caster");
    const slow = unitId("slow");
    const session = battleSessionFromSheets({
      battleIdText: `battle:rogue-${level}-slow`,
      characters: [
        characterSheet({
          characterIdText: `character:rogue-${level}`,
          combatantId: rogueId,
          build: retainedRogueBuild(level),
          initiative: 10,
        }),
        characterSheet({
          characterIdText: "character:slow-caster",
          combatantId: bardId,
          build: levelFiveBardBuild({ preparedSpells: [slow] }),
          initiative: 20,
        }),
      ],
      monsters: [],
    });
    const { state } = session;
    const rogue = requireCharacterCombatant(state, rogueId);
    expect(rogue.origin.d20Statistics.savingThrowProficiencies).toEqual(
      savingThrows,
    );
    const wisdomModifier = combatantD20AbilityModifier(rogue, "wis");
    const wisdomSaveModifier = combatantSavingThrowModifier(rogue, "wis");
    expect(wisdomSaveModifier).toBe(wisdomModifier + saveProficiencyBonus);
    expect(combatantSavingThrowModifier(rogue, "cha")).toBe(
      combatantD20AbilityModifier(rogue, "cha") + saveProficiencyBonus,
    );

    const act = spellSlotActForProcedure(
      session,
      slow,
      3,
      "saveGatedTurnConstraintBundle",
    );
    const save = requireHoleFromList(act.initialHoles, "savingThrowOutcome");
    expect(save.ability).toBe("wis");
    const dc = spellSaveDcForCaster(state, bardId);
    if (dc === null) throw new Error("Expected the Bard's spell save DC.");

    // Battle takes the table's outcome. Use a roll one short of the DC
    // before proficiency so the grant changes which outcome the table submits.
    const naturalD20 = DieRollResult(dc - wisdomModifier - 1);
    const succeeded = naturalD20 + wisdomSaveModifier >= dc;
    expect(succeeded).toBe(level === 15);
    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [
          {
            kind: "savingThrowOutcome",
            holeId: save.holeId,
            value: {
              area: {
                kind: "saveGatedTurnConstraintBundleArea",
                originAnchorId: bardId,
                affectedTargetIds: [rogueId],
                cubeSideFeet: movementFeet(40),
                affectedCreatureWitnesses: [
                  { targetId: rogueId, inCube: true, chosenByCaster: true },
                ],
              },
              outcomes: [
                {
                  targetId: rogueId,
                  succeeded,
                  d20TestRoll: { tag: "single", naturalD20 },
                },
              ],
            },
          },
        ],
      }),
    );
    expect(
      requireCharacterCombatant(resolved.state, rogueId).activeEffects.some(
        (effect) =>
          effect.kind === "saveGatedTurnConstraintBundle" &&
          effect.sourceProcedureRef === act.subject.procedureRef,
      ),
    ).toBe(level === 14);
  },
);

test("the Slippery Mind projection merges an existing Wisdom saving throw proficiency", () => {
  const rogueClassId = classUnitId(unitId("class_rogue"));
  const rogueClass = unitLibrary.requireUnit(rogueClassId);
  if (rogueClass.kind !== "class") throw new Error("Expected the Rogue class.");
  const overlapCatalog = {
    ...unitLibrary,
    getUnit: (id: string) =>
      id === rogueClassId
        ? Option.some({
            ...rogueClass,
            savingThrowProficiencies: ["dex", "int", "wis"] as const,
          })
        : unitLibrary.getUnit(id),
  };
  expect(
    requireSuccess(
      characterBuildProficiencies(retainedRogueBuild(15), overlapCatalog),
    ).savingThrows,
  ).toEqual(["dex", "int", "wis", "cha"]);
});
