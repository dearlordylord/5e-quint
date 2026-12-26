import { describe, expect, it } from "vitest";

import {
  answered,
  askedHole,
  begun,
  cancelled,
  commandAct,
  onlyHole,
  openedPlay,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { deathSavingThrowFill } from "./battle-runtime.test-support.ts";
import { combatantId, type AvailableBattleAct } from "./index.ts";
import {
  linkedDefenseResistanceDamageShareUnitId as wardingBondId,
  spellCasterId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  maybeSpellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const opened = (targetHp = 12) =>
  openedPlay(
    spellBattle({
      preparedSpells: [spellRecord(wardingBondId)],
      spellSlots: [{ spellLevel: 2, count: 1 }],
      targetHp,
      targetMaxHp: 12,
    }),
  );

function required(act: AvailableBattleAct | undefined): AvailableBattleAct {
  if (act === undefined) throw new Error("Expected the battle to offer it.");
  return act;
}

const wardingBond = ({ session }: BattlePlay) =>
  required(maybeSpellAct({ session, spellId: wardingBondId }));
const endTurn = (play: BattlePlay) => required(commandAct(play, "endTurn"));

describe("begun", () => {
  it("refuses an invented act", () => {
    const play = opened();
    const { subject, ...act } = endTurn(play);
    if (!("actorId" in subject)) throw new Error("Expected an actor.");
    const invented = {
      ...act,
      subject: { ...subject, actorId: combatantId("nobody") },
    };
    expect(() => begun(play, invented)).toThrow(
      "Expected an act that the battle offers",
    );
  });

  it("refuses an act of a turn that is over", () => {
    const play = opened();
    const stale = endTurn(play);
    const next = begun(play, stale);
    expect(next.pending).toBeNull();
    expect(() => begun(next, stale)).toThrow(
      "Expected an act that the battle offers",
    );
  });

  it("refuses an act before the open question has its answer", () => {
    const play = opened();
    expect(() => begun(begun(play, wardingBond(play)), endTurn(play))).toThrow(
      "Expected no open question before an act, got targetChoice.",
    );
  });
});

it("names the open questions when another one is expected", () => {
  const play = opened();
  expect(() => askedHole(play, "attackRoll")).toThrow(
    "Expected the question attackRoll, got none.",
  );
  expect(() => askedHole(begun(play, wardingBond(play)), "attackRoll")).toThrow(
    "Expected the question attackRoll, got targetChoice.",
  );
});

describe("an open question", () => {
  it("can't be dropped by opening the battle again", () => {
    const play = opened();
    const { session } = begun(play, wardingBond(play));
    expect(() => openedPlay(session)).toThrow(
      "Expected a battle without an open question.",
    );
  });

  it("goes with its act, which the battle offers again", () => {
    const play = opened();
    const again = cancelled(begun(play, wardingBond(play)));
    expect(again.session.state).toEqual(play.session.state);
    expect(openedPlay(again.session).pending).toBeNull();
    expect(onlyHole(begun(again, wardingBond(again))).kind).toBe(
      "targetChoice",
    );
  });

  it("stays when the battle doesn't allow the act to be cancelled", () => {
    const play = opened(0);
    const ended = begun(play, endTurn(play));
    expect(askedHole(ended, "deathSavingThrow")).toBeDefined();
    expect(() => cancelled(ended)).toThrow(
      "Can't cancel the open act: runtimeProcedure.",
    );
    expect(
      answered(
        ended,
        deathSavingThrowFill(askedHole(ended, "deathSavingThrow"), 10),
      ).pending,
    ).toBeNull();
  });

  it("stays after a refused answer until its act is cancelled", () => {
    const play = opened();
    const asked = begun(play, wardingBond(play));
    const hole = askedHole(asked, "targetChoice");
    const fill = spellTargetFill(
      hole,
      wardingBondId,
      spellCasterId,
      combatantId("nobody"),
    );
    const answer = tryAnswer(asked, fill);
    if (answer.tag !== "refused") throw new Error("Expected a refusal.");
    // A caller that expects no refusal gets it as a failure.
    expect(() => answered(asked, fill)).toThrow(
      `Refused (${answer.reason}): ${answer.message}`,
    );
    expect(onlyHole(answer.play)).toEqual(hole);
    expect(() => openedPlay(answer.play.session)).toThrow(
      "Expected a battle without an open question.",
    );
    expect(cancelled(answer.play).session.state).toEqual(play.session.state);
  });
});
