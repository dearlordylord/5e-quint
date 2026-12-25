import { expect, test } from "vitest";
import { PlayObserver, playsIn } from "./table-plays.test-support.ts";

const RAGE = { tag: "bonusAction", procedureRef: "rage" };
const SHIELD = { command: "castTriggeredReactionSpell", procedureRef: "ward" };

const answer = (frontier: object, tag = "resolved") => ({
  operation: { result: { result: { tag }, envelope: { frontier } } },
});
const act = (label: string, subject: object, presentation: object) => ({
  label,
  summary: `${label}.`,
  subject,
  presentation,
});
const unit = (unitId: string) => ({ kind: "unit", unitId });
const spell = (spellId: string) => ({ kind: "spell", invocation: { spellId } });
const acts = {
  kind: "acts",
  acts: [act("Rage", RAGE, unit("barbarian_rage"))],
};
const holes = { kind: "holes" };
const reaction = {
  kind: "interruptDecision",
  choices: [
    {
      choice: { subject: SHIELD },
      presentation: spell("shield"),
    },
  ],
};
const decides = (value: object) => ({ fill: { value } });
const casts = decides({
  kind: "resolve",
  choice: { kind: SHIELD.command, procedureRef: SHIELD.procedureRef },
});

type Json = Readonly<Record<string, unknown>>;
type Call = readonly [name: string, args: Json, content: object];
const START: Call = ["start_battle", {}, answer(acts)];
const END: Call = ["end_battle", {}, {}];
const played = (...calls: readonly Call[]) =>
  playsIn(() => {
    const observer = new PlayObserver("chatgpt");
    for (const [name, args, content] of calls)
      observer.answered(name, args, content);
  }).map(({ unitId }) => unitId);

test("an act is played once it is over and the battle has ended", () => {
  const rages: Call = ["resolve_battle_act", { subject: RAGE }, answer(acts)];
  expect(played(START, rages, END)).toEqual(["barbarian_rage"]);
  expect(played(START, rages)).toEqual([]);
  expect(played(START, END)).toEqual([]);
});

test("a battle that no tool started doesn't count", () => {
  const found: Call = ["discover_battle_acts", {}, answer(acts)];
  const rages: Call = ["resolve_battle_act", { subject: RAGE }, answer(acts)];
  expect(played(found, rages, END)).toEqual([]);
  expect(played(START, END, found, rages, END)).toEqual([]);
});

test("ChatGPT's key leads to the record of the act with that text", () => {
  const BOLT = { tag: "bolt" };
  const keyed = (label: string, actKey: string, summary = `${label}.`) => ({
    label,
    summary,
    readyCalls: [{ arguments: { actKey } }],
  });
  const lists = (battle: readonly object[], chatGpt: readonly object[]) => ({
    ...answer({ kind: "acts", acts: battle }),
    chatGptBattleOperations: { acts: chatGpt },
  });
  const offered = lists(
    [
      act("Rage", RAGE, unit("barbarian_rage")),
      act("Cast Fire Bolt", BOLT, spell("fire_bolt")),
      act("Same", { tag: "one" }, unit("one")),
      act("Same", { tag: "two" }, unit("two")),
    ],
    [
      keyed("Report", "act:report"),
      keyed("Cast Fire Bolt", "act:bolt", "Cast Fire Bolt. Wizard spell."),
      keyed("Rage", "act:rage"),
      keyed("Same", "act:same"),
    ],
  );
  const takes = (actKey: string) =>
    played(
      ["start_battle", {}, offered],
      ["act", { actKey }, answer(acts)],
      END,
    );
  expect(takes("act:bolt")).toEqual(["fire_bolt"]);
  expect(takes("act:rage")).toEqual(["barbarian_rage"]);
  expect(takes("act:report")).toEqual([]);
  expect(takes("act:same")).toEqual([]);
});

test("a spell that is only readied isn't cast", () => {
  const READY = { tag: "bolt", mode: { tag: "ready", trigger: "attackHit" } };
  const offered = answer({
    kind: "acts",
    acts: [act("Ready Fire Bolt", READY, spell("fire_bolt"))],
  });
  const readies: Call = [
    "resolve_battle_act",
    { subject: READY },
    answer(acts),
  ];
  expect(played(["start_battle", {}, offered], readies, END)).toEqual([]);
  const keyed = {
    ...offered,
    chatGptBattleOperations: {
      acts: [
        {
          label: "Ready Fire Bolt",
          summary: "Ready Fire Bolt.",
          readyCalls: [{ arguments: { actKey: "act:ready" } }],
        },
      ],
    },
  };
  expect(
    played(
      ["start_battle", {}, keyed],
      ["ready", { actKey: "act:ready" }, answer(acts)],
      END,
    ),
  ).toEqual([]);
});

test("only an act that is over can say which profiles it played", () => {
  const observer = new PlayObserver("regular");
  expect(() => {
    observer.actPlayed("barbarian_rage", ["rage"]);
  }).toThrow("No act of barbarian_rage is over in this battle.");
});

const ragesTwice = (observer: PlayObserver) => {
  observer.answered(...START);
  for (const profile of ["one", "two"]) {
    observer.answered("resolve_battle_act", { subject: RAGE }, answer(acts));
    observer.actPlayed("barbarian_rage", [profile]);
  }
  observer.answered("end_battle", {}, {});
};

test("each act of a battle keeps the profiles it played", () => {
  const plays = playsIn(() => {
    ragesTwice(new PlayObserver("regular"));
  });
  expect(plays).toMatchObject([
    { profileIds: ["one"] },
    { profileIds: ["two"] },
  ]);
});

test("an act that needed a volunteered fact doesn't count", () => {
  const plays = playsIn(() => {
    const observer = new PlayObserver("regular");
    expect(() => {
      observer.volunteered("barbarian_rage");
    }).toThrow("Nothing of barbarian_rage is over in this battle.");
    observer.answered(...START);
    observer.answered("resolve_battle_act", { subject: RAGE }, answer(acts));
    observer.volunteered("barbarian_rage");
    observer.answered("end_battle", {}, {});
  });
  expect(plays).toEqual([]);
});

test("nothing counts in a game that was prepared past the tools", () => {
  const plays = playsIn(() => {
    const observer = new PlayObserver("regular");
    observer.prepared();
    ragesTwice(observer);
  });
  expect(plays).toEqual([]);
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
  const offered: Call = ["start_battle", {}, answer(reaction)];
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
