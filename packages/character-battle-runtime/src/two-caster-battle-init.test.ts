import {
  battleActSpellPresentation,
  characterId,
  combatantId,
  discoverBattleActs,
  initiativeScore,
  resolveBattleRuntimeSubject,
  spellSaveDcForCaster,
  type BattleFill,
  type BattleRuntimeResolutionResult,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import { expect, test } from "vitest";

import { spellTargetListFill } from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import { twoCasterBuild } from "../../character-creation-runtime/src/two-caster-build.test-support.ts";
import { mixedSpellAndPactSlotStateMessage } from "./battle-character-build-projection.ts";
import { battleCreatureInitFromCharacterBuild } from "./battle-creature-init.ts";
import { settleCharacterSheetFromBattle } from "./index.ts";
import { requireResultSuccess } from "./result.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  legalFighterBuild,
  requireCharacterCombatant,
  runtimeResolutionHole,
  savingThrowOutcomeFill,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const casterId = combatantId("cleric-wizard:caster");
const targetId = combatantId("fighter:target");

function resolvedSession(result: BattleRuntimeResolutionResult) {
  if (result.tag !== "resolved") {
    throw new Error(`Expected a resolved act, got ${result.tag}.`);
  }
  return result.session;
}

/** Casts a spell at the target, who saves, so no effect stays on it. */
function castWithSlot(session: BattleRuntimeSession, spellId: string) {
  const act = discoverBattleActs(session).find((candidate) => {
    const invocation = battleActSpellPresentation(candidate)?.invocation;
    return invocation?.tag === "spellSlot" && invocation.spellId === spellId;
  });
  const procedureRef =
    act === undefined
      ? undefined
      : battleActSpellPresentation(act)?.procedureRef;
  if (act === undefined || procedureRef === undefined) {
    throw new Error(`Expected a ${spellId} act.`);
  }
  const submit = (fills: readonly BattleFill[]) =>
    resolveBattleRuntimeSubject({ session, subject: act.subject, fills });
  const targets = spellTargetListFill(
    runtimeResolutionHole(submit([]), "spellTargetList"),
    casterId,
    spellId,
    [targetId],
  );
  const save = savingThrowOutcomeFill(
    runtimeResolutionHole(submit([targets]), "savingThrowOutcome"),
    [{ targetId, succeeded: true, withoutRoll: true }],
  );
  return {
    saveDc: spellSaveDcForCaster(session.state, casterId, procedureRef),
    session: resolvedSession(submit([targets, save])),
  };
}

const run = (
  session: BattleRuntimeSession,
  command: "endTurn" | "endConcentration",
  actorId: typeof casterId,
) =>
  resolvedSession(
    resolveBattleRuntimeSubject({
      session,
      subject: { tag: "runtimeCommand", command, actorId },
      fills: [],
    }),
  );

test("a Cleric / Wizard casts each class's spells from the same slots and keeps the spent slots", () => {
  const caster = characterSheet({
    characterIdText: "character:cleric-wizard",
    combatantId: casterId,
    initiative: 20,
    build: twoCasterBuild("cleric", "wizard", {
      str: 14,
      dex: 12,
      con: 10,
      int: 13,
      wis: 15,
      cha: 8,
    }),
  });
  const session = battleSessionFromSheets({
    battleIdText: "battle:cleric-wizard",
    characters: [
      caster,
      characterSheet({
        characterIdText: "character:target",
        combatantId: targetId,
        initiative: 10,
        build: legalFighterBuild(4),
      }),
    ],
    monsters: [],
  });

  // 8 + Proficiency Bonus 2 + Wisdom modifier 2.
  const bane = castWithSlot(session, "bane");
  expect(bane.saveDc).toBe(12);

  // 8 + Proficiency Bonus 2 + Intelligence modifier 1.
  const afterBane = run(bane.session, "endConcentration", casterId);
  const charmPerson = castWithSlot(
    run(run(afterBane, "endTurn", casterId), "endTurn", targetId),
    "charm_person",
  );
  expect(charmPerson.saveDc).toBe(11);

  expect(
    requireCharacterCombatant(charmPerson.session.state, casterId).origin
      .spellcasting?.spellSlots,
  ).toEqual([{ spellLevel: 1, count: 3, expended: 2 }]);
  expect(
    requireResultSuccess(
      settleCharacterSheetFromBattle({
        battleSession: charmPerson.session,
        combatantId: casterId,
        sheet: caster.sheet,
        unitLibrary,
      }),
    ).spellSlotExpenditures,
  ).toEqual([{ spellLevel: 1, expended: 2 }]);
});

test("a Warlock with another spellcasting class can't enter battle from its build yet", () => {
  expect(
    battleCreatureInitFromCharacterBuild({
      combatantId: casterId,
      characterId: characterId("character:warlock-wizard"),
      displayName: "Warlock / Wizard",
      build: twoCasterBuild("warlock", "wizard"),
      initiative: initiativeScore(20),
      ammunitionStocks: [],
      resourceExpenditures: [],
      unitLibrary,
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: { message: mixedSpellAndPactSlotStateMessage },
  });
});
