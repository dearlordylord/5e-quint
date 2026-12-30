// Counterexamples: Concentration, 0 Hit Points or an ending effect meets a step
// that is still being resolved. Each test states what the SRD requires, so it is
// red while the battle breaks the rule. Record:
// docs/design/battle-execution/experiments/counterexamples/concentration/README.md
import { describe, expect, test } from "vitest";
import {
  battleActSpellPresentation,
  discoverBattleActs,
} from "./battle-act-composition.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  attackDamageDispositionFill,
  battleId,
  characterSeed,
  movementFill,
  startBattleSessionRight,
  supportedBattleUnitRef,
  targetFill,
  testMovementPath,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type { BattleFill, BattleHole } from "./battle-state-execution.ts";
import {
  askedOf,
  attack,
  dice,
  effectKinds,
  endTurn,
  hp,
  loses,
  play,
  saves,
  type Ask,
} from "./hunt-concentration-table.test-support.ts";
import { combatantId, type CombatantId } from "./identity.ts";
import { snapshotBattle } from "./index.ts";
import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  linkedDefenseResistanceDamageShareSpellTargetFill,
  movementHazardTerrainAsAsked,
  spatialMeleeSpellAttackProxyPositionFill,
  spatialMeleeSpellAttackProxyTargetFill,
  spellTargetFill,
  spellTargetListFill,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const firstWizardId = combatantId("first-wizard");
const secondWizardId = combatantId("second-wizard");
const targetId = combatantId("target");
const allyId = combatantId("ally");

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

/** The Orc's Relentless Endurance, not used yet. */
const relentless = (): Partial<Seed> => {
  const unit = unitLibrary.requireUnit("orc_relentless_endurance");
  return {
    resources: [{ unit }],
    characterUnitRefs: [supportedBattleUnitRef(unit)],
  };
};

const started = (...combatants: ReturnType<typeof caster>[]) =>
  startBattleSessionRight({ battleId: battleId("hunt"), combatants });

const cast = (session: BattleRuntimeSession, spellId: string) => {
  const act = discoverBattleActs(session).find((candidate) => {
    const invocation = battleActSpellPresentation(candidate)?.invocation;
    return (
      invocation?.tag === "spellSlot" &&
      invocation.spellId === spellId &&
      (candidate.subject.tag === "actionSpell" ||
        candidate.subject.tag === "bonusActionSpell") &&
      candidate.subject.mode.tag === "cast"
    );
  });
  if (act === undefined) throw new Error(`Expected ${spellId} to be offered.`);
  return act.subject;
};

/** The caster's next turn, everybody passing in between. */
const nextTurnOf = (session: BattleRuntimeSession, id: CombatantId) => {
  let next = endTurn(session).session;
  while (snapshotBattle(next.state).currentActorId !== id)
    next = endTurn(next).session;
  return next;
};

const failsSave = (id: CombatantId) => (hole: BattleHole) =>
  saves(hole, [{ targetId: id, succeeded: false }]);

const acidArrow = (session: BattleRuntimeSession) =>
  play(session, cast(session, "acid_arrow"), {
    targetChoice: (hole) => targetFill(hole, targetId),
    attackRoll: (hole) => attack(hole, 15),
    rolledDice: (hole) => dice(hole, [1, 1, 1, 1]),
    savingThrowOutcome: failsSave(targetId),
    concentrationSavingThrow: (hole) => ({
      kind: hole.kind,
      holeId: hole.holeId,
      value: { succeeded: true, withoutRoll: true },
    }),
  }).session;

const endures = (hole: Ask<"attackDamageDisposition">): BattleFill => {
  const choice = hole.choices.find(
    ({ kind }) => kind === "zeroHitPointReplacement",
  );
  if (choice === undefined) throw new Error("Expected Relentless Endurance.");
  return attackDamageDispositionFill(hole, choice);
};

/** Each scene runs straight through, and saved and restored at each pause. */
const MODES = [
  ["live", false],
  ["restored", true],
] as const;

describe.each(MODES)("the end of a turn, %s", (_mode, restore) => {
  test("a save that ended Hideous Laughter leaves no second save to the acid", () => {
    // spells.md:3190: "On a successful save, the spell ends."
    const opened = started(
      caster(firstWizardId, 20, "wizard", ["hideous_laughter"]),
      caster(secondWizardId, 15, "wizard", ["acid_arrow"]),
      caster(targetId, 10, "fighter", []),
    );
    const laughing = play(opened, cast(opened, "hideous_laughter"), {
      spellTargetList: (hole) =>
        spellTargetListFill(hole, firstWizardId, "hideous_laughter", [
          targetId,
        ]),
      savingThrowOutcome: failsSave(targetId),
    }).session;
    const burning = endTurn(acidArrow(endTurn(laughing).session)).session;
    const ended = endTurn(
      burning,
      {
        savingThrowOutcome: (hole) =>
          saves(hole, [{ targetId, succeeded: true }]),
        rolledDice: (hole) => dice(hole, [1, 1]),
      },
      { restore },
    );

    expect(hp(ended.session, targetId)).toBe(34);
    expect(askedOf(ended, "savingThrowOutcome")).toHaveLength(1);
  });

  test("a failed Concentration save leaves nothing for the next acid to break", () => {
    // rules-glossary.md:457: the save is made "to maintain Concentration".
    const opened = started(
      caster(targetId, 30, "cleric", ["bless"]),
      caster(firstWizardId, 20, "wizard", ["acid_arrow"]),
      caster(secondWizardId, 15, "wizard", ["acid_arrow"]),
    );
    const blessed = play(opened, cast(opened, "bless"), {
      spellTargetList: (hole) =>
        spellTargetListFill(hole, targetId, "bless", [targetId]),
    }).session;
    const once = acidArrow(endTurn(blessed).session);
    const twice = acidArrow(endTurn(once).session);
    const ended = endTurn(
      endTurn(twice).session,
      {
        rolledDice: (hole) => dice(hole, [1, 1]),
        concentrationSavingThrow: loses,
      },
      { restore },
    );

    expect(hp(ended.session, targetId)).toBe(28);
    expect(askedOf(ended, "concentrationSavingThrow")).toHaveLength(1);
  });

  test("the second acid that drops an Orc to 0 offers Relentless Endurance", () => {
    // character-origins.md, "Relentless Endurance": "When you are reduced to 0
    // Hit Points but not killed outright, you can drop to 1 Hit Point instead."
    const opened = started(
      caster(firstWizardId, 20, "wizard", ["acid_arrow"]),
      caster(secondWizardId, 15, "wizard", ["acid_arrow"]),
      caster(targetId, 10, "fighter", [], { currentHp: 13, ...relentless() }),
    );
    const once = acidArrow(opened);
    const twice = endTurn(acidArrow(endTurn(once).session)).session;
    expect(hp(twice, targetId)).toBe(5);
    const ended = endTurn(
      twice,
      {
        rolledDice: (hole) => dice(hole, [2, 1]),
        attackDamageDisposition: endures,
      },
      { restore },
    );

    expect(askedOf(ended, "attackDamageDisposition")).toHaveLength(1);
    expect(hp(ended.session, targetId)).toBe(1);
  });
});

test.each(MODES)(
  "an area's own damage after the shared part offers Relentless Endurance, %s",
  (_mode, restore) => {
    // The bond's caster takes 2 with its ally and then 4 of its own, at 5 Hit
    // Points. spells.md:5880: "each time it takes damage, you take the same
    // amount of damage."
    const opened = started(
      caster(targetId, 20, "cleric", ["warding_bond"], {
        currentHp: 5,
        ...relentless(),
      }),
      caster(firstWizardId, 15, "wizard", ["burning_hands"]),
      caster(allyId, 10, "fighter", []),
    );
    const bonded = play(opened, cast(opened, "warding_bond"), {
      targetChoice: (hole) =>
        linkedDefenseResistanceDamageShareSpellTargetFill(
          hole,
          "warding_bond",
          targetId,
          allyId,
        ),
    }).session;
    const turn = endTurn(bonded).session;
    const burned = play(
      turn,
      cast(turn, "burning_hands"),
      {
        savingThrowOutcome: (hole) => {
          const fill = saves(hole, [
            { targetId: allyId, succeeded: false },
            { targetId, succeeded: false },
          ]);
          return {
            ...fill,
            value: {
              ...fill.value,
              area: {
                originAnchorId: firstWizardId,
                affectedTargetIds: [allyId, targetId],
              },
            },
          };
        },
        rolledDice: (hole) => dice(hole, [1, 1, 2]),
        attackDamageDisposition: endures,
      },
      { restore },
    );

    expect(askedOf(burned, "attackDamageDisposition")).toHaveLength(1);
    expect(hp(burned.session, targetId)).toBe(1);
  },
);

const throughSpikes = (
  moverId: CombatantId,
  session: BattleRuntimeSession,
  feet: number,
  restore: boolean,
) => {
  const spike = [...session.state.combatants.values()]
    .flatMap(({ activeEffects }) => activeEffects)
    .find((effect) => effect.kind === "areaMovementDistanceDamage");
  const move = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "move" &&
      subject.actorId === moverId,
  );
  if (spike?.kind !== "areaMovementDistanceDamage" || move === undefined)
    throw new Error("Expected the spikes and a move.");
  return play(
    session,
    move.subject,
    {
      movement: (hole) =>
        movementFill(hole, {
          path: testMovementPath({
            distanceFeet: feet,
            difficultTerrain: "areaDifficultTerrain",
          }),
          provokedOpportunityAttacks: [],
          areaDifficultTerrain: movementHazardTerrainAsAsked(hole, {
            areaId: spike.areaId,
            damageDistanceFeet: feet,
          }),
        }),
      // Each die shows 2, however many the battle asks for at once.
      rolledDice: (hole) => {
        if (!("areaMovementDistanceDamage" in hole))
          throw new Error("Expected the spikes' dice.");
        const count = hole.areaMovementDistanceDamage?.damage.expr.dice ?? 0;
        return dice(
          hole,
          Array.from({ length: count }, () => 2),
        );
      },
      concentrationSavingThrow: loses,
    },
    { restore },
  ).session;
};

const spiked = (druid: Partial<Seed>, other: Partial<Seed>) => {
  const opened = started(
    caster(allyId, 20, "druid", ["spike_growth"], druid),
    caster(targetId, 10, "wizard", [], other),
  );
  return play(opened, cast(opened, "spike_growth"), {
    spellAreaChoice: (hole) => spikeGrowthAreaFill(hole),
  }).session;
};

describe.each(MODES)("Spike Growth every 5 feet, %s", (_mode, restore) => {
  // spells.md:5145: "it takes 2d4 Piercing damage for every 5 feet it travels."
  // procedures.md:135: 15 feet through the spikes gives three increments of 2d4.
  test("a creature that drops after 5 feet stops there, dying and not dead", () => {
    const session = endTurn(spiked({}, { currentHp: 3, maxHp: 8 })).session;
    const mover = requireCombatant(
      throughSpikes(targetId, session, 15, restore).state,
      targetId,
    );

    expect(Number(mover.hp)).toBe(0);
    expect(mover.zeroHpLifecycle).toMatchObject({
      deathSaves: { tag: "dying" },
    });
  });

  test("a druid that loses its spikes after 5 feet walks on unhurt", () => {
    // rules-glossary.md:453: "If the effect's creator loses Concentration, the
    // effect ends."
    const session = spiked({}, {});
    expect(hp(throughSpikes(allyId, session, 15, restore), allyId)).toBe(36);
  });
});

// rules-glossary.md:455: "You lose Concentration on an effect the moment you
// start casting a spell that requires Concentration".
describe.each(MODES)(
  "casting a second Concentration spell, %s",
  (_mode, restore) => {
    const banedBy = (
      banerId: CombatantId,
      spellId: "hideous_laughter" | "hold_person",
    ) => {
      const opened = started(
        caster(firstWizardId, 20, "bard", ["bane", spellId]),
        caster(secondWizardId, 15, "bard", ["bane"]),
        caster(targetId, 10, "fighter", []),
      );
      const before =
        banerId === firstWizardId ? opened : endTurn(opened).session;
      const baned = play(before, cast(before, "bane"), {
        spellTargetList: (hole) =>
          spellTargetListFill(hole, banerId, "bane", [targetId]),
        savingThrowOutcome: failsSave(targetId),
      }).session;
      const turn = nextTurnOf(baned, firstWizardId);
      return play(
        turn,
        cast(turn, spellId),
        {
          spellTargetList: (hole) =>
            spellTargetListFill(hole, firstWizardId, spellId, [targetId]),
          savingThrowOutcome: failsSave(targetId),
        },
        { restore },
      );
    };
    const penalties = (played: ReturnType<typeof play>) =>
      askedOf(played, "savingThrowOutcome").flatMap(({ targetBonuses }) => [
        ...(targetBonuses ?? []),
      ]);

    test.each(["hideous_laughter", "hold_person"] as const)(
      "the save against %s takes no 1d4 from the caster's ended Bane",
      (spellId) => {
        expect(penalties(banedBy(firstWizardId, spellId))).toEqual([]);
      },
    );

    test("control: another caster's Bane still takes its 1d4", () => {
      expect(penalties(banedBy(secondWizardId, "hold_person"))).toHaveLength(1);
    });

    const clericStrikes = (
      held: "bless" | "hold_person",
      spellId: "spiritual_weapon" | "guiding_bolt",
    ) => {
      const opened = started(
        caster(firstWizardId, 20, "cleric", [held, spellId]),
        caster(targetId, 10, "fighter", []),
      );
      const holding = play(opened, cast(opened, held), {
        spellTargetList: (hole) =>
          spellTargetListFill(hole, firstWizardId, held, [
            held === "bless" ? firstWizardId : targetId,
          ]),
        savingThrowOutcome: failsSave(targetId),
      }).session;
      const passed = endTurn(holding).session;
      const turn = endTurn(passed, {
        savingThrowOutcome: failsSave(targetId),
      }).session;
      const struck = play(
        turn,
        cast(turn, spellId),
        {
          spatialMeleeSpellAttackProxyPosition: (hole) =>
            spatialMeleeSpellAttackProxyPositionFill({ hole }),
          targetChoice: (hole) =>
            spellId === "spiritual_weapon"
              ? spatialMeleeSpellAttackProxyTargetFill(
                  hole,
                  spellId,
                  firstWizardId,
                  targetId,
                )
              : targetFill(hole, targetId),
          attackRoll: (hole) => attack(hole, 2),
        },
        { restore },
      );
      const [roll] = askedOf(struck, "attackRoll");
      if (roll === undefined) throw new Error("Expected an attack roll.");
      return roll;
    };

    test("Spiritual Weapon's first attack adds no 1d4 from the caster's ended Bless", () => {
      expect(
        clericStrikes("bless", "spiritual_weapon").d20RollModifiers ?? [],
      ).toEqual([]);
    });

    test("control: Guiding Bolt keeps the Bless and its 1d4", () => {
      expect(
        clericStrikes("bless", "guiding_bolt").d20RollModifiers,
      ).toHaveLength(1);
    });

    test("Spiritual Weapon's first attack has no Advantage from the ended Hold Person", () => {
      expect(
        clericStrikes("hold_person", "spiritual_weapon").rollMode ?? "normal",
      ).toBe("normal");
    });

    test("control: Vampiric Touch has no Advantage from the caster's ended Invisibility", () => {
      const level5: Partial<Seed> = {
        classLevels: [{ className: "wizard", level: 5 }],
        spellcasting: wizardSpellcasting({
          cantrips: [],
          preparedSpells: ["invisibility", "vampiric_touch"].map(spellRecord),
          spellSlots: [
            { spellLevel: 2, count: 2 },
            { spellLevel: 3, count: 1 },
          ],
        }),
      };
      const opened = started(
        caster(firstWizardId, 20, "wizard", [], level5),
        caster(targetId, 10, "fighter", []),
      );
      const invisible = play(opened, cast(opened, "invisibility"), {
        spellTargetList: (hole) =>
          spellTargetListFill(hole, firstWizardId, "invisibility", [
            firstWizardId,
          ]),
      }).session;
      const turn = nextTurnOf(invisible, firstWizardId);
      const touched = play(
        turn,
        cast(turn, "vampiric_touch"),
        {
          targetChoice: (hole) =>
            spellTargetFill(hole, "vampiric_touch", firstWizardId, targetId),
          attackRoll: (hole) => attack(hole, 2),
        },
        { restore },
      );
      expect(
        askedOf(touched, "attackRoll").map(
          ({ rollMode }) => rollMode ?? "normal",
        ),
      ).toEqual(["normal"]);
    });
  },
);

test("a Rebuke to the first beam ends Hex before the second beam", () => {
  // playing-the-game.md:697: "a Reaction takes place immediately after its
  // trigger". Same root as #1659: a sequence holds its damage events to its end.
  const slots = (spellLevel: 1 | 3) => [
    { slotPool: "pactMagic" as const, spellLevel, count: 2 },
  ];
  const opened = started(
    caster(firstWizardId, 20, "warlock", [], {
      classLevels: [{ className: "warlock", level: 5 }],
      spellcasting: wizardSpellcasting({
        className: "warlock",
        cantrips: [spellRecord("eldritch_blast")],
        preparedSpells: [spellRecord("hex")],
        spellSlots: slots(3),
      }),
    }),
    caster(targetId, 10, "warlock", [], {
      classLevels: [{ className: "warlock", level: 1 }],
      spellcasting: wizardSpellcasting({
        className: "warlock",
        cantrips: [],
        preparedSpells: [spellRecord("hellish_rebuke")],
        spellSlots: slots(1),
      }),
    }),
  );
  const hexed = play(opened, cast(opened, "hex"), {
    targetChoice: (hole) => targetFill(hole, targetId),
    abilityChoice: (hole) => ({
      kind: hole.kind,
      holeId: hole.holeId,
      value: "str",
    }),
  }).session;
  const blast = discoverBattleActs(hexed).find((candidate) => {
    const invocation = battleActSpellPresentation(candidate)?.invocation;
    return (
      invocation?.tag === "cantrip" && invocation.spellId === "eldritch_blast"
    );
  });
  if (blast === undefined) throw new Error("Expected Eldritch Blast.");
  let rebuked = false;
  const beamsWithHex: boolean[] = [];
  play(
    hexed,
    blast.subject,
    {
      targetChoice: (hole) => {
        const fill = targetFill(hole, targetId);
        return {
          ...fill,
          spatialFacts: [
            ...(fill.spatialFacts ?? []),
            ...damageSourceFactsAsAsked(hole, {
              nearSourceId: firstWizardId,
              reactorIds: [targetId],
              reactorSeesSource: true,
            }),
          ],
        };
      },
      attackRoll: (hole) => attack(hole, 15),
      savingThrowOutcome: failsSave(firstWizardId),
      concentrationSavingThrow: loses,
      rolledDice: (hole) => {
        if (rebuked) {
          rebuked = false;
          return dice(hole, [5, 5]);
        }
        const hex =
          "spellTargetDamageRiders" in hole &&
          (hole.spellTargetDamageRiders ?? []).length > 0;
        beamsWithHex.push(hex);
        return hex ? dice(hole, [1], [1]) : dice(hole, [1]);
      },
    },
    {
      onWindow: ({ choices }) => {
        const choice = choices.find(
          (candidate) =>
            candidate.kind === "nestedProcedure" &&
            candidate.subject.command === "castTriggeredReactionSpell",
        );
        if (
          choice?.kind !== "nestedProcedure" ||
          choice.subject.command !== "castTriggeredReactionSpell"
        )
          throw new Error("Expected Hellish Rebuke.");
        rebuked = true;
        return {
          kind: "resolve",
          responderId: targetId,
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: choice.subject.procedureRef,
            fills: [],
          },
        };
      },
    },
  );

  expect(beamsWithHex).toEqual([true, false]);
});
