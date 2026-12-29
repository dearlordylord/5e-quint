import type { MovementFeet } from "@dnd/shared/types";
import type { SpellRecord } from "@dnd/surface/surface/types";
import type { IllusoryImageActiveEffect } from "./active-effect/types.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { illusoryImages } from "./battle-reducer/illusory-image.ts";
import {
  answered,
  askedHole,
  begun,
  openedPlay,
  submitToBattle,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { POINT_IN_PLAIN_VIEW } from "./call-lightning.test-support.ts";
import type { BattleIllusoryImageChoice } from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import { battleAreaId, combatantId, type CombatantId } from "./identity.ts";
import type {
  BattleFill,
  BattleHole,
  BattleRuntimeSession,
  BattleState,
} from "./index.ts";
import { settledSession, takes } from "./resilient-sphere.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  decodeSpellRecordForTest,
  movementFeet,
  spellAct,
  spellRecord,
} from "./unit-profile-admission.test-support.ts";

export const majorImageSpellId = "major_image";
export const imageAreaId = battleAreaId("image");
export const imageBystanderId = combatantId("illusory-image-bystander");

type SpellBattleInput = Partial<Parameters<typeof spellBattle>[0]>;
type OngoingMechanics = Extract<
  SpellRecord["mechanics"],
  { readonly family: "ongoing_effect" }
>;

/** A caster of the spells, then a target, then a bystander. */
export function imageBattle(
  otherSpells: readonly SpellRecord[] = [],
  input: SpellBattleInput = {},
): BattleRuntimeSession {
  return spellBattle({
    spellSlots: [
      { spellLevel: 3, count: 3 },
      { spellLevel: 4, count: 3 },
      { spellLevel: 5, count: 1 },
    ],
    extraTargetIds: [imageBystanderId],
    ...input,
    preparedSpells: [spellRecord(majorImageSpellId), ...otherSpells],
  });
}

export function ongoingMechanics(spellId: string): OngoingMechanics {
  const { mechanics } = spellRecord(spellId);
  if (mechanics.family !== "ongoing_effect")
    throw new Error(`Expected ${spellId} to have an ongoing effect.`);
  return mechanics;
}

/** Another spell with the same procedure and none of Major Image's numbers. */
export function smallerImageSpell(): SpellRecord {
  const record = spellRecord(majorImageSpellId);
  const mechanics = ongoingMechanics(majorImageSpellId);
  return decodeSpellRecordForTest({
    ...record,
    id: "synthetic_smaller_image",
    name: "Smaller Image",
    provenance: { kind: "synthetic-test", section: "smaller image" },
    mechanics: {
      ...mechanics,
      range: { kind: "point", feet: 30 },
      duration: {
        kind: "slot_tiered",
        base: { kind: "concentration", upTo: { unit: "minute", amount: 1 } },
        tiers: [
          {
            atSlot: 5,
            duration: { kind: "timed", value: { unit: "hour", amount: 1 } },
          },
        ],
      },
      attachment: {
        kind: "hole",
        holeId: "smaller_image_spot",
        label: "spot",
        value: {
          kind: "area",
          origin: { kind: "visible_point_within_range" },
          shape: { kind: "cube", sideFeet: 5 },
        },
      },
      operations: mechanics.operations.map((operation) =>
        operation.effect.kind === "ability_check_gate"
          ? {
              ...operation,
              effect: { ...operation.effect, ability: "wis", skill: "insight" },
            }
          : operation,
      ),
    },
  });
}

type ImageChoice = Partial<BattleIllusoryImageChoice>;

/** The spot the image appears at, as the table answers it. */
export function imageFill(
  { holeId }: Pick<BattleHole, "holeId">,
  choice: ImageChoice = {},
): BattleFill {
  return {
    kind: "spellAreaChoice",
    holeId,
    value: {
      kind: "illusoryImage",
      areaId: imageAreaId,
      casterSightFacts: {
        ...POINT_IN_PLAIN_VIEW,
        distanceFeet: movementFeet(20),
      },
      ...choice,
    },
  };
}

/** The casting, with its question of the image's spot open. */
export const startsImage = (
  session: BattleRuntimeSession,
  slotLevel: 3 | 4 | 5 = 3,
  spellId: string = majorImageSpellId,
): BattlePlay =>
  begun(openedPlay(session), spellAct({ session, spellId, slotLevel }));

/** What the battle says to this spot. */
export function tryImage(play: BattlePlay, choice: ImageChoice = {}) {
  return tryAnswer(play, imageFill(askedHole(play, "spellAreaChoice"), choice));
}

/** The battle once the image has appeared. */
export function castImage(
  session: BattleRuntimeSession,
  {
    slotLevel = 3,
    spellId,
    ...choice
  }: ImageChoice & {
    readonly slotLevel?: 3 | 4 | 5;
    readonly spellId?: string;
  } = {},
): BattleRuntimeSession {
  const play = startsImage(session, slotLevel, spellId);
  return settledSession(
    answered(play, imageFill(askedHole(play, "spellAreaChoice"), choice)),
  );
}

export function onlyImage(state: BattleState): IllusoryImageActiveEffect {
  const [image, ...others] = illusoryImages(state);
  if (image === undefined || others.length > 0)
    throw new Error(`Expected one image, got ${others.length}.`);
  return image;
}

export type StudySubject = Extract<
  BattleSubject,
  { readonly tag: "action"; readonly action: "studyIllusoryImage" }
>;
export type MoveSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "moveIllusoryImage";
  }
>;
export type ReportSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "reportIllusoryImageDiscerners";
  }
>;

export const isStudy = (subject: BattleSubject): subject is StudySubject =>
  subject.tag === "action" && subject.action === "studyIllusoryImage";
export const isMove = (subject: BattleSubject): subject is MoveSubject =>
  subject.tag === "runtimeCommand" && subject.command === "moveIllusoryImage";
export const isReport = (subject: BattleSubject): subject is ReportSubject =>
  subject.tag === "runtimeCommand" &&
  subject.command === "reportIllusoryImageDiscerners";

type MoveDistances = {
  readonly imageDistanceFeet?: MovementFeet;
  readonly newSpotDistanceFeet?: MovementFeet;
};

/** The distances asked about an image's move, close by unless they say more. */
export function moveFill(
  hole: BattleHole,
  {
    imageDistanceFeet = movementFeet(0),
    newSpotDistanceFeet = movementFeet(0),
  }: MoveDistances = {},
): BattleFill {
  if (!("illusoryImageMoveRequest" in hole))
    throw new Error("Expected the question of an image's move.");
  return {
    kind: "targetSpatialFacts",
    holeId: hole.holeId,
    spatialFacts: [
      {
        ...hole.illusoryImageMoveRequest,
        imageDistanceFeet,
        newSpotDistanceFeet,
      },
    ],
  };
}

/** What the battle says to this move of the actor's only image. */
export function tryMove(
  session: BattleRuntimeSession,
  distances: MoveDistances = {},
) {
  const play = takes(session, isMove);
  return tryAnswer(
    play,
    moveFill(askedHole(play, "targetSpatialFacts"), distances),
  );
}

/** The report of the creatures that see through this image. */
export function reportDiscerners(
  session: BattleRuntimeSession,
  { effectRef, sourceCombatantId }: IllusoryImageActiveEffect,
  discernedByIds: readonly CombatantId[],
  fills: readonly BattleFill[] = [],
) {
  return submitToBattle(session, null, {
    kind: "ordinarySubject",
    subject: {
      tag: "runtimeCommand",
      actorId: currentActorId(session.state),
      command: "reportIllusoryImageDiscerners",
      effectOwnerId: sourceCombatantId,
      effectRef,
      discernedByIds,
    },
    fills,
  });
}

/** Dispel Magic at the image itself. */
export function dispelEffectFill(
  hole: Extract<BattleHole, { readonly kind: "ongoingSpellTargetChoice" }>,
  effectRef: IllusoryImageActiveEffect["effectRef"],
): BattleFill {
  const target = {
    kind: "magicalEffect",
    effect: {
      kind: "spellActiveEffect",
      activeEffectKind: "illusoryImage",
      effectRef,
    },
  } as const;
  return {
    kind: "ongoingSpellTargetChoice",
    holeId: hole.holeId,
    value: target,
    spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
  };
}
