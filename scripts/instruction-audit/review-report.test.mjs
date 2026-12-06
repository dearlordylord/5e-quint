import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import {
  mkdtemp,
  readFile,
  writeFile,
  chmod,
  rm,
  access,
} from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { after, before, test } from "node:test";
import { buildReviewReport } from "../review-report.mjs";

const execFileAsync = promisify(execFile);
const seen = [];
const server = createServer((request, response) => {
  seen.push(request.url);
  response.writeHead(request.url === "/missing" ? 404 : 200);
  response.end();
});
let origin;
before(async () => {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((done) => server.close(done)));
const content = () => ({
  explanation: ["The invariant is unchanged.\n## Problems"],
  problems: [],
  links: [{ label: "source", url: `${origin}/source` }],
});
const pr = () => ({ title: "Original [PR] title", url: `${origin}/pull/921` });

test("report order and visible source title survive Markdown-shaped input", async () => {
  const result = await buildReviewReport(content(), pr());
  assert.equal(result.tag, "ok");
  assert.ok(result.markdown.startsWith("# [Original \\[PR\\] title]"));
  assert.deepEqual(result.markdown.match(/^## .+$/gm), [
    "## Explanation",
    "## Problems",
  ]);
  assert.match(result.markdown, /No problems reported\./);
  assert.ok(result.markdown.includes(`${origin}/source`));
});

test("collects independent broken destinations before producing a report", async () => {
  const input = content();
  input.links = [
    { label: "missing", url: `${origin}/missing` },
    { label: "invalid", url: "file:///not-an-evidence-url" },
  ];
  const result = await buildReviewReport(input, pr());
  assert.equal(result.tag, "invalidReport");
  assert.equal(result.issues.length, 2);
  assert.ok(result.issues.some((issue) => issue.includes("404")));
});

test("does not infer fragment resolution from a successful HTTP destination", async () => {
  const input = content();
  input.links[0].url += "#missing";
  const result = await buildReviewReport(input, pr());
  assert.equal(result.tag, "invalidReport");
  assert.ok(result.issues[0].includes("Unsupported evidence URL fragment"));
});

test("serializes verified URL values rather than raw Markdown delimiters", async () => {
  const input = content();
  input.links[0].url = `${origin}/source?label=> <`;
  const result = await buildReviewReport(input, pr());
  assert.equal(result.tag, "ok");
  assert.ok(result.markdown.includes(`${origin}/source?label=%3E%20%3C`));
  assert.deepEqual(result.markdown.match(/^## .+$/gm), [
    "## Explanation",
    "## Problems",
  ]);
});

test("rejects malformed report data and findings without evidence", async () => {
  for (const input of [
    undefined,
    { ...content(), explanation: [] },
    { ...content(), problems: [{ description: "A finding", links: [] }] },
    { ...content(), title: "Replacement title" },
  ]) {
    assert.equal((await buildReviewReport(input, pr())).tag, "invalidReport");
  }
});

test("CLI reads the PR title and writes only fully verified reports", async () => {
  const directory = await mkdtemp(join(tmpdir(), "dnd-review-report-"));
  try {
    const metadata = join(directory, "pr.json");
    const log = join(directory, "calls.json");
    const input = join(directory, "input.json");
    const output = join(directory, "report.md");
    const gh = join(directory, "gh");
    await writeFile(metadata, JSON.stringify(pr()));
    await writeFile(
      gh,
      `#!/usr/bin/env node\nconst fs=require('node:fs'); fs.writeFileSync(process.env.REVIEW_CALLS,JSON.stringify(process.argv.slice(2)));process.stdout.write(fs.readFileSync(process.env.REVIEW_METADATA));\n`,
    );
    await chmod(gh, 0o755);
    const env = {
      ...process.env,
      PATH: `${directory}:${process.env.PATH}`,
      REVIEW_CALLS: log,
      REVIEW_METADATA: metadata,
    };
    const argumentsForReport = [
      resolve("scripts/review-report.mjs"),
      "--pr",
      pr().url,
      "--input",
      input,
      "--output",
      output,
    ];
    await writeFile(input, JSON.stringify(content()));
    await execFileAsync(process.execPath, argumentsForReport, { env });
    assert.deepEqual(JSON.parse(await readFile(log, "utf8")), [
      "pr",
      "view",
      pr().url,
      "--json",
      "title,url",
    ]);
    assert.match(
      await readFile(output, "utf8"),
      /## Explanation[\s\S]*## Problems/,
    );
    await rm(output);
    const broken = content();
    broken.links[0].url = `${origin}/missing`;
    await writeFile(input, JSON.stringify(broken));
    await assert.rejects(
      execFileAsync(process.execPath, argumentsForReport, { env }),
    );
    await assert.rejects(access(output));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
