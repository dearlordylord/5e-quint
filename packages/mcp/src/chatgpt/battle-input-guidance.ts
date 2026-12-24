import {
  BattleFillSchema,
  BattleHoleIdSchema,
  type BattleFill,
  ALLOCATED_SPELL_DAMAGE_CHOICE_REJECTION_PRIORITY,
  type BattleHole,
  type BattleAllocatedSpellDamageRollHole,
  type BattleTargetSpatialFact,
} from "@dnd/battle-runtime";
import { Match, Option, Schema } from "effect";
import {
  isJsonSchemaObject as schemaObject,
  jsonSchemaRecord as record,
  jsonSchemaAlternatives as alternatives,
  jsonSchemaHasKind as hasKind,
  resolveLocalSchemaReference,
} from "../json-schema-sharing.ts";
import { abilityCheckAbilityInstructions } from "./ability-check-input-instructions.ts";
import { pinFact } from "./battle-target-fact-schema.ts";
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
import { battleAreaInputInstructions } from "./battle-area-input-instructions.ts";
import { d20RollModifierInstructions } from "./d20-roll-modifier-input-instructions.ts";
import {
  attackDiceInstructions,
  candidateDiceInstructions,
  damageDiceInstructions,
  heroicInspirationDamageInstructions,
} from "./dice-input-instructions.ts";
import { savingThrowInputInstructions } from "./saving-throw-input-instructions.ts";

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
      ? [
          "Use notAloft if the creature was on the ground, or canStopFall with the reason if the table confirms it can stop the fall. For cannotStopFall, include reactionSpellTargetFacts, using [] if there are no eligible Reaction targets.",
        ]
      : []),
    ...(isAllocatedSpellDamageRollHole(hole)
      ? [
          "Supply exactly one dice group per allocatedDamageDice.groups entry, in its target allocation order, then one per spellTargetDamageRiders entry if the hole lists any. Each group's results must contain that entry's dice count with natural faces from 1 through dieSize. A batched dice sample may be split into these groups without changing or rerolling its faces.",
        ]
      : []),
  ];
}
/** The spatial fact a hole asks for, and how many answers it takes. */
function spatialFactRequest(hole: BattleHole) {
  const exactly = (n: number) => ({ minItems: n, maxItems: n });
  if ("sphereFactRequest" in hole)
    return { request: hole.sphereFactRequest, count: exactly(1) };
  if ("sizeChangeSpaceRequest" in hole)
    return { request: hole.sizeChangeSpaceRequest, count: exactly(1) };
  if ("meleeAttackerDistanceRequest" in hole)
    return { request: hole.meleeAttackerDistanceRequest, count: exactly(1) };
  if ("noLeapTargetRequest" in hole)
    return { request: hole.noLeapTargetRequest, count: exactly(1) };
  if ("attachedMonsterReachRequest" in hole)
    return { request: hole.attachedMonsterReachRequest, count: exactly(1) };
  if (hole.kind === "abilityCheck")
    return { request: hole.helperReachRequest, count: exactly(1) };

  return {
    request:
      "targetSpatialFactRequest" in hole
        ? hole.targetSpatialFactRequest
        : undefined,
    count: { minItems: 1 },
  };
}

type SpatialFactRequest = {
  readonly kind: BattleTargetSpatialFact["kind"];
};

/** The fact schemas that answer a request, each field it states pinned. */
function requestedFactSchema(
  facts: readonly McpOutputSchema[],
  request: SpatialFactRequest,
  definitions: McpOutputSchema,
): McpOutputSchema {
  const requested = facts.filter((fact) =>
    hasKind(fact, request.kind, definitions),
  );
  if (requested.length === 0)
    throw new Error(
      "The canonical spatial fill must contain its requested fact.",
    );
  return { anyOf: requested.map((fact) => pinFact(fact, request)) };
}

function requestedSpatialFacts(
  schema: McpOutputSchema,
  hole: BattleHole,
  definitions: McpOutputSchema,
): McpOutputSchema | undefined {
  const { request, count } = spatialFactRequest(hole);
  if (request === undefined) return undefined;
  const array = resolveLocalSchemaReference(schema, definitions);
  const facts = alternatives(record(array.items), definitions);
  const required = requestedFactSchema(facts, request, definitions);
  const beside = [
    ...(hole.kind === "targetChoice" &&
    hole.targetHearingFactRequest !== undefined
      ? [requestedFactSchema(facts, hole.targetHearingFactRequest, definitions)]
      : []),
    ...(asksForDamageReactionFacts(hole)
      ? facts.filter((fact) =>
          hasKind(fact, "damageSourceWithinReactionRange", definitions),
        )
      : []),
  ];
  return {
    ...array,
    ...count,
    ...(beside.length === 0
      ? { items: required }
      : { contains: required, items: { anyOf: [required, ...beside] } }),
  };
}

/**
 * Whether a creature hit by this target's damage could react to it, so its
 * Reaction facts go beside the target's own fact.
 */
const asksForDamageReactionFacts = (hole: BattleHole): boolean =>
  "targetSpatialFactRequest" in hole &&
  "damageTakenReactionRequests" in hole &&
  hole.damageTakenReactionRequests !== undefined;

function spatialFactInstructions(hole: BattleHole): readonly string[] {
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
            "it is visible and within range",
          unitFeatureTargetWithinRange: () =>
            "it is within range; it need not be visible",
          magicActionHealingPoolTargetWithinRange: () =>
            "it is within range; it need not be visible",
          bardicInspirationTargetWithinRange: () => "it is within range",
          grappleTargetWithinReach: () => "it is within reach",
          shoveTargetWithinReach: () => "it is within reach",
          stagedConditionShakeAwakeActorWithin5Feet: () =>
            "it is within 5 feet of the acting creature",
          areaControlShakeAwakePhysicalReachability: () =>
            "the acting creature can reach it",
          heightenedStepOfTheWindCarryEligible: () =>
            "it is willing and within 5 feet; carriedCreatureId is its id",
        }),
      )}.`,
    ];
  return hole.kind === "savingThrowOutcome"
    ? savingThrowSpatialInstructions(hole)
    : [];
}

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
