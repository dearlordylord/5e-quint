// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-cloudkill-area-hazard
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CLOUDKILL_AREA_HAZARD_LIFECYCLE
//
// RAW trace, in .references/srd-5.2.1:
// - spells.md:1030-1038: ten minutes of Concentration, a Heavily Obscured
//   20-foot-radius Sphere, 5d8 Poison damage or half, a save when it appears,
//   moves onto a creature, is entered or a turn ends in it, one save a turn,
//   10 feet at the start of the caster's turn, 1d8 more for each slot level.
// - playing-the-game.md:1174: half damage rounds down.
// - spells.md:244: the spell save DC.
// - rules-glossary.md:453-459: what ends Concentration, and the DC to keep it.
// - gameplay-toolbox.md:299: strong wind disperses fog.
import { describe, expect, it } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintField,
  quintList,
  quintRecordField,
  quintSet,
  quintStateRecord,
  quintVariantMappedValue,
  quintVariantTag,
  quintVariantValue,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  concentrationSavingThrowFill,
  deathSavingThrowFill,
} from "./battle-runtime.test-support.ts";
import {
  battleObscurementZones,
  combatantId,
  discoverBattleActs,
  settleBattleRuntimeTransaction,
  type AvailableBattleAct,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import {
  cloudkillUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  cloudkillAreaFill,
  maybeSpellAct,
  singleTargetSavingThrowOutcomeFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

/** In Initiative order. */
const CREATURE_IDS = {
  caster: spellCasterId,
  primary: spellTargetId,
  secondary: combatantId("cloudkill-secondary-target"),
} as const;
type Creature = keyof typeof CREATURE_IDS;
const CREATURES = ["caster", "primary", "secondary"] as const;

const CREATURE_BY_QUINT_TAG = {
  CloudkillCaster: "caster",
  PrimaryCloudkillTarget: "primary",
  SecondaryCloudkillTarget: "secondary",
} as const satisfies Readonly<Record<string, Creature>>;

type Trigger = "appears" | "enters" | "endsTurn" | "movesOnto";
const TRIGGER_BY_QUINT_TAG = {
  CloudkillAppearsInArea: "appears",
  CloudkillCreatureEntersArea: "enters",
  CloudkillCreatureEndsTurnInArea: "endsTurn",
  CloudkillMovesIntoSpace: "movesOnto",
} as const satisfies Readonly<Record<string, Trigger>>;
const TRIGGER_BY_REPORT_KIND: Readonly<Record<string, Trigger>> = {
  appearsInArea: "appears",
  firstEntryOnTurn: "enters",
  turnEndInArea: "endsTurn",
};
const TRIGGER_BY_HOLE_TRIGGER: Readonly<Record<string, Trigger>> = {
  appearsInArea: "appears",
  entersArea: "enters",
  endsTurnInArea: "endsTurn",
  movesIntoSpace: "movesOnto",
};

const MAX_STEPS = 20;
const HIT_POINT_MAXIMUM = 100;
const SLOT_LEVELS = [5, 6, 9] as const;
/** A success that neither ends the Death Saving Throws nor heals. */
const DEATH_SAVING_THROW_ROLL = 10;

type HitPoints = Readonly<Record<Creature, number>>;

type SettlementInput = Parameters<typeof settleBattleRuntimeTransaction>[0];
type Settlement = ReturnType<typeof settleBattleRuntimeTransaction>;

/** The battle, and the question it waits on. */
type Play = {
  readonly session: BattleRuntimeSession;
  readonly asked: {
    readonly transaction: SettlementInput["transaction"];
    readonly subject: BattleSubject;
    readonly hole: BattleHole;
  } | null;
  /** How far the battle said that the present cloud moves, in all. */
  readonly movedFeet: number;
};

const driverSchema = {
  init: {
    casterHitPoints: mbtPickSchemas.int,
    primaryHitPoints: mbtPickSchemas.int,
    secondaryHitPoints: mbtPickSchemas.int,
    calm: mbtPickSchemas.bool,
  },
  doCast: { slotLevel: mbtPickSchemas.int },
  doReport: { report: mbtPickSchemas.unknown },
  doAnswerSavingThrow: { succeeded: mbtPickSchemas.bool },
  doAnswerDamage: {
    firstDie: mbtPickSchemas.int,
    otherDice: mbtPickSchemas.int,
  },
  doAnswerConcentration: { succeeded: mbtPickSchemas.bool },
  doEndTurn: {},
  doCloudMoves: { order: mbtPickSchemas.unknown },
  doMeasureWind: { strong: mbtPickSchemas.bool },
  doEndConcentration: {},
} as const;

function createCloudkillDriver() {
  return defineDriver(driverSchema, () => {
    let play: Play | undefined;
    const current = () => {
      if (play === undefined) throw new Error("Expected an opened battle.");
      return play;
    };
    return {
      init: ({ casterHitPoints, primaryHitPoints, secondaryHitPoints }) => {
        play = openedBattle({
          caster: casterHitPoints,
          primary: primaryHitPoints,
          secondary: secondaryHitPoints,
        });
      },
      doCast: ({ slotLevel }) => {
        play = afterCast(current(), slotLevel);
      },
      doReport: ({ report }) => {
        const [creature, trigger] = quintReport(report);
        play = afterReport(current(), creature, trigger);
      },
      doAnswerSavingThrow: ({ succeeded }) => {
        play = afterSavingThrow(current(), succeeded);
      },
      doAnswerDamage: ({ firstDie, otherDice }) => {
        play = afterDamageRoll(current(), firstDie, otherDice);
      },
      doAnswerConcentration: ({ succeeded }) => {
        play = afterConcentrationSave(current(), succeeded);
      },
      doEndTurn: () => {
        play = afterEndTurn(current());
      },
      doCloudMoves: ({ order }) => {
        play = afterCloudMovement(
          current(),
          quintList(order, "order").map(quintCreature),
        );
      },
      doMeasureWind: ({ strong }) => {
        play = afterWind(current(), strong);
      },
      doEndConcentration: () => {
        play = afterEndConcentration(current());
      },
      getState: () => projection(current()),
    };
  });
}

function openedBattle(hitPoints: HitPoints): Play {
  return {
    session: spellBattle({
      preparedSpells: [spellRecord(cloudkillUnitId)],
      spellSlots: SLOT_LEVELS.map((spellLevel) => ({ spellLevel, count: 1 })),
      casterHp: hitPoints.caster,
      casterMaxHp: HIT_POINT_MAXIMUM,
      targetHp: hitPoints.primary,
      targetMaxHp: HIT_POINT_MAXIMUM,
      extraTargetIds: [CREATURE_IDS.secondary],
      extraTargetHp: hitPoints.secondary,
      extraTargetMaxHp: HIT_POINT_MAXIMUM,
    }),
    asked: null,
    movedFeet: 0,
  };
}

function afterCast(play: Play, slotLevel: number): Play {
  const act = maybeSpellAct({
    session: play.session,
    spellId: cloudkillUnitId,
    slotLevel,
  });
  if (act === undefined)
    throw new Error(`Expected Cloudkill with a level ${slotLevel} slot.`);
  const asked = begun(play, act);
  const { hole } = question(asked);
  if (hole.kind !== "spellAreaChoice") throw unexpectedQuestion(hole);
  return { ...answered(asked, cloudkillAreaFill(hole)), movedFeet: 0 };
}

function afterReport(play: Play, creature: Creature, trigger: Trigger): Play {
  const act = discoverBattleActs(play.session).find((candidate) => {
    const report = offeredReport(candidate);
    return report?.creature === creature && report.trigger === trigger;
  });
  if (act === undefined)
    throw new Error(`Expected the report that ${creature}: ${trigger}.`);
  return begun(play, act);
}

function offeredReport({
  subject,
}: AvailableBattleAct):
  | { readonly creature: Creature; readonly trigger: Trigger }
  | undefined {
  return subject.tag === "runtimeCommand" &&
    subject.command === "persistentAreaSaveDamageSave"
    ? {
        creature: creatureOf(subject.actorId),
        trigger: known(
          TRIGGER_BY_REPORT_KIND,
          subject.areaMembershipTrigger.kind,
        ),
      }
    : undefined;
}

function afterSavingThrow(play: Play, succeeded: boolean): Play {
  const { hole } = question(play);
  if (hole.kind !== "savingThrowOutcome") throw unexpectedQuestion(hole);
  const { targetId } = cloudQuestion(hole);
  return answered(
    play,
    singleTargetSavingThrowOutcomeFill(hole, targetId, succeeded),
  );
}

/** Rolls as many dice as the battle asks for. */
function afterDamageRoll(
  play: Play,
  firstDie: number,
  otherDice: number,
): Play {
  const { hole } = question(play);
  if (hole.kind !== "rolledDice") throw unexpectedQuestion(hole);
  const { dice } = cloudQuestion(hole).damage.expr;
  const rolled = [
    firstDie,
    ...Array.from({ length: dice - 1 }, () => otherDice),
  ];
  return answered(play, damageRollFillWithGroups(hole, [rolled]));
}

function afterConcentrationSave(play: Play, succeeded: boolean): Play {
  const { hole } = question(play);
  if (hole.kind !== "concentrationSavingThrow") throw unexpectedQuestion(hole);
  return answered(play, concentrationSavingThrowFill(hole, succeeded));
}

function afterEndTurn(play: Play): Play {
  return begun(play, requireCommand(play, "endTurn"));
}

function afterCloudMovement(play: Play, order: readonly Creature[]): Play {
  const asked = afterEndTurn(play);
  const { hole } = question(asked);
  if (hole.kind !== "persistentAreaSourceTurnTranslation")
    throw unexpectedQuestion(hole);
  expect(hole.directionRequirement).toBe("awayFromSource");
  return {
    ...answered(asked, {
      kind: hole.kind,
      holeId: hole.holeId,
      value: {
        affectedCombatantIdsInResolutionOrder: order.map(
          (creature) => CREATURE_IDS[creature],
        ),
      },
    }),
    movedFeet: play.movedFeet + Number(hole.distanceFeet),
  };
}

function afterWind(play: Play, strong: boolean): Play {
  const asked = begun(
    play,
    requireCommand(play, "endPersistentAreaSaveDamageForEnvironment"),
  );
  const { hole } = question(asked);
  if (hole.kind !== "areaWindStrength") throw unexpectedQuestion(hole);
  return answered(asked, {
    kind: hole.kind,
    holeId: hole.holeId,
    value: { kind: strong ? "strong" : "notStrong" },
  });
}

function afterEndConcentration(play: Play): Play {
  return begun(play, requireCommand(play, "endConcentration"));
}

function requireCommand(
  { session }: Play,
  command: Extract<
    BattleSubject,
    { readonly tag: "runtimeCommand" }
  >["command"],
): AvailableBattleAct {
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === command,
  );
  if (act === undefined) throw new Error(`Expected the act ${command}.`);
  return act;
}

function begun(play: Play, { subject }: AvailableBattleAct): Play {
  if (play.asked !== null) throw unexpectedQuestion(play.asked.hole);
  return submitted(play, null, subject, []);
}

function answered(play: Play, fill: BattleFill): Play {
  const { transaction, subject } = question(play);
  return submitted(play, transaction, subject, [fill]);
}

/** Submits, and answers a Death Saving Throw, which no step stands for. */
function submitted(
  play: Play,
  transaction: SettlementInput["transaction"],
  subject: BattleSubject,
  fills: readonly BattleFill[],
): Play {
  const result = settleBattleRuntimeTransaction({
    session: play.session,
    transaction,
    operation: { kind: "ordinarySubject", subject, fills },
  });
  if (result.tag === "settled")
    return { ...play, session: result.session, asked: null };
  if (result.tag !== "needsHoles")
    throw new Error(
      result.tag === "invalid"
        ? `Refused: ${result.resolution.message}`
        : `Defect: ${JSON.stringify(result.issue)}`,
    );
  const hole = onlyHole(result);
  const next: Play = {
    ...play,
    session: result.resolution.session,
    asked: { transaction: result.transaction, subject, hole },
  };
  return hole.kind === "deathSavingThrow"
    ? answered(next, deathSavingThrowFill(hole, DEATH_SAVING_THROW_ROLL))
    : next;
}

function onlyHole({
  resolution,
}: Extract<Settlement, { readonly tag: "needsHoles" }>): BattleHole {
  const { frontier } = resolution.envelope;
  if (frontier.kind !== "holes" || frontier.holes.length !== 1)
    throw new Error(`Expected one question, got ${JSON.stringify(frontier)}.`);
  return frontier.holes[0];
}

function question({ asked }: Play): NonNullable<Play["asked"]> {
  if (asked === null) throw new Error("Expected the battle to ask something.");
  return asked;
}

const unexpectedQuestion = ({ kind }: BattleHole) =>
  new Error(`Unexpected question: ${kind}.`);

/** What a question about the moving cloud's save or damage says of it. */
function cloudQuestion<
  Hole extends Extract<
    BattleHole,
    { readonly kind: "savingThrowOutcome" | "rolledDice" }
  >,
>(hole: Hole) {
  if (
    !("persistentAreaSaveDamage" in hole) ||
    hole.persistentAreaSaveDamage.topology !== "translating"
  )
    throw unexpectedQuestion(hole);
  return hole.persistentAreaSaveDamage as Extract<
    Hole,
    {
      readonly persistentAreaSaveDamage: { readonly topology: "translating" };
    }
  >["persistentAreaSaveDamage"];
}

type Question =
  | {
      readonly kind: "savingThrow";
      readonly creature: Creature;
      readonly trigger: Trigger;
      readonly ability: string;
      /** What the question shows: a number, not whose spell sets it. */
      readonly dc: number | string;
    }
  | {
      readonly kind: "damage";
      readonly creature: Creature;
      readonly trigger: Trigger;
      readonly dice: number;
      readonly damageType: string;
    }
  | { readonly kind: "concentration"; readonly dc: number };

type Projection = {
  readonly hitPoints: HitPoints;
  readonly casterConcentrating: boolean;
  readonly question: Question | null;
  /** Whose turn it is. Null at a question, which can lie between two turns. */
  readonly acting: Creature | null;
  readonly clouds: readonly {
    readonly durationTicks: number;
    readonly movedFeet: number;
  }[];
  readonly obscuredAreas: readonly {
    readonly heavilyObscured: boolean;
    readonly radiusFeet: number;
  }[];
  readonly reports: readonly string[];
  readonly castLevels: readonly number[];
};

function projection(play: Play): Projection {
  const { session, asked, movedFeet } = play;
  const { state } = session;
  const hitPoints = (creature: Creature) =>
    Number(requireCombatant(state, CREATURE_IDS[creature]).hp);
  const acts = asked === null ? discoverBattleActs(session) : [];
  return {
    hitPoints: {
      caster: hitPoints("caster"),
      primary: hitPoints("primary"),
      secondary: hitPoints("secondary"),
    },
    casterConcentrating:
      requireCombatant(state, spellCasterId).concentration !== null,
    question: asked === null ? null : askedQuestion(asked.hole),
    acting: asked === null ? creatureOf(currentActorId(state)) : null,
    clouds: [...state.combatants.values()]
      .flatMap(({ activeEffects }) => activeEffects)
      .flatMap((effect) =>
        effect.kind === "persistentAreaSaveDamage" &&
        effect.expiresAt.kind === "concentration"
          ? [
              {
                durationTicks: Number(effect.expiresAt.durationTicks),
                movedFeet,
              },
            ]
          : [],
      ),
    obscuredAreas: battleObscurementZones(state).map((zone) => {
      if (
        zone.kind !== "spellObscurementZone" ||
        zone.area.kind !== "pointOriginSphere"
      )
        throw new Error(`Unexpected obscured area: ${JSON.stringify(zone)}.`);
      return {
        heavilyObscured: zone.obscurement === "heavilyObscured",
        radiusFeet: Number(zone.area.radiusFeet),
      };
    }),
    reports: acts
      .flatMap((act) => offeredReport(act) ?? [])
      .map(reportName)
      .sort(),
    castLevels:
      asked === null
        ? SLOT_LEVELS.filter(
            (slotLevel) =>
              maybeSpellAct({
                session,
                spellId: cloudkillUnitId,
                slotLevel,
              }) !== undefined,
          )
        : [],
  };
}

function askedQuestion(hole: BattleHole): Question {
  if (hole.kind === "concentrationSavingThrow")
    return { kind: "concentration", dc: Number(hole.dc) };
  if (hole.kind === "savingThrowOutcome") {
    const { targetId, trigger } = cloudQuestion(hole);
    return {
      kind: "savingThrow",
      creature: creatureOf(targetId),
      trigger: known(TRIGGER_BY_HOLE_TRIGGER, trigger),
      ability: hole.ability,
      dc: hole.dc.kind === "fixed" ? Number(hole.dc.dc) : hole.dc.kind,
    };
  }
  if (hole.kind === "rolledDice") {
    const { targetId, trigger, damage } = cloudQuestion(hole);
    return {
      kind: "damage",
      creature: creatureOf(targetId),
      trigger: known(TRIGGER_BY_HOLE_TRIGGER, trigger),
      dice: damage.expr.dice,
      damageType: damage.damageType,
    };
  }
  throw unexpectedQuestion(hole);
}

const reportName = ({
  creature,
  trigger,
}: {
  readonly creature: Creature;
  readonly trigger: Trigger;
}) => `${creature}: ${trigger}`;

function creatureOf(id: CombatantId): Creature {
  const creature = CREATURES.find(
    (candidate) => CREATURE_IDS[candidate] === id,
  );
  if (creature === undefined) throw new Error(`Unexpected creature ${id}.`);
  return creature;
}

function known(
  triggers: Readonly<Record<string, Trigger>>,
  name: string,
): Trigger {
  const trigger = triggers[name];
  if (trigger === undefined) throw new Error(`Unexpected trigger ${name}.`);
  return trigger;
}

const quintCreature = (raw: unknown): Creature =>
  quintVariantMappedValue(raw, "creature", CREATURE_BY_QUINT_TAG, "creature");
const quintTrigger = (raw: unknown): Trigger =>
  quintVariantMappedValue(raw, "trigger", TRIGGER_BY_QUINT_TAG, "trigger");

function quintReport(raw: unknown): readonly [Creature, Trigger] {
  const [creature, trigger] = quintList(raw, "report");
  return [quintCreature(creature), quintTrigger(trigger)];
}

function quintProjection(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  const cloudkill = quintRecordField(state, "qCloudkill");
  const cloud = quintCloud(cloudkill);
  const asked = quintQuestion(
    cloudkill,
    cloud,
    quintField(state, "qSavingThrow"),
  );
  const int = (field: string) => numberFromQuintInt(cloudkill[field], field);
  return {
    hitPoints: {
      caster: int("casterHitPoints"),
      primary: int("primaryTargetHitPoints"),
      secondary: int("secondaryTargetHitPoints"),
    },
    casterConcentrating: booleanField(cloudkill, "casterConcentrating"),
    question: asked,
    acting: asked === null ? quintCreature(state["qActing"]) : null,
    clouds:
      cloud === null
        ? []
        : [
            {
              durationTicks: numberFromQuintInt(
                cloud["durationTicks"],
                "durationTicks",
              ),
              movedFeet: numberFromQuintInt(
                cloud["centerDistanceFromSourceFeet"],
                "centerDistanceFromSourceFeet",
              ),
            },
          ],
    obscuredAreas:
      cloud === null
        ? []
        : [
            {
              heavilyObscured: booleanField(cloud, "heavilyObscured"),
              radiusFeet: numberFromQuintInt(cloud["radiusFeet"], "radiusFeet"),
            },
          ],
    reports: quintSet(state["qReports"], "qReports")
      .map((report) => {
        const [creature, trigger] = quintReport(report);
        return reportName({ creature, trigger });
      })
      .sort(),
    castLevels: quintSet(state["qCastLevels"], "qCastLevels")
      .map((level) => numberFromQuintInt(level, "qCastLevels"))
      .sort((left, right) => left - right),
  };
}

type QuintRecord = Readonly<Record<string, unknown>>;

function quintCloud(cloudkill: QuintRecord): QuintRecord | null {
  const lifecycle = quintField(cloudkill, "lifecycle");
  return quintVariantTag(lifecycle, "lifecycle") === "CloudkillActive"
    ? quintStateRecord(quintVariantValue(lifecycle, "CloudkillActive"))
    : null;
}

function quintQuestion(
  cloudkill: QuintRecord,
  cloud: QuintRecord | null,
  savingThrow: unknown,
): Question | null {
  const pending = quintField(cloudkill, "pending");
  const tag = quintVariantTag(pending, "pending");
  if (tag === "NoCloudkillPendingResolution") return null;
  if (tag === "CloudkillConcentrationSavingThrowPending") {
    const { dc } = quintStateRecord(
      quintVariantValue(savingThrow, "ConcentrationSavingThrow"),
    );
    return { kind: "concentration", dc: numberFromQuintInt(dc, "dc") };
  }
  const about = quintStateRecord(quintVariantValue(pending, tag));
  const save = {
    creature: quintCreature(about["target"]),
    trigger: quintTrigger(about["trigger"]),
  };
  if (tag === "CloudkillSavingThrowPending") {
    const { ability, dc } = quintStateRecord(
      quintVariantValue(savingThrow, "SpellSavingThrow"),
    );
    return {
      kind: "savingThrow",
      ...save,
      ability: quintVariantMappedValue(
        ability,
        "ability",
        { CloudkillConstitutionSave: "con" },
        "saving throw ability",
      ),
      dc: numberFromQuintInt(dc, "dc"),
    };
  }
  if (tag === "CloudkillDamagePending" && cloud !== null)
    return {
      kind: "damage",
      ...save,
      dice: numberFromQuintInt(cloud["damageDice"], "damageDice"),
      damageType: quintVariantMappedValue(
        cloud["damageType"],
        "damageType",
        { CloudkillPoisonDamage: "poison" },
        "damage type",
      ),
    };
  throw new Error(`Unexpected pending resolution ${tag}.`);
}

/** The cloud at the start of the caster's next turn, with its save asked. */
function cloudMovingOnto(
  order: readonly Creature[],
  hitPoints: Partial<HitPoints> = {},
): Play {
  const cast = afterCast(
    openedBattle({ caster: 40, primary: 40, secondary: 40, ...hitPoints }),
    5,
  );
  return afterCloudMovement(afterEndTurn(afterEndTurn(cast)), order);
}

describe("Cloudkill area-hazard MBT parity", () => {
  it("halves odd damage down on a successful save", () => {
    const save = afterReport(
      afterCast(openedBattle({ caster: 40, primary: 40, secondary: 40 }), 6),
      "primary",
      "appears",
    );
    const roll = afterSavingThrow(save, true);
    expect(projection(roll).question).toEqual({
      kind: "damage",
      creature: "primary",
      trigger: "appears",
      dice: 6,
      damageType: "poison",
    });
    // 4 and five 1s are 9.
    expect(projection(afterDamageRoll(roll, 4, 1)).hitPoints.primary).toBe(36);
  });

  it("deals the damage of a movement when its last creature has saved", () => {
    const first = afterSavingThrow(
      cloudMovingOnto(["secondary", "primary"]),
      false,
    );
    const second = afterDamageRoll(first, 2, 2);
    expect(projection(second)).toMatchObject({
      question: { creature: "primary", trigger: "movesOnto" },
      hitPoints: { primary: 40, secondary: 40 },
    });
    const moved = afterDamageRoll(afterSavingThrow(second, true), 2, 2);
    expect(projection(moved)).toMatchObject({
      acting: "caster",
      hitPoints: { primary: 35, secondary: 30 },
      clouds: [{ durationTicks: 99, movedFeet: 10 }],
      reports: ["caster: endsTurn", "caster: enters"],
    });
  });

  it.each([
    ["a failed Concentration save", 40, false, 35],
    ["the caster's fall to 0 Hit Points", 5, true, 0],
  ])(
    "ends with %s before it reaches the next creature",
    (_reason, hitPoints, succeeded, left) => {
      const asked = afterDamageRoll(
        afterSavingThrow(
          cloudMovingOnto(["caster", "secondary"], { caster: hitPoints }),
          true,
        ),
        2,
        2,
      );
      expect(projection(asked).question).toEqual({
        kind: "concentration",
        dc: 10,
      });
      expect(
        projection(afterConcentrationSave(asked, succeeded)),
      ).toMatchObject({
        question: null,
        casterConcentrating: false,
        hitPoints: { caster: left, secondary: 40 },
        clouds: [],
        obscuredAreas: [],
        reports: [],
      });
    },
  );

  it(
    "matches production battles against bounded random MBT traces",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-cloudkill-area-hazard.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createCloudkillDriver(),
        maxSteps: MAX_STEPS,
        stateCheck: stateCheck(quintProjection, (spec, runtime) => {
          expect(runtime).toEqual(spec);
          return true;
        }),
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
