// KERNEL-COVERAGE: parity-witness BATTLE.PROTOCOL.CONCENTRATION_BREAK_TEARDOWN
//
// RAW trace: the Quint core battle-runtime-concentration-lifecycle.qnt names
// the SRD lines, and the model says what is left out.
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { d20Roll, DieRollResult } from "@dnd/shared/types";
import { describe, expect, it } from "vitest";

import { battleActSpellPresentation } from "./battle-act-composition.ts";
import {
  answered,
  askedHole,
  begun,
  commandAct,
  onlyHole,
  openedPlay,
  submitToBattle,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { collectedArmorClass } from "./battle-reducer/armor-class-collector.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintField,
  quintRecordField,
  quintSet,
  quintStateRecord,
  quintVariantMappedValue,
  quintVariantTag,
  quintVariantValue,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  concentrationSavingThrowFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  hitPointState,
  quintHitPointState,
  type HitPointState,
} from "./hit-point-state.test-support.ts";
import {
  combatantId,
  discoverBattleActs,
  type AvailableBattleAct,
  type BattleActiveEffect,
  type BattleHole,
  type BattleRuntimeCommand,
  type CombatantId,
} from "./index.ts";
import {
  blessUnitId,
  coneOfColdUnitId,
  holdPersonUnitId,
  shieldOfFaithUnitId,
  spellCasterId,
  spellTargetId,
  spiritualWeaponUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  maybeBonusSpellAct,
  maybeSpellAct,
  singleTargetSavingThrowOutcomeFill,
  spatialMeleeSpellAttackProxyPositionFill,
  spatialMeleeSpellAttackProxyTargetFill,
  spellTargetFill,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

/** In Initiative order. */
const CREATURE_IDS = {
  first: spellCasterId,
  second: spellTargetId,
  blaster: combatantId("cone-of-cold-blaster"),
} as const;
type Creature = keyof typeof CREATURE_IDS;
type Caster = "first" | "second";
const CREATURES = ["first", "second", "blaster"] as const;
const CREATURE_BY_QUINT_TAG = {
  FirstCaster: "first",
  SecondCaster: "second",
  Blaster: "blaster",
} as const satisfies Readonly<Record<string, Creature>>;

type ConcentrationSpell =
  | "bless"
  | "shieldOfFaith"
  | "holdPerson"
  | "spiritualWeapon";
const SPELL_BY_QUINT_TAG = {
  Bless: "bless",
  ShieldOfFaith: "shieldOfFaith",
  HoldPerson: "holdPerson",
  SpiritualWeapon: "spiritualWeapon",
} as const satisfies Readonly<Record<string, ConcentrationSpell>>;
const SPELL_BY_UNIT_ID: Readonly<Record<string, ConcentrationSpell>> = {
  [blessUnitId]: "bless",
  [shieldOfFaithUnitId]: "shieldOfFaith",
  [holdPersonUnitId]: "holdPerson",
  [spiritualWeaponUnitId]: "spiritualWeapon",
};

const MAX_STEPS = 28;
const SLOTS = 4;
const FIRST_CASTER_SLOT_LEVEL = 1;
const SECOND_CASTER_SLOT_LEVEL = 2;
const BLASTER_HIT_POINTS = 80;

const driverSchema = {
  init: {
    first: mbtPickSchemas.unknown,
    second: mbtPickSchemas.unknown,
    secondHoldsBless: mbtPickSchemas.bool,
  },
  doCastBless: {
    onFirst: mbtPickSchemas.bool,
    onSecond: mbtPickSchemas.bool,
    onBlaster: mbtPickSchemas.bool,
  },
  doCastShieldOfFaith: { target: mbtPickSchemas.unknown },
  doCastHoldPerson: { target: mbtPickSchemas.unknown },
  doFailHoldPersonSave: {},
  doResistHoldPerson: {},
  doCastSpiritualWeapon: { target: mbtPickSchemas.unknown },
  doMissSpiritualWeapon: {},
  doCastConeOfCold: { slotLevel: mbtPickSchemas.int },
  doAnswerConeOfCold: {
    inCone: mbtPickSchemas.unknown,
    firstSucceeds: mbtPickSchemas.bool,
    secondSucceeds: mbtPickSchemas.bool,
    firstDie: mbtPickSchemas.int,
    otherDice: mbtPickSchemas.int,
  },
  doSaveConcentration: {
    firstSucceeds: mbtPickSchemas.bool,
    secondSucceeds: mbtPickSchemas.bool,
  },
  doEndConcentration: {},
  doEndTurn: {},
  doRepeatHoldPersonSave: { succeeded: mbtPickSchemas.bool },
  doRollDeathSave: {
    naturalD20: mbtPickSchemas.int,
    blessDie: mbtPickSchemas.int,
  },
  doStartTurn: {},
} as const;

function createConcentrationDriver() {
  return defineDriver(driverSchema, () => {
    let play: BattlePlay | undefined;
    // What the cast before an answer said. The question doesn't repeat it.
    let heldTarget: Creature = "first";
    let coneSlotLevel = 0;
    const current = () => {
      if (play === undefined) throw new Error("Expected an opened battle.");
      return play;
    };
    return {
      init: ({ first, second, secondHoldsBless }) => {
        const opened = openedBattle(
          quintHitPoints(first),
          quintHitPoints(second),
        );
        play = secondHoldsBless ? afterRoundOfSecondsBless(opened) : opened;
      },
      doCastBless: ({ onFirst, onSecond, onBlaster }) => {
        const on = { first: onFirst, second: onSecond, blaster: onBlaster };
        play = afterBless(
          current(),
          CREATURES.filter((creature) => on[creature]),
        );
      },
      doCastShieldOfFaith: ({ target }) => {
        play = afterShieldOfFaith(current(), quintCreature(target));
      },
      doCastHoldPerson: ({ target }) => {
        heldTarget = quintCreature(target);
        play = afterHoldPersonCast(current(), heldTarget);
      },
      doFailHoldPersonSave: () => {
        play = afterWisdomSave(current(), heldTarget, false);
      },
      doResistHoldPerson: () => {
        play = afterWisdomSave(current(), heldTarget, true);
      },
      doCastSpiritualWeapon: ({ target }) => {
        play = afterSpiritualWeaponCast(current(), quintCreature(target));
      },
      doMissSpiritualWeapon: () => {
        play = afterSpiritualWeaponMiss(current());
      },
      doCastConeOfCold: ({ slotLevel }) => {
        coneSlotLevel = slotLevel;
        play = afterConeOfColdCast(current(), slotLevel);
      },
      doAnswerConeOfCold: ({
        inCone,
        firstSucceeds,
        secondSucceeds,
        firstDie,
        otherDice,
      }) => {
        play = afterConeOfCold(current(), {
          slotLevel: coneSlotLevel,
          saves: quintSet(inCone, "inCone")
            .map(quintCreature)
            .map((creature) => ({
              creature,
              succeeded: creature === "first" ? firstSucceeds : secondSucceeds,
            })),
          firstDie,
          otherDice,
        });
      },
      doSaveConcentration: ({ firstSucceeds, secondSucceeds }) => {
        play = afterConcentrationSaves(current(), {
          first: firstSucceeds,
          second: secondSucceeds,
        });
      },
      doEndConcentration: () => {
        play = afterCommand(current(), "endConcentration");
      },
      doEndTurn: () => {
        play = afterCommand(current(), "endTurn");
      },
      doRepeatHoldPersonSave: ({ succeeded }) => {
        play = afterWisdomSave(
          current(),
          creatureOf(currentActorId(current().session.state)),
          succeeded,
        );
      },
      doRollDeathSave: ({ naturalD20, blessDie }) => {
        play = afterDeathSave(current(), naturalD20, blessDie);
      },
      doStartTurn: () => {
        play = afterCommand(current(), "startTurn");
      },
      getState: () => projection(current()),
    };
  });
}

type HitPoints = { readonly current: number; readonly maximum: number };

function openedBattle(first: HitPoints, second: HitPoints): BattlePlay {
  return openedPlay(
    spellBattle({
      preparedSpells: [
        spellRecord(blessUnitId),
        spellRecord(shieldOfFaithUnitId),
      ],
      spellSlots: [{ spellLevel: FIRST_CASTER_SLOT_LEVEL, count: SLOTS }],
      casterHp: first.current,
      casterMaxHp: first.maximum,
      targetHp: second.current,
      targetMaxHp: second.maximum,
      targetSpellcasting: wizardSpellcasting({
        cantrips: [],
        preparedSpells: [
          spellRecord(blessUnitId),
          spellRecord(holdPersonUnitId),
          spellRecord(shieldOfFaithUnitId),
          spellRecord(spiritualWeaponUnitId),
        ],
        spellSlots: [{ spellLevel: SECOND_CASTER_SLOT_LEVEL, count: SLOTS }],
      }),
      extraTargetIds: [CREATURE_IDS.blaster],
      extraTargetHp: BLASTER_HIT_POINTS,
      extraTargetMaxHp: BLASTER_HIT_POINTS,
      extraTargetSpellcasting: wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord(coneOfColdUnitId)],
        spellSlots: [
          { spellLevel: 5, count: SLOTS },
          { spellLevel: 9, count: SLOTS },
        ],
      }),
    }),
  );
}

function offered(
  act: AvailableBattleAct | undefined,
  name: string,
): AvailableBattleAct {
  if (act === undefined) throw new Error(`Expected the act ${name}.`);
  return act;
}

const afterCommand = (play: BattlePlay, command: BattleRuntimeCommand) =>
  begun(play, offered(commandAct(play, command), command));

function afterBless(
  play: BattlePlay,
  targets: readonly Creature[],
): BattlePlay {
  const asked = begun(
    play,
    offered(
      maybeSpellAct({ session: play.session, spellId: blessUnitId }),
      "Bless",
    ),
  );
  return answered(
    asked,
    spellTargetListFill(
      askedHole(asked, "spellTargetList"),
      actingId(play),
      blessUnitId,
      targets.map((target) => CREATURE_IDS[target]),
    ),
  );
}

/** The second caster's next turn, with its own Bless on everybody. */
const afterRoundOfSecondsBless = (opened: BattlePlay): BattlePlay =>
  CREATURES.reduce(
    (play) => afterCommand(play, "endTurn"),
    afterBless(afterCommand(opened, "endTurn"), CREATURES),
  );

function afterShieldOfFaith(play: BattlePlay, target: Creature): BattlePlay {
  const asked = begun(
    play,
    offered(
      maybeBonusSpellAct({
        session: play.session,
        spellId: shieldOfFaithUnitId,
      }),
      "Shield of Faith",
    ),
  );
  return answered(
    asked,
    spellTargetFill(
      askedHole(asked, "targetChoice"),
      shieldOfFaithUnitId,
      actingId(play),
      CREATURE_IDS[target],
    ),
  );
}

function afterHoldPersonCast(play: BattlePlay, target: Creature): BattlePlay {
  const asked = begun(
    play,
    offered(
      maybeSpellAct({ session: play.session, spellId: holdPersonUnitId }),
      "Hold Person",
    ),
  );
  return answered(
    asked,
    spellTargetListFill(
      askedHole(asked, "spellTargetList"),
      actingId(play),
      holdPersonUnitId,
      [CREATURE_IDS[target]],
    ),
  );
}

function afterSpiritualWeaponCast(
  play: BattlePlay,
  target: Creature,
): BattlePlay {
  const asked = begun(
    play,
    offered(
      maybeBonusSpellAct({
        session: play.session,
        spellId: spiritualWeaponUnitId,
      }),
      "Spiritual Weapon",
    ),
  );
  const placed = answered(
    asked,
    spatialMeleeSpellAttackProxyPositionFill({
      hole: askedHole(asked, "spatialMeleeSpellAttackProxyPosition"),
    }),
  );
  return answered(
    placed,
    spatialMeleeSpellAttackProxyTargetFill(
      askedHole(placed, "targetChoice"),
      spiritualWeaponUnitId,
      actingId(play),
      CREATURE_IDS[target],
    ),
  );
}

function afterSpiritualWeaponMiss(play: BattlePlay): BattlePlay {
  const hole = askedHole(play, "attackRoll");
  return answered(
    play,
    attackRollFill(hole, {
      total: 1,
      naturalD20: 1,
      ...(hole.rollMode === undefined ? {} : { rollMode: hole.rollMode }),
    }),
  );
}

const actingId = ({ session }: BattlePlay) => currentActorId(session.state);

const afterWisdomSave = (
  play: BattlePlay,
  creature: Creature,
  succeeded: boolean,
) =>
  answered(
    play,
    singleTargetSavingThrowOutcomeFill(
      askedHole(play, "savingThrowOutcome"),
      CREATURE_IDS[creature],
      succeeded,
    ),
  );

const afterConeOfColdCast = (play: BattlePlay, slotLevel: number) =>
  begun(
    play,
    offered(
      maybeSpellAct({
        session: play.session,
        spellId: coneOfColdUnitId,
        slotLevel,
      }),
      `Cone of Cold with a level ${slotLevel} slot`,
    ),
  );

/** One roll for both creatures: 8d8, and 1d8 more for each slot level above 5. */
function afterConeOfCold(
  play: BattlePlay,
  {
    slotLevel,
    saves,
    firstDie,
    otherDice,
  }: {
    readonly slotLevel: number;
    readonly saves: readonly {
      readonly creature: Creature;
      readonly succeeded: boolean;
    }[];
    readonly firstDie: number;
    readonly otherDice: number;
  },
): BattlePlay {
  const saved = answered(play, {
    kind: "savingThrowOutcome",
    holeId: askedHole(play, "savingThrowOutcome").holeId,
    value: {
      area: {
        originAnchorId: CREATURE_IDS.blaster,
        affectedTargetIds: saves.map(({ creature }) => CREATURE_IDS[creature]),
      },
      outcomes: saves.map(({ creature, succeeded }) => ({
        targetId: CREATURE_IDS[creature],
        succeeded,
        withoutRoll: true,
      })),
    },
  });
  const damage = askedHole(saved, "rolledDice");
  return answered(
    saved,
    damageRollFillWithGroups(damage, [
      [
        firstDie,
        ...Array.from({ length: 8 + (slotLevel - 5) - 1 }, () => otherDice),
      ],
    ]),
  );
}

function afterConcentrationSaves(
  play: BattlePlay,
  succeeds: Readonly<Record<Caster, boolean>>,
): BattlePlay {
  return (play.pending?.holes ?? []).reduce((asked, hole) => {
    const { combatantId: saver } = concentrationHole(hole);
    return answered(
      asked,
      concentrationSavingThrowFill(hole, succeeds[casterOf(saver)]),
    );
  }, play);
}

function afterDeathSave(
  play: BattlePlay,
  naturalD20: number,
  blessDie: number,
): BattlePlay {
  const hole = askedHole(play, "deathSavingThrow");
  const [bless, ...others] = blessings(hole);
  if (others.length > 0) throw new Error("Expected one Bless at most.");
  return answered(play, {
    kind: hole.kind,
    holeId: hole.holeId,
    value: d20Roll(naturalD20),
    ...(bless === undefined
      ? {}
      : {
          d20RollModifierDice: [
            {
              sourceCombatantId: bless.sourceCombatantId,
              sourceProcedureRef: bless.sourceProcedureRef,
              results: [DieRollResult(blessDie)],
            },
          ],
        }),
  });
}

type CreatureProjection = {
  readonly hitPoints: HitPointState | "dead";
  readonly concentrating: boolean;
  readonly paralyzed: boolean;
  readonly armorClass: number;
  /** The casters and spells whose effects the creature has. */
  readonly spells: readonly string[];
};

type RollMode = "advantage" | "disadvantage" | "normal";

type ConcentrationSave = {
  readonly dc: number;
  readonly damage: number;
  readonly rollMode: RollMode;
  /** Any answer passes where the order of two saves decides (#1593). */
  readonly blessDie: unknown;
};

type Projection =
  | {
      readonly question: "savingThrow";
      readonly ability: string;
      /** The creature and the caster that the question names, if it does. */
      readonly repeatSave: {
        readonly creature: Creature;
        readonly caster: Creature;
      } | null;
      readonly blessed: readonly Creature[];
      /** Advantage, Disadvantage, and saves that need no roll. */
      readonly otherChanges: readonly unknown[];
    }
  | {
      readonly question: "attackRoll";
      readonly blessed: boolean;
      readonly rollMode: RollMode;
    }
  | {
      readonly question: "concentrationSavingThrows";
      readonly saves: Readonly<Partial<Record<Creature, ConcentrationSave>>>;
    }
  | {
      readonly question: "deathSavingThrow";
      readonly creature: Creature;
      readonly blessed: readonly Creature[];
      readonly rollMode: RollMode;
    }
  | {
      readonly question: null;
      readonly acting: Creature;
      readonly turnToStart: boolean;
      readonly creatures: Readonly<Record<Creature, CreatureProjection>>;
      readonly slots: Slots;
      readonly offeredSpells: readonly string[];
      readonly mayEndConcentration: boolean;
    };

/** The spell slots that are left. */
type Slots = {
  readonly first: number;
  readonly second: number;
  readonly blasterLevel5: number;
  readonly blasterLevel9: number;
};

function projection(play: BattlePlay): Projection {
  if (play.pending !== null) return askedProjection(play);
  const { state } = play.session;
  return {
    question: null,
    acting: creatureOf(currentActorId(state)),
    turnToStart: commandAct(play, "startTurn") !== undefined,
    creatures: {
      first: creatureProjection(play, "first"),
      second: creatureProjection(play, "second"),
      blaster: creatureProjection(play, "blaster"),
    },
    slots: {
      first: slotsLeft(play, "first", FIRST_CASTER_SLOT_LEVEL),
      second: slotsLeft(play, "second", SECOND_CASTER_SLOT_LEVEL),
      blasterLevel5: slotsLeft(play, "blaster", 5),
      blasterLevel9: slotsLeft(play, "blaster", 9),
    },
    offeredSpells: sortedNames(
      new Set(discoverBattleActs(play.session).flatMap(offeredSpell)),
    ),
    mayEndConcentration: commandAct(play, "endConcentration") !== undefined,
  };
}

function askedProjection(play: BattlePlay): Projection {
  const holes = play.pending?.holes ?? [];
  if (holes.some(({ kind }) => kind === "concentrationSavingThrow")) {
    const saves = holes.map(concentrationHole).map((hole) => {
      const saver = creatureOf(hole.combatantId);
      const blessed = blessedCreatures(hole.targetBonuses);
      if (blessed.some((creature) => creature !== saver) || blessed.length > 1)
        throw new Error(`Unexpected Bless on the save of ${saver}.`);
      const save: ConcentrationSave = {
        dc: Number(hole.dc),
        damage: Number(hole.damageAmount),
        rollMode: hole.rollMode ?? "normal",
        blessDie: blessed.length === 1,
      };
      return [saver, save] as const;
    });
    expect(new Set(saves.map(([creature]) => creature)).size).toBe(
      saves.length,
    );
    return {
      question: "concentrationSavingThrows",
      saves: Object.fromEntries(saves),
    };
  }
  const hole = onlyHole(play);
  if (hole.kind === "deathSavingThrow") {
    const creature = creatureOf(hole.combatantId);
    return {
      question: hole.kind,
      creature,
      blessed: blessings(hole).map(() => creature),
      rollMode: hole.rollMode ?? "normal",
    };
  }
  if (hole.kind === "attackRoll") {
    return {
      question: hole.kind,
      blessed: blessings(hole).length > 0,
      rollMode: hole.rollMode ?? "normal",
    };
  }
  if (hole.kind !== "savingThrowOutcome") throw unexpectedQuestion(hole);
  return {
    question: "savingThrow",
    ability: hole.ability,
    repeatSave:
      "conditionEndTurnSave" in hole
        ? {
            creature: creatureOf(hole.conditionEndTurnSave.targetId),
            caster: creatureOf(effectSource(hole.conditionEndTurnSave)),
          }
        : null,
    blessed: blessedCreatures(hole.targetBonuses),
    otherChanges: [
      ...hole.targetRollModes,
      ...hole.targetAutomaticFailures,
      ...(hole.targetAutomaticSuccesses ?? []),
    ],
  };
}

const blessedCreatures = (
  bonuses: SavingThrowHole["targetBonuses"],
): readonly Creature[] =>
  bonuses
    .map((bonus) => {
      if (bonus.kind !== "rollModifier" || !isBlessDie(bonus.delta))
        throw new Error(`Unexpected bonus: ${JSON.stringify(bonus)}.`);
      return creatureOf(bonus.targetId);
    })
    .sort();

function slotsLeft(
  { session }: BattlePlay,
  name: Creature,
  level: number,
): number {
  const { origin } = requireCombatant(session.state, CREATURE_IDS[name]);
  const slots =
    origin.kind === "character" ? origin.spellcasting?.spellSlots : undefined;
  const slot = slots?.find(({ spellLevel }) => Number(spellLevel) === level);
  if (slot === undefined)
    throw new Error(`Expected level ${level} slots of ${name}.`);
  return Number(slot.count) - Number(slot.expended);
}

function creatureProjection(
  play: BattlePlay,
  name: Creature,
): CreatureProjection {
  const { state } = play.session;
  const creature = requireCombatant(state, CREATURE_IDS[name]);
  const hitPoints = hitPointState(creature);
  const conditions = combatantConditions(BATTLE_WITHOUT_AURAS, creature);
  return {
    hitPoints: hitPoints.deathSaves === "dead" ? "dead" : hitPoints,
    concentrating: creature.concentration !== null,
    paralyzed: conditions.paralyzed === true,
    armorClass: Number(collectedArmorClass(state, creature)),
    spells: creature.activeEffects
      .map(
        (effect) =>
          `${spellOfEffect(effect)} of ${creatureOf(effectSource(effect))}`,
      )
      .sort(),
  };
}

/** Throws for an effect that none of the four spells leaves. */
function spellOfEffect(effect: BattleActiveEffect): ConcentrationSpell {
  if (effect.kind === "spellArmorClassBonus") return "shieldOfFaith";
  if (effect.kind === "spatialMeleeSpellAttackProxy") return "spiritualWeapon";
  if (effect.kind === "d20RollModifier" && isBlessDie(effect.delta))
    return "bless";
  if (
    effect.kind === "condition" &&
    effect.conditions.length === 1 &&
    effect.conditions[0] === "paralyzed"
  )
    return "holdPerson";
  throw new Error(`Unexpected effect: ${JSON.stringify(effect)}.`);
}

function effectSource(effect: object): CombatantId {
  if (
    !("sourceCombatantId" in effect) ||
    typeof effect.sourceCombatantId !== "string"
  )
    throw new Error(`Expected a source: ${JSON.stringify(effect)}.`);
  return combatantId(effect.sourceCombatantId);
}

type SavingThrowHole = Extract<
  BattleHole,
  { readonly kind: "savingThrowOutcome" }
>;
type BlessedRollHole = Extract<
  BattleHole,
  { readonly kind: "deathSavingThrow" | "attackRoll" }
>;
type RollModifierDelta = Extract<
  BattleActiveEffect,
  { readonly kind: "d20RollModifier" }
>["delta"];

/** spells.md:810: "the target adds 1d4 to the attack roll or save". */
const isBlessDie = (delta: RollModifierDelta) =>
  "dice" in delta &&
  delta.sign === "+" &&
  delta.dice === 1 &&
  delta.dieSize === 4;

const blessings = ({ d20RollModifiers }: BlessedRollHole) =>
  (d20RollModifiers ?? []).map((term) => {
    if (term.source !== "rollModifierEffect" || !isBlessDie(term.delta))
      throw new Error(`Unexpected modifier: ${JSON.stringify(term)}.`);
    return term;
  });

function offeredSpell(act: AvailableBattleAct): readonly string[] {
  const invocation = battleActSpellPresentation(act)?.invocation;
  if (invocation === undefined) return [];
  // The later turns of Spiritual Weapon's force cast nothing.
  if (invocation.tag === "spellEffect") return [];
  if (invocation.tag !== "spellSlot")
    throw new Error(`Unexpected spell ${invocation.spellId}.`);
  return [
    invocation.spellId === coneOfColdUnitId
      ? `coneOfCold ${Number(invocation.slotLevel)}`
      : (SPELL_BY_UNIT_ID[invocation.spellId] ?? invocation.spellId),
  ];
}

function concentrationHole(hole: BattleHole) {
  if (hole.kind !== "concentrationSavingThrow") throw unexpectedQuestion(hole);
  return hole;
}

const unexpectedQuestion = ({ kind }: BattleHole) =>
  new Error(`Unexpected question: ${kind}.`);

function creatureOf(id: CombatantId): Creature {
  const name = CREATURES.find((creature) => CREATURE_IDS[creature] === id);
  if (name === undefined) throw new Error(`Unexpected creature ${id}.`);
  return name;
}

function casterOf(id: CombatantId): Caster {
  const name = creatureOf(id);
  if (name === "blaster") throw new Error("Expected a caster.");
  return name;
}

const sortedNames = (names: Iterable<string>) => [...names].sort();

const quintCreature = (raw: unknown): Creature =>
  quintVariantMappedValue(raw, "creature", CREATURE_BY_QUINT_TAG, "creature");

const quintCreatures = (raw: unknown): readonly Creature[] =>
  quintSet(raw, "creatures").map(quintCreature).sort();

const quintSpell = (raw: unknown): ConcentrationSpell =>
  quintVariantMappedValue(raw, "spell", SPELL_BY_QUINT_TAG, "spell");

function quintHitPoints(raw: unknown): HitPoints {
  if (!Array.isArray(raw)) throw new Error("Expected a pair of Hit Points.");
  const [current, maximum] = raw.map((value) =>
    numberFromQuintInt(value, "Hit Points"),
  );
  if (current === undefined || maximum === undefined)
    throw new Error("Expected a pair of Hit Points.");
  return { current, maximum };
}

function quintProjection(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  const question = quintField(state, "qQuestion");
  const tag = quintVariantTag(question, "qQuestion");
  if (tag !== "NoQuestion")
    return quintQuestion(
      tag,
      quintStateRecord(quintVariantValue(question, tag)),
    );
  const creature = (name: Creature) =>
    quintCreatureProjection(
      quintRecordField(quintRecordField(state, "qBattle"), name),
      quintRecordField(quintRecordField(state, "qShown"), name),
    );
  const slots = (name: keyof Slots) =>
    numberFromQuintInt(quintRecordField(state, "qSlots")[name], name);
  return {
    question: null,
    acting: quintCreature(state["qActing"]),
    turnToStart: booleanField(state, "qTurnToStart"),
    creatures: {
      first: creature("first"),
      second: creature("second"),
      blaster: creature("blaster"),
    },
    slots: {
      first: slots("first"),
      second: slots("second"),
      blasterLevel5: slots("blasterLevel5"),
      blasterLevel9: slots("blasterLevel9"),
    },
    offeredSpells: sortedNames(
      quintSet(state["qOfferedSpells"], "qOfferedSpells").map(
        quintOfferedSpell,
      ),
    ),
    mayEndConcentration: booleanField(state, "qMayEndConcentration"),
  };
}

// No spell or condition in these battles gives Advantage or Disadvantage on a
// save. Paralyzed fails only Strength and Dexterity saves
// (rules-glossary.md:1131).
function quintQuestion(
  tag: string,
  asked: Readonly<Record<string, unknown>>,
): Projection {
  if (tag === "ConcentrationSaves")
    return {
      question: "concentrationSavingThrows",
      saves: Object.fromEntries(
        quintSet(asked["saves"], "saves")
          .map(quintStateRecord)
          .map((save) => [
            quintCreature(save["creature"]),
            {
              dc: numberFromQuintInt(save["dc"], "dc"),
              damage: numberFromQuintInt(save["damage"], "damage"),
              rollMode: "normal",
              blessDie: quintBlessDie(save["blessDie"]),
            },
          ]),
      ),
    };
  if (tag === "SpiritualWeaponAttack")
    return {
      question: "attackRoll",
      blessed: booleanField(asked, "blessed"),
      rollMode: booleanField(asked, "advantage") ? "advantage" : "normal",
    };
  const blessed = quintCreatures(asked["blessed"]);
  if (tag === "DeathSave")
    return {
      question: "deathSavingThrow",
      creature: quintCreature(asked["creature"]),
      blessed,
      rollMode: "normal",
    };
  // spells.md:3216 and spells.md:1144.
  if (tag === "HoldPersonSave" || tag === "HoldPersonRepeatSave")
    return {
      question: "savingThrow",
      ability: "wis",
      repeatSave:
        tag === "HoldPersonRepeatSave"
          ? {
              creature: quintCreature(asked["creature"]),
              caster: quintCreature(asked["caster"]),
            }
          : null,
      blessed,
      otherChanges: [],
    };
  if (tag === "ConeOfColdSave")
    return {
      question: "savingThrow",
      ability: "con",
      repeatSave: null,
      blessed,
      otherChanges: [],
    };
  throw new Error(`Unknown question ${tag}.`);
}

function quintBlessDie(raw: unknown): unknown {
  const tag = quintVariantTag(raw, "blessDie");
  if (tag === "OrderOfSavesDecides") return expect.any(Boolean);
  if (tag === "AddsBlessDie") return true;
  if (tag === "NoBlessDie") return false;
  throw new Error(`Unknown Bless die ${tag}.`);
}

function quintCreatureProjection(
  creature: Readonly<Record<string, unknown>>,
  shown: Readonly<Record<string, unknown>>,
): CreatureProjection {
  const hitPoints = quintHitPointState(creature);
  return {
    hitPoints: hitPoints.deathSaves === "dead" ? "dead" : hitPoints,
    concentrating: booleanField(shown, "concentrates"),
    paralyzed: booleanField(shown, "paralyzed"),
    armorClass: numberFromQuintInt(shown["armorClass"], "armorClass"),
    spells: quintSet(shown["spells"], "spells")
      .map(quintStateRecord)
      .map(
        ({ caster, spell }) =>
          `${quintSpell(spell)} of ${quintCreature(caster)}`,
      )
      .sort(),
  };
}

function quintOfferedSpell(raw: unknown): string {
  const tag = quintVariantTag(raw, "offered spell");
  const value = quintVariantValue(raw, tag);
  return tag === "OffersConeOfCold"
    ? `coneOfCold ${numberFromQuintInt(value, "slot level")}`
    : quintSpell(value);
}

const STURDY: HitPoints = { current: 120, maximum: 120 };

/** What Concentration and its spells leave on each creature. */
function concentrationShown(play: BattlePlay) {
  const shown = projection(play);
  if (shown.question !== null) throw new Error("Expected no open question.");
  const of = (name: Creature) => {
    const { hitPoints: _hitPoints, ...rest } = shown.creatures[name];
    return rest;
  };
  return { first: of("first"), second: of("second"), blaster: of("blaster") };
}

const UNAFFECTED = {
  concentrating: false,
  paralyzed: false,
  armorClass: 10,
  spells: [],
} as const;
const EVERYONE_UNAFFECTED = {
  first: UNAFFECTED,
  second: UNAFFECTED,
  blaster: UNAFFECTED,
} as const;

describe("Concentration over several turns", () => {
  it(
    "matches production battles against bounded random MBT traces",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-concentration-break-teardown.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createConcentrationDriver(),
        maxSteps: MAX_STEPS,
        stateCheck: stateCheck(quintProjection, (spec, runtime) => {
          expect(runtime).toEqual(spec);
          return true;
        }),
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  // rules-glossary.md:457: "half the damage taken (round down)".
  it.each([
    {
      firstDie: 2,
      otherDice: 3,
      failedDamage: 23,
      failedDc: 11,
      succeededDamage: 11,
      succeededDc: 10,
    },
    {
      firstDie: 3,
      otherDice: 6,
      failedDamage: 45,
      failedDc: 22,
      succeededDamage: 22,
      succeededDc: 11,
    },
  ])(
    "rounds half of odd damage down for the DC ($failedDc)",
    ({
      firstDie,
      otherDice,
      failedDamage,
      failedDc,
      succeededDamage,
      succeededDc,
    }) => {
      const firstTurn = afterShieldOfFaith(
        openedBattle(STURDY, STURDY),
        "first",
      );
      const secondTurn = afterShieldOfFaith(
        afterCommand(firstTurn, "endTurn"),
        "second",
      );
      const struck = afterConeOfCold(
        afterConeOfColdCast(afterCommand(secondTurn, "endTurn"), 5),
        {
          slotLevel: 5,
          saves: [
            { creature: "first", succeeded: false },
            { creature: "second", succeeded: true },
          ],
          firstDie,
          otherDice,
        },
      );
      const unblessed = { rollMode: "normal", blessDie: false };
      expect(projection(struck)).toEqual({
        question: "concentrationSavingThrows",
        saves: {
          first: { ...unblessed, dc: failedDc, damage: failedDamage },
          second: { ...unblessed, dc: succeededDc, damage: succeededDamage },
        },
      });
    },
  );

  // rules-glossary.md:455, and A85 for the spell that affects nobody.
  it("ends the old spell when the target resists the new one", () => {
    const shielded = afterShieldOfFaith(
      afterCommand(openedBattle(STURDY, STURDY), "endTurn"),
      "second",
    );
    expect(concentrationShown(shielded)).toEqual({
      ...EVERYONE_UNAFFECTED,
      second: {
        concentrating: true,
        paralyzed: false,
        armorClass: 12,
        spells: ["shieldOfFaith of second"],
      },
    });
    const aRoundLater = afterCommand(
      afterCommand(afterCommand(shielded, "endTurn"), "endTurn"),
      "endTurn",
    );
    const resisted = afterWisdomSave(
      afterHoldPersonCast(aRoundLater, "first"),
      "first",
      true,
    );
    expect(concentrationShown(resisted)).toEqual(EVERYONE_UNAFFECTED);
  });

  // rules-glossary.md:455. The random walks reach most of this, and each question
  // of the new casting is asked here once on purpose.
  it("rolls the new casting without the caster's own ended spell", () => {
    const secondTurn = afterCommand(openedBattle(STURDY, STURDY), "endTurn");
    const blessed = afterRoundOfSecondsBless(openedBattle(STURDY, STURDY));
    expect(projection(afterHoldPersonCast(blessed, "first"))).toEqual({
      question: "savingThrow",
      ability: "wis",
      repeatSave: null,
      blessed: [],
      otherChanges: [],
    });
    const plainAttack = {
      question: "attackRoll",
      blessed: false,
      rollMode: "normal",
    };
    expect(projection(afterSpiritualWeaponCast(blessed, "first"))).toEqual(
      plainAttack,
    );
    const held = afterWisdomSave(
      afterHoldPersonCast(secondTurn, "blaster"),
      "blaster",
      false,
    );
    const stillHeld = afterWisdomSave(
      afterCommand(afterCommand(held, "endTurn"), "endTurn"),
      "blaster",
      false,
    );
    expect(
      projection(
        afterSpiritualWeaponCast(afterCommand(stillHeld, "endTurn"), "blaster"),
      ),
    ).toEqual(plainAttack);
  });

  // rules-glossary.md:459 and playing-the-game.md:1229.
  it("ends the spell on every creature when its caster drops to 0 Hit Points", () => {
    const blessed = afterBless(
      openedBattle({ current: 40, maximum: 60 }, STURDY),
      CREATURES,
    );
    const asked = afterConeOfCold(
      afterConeOfColdCast(
        afterCommand(afterCommand(blessed, "endTurn"), "endTurn"),
        5,
      ),
      {
        slotLevel: 5,
        saves: [{ creature: "first", succeeded: false }],
        firstDie: 3,
        otherDice: 6,
      },
    );
    const dropped = afterConcentrationSaves(asked, {
      first: true,
      second: true,
    });
    expect(concentrationShown(dropped)).toEqual(EVERYONE_UNAFFECTED);
  });

  // rules-glossary.md:459, 1127.
  it("ends the spell on every creature when its caster is Paralyzed", () => {
    const blessed = afterBless(openedBattle(STURDY, STURDY), CREATURES);
    const held = afterWisdomSave(
      afterHoldPersonCast(afterCommand(blessed, "endTurn"), "first"),
      "first",
      false,
    );
    expect(concentrationShown(held)).toEqual({
      first: {
        ...UNAFFECTED,
        paralyzed: true,
        spells: ["holdPerson of second"],
      },
      second: { ...UNAFFECTED, concentrating: true },
      blaster: UNAFFECTED,
    });
  });

  // A85: death ends no effect, so there is still something to sustain.
  it("goes on when the only creature under the spell dies", () => {
    const shielded = afterShieldOfFaith(
      openedBattle(STURDY, { current: 5, maximum: 10 }),
      "second",
    );
    const died = afterConeOfCold(
      afterConeOfColdCast(
        afterCommand(afterCommand(shielded, "endTurn"), "endTurn"),
        5,
      ),
      {
        slotLevel: 5,
        saves: [{ creature: "second", succeeded: false }],
        firstDie: 3,
        otherDice: 6,
      },
    );
    expect(projection(died)).toMatchObject({
      creatures: { second: { hitPoints: "dead" } },
    });
    expect(concentrationShown(died)).toEqual({
      first: { ...UNAFFECTED, concentrating: true },
      second: {
        ...UNAFFECTED,
        armorClass: 12,
        spells: ["shieldOfFaith of first"],
      },
      blaster: UNAFFECTED,
    });
  });

  it("refuses to end Concentration that has already ended", () => {
    const standing = { current: 60, maximum: 60 };
    const cast = afterShieldOfFaith(openedBattle(standing, standing), "first");
    const act = offered(
      commandAct(cast, "endConcentration"),
      "endConcentration",
    );
    const { session } = begun(cast, act);
    expect(
      submitToBattle(session, null, {
        kind: "ordinarySubject",
        subject: act.subject,
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      resolution: {
        reason: "staleSubject",
        message: "End Concentration is no longer available.",
      },
    });
  });
});
