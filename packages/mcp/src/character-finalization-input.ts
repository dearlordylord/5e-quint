import {
  equippedWeaponBattleBlockersOutput,
  type EquippedWeaponBattleBlockersSchema,
} from "./equipped-weapon-battle-blockers.ts";
import type { CharacterBattleSpellSupportSchema } from "./character-battle-spell-support-schema.ts";
import {
  CIRCLE_LAND_ARGUMENT,
  FIENDISH_RESILIENCE_ARGUMENT,
  INITIALIZATION_ARGUMENTS,
  KNOWN_FORMS_ARGUMENT,
  type InitializationArgument,
  type FinalizationInputGuidance,
} from "./character-finalization-input-guidance.ts";
import { characterBattleSpellSupportOutput } from "./character-battle-spell-support-output.ts";
import {
  characterBuildDruidWildShapeFacts,
  type CharacterBuild,
  type CharacterBuildDruidWildShapeFacts,
  type CharacterDraftId,
  type CreationFinalizationResult,
} from "@dnd/character-creation-runtime";
import {
  characterSheetConstructionIssuesSummary,
  createFreshCharacterSheet,
  druidCircleLandChoicesForBuild,
  fiendishResilienceDamageTypeChoicesForBuild,
} from "@dnd/character-sheet-runtime";
import { Hp, type DamageType } from "@dnd/shared/types";
import type { DruidCircleLandChoice } from "@dnd/surface/surface/types";
import { Result, Schema } from "effect";

import type { McpPlaySessionRoot } from "./composition-root.ts";
import {
  FinalizeCharacterArgsSchema,
  type CharacterToolCall,
} from "./character-tool-input.ts";
import { characterIdFromDraftId } from "./session-store.ts";
import { StatBlockId } from "@dnd/shared/game-facts";
import { errorContent } from "./tool-content.ts";
import { mcpObjectJsonSchema, type ToolError } from "./schema-codec.ts";

export function characterFinalizationInput(input: {
  readonly root: Pick<McpPlaySessionRoot, "unitLibrary">;
  readonly draftId: CharacterDraftId;
  readonly finalization: CreationFinalizationResult;
}): Result.Result<FinalizationInputGuidance, ToolError> {
  if (input.finalization.tag !== "ready") return Result.succeed(null);
  const build = input.finalization.build;
  const land = druidCircleLandChoicesForBuild({
    build,
    unitLibrary: input.root.unitLibrary,
  });
  const wildShape = characterBuildDruidWildShapeFacts({
    build,
    unitLibrary: input.root.unitLibrary,
  });
  const resilience = fiendishResilienceDamageTypeChoicesForBuild({
    build,
    unitLibrary: input.root.unitLibrary,
  });
  if (Result.isFailure(land))
    return initializationDiscoveryFailure(land.failure);
  if (Result.isFailure(wildShape))
    return initializationDiscoveryFailure(wildShape.failure);
  if (Result.isFailure(resilience))
    return initializationDiscoveryFailure(resilience.failure);
  const weaponBlockers = equippedWeaponBattleBlockersOutput({
    build,
    unitLibrary: input.root.unitLibrary,
  });
  if (Result.isFailure(weaponBlockers))
    return initializationDiscoveryFailure(weaponBlockers.failure);
  return Result.succeed(
    characterSheetInitializationCall({
      draftId: input.draftId,
      land: land.success,
      knownForms: wildShape.success?.knownFormRoster,
      resilienceDamageTypes: resilience.success,
      equippedWeaponBattleBlockers: weaponBlockers.success,
      classSpellBattleSupport: characterBattleSpellSupportOutput({
        build,
        unitLibrary: input.root.unitLibrary,
      }),
    }),
  );
}

function classSpellBattleSupportInstructions(
  support: typeof CharacterBattleSpellSupportSchema.Type,
): readonly string[] {
  if (support.length === 0) return [];
  return [
    "Review classSpellBattleSupport before planning an encounter. It covers selected class cantrips, prepared spells, and the spells a class feature always prepares, not execution outside Battle.",
    ...(support.some(({ tag }) => tag === "admitted")
      ? [
          "Admitted mechanics still require live targets, resources, timing, and other casting conditions; use available Battle acts during play.",
        ]
      : []),
    ...(support.some(({ tag }) => tag === "notBattleOwned")
      ? [
          "For planWithoutBattleCasting, retain the selection for other uses and choose a tactic that does not require casting it in Battle.",
        ]
      : []),
    ...(support.some(({ tag }) => tag === "rejected")
      ? [
          "A rejected procedure is a Battle entry blocker: choosing another tactic does not allow this character to enter Battle. Creation tools cannot revise existing preparation choices in place. Only if the caller explicitly chooses a separate alternative build, use create_character_draft and select its preparation there, retaining the original draft or sheet.",
        ]
      : []),
    ...(support.some(({ tag }) => tag === "spellRecordUnavailable")
      ? [
          "For resolveSpellRecordAvailability, the catalog has no record of the spell. The character enters Battle without that spell, and the table plays it.",
        ]
      : []),
  ];
}

function initializationRequirements(input: {
  readonly land: readonly DruidCircleLandChoice[] | undefined;
  readonly knownForms:
    | CharacterBuildDruidWildShapeFacts["knownFormRoster"]
    | undefined;
  readonly resilienceDamageTypes: readonly DamageType[] | undefined;
}) {
  const { land, knownForms, resilienceDamageTypes } = input;
  const notRequired = {
    schema: Schema.optionalKey(Schema.Never),
    instruction: undefined,
  };
  return {
    [CIRCLE_LAND_ARGUMENT]:
      land === undefined
        ? notRequired
        : {
            schema: Schema.Struct({ land: Schema.Literals(land) }),
            instruction:
              "Choose the initial Circle Spells land explicitly. It is retained Character Sheet state and can change when a Long Rest finishes; it is not a permanent build choice. Its Circle Spells aren't in this review's classSpellBattleSupport yet. After finalization, inspect_character_session names the land and its Circle Spells in druidCircleLand and lists them in classSpellBattleSupport.",
          },
    [KNOWN_FORMS_ARGUMENT]:
      knownForms === undefined
        ? notRequired
        : {
            schema: Schema.Array(StatBlockId).check(
              Schema.isMinLength(knownForms.count),
              Schema.isMaxLength(knownForms.count),
              Schema.isUnique(),
            ),
            instruction: `Choose ${knownForms.count} distinct known ${knownForms.creatureType} forms from list_stat_blocks, each with Challenge Rating at most ${knownForms.maxChallengeRating}; Fly Speed is ${knownForms.flySpeed}. Supply their canonical Stat Block ids.`,
          },
    [FIENDISH_RESILIENCE_ARGUMENT]:
      resilienceDamageTypes === undefined
        ? notRequired
        : {
            schema: Schema.Struct({
              damageType: Schema.Literals(resilienceDamageTypes),
            }),
            instruction:
              "Choose the damage type Fiendish Resilience resists: a new character has already rested. It is retained Character Sheet state and can change when a Short or Long Rest finishes. A Warlock who gains level 10 in play has none until the next rest.",
          },
  } as const satisfies Record<
    InitializationArgument,
    { readonly schema: unknown; readonly instruction: string | undefined }
  >;
}

function characterSheetInitializationCall(input: {
  readonly draftId: CharacterDraftId;
  readonly classSpellBattleSupport: typeof CharacterBattleSpellSupportSchema.Type;
  readonly equippedWeaponBattleBlockers: typeof EquippedWeaponBattleBlockersSchema.Type;
  readonly land: readonly DruidCircleLandChoice[] | undefined;
  readonly knownForms:
    | CharacterBuildDruidWildShapeFacts["knownFormRoster"]
    | undefined;
  readonly resilienceDamageTypes: readonly DamageType[] | undefined;
}): Exclude<FinalizationInputGuidance, null> {
  const requirements = initializationRequirements(input);
  const argumentsSchema = mcpObjectJsonSchema(
    Schema.Struct({
      ...FinalizeCharacterArgsSchema.fields,
      draftId: Schema.Literal(input.draftId),
      druidCircleLand: requirements.druidCircleLand.schema,
      druidWildShapeKnownFormStatBlockIds:
        requirements.druidWildShapeKnownFormStatBlockIds.schema,
      fiendishResilience: requirements.fiendishResilience.schema,
    }),
  );
  const required = INITIALIZATION_ARGUMENTS.flatMap((argument) => {
    const { instruction } = requirements[argument];
    return instruction === undefined ? [] : [{ argument, instruction }];
  });
  const instructions = [
    "Review equippedWeaponBattleBlockers before planning an encounter. Ownership and equipping remain valid for noncombat use; resolve any listed Battle-entry blockers using their nextStep guidance.",
    ...classSpellBattleSupportInstructions(input.classSpellBattleSupport),
    "The Character Build is complete. This schema describes the operation arguments for finalize_character; add the current playSessionId when invoking the hosted tool. Supply these initialization choices to create the in-play Character Sheet; no additional creation-hole fills are needed.",
    ...required.map(({ instruction }) => instruction),
  ];
  const requiredArguments = required.map(({ argument }) => argument);
  const [first, ...rest] = requiredArguments;
  return first === undefined
    ? {
        phase: "ready",
        tool: "finalize_character",
        argumentsSchema,
        instructions,
        classSpellBattleSupport: input.classSpellBattleSupport,
        equippedWeaponBattleBlockers: input.equippedWeaponBattleBlockers,
      }
    : {
        phase: "initializationRequired",
        requiredArguments: [first, ...rest],
        tool: "finalize_character",
        argumentsSchema,
        instructions,
        classSpellBattleSupport: input.classSpellBattleSupport,
        equippedWeaponBattleBlockers: input.equippedWeaponBattleBlockers,
      };
}

function initializationDiscoveryFailure(issue: { readonly message: string }) {
  return Result.fail(
    errorContent(
      "Character Sheet initialization requirements could not be discovered.",
      {
        code: "CHARACTER_INITIALIZATION_DISCOVERY_FAILED",
        message: issue.message,
        issue,
      },
    ),
  );
}

export function createCharacterSheetForFinalization(input: {
  readonly root: McpPlaySessionRoot;
  readonly args: Extract<
    CharacterToolCall,
    { readonly name: "finalize_character" }
  >["args"];
  readonly build: CharacterBuild;
}) {
  const finalizationInput = characterFinalizationInput({
    root: input.root,
    draftId: input.args.draftId,
    finalization: { tag: "ready", build: input.build },
  });
  if (Result.isFailure(finalizationInput))
    return Result.fail(finalizationInput.failure);
  const guidance = finalizationInput.success;
  if (guidance?.phase === "initializationRequired") {
    const missingArguments = guidance.requiredArguments.filter(
      (field) => input.args[field] === undefined,
    );
    if (missingArguments.length > 0) {
      return Result.fail(
        errorContent(
          "The Character Build is complete, but Character Sheet initialization choices are required.",
          {
            code: "CHARACTER_INITIALIZATION_REQUIRED",
            missingArguments,
            finalizationInput: guidance,
          },
        ),
      );
    }
  }
  return Result.mapError(
    createFreshCharacterSheet({
      characterId: characterIdFromDraftId(input.args.draftId),
      build: input.build,
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
      unitLibrary: input.root.unitLibrary,
      statBlockCatalog: input.root.statBlockCatalog,
      ...(input.args.druidCircleLand === undefined
        ? {}
        : { druidCircleLand: input.args.druidCircleLand }),
      ...(input.args.druidWildShapeKnownFormStatBlockIds === undefined
        ? {}
        : {
            druidWildShapeKnownFormStatBlockIds:
              input.args.druidWildShapeKnownFormStatBlockIds,
          }),
      ...(input.args.fiendishResilience === undefined
        ? {}
        : { fiendishResilience: input.args.fiendishResilience }),
    }),
    (issues) =>
      errorContent("Character finalization session failed.", {
        code: "CHARACTER_SESSION_INVALID",
        message: characterSheetConstructionIssuesSummary(issues),
        finalizationInput: guidance,
      }),
  );
}
