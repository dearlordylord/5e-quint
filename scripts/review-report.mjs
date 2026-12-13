import { execFile } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { promisify } from "node:util";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { Result, Schema } from "effect";

const Text = Schema.String.check(Schema.isPattern(/\S/u));
const Link = Schema.Struct({ label: Text, url: Text });
const Content = Schema.Struct({
  explanation: Schema.NonEmptyArray(Text),
  problems: Schema.Array(
    Schema.Struct({ description: Text, links: Schema.NonEmptyArray(Link) }),
  ),
  links: Schema.Array(Link),
});
const PullRequest = Schema.Struct({ title: Text, url: Text });
const execFileAsync = promisify(execFile);
const plain = (text) =>
  text.replace(/\s+/gu, " ").replace(/[\\`*_{}[\]()#+.!<>|~-]/gu, "\\$&");

export async function buildReviewReport(input, pullRequest) {
  const content = Schema.decodeUnknownResult(Content)(input, {
    onExcessProperty: "error",
  });
  const source = Schema.decodeUnknownResult(PullRequest)(pullRequest, {
    onExcessProperty: "error",
  });
  if (Result.isFailure(content) || Result.isFailure(source)) {
    return {
      tag: "invalidReport",
      issues: [
        ...(Result.isFailure(content)
          ? [`Report content: ${content.failure.message}`]
          : []),
        ...(Result.isFailure(source)
          ? [`PR metadata: ${source.failure.message}`]
          : []),
      ],
    };
  }
  const report = content.success;
  const pr = source.success;
  const links = [
    { label: pr.title, url: pr.url },
    ...report.links,
    ...report.problems.flatMap((problem) => problem.links),
  ];
  const issues = [];
  const destinations = new Map();
  for (const url of new Set(links.map((link) => link.url))) {
    try {
      const parsed = new URL(url);
      if (!["https:", "http:"].includes(parsed.protocol)) {
        issues.push(`Unsupported evidence URL: ${url}`);
        continue;
      }
      if (parsed.hash) {
        issues.push(`Unsupported evidence URL fragment: ${url}`);
        continue;
      }
      destinations.set(url, parsed.href);
      const response = await fetch(parsed, {
        method: "HEAD",
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok)
        issues.push(`Unresolved evidence: ${url} (${response.status})`);
    } catch {
      issues.push(`Unreadable evidence: ${url}`);
    }
  }
  if (issues.length) return { tag: "invalidReport", issues };
  const renderLink = ({ label, url }) =>
    `[${plain(label)}](<${destinations.get(url)}>)`;
  const explanation = report.explanation.map(plain).join("\n\n");
  const evidence = report.links.length
    ? `\n\n${report.links.map(renderLink).join(" · ")}`
    : "";
  const problems = report.problems.length
    ? report.problems
        .map(
          (problem) =>
            `- ${plain(problem.description)} ${problem.links.map(renderLink).join(" · ")}`,
        )
        .join("\n")
    : "No problems reported.";
  return {
    tag: "ok",
    markdown: `# ${renderLink({ label: pr.title, url: pr.url })}\n\n## Explanation\n\n${explanation}${evidence}\n\n## Problems\n\n${problems}\n`,
  };
}

async function main() {
  try {
    const { values } = parseArgs({
      options: {
        pr: { type: "string" },
        input: { type: "string" },
        output: { type: "string" },
      },
    });
    if (!values.pr || !values.input || !values.output) {
      process.stderr.write(
        "Usage: pnpm review:report --pr URL --input CONTENT.json --output REPORT.md\n",
      );
      process.exitCode = 1;
      return;
    }
    const source = await execFileAsync("gh", [
      "pr",
      "view",
      values.pr,
      "--json",
      "title,url",
    ]);
    const report = await buildReviewReport(
      JSON.parse(await readFile(values.input, "utf8")),
      JSON.parse(source.stdout),
    );
    if (report.tag === "invalidReport") {
      process.stderr.write(`${JSON.stringify(report)}\n`);
      process.exitCode = 1;
      return;
    }
    await writeFile(values.output, report.markdown);
    process.stdout.write(
      `${JSON.stringify({ tag: "written", path: resolve(values.output) })}\n`,
    );
  } catch (error) {
    process.stderr.write(
      `${JSON.stringify({ tag: "reportFailure", message: error instanceof Error ? error.message : "Report failed" })}\n`,
    );
    process.exitCode = 1;
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  await main();
}
