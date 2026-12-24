// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-save-protected-creatures
// RAW: .references/srd-5.2.1/classes.md "Sculpt Spells"
import {
  battlePendingTransactionEnvelopeForSession,
  combatantId,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleFill,
  type BattleRuntimeSession,
  type BattleRuntimeTransactionResult,
  type BattleSubject,
  type CombatantId,
} from "@dnd/battle-runtime";
import { characterBuildUnitRefs } from "@dnd/character-creation-runtime";
import { characterSheetCurrentHp } from "@dnd/character-sheet-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Result } from "effect";
import { expect, test } from "vitest";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import { settleCharacterSheetFromBattle } from "./index.ts";
import { requireResultSuccess } from "./result.test-support.ts";
import {
  areaSavingThrowOutcomeFill,
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  legalFighterBuild,
  monsterBattleInput,
  protectedCreaturesFill,
  requireHoleFromList,
  spellSlotActForProcedure,
  srdStatBlock,
} from "./sdk-integration.test-support.ts";

const evokerId = combatantId("combatant:sculpting-evoker");
const allyId = combatantId("combatant:sculpting-evoker-ally");
const ogreId = combatantId("combatant:sculpting-evoker-ogre");

type Pending = Extract<BattleRuntimeTransactionResult, { tag: "needsHoles" }>;

/** The pending cast as a client reads it back from saved JSON. */
function savedAndRestored(pending: Pending) {
  const retained = Result.getOrThrow(
    retainBattleRuntimeContinuation(
      pending.resolution.session,
      pending.transaction,
    ),
  );
  const { session, transaction } = Result.getOrThrow(
    restoreBattleRuntimeContinuation(
      JSON.parse(
        JSON.stringify(retained, (_key, value: unknown) =>
          value instanceof Map
            ? { savedMap: [...value] }
            : value instanceof Set
              ? { savedSet: [...value] }
              : value,
        ),
        (_key, value) =>
          value?.savedMap !== undefined
            ? new Map(value.savedMap)
            : value?.savedSet !== undefined
              ? new Set(value.savedSet)
              : value,
      ),
    ),
  );
  if (transaction === null) throw new Error("Expected the pending cast.");
  return { session, transaction, holes: askedHoles(session, transaction) };
}

function askedHoles(
  session: BattleRuntimeSession,
  transaction: Pending["transaction"],
) {
  const envelope = battlePendingTransactionEnvelopeForSession(
    transaction,
    session,
  );
  if (envelope.tag !== "valid" || envelope.envelope.frontier.kind !== "holes") {
    throw new Error("Expected the pending cast's question.");
  }
  return envelope.envelope.frontier.holes;
}

function answer(
  input: {
    readonly session: BattleRuntimeSession;
    readonly transaction: Pending["transaction"] | null;
  },
  subject: BattleSubject,
  fills: readonly BattleFill[],
): BattleRuntimeTransactionResult {
  return settleBattleRuntimeTransaction({
    session: input.session,
    transaction: input.transaction,
    operation: { kind: "ordinarySubject", subject, fills },
  });
}

function pending(result: BattleRuntimeTransactionResult): Pending {
  if (result.tag !== "needsHoles") {
    throw new Error(`Expected a question, got ${result.tag}.`);
  }
  return result;
}

/** A created level 9 Evoker, its ally and an Ogre: the opening of a Cone of Cold. */
function coneOfColdOpening() {
  const evokerBuild = createClassLevelPathBuild(
    wizardLevelPathScenario,
    unitLibrary,
    9,
  );
  expect(
    characterBuildUnitRefs(evokerBuild, unitLibrary).some(
      (ref) => ref.unitId === unitId("wizard_sculpt_spells"),
    ),
  ).toBe(true);
  const ally = characterSheet({
    characterIdText: "character:sculpting-evoker-ally",
    combatantId: allyId,
    build: legalFighterBuild(5),
    initiative: 15,
  });
  const opening = battleSessionFromSheets({
    battleIdText: "battle:sculpting-evoker",
    characters: [
      characterSheet({
        characterIdText: "character:sculpting-evoker",
        combatantId: evokerId,
        build: evokerBuild,
        initiative: 20,
        unitLibrary,
      }),
      ally,
    ],
    monsters: [
      monsterBattleInput(
        ogreId,
        10,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
    ],
  });
  return {
    ally,
    opening,
    act: spellSlotActForProcedure(
      opening,
      "cone_of_cold",
      5,
      "saveGatedDamage",
    ),
  };
}

function hp(session: BattleRuntimeSession, id: CombatantId) {
  return Number(session.state.combatants.get(id)?.hp);
}

test("a created level 9 Evoker's Cone of Cold spares the ally it protects, saved and restored at each question", () => {
  const { ally, opening, act } = coneOfColdOpening();

  const askedForChoice = savedAndRestored(
    pending(answer({ session: opening, transaction: null }, act.subject, [])),
  );
  const choice = requireHoleFromList(askedForChoice.holes, "spellTargetList");
  expect(choice).toMatchObject({ minTargets: 0, maxTargets: 6 });
  expect(choice).toEqual(act.initialHoles[0]);

  const askedForSave = savedAndRestored(
    pending(
      answer(askedForChoice, act.subject, [
        protectedCreaturesFill(
          { initialHoles: askedForChoice.holes },
          evokerId,
          [allyId],
        ),
      ]),
    ),
  );
  const save = requireHoleFromList(askedForSave.holes, "savingThrowOutcome");
  expect(save.targetAutomaticSuccesses).toEqual([allyId]);

  const askedForDamage = savedAndRestored(
    pending(
      answer(askedForSave, act.subject, [
        areaSavingThrowOutcomeFill(save, evokerId, [
          { targetId: allyId, succeeded: true, withoutRoll: true },
          { targetId: ogreId, succeeded: false, withoutRoll: true },
        ]),
      ]),
    ),
  );
  const settled = answer(askedForDamage, act.subject, [
    damageRollFillWithGroups(
      requireHoleFromList(askedForDamage.holes, "rolledDice"),
      [[1, 1, 1, 1, 1, 1, 1, 1]],
    ),
  ]);
  if (settled.tag !== "settled") throw new Error(settled.tag);
  expect(hp(settled.session, ogreId)).toBe(hp(opening, ogreId) - 8);
  expect(
    characterSheetCurrentHp(
      requireResultSuccess(
        settleCharacterSheetFromBattle({
          battleSession: settled.session,
          combatantId: allyId,
          sheet: ally.sheet,
          unitLibrary,
        }),
      ),
    ),
  ).toBe(characterSheetCurrentHp(ally.sheet));
});

/** What the cast asks now, and the session that takes the answer. */
function asked(result: BattleRuntimeTransactionResult) {
  const { resolution, transaction } = pending(result);
  const { session } = resolution;
  return { session, transaction, holes: askedHoles(session, transaction) };
}

test("a wrong choice is refused as it is given, and the question takes the right one", () => {
  const { opening, act } = coneOfColdOpening();
  const question = asked(
    answer({ session: opening, transaction: null }, act.subject, []),
  );
  const choose = (...targetIds: readonly CombatantId[]) =>
    answer(question, act.subject, [
      protectedCreaturesFill(act, evokerId, targetIds),
    ]);
  for (const wrong of [
    [combatantId("ogre one")],
    [allyId, evokerId],
    [allyId, allyId],
  ]) {
    expect(choose(...wrong)).toMatchObject({
      tag: "invalid",
      transaction: question.transaction,
      resolution: {
        message: `Choose 0 to 6 different creatures from: ${allyId}, ${ogreId}.`,
      },
    });
  }

  // The table then places the Cone with the ally outside it.
  const save = asked(choose(allyId));
  const damage = asked(
    answer(save, act.subject, [
      areaSavingThrowOutcomeFill(
        requireHoleFromList(save.holes, "savingThrowOutcome"),
        evokerId,
        [{ targetId: ogreId, succeeded: false, withoutRoll: true }],
      ),
    ]),
  );
  const settled = answer(damage, act.subject, [
    damageRollFillWithGroups(requireHoleFromList(damage.holes, "rolledDice"), [
      [1, 1, 1, 1, 1, 1, 1, 1],
    ]),
  ]);
  if (settled.tag !== "settled") throw new Error(settled.tag);
  expect(hp(settled.session, ogreId)).toBe(hp(opening, ogreId) - 8);
  expect(hp(settled.session, allyId)).toBe(hp(opening, allyId));
});
