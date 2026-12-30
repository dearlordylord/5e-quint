// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-illusory-image
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.ILLUSORY_IMAGE
//
// Plays Major Image in production battles. The rules stand in
// spell-illusory-image.qnt, and battle-runtime-illusory-image.mbt.qnt says what is
// left out.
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
  cancelled,
  commandAct,
  openedPlay,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  creatureIsFooledByImage,
  illusoryImages,
} from "./battle-reducer/illusory-image.ts";
import {
  booleanValue,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintField,
  quintSet,
  quintStateRecord,
  quintVariantTag,
  quintVariantValue,
  stateCheck,
  stringLiteralField,
  stringLiteralValue,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  abilityCheckFill,
  expendedSlotsForSpellLevel,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { POINT_IN_PLAIN_VIEW } from "./call-lightning.test-support.ts";
import { battleAreaId } from "./identity.ts";
import {
  dispelEffectFill,
  imageBattle,
  imageBystanderId,
  imageFill,
  isMove,
  isStudy,
  majorImageSpellId,
  moveFill,
  reportDiscerners,
} from "./illusory-image.test-support.ts";
import { discoverBattleActs, type BattleSubject } from "./index.ts";
import { takes } from "./resilient-sphere.test-support.ts";
import { requireSettled } from "./soundless-area.test-support.ts";
import {
  movementFeet,
  spellAct,
  spellCasterId,
  spellRecord,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

const MAX_STEPS = 30;
const CREATURES = ["wizard", "sorcerer", "ogre"] as const;
type Creature = (typeof CREATURES)[number];
const CREATURE_IDS = {
  wizard: spellCasterId,
  sorcerer: spellTargetId,
  ogre: imageBystanderId,
} as const;
const CASTERS = ["wizard", "sorcerer"] as const;
const NAMES = ["dragon", "wall", "door"] as const;
type Name = (typeof NAMES)[number];
const SLOTS = 4;
const SPELL_SLOTS = [
  { spellLevel: 3, count: SLOTS },
  { spellLevel: 4, count: SLOTS },
] as const;
const dispelMagic = () => spellRecord("dispel_magic");

const driverSchema = {
  init: {},
  doCastImage: {
    name: mbtPickSchemas.stringLiteral(...NAMES),
    slotLevel: mbtPickSchemas.int,
    distanceFeet: mbtPickSchemas.int,
  },
  doCastAtWrongSpot: { spot: mbtPickSchemas.unknown },
  doDispel: { name: mbtPickSchemas.stringLiteral(...NAMES) },
  doMove: {
    name: mbtPickSchemas.stringLiteral(...NAMES),
    imageDistanceFeet: mbtPickSchemas.int,
    newSpotDistanceFeet: mbtPickSchemas.int,
  },
  doStudy: {
    name: mbtPickSchemas.stringLiteral(...NAMES),
    checkTotal: mbtPickSchemas.int,
  },
  doReveal: {
    name: mbtPickSchemas.stringLiteral(...NAMES),
    touching: mbtPickSchemas.unknown,
  },
  doEndConcentration: {},
  doEndTurn: {},
} as const;

function createIllusoryImageDriver() {
  return defineDriver(driverSchema, () => {
    let play = openedBattle();
    return {
      init: () => {
        play = openedBattle();
      },
      doCastImage: ({ name, slotLevel, distanceFeet }) => {
        const asked = startsCast(play, slotLevel);
        play = answered(asked, spotFill(asked, name, { distanceFeet }));
      },
      doCastAtWrongSpot: ({ spot }) => {
        const { distanceFeet, isSeen } = quintStateRecord(spot);
        const asked = startsCast(play, 3);
        play = calledOff(
          asked,
          spotFill(asked, "unused", {
            distanceFeet: numberFromQuintInt(distanceFeet, "distanceFeet"),
            hasSightLine: booleanValue(isSeen, "isSeen"),
          }),
        );
      },
      doDispel: ({ name }) => {
        const { session } = play;
        const asked = begun(
          play,
          spellAct({ session, spellId: "dispel_magic", slotLevel: 4 }),
        );
        play = answered(
          asked,
          dispelEffectFill(
            askedHole(asked, "ongoingSpellTargetChoice"),
            imageNamed(play, name).effectRef,
          ),
        );
      },
      doMove: ({ name, imageDistanceFeet, newSpotDistanceFeet }) => {
        const asked = takesActOn(play, name, isMove);
        play = answeredOrCalledOff(
          asked,
          moveFill(askedHole(asked, "targetSpatialFacts"), {
            imageDistanceFeet: movementFeet(imageDistanceFeet),
            newSpotDistanceFeet: movementFeet(newSpotDistanceFeet),
          }),
        );
      },
      doStudy: ({ name, checkTotal }) => {
        const asked = takesActOn(play, name, isStudy);
        play = answered(
          asked,
          abilityCheckFill(askedHole(asked, "abilityCheck"), checkTotal),
        );
      },
      doReveal: ({ name, touching }) => {
        play = afterReveal(play, name, creatures(touching));
      },
      doEndConcentration: () => {
        play = begunCommand(play, "endConcentration");
      },
      doEndTurn: () => {
        play = begunCommand(play, "endTurn");
      },
      getState: () => projection(play),
    };
  });
}

const openedBattle = (): BattlePlay =>
  openedPlay(
    imageBattle([dispelMagic()], {
      spellSlots: SPELL_SLOTS,
      targetSpellcasting: wizardSpellcasting({
        preparedSpells: [spellRecord(majorImageSpellId), dispelMagic()],
        spellSlots: SPELL_SLOTS,
      }),
    }),
  );

const startsCast = (play: BattlePlay, slotLevel: number): BattlePlay =>
  begun(
    play,
    spellAct({
      session: play.session,
      spellId: majorImageSpellId,
      slotLevel,
    }),
  );

const spotFill = (
  asked: BattlePlay,
  name: string,
  {
    distanceFeet,
    hasSightLine = true,
  }: {
    readonly distanceFeet: number;
    readonly hasSightLine?: boolean;
  },
) =>
  imageFill(askedHole(asked, "spellAreaChoice"), {
    areaId: battleAreaId(name),
    casterSightFacts: {
      ...POINT_IN_PLAIN_VIEW,
      hasSightLine,
      distanceFeet: movementFeet(distanceFeet),
    },
  });

/** The battle as it was, once it has refused the answer. */
function calledOff(
  asked: BattlePlay,
  fill: Parameters<typeof tryAnswer>[1],
): BattlePlay {
  const answer = tryAnswer(asked, fill);
  if (answer.tag !== "refused") throw new Error("Expected a refusal.");
  return cancelled(answer.play);
}

/** The battle after the answer, or as it was when it refuses the answer. */
function answeredOrCalledOff(
  asked: BattlePlay,
  fill: Parameters<typeof tryAnswer>[1],
): BattlePlay {
  const answer = tryAnswer(asked, fill);
  return answer.tag === "accepted" ? answer.play : cancelled(answer.play);
}

function imageNamed({ session }: BattlePlay, name: Name) {
  const image = illusoryImages(session.state).find(
    ({ areaId }) => areaId === name,
  );
  if (image === undefined) throw new Error(`Expected the image ${name}.`);
  return image;
}

function takesActOn(
  play: BattlePlay,
  name: Name,
  matches: (subject: BattleSubject) => boolean,
): BattlePlay {
  const { effectRef } = imageNamed(play, name);
  return takes(
    play.session,
    (subject) =>
      matches(subject) &&
      "effectRef" in subject &&
      subject.effectRef === effectRef,
  );
}

function begunCommand(
  play: BattlePlay,
  command: "endConcentration" | "endTurn",
): BattlePlay {
  const act = commandAct(play, command);
  if (act === undefined) throw new Error(`Expected the act: ${command}.`);
  return begun(play, act);
}

/** The table reports those who knew, and who touched it but its caster. */
function afterReveal(
  play: BattlePlay,
  name: Name,
  touching: readonly Creature[],
): BattlePlay {
  const image = imageNamed(play, name);
  const newlyRevealed = touching
    .map((creature) => CREATURE_IDS[creature])
    .filter((id) => creatureIsFooledByImage(image, id));
  return openedPlay(
    requireSettled(
      reportDiscerners(play.session, image, [
        ...image.discernedByIds,
        ...newlyRevealed,
      ]),
    ).session,
  );
}

type Projection = {
  readonly images: readonly {
    readonly name: Name;
    readonly caster: Creature;
    readonly discernedBy: readonly Creature[];
    /** Undefined for an image that lasts until dispelled. */
    readonly roundsLeft: number | undefined;
  }[];
  readonly acting: Creature;
  readonly slots: readonly number[];
  readonly studies: readonly string[];
  readonly moves: readonly string[];
};

const byName = (
  left: { readonly name: Name },
  right: { readonly name: Name },
) => left.name.localeCompare(right.name);

const creatureOf = (id: string): Creature => {
  const creature = CREATURES.find((name) => CREATURE_IDS[name] === id);
  if (creature === undefined) throw new Error(`Unexpected creature: ${id}.`);
  return creature;
};

function projection(play: BattlePlay): Projection {
  const { state } = play.session;
  const images = illusoryImages(state);
  const offered = (matches: (subject: BattleSubject) => boolean) =>
    discoverBattleActs(play.session)
      .flatMap(({ subject }) =>
        matches(subject) && "effectRef" in subject
          ? images
              .filter(({ effectRef }) => effectRef === subject.effectRef)
              .map(({ areaId }) => String(areaId))
          : [],
      )
      .sort();
  return {
    images: images
      .map((image) => ({
        name: stringLiteralValue(image.areaId, "name", NAMES),
        caster: creatureOf(image.sourceCombatantId),
        discernedBy: CREATURES.filter((creature) =>
          image.discernedByIds.includes(CREATURE_IDS[creature]),
        ),
        roundsLeft:
          image.expiresAt.kind === "untilDispelled"
            ? undefined
            : Number(image.expiresAt.durationTicks),
      }))
      .sort(byName),
    acting: creatureOf(currentActorId(state)),
    slots: CASTERS.flatMap((caster) =>
      SPELL_SLOTS.map(
        ({ spellLevel, count }) =>
          count -
          expendedSlotsForSpellLevel(state, CREATURE_IDS[caster], spellLevel),
      ),
    ),
    studies: offered(isStudy),
    moves: offered(isMove),
  };
}

function quintProjection(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  const slots = quintField(state, "qSlots");
  if (!(slots instanceof Map)) throw new Error("Expected the map qSlots.");
  const acting =
    CREATURES[numberFromQuintInt(quintField(state, "qActing"), "qActing")];
  if (acting === undefined) throw new Error("Expected an acting creature.");
  const names = (field: string) =>
    quintSet(quintField(state, field), field).map(String).sort();
  return {
    images: quintSet(quintField(state, "qImages"), "qImages")
      .map((image) => {
        const record = quintStateRecord(image);
        const lasting = quintField(record, "lasting");
        return {
          name: stringLiteralField(record, "name", NAMES),
          caster: stringLiteralField(record, "caster", CREATURES),
          discernedBy: creatures(quintField(record, "discernedBy")),
          roundsLeft:
            quintVariantTag(lasting) === "UntilDispelled"
              ? undefined
              : numberFromQuintInt(
                  quintVariantValue(lasting, "Concentration"),
                  "lasting",
                ),
        };
      })
      .sort(byName),
    acting,
    slots: CASTERS.flatMap((caster) => {
      const left = quintStateRecord(slots.get(caster));
      return [
        numberFromQuintInt(left["three"], "three"),
        numberFromQuintInt(left["four"], "four"),
      ];
    }),
    studies: names("qStudies"),
    moves: names("qMoves"),
  };
}

function creatures(raw: unknown): readonly Creature[] {
  const names = quintSet(raw, "creatures").map((name) =>
    stringLiteralValue(name, "creature", CREATURES),
  );
  return CREATURES.filter((creature) => names.includes(creature));
}

describe("illusory image focused MBT", () => {
  it(
    "matches production battles against bounded random MBT traces",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-illusory-image.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createIllusoryImageDriver(),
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
