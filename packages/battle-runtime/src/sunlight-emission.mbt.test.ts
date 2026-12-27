// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-sunlight-emission
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SUNLIGHT_EMISSION_LIFECYCLE
//
// Plays Daylight and Darkness in production battles. The rules stand in
// spell-sunlight-emission-core.qnt, and battle-runtime-sunlight-emission.mbt.qnt
// says what is left out.
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { describe, expect, it } from "vitest";
import {
  answered,
  askedHole,
  begun,
  commandAct,
  openedPlay,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { battleLightEmitters } from "./battle-reducer/spells-active-effects.ts";
import { spellCreatedDarknessEffects } from "./battle-reducer/sunlight-and-darkness.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintField,
  quintSet,
  quintStateRecord,
  stateCheck,
  stringLiteralField,
  stringLiteralValue,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { wizardSpellcasting } from "./battle-runtime.test-support.ts";
import {
  battleAreaId,
  battleObjectId,
  type BattleEffectExecutionRef,
} from "./identity.ts";
import {
  battleIlluminationFromLightEmitters,
  discoverBattleActs,
  type BattleFill,
  type BattleState,
} from "./index.ts";
import { projectionFactsAt } from "./level1-spatial-witness.test-support.ts";
import {
  movementFeet,
  requireCombatant,
  spellAct,
  spellBattle,
  spellCasterId,
  spellRecord,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

const MAX_STEPS = 16;
const CREATURES = ["caster", "rival"] as const;
type Creature = (typeof CREATURES)[number];
const CREATURE_IDS = { caster: spellCasterId, rival: spellTargetId } as const;
const DARKNESS_LEVELS = [2, 3, 4] as const;
type DarknessLevel = (typeof DARKNESS_LEVELS)[number];
const DISTANCES = [60, 61, 120, 121] as const;
const SLOT_LEVELS = [1, 2, 3, 4] as const;
type SlotLevel = (typeof SLOT_LEVELS)[number];
const SPELL_SLOTS = SLOT_LEVELS.map((spellLevel) => ({ spellLevel, count: 4 }));
const PREPARED = ["daylight", "darkness", "fog_cloud"];
const LAMP = battleObjectId("lamp");
const CLEARING = battleAreaId("clearing");

const driverSchema = {
  init: { roundsBefore: mbtPickSchemas.int },
  doCastSunlight: {
    onObject: mbtPickSchemas.bool,
    reached: mbtPickSchemas.unknown,
  },
  doCastDarkness: {
    level: mbtPickSchemas.int,
    reaches: mbtPickSchemas.bool,
  },
  doCastFogCloud: {},
  doEndConcentration: {},
  doReportOverlap: { reached: mbtPickSchemas.stringLiteral(...CREATURES) },
  doEndTurn: {},
} as const;

function createSunlightEmissionDriver() {
  return defineDriver(driverSchema, () => {
    let play = openedBattle();
    let castings = 0;
    return {
      init: ({ roundsBefore }) => {
        play = roundsAfterDaylight(Number(roundsBefore));
      },
      doCastSunlight: ({ onObject, reached }) => {
        play = afterSunlight(play, onObject, creatures(reached));
      },
      doCastDarkness: ({ level, reaches }) => {
        castings += 1;
        play = afterDarkness(play, {
          level: darknessLevel(Number(level)),
          reaches,
          casting: castings,
        });
      },
      doCastFogCloud: () => {
        play = afterFogCloud(play);
      },
      doEndConcentration: () => {
        play = begunCommand(play, "endConcentration");
      },
      doReportOverlap: ({ reached }) => {
        play = afterOverlap(play, reached);
      },
      doEndTurn: () => {
        play = begunCommand(play, "endTurn");
      },
      getState: () => projection(play),
    };
  });
}

const openedBattle = (): BattlePlay => {
  const preparedSpells = PREPARED.map((id) => spellRecord(id));
  return openedPlay(
    spellBattle({
      preparedSpells,
      spellSlots: SPELL_SLOTS,
      targetSpellcasting: wizardSpellcasting({
        preparedSpells,
        spellSlots: SPELL_SLOTS,
      }),
    }),
  );
};

/** Each takes a thousand turns to reach, so the traces share them. */
const lateBattles = new Map<number, BattlePlay>();

/** The caster's turn, that many rounds after it cast Daylight in a clearing. */
function roundsAfterDaylight(rounds: number): BattlePlay {
  if (rounds === 0) return openedBattle();
  const known = lateBattles.get(rounds);
  if (known !== undefined) return known;
  let play = afterSunlight(openedBattle(), false, []);
  for (let turns = rounds * CREATURES.length; turns > 0; turns -= 1)
    play = begunCommand(play, "endTurn");
  lateBattles.set(rounds, play);
  return play;
}

const acting = ({ session }: BattlePlay): Creature =>
  creatureOf(currentActorId(session.state));

function creatureOf(id: string): Creature {
  const creature = CREATURES.find((name) => CREATURE_IDS[name] === id);
  if (creature === undefined) throw new Error(`Unexpected creature: ${id}.`);
  return creature;
}

function begunCommand(
  play: BattlePlay,
  command: "endConcentration" | "endTurn",
): BattlePlay {
  const act = commandAct(play, command);
  if (act === undefined) throw new Error(`Expected the act: ${command}.`);
  return begun(play, act);
}

const begunSpell = (play: BattlePlay, spellId: string, slotLevel: SlotLevel) =>
  begun(play, spellAct({ session: play.session, spellId, slotLevel }));

type AreaValue = Extract<
  BattleFill,
  { readonly kind: "spellAreaChoice" }
>["value"];

const placed = (play: BattlePlay, value: AreaValue): BattlePlay =>
  answered(play, {
    kind: "spellAreaChoice",
    holeId: askedHole(play, "spellAreaChoice").holeId,
    value,
  });

/** Whose Darkness the question about Daylight lists. */
function listedDarkness(play: BattlePlay) {
  const { spellCreatedDarknessOverlapChoices = [] } = askedHole(
    play,
    "spellAreaChoice",
  );
  return spellCreatedDarknessOverlapChoices.map(({ effectRef, areaId }) => ({
    effectRef,
    caster: darknessNamed(areaId).caster,
  }));
}

/** The light that the question about Darkness lists. */
const listedLight = (
  play: BattlePlay,
): readonly { readonly effectRef: BattleEffectExecutionRef }[] =>
  askedHole(play, "spellAreaChoice").spellCreatedLightOverlapChoices ?? [];

function afterSunlight(
  play: BattlePlay,
  onObject: boolean,
  reached: readonly Creature[],
): BattlePlay {
  const asked = begunSpell(play, "daylight", 3);
  return placed(asked, {
    kind: "sunlightArea",
    origin: onObject
      ? { kind: "object", objectId: LAMP, wornOrCarried: false }
      : { kind: "point", areaId: CLEARING },
    spellCreatedDarknessOverlaps: listedDarkness(asked)
      .filter(({ caster }) => reached.includes(caster))
      .map(({ effectRef }) => ({
        kind: "spellCreatedDarknessOverlapsArea",
        effectRef,
      })),
  });
}

function afterDarkness(
  play: BattlePlay,
  cast: {
    readonly level: DarknessLevel;
    readonly reaches: boolean;
    readonly casting: number;
  },
): BattlePlay {
  const asked = begunSpell(play, "darkness", cast.level);
  return placed(asked, {
    kind: "magicalDarknessArea",
    areaId: battleAreaId(`${acting(play)}/${cast.level}/${cast.casting}`),
    originAnchor: { kind: "tableSelectedPoint" },
    spellCreatedLightOverlaps: (cast.reaches ? listedLight(asked) : []).map(
      ({ effectRef }) => ({ kind: "spellCreatedLightOverlapsArea", effectRef }),
    ),
  });
}

/** The caster and the slot's level, as the driver named the area. */
function darknessNamed(areaId: string) {
  const [caster, level] = areaId.split("/");
  return {
    caster: stringLiteralValue(caster, "caster", CREATURES),
    level: darknessLevel(Number(level)),
  };
}

function darknessLevel(level: number): DarknessLevel {
  const known = DARKNESS_LEVELS.find((candidate) => candidate === level);
  if (known === undefined) throw new Error(`Unexpected level: ${level}.`);
  return known;
}

function afterFogCloud(play: BattlePlay): BattlePlay {
  return placed(begunSpell(play, "fog_cloud", 1), {
    kind: "persistentAreaTraitArea",
    areaId: battleAreaId(`fog/${acting(play)}`),
    originAnchor: { kind: "tableSelectedPoint" },
  });
}

const areaEndingActs = ({ session }: BattlePlay) =>
  discoverBattleActs(session).flatMap((act) =>
    act.subject.tag === "runtimeCommand" &&
    act.subject.command === "endPersistentAreaTraitForEnvironment" &&
    !act.subject.areaId.startsWith("fog/")
      ? [{ act, caster: darknessNamed(act.subject.areaId).caster }]
      : [],
  );

function afterOverlap(play: BattlePlay, reached: Creature): BattlePlay {
  const offered = areaEndingActs(play).find(({ caster }) => caster === reached);
  if (offered === undefined)
    throw new Error(`Expected to report ${reached}'s Darkness.`);
  return begun(play, offered.act);
}

type Projection = {
  readonly acting: Creature;
  readonly slots: readonly string[];
  readonly roundsLeft: number;
  readonly darkness: readonly string[];
  readonly concentrating: readonly Creature[];
  readonly dispersible: readonly Creature[];
  readonly listedForSunlight: readonly Creature[];
  readonly levelsListingSunlight: readonly number[];
  readonly light: readonly string[];
};

const inOrder = (names: readonly Creature[]) =>
  CREATURES.filter((creature) => names.includes(creature));

const darknessText = (caster: Creature, level: number) => `${caster} ${level}`;
const slotsText = (creature: Creature, level: number, left: number) =>
  `${creature} level ${level}: ${left}`;
const lightText = (distanceFeet: number, covered: boolean, light: string) =>
  `${distanceFeet} feet${covered ? ", covered" : ""}: ${light}`;

function projection(play: BattlePlay): Projection {
  const { state } = play.session;
  const lights = state.lightEmitters.filter(
    (emitter) => emitter.kind === "spellLightEmitter",
  );
  return {
    acting: acting(play),
    slots: CREATURES.flatMap((creature) =>
      SLOT_LEVELS.map((level) =>
        slotsText(creature, level, slotsLeft(state, creature, level)),
      ),
    ),
    roundsLeft: lights.reduce(
      (rounds, { expiresAt }) =>
        rounds +
        (expiresAt.kind === "duration" ? Number(expiresAt.durationTicks) : NaN),
      0,
    ),
    darkness: spellCreatedDarknessEffects(state)
      .map(({ areaId }) => darknessNamed(areaId))
      .map(({ caster, level }) => darknessText(caster, level))
      .sort(),
    concentrating: CREATURES.filter(
      (creature) =>
        requireCombatant(state, CREATURE_IDS[creature]).concentration !== null,
    ),
    dispersible: inOrder(areaEndingActs(play).map(({ caster }) => caster)),
    ...listings(play),
    light: DISTANCES.flatMap((distanceFeet) =>
      [false, true].map((covered) =>
        lightText(distanceFeet, covered, lightAt(state, distanceFeet, covered)),
      ),
    ).sort(),
  };
}

/** What the questions of both spells list, while the creature can cast. */
function listings(play: BattlePlay) {
  const casts = discoverBattleActs(play.session).some(
    ({ subject }) =>
      subject.tag === "actionSpell" && subject.mode.tag === "cast",
  );
  // The slots outlast a trace, so without a cast the action is spent.
  if (!casts) return { listedForSunlight: [], levelsListingSunlight: [] };
  const sunlightLevel =
    slotsLeft(play.session.state, acting(play), 3) > 0 ? 3 : 4;
  return {
    listedForSunlight: inOrder(
      listedDarkness(begunSpell(play, "daylight", sunlightLevel)).map(
        ({ caster }) => caster,
      ),
    ),
    levelsListingSunlight: DARKNESS_LEVELS.filter(
      (level) =>
        slotsLeft(play.session.state, acting(play), level) > 0 &&
        listedLight(begunSpell(play, "darkness", level)).length > 0,
    ),
  };
}

function slotsLeft(
  state: BattleState,
  creature: Creature,
  level: SlotLevel,
): number {
  const { origin } = requireCombatant(state, CREATURE_IDS[creature]);
  const slot =
    origin.kind === "character"
      ? origin.spellcasting?.spellSlots.find(
          ({ spellLevel }) => Number(spellLevel) === level,
        )
      : undefined;
  if (slot === undefined) throw new Error(`Expected ${creature}'s slots.`);
  return Number(slot.count) - Number(slot.expended);
}

/** The light that far from its origin, with something opaque over the origin. */
function lightAt(
  state: BattleState,
  distanceFeet: number,
  opaqueCover: boolean,
) {
  const lights = battleLightEmitters(state);
  return battleIlluminationFromLightEmitters(
    lights,
    [CLEARING, LAMP].flatMap((origin) =>
      projectionFactsAt(
        lights,
        origin,
        movementFeet(distanceFeet),
        opaqueCover,
      ),
    ),
  );
}

function quintMap(raw: unknown): ReadonlyMap<unknown, unknown> {
  if (!(raw instanceof Map)) throw new Error("Expected a map.");
  return raw;
}

function quintProjection(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  const records = (field: string) =>
    quintSet(quintField(state, field), field).map((entry) =>
      quintStateRecord(entry),
    );
  const slots = quintMap(quintField(state, "qSlots"));
  return {
    acting: stringLiteralField(state, "qActing", CREATURES),
    slots: CREATURES.flatMap((creature) =>
      [...quintMap(slots.get(creature))]
        .map(([level, left]) =>
          slotsText(
            creature,
            numberFromQuintInt(level, "level"),
            numberFromQuintInt(left, "slots"),
          ),
        )
        .sort(),
    ),
    roundsLeft: numberFromQuintInt(
      quintField(state, "qRoundsLeft"),
      "qRoundsLeft",
    ),
    darkness: records("qDarkness")
      .map((area) =>
        darknessText(
          stringLiteralField(area, "caster", CREATURES),
          numberFromQuintInt(quintField(area, "level"), "level"),
        ),
      )
      .sort(),
    concentrating: creatures(quintField(state, "qConcentrating")),
    dispersible: creatures(quintField(state, "qDispersible")),
    listedForSunlight: creatures(quintField(state, "qListedForSunlight")),
    levelsListingSunlight: quintSet(
      quintField(state, "qLevelsListingSunlight"),
      "qLevelsListingSunlight",
    )
      .map((level) => numberFromQuintInt(level, "level"))
      .sort(),
    light: records("qLight")
      .map((lit) =>
        lightText(
          numberFromQuintInt(quintField(lit, "distanceFeet"), "distanceFeet"),
          booleanField(lit, "opaqueCover"),
          String(quintField(lit, "light")),
        ),
      )
      .sort(),
  };
}

const creatures = (raw: unknown): readonly Creature[] =>
  inOrder(
    quintSet(raw, "creatures").map((name) =>
      stringLiteralValue(name, "creature", CREATURES),
    ),
  );

describe("sunlight emission focused MBT", () => {
  it(
    "matches production battles against bounded random MBT traces",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-sunlight-emission.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createSunlightEmissionDriver(),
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
