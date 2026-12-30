// SRD 5.2.1 Ready (rules-glossary.md:1206): "When the trigger occurs, you can
// either take your Reaction right after the trigger finishes or ignore the
// trigger." And (:1208) "hold its energy, which you release with your Reaction
// when the trigger occurs". The spell triggers are events of the battle itself,
// so no act reports one: the spell is released in the window its trigger opens.
import { describe, expect, test } from "vitest";
import {
  A,
  B,
  C,
  battleOf,
  longsword,
  person,
  PLAYS,
  spells,
  type HuntTable,
} from "./hunt-reactions-table.test-support.ts";
import {
  BATTLE_READIED_SPELL_TRIGGERS,
  type BattleReadiedSpellTrigger,
  type BattleSubject,
} from "./index.ts";

const HELD = "releaseReadiedSpell";

const releaseActs = (t: HuntTable) =>
  t
    .acts()
    .filter(
      ({ subject }) =>
        subject.tag === "runtimeCommand" && subject.command === HELD,
    );
/** Asked for without a window: the release A would take in one. */
const refusedRelease = (t: HuntTable, actorId: typeof A) => {
  const held = t.state().readiedSpells.get(A);
  if (held === undefined) throw new Error("A holds no spell.");
  const subject: BattleSubject = {
    tag: "runtimeCommand",
    actorId,
    command: HELD,
    readiedSpellCasterId: A,
    procedureRef: held.procedureRef,
  };
  return t.refusal({ kind: "ordinarySubject", subject, fills: [] });
};
const caster = (t: HuntTable) => ({
  held: t.state().readiedSpells.has(A),
  concentrates: t.creature(A).concentration !== null,
  reaction: t.creature(A).reactionAvailable,
});
const HOLDING = { held: true, concentrates: true, reaction: true };
const LET_GO = { held: false, concentrates: false, reaction: false };

describe.each(PLAYS)("a readied Ray of Frost, %s", (_play, saved) => {
  const readied = (trigger: BattleReadiedSpellTrigger) => {
    const t = battleOf(
      saved,
      person(A, 30, 20, spells([], 1, ["ray_of_frost"])),
      person(B, 20, 30, longsword),
      person(C, 10, 30, longsword),
    );
    t.cast("ray_of_frost", "ready", trigger);
    return t;
  };
  const notYet = (t: HuntTable, actorId: typeof A) => {
    expect([releaseActs(t), refusedRelease(t, actorId), caster(t)]).toEqual([
      [],
      "A readied spell is released only when its trigger occurs.",
      HOLDING,
    ]);
  };

  test.each(BATTLE_READIED_SPELL_TRIGGERS)(
    "for %s is let go on nobody's turn while nothing happens",
    (trigger) => {
      const t = readied(trigger);
      notYet(t, A);
      t.endTurn(A);
      notYet(t, B);
      t.endTurn(B);
      notYet(t, C);
      t.endTurn(C);
      // It lasts "up to the start of your next turn".
      expect([releaseActs(t), caster(t)]).toEqual([
        [],
        { held: false, concentrates: false, reaction: true },
      ]);
    },
  );

  test("waits through a miss, and a hit that A ignores", () => {
    const t = readied("attackHit");
    t.endTurn(A);
    t.attack(B, "Longsword", C, 5);
    expect(t.asks()).toBe("nothing");
    notYet(t, B);
    t.endTurn(B);
    t.attack(C, "Longsword", B, 18);
    expect(t.asks()).toBe(`attackHit? A:${HELD}`);
    t.pass(A);
    t.damage([5]);
    expect([t.asks(), t.hp(B)]).toEqual(["nothing", 30 - 5 - 3]);
    notYet(t, C);
  });

  test("is let go once, with A's Reaction, at the hit", () => {
    const t = readied("attackHit");
    t.endTurn(A);
    t.attack(B, "Longsword", C, 18);
    t.take(A, HELD);
    t.spellTarget(A, B);
    t.roll(18);
    t.damage([4]);
    expect([t.hp(B), caster(t)]).toEqual([30 - 4, LET_GO]);
    t.damage([5]);
    expect([t.asks(), t.hp(C), releaseActs(t)]).toEqual([
      "nothing",
      30 - 5 - 3,
      [],
    ]);
  });
});
