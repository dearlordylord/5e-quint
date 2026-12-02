import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Result } from "effect";

import toolchain from "../dhall-json-toolchain.json" with { type: "json" };
import {
  encodeMushroomCollections,
  projectMushroomCollections,
} from "./surface/mushroom-collections.ts";

const sourceFiles = { units: "units.dhall", statBlocks: "stat-blocks.dhall" };

function collectionSyntaxIssue(source: string): string | undefined {
  // Check literal structure before Dhall can evaluate expressions or merge labels.
  const token =
    /[ \t\r\n]*(?:"(?:[^"\\$\u0000-\u001f]|\$(?!\{)|\\(?:["\\/bfnrt]|u[0-9A-Fa-f]{4}))*"|(?<label>(?!missing(?![A-Za-z_0-9-]))[A-Za-z_][A-Za-z_0-9]*(?:-[A-Za-z_0-9]+)*)|[+-]?[0-9]+(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?|\{(?!-)|[}\[\](),.:=<>|]|(?![\s\S]))/y;
  const primitiveTypes = new Set([
    "Bool",
    "Double",
    "Integer",
    "Natural",
    "Text",
  ]);
  let current: string | undefined;
  let currentLabel: string | undefined;
  let offset = 0;
  let duplicateLabel: string | undefined;

  function advance() {
    offset = token.lastIndex;
    const match = token.exec(source);
    current = match?.[0].trimStart();
    currentLabel = match?.groups?.label;
  }

  function take(expected: string) {
    if (current !== expected) return false;
    advance();
    return true;
  }

  function takeLabel(): boolean {
    if (currentLabel === undefined) return false;
    advance();
    return true;
  }

  function takeMemberLabel(labels: Set<string>, dotted: boolean): boolean {
    const name = currentLabel;
    if (name === undefined) return false;
    if (labels.has(name)) {
      duplicateLabel = name;
      return false;
    }
    labels.add(name);
    advance();
    while (dotted && take(".")) {
      if (!takeLabel()) return false;
    }
    return true;
  }

  function members(
    delimiter: "," | "|",
    end: "}" | ">",
    separator: "=" | ":",
    member: () => boolean,
    dotted = false,
  ): boolean {
    take(delimiter);
    const labels = new Set<string>();
    do {
      if (!takeMemberLabel(labels, dotted)) return false;
      if (!take(separator) || !member()) return false;
    } while (take(delimiter) && current !== end);
    return take(end);
  }

  function parenthesized(expression: () => boolean): boolean {
    return take("(") && expression() && take(")");
  }

  function recordType(): boolean {
    return take("{") && (take("}") || members(",", "}", ":", type));
  }

  function unionType(): boolean {
    return take("<") && members("|", ">", ":", type);
  }

  function type(): boolean {
    if (current !== undefined && primitiveTypes.has(current)) {
      advance();
      return true;
    }
    if (take("List") || take("Optional")) return type();
    if (current === "(") return parenthesized(type);
    if (current === "{") return recordType();
    return unionType();
  }

  function record(member: () => boolean, dotted: boolean): boolean {
    return (
      take("{") &&
      (take("=") ? take("}") : members(",", "}", "=", member, dotted))
    );
  }

  // The pinned compiler emits the payload directly. Its fields carry the
  // Surface discriminant and are validated by the existing projection.
  function unionValue(): boolean {
    return unionType() && take(".") && takeLabel() && value();
  }

  function listValue(): boolean {
    if (!take("[")) return false;
    if (take("]")) return take(":") && take("List") && type();
    take(",");
    do {
      if (!value()) return false;
    } while (take(",") && current !== "]");
    return take("]");
  }

  function scalarValue(): boolean {
    if (
      current === "True" ||
      current === "False" ||
      (current !== undefined && /^["+0-9-]/.test(current))
    ) {
      advance();
      return true;
    }
    return false;
  }

  function value(): boolean {
    if (take("Some")) return value();
    if (take("None")) return type();
    if (current === "(") return parenthesized(value);
    if (current === "<") return unionValue();
    if (current === "{") return record(value, true);
    if (current === "[") return listValue();
    return scalarValue();
  }

  advance();
  if (record(() => record(value, true), false) && current === "") {
    return undefined;
  }
  return duplicateLabel === undefined
    ? `expected an import-free Dhall collection literal at offset ${offset}`
    : `duplicate Dhall field ${duplicateLabel} at offset ${offset}`;
}

function readCollectionSource(directory: string, file: string) {
  const path = resolve(directory, file);
  const source = readFileSync(path, "utf8");
  const issue = collectionSyntaxIssue(source);
  if (issue !== undefined) throw new Error(`${path}: ${issue}`);
  return { path, source };
}

function compileCollectionSource({
  path,
  source,
}: ReturnType<typeof readCollectionSource>): unknown {
  try {
    return JSON.parse(
      execFileSync("dhall-to-json", ["--no-maps", "--preserve-null"], {
        input: source,
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
        maxBuffer: 16 * 1024 * 1024,
      }),
    );
  } catch (cause) {
    throw new Error(`${path}: ${String(cause)}`, { cause });
  }
}

export function renderMushroomPublication(directory: string): string {
  const root = resolve(directory);
  if (!lstatSync(root).isDirectory()) {
    throw new Error("Expected a Mushroom source directory at " + root);
  }
  const expectedFiles = Object.values(sourceFiles).sort();
  const entries = readdirSync(root, { withFileTypes: true });
  const unexpected = entries
    .filter((entry) => !entry.isFile() || !expectedFiles.includes(entry.name))
    .map((entry) => entry.name)
    .sort();
  if (unexpected.length > 0 || entries.length !== expectedFiles.length) {
    throw new Error(
      "Expected only regular Mushroom source files " +
        expectedFiles.join(", ") +
        " in " +
        root +
        (unexpected.length > 0
          ? ". Unexpected entries: " + unexpected.join(", ")
          : ""),
    );
  }
  const units = readCollectionSource(root, sourceFiles.units);
  const statBlocks = readCollectionSource(root, sourceFiles.statBlocks);
  const version = execFileSync("dhall-to-json", ["--version"], {
    encoding: "utf8",
  }).trim();
  if (version !== toolchain.dhallJsonVersion) {
    throw new Error(
      `Expected dhall-to-json ${toolchain.dhallJsonVersion}, received ${version}`,
    );
  }
  const projected = projectMushroomCollections({
    units: compileCollectionSource(units),
    statBlocks: compileCollectionSource(statBlocks),
  });
  if (Result.isFailure(projected))
    throw new Error(projected.failure.join("\n"));
  const encoded = encodeMushroomCollections(projected.success);
  if (Result.isFailure(encoded)) throw new Error(String(encoded.failure));
  return JSON.stringify(encoded.success, null, 2) + "\n";
}

export function checkMushroomPublication(directory: string, output: string) {
  const expected = renderMushroomPublication(directory);
  return readFileSync(output, "utf8") === expected;
}

export function runMushroomPublicationCli(
  args: readonly string[],
  directory: string,
  output: string,
): 0 | 1 {
  const [mode, ...rest] = args;
  if (rest.length === 0 && mode === "--write") {
    writeFileSync(output, renderMushroomPublication(directory));
    return 0;
  }
  if (rest.length === 0 && mode === "--check") {
    if (checkMushroomPublication(directory, output)) return 0;
    console.error(
      "Mushroom Surface publication drift. Run generate:mushroom-publication.",
    );
    return 1;
  }
  console.error("Expected --write or --check");
  return 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const directory = fileURLToPath(new URL("../mushroom/", import.meta.url));
  const output = fileURLToPath(
    new URL("../publication/mushroom-surface.json", import.meta.url),
  );
  const status = runMushroomPublicationCli(
    process.argv.slice(2),
    directory,
    output,
  );
  if (status !== 0) process.exitCode = status;
}
