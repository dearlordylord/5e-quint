import { Result, Schema } from "effect";
import { describe, expect, it } from "vitest";

import flamingSphere from "../../content/flaming_sphere.json";
import fogCloud from "../../content/fog_cloud.json";
import prismaticWall from "../../content/prismatic_wall.json";
import wallOfFire from "../../content/wall_of_fire.json";
import wallOfForce from "../../content/wall_of_force.json";
import windWall from "../../content/wind_wall.json";
import { AreaShapeDescriptorSchema, decodeUnitRecordSync } from "./schema.ts";

const decodeArea = Schema.decodeUnknownResult(AreaShapeDescriptorSchema);
const encodeArea = Schema.encodeSync(AreaShapeDescriptorSchema);

const wholeDistance = { kind: "line", lengthFeet: 60, widthFeet: 10 };
const wall = {
  kind: "wall_volume",
  maxLengthFeet: 100,
  maxHeightFeet: 10,
  thicknessFeet: 2.08333e-2,
};
const ring = {
  kind: "wall_ring",
  maxDiameterFeet: 20,
  maxHeightFeet: 20,
  thicknessFeet: 1,
};
const areaCluster = {
  kind: "sphere_cluster",
  count: 4,
  radiusFeet: 40,
  overlapResolution: "affect_once",
};
const scaledRadius = {
  kind: "linear_per_level",
  axis: "slot",
  base: 20,
  perLevel: 20,
  startingAtLevel: 1,
};
const largest = Number.MAX_SAFE_INTEGER;

describe("spell area measurements", () => {
  it.each([
    { input: flamingSphere, shape: { kind: "sphere", radiusFeet: 2.5 } },
    { input: fogCloud, shape: { kind: "sphere", radiusFeet: scaledRadius } },
    {
      input: prismaticWall,
      shape: {
        kind: "choice",
        options: [
          {
            ...wall,
            maxLengthFeet: 90,
            maxHeightFeet: 30,
            thicknessFeet: 8.33333e-2,
          },
          { kind: "sphere", radiusFeet: 15 },
        ],
      },
    },
    {
      input: wallOfFire,
      shape: {
        kind: "choice",
        options: [
          { ...wall, maxLengthFeet: 60, maxHeightFeet: 20, thicknessFeet: 1 },
          ring,
        ],
      },
    },
    {
      input: windWall,
      shape: {
        ...wall,
        maxLengthFeet: 50,
        maxHeightFeet: 15,
        thicknessFeet: 1,
      },
    },
    {
      input: wallOfForce,
      shape: {
        kind: "choice",
        options: [wall, { kind: "sphere", radiusFeet: 10 }],
      },
    },
  ])("decodes the authored $input.name area", ({ input, shape }) => {
    expect(decodeUnitRecordSync(input)).toMatchObject({
      kind: "spell",
      mechanics: { attachment: { value: { kind: "area", shape } } },
    });
  });

  it.each([
    { kind: "sphere", radiusFeet: 2.5 },
    { kind: "sphere", radiusFeet: scaledRadius },
    wall,
    {
      ...wall,
      maxLengthFeet: 90,
      maxHeightFeet: 30,
      thicknessFeet: 8.33333e-2,
    },
    ring,
    { ...wholeDistance, lengthFeet: largest, widthFeet: 1 },
    { ...areaCluster, count: 1 },
    { ...areaCluster, count: largest },
    {
      kind: "circle",
      radiusFeet: { ...scaledRadius, perLevel: 0, startingAtLevel: 9 },
    },
  ])("preserves the encoded shape %j", (input) => {
    const parsed = decodeArea(input);
    expect(Result.isSuccess(parsed)).toBe(true);
    if (Result.isSuccess(parsed))
      expect(encodeArea(parsed.success)).toEqual(input);
  });

  it.each([
    { ...wholeDistance, lengthFeet: -1 },
    { ...wholeDistance, widthFeet: 0 },
    { ...wholeDistance, widthFeet: 1.5 },
    { ...wholeDistance, lengthFeet: largest + 1 },
    { kind: "sphere", radiusFeet: -2.5 },
    { kind: "sphere", radiusFeet: Infinity },
    { kind: "sphere", radiusFeet: 0 },
    { ...wall, thicknessFeet: 0 },
    { ...ring, maxDiameterFeet: 0 },
    { ...ring, maxHeightFeet: 2.5 },
    { ...wall, maxHeightFeet: 2.5 },
    { ...wall, thicknessFeet: largest + 1 },
    { ...areaCluster, count: -1 },
    { ...areaCluster, count: 0 },
    { ...areaCluster, count: 1.5 },
    { ...areaCluster, count: largest + 1 },
    { kind: "sphere", radiusFeet: { ...scaledRadius, base: 2.5 } },
    { kind: "sphere", radiusFeet: { ...scaledRadius, perLevel: -1 } },
    { kind: "sphere", radiusFeet: { ...scaledRadius, perLevel: 1.5 } },
    { kind: "sphere", radiusFeet: { ...scaledRadius, startingAtLevel: 0 } },
  ])("rejects an invalid encoded shape %j", (input) => {
    expect(Result.isFailure(decodeArea(input))).toBe(true);
  });
});
