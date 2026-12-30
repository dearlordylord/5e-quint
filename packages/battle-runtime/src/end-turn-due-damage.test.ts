// Each damage due at the end of a turn meets the battle that the save or the
// damage before it left. Expected results and their SRD text: docs/design/
// battle-execution/experiments/counterexamples/concentration/turn-end-damage.md
import { describe, expect, test } from "vitest";
import {
  battleActSpellPresentation,
  discoverBattleActs,
} from "./battle-act-composition.ts";
import {
  answered,
  askedHole,
  begun,
  commandAct,
  openedPlay,
  submitToBattle,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  attackDamageDispositionFill,
  battleId,
  characterSeed,
  startBattleSessionRight,
  supportedBattleUnitRef,
  targetFill,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type { BattleFill } from "./battle-state-execution.ts";
import {
  askedOf,
  attack,
  concentrates,
  dice,
  endTurn,
  hp,
  keeps,
  loses,
  play,
  saves,
  type Answers,
  type Ask,
} from "./hunt-concentration-table.test-support.ts";
import { combatantId, type CombatantId } from "./identity.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  linkedDefenseResistanceDamageShareSpellTargetFill,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const wizard = combatantId("first-wizard");
const otherWizard = combatantId("second-wizard");
const burning = combatantId("burning");
const cleric = combatantId("cleric");

type Seed = Parameters<typeof characterSeed>[0];
type ClassName = NonNullable<Seed["classLevels"]>[number]["className"];

const caster = (
  id: CombatantId,
  initiative: number,
  className: ClassName,
  spells: readonly string[],
  rest: Partial<Seed> = {},
) =>
  characterSeed({
    combatantId: id,
    displayName: id,
    initiative,
    attack: null,
    currentHp: 40,
    maxHp: 40,
    classLevels: [{ className, level: 3 }],
    spellcasting: wizardSpellcasting({
      className,
      cantrips: [],
      preparedSpells: spells.map(spellRecord),
      spellSlots: [
        { spellLevel: 1, count: 4 },
        { spellLevel: 2, count: 2 },
      ],
    }),
    ...rest,
  });

const relentless = (): Partial<Seed> => {
  const unit = unitLibrary.requireUnit("orc_relentless_endurance");
  return {
    resources: [{ unit }],
    characterUnitRefs: [supportedBattleUnitRef(unit)],
  };
};

const started = (...combatants: ReturnType<typeof caster>[]) =>
  startBattleSessionRight({ battleId: battleId("turn-end"), combatants });

const cast = (session: BattleRuntimeSession, spellId: string) => {
  const act = discoverBattleActs(session).find((candidate) => {
    const invocation = battleActSpellPresentation(candidate)?.invocation;
    return (
      invocation?.tag === "spellSlot" &&
      invocation.spellId === spellId &&
      candidate.subject.tag === "actionSpell" &&
      candidate.subject.mode.tag === "cast"
    );
  });
  if (act === undefined) throw new Error(`Expected ${spellId} to be offered.`);
  return act.subject;
};

/** Acid Arrow hits for 4 and leaves 2d4 for the end of the target's turn. */
const acidArrow = (session: BattleRuntimeSession, initialDice = 4) =>
  play(session, cast(session, "acid_arrow"), {
    targetChoice: (hole) => targetFill(hole, burning),
    attackRoll: (hole) => attack(hole, 15),
    rolledDice: (hole) =>
      dice(
        hole,
        Array.from({ length: initialDice }, () => 1),
      ),
    savingThrowOutcome: (hole) =>
      saves(hole, [{ targetId: burning, succeeded: false }]),
    concentrationSavingThrow: keeps,
  }).session;

/** Both wizards' arrows, up to the end of the burning creature's turn. */
const twiceBurned = (session: BattleRuntimeSession) =>
  endTurn(acidArrow(endTurn(acidArrow(session)).session)).session;

const laterTurn = (session: BattleRuntimeSession, turns: number) =>
  Array.from({ length: turns }).reduce<BattleRuntimeSession>(
    (current) => endTurn(current).session,
    session,
  );

const wizards = () => [
  caster(wizard, 20, "wizard", ["acid_arrow"]),
  caster(otherWizard, 15, "wizard", ["acid_arrow"]),
];

const later =
  (...rolls: readonly (readonly number[])[]) =>
  (hole: Ask<"rolledDice">, nth: number) =>
    dice(hole, [...(rolls[nth] ?? rolls[0] ?? [1, 1])]);

/** The burning creature's saves in the order they are asked. */
const wisdom =
  (...successes: readonly boolean[]) =>
  (hole: Ask<"savingThrowOutcome">, nth: number) =>
    saves(hole, [{ targetId: burning, succeeded: successes[nth] === true }]);

const endures = (hole: Ask<"attackDamageDisposition">): BattleFill => {
  const choice = hole.choices.find(
    ({ kind }) => kind === "zeroHitPointReplacement",
  );
  if (choice === undefined) throw new Error("Expected Relentless Endurance.");
  return attackDamageDispositionFill(hole, choice);
};

const laughingAndBurning = (arrows: 1 | 2) => {
  const opened = started(
    caster(cleric, 25, "wizard", ["hideous_laughter"]),
    ...wizards(),
    caster(burning, 10, "fighter", []),
  );
  const laughing = endTurn(
    play(opened, cast(opened, "hideous_laughter"), {
      spellTargetList: (hole) =>
        spellTargetListFill(hole, cleric, "hideous_laughter", [burning]),
      savingThrowOutcome: wisdom(false),
    }).session,
  ).session;
  return arrows === 2
    ? twiceBurned(laughing)
    : endTurn(endTurn(acidArrow(laughing)).session).session;
};

const deathSaves = (session: BattleRuntimeSession) =>
  requireCombatant(session.state, burning).zeroHpLifecycle;

// The Cleric has warded the creature and holds Phantasmal Killer on it.
const hauntedAndBurned = (
  others: readonly ReturnType<typeof caster>[] = [],
  creature: Partial<Seed> = {},
) => {
  const opened = started(
    caster(cleric, 30, "cleric", [], {
      classLevels: [{ className: "cleric", level: 7 }],
      spellcasting: wizardSpellcasting({
        className: "cleric",
        cantrips: [],
        preparedSpells: ["warding_bond", "phantasmal_killer"].map(spellRecord),
        spellSlots: [
          { spellLevel: 2, count: 1 },
          { spellLevel: 4, count: 1 },
        ],
      }),
    }),
    caster(wizard, 20, "wizard", ["acid_arrow"]),
    ...others,
    caster(burning, 10, "fighter", [], creature),
  );
  const bonded = play(opened, cast(opened, "warding_bond"), {
    targetChoice: (hole) =>
      linkedDefenseResistanceDamageShareSpellTargetFill(
        hole,
        "warding_bond",
        cleric,
        burning,
      ),
  }).session;
  const round = laterTurn(bonded, 3 + others.length);
  const haunted = play(round, cast(round, "phantasmal_killer"), {
    targetChoice: (hole) =>
      spellTargetFill(hole, "phantasmal_killer", cleric, burning),
    savingThrowOutcome: wisdom(false),
    rolledDice: (hole) => dice(hole, [1, 1, 1, 1]),
    concentrationSavingThrow: keeps,
  }).session;
  const session = [wizard, ...others].reduce(
    (current) => endTurn(acidArrow(current)).session,
    endTurn(haunted).session,
  );
  // The spell's 4 and each arrow's 4 are halved.
  expect(hp(session, burning)).toBe(
    Number(creature.currentHp ?? 40) - 4 - 2 * others.length,
  );
  expect(concentrates(session, cleric)).toBe(true);
  return session;
};

const blessedAndBurned = () => {
  const opened = started(
    caster(burning, 30, "cleric", ["bless"]),
    ...wizards(),
  );
  const blessed = play(opened, cast(opened, "bless"), {
    spellTargetList: (hole) =>
      spellTargetListFill(hole, burning, "bless", [burning]),
  }).session;
  return twiceBurned(endTurn(blessed).session);
};

describe.each([
  ["live", false],
  ["restored", true],
] as const)("damage due at the end of a turn, %s", (_mode, restore) => {
  const ends = (session: BattleRuntimeSession, answers: Answers = {}) =>
    endTurn(session, answers, { restore });

  test("the first acid's save ends Hideous Laughter, so the second asks none", () => {
    const ended = ends(laughingAndBurning(2), {
      savingThrowOutcome: wisdom(false, true),
      rolledDice: later([1, 1]),
    });
    expect(
      askedOf(ended, "savingThrowOutcome").map(({ targetRollModes }) => [
        ...(targetRollModes ?? []),
      ]),
    ).toEqual([[], [{ targetId: burning, rollMode: "advantage" }]]);
    expect(hp(ended.session, burning)).toBe(28);
    expect(concentrates(ended.session, cleric)).toBe(false);
  });

  test("control: while Hideous Laughter lasts, each acid asks a save", () => {
    const ended = ends(laughingAndBurning(2), {
      savingThrowOutcome: wisdom(false, false, false),
      rolledDice: later([1, 1]),
    });
    expect(askedOf(ended, "savingThrowOutcome")).toHaveLength(3);
    expect(concentrates(ended.session, cleric)).toBe(true);
  });

  test("an Orc that endured the first acid isn't asked again and is dying", () => {
    const ended = ends(
      twiceBurned(
        started(
          ...wizards(),
          caster(burning, 10, "fighter", [], {
            currentHp: 10,
            ...relentless(),
          }),
        ),
      ),
      {
        rolledDice: later([2, 1]),
        attackDamageDisposition: endures,
      },
    );
    expect(askedOf(ended, "attackDamageDisposition")).toHaveLength(1);
    expect(hp(ended.session, burning)).toBe(0);
    expect(deathSaves(ended.session)).toMatchObject({
      deathSaves: { tag: "dying", deathSaves: { failures: 0 } },
    });
  });

  test("control: acid on a creature that the first acid dropped is one failure", () => {
    const ended = ends(
      twiceBurned(
        started(
          ...wizards(),
          caster(burning, 10, "fighter", [], { currentHp: 10 }),
        ),
      ),
      { rolledDice: later([2, 1]) },
    );
    expect(hp(ended.session, burning)).toBe(0);
    expect(deathSaves(ended.session)).toMatchObject({
      deathSaves: { tag: "dying", deathSaves: { failures: 1 } },
    });
  });

  test("control: a creature that the first acid killed stays dead", () => {
    const opened = started(
      caster(wizard, 20, "wizard", ["acid_arrow"], {
        classLevels: [{ className: "wizard", level: 5 }],
        spellcasting: wizardSpellcasting({
          cantrips: [],
          preparedSpells: [spellRecord("acid_arrow")],
          spellSlots: [{ spellLevel: 3, count: 1 }],
        }),
      }),
      caster(otherWizard, 15, "wizard", ["acid_arrow"]),
      caster(burning, 10, "fighter", [], { currentHp: 10, maxHp: 10 }),
    );
    const once = endTurn(acidArrow(opened, 5)).session;
    const twice = endTurn(acidArrow(once)).session;
    expect(hp(twice, burning)).toBe(1);
    const ended = ends(twice, { rolledDice: later([4, 4, 4], [1, 1]) });
    expect(deathSaves(ended.session)).toMatchObject({
      deathSaves: { tag: "dead" },
    });
  });

  test("control: Concentration that the first acid didn't break is saved for again", () => {
    const ended = ends(blessedAndBurned(), {
      rolledDice: later([1, 1]),
      concentrationSavingThrow: keeps,
    });
    expect(askedOf(ended, "concentrationSavingThrow")).toHaveLength(2);
    expect(concentrates(ended.session, burning)).toBe(true);
  });

  test("the bond's caster that lost Concentration to the first acid saves once", () => {
    const opened = started(
      caster(cleric, 30, "cleric", ["bless", "warding_bond"]),
      ...wizards(),
      caster(burning, 10, "fighter", []),
    );
    const bonded = play(opened, cast(opened, "warding_bond"), {
      targetChoice: (hole) =>
        linkedDefenseResistanceDamageShareSpellTargetFill(
          hole,
          "warding_bond",
          cleric,
          burning,
        ),
    }).session;
    const round = laterTurn(bonded, 4);
    const blessed = play(round, cast(round, "bless"), {
      spellTargetList: (hole) =>
        spellTargetListFill(hole, cleric, "bless", [cleric]),
    }).session;
    const ended = ends(twiceBurned(endTurn(blessed).session), {
      rolledDice: later([1, 1]),
      concentrationSavingThrow: loses,
    });
    expect(
      askedOf(ended, "concentrationSavingThrow").map(
        ({ combatantId: saver }) => saver,
      ),
    ).toEqual([cleric]);
    // Each arrow's 4 and each later 2 are halved, and the Cleric takes as much.
    expect([hp(ended.session, burning), hp(ended.session, cleric)]).toEqual([
      34, 34,
    ]);
  });

  test("a spell that the acid ended deals nothing, though its dice were given", () => {
    const ended = ends(hauntedAndBurned(), {
      savingThrowOutcome: wisdom(false),
      rolledDice: later([1, 1], [1, 1, 1, 1]),
      concentrationSavingThrow: loses,
    });
    expect(askedOf(ended, "rolledDice")).toHaveLength(2);
    expect(askedOf(ended, "concentrationSavingThrow")).toHaveLength(1);
    expect(hp(ended.session, burning)).toBe(35);
  });

  test("control: a spell that outlasts the acid deals its damage", () => {
    const ended = ends(hauntedAndBurned(), {
      savingThrowOutcome: wisdom(false),
      rolledDice: later([1, 1], [1, 1, 1, 1]),
      concentrationSavingThrow: keeps,
    });
    expect(askedOf(ended, "concentrationSavingThrow")).toHaveLength(2);
    expect(hp(ended.session, burning)).toBe(33);
  });

  // rules-glossary.md:672: "A dead creature has no Hit Points". A73: it "makes no
  // rolls, saves, or choices". So nothing damages it any more, and Warding Bond
  // (spells.md:5880) shares only what the creature takes.
  const strongWizards = () => [
    caster(wizard, 20, "wizard", [], {
      classLevels: [{ className: "wizard", level: 5 }],
      spellcasting: wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord("acid_arrow")],
        spellSlots: [{ spellLevel: 3, count: 1 }],
      }),
    }),
    caster(otherWizard, 15, "wizard", ["acid_arrow"]),
  ];
  // A level 3 arrow leaves 3d4, and the other one 2d4.
  const stronglyBurned = (session: BattleRuntimeSession) =>
    endTurn(acidArrow(endTurn(acidArrow(session, 5)).session)).session;
  const TWELVE_THEN_EIGHT = later([4, 4, 4], [4, 4]);

  const sharedWithABlessedCleric = (maxHp: number) => {
    const opened = started(
      caster(cleric, 30, "cleric", ["warding_bond", "bless"]),
      ...strongWizards(),
      caster(burning, 10, "fighter", [], { currentHp: 5, maxHp }),
    );
    const bonded = play(opened, cast(opened, "warding_bond"), {
      targetChoice: (hole) =>
        linkedDefenseResistanceDamageShareSpellTargetFill(
          hole,
          "warding_bond",
          cleric,
          burning,
        ),
    }).session;
    const round = laterTurn(bonded, 4);
    const blessed = play(round, cast(round, "bless"), {
      spellTargetList: (hole) =>
        spellTargetListFill(hole, cleric, "bless", [cleric]),
    }).session;
    const session = stronglyBurned(endTurn(blessed).session);
    // The arrows' 5 and 4 are halved to 2 each, and the Cleric takes as much.
    expect([hp(session, burning), hp(session, cleric)]).toEqual([1, 36]);
    return ends(session, {
      rolledDice: TWELVE_THEN_EIGHT,
      concentrationSavingThrow: keeps,
    });
  };

  test("acid due after a deadly one leaves the bond's caster alone", () => {
    // 12 is halved to 6: 5 more than the 1 Hit Point left, its maximum.
    const ended = sharedWithABlessedCleric(5);
    expect(deathSaves(ended.session)).toMatchObject({
      deathSaves: { tag: "dead" },
    });
    expect(askedOf(ended, "concentrationSavingThrow")).toHaveLength(1);
    expect(hp(ended.session, cleric)).toBe(30);
  });

  test("control: a dying creature still shares the acid that follows", () => {
    const ended = sharedWithABlessedCleric(40);
    expect(deathSaves(ended.session)).toMatchObject({
      deathSaves: { tag: "dying", deathSaves: { failures: 1 } },
    });
    expect(askedOf(ended, "concentrationSavingThrow")).toHaveLength(2);
    expect(hp(ended.session, cleric)).toBe(26);
  });

  test.each([
    [
      "a creature that the first acid kills makes no save for the second",
      10,
      2,
    ],
    ["control: a creature that the first acid drops still makes it", 40, 3],
  ] as const)("%s", (_name, maxHp, savesAsked) => {
    const opened = started(
      caster(cleric, 25, "wizard", ["hideous_laughter"]),
      ...strongWizards(),
      caster(burning, 10, "fighter", [], { currentHp: 10, maxHp }),
    );
    const laughing = endTurn(
      play(opened, cast(opened, "hideous_laughter"), {
        spellTargetList: (hole) =>
          spellTargetListFill(hole, cleric, "hideous_laughter", [burning]),
        savingThrowOutcome: wisdom(false),
      }).session,
    ).session;
    const session = stronglyBurned(laughing);
    expect(hp(session, burning)).toBe(1);

    // The turn's own save, and one for each acid that the creature takes.
    const ended = ends(session, {
      savingThrowOutcome: wisdom(false, false, false),
      rolledDice: TWELVE_THEN_EIGHT,
    });

    expect(askedOf(ended, "savingThrowOutcome")).toHaveLength(savesAsked);
  });

  test("control: a turn with nothing due asks nothing", () => {
    const session = started(caster(burning, 20, "fighter", []), ...wizards());
    expect(ends(session).asked).toEqual([]);
  });
});

describe("answers at the end of a turn", () => {
  const ending = (session: BattleRuntimeSession) => {
    const opened = openedPlay(session);
    const act = commandAct(opened, "endTurn");
    if (act === undefined) throw new Error("Expected End Turn to be offered.");
    return begun(opened, act);
  };
  const saveFails = (table: BattlePlay) =>
    answered(
      table,
      saves(askedHole(table, "savingThrowOutcome"), [
        { targetId: burning, succeeded: false },
      ]),
    );
  const rolls = (table: BattlePlay) =>
    answered(table, dice(askedHole(table, "rolledDice"), [1, 1]));
  const kinds = ({ pending }: BattlePlay) =>
    pending?.holes.map(({ kind }) => kind) ?? [];

  test("the save and the dice may come in either order", () => {
    const table = ending(laughingAndBurning(1));
    const saveFirst = rolls(saveFails(table));
    const diceFirst = saveFails(rolls(table));
    // The save failed, so the acid asks for another one.
    expect(kinds(saveFirst)).toEqual(["savingThrowOutcome"]);
    expect(diceFirst.pending?.holes).toEqual(saveFirst.pending?.holes);
    expect(saveFails(diceFirst).session.state).toEqual(
      saveFails(saveFirst).session.state,
    );
  });

  test("the dice of a spell that the acid ended are no longer asked", () => {
    const both = rolls(saveFails(ending(hauntedAndBurned())));
    expect(kinds(both)).toEqual(["rolledDice", "concentrationSavingThrow"]);
    const broken = answered(
      both,
      loses(askedHole(both, "concentrationSavingThrow")),
    );
    expect(kinds(broken)).toEqual([]);
    expect(hp(broken.session, burning)).toBe(35);
  });

  test("nor beside the question of a later acid", () => {
    // 8 - 6 = 2 Hit Points. The first acid's 1 ends Phantasmal Killer, and the
    // second one's 1 drops the Orc.
    const table = ending(
      hauntedAndBurned([caster(otherWizard, 15, "wizard", ["acid_arrow"])], {
        currentHp: 8,
        ...relentless(),
      }),
    );
    const failed = rolls(rolls(saveFails(table)));
    expect(kinds(failed)).toEqual(["rolledDice", "concentrationSavingThrow"]);
    const broken = answered(
      failed,
      loses(askedHole(failed, "concentrationSavingThrow")),
    );
    expect(kinds(broken)).toEqual(["attackDamageDisposition"]);
  });

  test("a save for Concentration that is already lost is refused", () => {
    const first = rolls(rolls(ending(blessedAndBurned())));
    const asked = askedHole(first, "concentrationSavingThrow");
    const second = askedHole(
      answered(first, keeps(asked)),
      "concentrationSavingThrow",
    );
    if (first.pending === null) throw new Error("Expected an open question.");
    const { transaction, subject } = first.pending;
    const sent = (fills: readonly BattleFill[]) =>
      submitToBattle(first.session, transaction, {
        kind: "ordinarySubject",
        subject,
        fills,
      });
    expect(sent([loses(asked)]).tag).toBe("settled");
    expect(sent([loses(asked), keeps(second)])).toMatchObject({
      tag: "invalid",
      resolution: { reason: "invalidFill" },
    });
  });
});
