// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.ongoing-feature-metamagic-options-per-spell
import {
  battleActSpellPresentation,
  combatantId,
  discoverBattleActs,
  resolveBattleRuntimeSubject,
  resolveBattleSubject,
  type BattleFill,
  type BattleRuntimeResolutionResult,
  type BattleRuntimeSession,
  type BattleSubject,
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
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";

import { metamagicOptionsPerSpell } from "../../battle-runtime/src/battle-reducer/ongoing-feature-augment.ts";
import {
  areaSavingThrowOutcomeFill,
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  levelFiveWizardBuild,
  monsterBattleInput,
  requireHole,
  requireResolved,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const sorcererId = combatantId("sorcerer:sorcery-incarnate");
const wizardId = combatantId("wizard:sorcery-incarnate-witness");
const skeletonA = combatantId("skeleton:sorcery-incarnate-a");
const skeletonB = combatantId("skeleton:sorcery-incarnate-b");

function sorcererBattle(
  level: number,
  metamagicOptionIds: readonly string[] = [],
) {
  const sorcerer = unitId("class_sorcerer");
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:sorcery-incarnate-${level}`,
    unitLibrary,
    progression: testProgression(unitLibrary, sorcerer, level),
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(sorcerer, "class_subclass_choice")]: [
        creationChoiceOptionId("subclass_sorcerer_draconic_sorcery"),
      ],
      ...(metamagicOptionIds.length === 0
        ? {}
        : {
            [testUnitChoiceSourceKey(
              unitId("sorcerer_metamagic"),
              "sorcerer_metamagic_options",
            )]: metamagicOptionIds.map((optionId) =>
              creationChoiceOptionId(optionId),
            ),
          }),
    },
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready")
    throw new Error(
      `Expected a level ${level} Sorcerer, got ${finalized.tag}.`,
    );
  return battleSessionFromSheets({
    battleIdText: `sorcery-incarnate-sdk-${level}`,
    characters: [
      characterSheet({
        characterIdText: `character:sorcery-incarnate-${level}`,
        combatantId: sorcererId,
        initiative: 20,
        build: finalized.build,
      }),
      characterSheet({
        characterIdText: "character:sorcery-incarnate-witness",
        combatantId: wizardId,
        initiative: 10,
        build: levelFiveWizardBuild({ preparedSpells: [] }),
      }),
    ],
    monsters: [
      monsterBattleInput(
        skeletonA,
        8,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
      monsterBattleInput(
        skeletonB,
        7,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
  });
}

function resolve(result: BattleRuntimeResolutionResult) {
  if (result.tag !== "resolved")
    throw new Error(`Expected resolved Battle act, got ${result.tag}.`);
  return result.session;
}

function activateInnateSorcery(session: BattleRuntimeSession) {
  const procedureRef = session.context.characters
    .get(sorcererId)
    ?.unitProcedureOwnership.find(
      ({ unitId }) => unitId === "sorcerer_innate_sorcery",
    )?.procedureRef;
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "unitFeature" && subject.procedureRef === procedureRef,
  );
  if (act === undefined) throw new Error("Expected bound Innate Sorcery act.");
  return resolve(
    resolveBattleRuntimeSubject({ session, subject: act.subject, fills: [] }),
  );
}

function optionsPerSpell(session: BattleRuntimeSession) {
  return metamagicOptionsPerSpell(
    session.state,
    session.state.combatants.get(sorcererId),
  );
}

describe("Sorcery Incarnate's Metamagic limit", () => {
  test("allows two Metamagic options on each spell only while Innate Sorcery is active", () => {
    const session = sorcererBattle(7);
    expect(optionsPerSpell(session)).toBe(1);
    expect(optionsPerSpell(activateInnateSorcery(session))).toBe(2);
  });

  test("leaves a Sorcerer without Sorcery Incarnate at one option during Innate Sorcery", () => {
    const session = sorcererBattle(6);
    expect(optionsPerSpell(activateInnateSorcery(session))).toBe(1);
  });

  test("Careful Spell and Heightened Spell both modify one Burning Hands while Innate Sorcery is active", () => {
    const session = activateInnateSorcery(
      sorcererBattle(7, [
        "sorcerer_careful_spell",
        "sorcerer_heightened_spell",
      ]),
    );
    const subject = burningHandsWith(session, [
      { effectKind: "saving_throw_protection" },
      { effectKind: "saving_throw_disadvantage" },
    ]);
    const resolveWith = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state: session.state, subject, fills });

    const protectedTargets = requireHole(resolveWith([]), "spellTargetList");
    const protectedFill: BattleFill = {
      kind: "spellTargetList",
      holeId: protectedTargets.holeId,
      value: { targetIds: [skeletonA] },
      spatialFacts: [],
    };
    const heightenedTarget = requireHole(
      resolveWith([protectedFill]),
      "targetChoice",
    );
    const heightenedFill: BattleFill = {
      kind: "targetChoice",
      holeId: heightenedTarget.holeId,
      value: skeletonB,
    };
    const saveHole = requireHole(
      resolveWith([protectedFill, heightenedFill]),
      "savingThrowOutcome",
    );
    expect(saveHole.targetRollModes).toContainEqual({
      targetId: skeletonB,
      rollMode: "disadvantage",
    });
    const saveFill = areaSavingThrowOutcomeFill(saveHole, sorcererId, [
      { targetId: skeletonA, succeeded: true, withoutRoll: true },
      { targetId: skeletonB, succeeded: false, withoutRoll: true },
    ]);
    const damageHole = requireHole(
      resolveWith([protectedFill, heightenedFill, saveFill]),
      "rolledDice",
    );
    const resolved = requireResolved(
      resolveWith([
        protectedFill,
        heightenedFill,
        saveFill,
        damageRollFillWithGroups(damageHole, [[4, 3, 2]]),
      ]),
    );

    // Careful: the protected creature succeeds and takes no damage.
    expect(resolved.state.combatants.get(skeletonA)?.hp).toBe(13);
    expect(resolved.state.combatants.get(skeletonB)?.hp).toBe(4);
    expect(sorceryPointsSpent(session, resolved.state)).toBe(3);
  });

  test("still rejects a pair the per-option support gates don't compose", () => {
    const session = activateInnateSorcery(
      sorcererBattle(7, ["sorcerer_careful_spell", "sorcerer_subtle_spell"]),
    );
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: burningHandsWith(session, [
          { effectKind: "saving_throw_protection" },
          { effectKind: "component_suppression" },
        ]),
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Selected Metamagic option effect is not supported for this spell procedure.",
    });
  });

  test("rejects the same pair without Innate Sorcery", () => {
    const session = sorcererBattle(7, [
      "sorcerer_careful_spell",
      "sorcerer_heightened_spell",
    ]);
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: burningHandsWith(session, [
          { effectKind: "saving_throw_protection" },
          { effectKind: "saving_throw_disadvantage" },
        ]),
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A spell can use only one Metamagic option unless one selected option explicitly combines with a different Metamagic option.",
    });
  });
});

type SpellMetamagic = NonNullable<
  Extract<BattleSubject, { readonly tag: "actionSpell" }>["metamagic"]
>;

// The level 1 Burning Hands action cast, with the given Metamagic options.
function burningHandsWith(
  session: BattleRuntimeSession,
  metamagic: SpellMetamagic,
): Extract<BattleSubject, { readonly tag: "actionSpell" }> {
  const act = discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "actionSpell" &&
      candidate.subject.metamagic === undefined &&
      battleActSpellPresentation(candidate)?.invocation.spellId ===
        "burning_hands",
  );
  if (act === undefined || act.subject.tag !== "actionSpell")
    throw new Error("Expected a Burning Hands action cast.");
  return { ...act.subject, metamagic };
}

function sorceryPoints(state: BattleRuntimeSession["state"]): number {
  const sorcerer = state.combatants.get(sorcererId);
  if (sorcerer?.origin.kind !== "character")
    throw new Error("Expected the Sorcerer character.");
  const pool = sorcerer.origin.resources.find(
    (resource) => "pointsRemaining" in resource,
  );
  if (pool === undefined || !("pointsRemaining" in pool))
    throw new Error("Expected the Sorcery Point pool.");
  return Number(pool.pointsRemaining);
}

function sorceryPointsSpent(
  before: BattleRuntimeSession,
  after: BattleRuntimeSession["state"],
): number {
  return sorceryPoints(before.state) - sorceryPoints(after);
}
