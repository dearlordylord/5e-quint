import { createHash } from "node:crypto";

import {
  STRICT_OBJECT_PARSE_OPTIONS,
  jsonSchemaDocument,
  stripNestedJsonSchemaIds,
} from "@dnd/shared/json-schema";
import { Effect, Result, Schema, SchemaAST } from "effect";

import {
  errorContent,
  jsonContent,
  jsonSerializablePayload,
} from "./tool-content.ts";
import {
  projectModelOutputJsonSchema,
  type ModelOutputSchemaProjectionOptions,
} from "./model-output-json-schema.ts";

export const McpEmptyArgumentsSchema = Schema.Record(
  Schema.String,
  Schema.Never,
);

export type McpObjectInputSchema = Readonly<Record<string, unknown>> & {
  readonly type: "object";
};
export type McpOutputSchema = Readonly<Record<string, unknown>>;

const MODEL_OUTPUT_SCHEMA = Symbol("McpModelOutputSchema");
const CANONICAL_OUTPUT_SCHEMA = Symbol("CanonicalMcpOutputSchema");

export type McpModelOutputSchema = McpOutputSchema & {
  readonly [MODEL_OUTPUT_SCHEMA]: true;
  readonly [CANONICAL_OUTPUT_SCHEMA]: McpOutputSchema;
};

export type ToolError = ReturnType<typeof errorContent>;
export type ToolInputResult<A> = Result.Result<A, ToolError>;

const outputSchemaByCodec = new WeakMap<object, McpOutputSchema>();
const modelOutputSchemaByCodec = new WeakMap<
  object,
  Map<ModelOutputSchemaProjectionOptions["maxDepth"], McpModelOutputSchema>
>();

export function decodeToolArgs<A, I>(
  schema: Schema.Codec<A, I, never>,
  args: unknown,
  toolName: string,
): ToolInputResult<A> {
  const input = args === undefined ? {} : args;
  const decoded = Schema.decodeUnknownResult(Schema.toCodecJson(schema), {
    ...STRICT_OBJECT_PARSE_OPTIONS,
    errors: "all",
  })(input);
  return Result.isFailure(decoded)
    ? Result.fail(
        errorContent(`${toolName} expects valid arguments.`, {
          code: "INVALID_ARGUMENTS",
          message: decoded.failure.message,
        }),
      )
    : Result.succeed(decoded.success);
}

export function mcpObjectJsonSchema<A, I>(
  schema: Schema.Codec<A, I, never>,
): McpObjectInputSchema {
  const generated = parseMcpObjectInputSchema(
    omitRedundantImpossibleProperties(jsonSchemaFromCodec(schema)),
    "Effect JSON schema",
  );
  return {
    ...generated,
    type: "object",
    properties: isJsonObject(generated.properties) ? generated.properties : {},
    additionalProperties: false,
  };
}

export function mcpObjectJsonSchemaWithCopiedObjects<A, I>(
  schema: Schema.Codec<A, I, never>,
  copiedObjectDescriptions: Readonly<Record<string, string>>,
): McpObjectInputSchema {
  const generated = mcpObjectJsonSchema(schema);
  const generatedProperties = isJsonObject(generated.properties)
    ? generated.properties
    : {};
  const missingPropertyNames = Object.keys(copiedObjectDescriptions).filter(
    (propertyName) => !(propertyName in generatedProperties),
  );
  if (missingPropertyNames.length > 0) {
    throw new Error(
      `Copied MCP object properties are absent from the generated schema: ${missingPropertyNames.join(", ")}`,
    );
  }

  return omitUnreferencedDefinitions({
    ...generated,
    properties: {
      ...generatedProperties,
      ...Object.fromEntries(
        Object.entries(copiedObjectDescriptions).map(
          ([propertyName, description]) => [
            propertyName,
            {
              type: "object",
              description,
            },
          ],
        ),
      ),
    },
  });
}

export function omitRedundantImpossibleProperties(
  value: McpOutputSchema,
): McpOutputSchema;
export function omitRedundantImpossibleProperties(value: unknown): unknown;
export function omitRedundantImpossibleProperties(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((entry) => omitRedundantImpossibleProperties(entry));
  }
  if (!isJsonObject(value)) return value;

  const requiredProperties = new Set(
    Array.isArray(value.required)
      ? value.required.filter(
          (propertyName): propertyName is string =>
            typeof propertyName === "string",
        )
      : [],
  );

  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => {
      if (
        key !== "properties" ||
        value.additionalProperties !== false ||
        !isJsonObject(entry)
      ) {
        return [key, omitRedundantImpossibleProperties(entry)];
      }

      return [
        key,
        Object.fromEntries(
          Object.entries(entry)
            .filter(
              ([propertyName, propertySchema]) =>
                requiredProperties.has(propertyName) ||
                !isImpossibleJsonSchema(propertySchema),
            )
            .map(([propertyName, propertySchema]) => [
              propertyName,
              omitRedundantImpossibleProperties(propertySchema),
            ]),
        ),
      ];
    }),
  );
}

export function mcpOutputJsonSchema<A, I>(
  schema: Schema.Codec<A, I, never>,
): McpOutputSchema {
  const cached = outputSchemaByCodec.get(schema);
  if (cached !== undefined) return cached;

  const generated = omitRedundantImpossibleProperties(
    jsonSchemaFromCodec(schema),
  );
  const identified = {
    $id: outputSchemaId(generated),
    ...generated,
  } satisfies McpOutputSchema;
  outputSchemaByCodec.set(schema, identified);
  return identified;
}

export function mcpModelOutputJsonSchema<A, I>(
  schema: Schema.Codec<A, I, never>,
  options: ModelOutputSchemaProjectionOptions = {},
): McpModelOutputSchema {
  const maxDepth = options.maxDepth;
  const cached = modelOutputSchemaByCodec.get(schema)?.get(maxDepth);
  if (cached !== undefined) return cached;

  const generated = omitRedundantImpossibleProperties(
    jsonSchemaFromCodec(schema),
  );
  const projected = projectModelOutputJsonSchema(generated, options);
  const identified = {
    $id: outputSchemaId(projected),
    ...projected,
    [MODEL_OUTPUT_SCHEMA]: true as const,
    [CANONICAL_OUTPUT_SCHEMA]: generated,
  } satisfies McpModelOutputSchema;
  Object.defineProperty(identified, MODEL_OUTPUT_SCHEMA, {
    enumerable: false,
  });
  Object.defineProperty(identified, CANONICAL_OUTPUT_SCHEMA, {
    enumerable: false,
  });
  const schemasByDepth =
    modelOutputSchemaByCodec.get(schema) ??
    new Map<
      ModelOutputSchemaProjectionOptions["maxDepth"],
      McpModelOutputSchema
    >();
  schemasByDepth.set(maxDepth, identified);
  modelOutputSchemaByCodec.set(schema, schemasByDepth);
  return identified;
}

export function withCanonicalMcpOutputSchema(
  modelSchema: McpOutputSchema,
  canonicalSchema: McpOutputSchema,
): McpOutputSchema {
  const bound = { ...modelSchema };
  Object.defineProperty(bound, CANONICAL_OUTPUT_SCHEMA, {
    value: canonicalSchema,
    enumerable: false,
  });
  return bound;
}

export function canonicalMcpOutputSchema(
  schema: McpOutputSchema,
): McpOutputSchema {
  const canonical = Reflect.get(schema, CANONICAL_OUTPUT_SCHEMA);
  return isJsonObject(canonical) ? canonical : schema;
}

export function isMcpModelOutputSchema(
  schema: McpOutputSchema,
): schema is McpModelOutputSchema {
  return Reflect.get(schema, MODEL_OUTPUT_SCHEMA) === true;
}

export function schemaJsonContent<T, E, RD>(
  schema: Schema.ConstraintCodec<T, E, RD, never>,
  value: NoInfer<T>,
) {
  const encoded = jsonSerializablePayload(
    Effect.runSync(
      Schema.encodeEffect(
        Schema.toCodecJson(schema),
        STRICT_OBJECT_PARSE_OPTIONS,
      )(value),
    ),
  );
  return {
    ...jsonContent(encoded),
    structuredContent: encoded,
  };
}

function jsonSchemaFromCodec<A, I>(
  schema: Schema.Codec<A, I, never>,
): McpOutputSchema {
  // Extract repeated anonymous composites before JSON tree traversal can expand
  // the codec's shared AST graph. Keep impossible leaves inline so optional
  // forbidden properties can be omitted from closed objects.
  const document = jsonSchemaDocument(schema, {
    referencePolicy: ({ ast, occurrences, identifier }) => {
      if (SchemaAST.isNever(ast)) return undefined;
      return (
        identifier ??
        (occurrences > 1 &&
        (ast._tag === "Objects" ||
          ast._tag === "Arrays" ||
          ast._tag === "Union")
          ? "McpShared"
          : undefined)
      );
    },
  });
  return stripNestedJsonSchemaIds(
    {
      ...document.schema,
      ...(Object.keys(document.definitions).length === 0
        ? {}
        : { $defs: document.definitions }),
    },
    { preserveRootId: false },
  );
}

function parseMcpObjectInputSchema(
  schema: McpOutputSchema,
  label: string,
): McpObjectInputSchema {
  if (schema.type === "object") return { ...schema, type: "object" };
  const objectSchema = objectSchemaBranch(schema);
  if (objectSchema !== undefined) {
    const { anyOf: _anyOf, ...schemaAnnotations } = schema;
    return { ...schemaAnnotations, ...objectSchema, type: "object" };
  }
  throw new Error(`${label} must generate an MCP object input schema.`);
}

function isJsonObject(
  value: unknown,
): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isImpossibleJsonSchema(value: unknown): boolean {
  if (!isJsonObject(value) || !isJsonObject(value.not)) return false;
  return Object.keys(value.not).length === 0;
}

export function omitUnreferencedDefinitions(
  schema: McpObjectInputSchema,
): McpObjectInputSchema {
  if (!isJsonObject(schema.$defs)) return schema;

  const { $defs: definitions, ...schemaWithoutDefinitions } = schema;
  const referencedDefinitionNames = new Set<string>();
  collectDefinitionNames(schemaWithoutDefinitions, referencedDefinitionNames);
  const pendingDefinitionNames = [...referencedDefinitionNames];

  for (const definitionName of pendingDefinitionNames) {
    const definition = definitions[definitionName];
    if (definition === undefined) continue;

    const before = referencedDefinitionNames.size;
    collectDefinitionNames(definition, referencedDefinitionNames);
    if (referencedDefinitionNames.size > before) {
      pendingDefinitionNames.push(
        ...[...referencedDefinitionNames].filter(
          (candidate) => !pendingDefinitionNames.includes(candidate),
        ),
      );
    }
  }

  const retainedDefinitions = Object.fromEntries(
    Object.entries(definitions).filter(([definitionName]) =>
      referencedDefinitionNames.has(definitionName),
    ),
  );
  return Object.keys(retainedDefinitions).length === 0
    ? schemaWithoutDefinitions
    : { ...schemaWithoutDefinitions, $defs: retainedDefinitions };
}

function collectDefinitionNames(value: unknown, names: Set<string>): void {
  if (Array.isArray(value)) {
    for (const entry of value) collectDefinitionNames(entry, names);
    return;
  }
  if (!isJsonObject(value)) return;

  if (typeof value.$ref === "string" && value.$ref.startsWith("#/$defs/")) {
    const [encodedDefinitionName = ""] = value.$ref
      .slice("#/$defs/".length)
      .split("/", 1);
    names.add(
      encodedDefinitionName.replaceAll("~1", "/").replaceAll("~0", "~"),
    );
  }
  for (const entry of Object.values(value))
    collectDefinitionNames(entry, names);
}

function objectSchemaBranch(
  schema: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>> | undefined {
  const anyOf = schema.anyOf;
  if (!Array.isArray(anyOf)) return undefined;
  return anyOf.find(
    (entry): entry is Readonly<Record<string, unknown>> =>
      isJsonObject(entry) && entry.type === "object",
  );
}

function outputSchemaId(schema: McpOutputSchema): string {
  const digest = createHash("sha256")
    .update(JSON.stringify(schema))
    .digest("hex");
  return `urn:dnd:mcp:output-schema:sha256:${digest}`;
}
