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
  endTurn,
  hp,
  loses,
  play,
  saves,
  type Ask,
} from "./hunt-concentration-table.test-support.ts";
import { combatantId, type CombatantId } from "./identity.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  linkedDefenseResistanceDamageShareSpellTargetFill,
  movementHazardTerrainAsAsked,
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

describe("the end of a turn asks from the battle as it was before", () => {
  test.each([false, true])(
    "a save that ended Hideous Laughter leaves no second save to the acid (restore %s)",
    (restore) => {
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
    },
  );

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
    const ended = endTurn(endTurn(twice).session, {
      rolledDice: (hole) => dice(hole, [1, 1]),
      concentrationSavingThrow: loses,
    });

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
    const ended = endTurn(twice, {
      rolledDice: (hole) => dice(hole, [2, 1]),
      attackDamageDisposition: endures,
    });

    expect(askedOf(ended, "attackDamageDisposition")).toHaveLength(1);
    expect(hp(ended.session, targetId)).toBe(1);
  });
});

test("an area's own damage after the shared part offers Relentless Endurance", () => {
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
  const burned = play(turn, cast(turn, "burning_hands"), {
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
  });

  expect(askedOf(burned, "attackDamageDisposition")).toHaveLength(1);
  expect(hp(burned.session, targetId)).toBe(1);
});

const throughSpikes = (
  moverId: CombatantId,
  session: BattleRuntimeSession,
  feet: number,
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
  return play(session, move.subject, {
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
  }).session;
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

describe("Spike Growth deals its damage for every 5 feet", () => {
  // spells.md:5145: "it takes 2d4 Piercing damage for every 5 feet it travels."
  // procedures.md:135: 15 feet through the spikes gives three increments of 2d4.
  test("a creature that drops after 5 feet stops there, dying and not dead", () => {
    const session = endTurn(spiked({}, { currentHp: 3, maxHp: 8 })).session;
    const mover = requireCombatant(
      throughSpikes(targetId, session, 15).state,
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
    expect(hp(throughSpikes(allyId, session, 15), allyId)).toBe(36);
  });
});
