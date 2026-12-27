// KERNEL-COVERAGE: parity-witness CHARACTER.BATTLE.HANDOFF.SETTLEMENT
// RAW: .references/srd-5.2.1/rules-glossary.md:1187, Prone: "spend an amount of
// movement equal to half your Speed (round down) to right yourself and thereby
// end the condition. If your Speed is 0, you can't right yourself."
import {
  combatantConditions,
  combatantId,
  discoverBattleActs,
  resolveBattleRuntimeSubject,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { statBlockId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";
import { withGrapple } from "../../battle-runtime/src/freedom-of-movement.test-support.ts";
import { settleCharacterSheetFromBattle } from "./index.ts";
import { requireResultSuccess } from "./result.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveLegalFighterBuild,
  monsterBattleInput,
  requireCharacterCombatant,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const fighterId = combatantId("combatant:prone-fighter");
const goblinId = combatantId("combatant:prone-goblin");

type Sheet = ReturnType<typeof characterSheet>["sheet"];

function fighterSheet(
  sheet: Partial<Pick<CharacterSheet, "conditions" | "exhaustionLevel">> = {},
): Sheet {
  const fixture = characterSheet({
    characterIdText: "character:prone-fighter",
    combatantId: fighterId,
    build: levelFiveLegalFighterBuild(),
    initiative: 20,
  });
  return { ...fixture.sheet, ...sheet };
}

function battleOf(sheet: Sheet, battle: string): BattleRuntimeSession {
  return battleSessionFromSheets({
    battleIdText: `battle:prone-${battle}`,
    characters: [{ combatantId: fighterId, initiative: 20, sheet }],
    monsters: [
      monsterBattleInput(
        goblinId,
        5,
        srdStatBlock(statBlockId("stat_block_goblin_warrior")),
      ),
    ],
  });
}

const runtimeCommand = (session: BattleRuntimeSession, command: string) =>
  discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.actorId === fighterId &&
      subject.command === command,
  );

function dropsProne(session: BattleRuntimeSession): BattleRuntimeSession {
  const drop = runtimeCommand(session, "dropProne");
  if (drop === undefined) throw new Error("Expected Drop Prone.");
  const result = resolveBattleRuntimeSubject({
    session,
    subject: drop.subject,
    fills: [],
  });
  if (result.tag !== "resolved") throw new Error(`Drop Prone: ${result.tag}`);
  return result.session;
}

const prone = (session: BattleRuntimeSession) =>
  hasCondition(
    combatantConditions(
      session.state,
      requireCharacterCombatant(session.state, fighterId),
    ),
    "prone",
  );

function settled(sheet: Sheet, session: BattleRuntimeSession): Sheet {
  return requireResultSuccess(
    settleCharacterSheetFromBattle({
      sheet,
      battleSession: session,
      combatantId: fighterId,
      unitLibrary,
    }),
  );
}

describe("Prone ends with the battle", () => {
  test("a Fighter who drops Prone leaves the battle standing, and the next battle starts standing", () => {
    const sheet = fighterSheet();
    const lying = dropsProne(battleOf(sheet, "first"));
    expect(prone(lying)).toBe(true);

    const after = settled(sheet, lying);
    expect(after.conditions).toEqual([]);
    const next = battleOf(after, "next");
    expect(prone(next)).toBe(false);
    expect(runtimeCommand(next, "standFromProne")).toBeUndefined();
  });

  test("the other conditions and Exhaustion stay on the sheet", () => {
    const sheet = fighterSheet({
      conditions: ["poisoned"],
      exhaustionLevel: 1,
    });
    const after = settled(sheet, dropsProne(battleOf(sheet, "poisoned")));
    expect(after.conditions).toEqual(["poisoned"]);
    expect(after.exhaustionLevel).toBe(1);
  });

  // A grapple ends with the battle, and so does its "Speed 0"
  // (rules-glossary.md:828).
  test("a Fighter held Prone in a grapple stands once the battle ends", () => {
    const sheet = fighterSheet();
    const lying = dropsProne(battleOf(sheet, "grappled"));
    const held = battleRuntimeSessionForTest({
      context: lying.context,
      state: withGrapple(lying.state, goblinId, fighterId),
    });
    expect(runtimeCommand(held, "standFromProne")).toBeUndefined();
    expect(settled(sheet, held).conditions).toEqual([]);
  });

  // Unconscious: "You have the Incapacitated and Prone conditions"
  // (rules-glossary.md:1507). The sheet keeps the 0 Hit Points, not the
  // conditions they bring, and the next battle brings them back.
  test("a Fighter at 0 Hit Points leaves without Prone, and is Unconscious and Prone again in the next battle", () => {
    const down = characterSheet({
      characterIdText: "character:prone-fighter",
      combatantId: fighterId,
      build: levelFiveLegalFighterBuild(),
      initiative: 20,
      currentHp: 0,
    }).sheet;
    const battle = battleOf(down, "down");
    expect(prone(battle)).toBe(true);
    // Master also keeps the Incapacitated that 0 Hit Points bring; #1302
    // ends it. Here only Prone matters.
    const after = settled(down, battle);
    expect(after.conditions).not.toContain("prone");
    const next = battleOf(after, "down-next");
    expect(prone(next)).toBe(true);
    expect(
      hasCondition(
        combatantConditions(
          next.state,
          requireCharacterCombatant(next.state, fighterId),
        ),
        "unconscious",
      ),
    ).toBe(true);
  });

  // Exhaustion: "Your Speed is reduced by a number of feet equal to 5 times
  // your Exhaustion level" (rules-glossary.md:782). It doesn't keep Prone.
  test("an Exhausted Fighter still stands, and keeps its Exhaustion", () => {
    const sheet = fighterSheet({ exhaustionLevel: 3 });
    const after = settled(sheet, dropsProne(battleOf(sheet, "exhausted")));
    expect(after.conditions).toEqual([]);
    expect(after.exhaustionLevel).toBe(3);
  });

  // Paralyzed: "Your Speed is 0 and can't increase" (rules-glossary.md:1129).
  test("a Paralyzed Fighter can't right itself, so Prone stays", () => {
    const sheet = fighterSheet({ conditions: ["paralyzed", "prone"] });
    expect(settled(sheet, battleOf(sheet, "paralyzed")).conditions).toEqual(
      expect.arrayContaining(["paralyzed", "prone"]),
    );
  });

  // Restrained: "Your Speed is 0" (rules-glossary.md:1218), and the sheet keeps
  // Restrained.
  test("a Restrained Fighter can't right itself, so Prone stays", () => {
    const sheet = fighterSheet({ conditions: ["prone", "restrained"] });
    const battle = battleOf(sheet, "restrained");
    expect(prone(battle)).toBe(true);
    expect(runtimeCommand(battle, "standFromProne")).toBeUndefined();
    expect(settled(sheet, battle).conditions).toEqual(["prone", "restrained"]);
  });
});
