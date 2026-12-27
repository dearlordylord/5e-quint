import { describe, expect, test } from "vitest";
import {
  discoverBattleActs,
  presentBattleActs,
} from "./battle-act-composition.ts";
import {
  battleId,
  battleObjectId,
  characterSeed,
  discoverBattleActCandidates,
  spellRecord,
  startBattleSessionRight,
  statBlockCreatureInit,
  testDaggerAttack,
  testQuarterstaffAttack,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  battleRuntimeContextForTest,
  battleRuntimeSessionForTest,
} from "./battle-runtime-session.test-support.ts";

function semanticMenuSession() {
  const dagger = testDaggerAttack();
  return startBattleSessionRight({
    battleId: battleId("semantic-menu-summaries"),
    combatants: [
      characterSeed({
        initiative: 20,
        attack: testQuarterstaffAttack(),
        otherOwnedWeapons: [{ itemId: dagger.weaponObjectId, attack: dagger }],
        spellcasting: wizardSpellcasting({
          cantrips: [spellRecord("dancing_lights")],
          preparedSpells: [],
        }),
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
}

describe("semantic summaries of existing menu choices", () => {
  test("names the actual equip, stow and drop before Attack, Grapple and Shove", () => {
    const session = semanticMenuSession();
    const acts = discoverBattleActs(session);
    const changes = acts.filter(
      (act) =>
        act.subject.tag === "action" &&
        "weaponChange" in act.subject &&
        act.subject.weaponChange !== undefined,
    );
    expect(changes.length).toBeGreaterThan(0);
    for (const act of changes) {
      const subject = act.subject;
      if (
        subject.tag !== "action" ||
        !("weaponChange" in subject) ||
        subject.weaponChange === undefined
      )
        throw new Error("Expected a weapon change.");
      const change = subject.weaponChange;
      const name =
        change.objectId === battleObjectId("main:weapon_quarterstaff")
          ? "Quarterstaff"
          : "Dagger";
      const before =
        subject.action === "attack" ? "the attack" : "the Unarmed Strike";
      const phrase =
        change.kind === "equip"
          ? `Draw the carried ${name} and equip it in the ${change.slot === "offWeapon" ? "off" : "main"} hand before ${before}.`
          : `${change.kind === "stow" ? "Stow" : "Drop"} ${name} held in the main hand before ${before}.`;
      expect(act.summary).toContain(phrase);
      expect(act.presentation.kind).not.toBe("presentationIssue");
    }
    for (const action of ["attack", "grapple", "shove"] as const) {
      const group = acts.filter(
        (act) => act.subject.tag === "action" && act.subject.action === action,
      );
      expect(group.length).toBeGreaterThan(1);
      expect(
        new Set(
          group.map(({ label, summary }) => JSON.stringify([label, summary])),
        ).size,
      ).toBe(group.length);
    }
    expect(
      changes.some((act) =>
        act.summary.includes(
          "Draw the carried Dagger and equip it in the off hand",
        ),
      ),
    ).toBe(true);
    expect(
      changes.some((act) =>
        act.summary.includes("Stow Quarterstaff held in the main hand"),
      ),
    ).toBe(true);
    expect(
      changes.some((act) =>
        act.summary.includes("Drop Quarterstaff held in the main hand"),
      ),
    ).toBe(true);
  });

  test("names the admitted light forms without inventing different grants", () => {
    const session = semanticMenuSession();
    const casts = discoverBattleActs(session).filter(
      (act) =>
        act.subject.tag === "actionSpell" &&
        act.subject.mode.tag === "cast" &&
        act.presentation.kind === "spell" &&
        act.presentation.invocation.spellId === "dancing_lights",
    );
    expect(casts).toHaveLength(2);
    expect(casts.map(({ summary }) => summary)).toEqual([
      "Use Dancing Lights. Create separate lights.",
      "Use Dancing Lights. Create one combined Medium form.",
    ]);
    for (const cast of casts) {
      expect(cast.summary.match(/Create /g)).toHaveLength(1);
    }
  });

  test("retains the offered choice with an explicit issue when its weapon name is missing", () => {
    const session = semanticMenuSession();
    const candidate = discoverBattleActCandidates(session.state).find(
      (act) =>
        act.subject.tag === "action" &&
        act.subject.action === "grapple" &&
        act.subject.weaponChange?.kind === "stow",
    );
    if (candidate === undefined)
      throw new Error("Expected the offered stow and Grapple.");
    const context = battleRuntimeContextForTest(
      new Map(
        [...session.context.characters].map(([id, character]) => [
          id,
          { ...character, unitPresentationSources: [] },
        ]),
      ),
      session.context.statBlocks,
    );
    const presented = presentBattleActs(
      battleRuntimeSessionForTest({ state: session.state, context }),
      [candidate],
    );
    expect(presented).toHaveLength(1);
    expect(presented[0]?.subject).toBe(candidate.subject);
    expect(presented[0]?.initialHoles).toBe(candidate.initialHoles);
    expect(presented[0]?.presentation).toEqual({
      kind: "presentationIssue",
      issue: {
        tag: "attackPresentationJoinIssue",
        reason: "weaponPresentationMissing",
      },
    });
    expect(presented[0]?.summary).not.toContain("main:weapon_");
  });

  test("preserves all offered subjects, questions and ordering and never decorates twice", () => {
    const session = semanticMenuSession();
    const candidates = discoverBattleActCandidates(session.state);
    const acts = presentBattleActs(session, candidates);
    expect(
      acts.map(({ subject, initialHoles }) => ({ subject, initialHoles })),
    ).toEqual(
      candidates.map(({ subject, initialHoles }) => ({
        subject,
        initialHoles,
      })),
    );
    expect(presentBattleActs(session, acts)).toEqual(acts);
    expect(discoverBattleActs(session)).toEqual(acts);
    const ordinary = acts.find(
      (act) =>
        act.subject.tag === "action" &&
        act.subject.action === "attack" &&
        !("weaponChange" in act.subject),
    );
    expect(ordinary?.summary).toBe("Take the Attack action with Quarterstaff.");
  });
});
