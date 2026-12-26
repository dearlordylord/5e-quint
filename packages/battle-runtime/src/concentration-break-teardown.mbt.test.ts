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
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  maybeBonusSpellAct,
  maybeSpellAct,
  singleTargetSavingThrowOutcomeFill,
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

type ConcentrationSpell = "bless" | "shieldOfFaith" | "holdPerson";
const SPELL_BY_QUINT_TAG = {
  Bless: "bless",
  ShieldOfFaith: "shieldOfFaith",
  HoldPerson: "holdPerson",
} as const satisfies Readonly<Record<string, ConcentrationSpell>>;
const SPELL_BY_UNIT_ID: Readonly<Record<string, ConcentrationSpell>> = {
  [blessUnitId]: "bless",
  [shieldOfFaithUnitId]: "shieldOfFaith",
  [holdPersonUnitId]: "holdPerson",
};

const MAX_STEPS = 28;
const SLOTS = 4;
const BLASTER_HIT_POINTS = 80;

const driverSchema = {
  init: { first: mbtPickSchemas.unknown, second: mbtPickSchemas.unknown },
  doCastBless: {
    onFirst: mbtPickSchemas.bool,
    onSecond: mbtPickSchemas.bool,
    onBlaster: mbtPickSchemas.bool,
  },
  doCastShieldOfFaith: { target: mbtPickSchemas.unknown },
  doCastHoldPerson: { target: mbtPickSchemas.unknown },
  doFailHoldPersonSave: {},
  doResistHoldPerson: {},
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
      init: ({ first, second }) => {
        play = openedBattle(quintHitPoints(first), quintHitPoints(second));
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
      spellSlots: [{ spellLevel: 1, count: SLOTS }],
      casterHp: first.current,
      casterMaxHp: first.maximum,
      targetHp: second.current,
      targetMaxHp: second.maximum,
      targetSpellcasting: wizardSpellcasting({
        cantrips: [],
        preparedSpells: [
          spellRecord(holdPersonUnitId),
          spellRecord(shieldOfFaithUnitId),
        ],
        spellSlots: [{ spellLevel: 2, count: SLOTS }],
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
  const [bless, ...others] = deathSaveBlessings(hole);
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

type CreatureProjection =
  | "dead"
  | {
      readonly hitPoints: number;
      readonly unconscious: boolean;
      readonly deathSaves:
        | "stable"
        | { readonly successes: number; readonly failures: number };
      /** The model accepts either answer where the SRD gives none. */
      readonly concentrating: unknown;
      readonly paralyzed: boolean;
      readonly armorClass: number;
      /** The casters and spells whose effects the creature has. */
      readonly spells: readonly string[];
    };

type Projection =
  | {
      readonly question: "savingThrow";
      readonly ability: string;
      /** The creature that the question names, if it does. */
      readonly creature: Creature | null;
      readonly blessed: readonly Creature[];
    }
  | {
      readonly question: "concentrationSavingThrows";
      readonly dcs: Readonly<Partial<Record<Creature, number>>>;
    }
  | {
      readonly question: "deathSavingThrow";
      readonly creature: Creature;
      readonly blessed: readonly Creature[];
    }
  | {
      readonly question: null;
      readonly acting: Creature;
      readonly turnToStart: boolean;
      readonly creatures: Readonly<Record<Creature, CreatureProjection>>;
      readonly offeredSpells: readonly string[];
      readonly mayEndConcentration: unknown;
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
    offeredSpells: sortedNames(
      new Set(discoverBattleActs(play.session).flatMap(offeredSpell)),
    ),
    mayEndConcentration: commandAct(play, "endConcentration") !== undefined,
  };
}

function askedProjection(play: BattlePlay): Projection {
  const holes = play.pending?.holes ?? [];
  if (holes.some(({ kind }) => kind === "concentrationSavingThrow")) {
    const dcs = holes
      .map(concentrationHole)
      .map(
        ({ combatantId: saver, dc }) =>
          [creatureOf(saver), Number(dc)] as const,
      );
    expect(new Set(dcs.map(([creature]) => creature)).size).toBe(dcs.length);
    return {
      question: "concentrationSavingThrows",
      dcs: Object.fromEntries(dcs),
    };
  }
  const hole = onlyHole(play);
  if (hole.kind === "deathSavingThrow") {
    const creature = creatureOf(hole.combatantId);
    return {
      question: hole.kind,
      creature,
      blessed: deathSaveBlessings(hole).map(() => creature),
    };
  }
  if (hole.kind !== "savingThrowOutcome") throw unexpectedQuestion(hole);
  const creature =
    "conditionEndTurnSave" in hole
      ? creatureOf(hole.conditionEndTurnSave.targetId)
      : null;
  return {
    question: "savingThrow",
    ability: hole.ability,
    creature,
    blessed: hole.targetBonuses
      .map((bonus) => {
        if (bonus.kind !== "rollModifier" || !isBlessDie(bonus.delta))
          throw new Error(`Unexpected bonus: ${JSON.stringify(bonus)}.`);
        return creatureOf(bonus.targetId);
      })
      .filter((blessed) => !isDead(play, blessed))
      .sort(),
  };
}

function creatureProjection(
  play: BattlePlay,
  name: Creature,
): CreatureProjection {
  const { state } = play.session;
  const creature = requireCombatant(state, CREATURE_IDS[name]);
  const deathSaves = deathSavesOf(play, name);
  if (deathSaves.tag === "dead") return "dead";
  const conditions = combatantConditions(BATTLE_WITHOUT_AURAS, creature);
  return {
    hitPoints: Number(creature.hp),
    unconscious: conditions.unconscious === true,
    deathSaves:
      deathSaves.tag === "stable"
        ? "stable"
        : {
            successes: Number(deathSaves.deathSaves.successes),
            failures: Number(deathSaves.deathSaves.failures),
          },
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

function deathSavesOf({ session }: BattlePlay, name: Creature) {
  const { zeroHpLifecycle } = requireCombatant(
    session.state,
    CREATURE_IDS[name],
  );
  if (zeroHpLifecycle.policy !== "usesDeathSavingThrows")
    throw new Error("Expected a creature that makes Death Saving Throws.");
  return zeroHpLifecycle.deathSaves;
}

const isDead = (play: BattlePlay, name: Creature) =>
  deathSavesOf(play, name).tag === "dead";

/** Throws for an effect that none of the three spells leaves. */
function spellOfEffect(effect: BattleActiveEffect): ConcentrationSpell {
  if (effect.kind === "spellArmorClassBonus") return "shieldOfFaith";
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

function effectSource(effect: BattleActiveEffect): CombatantId {
  if (
    !("sourceCombatantId" in effect) ||
    effect.sourceCombatantId === undefined
  )
    throw new Error(`Expected the source of ${effect.kind}.`);
  return effect.sourceCombatantId;
}

type DeathSavingThrowHole = Extract<
  BattleHole,
  { readonly kind: "deathSavingThrow" }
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

const deathSaveBlessings = ({ d20RollModifiers }: DeathSavingThrowHole) =>
  (d20RollModifiers ?? []).map((term) => {
    if (term.source !== "rollModifierEffect" || !isBlessDie(term.delta))
      throw new Error(`Unexpected modifier: ${JSON.stringify(term)}.`);
    return term;
  });

function offeredSpell(act: AvailableBattleAct): readonly string[] {
  const invocation = battleActSpellPresentation(act)?.invocation;
  if (invocation === undefined) return [];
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
  return {
    question: null,
    acting: quintCreature(state["qActing"]),
    turnToStart: booleanField(state, "qTurnToStart"),
    creatures: {
      first: creature("first"),
      second: creature("second"),
      blaster: creature("blaster"),
    },
    offeredSpells: sortedNames(
      quintSet(state["qOfferedSpells"], "qOfferedSpells").map(
        quintOfferedSpell,
      ),
    ),
    mayEndConcentration: quintIsConcentrating(state["qMayEndConcentration"]),
  };
}

function quintQuestion(
  tag: string,
  asked: Readonly<Record<string, unknown>>,
): Projection {
  if (tag === "ConcentrationSaves")
    return {
      question: "concentrationSavingThrows",
      dcs: Object.fromEntries(
        quintSet(asked["dcs"], "dcs")
          .map(quintStateRecord)
          .map(({ creature, dc }) => [
            quintCreature(creature),
            numberFromQuintInt(dc, "dc"),
          ]),
      ),
    };
  const blessed = quintCreatures(asked["blessed"]);
  if (tag === "DeathSave")
    return {
      question: "deathSavingThrow",
      creature: quintCreature(asked["creature"]),
      blessed,
    };
  // spells.md:3216 and spells.md:1144.
  if (tag === "HoldPersonSave" || tag === "HoldPersonRepeatSave")
    return {
      question: "savingThrow",
      ability: "wis",
      creature:
        tag === "HoldPersonRepeatSave"
          ? quintCreature(asked["creature"])
          : null,
      blessed,
    };
  if (tag === "ConeOfColdSave")
    return { question: "savingThrow", ability: "con", creature: null, blessed };
  throw new Error(`Unknown question ${tag}.`);
}

function quintCreatureProjection(
  creature: Readonly<Record<string, unknown>>,
  shown: Readonly<Record<string, unknown>>,
): CreatureProjection {
  const vitals = quintRecordField(creature, "vitals");
  if (booleanField(vitals, "dead")) return "dead";
  const lifecycle = quintField(creature, "deathSavingThrows");
  return {
    hitPoints: numberFromQuintInt(vitals["hitPoints"], "hitPoints"),
    unconscious: booleanField(vitals, "unconscious"),
    deathSaves:
      quintVariantTag(lifecycle, "deathSavingThrows") === "Stable"
        ? "stable"
        : quintDeathSaves(
            quintStateRecord(quintVariantValue(lifecycle, "Dying")),
          ),
    concentrating: quintIsConcentrating(shown["concentration"]),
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

const quintDeathSaves = (saves: Readonly<Record<string, unknown>>) => ({
  successes: numberFromQuintInt(saves["successes"], "successes"),
  failures: numberFromQuintInt(saves["failures"], "failures"),
});

function quintIsConcentrating(raw: unknown): unknown {
  const tag = quintVariantTag(raw, "concentration");
  if (tag === "NotStatedBySrd") return expect.any(Boolean);
  if (tag === "Concentrates") return true;
  if (tag === "DoesNotConcentrate") return false;
  throw new Error(`Unknown concentration ${tag}.`);
}

function quintOfferedSpell(raw: unknown): string {
  const tag = quintVariantTag(raw, "offered spell");
  const value = quintVariantValue(raw, tag);
  return tag === "OffersConeOfCold"
    ? `coneOfCold ${numberFromQuintInt(value, "slot level")}`
    : quintSpell(value);
}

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
    { firstDie: 2, otherDice: 3, failedDc: 11, succeededDc: 10 }, // 23 and 11
    { firstDie: 3, otherDice: 6, failedDc: 22, succeededDc: 11 }, // 45 and 22
  ])(
    "rounds half of odd damage down for the DC ($failedDc)",
    ({ firstDie, otherDice, failedDc, succeededDc }) => {
      const sturdy = { current: 120, maximum: 120 };
      const firstTurn = afterShieldOfFaith(
        openedBattle(sturdy, sturdy),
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
      expect(projection(struck)).toEqual({
        question: "concentrationSavingThrows",
        dcs: { first: failedDc, second: succeededDc },
      });
    },
  );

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
