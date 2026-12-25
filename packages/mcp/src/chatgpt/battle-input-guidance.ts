import {
  BattleFillSchema,
  BattleHoleIdSchema,
  type BattleFill,
  ALLOCATED_SPELL_DAMAGE_CHOICE_REJECTION_PRIORITY,
  type BattleHole,
  type BattleAllocatedSpellDamageRollHole,
} from "@dnd/battle-runtime";
import { Match, Option, Schema } from "effect";
import {
  isJsonSchemaObject as schemaObject,
  jsonSchemaRecord as record,
  jsonSchemaAlternatives as alternatives,
  jsonSchemaHasKind as hasKind,
} from "../json-schema-sharing.ts";
import { abilityCheckAbilityInstructions } from "./ability-check-input-instructions.ts";
import { frightenedSourceInputInstructions } from "./frightened-source-input-instructions.ts";
import { notTakenInputSchemas } from "./not-taken-input-schema.ts";
import { tableFactInputInstructions } from "./table-fact-input-instructions.ts";
import { declineAlternatives } from "./decline-at-target-input-schema.ts";
import { targetSightInstructions } from "./target-sight-input-instructions.ts";
import { targetInputSchemas } from "./battle-target-input-schema.ts";
import {
  mcpOutputJsonSchema,
  omitUnreferencedDefinitions,
  type McpOutputSchema,
} from "../schema-codec.ts";
import {
  requestedDiceValue,
  diceGroupsValue,
} from "./battle-dice-input-schema.ts";
import {
  requestedGrappleOutcomeValue,
  requestedSavingThrowValue,
} from "./battle-saving-throw-input-schema.ts";
import { GRANTED_FLIGHT_END_INSTRUCTION } from "../battle-table-fact-instructions.ts";
import { battleAreaInputInstructions } from "./battle-area-input-instructions.ts";
import { d20RollModifierInstructions } from "./d20-roll-modifier-input-instructions.ts";
import {
  attackDiceInstructions,
  candidateDiceInstructions,
  damageDiceInstructions,
  heroicInspirationDamageInstructions,
} from "./dice-input-instructions.ts";
import { savingThrowInputInstructions } from "./saving-throw-input-instructions.ts";
import { requestedSpatialFacts } from "./spatial-fact-input-schema.ts";

export const BattleInputGuidanceSchema = Schema.Struct({
  holeId: BattleHoleIdSchema,
  valuePath: Schema.Literal("fill"),
  fillSchema: Schema.Record(Schema.String, Schema.Unknown),
  instructions: Schema.Array(Schema.String),
});

function isAllocatedSpellDamageRollHole(
  hole: BattleHole,
): hole is BattleAllocatedSpellDamageRollHole {
  return (
    hole.kind === "rolledDice" &&
    "allocatedDamageDice" in hole &&
    hole.allocatedDamageDice !== undefined
  );
}
function requestedValue(
  schema: McpOutputSchema,
  hole: BattleHole,
  definitions: McpOutputSchema,
): McpOutputSchema {
  const dice = requestedDiceValue(schema, hole, definitions);
  if (Option.isSome(dice)) return dice.value;
  if (isAllocatedSpellDamageRollHole(hole))
    return allocatedDamageDiceValue(schema, hole, definitions);
  return hole.kind === "grappleOutcome"
    ? requestedGrappleOutcomeValue(schema, hole.mode, definitions)
    : requestedSavingThrowValue(schema, hole, definitions);
}

function allocatedDamageDiceValue(
  schema: McpOutputSchema,
  hole: BattleAllocatedSpellDamageRollHole,
  definitions: McpOutputSchema,
): McpOutputSchema {
  const allocated = hole.allocatedDamageDice.groups.map((group) => ({
    ...group,
    description: `Damage dice for allocated target ${group.targetId}.`,
  }));
  const curses = (hole.spellTargetDamageRiders ?? []).map(
    ({ targetCombatantId, damage }) => ({
      ...damage.expr,
      description: `Extra ${damage.damageType} dice of a curse on ${targetCombatantId}.`,
    }),
  );
  return diceGroupsValue(
    schema,
    [...allocated, ...curses],
    definitions,
    ({ description }) => description,
  );
}

function contextualInputInstructions(
  hole: BattleHole,
  context: {
    readonly distanceFirst: boolean;
    readonly requestedRelationship: boolean;
  },
): readonly string[] {
  const { distanceFirst, requestedRelationship } = context;
  return [
    ...(replacementTargetNeedsFreshProximity(hole)
      ? [
          "A newTarget outcome needs its own fresh rangedAttackEnemyProximity fact for the returned attack scope; do not reuse the original target's observation. Supply it with the replacement target facts in this same fill.",
        ]
      : []),
    ...(!distanceFirst
      ? []
      : [
          "For this attack target fill, put its required attackTargetDistance witness first in spatialFacts; optional table context may follow. This is the displayed fill format, not an order of game events. Compute distanceFeet from the actual layout.",
        ]),
    ...(requestedRelationship
      ? []
      : [
          "Omit relationshipFacts: this input does not request relationship facts.",
        ]),
    ...heroicInspirationDamageInstructions(hole),
    ...(hole.kind === "fallDamageLanding"
      ? [
          "Supply the table's raw fall damage before applying any mitigation. The result reports the effective damage.",
        ]
      : []),
    ...(hole.kind === "grantedFlightEndDisposition"
      ? [GRANTED_FLIGHT_END_INSTRUCTION]
      : []),
    ...(isAllocatedSpellDamageRollHole(hole)
      ? [
          "Supply exactly one dice group per allocatedDamageDice.groups entry, in its target allocation order, then one per spellTargetDamageRiders entry if the hole lists any. Each group's results must contain that entry's dice count with natural faces from 1 through dieSize. A batched dice sample may be split into these groups without changing or rerolling its faces.",
        ]
      : []),
  ];
}
function spatialFactInstructions(hole: BattleHole): readonly string[] {
  if ("sphereTargetsFactRequest" in hole)
    return [
      "Supply exactly one spatialFacts entry matching sphereTargetsFactRequest, with an areaId that the table gives the Sphere and targetIds, every chosen creature, all in that one Sphere, centered on a point the caster can see within the spell's range.",
    ];
  if ("sphereFactRequest" in hole)
    return [
      "Supply exactly one spatialFacts entry matching sphereFactRequest and all table-confirmed targetIds in that Sphere, including the healing target. Keep accepted Saving Throw outcomes and dice; this independent input supplies membership without replacing them.",
    ];
  if ("sizeChangeSpaceRequest" in hole)
    return [
      "Supply exactly one spatialFacts entry matching sizeChangeSpaceRequest, with bigEnough true when the table rules that the creature's space has room for it at that size and false when it doesn't.",
    ];
  if ("attachedMonsterReachRequest" in hole)
    return [
      "Supply exactly one spatialFacts entry matching attachedMonsterReachRequest, confirming that the creature is within 5 feet of the attached monster. Without that the creature can't detach it.",
    ];
  if ("targetRangeFactRequest" in hole)
    return [
      `Supply exactly one spatialFacts entry matching targetRangeFactRequest, confirming that the target is within ${hole.targetRangeFactRequest.rangeFeet} feet of the caster. Without that the caster can't move it.`,
    ];
  if ("meleeAttackerDistanceRequest" in hole)
    return [
      "Supply exactly one spatialFacts entry matching meleeAttackerDistanceRequest, with distanceFeet the table's distance between the two creatures.",
    ];
  return chosenTargetFactInstructions(hole);
}

/** What the table says of each chosen target, or of a saving throw's area. */
function chosenTargetFactInstructions(hole: BattleHole): readonly string[] {
  if (
    "targetSpatialFactRequest" in hole &&
    hole.targetSpatialFactRequest !== undefined
  )
    return [
      `Supply one spatialFacts entry matching targetSpatialFactRequest for each ${hole.kind === "savingThrowOutcome" ? "selected Saving Throw" : "chosen"} target, confirming that ${Match.value(
        hole.targetSpatialFactRequest,
      ).pipe(
        Match.discriminatorsExhaustive("kind")({
          unitFeatureVisibleTargetWithinRange: () =>
            "it is visible, within range and not behind Total Cover (a window it is seen through can give Total Cover)",
          unitFeatureTargetWithinRange: () =>
            "it is within range; it need not be visible",
          magicActionHealingPoolTargetWithinRange: () =>
            "it is within range; it need not be visible",
          bardicInspirationTargetWithinRange: () => "it is within range",
          fallingCreatureTargetWithinRange: () =>
            "it is within rangeFeet as it falls",
          ongoingSpellTargetWithinRange: () =>
            "it is within rangeFeet; target is a copy of value",
          spellManufacturedMetalObjectTarget: () =>
            "it is a manufactured metal object that the caster can see within rangeFeet; objectId is its id",
          spatialMeleeSpellAttackProxyTargetWithinReach: () =>
            "it is within reachFeet of the force; forcePositionId is the positionId that you gave the force, and cover is measured from there",
          spellObjectLightTarget: lightedObject,
          spellDistantObjectLightTarget: (request) =>
            `it is within ${request.rangeFeet} feet and ${lightedObject(request)}`,
          spellTouchedObjectTarget: () =>
            "the caster touches it; objectId is its id",
          spellDistantTouchedObjectTarget: ({ rangeFeet }) =>
            `it is within ${rangeFeet} feet; objectId is its id`,
          grappleTargetWithinReach: () => "it is within reach",
          shoveTargetWithinReach: () => "it is within reach",
          stagedConditionShakeAwakeActorWithin5Feet: () =>
            "it is within 5 feet of the acting creature",
          areaControlShakeAwakePhysicalReachability: () =>
            "the acting creature can reach it",
          heightenedStepOfTheWindCarryEligible: () =>
            "it is willing and within 5 feet; carriedCreatureId is its id",
          cleaveSecondTargetWithin5FeetOfFirstTarget: () =>
            "it is within 5 feet of the first target; secondTargetId is its id",
          attackTargetDistance: () =>
            "distanceFeet is its distance from the attacker now, after the move since the hit; a distance out of reach is an answer too",
          meleeRedirectTargetWithin5Feet: () =>
            "it is within 5 feet of sourceId",
          rangedRedirectTargetWithin60FeetWithoutTotalCover: () =>
            "it is within 60 feet of sourceId and not behind Total Cover from it",
          spawnedCompanionTouchSpellTarget: () =>
            "the familiar can deliver the touch to it; cover, if any, is the cover between the familiar and it",
          hordeBreakerSecondTargetEligible: () =>
            "it is within 5 feet of the original target and the attacker hasn't attacked it this turn; secondTargetId is its id",
        }),
      )}.`,
    ];
  return hole.kind === "savingThrowOutcome"
    ? savingThrowSpatialInstructions(hole)
    : [];
}

/** SRD 5.2.1 "Light". */
const lightedObject = ({ maxSize }: { readonly maxSize: string }): string =>
  `it is no larger than ${maxSize} and nobody but the caster wears or carries it; objectId is its id`;

function savingThrowSpatialInstructions(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
): readonly string[] {
  if (
    "areaInput" in hole &&
    hole.areaInput !== undefined &&
    "shapeChoices" in hole.areaInput
  )
    return [
      "Use the acting creature as originAnchorId. The table computes one of areaInput.shapeChoices and reports every affectedTargetId; geometry is not inferred by the engine.",
    ];
  if ("grantedAreaSaveDamageAction" in hole)
    return [
      hole.grantedAreaSaveDamageAction.area.kind === "attachedCreatureCone"
        ? "Use the acting creature as originAnchorId. The table computes the Cone with grantedAreaSaveDamageAction.area.lengthFeet and reports every affectedTargetId."
        : "Use the acting creature as originAnchorId. The table picks a point under the area grantedAreaSaveDamageAction.area.hostAreaId, computes the Sphere of grantedAreaSaveDamageAction.area.radiusFeet around it, and reports every affectedTargetId with casterSightFacts for the point.",
    ];
  return [];
}

function requestedFillValue(
  properties: McpOutputSchema,
  hole: BattleHole,
  definitions: McpOutputSchema,
): McpOutputSchema {
  return schemaObject(properties.value)
    ? { value: requestedValue(properties.value, hole, definitions) }
    : {};
}

function requestedSpatialFill(
  requested: McpOutputSchema,
  hole: BattleHole,
  definitions: McpOutputSchema,
): McpOutputSchema {
  const properties = record(requested.properties);
  const spatialFacts = schemaObject(properties.spatialFacts)
    ? requestedSpatialFacts(properties.spatialFacts, hole, definitions)
    : undefined;
  return {
    ...requested,
    ...(spatialFacts === undefined
      ? {}
      : {
          required: [
            ...new Set([
              ...(Array.isArray(requested.required) ? requested.required : []),
              "spatialFacts",
            ]),
          ],
        }),
    properties: {
      ...properties,
      ...(spatialFacts === undefined ? {} : { spatialFacts }),
    },
  };
}

type AnsweredHole = Exclude<BattleHole, { readonly kind: "interruptDecision" }>;

/** The kind of answer a question takes, which is its own except for the check of Dispel Magic. */
const fillKindFor = ({ kind }: AnsweredHole): BattleFill["kind"] =>
  kind === "spellcastingAbilityCheck" ? "abilityCheck" : kind;

function narrowRequestedFill(
  requested: McpOutputSchema,
  hole: AnsweredHole,
  definitions: McpOutputSchema,
  requestedRelationship: boolean,
): McpOutputSchema {
  const spatial = requestedSpatialFill(requested, hole, definitions);
  const properties = record(spatial.properties);
  return {
    ...spatial,
    properties: {
      ...properties,
      kind: { const: fillKindFor(hole) },
      holeId: { const: hole.holeId },
      ...requestedFillValue(properties, hole, definitions),
      ...("relationshipFacts" in properties && !requestedRelationship
        ? { relationshipFacts: false }
        : {}),
      ...(!isAllocatedSpellDamageRollHole(hole)
        ? {}
        : Object.fromEntries(
            ALLOCATED_SPELL_DAMAGE_CHOICE_REJECTION_PRIORITY.map(
              ({ field }) => [field, false],
            ),
          )),
    },
  };
}

function fillAlternatives(
  members: readonly McpOutputSchema[],
  distanceFirst: boolean,
): McpOutputSchema {
  if (!distanceFirst) return { anyOf: members };
  return members.length === 0 ? { not: {} } : { oneOf: members };
}

export function battleInputGuidance(hole: BattleHole) {
  if (hole.kind === "interruptDecision") return [];
  const canonical = mcpOutputJsonSchema(BattleFillSchema);
  const canonicalDefinitions = record(canonical.$defs);
  const members = alternatives(canonical, canonicalDefinitions).filter(
    (branch) => hasKind(branch, fillKindFor(hole), canonicalDefinitions),
  );
  if (members.length === 0)
    throw new Error("The canonical fill must contain the requested hole kind.");
  const requestedRelationship =
    "relationshipFactRequest" in hole &&
    hole.relationshipFactRequest !== undefined;
  const target =
    hole.kind === "targetChoice" ||
    hole.kind === "objectTargetChoice" ||
    hole.kind === "targetingSaveInterdictionOutcome"
      ? targetInputSchemas(members, hole, canonicalDefinitions)
      : { members, definitions: canonicalDefinitions, distanceFirst: false };
  const { members: requestedMembers, definitions, distanceFirst } = target;
  const narrowed = [
    ...requestedMembers.map((requested) =>
      narrowRequestedFill(requested, hole, definitions, requestedRelationship),
    ),
    ...notTakenInputSchemas(hole),
  ];
  return [
    {
      holeId: hole.holeId,
      valuePath: "fill" as const,
      fillSchema: omitUnreferencedDefinitions({
        type: "object",
        ...fillAlternatives(
          [
            ...narrowed,
            ...declineAlternatives(hole, canonical, canonicalDefinitions),
          ],
          distanceFirst,
        ),
        $defs: definitions,
      }),
      instructions: [
        "Submit one complete fill matching fillSchema to provide_battle_input. Supply only fields admitted by this request; do not copy optional facts from another action.",
        ...contextualInputInstructions(hole, {
          distanceFirst,
          requestedRelationship,
        }),
        ...attackDiceInstructions(hole),
        ...d20RollModifierInstructions(hole),
        ...abilityCheckAbilityInstructions(hole),
        ...damageDiceInstructions(hole),
        ...candidateDiceInstructions(hole),
        ...battleAreaInputInstructions(hole),
        ...spatialFactInstructions(hole),
        ...targetSightInstructions(hole),
        ...tableFactInputInstructions(hole),
        ...frightenedSourceInputInstructions(hole),
        ...savingThrowInputInstructions(hole),
      ],
    },
  ];
}
function replacementTargetNeedsFreshProximity(hole: BattleHole): boolean {
  return (
    hole.kind === "targetingSaveInterdictionOutcome" &&
    hole.replacementTargetKind === "attackRoll" &&
    (hole.attack?.targetConstraint.kind === "rangedRange" ||
      hole.spellTargetSpatialFactRequest
        ?.requiresEnemyProximityQualification === true)
  );
}
