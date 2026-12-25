import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  lstatSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  realpathSync,
  statSync,
} from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const NEVER_TRAVERSE = new Set([
  ".git",
  "node_modules",
  ".pnpm-store",
  ".venv",
  "venv",
  "uv-cache",
  "site-packages",
]);

const METADATA_ONLY_DIRECTORIES = new Set([
  ".scratch",
  ".audit",
  ".artifacts",
  ".output",
  ".references",
  ".turbo",
  ".worktrees",
  ".quint-cache",
  "_apalache-out",
  "build",
  "coverage",
  "coverage_tmp",
  "dist",
]);

const isDocument = (path) =>
  /\.(?:md|mdx|mdc|rules)$/i.test(path) ||
  path.split("/").at(-1) === ".cursorrules";

const isControlFile = (path) =>
  /(?:^|\/)(?:AGENTS|CLAUDE)(?:\.[^/]*)?\.md$/i.test(path) ||
  /(?:^|\/)(?:\.agents|\.claude|\.cursor)\//.test(path) ||
  /(?:^|\/)(?:skills|rules)\//.test(path) ||
  path.split("/").at(-1) === ".cursorrules";

const isExcluded = (path) =>
  path.split("/").some((part) => METADATA_ONLY_DIRECTORIES.has(part)) ||
  path.startsWith("scripts/raw-swarm/out/") ||
  path.startsWith("formal/lean-battle-core/");

function gitPaths(root, args) {
  return execFileSync("git", ["ls-files", "-z", ...args], {
    cwd: root,
    encoding: "utf8",
  })
    .split("\0")
    .filter(Boolean);
}

function filesystemDocuments(root, directory = "") {
  return readdirSync(resolve(root, directory), { withFileTypes: true }).flatMap(
    (entry) => {
      const path = directory ? `${directory}/${entry.name}` : entry.name;
      if (NEVER_TRAVERSE.has(entry.name)) return [];
      if (entry.isDirectory()) return filesystemDocuments(root, path);
      return isDocument(path) ? [path] : [];
    },
  );
}

function paragraphCandidates(text) {
  const lines = text.split(/\r?\n/);
  const candidates = [];
  let start;
  let fence;
  const finish = (end) => {
    if (start === undefined) return;
    candidates.push({
      startLine: start + 1,
      endLine: end,
      text: lines.slice(start, end).join("\n"),
      classification: "pending",
    });
    start = undefined;
  };
  for (const [index, line] of lines.entries()) {
    const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (marker && fence === undefined) fence = marker;
    else if (
      marker &&
      fence !== undefined &&
      marker[0] === fence[0] &&
      marker.length >= fence.length
    )
      fence = undefined;
    if (line.trim() === "" && fence === undefined) finish(index);
    else if (start === undefined) start = index;
  }
  finish(lines.length);
  return candidates;
}

/** Inventory candidates, not semantic claim classifications. */
export function inventory(rootDirectory) {
  const root = realpathSync(rootDirectory);
  const tracked = new Set(gitPaths(root, []));
  const nonignored = new Set(
    gitPaths(root, ["--others", "--exclude-standard"]),
  );
  const candidates = new Set([
    ...tracked,
    ...nonignored,
    ...filesystemDocuments(root),
  ]);
  const records = [...candidates]
    .filter(
      (path) =>
        isDocument(path) &&
        !path.split("/").some((part) => NEVER_TRAVERSE.has(part)),
    )
    .sort()
    .map((path) => {
      const absolute = resolve(root, path);
      const metadataOnlyReason = isExcluded(path)
        ? "reference-or-generated-tree"
        : !tracked.has(path) && !nonignored.has(path) && !isControlFile(path)
          ? "ignored-ordinary-document"
          : undefined;
      const pathRole = path.split("/").includes(".references")
        ? "reference"
        : path.split("/").includes(".worktrees")
          ? "checkout-copy"
          : metadataOnlyReason === "reference-or-generated-tree"
            ? "generated-or-output"
            : metadataOnlyReason === "ignored-ordinary-document"
              ? "ignored-document"
              : "authored-candidate";
      const base = {
        path,
        pathRole,
        tracked: tracked.has(path),
        ...(metadataOnlyReason === undefined ? {} : { metadataOnlyReason }),
      };
      try {
        const stat = lstatSync(absolute);
        const link = stat.isSymbolicLink()
          ? { linkTarget: readlinkSync(absolute), linkBytes: stat.size }
          : {};
        const actual = realpathSync(absolute);
        const resolvedRelative = relative(root, actual);
        if (
          resolvedRelative === ".." ||
          resolvedRelative.startsWith(`..${sep}`) ||
          isAbsolute(resolvedRelative)
        )
          return {
            ...base,
            ...link,
            status: "excluded-external-target",
          };
        const targetStat = statSync(actual);
        if (!targetStat.isFile())
          return {
            ...base,
            ...link,
            ...(stat.isSymbolicLink()
              ? { aliasOf: resolvedRelative.split(sep).join("/") }
              : {}),
            status: "unsupported-file-kind",
            reason: "Target must be a regular file before reading content.",
          };
        const bytes = readFileSync(absolute);
        return {
          ...base,
          ...link,
          ...(stat.isSymbolicLink()
            ? { aliasOf: resolvedRelative.split(sep).join("/") }
            : {}),
          status: "read",
          bytes: bytes.length,
          sha256: createHash("sha256").update(bytes).digest("hex"),
          ...(metadataOnlyReason === undefined
            ? { claimCandidates: paragraphCandidates(bytes.toString("utf8")) }
            : { claimReview: "not-extracted" }),
        };
      } catch (error) {
        return {
          ...base,
          status: "unreadable",
          reason: error.code ?? error.message,
        };
      }
    });
  const files = records.filter((file) => file.metadataOnlyReason === undefined);
  const metadataOnlyFiles = records.filter(
    (file) => file.metadataOnlyReason !== undefined,
  );
  return {
    formatVersion: 2,
    scope: {
      admitted:
        "Every discovered Markdown, MDX, MDC, .rules, and .cursorrules file, including ignored files. Symlink directories are not traversed. Tracked missing files are reported unreadable.",
      neverTraversedDirectoryNames: [...NEVER_TRAVERSE].sort(),
      metadataOnlyDirectoryNames: [...METADATA_ONLY_DIRECTORIES].sort(),
      metadataOnlyPaths: ["scripts/raw-swarm/out/"],
      metadataOnly:
        "Reference/generated trees and ignored ordinary documents retain byte counts and hashes without copying their contents into the claim inventory. pathRole describes location only; it does not assert whether the document is agent-facing.",
      classification:
        "Paragraph candidates are pending human/model semantic review. A paragraph may contain multiple claims. No enforcement or irreducibility is inferred.",
    },
    files,
    metadataOnlyFiles,
    totals: {
      files: files.length,
      metadataOnlyFiles: metadataOnlyFiles.length,
      discoveredFiles: records.length,
      discoveredBytesIncludingAliases: records.reduce(
        (total, file) => total + (file.bytes ?? 0),
        0,
      ),
      readableFiles: files.filter((file) => file.status === "read").length,
      bytesIncludingAliases: files.reduce(
        (total, file) => total + (file.bytes ?? 0),
        0,
      ),
    },
  };
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const root = process.argv[2] ?? process.cwd();
  process.stdout.write(`${JSON.stringify(inventory(root), null, 2)}\n`);
}
