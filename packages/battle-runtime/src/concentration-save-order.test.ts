// rules-glossary.md:1297: "If two or more things happen at the same time on a
// turn, the person at the game table—player or GM—whose turn it is decides the
// order in which those things happen."
// rules-glossary.md:453: "If the effect's creator loses Concentration, the
// effect ends."
// spells.md:810: "Whenever a target makes an attack roll or a saving throw
// before the spell ends, the target adds 1d4 to the attack roll or save."
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import { damageRelationshipQuestionId } from "./battle-reducer/damage-relationship-question-id.ts";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { classLevel } from "@dnd/shared/types";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { describe, expect, it } from "vitest";

import {
  answered,
  askedHole,
  begun,
  commandAct,
  onlyHole,
  openedPlay,
  submitToBattle,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  attackDamageDispositionFill,
  battleProcedureExecutionRefForTest,
  characterBattleFeatureInitForTest,
  concentrationSavingThrowFill,
  supportedBattleUnitRef,
  testCharacterD20Statistics,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  combatantId,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
  type CombatantId,
} from "./index.ts";
import {
  blessUnitId,
  coneOfColdUnitId,
  hasteUnitId,
  orcRelentlessEnduranceUnitId,
  shieldOfFaithUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
  warlockDarkOnesBlessingUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  knownWillingSpellTargetFill,
  linkedDefenseResistanceDamageShareSpellTargetFill,
  maybeBonusSpellAct,
  maybeSpellAct,
  singleTargetSavingThrowOutcomeFill,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE } from "./unit-profile-admission.test-support.ts";
import { bestowCurseUnitId } from "./bestow-curse.test-support.ts";

const holyAuraUnitId = "holy_aura";
const wardingBondUnitId = "warding_bond";
const blessCaster = spellCasterId;
const blessed = spellTargetId;
const blaster = combatantId("cone-of-cold-blaster");

function offered(act: AvailableBattleAct | undefined): AvailableBattleAct {
  if (act === undefined) throw new Error("Expected the act to be offered.");
  return act;
}

const endTurn = (play: BattlePlay) =>
  begun(play, offered(commandAct(play, "endTurn")));

type SpellBattleInput = Parameters<typeof spellBattle>[0];

const third = combatantId("third-caster");
const SLOTS: NonNullable<SpellBattleInput["spellSlots"]> = [
  { spellLevel: 1, count: 1 },
  { spellLevel: 2, count: 1 },
  { spellLevel: 3, count: 1 },
  { spellLevel: 5, count: 1 },
  { spellLevel: 8, count: 1 },
];

/** Three casters, who act in this order, and then the one with Cone of Cold. */
function castersBattle(
  spells: {
    readonly first: readonly string[];
    readonly second: readonly string[];
  },
  more: SpellBattleInput = {},
): BattlePlay {
  const casting = (preparedIds: readonly string[]) =>
    wizardSpellcasting({
      cantrips: [],
      preparedSpells: preparedIds.map(spellRecord),
      spellSlots: SLOTS,
    });
  return openedPlay(
    spellBattle({
      preparedSpells: spells.first.map(spellRecord),
      spellSlots: SLOTS,
      casterHp: 60,
      casterMaxHp: 60,
      targetHp: 60,
      targetMaxHp: 60,
      targetSpellcasting: casting(spells.second),
      extraTargetIds: [third, blaster],
      extraTargetHp: 80,
      extraTargetMaxHp: 80,
      extraTargetSpellcasting: casting([shieldOfFaithUnitId, coneOfColdUnitId]),
      ...more,
    }),
  );
}

const casts = (play: BattlePlay, spellId: string, slotLevel?: 2 | 3 | 5 | 8) =>
  begun(
    play,
    offered(
      maybeSpellAct({
        session: play.session,
        spellId,
        ...(slotLevel === undefined ? {} : { slotLevel }),
      }),
    ),
  );

function blesses(
  play: BattlePlay,
  casterId: CombatantId,
  targetIds: readonly CombatantId[],
): BattlePlay {
  const blessing = casts(play, blessUnitId);
  return answered(
    blessing,
    spellTargetListFill(
      askedHole(blessing, "spellTargetList"),
      casterId,
      blessUnitId,
      targetIds,
    ),
  );
}

function shieldsItself(play: BattlePlay, casterId: CombatantId): BattlePlay {
  const shielding = begun(
    play,
    offered(
      maybeBonusSpellAct({
        session: play.session,
        spellId: shieldOfFaithUnitId,
      }),
    ),
  );
  return answered(
    shielding,
    spellTargetFill(
      askedHole(shielding, "targetChoice"),
      shieldOfFaithUnitId,
      casterId,
      casterId,
    ),
  );
}

/** Cone of Cold deals 16 damage to each, in this order. */
function coneOfCold(
  play: BattlePlay,
  order: readonly CombatantId[],
): BattlePlay {
  const coning = casts(play, coneOfColdUnitId, 5);
  const saved = answered(coning, {
    kind: "savingThrowOutcome",
    holeId: askedHole(coning, "savingThrowOutcome").holeId,
    value: {
      area: { originAnchorId: blaster, affectedTargetIds: order },
      outcomes: order.map((targetId) => ({
        targetId,
        succeeded: false,
        withoutRoll: true,
      })),
    },
  });
  return answered(
    saved,
    damageRollFillWithGroups(askedHole(saved, "rolledDice"), [
      Array.from({ length: 8 }, () => 2),
    ]),
  );
}

/**
 * The caster of Bless blesses itself and the other creature, and the other
 * concentrates on Shield of Faith. Then Cone of Cold catches both.
 */
function coneOfColdOnBoth(
  blessCasterHitPoints: number,
  order: readonly CombatantId[],
): BattlePlay {
  const opened = castersBattle(
    { first: [blessUnitId], second: [shieldOfFaithUnitId] },
    { casterHp: blessCasterHitPoints },
  );
  const afterBless = endTurn(
    blesses(opened, blessCaster, [blessCaster, blessed]),
  );
  return coneOfCold(
    endTurn(endTurn(shieldsItself(afterBless, blessed))),
    order,
  );
}

type ConcentrationHole = Extract<
  BattleHole,
  { readonly kind: "concentrationSavingThrow" }
>;

function concentrationSaves(play: BattlePlay): readonly ConcentrationHole[] {
  return (play.pending?.holes ?? []).map((hole) => {
    if (hole.kind !== "concentrationSavingThrow")
      throw new Error(`Expected only Concentration saves, got ${hole.kind}.`);
    return hole;
  });
}

const isBlessDie = (bonus: ConcentrationHole["targetBonuses"][number]) =>
  "delta" in bonus &&
  JSON.stringify(bonus.delta) ===
    JSON.stringify({ dice: 1, dieSize: 4, sign: "+" });

const asked = (play: BattlePlay) =>
  concentrationSaves(play).map(({ combatantId: saver, targetBonuses }) => ({
    saver,
    blessDie: targetBonuses.some(isBlessDie),
  }));

function saveOf(play: BattlePlay, saver: CombatantId): ConcentrationHole {
  const hole = concentrationSaves(play).find(
    ({ combatantId: id }) => id === saver,
  );
  if (hole === undefined) throw new Error(`Expected the save of ${saver}.`);
  return hole;
}

const save = (play: BattlePlay, saver: CombatantId, succeeded: boolean) =>
  answered(play, concentrationSavingThrowFill(saveOf(play, saver), succeeded));

const concentrates = (play: BattlePlay, id: CombatantId) =>
  requireCombatant(play.session.state, id).concentration !== null;

describe("Concentration saves that one damage asks of two creatures", () => {
  it("asks the save of the Bless caster first, and the next save has no d4 once Bless ends", () => {
    const struck = coneOfColdOnBoth(40, [blessCaster, blessed]);
    expect(asked(struck)).toEqual([{ saver: blessCaster, blessDie: true }]);

    const failed = save(struck, blessCaster, false);
    expect(asked(failed)).toEqual([{ saver: blessed, blessDie: false }]);

    const done = save(failed, blessed, true);
    expect(done.pending).toBeNull();
    expect(concentrates(done, blessCaster)).toBe(false);
    expect(concentrates(done, blessed)).toBe(true);
  });

  it("refuses an answer to the save that waits, and keeps asking the first", () => {
    const struck = coneOfColdOnBoth(40, [blessCaster, blessed]);
    const early = tryAnswer(struck, {
      kind: "concentrationSavingThrow",
      holeId: holeId(`battle:concentration:saving-throw:${blessed}`),
      value: { succeeded: true, withoutRoll: true },
    });
    expect(early).toMatchObject({
      tag: "refused",
      reason: "invalidFill",
      message:
        "No open question asks for this Concentration Saving Throw. Answer the current question.",
    });
    expect(asked(early.play)).toEqual([{ saver: blessCaster, blessDie: true }]);
  });

  it("keeps the d4 on the next save when the Bless caster keeps Concentration", () => {
    const struck = coneOfColdOnBoth(40, [blessCaster, blessed]);
    const kept = save(struck, blessCaster, true);
    expect(asked(kept)).toEqual([{ saver: blessed, blessDie: true }]);
    expect(save(kept, blessed, false).pending).toBeNull();
  });

  it("asks both saves at once, with the d4, when the blessed creature saves first", () => {
    const struck = coneOfColdOnBoth(40, [blessed, blessCaster]);
    expect(asked(struck)).toEqual([
      { saver: blessed, blessDie: true },
      { saver: blessCaster, blessDie: true },
    ]);
  });

  it("asks no save of a Bless caster that the damage drops to 0, and the other save has no d4", () => {
    for (const order of [
      [blessCaster, blessed],
      [blessed, blessCaster],
    ]) {
      const struck = coneOfColdOnBoth(10, order);
      expect(asked(struck)).toEqual([{ saver: blessed, blessDie: false }]);
      const done = save(struck, blessed, true);
      expect(done.pending).toBeNull();
      expect(concentrates(done, blessCaster)).toBe(false);
    }
  });
});

/** The first hastes the second, who blesses the third, who concentrates too. */
function hasteAndBless(hasteCasterHitPoints: number): BattlePlay {
  const hasting = casts(
    castersBattle(
      { first: [hasteUnitId], second: [blessUnitId] },
      { casterHp: hasteCasterHitPoints },
    ),
    hasteUnitId,
    3,
  );
  const afterHaste = answered(
    hasting,
    knownWillingSpellTargetFill(
      askedHole(hasting, "targetChoice"),
      hasteUnitId,
      spellCasterId,
      spellTargetId,
    ),
  );
  const afterBless = blesses(endTurn(afterHaste), spellTargetId, [third]);
  return coneOfCold(endTurn(shieldsItself(endTurn(afterBless), third)), [
    spellCasterId,
    spellTargetId,
    third,
  ]);
}

// spells.md:3083: "When the spell ends, the target is Incapacitated";
// rules-glossary.md:929: "Your Concentration is broken."
describe("a Concentration save after Haste ends", () => {
  it.each([
    ["fails its save", 60],
    ["drops to 0", 10],
  ])(
    "asks no save of the hasted Bless caster, and the next has no d4, once the caster of Haste %s",
    (_how, hitPoints) => {
      const struck = hasteAndBless(hitPoints);
      const ended =
        hitPoints === 60 ? save(struck, spellCasterId, false) : struck;
      if (hitPoints === 60)
        expect(asked(struck).map(({ saver }) => saver)).toEqual([
          spellCasterId,
        ]);
      expect(asked(ended)).toEqual([{ saver: third, blessDie: false }]);

      const done = save(ended, third, true);
      expect(done.pending).toBeNull();
      expect(concentrates(done, spellTargetId)).toBe(false);
      expect(concentrates(done, third)).toBe(true);
    },
  );

  it("asks the hasted Bless caster, and then the next with the d4, while Haste lasts", () => {
    const kept = save(hasteAndBless(60), spellCasterId, true);
    expect(asked(kept)).toEqual([{ saver: spellTargetId, blessDie: false }]);
    expect(asked(save(kept, spellTargetId, true))).toEqual([
      { saver: third, blessDie: true },
    ]);
  });
});

/**
 * The first wards the second with Warding Bond, and a round later blesses both
 * others, who then concentrate on Shield of Faith.
 */
function wardingBondAndBless(
  casterHitPoints: number,
  order: readonly CombatantId[],
  more: SpellBattleInput = {},
): BattlePlay {
  const warding = casts(
    castersBattle(
      {
        first: [blessUnitId, wardingBondUnitId],
        second: [shieldOfFaithUnitId],
      },
      { casterHp: casterHitPoints, ...more },
    ),
    wardingBondUnitId,
    2,
  );
  const warded = answered(
    warding,
    linkedDefenseResistanceDamageShareSpellTargetFill(
      askedHole(warding, "targetChoice"),
      wardingBondUnitId,
      spellCasterId,
      spellTargetId,
    ),
  );
  const nextRound = endTurn(endTurn(endTurn(endTurn(warded))));
  const afterBless = endTurn(
    blesses(nextRound, spellCasterId, [spellTargetId, third]),
  );
  const afterShields = endTurn(
    shieldsItself(endTurn(shieldsItself(afterBless, spellTargetId)), third),
  );
  return coneOfCold(afterShields, order);
}

const hitPoints = (play: BattlePlay, id: CombatantId) =>
  Number(requireCombatant(play.session.state, id).hp);

// spells.md, "Warding Bond": "each time it takes damage, you take the same
// amount of damage. The spell ends if you drop to 0 Hit Points".
describe("Concentration saves when the damage is shared through Warding Bond", () => {
  it.each([
    ["the shared damage alone", 5, [spellTargetId, third]],
    [
      "its own and the shared damage",
      20,
      [spellCasterId, spellTargetId, third],
    ],
    [
      "the shared and its own damage",
      20,
      [spellTargetId, spellCasterId, third],
    ],
  ])(
    "asks no save of a Bless caster that %s drops to 0, and the others have neither the d4 nor the bond's bonus",
    (_what, casterHitPoints, order) => {
      const struck = wardingBondAndBless(casterHitPoints, order);
      expect(asked(struck)).toEqual([
        { saver: spellTargetId, blessDie: false },
        { saver: third, blessDie: false },
      ]);
      expect(saveOf(struck, spellTargetId).targetBonuses).toEqual([]);

      const done = save(save(struck, spellTargetId, true), third, true);
      expect(done.pending).toBeNull();
      expect(hitPoints(done, spellCasterId)).toBe(0);
      expect(concentrates(done, spellCasterId)).toBe(false);
      expect(concentrates(done, spellTargetId)).toBe(true);
    },
  );

  it("asks a Bless caster that the shared damage leaves standing", () => {
    const struck = wardingBondAndBless(60, [spellTargetId, third]);
    expect(asked(struck)).toEqual([
      { saver: spellTargetId, blessDie: true },
      { saver: spellCasterId, blessDie: false },
    ]);
    const failed = save(
      save(struck, spellTargetId, true),
      spellCasterId,
      false,
    );
    expect(asked(failed)).toEqual([{ saver: third, blessDie: false }]);
  });

  // character-origins.md, "Relentless Endurance".
  it.each([
    ["ordinaryDamage", false, 0],
    ["zeroHitPointReplacement", true, 1],
  ] as const)(
    "asks a Bless caster with Relentless Endurance about the drop before the saves: %s",
    (choiceKind, stands, hitPointsLeft) => {
      const unit = unitLibrary.requireUnit(orcRelentlessEnduranceUnitId);
      const struck = wardingBondAndBless(5, [spellTargetId, third], {
        casterResources: [{ unit }],
        casterUnitRefs: [
          {
            unit,
            supportProfiles: [ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE],
          },
        ],
      });
      const question = onlyHole(struck);
      if (question.kind !== "attackDamageDisposition")
        throw new Error(`Expected the choice, got ${question.kind}.`);
      const choice = question.choices.find(({ kind }) => kind === choiceKind);
      if (choice === undefined) throw new Error("Expected the choice.");
      const chosen = answered(
        struck,
        attackDamageDispositionFill(question, choice),
      );
      expect(asked(chosen)[0]).toEqual({
        saver: spellTargetId,
        blessDie: stands,
      });
      expect(asked(chosen).some(({ saver }) => saver === spellCasterId)).toBe(
        stands,
      );

      let done = chosen;
      while (done.pending !== null) {
        const [hole] = concentrationSaves(done);
        if (hole === undefined) throw new Error("Expected a save.");
        done = answered(done, concentrationSavingThrowFill(hole, true));
      }
      expect(hitPoints(done, spellCasterId)).toBe(hitPointsLeft);
    },
  );
});

const relentlessOrc = (() => {
  const unit = unitLibrary.requireUnit(orcRelentlessEnduranceUnitId);
  return {
    casterResources: [{ unit }],
    casterUnitRefs: [
      { unit, supportProfiles: [ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE] },
    ],
  } satisfies SpellBattleInput;
})();

const darkOnesOrc = (() => {
  const unit = unitLibrary.requireUnit(warlockDarkOnesBlessingUnitId);
  return {
    ...relentlessOrc,
    casterClassLevels: [{ className: "warlock", level: 3 }],
    casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
    casterUnitFeatures: [
      characterBattleFeatureInitForTest(unit, [
        { className: "warlock", level: classLevel(3) },
      ]),
    ],
    casterUnitRefs: [
      ...relentlessOrc.casterUnitRefs,
      supportedBattleUnitRef(unit),
    ],
  } satisfies SpellBattleInput;
})();

const askedKinds = ({ pending }: BattlePlay) =>
  (pending?.holes ?? []).map(({ kind }) => kind);

function endures(play: BattlePlay, choiceKind: string): BattlePlay {
  const question = askedHole(play, "attackDamageDisposition");
  expect(question.targetId).toBe(spellCasterId);
  const choice = question.choices.find(({ kind }) => kind === choiceKind);
  if (choice === undefined) throw new Error("Expected the choice.");
  return answered(play, attackDamageDispositionFill(question, choice));
}

function keepsAllSaves(play: BattlePlay): BattlePlay {
  let current = play;
  while (current.pending !== null) {
    const [hole] = concentrationSaves(current);
    if (hole === undefined) throw new Error("Expected a save.");
    current = answered(current, concentrationSavingThrowFill(hole, true));
  }
  return current;
}

// classes.md, "Dark One's Blessing": the Temporary Hit Points come before the
// damage that the Warlock shares, when the enemy is listed first.
describe("a Warlock that gains Temporary Hit Points as the damage drops an enemy", () => {
  /** The Warlock wards the second. The third, with 5 Hit Points, is an enemy. */
  const struckAfterEnemy = (isEnemy: boolean) => {
    const struck = wardingBondAndBless(5, [third, spellTargetId], {
      ...darkOnesOrc,
      extraTargetHp: 5,
    });
    const asks = onlyHole(struck);
    if (asks.kind !== "damageRelationshipDecisions")
      throw new Error(`Expected who the enemy is, got ${asks.kind}.`);
    const [{ questionId }] = asks.questions;
    return answered(struck, {
      kind: "damageRelationshipDecisions",
      holeId: asks.holeId,
      answers: [{ questionId, answer: isEnemy }],
    });
  };

  it("stands on them, and saves with no question about the drop", () => {
    const gained = struckAfterEnemy(true);
    expect(asked(gained)).toEqual([
      { saver: spellTargetId, blessDie: true },
      { saver: spellCasterId, blessDie: false },
    ]);
    const done = keepsAllSaves(gained);
    expect(hitPoints(done, spellCasterId)).toBe(3);
    expect(concentrates(done, spellCasterId)).toBe(true);
    expect(commandAct(done, "endTurn")).toBeDefined();
  });

  it.each([
    ["ordinaryDamage", 0, [spellTargetId]],
    ["zeroHitPointReplacement", 1, [spellTargetId, spellCasterId]],
  ])(
    "is asked about the drop when the fallen is no enemy: %s",
    (choiceKind, hitPointsLeft, savers) => {
      const chosen = endures(struckAfterEnemy(false), choiceKind);
      expect(asked(chosen).map(({ saver }) => saver)).toEqual(savers);
      expect(hitPoints(keepsAllSaves(chosen), spellCasterId)).toBe(
        hitPointsLeft,
      );
    },
  );
});

// character-origins.md:323: "When you are reduced to 0 Hit Points but not
// killed outright, you can drop to 1 Hit Point instead."
describe("Relentless Endurance when only own and shared damage together drop it", () => {
  it.each([
    ["the shared damage first", [spellTargetId, spellCasterId]],
    ["its own damage first", [spellCasterId, spellTargetId]],
  ])("is asked before the saves, with %s", (_order, order) => {
    const struck = wardingBondAndBless(20, order, relentlessOrc);
    expect(askedKinds(struck)).toEqual(["attackDamageDisposition"]);
    const stands = keepsAllSaves(endures(struck, "zeroHitPointReplacement"));
    expect(hitPoints(stands, spellCasterId)).toBe(1);
    expect(concentrates(stands, spellCasterId)).toBe(true);
    const falls = endures(struck, "ordinaryDamage");
    expect(asked(falls)).toEqual([{ saver: spellTargetId, blessDie: false }]);
    expect(hitPoints(keepsAllSaves(falls), spellCasterId)).toBe(0);
  });
});

/** The table says who is in the creature's aura. */
function reportsAura(
  { session }: BattlePlay,
  originId: CombatantId,
  memberIds: readonly CombatantId[],
): BattlePlay {
  const aura = snapshotBattle(session.state).emanationAuras.find(
    (candidate) => candidate.originId === originId,
  );
  if (aura === undefined) throw new Error("Expected the aura.");
  const report = submitToBattle(session, null, {
    kind: "ordinarySubject",
    subject: {
      tag: "runtimeCommand",
      actorId: currentActorId(session.state),
      command: "reportEmanationAuraMembers",
      originId,
      auraRef: aura.auraRef,
      memberIds,
    },
    fills: [],
  });
  if (report.tag !== "settled")
    throw new Error("Expected the report to settle.");
  return openedPlay(report.session);
}

const emitsHolyAura = (
  play: BattlePlay,
  casterId: CombatantId,
  memberIds: readonly CombatantId[],
) => reportsAura(casts(play, holyAuraUnitId, 8), casterId, memberIds);

const askedModes = (play: BattlePlay) =>
  concentrationSaves(play).map(({ combatantId: saver, rollMode }) => ({
    saver,
    rollMode,
  }));

// spells.md, "Holy Aura": "While in the aura, creatures of your choice have
// Advantage on all saving throws".
describe("Concentration saves that Advantage changes", () => {
  it("waits for the one Holy Aura that gives it, and loses the Advantage with it", () => {
    const opened = castersBattle({
      first: [holyAuraUnitId],
      second: [shieldOfFaithUnitId],
    });
    const afterAura = endTurn(
      emitsHolyAura(opened, spellCasterId, [spellTargetId]),
    );
    const struck = coneOfCold(
      endTurn(endTurn(shieldsItself(afterAura, spellTargetId))),
      [spellCasterId, spellTargetId],
    );
    expect(askedModes(struck)).toEqual([
      { saver: spellCasterId, rollMode: undefined },
    ]);
    expect(askedModes(save(struck, spellCasterId, true))).toEqual([
      { saver: spellTargetId, rollMode: "advantage" },
    ]);
    expect(askedModes(save(struck, spellCasterId, false))).toEqual([
      { saver: spellTargetId, rollMode: undefined },
    ]);
  });

  it("waits for two Holy Auras that only together change it", () => {
    const opened = castersBattle({
      first: [holyAuraUnitId],
      second: [holyAuraUnitId],
    });
    const afterFirst = endTurn(emitsHolyAura(opened, spellCasterId, [third]));
    const afterSecond = endTurn(
      emitsHolyAura(afterFirst, spellTargetId, [third]),
    );
    const struck = coneOfCold(endTurn(shieldsItself(afterSecond, third)), [
      spellCasterId,
      spellTargetId,
      third,
    ]);
    expect(askedModes(struck).map(({ saver }) => saver)).toEqual([
      spellCasterId,
      spellTargetId,
    ]);
    const oneLeft = save(struck, spellCasterId, false);
    expect(askedModes(save(oneLeft, spellTargetId, true))).toEqual([
      { saver: third, rollMode: "advantage" },
    ]);
    expect(askedModes(save(oneLeft, spellTargetId, false))).toEqual([
      { saver: third, rollMode: undefined },
    ]);
  });

  // spells.md, "Bestow Curse": "the target has Disadvantage on ability checks
  // and saving throws made with that ability".
  it("waits for a Holy Aura and a curse that cancel out, since either can end alone", () => {
    const opened = castersBattle({
      first: [holyAuraUnitId],
      second: [bestowCurseUnitId],
    });
    const cursing = casts(
      endTurn(emitsHolyAura(opened, spellCasterId, [third])),
      bestowCurseUnitId,
      3,
    );
    const saving = answered(
      cursing,
      spellTargetFill(
        askedHole(cursing, "targetChoice"),
        bestowCurseUnitId,
        spellTargetId,
        third,
      ),
    );
    const choosing = answered(
      saving,
      singleTargetSavingThrowOutcomeFill(
        askedHole(saving, "savingThrowOutcome"),
        third,
        false,
      ),
    );
    const cursed = answered(choosing, {
      kind: "spellCurseChoice",
      holeId: askedHole(choosing, "spellCurseChoice").holeId,
      value: { kind: "abilityDisadvantage", ability: "con" },
    });
    const struck = coneOfCold(endTurn(shieldsItself(endTurn(cursed), third)), [
      spellCasterId,
      spellTargetId,
      third,
    ]);
    expect(askedModes(struck).map(({ saver }) => saver)).toEqual([
      spellCasterId,
      spellTargetId,
    ]);
    const auraEnded = save(struck, spellCasterId, false);
    expect(askedModes(save(auraEnded, spellTargetId, true))).toEqual([
      { saver: third, rollMode: "disadvantage" },
    ]);
  });
});

// classes.md, "Level 6: Aura of Protection": "The aura is inactive while you
// have the Incapacitated condition."
describe("a Concentration save in a Paladin's aura", () => {
  it.each([
    ["stands", 60, 1],
    ["drops to 0", 10, 0],
  ])(
    "has the aura's bonus only from a Paladin that %s",
    (_how, paladinHitPoints, bonuses) => {
      const opened = castersBattle(
        { first: [], second: [shieldOfFaithUnitId] },
        {
          casterHp: paladinHitPoints,
          casterClassLevels: [{ className: "paladin", level: 6 }],
          casterD20Statistics: testCharacterD20Statistics({ cha: 16 }),
          casterUnitRefs: [
            supportedBattleUnitRef(
              unitLibrary.requireUnit("paladin_aura_of_protection"),
            ),
          ],
        },
      );
      const afterReport = endTurn(
        reportsAura(opened, spellCasterId, [spellTargetId]),
      );
      const struck = coneOfCold(
        endTurn(endTurn(shieldsItself(afterReport, spellTargetId))),
        [spellTargetId, spellCasterId],
      );
      expect(saveOf(struck, spellTargetId).targetBonuses).toHaveLength(bonuses);
    },
  );
});

/**
 * Each of these submissions is refused at once, and the question stays open. A
 * refusal of several answers can show the question after the right ones, so
 * only a single answer's is compared: the caller goes on from the same play.
 */
function refusesAll(
  play: BattlePlay,
  submissions: Readonly<Record<string, readonly BattleFill[]>>,
): void {
  if (play.pending === null) throw new Error("Expected an open question.");
  const { transaction, subject, holes } = play.pending;
  for (const [name, fills] of Object.entries(submissions)) {
    const result = submitToBattle(play.session, transaction, {
      kind: "ordinarySubject",
      subject,
      fills,
    });
    expect(result.tag, name).toBe("invalid");
    if (result.tag !== "invalid" || fills.length > 1) continue;
    const { frontier } = result.resolution.envelope;
    expect(frontier.kind === "holes" ? frontier.holes : null, name).toEqual(
      holes,
    );
  }
}

type DispositionHole = Extract<
  BattleHole,
  { readonly kind: "attackDamageDisposition" }
>;

const dropQuestion = (play: BattlePlay, targetId: CombatantId) => {
  const question = onlyHole(play);
  if (question.kind !== "attackDamageDisposition")
    throw new Error(`Expected the choice, got ${question.kind}.`);
  expect(question.targetId).toBe(targetId);
  return question;
};

const enduring = (question: DispositionHole) => {
  const choice = question.choices.find(
    ({ kind }) => kind === "zeroHitPointReplacement",
  );
  if (choice?.kind !== "zeroHitPointReplacement")
    throw new Error("Expected Relentless Endurance.");
  return choice;
};

/** Wrong answers to a drop: procedure, creature, option, and twice. */
function wrongDropAnswers(
  question: DispositionHole,
  otherHoleId: BattleHole["holeId"],
): Readonly<Record<string, readonly BattleFill[]>> {
  const right = attackDamageDispositionFill(question, enduring(question));
  return {
    "wrong procedure": [
      attackDamageDispositionFill(question, {
        kind: "zeroHitPointReplacement",
        procedureRef: battleProcedureExecutionRefForTest("invented"),
      }),
    ],
    "wrong creature": [{ ...right, holeId: otherHoleId }],
    "right, and another creature's before it is asked": [
      right,
      { ...right, holeId: holeId("battle:damage-disposition:nobody") },
    ],
    "wrong option": [
      attackDamageDispositionFill(question, { kind: "knockOut" }),
    ],
    "the same answer twice": [right, right],
    "two answers": [
      right,
      attackDamageDispositionFill(question, { kind: "ordinaryDamage" }),
    ],
  };
}

const wrongSaveAnswers = (
  save: ConcentrationHole,
): Readonly<Record<string, readonly BattleFill[]>> => {
  const right = concentrationSavingThrowFill(save, true);
  return {
    "wrong creature": [
      { ...right, holeId: holeId("battle:concentration:saving-throw:nobody") },
    ],
    "right, and a save that nobody makes": [
      right,
      { ...right, holeId: holeId("battle:concentration:saving-throw:nobody") },
    ],
    "the same answer twice": [right, right],
    "two answers": [right, concentrationSavingThrowFill(save, false)],
  };
};

describe("wrong answers while one damage asks several questions", () => {
  it("refuses a wrong choice about the first of two drops, and the right ones go on", () => {
    const { casterResources, casterUnitRefs } = relentlessOrc;
    const opened = castersBattle(
      { first: [blessUnitId], second: [shieldOfFaithUnitId] },
      {
        ...relentlessOrc,
        casterHp: 10,
        targetHp: 10,
        targetResources: casterResources,
        targetUnitRefs: casterUnitRefs,
      },
    );
    const afterBless = endTurn(blesses(opened, spellCasterId, [spellTargetId]));
    const struck = coneOfCold(
      endTurn(endTurn(shieldsItself(afterBless, spellTargetId))),
      [spellCasterId, spellTargetId],
    );
    const first = dropQuestion(struck, spellCasterId);
    const secondHoleId = holeId(`battle:damage-disposition:${spellTargetId}`);
    refusesAll(struck, {
      ...wrongDropAnswers(first, secondHoleId),
      "with a save that isn't asked yet": [
        attackDamageDispositionFill(first, enduring(first)),
        {
          kind: "concentrationSavingThrow",
          holeId: holeId(`battle:concentration:saving-throw:${spellTargetId}`),
          value: { succeeded: true, withoutRoll: true },
        },
      ],
    });

    const next = answered(
      struck,
      attackDamageDispositionFill(first, enduring(first)),
    );
    const second = dropQuestion(next, spellTargetId);
    expect(second.holeId).toBe(secondHoleId);
    refusesAll(next, wrongDropAnswers(second, first.holeId));

    const saves = answered(
      next,
      attackDamageDispositionFill(second, enduring(second)),
    );
    refusesAll(saves, {
      ...wrongSaveAnswers(saveOf(saves, spellCasterId)),
      "a save that waits": [
        {
          kind: "concentrationSavingThrow",
          holeId: holeId(`battle:concentration:saving-throw:${spellTargetId}`),
          value: { succeeded: true, withoutRoll: true },
        },
      ],
      "a drop that is settled": [
        attackDamageDispositionFill(first, enduring(first)),
      ],
    });
    const last = save(saves, spellCasterId, false);
    refusesAll(last, wrongSaveAnswers(saveOf(last, spellTargetId)));
    const done = save(last, spellTargetId, true);
    expect(done.pending).toBeNull();
    expect(hitPoints(done, spellCasterId)).toBe(1);
    expect(hitPoints(done, spellTargetId)).toBe(1);
  });

  it("refuses wrong answers about the enemy and the shared damage, and the right ones go on", () => {
    const struck = wardingBondAndBless(5, [third, spellTargetId], {
      ...darkOnesOrc,
      extraTargetHp: 5,
    });
    const asks = askedHole(struck, "damageRelationshipDecisions");
    const [{ questionId }] = asks.questions;
    const about = (
      questionIds: readonly [typeof questionId, ...(typeof questionId)[]],
      answer: boolean,
      hole = asks.holeId,
    ): BattleFill => {
      const [first, ...rest] = questionIds;
      return {
        kind: "damageRelationshipDecisions",
        holeId: hole,
        answers: [
          { questionId: first, answer },
          ...rest.map((id) => ({ questionId: id, answer: !answer })),
        ],
      };
    };
    const no = about([questionId], false);
    const other = holeId(
      String(asks.holeId).replace(String(third), String(spellTargetId)),
    );
    expect(other).not.toBe(asks.holeId);
    refusesAll(struck, {
      "wrong question": [
        about([damageRelationshipQuestionId(["invented"])], true),
      ],
      "wrong creature": [about([questionId], true, other)],
      "right, and another creature's": [no, about([questionId], true, other)],
      "the question answered twice": [about([questionId, questionId], true)],
      "the same answer twice": [no, no],
    });

    const shared = answered(struck, no);
    const drop = dropQuestion(shared, spellCasterId);
    // Said to be an enemy, it leaves the Warlock standing with nothing to choose.
    refusesAll(struck, {
      "a choice that the answer takes away": [
        about([questionId], true),
        attackDamageDispositionFill(drop, enduring(drop)),
      ],
    });
    refusesAll(shared, {
      ...wrongDropAnswers(
        drop,
        holeId(`battle:damage-disposition:${spellTargetId}`),
      ),
      "the creature that it isn't shared with": [
        {
          ...attackDamageDispositionFill(drop, enduring(drop)),
          holeId: holeId(
            String(drop.holeId).replace(String(spellCasterId), "nobody"),
          ),
        },
      ],
    });
    const done = keepsAllSaves(
      answered(shared, attackDamageDispositionFill(drop, enduring(drop))),
    );
    expect(hitPoints(done, spellCasterId)).toBe(1);
  });

  // spells.md, "Hideous Laughter": "each time it takes damage, it makes another
  // Wisdom saving throw".
  it("refuses wrong repeat saves of two creatures, and the right ones go on", () => {
    const { session } = castersBattle({ first: [], second: [] });
    const state = [spellTargetId, third].reduce(
      (current, ownerId) =>
        battleStateWithAllocatedEffectForTest({
          state: current,
          ownerId,
          effect: {
            kind: "condition",
            magical: true,
            sourceProcedureRef: battleProcedureExecutionRefForTest("laughter"),
            sourceCombatantId: blaster,
            expiresAt: {
              kind: "duration",
              durationTicks: elapsedTimeTicks(100),
            },
            conditions: ["prone", "incapacitated"],
            end: {
              kind: "endTurnSave",
              save: { ability: "wis", dc: { kind: "caster_spell_save_dc" } },
              heightenedSpellTargetDisadvantage: null,
              damageSave: { rollMode: "advantage" },
            },
            turnStartDamage: null,
            turnRestriction: null,
            speed: null,
          },
        }),
      session.state,
    );
    const laughing = openedPlay(
      battleRuntimeSessionForTest({ ...session, state }),
    );
    let turn = endTurn(laughing);
    for (const laughingId of [spellTargetId, third]) {
      turn = endTurn(turn);
      turn = answered(
        turn,
        singleTargetSavingThrowOutcomeFill(
          askedHole(turn, "savingThrowOutcome"),
          laughingId,
          false,
        ),
      );
    }
    const struck = coneOfCold(turn, [spellTargetId, third]);
    const holes = (struck.pending?.holes ?? []).flatMap((hole) =>
      hole.kind === "savingThrowOutcome" ? [hole] : [],
    );
    expect(holes).toHaveLength(2);
    const [first, second] = holes;
    if (first === undefined || second === undefined)
      throw new Error("Expected two repeat saves.");
    const right = singleTargetSavingThrowOutcomeFill(
      first,
      spellTargetId,
      false,
    );
    const other = singleTargetSavingThrowOutcomeFill(second, third, false);
    refusesAll(struck, {
      "wrong creature": [
        singleTargetSavingThrowOutcomeFill(first, third, false),
      ],
      "the other's right, and one that nobody makes": [
        other,
        { ...right, holeId: holeId(`${first.holeId}:nobody`) },
      ],
      "wrong option": [
        {
          ...right,
          value: {
            area: { originAnchorId: blaster, affectedTargetIds: [] },
            outcomes: [],
          },
        },
      ],
      "the same answer twice": [right, right],
    });
    expect(answered(answered(struck, other), right).pending).toBeNull();
  });
});
