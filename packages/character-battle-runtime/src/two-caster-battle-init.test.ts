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
import {
  CHARACTER_SHEET_SHORT_REST_TICKS,
  characterSheetPactSlots,
  completeShortRest,
  finishShortRest,
  startShortRest,
} from "@dnd/character-sheet-runtime";
import type { SpellSlotPool } from "@dnd/shared/types";
import { expect, test } from "vitest";

import { battleRuntimeSessionForTest } from "../../battle-runtime/src/battle-runtime-session.test-support.ts";
import { spellTargetListFill } from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import {
  mixedClassBuild,
  twoCasterBuild,
} from "../../character-creation-runtime/src/two-caster-build.test-support.ts";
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
function castWithSlot(
  session: BattleRuntimeSession,
  spellId: string,
  from: { readonly slotPool?: SpellSlotPool; readonly className?: string } = {},
) {
  const act = discoverBattleActs(session).find((candidate) => {
    const invocation = battleActSpellPresentation(candidate)?.invocation;
    return (
      invocation?.tag === "spellSlot" &&
      invocation.spellId === spellId &&
      (from.slotPool === undefined || invocation.slotPool === from.slotPool) &&
      (from.className === undefined ||
        (invocation.source.tag === "classSpellcasting" &&
          invocation.source.className === from.className))
    );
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
  ).toEqual([
    { slotPool: "spellcasting", spellLevel: 1, count: 3, expended: 2 },
  ]);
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

test("a three-class character of level 20 casts with its whole Proficiency Bonus", () => {
  const session = battleSessionFromSheets({
    battleIdText: "battle:bard-cleric-fighter",
    characters: [
      characterSheet({
        characterIdText: "character:bard-cleric-fighter",
        combatantId: casterId,
        initiative: 20,
        build: mixedClassBuild([
          ["bard", 8],
          ["cleric", 8],
          ["fighter", 4],
        ]),
      }),
      characterSheet({
        characterIdText: "character:target",
        combatantId: targetId,
        initiative: 10,
        build: legalFighterBuild(4),
      }),
    ],
    monsters: [],
  });

  // 8 + Proficiency Bonus 6 + Wisdom modifier 3.
  expect(castWithSlot(session, "bane", { className: "cleric" }).saveDc).toBe(
    17,
  );
});

const warlockWizard = characterSheet({
  characterIdText: "character:warlock-wizard",
  combatantId: casterId,
  initiative: 20,
  build: twoCasterBuild("warlock", "wizard"),
});

function warlockWizardBattle(
  battleIdText: string,
  sheet = warlockWizard.sheet,
) {
  return battleSessionFromSheets({
    battleIdText,
    characters: [
      { ...warlockWizard, sheet },
      characterSheet({
        characterIdText: "character:target",
        combatantId: targetId,
        initiative: 10,
        build: legalFighterBuild(4),
      }),
    ],
    monsters: [],
  });
}

const slotsInBattle = (session: BattleRuntimeSession) =>
  requireCharacterCombatant(session.state, casterId).origin.spellcasting
    ?.spellSlots;

test("a Warlock / Wizard casts each class's spells from the other's slots and settles both pools", () => {
  const session = warlockWizardBattle("battle:warlock-wizard");

  // The Warlock's Bane from a Spell Slot, then the Wizard's Charm Person from
  // the Pact Slot.
  const bane = castWithSlot(session, "bane", { slotPool: "spellcasting" });
  const charmPerson = castWithSlot(
    run(
      run(run(bane.session, "endConcentration", casterId), "endTurn", casterId),
      "endTurn",
      targetId,
    ),
    "charm_person",
    { slotPool: "pactMagic", className: "wizard" },
  );

  expect(slotsInBattle(charmPerson.session)).toEqual([
    { slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 },
    { slotPool: "pactMagic", spellLevel: 1, count: 1, expended: 1 },
  ]);
  const settled = requireResultSuccess(
    settleCharacterSheetFromBattle({
      battleSession: charmPerson.session,
      combatantId: casterId,
      sheet: warlockWizard.sheet,
      unitLibrary,
    }),
  );
  expect(settled.spellSlotExpenditures).toEqual([
    { spellLevel: 1, expended: 1 },
  ]);
  expect(characterSheetPactSlots(settled)).toEqual({
    slotLevel: 1,
    count: 1,
    expended: 1,
  });

  // A Short Rest returns the Pact Slot only, and the next battle starts so.
  const rested = requireResultSuccess(
    completeShortRest({
      completion: requireResultSuccess(
        finishShortRest({
          rest: requireResultSuccess(startShortRest({ sheet: settled })),
          restedTicks: CHARACTER_SHEET_SHORT_REST_TICKS,
        }),
      ),
      unitLibrary,
    }),
  );
  expect(
    slotsInBattle(warlockWizardBattle("battle:warlock-wizard-next", rested)),
  ).toEqual([
    { slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 },
    { slotPool: "pactMagic", spellLevel: 1, count: 1, expended: 0 },
  ]);
});

test("a Warlock / Wizard enters battle straight from its build with both pools", () => {
  const init = requireResultSuccess(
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
  );

  expect(
    init.creatureInit.kind === "character" &&
      init.creatureInit.spellcasting?.spellSlots,
  ).toEqual([
    { slotPool: "spellcasting", spellLevel: 1, count: 2 },
    { slotPool: "pactMagic", spellLevel: 1, count: 1 },
  ]);
});

test("a battle without the sheet's Pact Slots does not settle to it", () => {
  const session = warlockWizardBattle("battle:warlock-wizard-drift");
  const caster = requireCharacterCombatant(session.state, casterId);
  const { spellcasting } = caster.origin;
  if (spellcasting === undefined) throw new Error("Expected spellcasting.");
  const withoutPactSlots = battleRuntimeSessionForTest({
    context: session.context,
    state: {
      ...session.state,
      combatants: new Map(session.state.combatants).set(casterId, {
        ...caster,
        origin: {
          ...caster.origin,
          spellcasting: {
            ...spellcasting,
            spellSlots: spellcasting.spellSlots.filter(
              ({ slotPool }) => slotPool === "spellcasting",
            ),
          },
        },
      }),
    },
  });

  expect(
    settleCharacterSheetFromBattle({
      battleSession: withoutPactSlots,
      combatantId: casterId,
      sheet: warlockWizard.sheet,
      unitLibrary,
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: {
      message:
        "Battle handoff Pact Slot state must match Character Sheet Pact Slot capacity.",
    },
  });
});
