import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const ROOT_AGENT_DOCS = [
  "CLAUDE.md",
  "CONTRIBUTING.md",
  "CONTEXT-MAP.md",
  "ARCHITECTURE.md",
  "ASSUMPTIONS.md",
  "UBIQUITOUS_LANGUAGE.md",
];

const CORE_DOC_DIRS = [
  "battle",
  "docs/assumptions",
  "docs/agents",
  "docs/adr",
  "docs/cleanroom",
  "docs/mushroom-playbook",
];

const SRD_LINE_REF_DOCS = [
  "CONTRIBUTING.md",
  "CONTEXT-MAP.md",
  "ARCHITECTURE.md",
  "ASSUMPTIONS.md",
  "UBIQUITOUS_LANGUAGE.md",
];

const SRD_LINE_REF_DIRS = ["battle", "docs/assumptions"];

const SRD_LINE_REF_PATTERN =
  /\b(?:playing-the-game|rules-glossary|classes|spells|equipment|feats|character-creation|character-origins|monsters|monsters-A-Z|animals|magic-items|gameplay-toolbox)\.md(?::\d+|\s*\(lines?\s+\d+)/g;

function listMarkdownFiles(root, relativeDir) {
  const dir = join(root, relativeDir);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .sort()
    .map((name) => `${relativeDir}/${name}`);
}

function listPackageReadmes(root) {
  const packagesDir = join(root, "packages");
  if (!existsSync(packagesDir) || !statSync(packagesDir).isDirectory())
    return [];
  return readdirSync(packagesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => `packages/${entry.name}/README.md`)
    .filter((relPath) => existsSync(join(root, relPath)))
    .sort();
}

function stripFencedCodeBlocks(markdown) {
  const lines = markdown.split(/\r?\n/);
  let fence;
  return lines
    .map((line) => {
      const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
      if (marker && fence === undefined) {
        fence = marker;
        return "";
      }
      if (
        marker &&
        fence !== undefined &&
        marker[0] === fence[0] &&
        marker.length >= fence.length
      ) {
        fence = undefined;
        return "";
      }
      return fence === undefined ? line : "";
    })
    .join("\n");
}

function stripInlineCode(text) {
  return text.replace(/`[^`]*`/g, "");
}

function githubHeadingSlugs(markdown) {
  const counts = new Map();
  const slugs = new Set();
  for (const line of stripFencedCodeBlocks(markdown).split(/\r?\n/)) {
    const match = /^#{1,6}\s+(.+?)\s*$/.exec(line);
    if (!match) continue;
    const base = match[1]
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/[*_`~]/g, "")
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, "")
      .replace(/\s/g, "-");
    if (!base) continue;
    const seen = counts.get(base) ?? 0;
    counts.set(base, seen + 1);
    slugs.add(seen === 0 ? base : `${base}-${seen}`);
  }
  return slugs;
}

function markdownLinkIssues(root, relativeFiles) {
  const slugCache = new Map();
  const issues = [];
  const slugsFor = (absolutePath) => {
    let slugs = slugCache.get(absolutePath);
    if (slugs === undefined) {
      slugs = githubHeadingSlugs(readFileSync(absolutePath, "utf8"));
      slugCache.set(absolutePath, slugs);
    }
    return slugs;
  };

  for (const relFile of relativeFiles) {
    const absoluteFile = join(root, relFile);
    if (!existsSync(absoluteFile)) continue;
    const content = stripInlineCode(
      stripFencedCodeBlocks(readFileSync(absoluteFile, "utf8")),
    );
    for (const match of content.matchAll(
      /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g,
    )) {
      const rawTarget = match[1];
      if (/^(?:https?:|mailto:)/i.test(rawTarget)) continue;
      const hashIndex = rawTarget.indexOf("#");
      const targetPath =
        hashIndex === -1 ? rawTarget : rawTarget.slice(0, hashIndex);
      const anchor =
        hashIndex === -1 ? undefined : rawTarget.slice(hashIndex + 1);
      const resolved =
        targetPath === ""
          ? absoluteFile
          : resolve(dirname(absoluteFile), targetPath);
      if (!existsSync(resolved)) {
        issues.push(`${relFile}: broken link target ${rawTarget}`);
        continue;
      }
      if (anchor !== undefined && anchor !== "" && resolved.endsWith(".md")) {
        const slugs = slugsFor(resolved);
        if (!slugs.has(anchor)) {
          issues.push(`${relFile}: broken markdown anchor ${rawTarget}`);
        }
      }
    }
  }
  return issues;
}

function srdLineReferenceIssues(root, relativeFiles) {
  const issues = [];
  for (const relFile of relativeFiles) {
    const absoluteFile = join(root, relFile);
    if (!existsSync(absoluteFile)) continue;
    const content = stripFencedCodeBlocks(readFileSync(absoluteFile, "utf8"));
    for (const match of content.matchAll(SRD_LINE_REF_PATTERN)) {
      issues.push(
        `${relFile}: hardcoded SRD line reference "${match[0]}"; cite the section title or heading anchor instead.`,
      );
    }
  }
  return issues;
}

function assumptionsHygieneIssues(root) {
  const rootAssumptions = join(root, "ASSUMPTIONS.md");
  if (!existsSync(rootAssumptions)) return [];

  const domainFiles = listMarkdownFiles(root, "docs/assumptions");
  const entryFiles = domainFiles.length > 0 ? domainFiles : ["ASSUMPTIONS.md"];
  const issues = [];
  const seenIds = new Map();

  for (const relFile of ["ASSUMPTIONS.md", ...domainFiles]) {
    const content = stripFencedCodeBlocks(
      readFileSync(join(root, relFile), "utf8"),
    );
    for (const match of content.matchAll(
      /\[[^\]]+\]\(((?:\.\.\/|\.\/)*packages\/[^)]+)\)/g,
    )) {
      issues.push(
        `${relFile}: implementation link "${match[1]}" breaks Cleanroom Core neutrality.`,
      );
    }
  }

  for (const relFile of entryFiles) {
    const content = readFileSync(join(root, relFile), "utf8");
    const sections = content.split(/(?=^## A\d+:)/m).slice(1);
    for (const section of sections) {
      const heading = section.split(/\r?\n/, 1)[0];
      const id = /^## (A\d+):/.exec(heading)?.[1];
      if (!id) continue;
      if (seenIds.has(id)) {
        issues.push(
          `${relFile}: duplicate assumption ID ${id} (already defined in ${seenIds.get(id)}).`,
        );
      } else {
        seenIds.set(id, relFile);
      }
      if (!section.includes("**Assumption:**")) {
        issues.push(`${relFile}: ${id} is missing "**Assumption:**".`);
      }
      if (!section.includes("**Rules basis / gap:**")) {
        issues.push(`${relFile}: ${id} is missing "**Rules basis / gap:**".`);
      }
    }
  }

  if (domainFiles.length > 0) {
    const mapContent = readFileSync(rootAssumptions, "utf8");
    const indexedIds = new Set(
      [...mapContent.matchAll(/\[?(A\d+)\]?\(docs\/assumptions\/[^)]+\)/g)].map(
        (m) => m[1],
      ),
    );
    for (const [id, relFile] of seenIds) {
      if (!indexedIds.has(id)) {
        issues.push(
          `ASSUMPTIONS.md: missing index entry for ${id} defined in ${relFile}.`,
        );
      }
    }
    for (const id of indexedIds) {
      if (!seenIds.has(id)) {
        issues.push(
          `ASSUMPTIONS.md: index entry ${id} has no matching definition in docs/assumptions/.`,
        );
      }
    }
  }

  return issues;
}

export function rootDocumentationIssues(root) {
  const issues = [];
  if (readdirSync(root).includes("CONTEXT.md")) {
    issues.push(
      "Root CONTEXT.md is not a domain owner. Use the authorities in CONTEXT-MAP.md.",
    );
  }

  const coreDocs = [
    ...ROOT_AGENT_DOCS.filter((file) => existsSync(join(root, file))),
    ...CORE_DOC_DIRS.flatMap((dir) => listMarkdownFiles(root, dir)),
    ...listPackageReadmes(root),
  ];
  const srdCheckedDocs = [
    ...SRD_LINE_REF_DOCS.filter((file) => existsSync(join(root, file))),
    ...SRD_LINE_REF_DIRS.flatMap((dir) => listMarkdownFiles(root, dir)),
  ];

  issues.push(
    ...markdownLinkIssues(root, coreDocs),
    ...srdLineReferenceIssues(root, srdCheckedDocs),
    ...assumptionsHygieneIssues(root),
  );
  return issues;
}
