// The table's answers about areas: where one is, and what a save finds in it.
import {
  battleLineDirectionId,
  type BattleFill,
  type CombatantId,
} from "@dnd/battle-runtime";
import { movementFeet } from "@dnd/shared/types";
import { Match } from "effect";
import {
  AREA_ID,
  CASTER,
  PICKED,
  POSITION_ID,
  SEEN,
  UNSEEN,
  nearWithin,
  viewOfPoint,
  world,
  type Asked,
} from "./facts.test-support.ts";
import type { Handling } from "./handling.test-support.ts";

type BattleSpellAreaIdentityChoice = Extract<
  BattleFill,
  { readonly kind: "spellAreaChoice" }
>["value"];

type BattleSavingThrowOutcomeValue = Extract<
  BattleFill,
  { readonly kind: "savingThrowOutcome" }
>["value"];

type AreaQuestion = Asked<"spellAreaChoice">;
type Sight = typeof SEEN | typeof UNSEEN;
export const DIRECTION = battleLineDirectionId("north");
const POINT = { kind: "tableSelectedPoint" } as const;
const placed = { areaId: AREA_ID, originAnchor: POINT };

const cylinders = (sight: Sight): readonly BattleSpellAreaIdentityChoice[] => [
  {
    kind: "unanchoredPointOriginCylinderArea",
    areaId: AREA_ID,
    casterSightFacts: viewOfPoint(sight),
  },
  { kind: "anchoredPointOriginCylinderArea", ...placed },
];
const groundSquares = (
  sight: Sight,
): readonly BattleSpellAreaIdentityChoice[] => [
  {
    kind: "unanchoredPointOriginGroundSquareArea",
    areaId: AREA_ID,
    casterSightFacts: viewOfPoint(sight),
  },
  { kind: "anchoredPointOriginGroundSquareArea", ...placed },
  { kind: "persistentAreaTraitArea", ...placed },
];
const spheres = (): readonly BattleSpellAreaIdentityChoice[] => [
  { kind: "persistentAreaTraitArea", ...placed },
  {
    kind: "magicalDarknessArea",
    ...placed,
    spellCreatedLightOverlaps: [],
  },
  { kind: "unanchoredPointOriginSphereArea", areaId: AREA_ID },
  { kind: "anchoredPointOriginSphereArea", ...placed },
  { kind: "soundlessArea", areaId: AREA_ID, insideIds: [PICKED] },
  { kind: "movementCostArea", areaId: AREA_ID },
];
const sunlight = (): readonly BattleSpellAreaIdentityChoice[] => [
  {
    kind: "sunlightArea",
    origin: { kind: "point", areaId: AREA_ID },
    spellCreatedDarknessOverlaps: [],
  },
];
const selfEmanations = (): readonly BattleSpellAreaIdentityChoice[] => [
  {
    kind: "casterDesignatedSelfEmanationArea",
    areaId: AREA_ID,
    unaffectedCreatureIds: [],
  },
  { kind: "selfEmanationArea", areaId: AREA_ID },
  {
    kind: "magicSuppressionSelfEmanation",
    areaId: AREA_ID,
    auraMembership: {
      kind: "magicSuppressionEmanationMembership",
      originIncluded: true,
      nonOriginCombatantIds: [],
    },
    affectedOngoingSpellEffects: [],
  },
];

const wards = (
  {
    creatureTypeChoices,
    rangeFeet,
  }: Extract<
    AreaQuestion["area"],
    { readonly kind: "creatureTypeWardedCylinder" }
  >,
  sight: Sight,
): readonly BattleSpellAreaIdentityChoice[] => [
  {
    kind: "creatureTypeWardedArea",
    areaId: AREA_ID,
    casterSightFacts: {
      ...viewOfPoint(sight),
      distanceFeet: nearWithin(rangeFeet),
    },
    creatureTypes: creatureTypeChoices,
    direction: "keepsOut",
    insideIds: [CASTER],
  },
];

const areasOf = (
  { area }: AreaQuestion,
  sight: Sight,
): readonly BattleSpellAreaIdentityChoice[] =>
  Match.value(area).pipe(
    Match.discriminatorsExhaustive("kind")({
      pointOriginSphere: spheres,
      pointOrObjectOriginSphere: sunlight,
      pointOriginSphereDiameter: () => [
        { kind: "pointOriginSphereDiameterArea" as const, ...placed },
      ],
      pointOriginCylinder: () => cylinders(sight),
      pointOriginCube: () => [
        { kind: "pointOriginCubeArea" as const, ...placed },
        { kind: "persistentAreaTraitArea" as const, ...placed },
      ],
      pointOriginGroundSquare: () => groundSquares(sight),
      pointOriginWall: () => [
        { kind: "anchoredPointOriginWallArea" as const, ...placed },
      ],
      pointOriginDeflectingWall: () => [
        { kind: "anchoredPointOriginWallArea" as const, ...placed },
      ],
      creatureTypeWardedCylinder: (ward) => wards(ward, sight),
      visibleSpotCube: ({ rangeFeet }) => [
        {
          kind: "illusoryImage" as const,
          areaId: AREA_ID,
          casterSightFacts: {
            ...viewOfPoint(sight),
            distanceFeet: nearWithin(rangeFeet),
          },
        },
      ],
      selfOriginEmanation: selfEmanations,
      unoccupiedSpaceOriginEmanation: () => [
        {
          kind: "unoccupiedSpaceOriginEmanationArea" as const,
          areaId: AREA_ID,
          casterSightFacts: viewOfPoint(sight),
        },
      ],
    }),
  );

export function spellAreaChoice(question: AreaQuestion): Handling {
  const chosen = (value: BattleSpellAreaIdentityChoice): BattleFill => ({
    kind: "spellAreaChoice",
    holeId: question.holeId,
    value,
  });
  return world(
    areasOf(question, SEEN).map(chosen),
    areasOf(question, UNSEEN)
      .filter((area) => "casterSightFacts" in area)
      .map(chosen),
  );
}

type AreaChoice = Extract<
  BattleSavingThrowOutcomeValue,
  { readonly area: unknown }
>["area"];
type AreaInputKind = Extract<
  Asked<"savingThrowOutcome">,
  { readonly areaInput: unknown }
>["areaInput"]["kind"];
export type Caught = {
  readonly originAnchorId: CombatantId;
  readonly affectedTargetIds: readonly CombatantId[];
  /** Those who fail, and so are pushed by an area that pushes. */
  readonly failed: readonly CombatantId[];
};

const pushed = (failed: readonly CombatantId[], distance: number) =>
  failed.map((targetId) => ({
    targetId,
    disposition: {
      kind: "pushed" as const,
      distanceFeet: movementFeet(distance),
      destinationId: POSITION_ID,
      provokesOpportunityAttacks: false as const,
    },
  }));

/** The membership of an area in the shape the save asks for. */
export function caughtIn(kind: AreaInputKind, caught: Caught): AreaChoice {
  const { failed, originAnchorId, affectedTargetIds } = caught;
  const members = { originAnchorId, affectedTargetIds };
  const atPoint = { originAnchor: POINT, affectedTargetIds };
  return Match.value(kind).pipe(
    Match.when("areaMembership", () => members),
    Match.when("stagedConditionAreaMembership", () => members),
    Match.when("pointOriginSphereSaveDamageArea", (area) => ({
      kind: area,
      ...atPoint,
      objectIgnitionFacts: [],
    })),
    Match.when("pointOriginSphereObjectDamageArea", (area) => ({
      kind: area,
      ...atPoint,
      nonmagicalUnattendedObjectDamageFacts: [],
    })),
    Match.when("visiblePointSphereArea", (area) => ({
      kind: area,
      ...members,
      casterSightFacts: viewOfPoint(SEEN),
    })),
    Match.when("selfOriginCubePushArea", (area) => ({
      kind: area,
      ...members,
      creaturePushes: pushed(failed, 10),
      unsecuredObjectPushes: [],
      audibleBoom: {
        sound: "thunderous boom" as const,
        audibleRadiusFeet: movementFeet(300),
      },
    })),
    Match.when("saveGatedTargetProjectionArea", (area) => ({
      kind: area,
      ...members,
      affectedObjectIds: [],
    })),
    Match.when("saveGatedAreaControlArea", (area) => ({
      kind: area,
      ...members,
      cubeSideFeet: 30 as const,
      affectedCreatureWitnesses: affectedTargetIds.map((targetId) => ({
        targetId,
        inCube: true as const,
        canSeePattern: true as const,
      })),
    })),
    Match.when("saveGatedTurnConstraintBundleArea", (area) => ({
      kind: area,
      ...members,
      cubeSideFeet: 40 as const,
      affectedCreatureWitnesses: affectedTargetIds.map((targetId) => ({
        targetId,
        inCube: true as const,
        chosenByCaster: true as const,
      })),
    })),
    Match.when("persistentAreaSaveConditionArea", (area) => ({
      kind: area,
      ...members,
      areaId: AREA_ID,
    })),
    Match.when("directionalPersistentAreaArea", (area) => ({
      kind: area,
      ...members,
      areaId: AREA_ID,
      directionId: DIRECTION,
      creaturePushes: pushed(failed, 15),
    })),
    Match.exhaustive,
  );
}
