import {
  BattleHoleSchema,
  battleExecutionScopeOrdinal,
  battleId,
  battleProcedureExecutionRef,
  battleStatBlockExecutionScopeRef,
  combatantId,
  type BattleHole,
  type BattleSpellAreaInputRequest,
  type BattleSpellSavingThrowOutcomeHole,
} from "@dnd/battle-runtime";
import {
  BattleInputGuidanceSchema,
  battleInputGuidance,
} from "./battle-input-guidance.ts";
import { PHANTASM_REACH_INSTRUCTION } from "../battle-table-fact-instructions.ts";
import { battleAreaInputInstructions } from "./battle-area-input-instructions.ts";
import {
  difficultyClass,
  movementFeet,
  NonNegativeInteger,
} from "@dnd/shared/types";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { Result, Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  createDraft2020JsonSchemaValidator,
  requireJsonSchema,
} from "../../test-support/json-schema.ts";

const actorId = combatantId("synthetic-area-caster");
const sourceProcedureRef = battleProcedureExecutionRef(
  battleStatBlockExecutionScopeRef(
    battleId("synthetic-area-guidance"),
    actorId,
    battleExecutionScopeOrdinal(0),
  ),
  NonNegativeInteger(0),
);
const holeBase = {
  kind: "savingThrowOutcome",
  holeId: holeId("synthetic-area-save"),
  holeInstanceKey: holeInstanceKey("synthetic-area-save-instance"),
  label: "Synthetic area save",
  sourceProcedureRef,
  ability: "dex",
  dc: { kind: "fixed", dc: 13 },
  areaChoices: [],
  targetRollModes: [],
  targetBonuses: [],
  targetAutomaticFailures: [],
} as const;
function areaHole(
  kind: BattleSpellAreaInputRequest["kind"],
): BattleSpellSavingThrowOutcomeHole {
  return { ...holeBase, outcomeTargeting: "area", areaInput: { kind } };
}
function guidanceFor(kind: BattleSpellAreaInputRequest["kind"]) {
  const [guidance] = battleInputGuidance(areaHole(kind));
  if (guidance === undefined) throw new Error("Expected area guidance.");
  return guidance;
}
function validateArea(kind: BattleSpellAreaInputRequest["kind"]) {
  const validate = createDraft2020JsonSchemaValidator().getValidator(
    requireJsonSchema(guidanceFor(kind).fillSchema, "Current area fill"),
  );
  return (area: unknown) =>
    validate({
      kind: "savingThrowOutcome",
      holeId: holeBase.holeId,
      value: {
        area,
        outcomes: [
          {
            targetId: "synthetic-area-target",
            succeeded: false,
            d20TestRoll: { tag: "single", naturalD20: 6 },
          },
        ],
      },
    });
}
const areaBase = {
  originAnchorId: actorId,
  affectedTargetIds: ["synthetic-area-target"],
};

const pointAreaBase = {
  originAnchor: { kind: "tableSelectedPoint" },
  affectedTargetIds: areaBase.affectedTargetIds,
};

describe("Battle area input guidance", () => {
  it("pins independent Sphere membership to the discovered mechanics", () => {
    const sphereFactRequest = {
      kind: "magicActionAreaSaveDamageHealingTargetsInSphere",
      actorId,
      sourceProcedureRef,
      originWithinRangeFeet: movementFeet(60),
      radiusFeet: movementFeet(10),
    } as const;
    const hole = {
      kind: "targetSpatialFacts",
      holeId: holeBase.holeId,
      holeInstanceKey: holeBase.holeInstanceKey,
      label: "Synthetic Sphere membership",
      requiresTableSpatialFact: true,
      sphereFactRequest,
    } satisfies BattleHole;
    expect(
      Result.isSuccess(Schema.decodeUnknownResult(BattleHoleSchema)(hole)),
    ).toBe(true);
    const [guidance] = battleInputGuidance(hole);
    if (guidance === undefined)
      throw new Error("Expected membership guidance.");
    const validate = createDraft2020JsonSchemaValidator().getValidator(
      requireJsonSchema(guidance.fillSchema, "Sphere membership fill"),
    );
    const fact = { ...sphereFactRequest, targetIds: [actorId] };
    const fill = {
      kind: "targetSpatialFacts",
      holeId: hole.holeId,
      spatialFacts: [fact],
    };
    expect(validate(fill).valid).toBe(true);
    expect(validate({ ...fill, spatialFacts: [] }).valid).toBe(false);
    expect(
      validate({ ...fill, spatialFacts: [{ ...fact, targetIds: [] }] }).valid,
    ).toBe(false);
    expect(validate({ ...fill, spatialFacts: [fact, fact] }).valid).toBe(false);
    expect(
      validate({ ...fill, spatialFacts: [{ ...fact, radiusFeet: 20 }] }).valid,
    ).toBe(false);
    expect(
      validate({
        ...fill,
        spatialFacts: [{ ...fact, actorId: "another-actor" }],
      }).valid,
    ).toBe(false);
    expect(JSON.stringify(guidance.fillSchema)).not.toContain(
      "unitFeatureVisibleTargetWithinRange",
    );
    expect(guidance.instructions.join(" ")).toContain(
      "The battle asks this first; it then asks for the Saving Throws",
    );
  });

  it("pins the size-change space answer to the requested size", () => {
    const sizeChangeSpaceRequest = {
      kind: "ongoingFeatureSizeChangeSpace",
      actorId,
      sourceProcedureRef,
      size: "large",
    } as const;
    const hole = {
      kind: "targetSpatialFacts",
      holeId: holeBase.holeId,
      holeInstanceKey: holeBase.holeInstanceKey,
      label: "Synthetic size change space",
      requiresTableSpatialFact: true,
      sizeChangeSpaceRequest,
    } satisfies BattleHole;
    expect(
      Result.isSuccess(Schema.decodeUnknownResult(BattleHoleSchema)(hole)),
    ).toBe(true);
    const [guidance] = battleInputGuidance(hole);
    if (guidance === undefined)
      throw new Error("Expected size change space guidance.");
    const validate = createDraft2020JsonSchemaValidator().getValidator(
      requireJsonSchema(guidance.fillSchema, "Size change space fill"),
    );
    const fact = { ...sizeChangeSpaceRequest, bigEnough: false };
    const fill = {
      kind: "targetSpatialFacts",
      holeId: hole.holeId,
      spatialFacts: [fact],
    };
    expect(validate(fill).valid).toBe(true);
    expect(
      validate({ ...fill, spatialFacts: [{ ...fact, bigEnough: true }] }).valid,
    ).toBe(true);
    expect(validate({ ...fill, spatialFacts: [] }).valid).toBe(false);
    expect(validate({ ...fill, spatialFacts: [fact, fact] }).valid).toBe(false);
    expect(
      validate({ ...fill, spatialFacts: [{ ...fact, size: "huge" }] }).valid,
    ).toBe(false);
    expect(
      validate({
        ...fill,
        spatialFacts: [{ ...fact, actorId: "another-actor" }],
      }).valid,
    ).toBe(false);
    expect(JSON.stringify(guidance.fillSchema)).not.toContain(
      "magicActionAreaSaveDamageHealingTargetsInSphere",
    );
    expect(guidance.instructions.join(" ")).toContain(
      "matching sizeChangeSpaceRequest",
    );
  });

  it.each([
    ["attachedMonsterReachRequest", "monsterDetacherWithin5Feet"],
    ["mountReachRequest", "mountWithin5Feet"],
  ] as const)("pins the answer to the creatures in %s", (field, kind) => {
    const fact = {
      kind,
      actorId,
      targetId: combatantId("synthetic-reached-creature"),
    } as const;
    const hole = {
      kind: "targetSpatialFacts",
      holeId: holeBase.holeId,
      holeInstanceKey: holeBase.holeInstanceKey,
      label: "Synthetic reach of another creature",
      requiresTableSpatialFact: true,
      [field]: fact,
    } as BattleHole;
    expect(
      Result.isSuccess(Schema.decodeUnknownResult(BattleHoleSchema)(hole)),
    ).toBe(true);
    const [guidance] = battleInputGuidance(hole);
    if (guidance === undefined) throw new Error("Expected reach guidance.");
    const validate = createDraft2020JsonSchemaValidator().getValidator(
      requireJsonSchema(guidance.fillSchema, "Reach fill"),
    );
    const fill = (spatialFacts: readonly object[]) => ({
      kind: "targetSpatialFacts",
      holeId: hole.holeId,
      spatialFacts,
    });

    expect(validate(fill([fact])).valid).toBe(true);
    expect(validate(fill([])).valid).toBe(false);
    expect(validate(fill([fact, fact])).valid).toBe(false);
    expect(
      validate(fill([{ ...fact, targetId: "another-monster" }])).valid,
    ).toBe(false);
    expect(guidance.instructions.join(" ")).toContain(`matching ${field}`);
  });

  it.each([
    ["monsterDetacherWithin5Feet", "within 5 feet of the attached monster"],
    ["woundStancherWithin5Feet", "within 5 feet of the wounded"],
    [
      "spellRestraintEscapeActorWithinTargetReach",
      "within reach of the restrained",
    ],
  ] as const)(
    "pins a helper's check to the creatures of its %s fact",
    (kind, instruction) => {
      const helperReachRequest = {
        kind,
        actorId,
        targetId: combatantId("synthetic-helped-creature"),
      } as const;
      const ownCheck = {
        kind: "abilityCheck",
        holeId: holeBase.holeId,
        holeInstanceKey: holeBase.holeInstanceKey,
        label: "Synthetic helping check",
        ability: "str",
        skill: "athletics",
        dc: difficultyClass(13),
      } as const satisfies BattleHole;
      const hole = { ...ownCheck, helperReachRequest } satisfies BattleHole;
      expect(Schema.decodeUnknownSync(BattleHoleSchema)(hole)).toEqual(hole);
      const contract = (asked: BattleHole) => {
        const [guidance] = battleInputGuidance(asked);
        if (guidance === undefined)
          throw new Error("Expected ability check guidance.");
        const validate = createDraft2020JsonSchemaValidator().getValidator(
          requireJsonSchema(guidance.fillSchema, "Ability check fill"),
        );
        return {
          instructions: guidance.instructions.join(" "),
          accepts: (spatialFacts?: readonly object[]) =>
            validate({
              kind: "abilityCheck",
              holeId: hole.holeId,
              value: { total: 15 },
              ...(spatialFacts === undefined ? {} : { spatialFacts }),
            }).valid,
        };
      };
      const { instructions, accepts } = contract(hole);

      expect(instructions).toContain(instruction);
      expect(accepts([helperReachRequest])).toBe(true);
      expect(accepts()).toBe(false);
      expect(accepts([])).toBe(false);
      expect(
        accepts([{ ...helperReachRequest, targetId: "another-creature" }]),
      ).toBe(false);
      expect(contract(ownCheck).accepts()).toBe(true);
      expect(contract(ownCheck).instructions).not.toContain(
        "helperReachRequest",
      );
    },
  );

  it("pins the attacker's distance answer to the two creatures asked about", () => {
    const meleeAttackerDistanceRequest = {
      kind: "meleeAttackerDistance",
      attackerId: actorId,
      targetId: combatantId("synthetic-hit-creature"),
    } as const;
    const hole = {
      kind: "targetSpatialFacts",
      holeId: holeBase.holeId,
      holeInstanceKey: holeBase.holeInstanceKey,
      label: "Synthetic attacker distance",
      requiresTableSpatialFact: true,
      meleeAttackerDistanceRequest,
    } satisfies BattleHole;
    expect(
      Result.isSuccess(Schema.decodeUnknownResult(BattleHoleSchema)(hole)),
    ).toBe(true);
    const [guidance] = battleInputGuidance(hole);
    if (guidance === undefined)
      throw new Error("Expected attacker distance guidance.");
    const validate = createDraft2020JsonSchemaValidator().getValidator(
      requireJsonSchema(guidance.fillSchema, "Attacker distance fill"),
    );
    const fact = { ...meleeAttackerDistanceRequest, distanceFeet: 5 };
    const fill = {
      kind: "targetSpatialFacts",
      holeId: hole.holeId,
      spatialFacts: [fact],
    };
    expect(validate(fill).valid).toBe(true);
    expect(validate({ ...fill, spatialFacts: [] }).valid).toBe(false);
    expect(validate({ ...fill, spatialFacts: [fact, fact] }).valid).toBe(false);
    expect(
      validate({
        ...fill,
        spatialFacts: [{ ...fact, attackerId: "another-actor" }],
      }).valid,
    ).toBe(false);
    expect(guidance.instructions.join(" ")).toContain(
      "matching meleeAttackerDistanceRequest",
    );
  });

  it("takes the damage Reactions' facts beside where the phantasm is", () => {
    const targetId = combatantId("synthetic-phantasm-target");
    const phantasmReachRequest = {
      kind: "phantasmReach",
      casterId: actorId,
      targetId,
      sourceProcedureRef,
    } as const;
    const reactionFact = {
      kind: "damageSourceWithinReactionRange",
      reactorId: targetId,
      damageSourceId: actorId,
      sourceProcedureRef,
      rangeFeet: movementFeet(60),
    } as const;
    const hole = {
      kind: "targetSpatialFacts",
      holeId: holeBase.holeId,
      holeInstanceKey: holeBase.holeInstanceKey,
      label: "Synthetic phantasm reach",
      requiresTableSpatialFact: true,
      phantasmReachRequest,
      damageTakenReactionRequests: [
        { ...reactionFact, requiresVisibleSource: true },
      ],
    } satisfies BattleHole;
    const [guidance] = battleInputGuidance(hole);
    if (guidance === undefined) throw new Error("Expected phantasm guidance.");
    const validate = createDraft2020JsonSchemaValidator().getValidator(
      requireJsonSchema(guidance.fillSchema, "Phantasm reach fill"),
    );
    const accepts = (...spatialFacts: readonly unknown[]) =>
      validate({ kind: hole.kind, holeId: hole.holeId, spatialFacts }).valid;
    const reach = { ...phantasmReachRequest, dangerous: true, distanceFeet: 5 };
    expect(accepts(reach)).toBe(true);
    expect(accepts(reach, { ...reactionFact, reactorCanSeeSource: true })).toBe(
      true,
    );
    expect(accepts()).toBe(false);
    expect(accepts({ ...reach, targetId: actorId })).toBe(false);
    expect(guidance.instructions).toContain(PHANTASM_REACH_INSTRUCTION);
  });

  it("requires the requested visibility witness and excludes unrelated spatial families", () => {
    const targetSpatialFactRequest = {
      kind: "unitFeatureVisibleTargetWithinRange",
      actorId,
      sourceProcedureRef,
      rangeFeet: movementFeet(60),
    } as const;
    const hole = {
      ...holeBase,
      targetIds: [actorId],
      targetSpatialFactRequest,
    } satisfies BattleHole;
    const [guidance] = battleInputGuidance(hole);
    if (guidance === undefined)
      throw new Error("Expected visibility guidance.");
    const validate = createDraft2020JsonSchemaValidator().getValidator(
      requireJsonSchema(guidance.fillSchema, "Visible target fill"),
    );
    const fill = {
      kind: "savingThrowOutcome",
      holeId: hole.holeId,
      value: {
        outcomes: [{ targetId: actorId, succeeded: false, withoutRoll: true }],
      },
      spatialFacts: [{ ...targetSpatialFactRequest, targetId: actorId }],
    };
    expect(validate(fill).valid).toBe(true);
    const { spatialFacts: _omitted, ...missing } = fill;
    expect(validate(missing).valid).toBe(false);
    expect(
      validate({
        ...fill,
        spatialFacts: [{ ...fill.spatialFacts[0], rangeFeet: 30 }],
      }).valid,
    ).toBe(false);
    expect(JSON.stringify(guidance.fillSchema)).not.toContain(
      "magicActionAreaSaveDamageHealingTargetsInSphere",
    );
  });

  it("asks for sightFacts of the targets whose sight they settle", () => {
    const targetSpatialFactRequest = {
      kind: "unitFeatureVisibleTargetWithinRange",
      actorId,
      sourceProcedureRef,
      rangeFeet: movementFeet(60),
    } as const;
    const guidanceRequiring = (
      sightFactsRequiredFor: readonly (typeof actorId)[],
    ) => {
      const [guidance] = battleInputGuidance({
        ...holeBase,
        targetIds: [actorId],
        targetSpatialFactRequest,
        targetSightRequest: {
          kind: "actorSeesTarget",
          actorId,
          sightFactsRequiredFor,
        },
      } satisfies BattleHole);
      if (guidance === undefined) throw new Error("Expected sight guidance.");
      return guidance;
    };
    const required = guidanceRequiring([actorId]);
    expect(required.instructions).toContain(
      `The acting creature must see each chosen target. When distance, cover, the sight line, light or obscurement could stop it, state the table's sightFacts for the target on that target's own spatialFacts entry. They are required for ${actorId}.`,
    );
    expect(guidanceRequiring([]).instructions.join(" ")).not.toContain(
      "They are required for",
    );

    const validate = createDraft2020JsonSchemaValidator().getValidator(
      requireJsonSchema(required.fillSchema, "Seen target fill"),
    );
    const fillWith = (sightFacts: object) => ({
      kind: "savingThrowOutcome",
      holeId: holeBase.holeId,
      value: {
        outcomes: [{ targetId: actorId, succeeded: false, withoutRoll: true }],
      },
      spatialFacts: [
        { ...targetSpatialFactRequest, targetId: actorId, sightFacts },
      ],
    });
    const sightFacts = {
      distanceFeet: 30,
      cover: "none",
      hasSightLine: true,
      illumination: "darkness",
    };
    expect(validate(fillWith(sightFacts)).valid).toBe(true);
    const { cover: _omitted, ...withoutCover } = sightFacts;
    expect(validate(fillWith(withoutCover)).valid).toBe(false);
  });

  it("asks for the range entry, then hearing or sight, when the target must perceive the actor", () => {
    const [guidance] = battleInputGuidance({
      kind: "targetChoice",
      holeId: holeBase.holeId,
      holeInstanceKey: holeBase.holeInstanceKey,
      label: "Bardic Inspiration target",
      choices: [actorId],
      requiresTableSpatialFact: true,
      targetSightRequest: {
        kind: "targetSeesOrHearsActor",
        actorId,
        sightFactsRequiredFor: [],
      },
    } satisfies BattleHole);
    expect(guidance?.instructions).toContain(
      "The chosen target must see or hear the acting creature. The target's range entry is always required. When the target hears the acting creature, add one entry matching targetHearingFactRequest with the target's targetId, and no sightFacts are needed. Otherwise, when distance, cover, the sight line, light or obscurement could stop the target from seeing the acting creature, state the table's sightFacts for the acting creature on that range entry.",
    );
  });

  it("asks for range alone when the request needs no sight", () => {
    const hole = {
      ...holeBase,
      targetIds: [actorId],
      targetSpatialFactRequest: {
        kind: "unitFeatureTargetWithinRange",
        actorId,
        sourceProcedureRef,
        rangeFeet: movementFeet(30),
      },
    } satisfies BattleHole;
    const [guidance] = battleInputGuidance(hole);
    if (guidance === undefined) throw new Error("Expected range guidance.");

    expect(guidance.instructions.join(" ")).toContain(
      "confirming that it is within range; it need not be visible.",
    );
    expect(guidance.instructions.join(" ")).not.toContain("is visible and");
  });

  it("returns the canonical required ignition shape and explicit empty-object answer", () => {
    const guidance = guidanceFor("pointOriginSphereSaveDamageArea");
    const validate = validateArea("pointOriginSphereSaveDamageArea");
    expect(guidance).toMatchObject({
      holeId: holeBase.holeId,
      valuePath: "fill",
    });
    expect(guidance.instructions.join(" ")).toContain(
      "objectIgnitionFacts: []",
    );
    expect(guidance.instructions.join(" ")).toContain("table confirms");
    expect(validate(pointAreaBase).valid).toBe(false);
    expect(
      validate({ ...pointAreaBase, kind: "pointOriginSphereSaveDamageArea" })
        .valid,
    ).toBe(false);
    expect(
      validate({
        ...pointAreaBase,
        kind: "pointOriginSphereSaveDamageArea",
        objectIgnitionFacts: [],
      }).valid,
    ).toBe(true);
    for (const kind of [
      "flammableUnattended",
      "notFlammable",
      "wornOrCarried",
    ]) {
      expect(
        validate({
          ...pointAreaBase,
          kind: "pointOriginSphereSaveDamageArea",
          objectIgnitionFacts: [
            { objectId: "synthetic-area-object", disposition: { kind } },
          ],
        }).valid,
      ).toBe(true);
    }
    expect(
      Result.isSuccess(
        Schema.decodeUnknownResult(BattleInputGuidanceSchema)(guidance),
      ),
    ).toBe(true);
  });

  it("keeps object damage and forced-movement input branches distinct", () => {
    const objectDamage = validateArea("pointOriginSphereObjectDamageArea");
    expect(
      objectDamage({
        ...pointAreaBase,
        kind: "pointOriginSphereObjectDamageArea",
        nonmagicalUnattendedObjectDamageFacts: [],
      }).valid,
    ).toBe(true);
    expect(
      objectDamage({
        ...pointAreaBase,
        kind: "pointOriginSphereSaveDamageArea",
        objectIgnitionFacts: [],
      }).valid,
    ).toBe(false);
    const push = validateArea("selfOriginCubePushArea");
    expect(push({ ...areaBase, kind: "selfOriginCubePushArea" }).valid).toBe(
      false,
    );
    expect(
      push({
        ...pointAreaBase,
        kind: "pointOriginSphereObjectDamageArea",
        nonmagicalUnattendedObjectDamageFacts: [],
      }).valid,
    ).toBe(false);
  });

  it("keeps basic area membership separate from staged-condition evidence", () => {
    expect(validateArea("areaMembership")(areaBase).valid).toBe(true);
    const stagedArea = {
      ...areaBase,
      stagedConditionAutomaticSuccessFacts: [
        { kind: "doesNotSleep", targetId: "synthetic-area-target" },
      ],
    };
    expect(validateArea("areaMembership")(stagedArea).valid).toBe(false);
    expect(
      validateArea("stagedConditionAreaMembership")(stagedArea).valid,
    ).toBe(true);
  });

  it("asks for the caster's view of a point it must see", () => {
    const validate = validateArea("visiblePointSphereArea");
    const area = { ...areaBase, kind: "visiblePointSphereArea" };
    expect(validate(area).valid).toBe(false);
    expect(
      validate({
        ...area,
        casterSightFacts: {
          distanceFeet: 30,
          cover: "none",
          hasSightLine: true,
          illumination: "brightLight",
        },
      }).valid,
    ).toBe(true);
    expect(
      battleAreaInputInstructions(areaHole("visiblePointSphereArea")).join(" "),
    ).toContain("casterSightFacts");
  });

  it("keeps the complete fill contract specific to the requested area membership", () => {
    const fill = {
      kind: "savingThrowOutcome",
      holeId: holeBase.holeId,
      value: {
        area: {
          ...areaBase,
          stagedConditionAutomaticSuccessFacts: [
            { kind: "doesNotSleep", targetId: areaBase.affectedTargetIds[0] },
          ],
        },
        outcomes: [
          {
            targetId: areaBase.affectedTargetIds[0],
            succeeded: true,
            d20TestRoll: { tag: "single", naturalD20: 18 },
          },
        ],
      },
    };
    for (const [kind, accepted] of [
      ["areaMembership", false],
      ["stagedConditionAreaMembership", true],
    ] as const) {
      const input = battleInputGuidance(areaHole(kind))[0];
      if (input === undefined)
        throw new Error("Expected current fill guidance.");
      const validate = createDraft2020JsonSchemaValidator().getValidator(
        requireJsonSchema(input.fillSchema, "area fill"),
      );
      expect(validate(fill).valid).toBe(accepted);
    }
  });

  it("asks the table for the Sphere of a thrown item, and none in an Antimagic Field", () => {
    const {
      sourceProcedureRef: _spell,
      areaChoices: _areas,
      ...save
    } = holeBase;
    const [input] = battleInputGuidance({
      ...save,
      targetIds: [actorId],
      areaInput: {
        kind: "pointOriginSphereSaveDamageArea",
        rangeFeet: movementFeet(60),
        radiusFeet: movementFeet(20),
      },
    });
    const told = input?.instructions.join(" ");
    expect(told).toContain(
      "a point within areaInput.rangeFeet of the acting creature, computes the Sphere of areaInput.radiusFeet around it",
    );
    expect(told).toContain("inside an Antimagic Field, nothing detonates");
  });

  it("rejects single-target requests with area requirements and areas without requirements", () => {
    const decode = Schema.decodeUnknownResult(BattleHoleSchema, {
      onExcessProperty: "error",
    });
    expect(
      Result.isFailure(decode({ ...holeBase, outcomeTargeting: "area" })),
    ).toBe(true);
    expect(
      Result.isFailure(
        decode({
          ...holeBase,
          outcomeTargeting: "singleTarget",
          areaInput: { kind: "pointOriginSphereSaveDamageArea" },
        }),
      ),
    ).toBe(true);
    for (const outcomeTargeting of ["singleTarget", "targetList"] as const) {
      const hole = {
        ...holeBase,
        outcomeTargeting,
      } satisfies BattleSpellSavingThrowOutcomeHole;
      expect(battleAreaInputInstructions(hole)).toEqual([]);
      const [input] = battleInputGuidance(hole);
      if (input === undefined)
        throw new Error("Expected non-area fill guidance.");
      const validate = createDraft2020JsonSchemaValidator().getValidator(
        requireJsonSchema(input.fillSchema, "Non-area save fill"),
      );
      const fill = {
        kind: "savingThrowOutcome",
        holeId: hole.holeId,
        value: {
          outcomes: [
            {
              targetId: "synthetic-area-target",
              succeeded: false,
              d20TestRoll: { tag: "single", naturalD20: 6 },
            },
          ],
        },
      };
      expect(validate(fill).valid).toBe(true);
      expect(
        validate({ ...fill, value: { ...fill.value, area: areaBase } }).valid,
      ).toBe(false);
    }
  });
});
