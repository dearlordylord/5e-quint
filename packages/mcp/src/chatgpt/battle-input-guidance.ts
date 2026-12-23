import {
  BattleFillSchema,
  BattleHoleIdSchema,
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
  resolveLocalSchemaReference,
} from "../json-schema-sharing.ts";
import { frightenedSourceInputInstructions } from "./frightened-source-input-instructions.ts";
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
import { requestedSavingThrowValue } from "./battle-saving-throw-input-schema.ts";
import { battleAreaInputInstructions } from "./battle-area-input-instructions.ts";
import { d20RollModifierInstructions } from "./d20-roll-modifier-input-instructions.ts";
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
  return requestedSavingThrowValue(schema, hole, definitions);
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

function attackDiceInstructions(hole: BattleHole): readonly string[] {
  if (hole.kind !== "attackRoll" || hole.rollMode === undefined) return [];
  return [
    `The current attack roll mode is ${hole.rollMode}. Normal uses one natural d20; advantage/disadvantage uses two ordered natural d20 faces with that rollMode. Include the total after the attack bonus. Optional feature activations can change the mode; choose them before rolling.`,
  ];
}
function damageDiceInstructions(hole: BattleHole): readonly string[] {
  if (hole.kind !== "rolledDice" || !("damageDice" in hole)) return [];
  return [
    "Use exactly damageDice.groups in order as the groups for roll_dice, then return each group's natural faces in value[].results. These counts already include critical-hit doubling and the damage riders this hit gets (required ones and optional ones taken at the hit), and already leave out the Sneak Attack dice a chosen Cunning Strike effect removes: do not double them again, remove dice yourself, or add modifiers to faces.",
    "If a fill is rejected, repair it using the existing sampled faces; inspect the current request before drawing any missing dice. A rejected fill is not permission to reroll the pending damage.",
  ];
}
function candidateDiceInstructions(hole: BattleHole): readonly string[] {
  if (
    hole.kind !== "rolledDice" ||
    !("weaponDamageDiceRollChoiceProcedureRefs" in hole) ||
    hole.weaponDamageDiceRollChoiceProcedureRefs === undefined
  )
    return [];
  return [
    "The weapon damage dice-roll choice was taken at the hit, so supply its two candidate rolls and selected candidate together. The extra candidate rolls apply to the base weapon component; return the selected candidate as that component's value group and retain both candidates' actual faces.",
  ];
}

function heroicInspirationDamageInstructions(
  hole: BattleHole,
): readonly string[] {
  return [
    ...(hole.kind === "heroicInspirationDamageDieDecision"
      ? [
          "Choose keep to use the accepted damage roll. To reroll one die, copy that die’s groupIndex and dieIndex from the offered dice. Wait for the replacement roll request before rolling.",
        ]
      : []),
    ...(hole.kind === "heroicInspirationDamageDieReplacement"
      ? [
          `Roll one d${hole.dieSize} and submit its natural face as the value. Use that face even if it is lower or unchanged.`,
        ]
      : []),
  ];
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
    ...(hole.kind === "savingThrowOutcome"
      ? [
          "For every rolled Saving Throw, include d20TestRoll with the actual natural d20 result and succeeded after the target's modifiers. withoutRoll: true is only for a rules-supported outcome that required no roll; it is not a replacement for missing roll data.",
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
  if ("attachedMonsterReachRequest" in hole)
    return { request: hole.attachedMonsterReachRequest, count: exactly(1) };

  return {
    request:
      "targetSpatialFactRequest" in hole
        ? hole.targetSpatialFactRequest
        : undefined,
    count: { minItems: 1 },
  };
}

function requestedSpatialFacts(
  schema: McpOutputSchema,
  hole: BattleHole,
  definitions: McpOutputSchema,
): McpOutputSchema | undefined {
  const { request, count } = spatialFactRequest(hole);
  if (request === undefined) return undefined;
  const array = resolveLocalSchemaReference(schema, definitions);
  const facts = alternatives(record(array.items), definitions).filter((fact) =>
    hasKind(fact, request.kind, definitions),
  );
  if (facts.length === 0)
    throw new Error(
      "The canonical spatial fill must contain its requested fact.",
    );
  return {
    ...array,
    ...count,
    items: {
      anyOf: facts.map((fact) => ({
        ...fact,
        properties: {
          ...record(fact.properties),
          ...Object.fromEntries(
            Object.entries(request).map(([key, value]) => [
              key,
              { const: value },
            ]),
          ),
        },
      })),
    },
  };
}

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
  if (
    "targetSpatialFactRequest" in hole &&
    hole.targetSpatialFactRequest !== undefined
  )
    return [
      `Supply one spatialFacts entry matching targetSpatialFactRequest for each selected Saving Throw target, confirming that ${Match.value(
        hole.targetSpatialFactRequest,
      ).pipe(
        Match.discriminatorsExhaustive("kind")({
          unitFeatureVisibleTargetWithinRange: () =>
            "it is visible and within range",
          unitFeatureTargetWithinRange: () =>
            "it is within range; it need not be visible",
        }),
      )}.`,
    ];
  return hole.kind === "savingThrowOutcome"
    ? savingThrowSpatialInstructions(hole)
    : [];
}

/** Whose sight a choice of creature turns on, and when the table must place it. */
function targetSightInstructions(hole: BattleHole): readonly string[] {
  if (!("targetSightRequest" in hole) || hole.targetSightRequest === undefined)
    return [];
  const { kind, sightFactsRequiredFor } = hole.targetSightRequest;
  const required =
    sightFactsRequiredFor.length === 0
      ? ""
      : ` They are required for ${sightFactsRequiredFor.join(", ")}.`;
  return [
    Match.value(kind).pipe(
      Match.when(
        "actorSeesTarget",
        () =>
          `The acting creature must see each chosen target. When distance, cover, the sight line, light or obscurement could stop it, state the table's sightFacts for the target on that target's own spatialFacts entry.${required}`,
      ),
      Match.when(
        "targetSeesOrHearsActor",
        () =>
          `The chosen target must see or hear the acting creature. The target's range entry is always required. When the target hears the acting creature, add the hearing fact and no sightFacts are needed. Otherwise, when distance, cover, the sight line, light or obscurement could stop the target from seeing the acting creature, state the table's sightFacts for the acting creature on that range entry.${required}`,
      ),
      Match.exhaustive,
    ),
  ];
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
    ...("targetSpatialFactRequest" in hole &&
    hole.targetSpatialFactRequest !== undefined
      ? {
          required: [
            ...(Array.isArray(requested.required) ? requested.required : []),
            "spatialFacts",
          ],
        }
      : {}),
    properties: {
      ...properties,
      ...(spatialFacts === undefined ? {} : { spatialFacts }),
    },
  };
}

function narrowRequestedFill(
  requested: McpOutputSchema,
  hole: BattleHole,
  definitions: McpOutputSchema,
  requestedRelationship: boolean,
): McpOutputSchema {
  const spatial = requestedSpatialFill(requested, hole, definitions);
  const properties = record(spatial.properties);
  return {
    ...spatial,
    properties: {
      ...properties,
      kind: { const: hole.kind },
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
    (branch) => hasKind(branch, hole.kind, canonicalDefinitions),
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
  const narrowed = requestedMembers.map((requested) =>
    narrowRequestedFill(requested, hole, definitions, requestedRelationship),
  );
  return [
    {
      holeId: hole.holeId,
      valuePath: "fill" as const,
      fillSchema: omitUnreferencedDefinitions({
        type: "object",
        ...fillAlternatives(narrowed, distanceFirst),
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
        ...damageDiceInstructions(hole),
        ...candidateDiceInstructions(hole),
        ...battleAreaInputInstructions(hole),
        ...spatialFactInstructions(hole),
        ...targetSightInstructions(hole),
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
