import { expect, test } from "vitest";
import { PlayObserver, playsIn } from "./table-plays.test-support.ts";

const RAGE = { tag: "bonusAction", procedureRef: "rage" };
const SHIELD = { command: "castTriggeredReactionSpell", procedureRef: "ward" };

const answer = (frontier: object, tag = "resolved") => ({
  operation: { result: { result: { tag }, envelope: { frontier } } },
});
const acts = {
  kind: "acts",
  acts: [
    {
      label: "Rage",
      subject: RAGE,
      presentation: { kind: "unit", unitId: "barbarian_rage" },
    },
  ],
};
const holes = { kind: "holes" };
const reaction = {
  kind: "interruptDecision",
  choices: [
    {
      choice: { subject: SHIELD },
      presentation: { kind: "spell", invocation: { spellId: "shield" } },
    },
  ],
};
const decides = (value: object) => ({ fill: { value } });
const casts = decides({
  kind: "resolve",
  choice: { kind: SHIELD.command, procedureRef: SHIELD.procedureRef },
});

type Call = readonly [name: string, args: object, content: object];
const START: Call = ["discover_battle_acts", {}, answer(acts)];
const END: Call = ["end_battle", {}, {}];
const played = (...calls: readonly Call[]) =>
  playsIn(() => {
    const observer = new PlayObserver("regular");
    for (const [name, args, content] of calls)
      observer.answered(name, { ...args }, content);
  }).map(({ unitId }) => unitId);

test("an act is played once it is over and the battle has ended", () => {
  const rages: Call = ["resolve_battle_act", { subject: RAGE }, answer(acts)];
  expect(played(START, rages, END)).toEqual(["barbarian_rage"]);
  expect(played(START, rages)).toEqual([]);
  expect(played(START, END)).toEqual([]);
});

test("an act that is refused, left open or withdrawn isn't played", () => {
  const asks: Call = ["fill_battle_hole", { subject: RAGE }, answer(holes)];
  const refused: Call = [
    "fill_battle_hole",
    { subject: RAGE },
    answer(acts, "invalid"),
  ];
  const withdrawn: Call = ["cancel_battle_action", {}, answer(acts)];
  expect(played(START, refused, END)).toEqual([]);
  expect(played(START, asks, END)).toEqual([]);
  expect(played(START, asks, withdrawn, END)).toEqual([]);
});

test("a Reaction is played when it is taken, not when it is declined", () => {
  const offered: Call = ["read_battle_state", {}, answer(reaction)];
  const declines = decides({ kind: "decline" });
  expect(
    played(offered, ["fill_battle_hole", casts, answer(acts)], END),
  ).toEqual(["shield"]);
  expect(
    played(offered, ["fill_battle_hole", declines, answer(acts)], END),
  ).toEqual([]);
});

test("a record that changes nothing doesn't show", () => {
  const shows = (withRecord: number) =>
    playsIn(() => {
      new PlayObserver("regular").shows({
        unitId: "ward",
        place: "sheet",
        withRecord,
        withoutRecord: 11,
      });
    });
  expect(shows(9)).toHaveLength(1);
  expect(() => shows(11)).toThrow("ward makes no difference.");
});
