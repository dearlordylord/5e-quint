// .references/srd-5.2.1/rules-glossary.md:1208, Ready: "When you Ready a spell,
// you cast it as normal (expending any resources used to cast it) but hold its
// energy, which you release with your Reaction when the trigger occurs."
// rules-glossary.md, Reaction: "Once you take a Reaction, you can't take another
// one until the start of your next turn."
// So a release spends its caster's Reaction once, whether a Reaction window or
// the table starts it, and its own hit never offers the same spell again. What
// another creature does in that window changes nothing of a roll that is made,
// and the release goes on (ASSUMPTIONS.md A190).
import { classLevel, DieRollResult } from "@dnd/shared/types";
import { describe, expect, it } from "vitest";
import { battleTable } from "./battle-table.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackRollFill,
  battleProcedureExecutionRefForSpellHoleForTest,
  battleFrontierInterruptDecisionForState,
  cuttingWordsAttackOnlyUnit,
  cuttingWordsResource,
  damageRollFillWithGroups,
  endTurn,
  movementFill,
  characterBattleFeatureInitForTest,
  reactionModifierChoice,
  supportedBattleUnitRef,
  triggeredUseDecisionFill,
  requireResolved,
  resolveReadySpellForTest,
  withBardicInspirationDie,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  combatantId,
  discoverBattleActs,
  type BattleFill,
  type BattleHole,
  type BattleInterruptDecision,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import { spellLeapTargetFact } from "./spell-leap-target.test-support.ts";
import { spellTargetListFillForTest } from "./spell-target-list.test-support.ts";
import { senseFeature } from "./conjure-woodland-beings-caster-sight.test-support.ts";
import { SENSE_RANGE_FEET } from "./weapon-attack-routes.test-support.ts";
import {
  castReactionSpell,
  castThroughReactions,
  nobodyReacts,
  reopenedCast,
} from "./spell-cast-reactions.test-support.ts";
import {
  fighterRemarkableAthleteUnitId,
  mirrorImageUnitId,
  rayOfFrostUnitId,
  spellCasterId as casterId,
  spellTargetId as bystanderId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  catalogStatBlocks,
  polymorphBattle,
  polymorphed,
  untilTurnOf,
} from "./polymorph.test-support.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  endCasterTurnAndReadyTargetRayOfFrost,
  spellBattle,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  damageTypeChoiceFill,
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const strikerId = combatantId("striker");
const HIT_POINTS = 60;
/**
 * The dice of the spells with one attack roll at a time that can be readied. Acid
 * Arrow is left out: its release doesn't deal the half damage of a miss yet.
 */
const SPELLS = {
  chill_touch: { level: 0, dice: [2] },
  // Three different dice, so the orb doesn't leap.
  chromatic_orb: { level: 1, dice: [1, 2, 3] },
  fire_bolt: { level: 0, dice: [2] },
  guiding_bolt: { level: 1, dice: [2, 2, 2, 2] },
  poison_spray: { level: 0, dice: [2] },
  ray_of_frost: { level: 0, dice: [2] },
  ray_of_sickness: { level: 1, dice: [2, 2] },
  shocking_grasp: { level: 0, dice: [2] },
  starry_wisp: { level: 0, dice: [2] },
} as const;
type Spell = keyof typeof SPELLS;
const SPELL_IDS = Object.keys(SPELLS) as readonly Spell[];
const sum = (dice: readonly number[]) => dice.reduce((a, b) => a + b, 0);
const damageOf = (spell: Spell) => sum(SPELLS[spell].dice);

const cuttingWords = cuttingWordsAttackOnlyUnit();

type BattleWith = {
  readonly casterHp?: number;
  readonly casterMaxHp?: number;
  readonly strikerHp?: number;
  /** The striker has cast Mirror Image. */
  readonly duplicates?: true;
  /** The spells that the caster has prepared beside the one it holds. */
  readonly prepared?: readonly string[];
  /** A Critical Hit lets the caster move (Remarkable Athlete). */
  readonly athlete?: true;
  readonly blinded?: true;
  /** The caster has Truesight. */
  readonly truesight?: true;
  /**
   * The caster has warded the striker with Sanctuary, and holds a Bardic
   * Inspiration die.
   */
  readonly ward?: true;
};

/**
 * The striker's turn. The caster holds the spell, and the bystander a Guiding
 * Bolt, each for an attack's hit. The striker can cast Shield, and the
 * bystander can use Cutting Words.
 */
function heldBattle(spell: Spell, has: BattleWith): BattleRuntimeSession {
  const { level } = SPELLS[spell];
  const session = spellBattle({
    cantrips: level === 0 ? [spellRecord(spell)] : [],
    preparedSpells: [
      spellRecord("sanctuary"),
      ...(level === 0 ? [] : [spellRecord(spell)]),
      ...(has.prepared ?? []).map((id) => spellRecord(id)),
    ],
    ...(has.blinded ? { casterConditions: ["blinded"] as const } : {}),
    ...(has.athlete ? athlete() : {}),
    ...(has.truesight
      ? {
          casterUnitRefs: [
            {
              unit: senseFeature("truesight", SENSE_RANGE_FEET),
              supportProfiles: [],
            },
          ],
        }
      : {}),
    spellSlots: [
      { spellLevel: 1, count: 1 },
      { spellLevel: 2, count: 1 },
    ],
    casterHp: has.casterHp ?? HIT_POINTS,
    casterMaxHp: has.casterMaxHp ?? HIT_POINTS,
    targetHp: HIT_POINTS,
    targetMaxHp: HIT_POINTS,
    targetSpellcasting: wizardSpellcasting({
      cantrips: [],
      preparedSpells: [spellRecord("guiding_bolt")],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    }),
    targetClassLevels: [
      { className: "bard", level: 3 },
      { className: "wizard", level: 1 },
    ],
    targetResources: [cuttingWordsResource({ unit: cuttingWords })],
    targetUnitRefs: [
      {
        unit: cuttingWords,
        supportProfiles: ["reactionRollOrDamageReduction"],
      },
    ],
    extraTargetIds: [strikerId],
    extraTargetHp: has.strikerHp ?? HIT_POINTS,
    extraTargetMaxHp: HIT_POINTS,
    extraTargetSpellcasting: wizardSpellcasting({
      cantrips: [spellRecord(rayOfFrostUnitId)],
      preparedSpells: [spellRecord("shield"), spellRecord(mirrorImageUnitId)],
      spellSlots: [
        { spellLevel: 1, count: 1 },
        { spellLevel: 2, count: 1 },
      ],
    }),
  });
  const passes = (
    { state, ...rest }: BattleRuntimeSession,
    actorId: CombatantId,
  ): BattleRuntimeSession =>
    battleRuntimeSessionForTest({
      ...rest,
      state: requireResolved(endTurn({ state, actorId })).state,
    });
  const holds = (
    held: BattleRuntimeSession,
    actorId: CombatantId,
    spellId: Spell,
  ): BattleRuntimeSession => {
    const { subject } = spellAct({ session: held, spellId });
    const { state } = requireResolved(
      resolveReadySpellForTest({
        state: held.state,
        actorId,
        procedureRef: subject.procedureRef,
        trigger: "attackHit",
      }),
    );
    return passes(battleRuntimeSessionForTest({ ...held, state }), actorId);
  };
  const casterTurn = has.duplicates ? withDuplicates(session, passes) : session;
  return holds(
    holds(has.ward ? withWard(casterTurn) : casterTurn, casterId, spell),
    bystanderId,
    "guiding_bolt",
  );
}

/** The caster as a Champion too. */
function athlete() {
  const unit = unitLibrary.requireUnit(fighterRemarkableAthleteUnitId);
  return {
    casterSpellcastingSourceClassName: "wizard",
    casterClassLevels: [
      { className: "fighter", level: classLevel(3) },
      { className: "wizard", level: classLevel(1) },
    ],
    casterUnitRefs: [supportedBattleUnitRef(unit)],
    casterUnitFeatures: [
      characterBattleFeatureInitForTest(unit, [
        { className: "fighter", level: classLevel(3) },
      ]),
    ],
  } as const satisfies Partial<Parameters<typeof spellBattle>[0]>;
}

/** The striker casts Mirror Image on its turn, and a round begins again. */
function withDuplicates(
  session: BattleRuntimeSession,
  passes: (
    session: BattleRuntimeSession,
    actorId: CombatantId,
  ) => BattleRuntimeSession,
): BattleRuntimeSession {
  const turn = passes(passes(session, casterId), bystanderId);
  const table = battleTable(turn);
  table.finish(spellAct({ session: turn, spellId: mirrorImageUnitId }).subject);
  return passes(
    battleRuntimeSessionForTest({ ...turn, state: table.state() }),
    strikerId,
  );
}

/** The caster wards the striker, and is given a Bardic Inspiration die. */
function withWard(session: BattleRuntimeSession): BattleRuntimeSession {
  const { subject, initialHoles } = bonusSpellAct({
    session,
    spellId: "sanctuary",
  });
  const table = battleTable(session);
  table.finish(
    subject,
    spellTargetListFillForTest(
      requireHole(initialHoles, "spellTargetList"),
      casterId,
      strikerId,
    ),
  );
  return battleRuntimeSessionForTest({
    ...session,
    state: withBardicInspirationDie(table.state(), casterId),
  });
}

const reactionIsLeft = (state: BattleState, id: CombatantId) =>
  state.combatants.get(id)?.reactionAvailable;

const releaseOf = (state: BattleState, id: CombatantId) =>
  battleFrontierInterruptDecisionForState(state)?.choices.flatMap((choice) =>
    choice.kind === "nestedProcedure" &&
    choice.subject.command === "releaseReadiedSpell" &&
    choice.subject.readiedSpellCasterId === id
      ? [choice.subject]
      : [],
  )[0];

const releases = (id: CombatantId, state: BattleState) => {
  const release = releaseOf(state, id);
  if (release === undefined) throw new Error("Expected a release.");
  return {
    kind: "resolve",
    responderId: id,
    choice: {
      kind: "releaseReadiedSpell",
      procedureRef: release.procedureRef,
      fills: [],
    },
  } as const satisfies BattleInterruptDecision;
};

const cutsWords = (state: BattleState): BattleInterruptDecision => {
  const choice = reactionModifierChoice(
    battleFrontierInterruptDecisionForState(state)?.choices ?? [],
    cuttingWords.id,
    "attackRollReduction",
  );
  return {
    kind: "resolve",
    responderId: bystanderId,
    choice: {
      kind: "reactionRollOrDamageReduction",
      procedureRef: choice.modifier.procedureRef,
      modifierKind: choice.modifier.kind,
      fills: choice.initialHoles.map((hole) =>
        damageRollFillWithGroups(hole, [[DieRollResult(6)]]),
      ),
    },
  };
};

/** What happens at the released spell's hit on the striker. */
type AtTheHit = {
  readonly name: string;
  readonly takes?: "Shield" | "Cutting Words" | "a release";
  /** Whom the bystander's Guiding Bolt strikes. */
  readonly boltAt?: CombatantId;
  readonly keepsConcentration?: boolean;
  readonly battle?: BattleWith;
  readonly misses?: true;
  /** What each d6 shows, at each roll for the duplicates of Mirror Image. */
  readonly duplicateDice?: readonly number[];
  /** The caster's attack rolls are natural 20s. */
  readonly critical?: true;
  /**
   * The orb strikes the first and then leaps to the second. The Reaction is to
   * the hit on the second.
   */
  readonly leaps?: readonly [CombatantId, CombatantId];
  /** Otherwise the battle is saved only while creatures decide on a Reaction. */
  readonly isSavedAtEachQuestion?: true;
};
const AT_THE_HIT: readonly AtTheHit[] = [
  { name: "nobody reacts" },
  { name: "Shield", takes: "Shield", misses: true },
  { name: "Cutting Words", takes: "Cutting Words", misses: true },
  {
    name: "a second release at the same target",
    takes: "a release",
    boltAt: strikerId,
  },
  {
    name: "a second release that drops the target",
    takes: "a release",
    boltAt: strikerId,
    battle: { strikerHp: 5 },
  },
  {
    name: "a second release at the caster, who keeps Concentration",
    takes: "a release",
    boltAt: casterId,
  },
  {
    name: "a second release at the caster, who loses Concentration",
    takes: "a release",
    boltAt: casterId,
    keepsConcentration: false,
  },
  {
    name: "a second release that drops the caster",
    takes: "a release",
    boltAt: casterId,
    battle: { casterHp: 5 },
  },
];

const dieRolls = (dice: readonly number[]) => dice.map(DieRollResult);

/** The save against the ward fails until the Bardic Inspiration die is added. */
const wardSaveFill = (
  hole: Extract<BattleHole, { kind: "targetingSaveInterdictionOutcome" }>,
): BattleFill => ({
  kind: hole.kind,
  holeId: hole.holeId,
  value: {
    succeeded: false,
    d20TestRoll: { tag: "single", naturalD20: DieRollResult(4) },
    ...(hole.bardicInspirationDice === undefined
      ? {}
      : {
          d20TestAddedDice: [
            {
              kind: "addDie",
              effectKind: "bardic_inspiration_die",
              dieRoll: DieRollResult(6),
              succeeded: true,
            },
          ] as const,
        }),
  },
});

/** The orb's target, and the one it leaps to from there. */
function orbTargetFill(
  hole: Extract<BattleHole, { kind: "targetChoice" }>,
  [first, second]: readonly [CombatantId, CombatantId],
): BattleFill {
  const leap = hole.spellLeapTargetSpatialFactRequest;
  if (leap === undefined)
    return spellTargetFill(hole, "chromatic_orb", casterId, first);
  const fill = spellTargetFill(hole, "chromatic_orb", casterId, second);
  return {
    ...fill,
    spatialFacts: [
      ...(fill.spatialFacts ?? []),
      spellLeapTargetFact(
        leap,
        second,
        battleProcedureExecutionRefForSpellHoleForTest(hole),
      ),
    ],
  };
}

/** Ice Knife's burst around the striker, who alone is in it and fails. */
const burstSaveFill = (
  hole: Extract<BattleHole, { kind: "savingThrowOutcome" }>,
): BattleFill => {
  const fill = savingThrowOutcomeFill(hole, [
    { targetId: strikerId, succeeded: false },
  ]);
  return {
    ...fill,
    value: {
      ...fill.value,
      area: { originAnchorId: strikerId, affectedTargetIds: [strikerId] },
    },
  };
};

/** The answers of the table, for whoever's spell asks. */
const answersFor =
  (
    spell: Spell,
    {
      boltAt = strikerId,
      keepsConcentration = true,
      duplicateDice = [],
      critical,
      leaps,
    }: AtTheHit,
    duplicateDiceLeft = [...duplicateDice],
  ) =>
  (hole: BattleHole): BattleFill => {
    if (hole.kind === "targetChoice") {
      const by = hole.spellTargetSpatialFactRequest?.casterId ?? strikerId;
      if (by === casterId && leaps !== undefined)
        return orbTargetFill(hole, leaps);
      const at =
        by === casterId ? strikerId : by === bystanderId ? boltAt : bystanderId;
      return spellTargetFill(hole, spell, by, at);
    }
    if (hole.kind === "attackRoll")
      return attackRollFill(hole, {
        ...(critical
          ? { total: 23, naturalD20: 20 }
          : { total: 12, naturalD20: 9 }),
        rollMode: hole.rollMode ?? "normal",
      });
    if (hole.kind === "triggeredUseDecision")
      return triggeredUseDecisionFill(hole, "use");
    if (hole.kind === "movement")
      return movementFill(hole, {
        distanceFeet: 5,
        provokedOpportunityAttacks: [],
      });
    if (hole.kind === "savingThrowOutcome") return burstSaveFill(hole);
    if (hole.kind === "targetingSaveInterdictionOutcome")
      return wardSaveFill(hole);
    if (hole.kind === "damageTypeChoice")
      return damageTypeChoiceFill(hole, "fire");
    if (hole.kind === "rolledDice") {
      const count = Number(/(\d+)d/.exec(hole.label)?.[1]);
      const die =
        "duplicateHitInterceptionRoll" in hole
          ? (duplicateDiceLeft.shift() ?? 1)
          : 2;
      return damageRollFillWithGroups(hole, [
        dieRolls(
          hole.label.includes("3d8") && leaps === undefined
            ? SPELLS.chromatic_orb.dice
            : Array.from({ length: count }, () => die),
        ),
      ]);
    }
    if (hole.kind === "concentrationSavingThrow")
      return {
        kind: hole.kind,
        holeId: hole.holeId,
        value: {
          succeeded: keepsConcentration,
          d20TestRoll: {
            tag: "single",
            naturalD20: DieRollResult(keepsConcentration ? 18 : 2),
          },
        },
      };
    if (hole.kind === "attackDamageDisposition")
      return {
        kind: hole.kind,
        holeId: hole.holeId,
        value: { kind: "ordinaryDamage" },
      };
    throw new Error(`Nobody answers ${hole.kind}.`);
  };

/** The two ways to start a release: from a hit's window, and as an act. */
const WAYS = ["a hit's Reaction window", "the table's act"] as const;

const releaseAct = (session: BattleRuntimeSession): BattleSubject | undefined =>
  discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "releaseReadiedSpell" &&
      subject.readiedSpellCasterId === casterId,
  )?.subject;

/** Saves the battle and opens it again while creatures decide on a Reaction. */
const reopenedInWindow: typeof reopenedCast = (pending) =>
  battleFrontierInterruptDecisionForState(pending.session.state) === null
    ? pending
    : reopenedCast(pending);

const hitTargetOf = ({ interruptStack }: BattleState) => {
  const top = interruptStack.at(-1);
  return top?.kind === "interruptCheckpoint" &&
    top.frame.trigger === "attackHit"
    ? top.frame.targetId
    : undefined;
};

function played(way: (typeof WAYS)[number], spell: Spell, event: AtTheHit) {
  const session = heldBattle(spell, event.battle ?? {});
  const subject =
    way === "the table's act"
      ? releaseAct(session)
      : spellAct({ session, spellId: rayOfFrostUnitId }).subject;
  if (subject === undefined) throw new Error("Expected the release's act.");
  let isReleased = way === "the table's act";
  let offeredAgain = false;
  let windowsAtTheLeap = 0;
  const asked: BattleHole["kind"][] = [];
  const answer = answersFor(spell, event);
  const decide = (
    responderId: CombatantId,
    state: BattleState,
  ): BattleInterruptDecision => {
    if (!isReleased) {
      if (releaseOf(state, casterId) === undefined)
        return nobodyReacts(responderId);
      isReleased = true;
      return releases(casterId, state);
    }
    offeredAgain ||= releaseOf(state, casterId) !== undefined;
    const second = event.leaps?.[1];
    if (second !== undefined) {
      if (hitTargetOf(state) !== second) return nobodyReacts(responderId);
      windowsAtTheLeap++;
    }
    if (event.takes === "Shield" && responderId === strikerId)
      return castReactionSpell(responderId, state);
    if (responderId !== bystanderId) return nobodyReacts(responderId);
    if (event.takes === "Cutting Words") return cutsWords(state);
    return event.takes === "a release" &&
      releaseOf(state, bystanderId) !== undefined
      ? releases(bystanderId, state)
      : nobodyReacts(responderId);
  };
  const { outcome, state } = castThroughReactions({
    session,
    subject,
    answer: (hole) => {
      asked.push(hole.kind);
      return answer(hole);
    },
    decide,
    reopen: event.isSavedAtEachQuestion ? reopenedCast : reopenedInWindow,
  });
  return { session, outcome, state, offeredAgain, windowsAtTheLeap, asked };
}

const lost = (before: BattleState, after: BattleState, id: CombatantId) =>
  Number(before.combatants.get(id)?.hp) - Number(after.combatants.get(id)?.hp);

function expectReleaseEnds(
  way: (typeof WAYS)[number],
  spell: Spell,
  event: AtTheHit,
) {
  const { session, outcome, state, offeredAgain, ...rest } = played(
    way,
    spell,
    event,
  );
  expect(outcome).toBe("settled");
  expect(offeredAgain).toBe(false);
  expect(state.interruptStack).toEqual([]);
  expect(state.readiedSpells.has(casterId)).toBe(false);
  expect(state.combatants.get(casterId)?.concentration).toBeNull();
  expect(reactionIsLeft(state, casterId)).toBe(false);
  return {
    state,
    ...rest,
    damage: lost(session.state, state, strikerId),
  };
}

describe.each(WAYS)("a spell released by %s", (way) => {
  describe.each(["fire_bolt", "chromatic_orb"] as const)("%s", (spell) => {
    it.each(AT_THE_HIT)("goes on to its end at its hit: $name", (event) => {
      const { state, damage } = expectReleaseEnds(way, spell, event);
      if (event.battle?.strikerHp !== undefined) return;
      const boltDamage =
        event.boltAt === strikerId ? damageOf("guiding_bolt") : 0;
      expect(damage).toBe((event.misses ? 0 : damageOf(spell)) + boltDamage);
      expect(endTurn({ state, actorId: strikerId }).tag).not.toBe("invalid");
    });
  });
});

describe("each other spell with one attack roll that can be readied", () => {
  it.each(
    SPELL_IDS.filter((id) => id !== "fire_bolt" && id !== "chromatic_orb"),
  )("%s goes on after its caster drops at its hit", (spell) => {
    const { damage } = expectReleaseEnds("the table's act", spell, {
      name: "a second release that drops the caster",
      takes: "a release",
      boltAt: casterId,
      battle: { casterHp: 5 },
    });
    expect(damage).toBe(damageOf(spell));
  });
});

// spells.md:979, Chromatic Orb: "the orb leaps to a different target of your choice
// within 30 feet of the target. Make an attack roll against the new target".
describe.each(WAYS)("the leap of an orb released by %s", (way) => {
  it.each([
    { name: "nobody reacts" },
    { name: "Shield", takes: "Shield", misses: true },
    { name: "Cutting Words", takes: "Cutting Words", misses: true },
    {
      name: "a second release at the caster, who loses Concentration",
      takes: "a release",
      boltAt: casterId,
      keepsConcentration: false,
    },
    {
      name: "a second release that drops the caster",
      takes: "a release",
      boltAt: casterId,
      battle: { casterHp: 5 },
    },
  ] as const satisfies readonly AtTheHit[])(
    "offers the Reactions to its hit, and goes on: $name",
    (event) => {
      const { damage, windowsAtTheLeap } = expectReleaseEnds(
        way,
        "chromatic_orb",
        { ...event, leaps: [bystanderId, strikerId] },
      );
      expect(windowsAtTheLeap).toBeGreaterThan(0);
      expect(damage).toBe("misses" in event ? 0 : 3 * 2);
    },
  );
});

// An orb can strike its own caster first. It leaps although the caster lost its
// Concentration, dropped or died, and that Concentration stays lost
// (ASSUMPTIONS.md A190, A230).
describe.each(WAYS)("an orb at its own caster, released by %s", (way) => {
  const casters = [
    { name: "keeps Concentration" },
    { name: "loses Concentration", keepsConcentration: false },
    { name: "drops to 0 Hit Points", battle: { casterHp: 5 } },
    { name: "dies", battle: { casterHp: 1, casterMaxHp: 5 } },
  ] as const satisfies readonly AtTheHit[];
  const reactions = [
    { at: "nobody reacts to the leap" },
    { at: "Shield stops the leap", takes: "Shield" },
  ] as const;
  it.each(
    casters.flatMap((struck) =>
      reactions.map(({ at, ...reaction }) => ({ at, ...struck, ...reaction })),
    ),
  )("leaps on when the caster $name, and $at", (event) => {
    const { damage, windowsAtTheLeap } = expectReleaseEnds(
      way,
      "chromatic_orb",
      {
        ...event,
        leaps: [casterId, strikerId],
        isSavedAtEachQuestion: true,
      },
    );
    expect(windowsAtTheLeap).toBeGreaterThan(0);
    expect(damage).toBe("takes" in event ? 0 : 3 * 2);
  });
});

// spells.md:4709, Sanctuary: "any creature who targets the warded creature with
// an attack roll or a damaging spell must succeed on a Wisdom saving throw".
// classes.md:858: "A Bardic Inspiration die is expended when it's rolled."
describe("the die that beat the target's ward before the release's hit", () => {
  it.each([
    { name: "Shield is taken", takes: "Shield", misses: true },
    { name: "Cutting Words is taken", takes: "Cutting Words", misses: true },
    { name: "nobody reacts" },
  ] as const satisfies readonly AtTheHit[])(
    "stays spent, and the save stands, when $name",
    (event) => {
      const { state, damage } = expectReleaseEnds(
        "the table's act",
        "fire_bolt",
        {
          ...event,
          battle: { ward: true },
        },
      );
      expect(damage).toBe("misses" in event ? 0 : damageOf("fire_bolt"));
      expect(
        state.combatants
          .get(casterId)
          ?.activeEffects.some(({ kind }) => kind === "bardicInspirationDie"),
      ).toBe(false);
    },
  );
});

const duplicatesLeft = (state: BattleState) =>
  state.combatants
    .get(strikerId)
    ?.activeEffects.flatMap((effect) =>
      effect.kind === "duplicateHitInterception"
        ? [effect.remainingDuplicates]
        : [],
    );

// spells.md:3915, Mirror Image: "Each time a creature hits you with an attack
// roll during the spell's duration, roll a d6 for each of your remaining
// duplicates. If any of the d6s rolls a 3 or higher, one of the duplicates is hit
// instead of you, and the duplicate is destroyed."
describe.each(WAYS)(
  "Mirror Image at the hit of a spell released by %s",
  (way) => {
    it.each([
      {
        name: "a duplicate takes the hit",
        duplicateDice: [6],
        left: 2,
        damage: 0,
      },
      {
        name: "no duplicate does",
        duplicateDice: [1],
        left: 3,
        damage: damageOf("fire_bolt"),
      },
      {
        name: "no duplicate does, and Shield is cast",
        duplicateDice: [1],
        takes: "Shield",
        left: 3,
        damage: 0,
      },
      {
        name: "no duplicate does, and then a second spell hits one",
        duplicateDice: [1, 6],
        takes: "a release",
        boltAt: strikerId,
        left: 2,
        damage: damageOf("fire_bolt"),
      },
    ] as const)("$name", ({ left, damage: expected, ...event }) => {
      const { state, damage } = expectReleaseEnds(way, "fire_bolt", {
        ...event,
        battle: { duplicates: true },
      });
      expect(damage).toBe(expected);
      expect(duplicatesLeft(state)).toEqual([left]);
    });
  },
);

const withDuplicatesLeft = (state: BattleState, left: 1 | 3): BattleState => {
  const striker = state.combatants.get(strikerId);
  if (striker === undefined) throw new Error("Expected the striker.");
  return {
    ...state,
    combatants: new Map(state.combatants).set(strikerId, {
      ...striker,
      activeEffects: striker.activeEffects.map((effect) =>
        effect.kind === "duplicateHitInterception"
          ? { ...effect, remainingDuplicates: left }
          : effect,
      ),
    }),
  };
};

/** What the spells deal to the striker that they hit with every attack. */
const OWN_TURN_DAMAGE = {
  fire_bolt: 2,
  // Three different dice, so the orb doesn't leap.
  chromatic_orb: 1 + 2 + 3,
  scorching_ray: 3 * (2 + 2),
  // The knife, and then its burst.
  ice_knife: 2 + (2 + 2),
} as const;

describe.each(
  Object.keys(OWN_TURN_DAMAGE) as readonly (keyof typeof OWN_TURN_DAMAGE)[],
)("Mirror Image at the hit of %s on its caster's own turn", (spellId) => {
  it.each([
    { duplicates: 3, left: [2] },
    { duplicates: 1, left: [] },
  ] as const)(
    "goes on after a second spell hits one of $duplicates in its window",
    ({ duplicates, left }) => {
      const held = heldBattle("fire_bolt", {
        duplicates: true,
        prepared: Object.keys(OWN_TURN_DAMAGE).filter(
          (id) => id !== "fire_bolt",
        ),
      });
      const session = battleRuntimeSessionForTest({
        ...held,
        state: withDuplicatesLeft(
          requireResolved(endTurn({ state: held.state, actorId: strikerId }))
            .state,
          duplicates,
        ),
      });
      const { outcome, state } = castThroughReactions({
        session,
        subject: spellAct({ session, spellId }).subject,
        answer: answersFor("fire_bolt", {
          name: "a second release",
          duplicateDice: [1, 6],
        }),
        decide: (responderId, battle) =>
          releaseOf(battle, bystanderId) === undefined
            ? nobodyReacts(responderId)
            : releases(bystanderId, battle),
        reopen: reopenedInWindow,
      });
      expect(outcome).toBe("settled");
      expect(lost(session.state, state, strikerId)).toBe(
        OWN_TURN_DAMAGE[spellId],
      );
      expect(duplicatesLeft(state)).toEqual(left);
    },
  );
});

// spells.md:3917, Mirror Image: "A creature is unaffected by this spell if it has
// the Blinded condition, Blindsight, or Truesight."
describe("who and what the duplicates of Mirror Image turn aside", () => {
  it.each([
    { who: "a Blinded caster", unaffected: { blinded: true } },
    { who: "a caster with Truesight", unaffected: { truesight: true } },
  ] as const)("is no released spell of $who", ({ unaffected }) => {
    const { state, damage } = expectReleaseEnds(
      "the table's act",
      "fire_bolt",
      {
        name: "nobody reacts",
        duplicateDice: [6],
        battle: { duplicates: true, ...unaffected },
      },
    );
    expect(damage).toBe(damageOf("fire_bolt"));
    expect(duplicatesLeft(state)).toEqual([3]);
  });

  it("leaves the battle as it was while the release still asks something", () => {
    const session = heldBattle("fire_bolt", {
      duplicates: true,
      athlete: true,
    });
    const subject = releaseAct(session);
    if (subject === undefined) throw new Error("Expected the release's act.");
    const table = battleTable(session);
    const answer = answersFor("fire_bolt", {
      name: "nobody reacts",
      duplicateDice: [6],
      critical: true,
    });
    const target = table.hole(table.answer(subject), "targetChoice");
    const roll = table.hole(
      table.answer(subject, answer(target)),
      "attackRoll",
    );
    const duplicates = table.hole(
      table.answer(subject, answer(roll)),
      "rolledDice",
    );
    table.hole(
      table.answer(subject, answer(duplicates)),
      "triggeredUseDecision",
    );
    expect(duplicatesLeft(table.state())).toEqual([3]);
  });

  // classes.md:4874, Remarkable Athlete: "immediately after you score a Critical
  // Hit, you can move up to half your Speed".
  it.each(WAYS)(
    "is a Critical Hit released by %s, whose attacker still moves",
    (way) => {
      const { state, damage, asked } = expectReleaseEnds(way, "fire_bolt", {
        name: "nobody reacts",
        duplicateDice: [6],
        critical: true,
        battle: { duplicates: true, athlete: true },
      });
      expect(asked.filter((kind) => kind === "movement")).toHaveLength(1);
      expect(damage).toBe(0);
      expect(duplicatesLeft(state)).toEqual([2]);
    },
  );
});

describe("the act that releases a readied spell", () => {
  it("needs its caster's Reaction", () => {
    const session = heldBattle("fire_bolt", {});
    const subject = releaseAct(session);
    if (subject === undefined) throw new Error("Expected the release's act.");
    const caster = session.state.combatants.get(casterId);
    if (caster === undefined) throw new Error("Expected the caster.");
    const spent = battleRuntimeSessionForTest({
      ...session,
      state: {
        ...session.state,
        combatants: new Map(session.state.combatants).set(casterId, {
          ...caster,
          reactionAvailable: false,
        }),
      },
    });
    expect(releaseAct(spent)).toBeUndefined();
    expect(battleTable(spent).tryAnswer(subject)).toMatchObject({
      tag: "invalid",
      resolution: { reason: "staleSubject" },
    });
  });
});

// spells.md:4165, Polymorph: "it can't speak or cast spells". Nor can a Beast
// release the spell that it readied before.
it("a creature that another turned into a Beast isn't offered its readied spell", () => {
  const session = polymorphBattle({
    cantrips: [spellRecord("fire_bolt")],
    preparedSpells: [],
    targetClassLevels: [{ className: "wizard", level: 5 }],
    targetSpellcasting: wizardSpellcasting({
      cantrips: [spellRecord(rayOfFrostUnitId)],
      preparedSpells: [],
    }),
    extraTargetIds: [strikerId],
    extraTargetSpellcasting: {
      ...wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord("polymorph")],
        spellSlots: [{ spellLevel: 4, count: 1 }],
      }),
      shapeShiftStatBlocks: catalogStatBlocks,
    },
  });
  const held = untilTurnOf(
    endCasterTurnAndReadyTargetRayOfFrost({
      session,
      casterId,
      trigger: "attackHit",
    }),
    strikerId,
  );
  const windowsAtHit = (battle: BattleRuntimeSession) => {
    const turn = untilTurnOf(battle, casterId);
    return castThroughReactions({
      session: turn,
      subject: spellAct({ session: turn, spellId: "fire_bolt" }).subject,
      answer: answersFor("fire_bolt", { name: "nobody reacts" }),
      decide: nobodyReacts,
    }).windows;
  };
  expect(windowsAtHit(held)).toEqual([bystanderId]);
  const beast = polymorphed(held, "stat_block_rat", bystanderId, strikerId);
  expect(beast.state.readiedSpells.has(bystanderId)).toBe(true);
  expect(windowsAtHit(beast)).toEqual([]);
});
