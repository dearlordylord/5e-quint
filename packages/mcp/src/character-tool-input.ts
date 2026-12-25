import {
  characterDraftId,
  type CharacterDraftId,
} from "@dnd/character-creation-runtime";
import { characterId, type CharacterId } from "@dnd/battle-runtime";
import {
  StatBlockId,
  type StatBlockId as StatBlockIdType,
} from "@dnd/shared/game-facts";
import { Match, Result, Schema } from "effect";
import { DRUID_CIRCLE_LAND_CHOICES } from "@dnd/surface/surface/types";
import { DAMAGE_TYPES } from "@dnd/shared/types";
import type { CharacterSheetInput } from "@dnd/character-sheet-runtime";

import {
  decodeToolArgs,
  McpEmptyArgumentsSchema,
  mcpObjectJsonSchema,
  type ToolInputResult,
} from "./schema-codec.ts";
import {
  ApplyCharacterSessionOperationArgsSchema,
  type ApplyCharacterSessionOperationToolInput,
} from "./character-session-operation-tool-input.ts";
import {
  FillCreationHolesArgsSchema,
  decodeFillCreationHolesArgs,
  type FillCreationHolesToolInput,
} from "./character-creation-fill-tool-input.ts";
import {
  CHARACTER_SESSION_QUERY_TOOL_NAME,
  decodeQueryCharacterSessionArgs,
  type QueryCharacterSessionToolInput,
} from "./character-session-query-tool-input.ts";

const DraftIdArgsSchema = Schema.Struct({
  draftId: Schema.String.annotate({
    description: "Character Draft id returned by create_character_draft.",
  }),
});

const CharacterSessionIdArgsSchema = Schema.Struct({
  characterId: Schema.String.annotate({
    description:
      "Character Session id returned by finalize_character or list_characters.",
  }),
});

export const FinalizeCharacterArgsSchema = Schema.Struct({
  draftId: Schema.String.annotate({
    description: "Character Draft id returned by create_character_draft.",
  }),
  druidWildShapeKnownFormStatBlockIds: Schema.optionalKey(
    Schema.Array(StatBlockId).annotate({
      description:
        "Selected Beast Stat Block ids for a Druid Wild Shape character. Required when the finalized draft has Wild Shape.",
    }),
  ),
  druidCircleLand: Schema.optionalKey(
    Schema.Struct({
      land: Schema.Literals(DRUID_CIRCLE_LAND_CHOICES),
    }).annotate({
      description:
        "Initial retained land choice when the build grants Circle Spells. Follow finalizationInput.argumentsSchema; this choice can change after a Long Rest.",
    }),
  ),
  fiendishResilience: Schema.optionalKey(
    Schema.Struct({
      damageType: Schema.Literals(DAMAGE_TYPES),
    }).annotate({
      description:
        "Initial damage type, other than Force, that Fiendish Resilience resists. Follow finalizationInput.argumentsSchema; this choice can change after a Short or Long Rest.",
    }),
  ),
});

const CreateCharacterDraftArgsSchema = Schema.Struct({
  draftId: Schema.optionalKey(
    Schema.String.annotate({
      description:
        "Caller-provided Character Draft id. Omit to let the runtime assign one.",
    }),
  ),
});

export const characterToolNames = {
  createCharacterDraft: "create_character_draft",
  discoverCreationHoles: "get_character_creation_choices",
  fillCreationHoles: "apply_character_creation_choices",
  finalizeCharacter: "finalize_character",
  applyCharacterSessionOperation: "apply_character_session_operation",
  listCharacters: "list_characters",
  inspectCharacterSession: "inspect_character_session",
  queryCharacterSession: CHARACTER_SESSION_QUERY_TOOL_NAME,
} as const;
export const CHARACTER_TOOL_NAMES = [
  characterToolNames.createCharacterDraft,
  characterToolNames.discoverCreationHoles,
  characterToolNames.fillCreationHoles,
  characterToolNames.finalizeCharacter,
  characterToolNames.applyCharacterSessionOperation,
  characterToolNames.listCharacters,
  characterToolNames.inspectCharacterSession,
  characterToolNames.queryCharacterSession,
] as const;
export type CharacterToolName = (typeof CHARACTER_TOOL_NAMES)[number];

type CreateCharacterDraftToolInput = {
  readonly draftId?: CharacterDraftId;
};
type DraftIdToolInput = {
  readonly draftId: CharacterDraftId;
};
type FinalizeCharacterToolInput = {
  readonly draftId: CharacterDraftId;
  readonly druidWildShapeKnownFormStatBlockIds?: readonly StatBlockIdType[];
  readonly druidCircleLand?: NonNullable<
    CharacterSheetInput["druidCircleLand"]
  >;
  readonly fiendishResilience?: NonNullable<
    CharacterSheetInput["fiendishResilience"]
  >;
};
type EmptyToolInput = Record<string, never>;
type CharacterSessionIdToolInput = {
  readonly characterId: CharacterId;
};
export type CharacterToolCall =
  | {
      readonly name: typeof characterToolNames.createCharacterDraft;
      readonly args: CreateCharacterDraftToolInput;
    }
  | {
      readonly name: typeof characterToolNames.discoverCreationHoles;
      readonly args: DraftIdToolInput;
    }
  | {
      readonly name: typeof characterToolNames.fillCreationHoles;
      readonly args: FillCreationHolesToolInput;
    }
  | {
      readonly name: typeof characterToolNames.finalizeCharacter;
      readonly args: FinalizeCharacterToolInput;
    }
  | {
      readonly name: typeof characterToolNames.applyCharacterSessionOperation;
      readonly args: ApplyCharacterSessionOperationToolInput;
    }
  | {
      readonly name: typeof characterToolNames.listCharacters;
      readonly args: EmptyToolInput;
    }
  | {
      readonly name: typeof characterToolNames.inspectCharacterSession;
      readonly args: CharacterSessionIdToolInput;
    }
  | {
      readonly name: typeof characterToolNames.queryCharacterSession;
      readonly args: QueryCharacterSessionToolInput;
    };

export const draftIdInputSchema = mcpObjectJsonSchema(DraftIdArgsSchema);
export const finalizeCharacterInputSchema = mcpObjectJsonSchema(
  FinalizeCharacterArgsSchema,
);
export const createCharacterDraftInputSchema = mcpObjectJsonSchema(
  CreateCharacterDraftArgsSchema,
);
export const fillCreationHolesInputSchema = mcpObjectJsonSchema(
  FillCreationHolesArgsSchema,
);
export const applyCharacterSessionOperationInputSchema = mcpObjectJsonSchema(
  Schema.toType(ApplyCharacterSessionOperationArgsSchema),
);
export const emptyInputSchema = mcpObjectJsonSchema(McpEmptyArgumentsSchema);
export const characterSessionIdInputSchema = mcpObjectJsonSchema(
  CharacterSessionIdArgsSchema,
);

export function decodeCharacterToolCall(input: {
  readonly name: CharacterToolName;
  readonly args: unknown;
}): ToolInputResult<CharacterToolCall> {
  return Match.value(input.name).pipe(
    Match.when(characterToolNames.createCharacterDraft, () =>
      Result.map(decodeCreateCharacterDraftArgs(input.args), (args) => ({
        name: characterToolNames.createCharacterDraft,
        args,
      })),
    ),
    Match.when(characterToolNames.discoverCreationHoles, () =>
      Result.map(
        decodeDraftIdArg(input.args, characterToolNames.discoverCreationHoles),
        (draftId) => ({
          name: characterToolNames.discoverCreationHoles,
          args: { draftId },
        }),
      ),
    ),
    Match.when(characterToolNames.fillCreationHoles, () =>
      Result.map(
        decodeFillCreationHolesArgs(
          input.args,
          characterToolNames.fillCreationHoles,
        ),
        (args) => ({
          name: characterToolNames.fillCreationHoles,
          args,
        }),
      ),
    ),
    Match.when(characterToolNames.finalizeCharacter, () =>
      Result.map(decodeFinalizeCharacterArgs(input.args), (args) => ({
        name: characterToolNames.finalizeCharacter,
        args,
      })),
    ),
    Match.when(characterToolNames.applyCharacterSessionOperation, () =>
      Result.map(
        decodeApplyCharacterSessionOperationArgs(input.args),
        (args) => ({
          name: characterToolNames.applyCharacterSessionOperation,
          args,
        }),
      ),
    ),
    Match.when(characterToolNames.listCharacters, () =>
      Result.map(decodeEmptyArgs(input.args), (args) => ({
        name: characterToolNames.listCharacters,
        args,
      })),
    ),
    Match.when(characterToolNames.inspectCharacterSession, () =>
      Result.map(
        decodeToolArgs(
          CharacterSessionIdArgsSchema,
          input.args,
          characterToolNames.inspectCharacterSession,
        ),
        (args) => ({
          name: characterToolNames.inspectCharacterSession,
          args: { characterId: characterId(args.characterId) },
        }),
      ),
    ),
    Match.when(characterToolNames.queryCharacterSession, () =>
      Result.map(decodeQueryCharacterSessionArgs(input.args), (args) => ({
        name: characterToolNames.queryCharacterSession,
        args,
      })),
    ),
    Match.exhaustive,
  );
}

function decodeApplyCharacterSessionOperationArgs(
  args: unknown,
): ToolInputResult<ApplyCharacterSessionOperationToolInput> {
  return decodeToolArgs(
    Schema.toType(ApplyCharacterSessionOperationArgsSchema),
    args,
    characterToolNames.applyCharacterSessionOperation,
  );
}

function decodeCreateCharacterDraftArgs(
  args: unknown,
): ToolInputResult<CreateCharacterDraftToolInput> {
  const record = decodeToolArgs(
    CreateCharacterDraftArgsSchema,
    args,
    characterToolNames.createCharacterDraft,
  );
  return Result.map(record, (value) =>
    value.draftId === undefined
      ? {}
      : { draftId: characterDraftId(value.draftId) },
  );
}

type DraftIdToolName = typeof characterToolNames.discoverCreationHoles;

function decodeDraftIdArg(
  args: unknown,
  toolName: DraftIdToolName,
): ToolInputResult<CharacterDraftId> {
  const record = decodeToolArgs(DraftIdArgsSchema, args, toolName);
  return Result.map(record, (value) => characterDraftId(value.draftId));
}

function decodeFinalizeCharacterArgs(
  args: unknown,
): ToolInputResult<FinalizeCharacterToolInput> {
  const record = decodeToolArgs(
    FinalizeCharacterArgsSchema,
    args,
    characterToolNames.finalizeCharacter,
  );
  return Result.map(record, (value) => ({
    draftId: characterDraftId(value.draftId),
    ...(value.druidWildShapeKnownFormStatBlockIds === undefined
      ? {}
      : {
          druidWildShapeKnownFormStatBlockIds:
            value.druidWildShapeKnownFormStatBlockIds,
        }),
    ...(value.druidCircleLand === undefined
      ? {}
      : { druidCircleLand: value.druidCircleLand }),
    ...(value.fiendishResilience === undefined
      ? {}
      : { fiendishResilience: value.fiendishResilience }),
  }));
}

function decodeEmptyArgs(args: unknown): ToolInputResult<EmptyToolInput> {
  const decoded = decodeToolArgs(
    McpEmptyArgumentsSchema,
    args,
    characterToolNames.listCharacters,
  );
  return Result.map(decoded, () => ({}));
}
