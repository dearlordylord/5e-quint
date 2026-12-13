import { createHash } from "node:crypto";
import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  openSync,
  readFileSync,
  readdirSync,
  realpathSync,
} from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const CORPUS = ".references/srd-5.2.1";
const LIMITS = Object.freeze({
  matches: 100,
  files: 2_048,
  fileBytes: 16 * 1_024 * 1_024,
  corpusBytes: 64 * 1_024 * 1_024,
  lineBytes: 16_384,
  queryBytes: 512,
});
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const invalid = (message) => ({ status: "invalid-input", message });
const unreadable = (file, code) => ({
  status: "unreadable",
  corpus: CORPUS,
  issue: { file, code },
});
const ioCode = (error) =>
  error !== null && typeof error === "object" && "code" in error
    ? String(error.code)
    : "io-failure";
const inside = (root, file) => {
  const path = relative(root, file);
  return path !== ".." && !path.startsWith(`..${sep}`) && !isAbsolute(path);
};
const publicPath = (root, file) => relative(root, file).split(sep).join("/");

/**
 * @typedef {{file: string, line: number, text: string, sha256: string}} Passage
 * @typedef {{status: "invalid-input", message: string} |
 *   {status: "unreadable", corpus: string, issue: {file: string, code: string}}} Failure
 * @typedef {{root: string, corpus: string}} CorpusLocation
 */

/** @returns {CorpusLocation | Failure} */
function locateCorpus(root) {
  if (typeof root !== "string" || !root.trim() || root.includes("\0"))
    return invalid("root must be a nonempty local checkout path");
  try {
    const checkout = realpathSync(resolve(root));
    const parent = resolve(checkout, ".references");
    const corpus = resolve(checkout, CORPUS);
    for (const directory of [checkout, parent, corpus]) {
      const stat = lstatSync(directory);
      if (stat.isSymbolicLink() || !stat.isDirectory())
        return unreadable(publicPath(checkout, directory), "not-a-directory");
      if ((stat.mode & 0o555) === 0)
        return unreadable(publicPath(checkout, directory), "permission-denied");
    }
    return { root: checkout, corpus };
  } catch (error) {
    return unreadable(CORPUS, ioCode(error));
  }
}

/** @param {CorpusLocation} location */
function corpusFiles(location) {
  const files = [];
  const pending = [location.corpus];
  let entriesSeen = 0;
  while (pending.length > 0) {
    const directory = pending.pop();
    try {
      for (const entry of readdirSync(directory, { withFileTypes: true }).sort(
        (left, right) =>
          left.name < right.name ? -1 : left.name > right.name ? 1 : 0,
      )) {
        entriesSeen += 1;
        if (entriesSeen > LIMITS.files)
          return unreadable(CORPUS, "entry-limit-exceeded");
        const file = resolve(directory, entry.name);
        if (entry.isSymbolicLink())
          return unreadable(publicPath(location.root, file), "symbolic-link");
        if (entry.isDirectory()) pending.push(file);
        else if (!entry.isFile())
          return unreadable(
            publicPath(location.root, file),
            "not-a-regular-file",
          );
        else if (entry.name.toLowerCase().endsWith(".md")) files.push(file);
      }
    } catch (error) {
      return unreadable(publicPath(location.root, directory), ioCode(error));
    }
  }
  return { files: files.sort() };
}

/** @param {CorpusLocation} location */
function readCorpusFile(location, file) {
  const named = publicPath(location.root, file);
  let descriptor;
  try {
    if (
      !inside(location.corpus, file) ||
      !inside(location.corpus, realpathSync(file))
    )
      return invalid("file must remain inside the canonical local SRD corpus");
    const parts = relative(location.corpus, file).split(sep);
    for (let count = 1; count <= parts.length; count += 1) {
      const component = resolve(location.corpus, ...parts.slice(0, count));
      if (lstatSync(component).isSymbolicLink())
        return unreadable(named, "symbolic-link");
    }
    descriptor = openSync(
      file,
      constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
    );
    const stat = fstatSync(descriptor);
    if (!stat.isFile()) return unreadable(named, "not-a-regular-file");
    if ((stat.mode & 0o444) === 0)
      return unreadable(named, "permission-denied");
    if (stat.size > LIMITS.fileBytes)
      return unreadable(named, "file-byte-limit-exceeded");
    const bytes = readFileSync(descriptor);
    if (bytes.length > LIMITS.fileBytes)
      return unreadable(named, "file-byte-limit-exceeded");
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (text.includes("\0")) return unreadable(named, "non-text-content");
    const lines = text.length === 0 ? [] : text.split(/\r?\n/u);
    if (text.endsWith("\n")) lines.pop();
    if (lines.some((line) => Buffer.byteLength(line) > LIMITS.lineBytes))
      return unreadable(named, "line-byte-limit-exceeded");
    return {
      file: named,
      sha256: digest(bytes),
      lines,
      byteLength: bytes.length,
    };
  } catch (error) {
    return unreadable(named, ioCode(error));
  } finally {
    if (descriptor !== undefined) closeSync(descriptor);
  }
}

/**
 * Directly read one discovered canonical file/line, independently of search.
 * @param {{root: string, file: string, line: number}} input
 * @returns {{status: "found", passage: Passage} | {status: "no-match", file: string, line: number} | Failure}
 */
export function readSrdPassage(input) {
  if (input === null || typeof input !== "object")
    return invalid("input must be an object");
  const { root, file, line } = input;
  if (
    typeof file !== "string" ||
    !file.startsWith(`${CORPUS}/`) ||
    file.includes("\0") ||
    !file.toLowerCase().endsWith(".md") ||
    !Number.isSafeInteger(line) ||
    line <= 0
  )
    return invalid(
      "file must be a canonical Markdown path and line a positive safe integer",
    );
  const location = locateCorpus(root);
  if ("status" in location) return location;
  if (publicPath(location.root, resolve(location.root, file)) !== file)
    return invalid("file must be the canonical path returned by search");
  const read = readCorpusFile(location, resolve(location.root, file));
  if ("status" in read) return read;
  if (line > read.lines.length)
    return { status: "no-match", file: read.file, line };
  return {
    status: "found",
    passage: {
      file: read.file,
      line,
      text: read.lines[line - 1],
      sha256: read.sha256,
    },
  };
}

/**
 * Search is literal and case-sensitive. Every admitted Markdown file is read,
 * even after the output limit, so an unreadable file cannot become no-match.
 * @param {{root: string, query: string, limit?: number}} input
 * @returns {Failure | {status: "found" | "no-match", corpus: string, query: string,
 *   matches: Passage[], sources: {file: string, sha256: string}[], totalMatches: number,
 *   requestedLimit: number, effectiveLimit: number, truncated: boolean}}
 */
export function findSrdPassages(input) {
  if (input === null || typeof input !== "object")
    return invalid("input must be an object");
  const { root, query, limit = 10 } = input;
  if (
    typeof query !== "string" ||
    !query.trim() ||
    /[\r\n\0]/u.test(query) ||
    Buffer.byteLength(query) > LIMITS.queryBytes
  )
    return invalid(
      `query must be a nonempty single-line literal of at most ${LIMITS.queryBytes} bytes`,
    );
  if (!Number.isSafeInteger(limit) || limit <= 0)
    return invalid("limit must be a positive safe integer");
  const location = locateCorpus(root);
  if ("status" in location) return location;
  const discovered = corpusFiles(location);
  if ("status" in discovered) return discovered;
  if (discovered.files.length === 0) return unreadable(CORPUS, "empty-corpus");
  const effectiveLimit = Math.min(limit, LIMITS.matches);
  const matches = [];
  const sources = [];
  let totalMatches = 0;
  let corpusBytes = 0;
  for (const file of discovered.files) {
    const read = readCorpusFile(location, file);
    if ("status" in read) return read;
    corpusBytes += read.byteLength;
    if (corpusBytes > LIMITS.corpusBytes)
      return unreadable(CORPUS, "corpus-byte-limit-exceeded");
    sources.push({ file: read.file, sha256: read.sha256 });
    for (const [index, text] of read.lines.entries()) {
      if (!text.includes(query)) continue;
      totalMatches += 1;
      if (matches.length < effectiveLimit)
        matches.push({
          file: read.file,
          line: index + 1,
          text,
          sha256: read.sha256,
        });
    }
  }
  return {
    status: totalMatches > 0 ? "found" : "no-match",
    corpus: CORPUS,
    query,
    matches,
    sources,
    totalMatches,
    requestedLimit: limit,
    effectiveLimit,
    truncated: totalMatches > matches.length,
  };
}

function runCli(args) {
  const options = {};
  for (let index = 0; index < args.length; index += 2) {
    const flag = args[index];
    const value = args[index + 1];
    if (
      !["--root", "--query", "--limit"].includes(flag) ||
      value === undefined ||
      Object.hasOwn(options, flag)
    )
      return invalid(
        "usage: passage.mjs --root <checkout> --query <literal> [--limit <positive integer>]",
      );
    options[flag] = value;
  }
  if (
    options["--limit"] !== undefined &&
    !/^[1-9][0-9]*$/u.test(options["--limit"])
  )
    return invalid("limit must be a positive decimal integer");
  return findSrdPassages({
    root: options["--root"],
    query: options["--query"],
    ...(options["--limit"] === undefined
      ? {}
      : { limit: Number(options["--limit"]) }),
  });
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const result = runCli(process.argv.slice(2));
  process.stdout.write(`${JSON.stringify(result)}\n`);
  process.exitCode =
    result.status === "found" ? 0 : result.status === "no-match" ? 1 : 2;
}
