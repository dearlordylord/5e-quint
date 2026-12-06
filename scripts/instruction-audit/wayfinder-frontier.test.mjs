import assert from "node:assert/strict";
import { test } from "node:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  readWayfinderFrontier,
  selectWayfinderFrontier,
} from "../wayfinder-frontier.mjs";

const issue = (number, overrides = {}) => ({
  number,
  state: "open",
  labels: [{ name: "wayfinder:task" }],
  assignees: [],
  ...overrides,
});
const map = issue(1, { labels: [{ name: "wayfinder:map" }] });
const child = (number, blockers = [], overrides = {}) => ({
  issue: issue(number, overrides),
  blockers,
});

test("frontier retains native child order, excludes assigned/closed/open-blocked issues", () => {
  const children = [
    child(8, [issue(90, { state: "closed" })]),
    child(3, [issue(91, { state: "closed" }), issue(92)]),
    child(5, [], { assignees: [{ login: "fixture-owner" }] }),
    child(4, [], { state: "closed" }),
    child(2),
  ];
  assert.deepEqual(selectWayfinderFrontier({ map, children }), {
    tag: "valid",
    frontier: [8, 2],
  });
  assert.deepEqual(selectWayfinderFrontier({ map, children: [] }), {
    tag: "valid",
    frontier: [],
  });
});

test("unknown/malformed graph facts fail instead of appearing unblocked", () => {
  for (const graph of [
    { map: issue(1), children: [] },
    { map: { ...map, pull_request: {} }, children: [] },
    { map, children: [child(2, [{ number: 9, state: "unknown" }])] },
    { map, children: [{ issue: issue(2) }] },
    { map, children: [child(2, [], { assignees: undefined })] },
    {
      map,
      children: [
        child(2, [], {
          labels: [{ name: "wayfinder:task" }, { name: "wayfinder:research" }],
        }),
      ],
    },
    { map, children: [child(2), child(2)] },
  ])
    assert.equal(selectWayfinderFrontier(graph).tag, "invalid");
});

test("reader uses native relationships for every blocker and never requests mutation", () => {
  const requests = [];
  const responses = new Map([
    ["repos/fixture/repo/issues/1", map],
    ["repos/fixture/repo/issues/1/sub_issues", [issue(8), issue(2)]],
    [
      "repos/fixture/repo/issues/8/dependencies/blocked_by",
      [issue(90, { state: "closed" }), issue(91)],
    ],
    ["repos/fixture/repo/issues/2/dependencies/blocked_by", []],
  ]);
  const result = readWayfinderFrontier(
    "fixture/repo",
    1,
    (path, paginated = false) => {
      requests.push({ path, paginated });
      assert(responses.has(path));
      return responses.get(path);
    },
  );
  assert.deepEqual(result, { tag: "valid", frontier: [2] });
  assert.equal(requests.length, 4);
  assert.equal(requests.filter((r) => r.paginated).length, 3);
  assert.equal(
    readWayfinderFrontier("../bad", 1, () => assert.fail()).tag,
    "invalid",
  );
});

test("reader skips blocker I/O for closed or assigned children", () => {
  const routes = [];
  const result = readWayfinderFrontier("fixture/repo", 1, (path) => {
    routes.push(path);
    if (path.endsWith("/sub_issues"))
      return [
        issue(2, { state: "closed" }),
        issue(3, { assignees: [{ login: "fixture-owner" }] }),
      ];
    assert.equal(path, "repos/fixture/repo/issues/1");
    return map;
  });
  assert.deepEqual(result, { tag: "valid", frontier: [] });
  assert.equal(routes.length, 2);
});

test("CLI consumes all native pages, including an open blocker on a later page", (t) => {
  const directory = mkdtempSync(join(tmpdir(), "dnd-wayfinder-frontier-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const responses = {
    "repos/fixture/repo/issues/1": map,
    "repos/fixture/repo/issues/1/sub_issues": [[issue(8)], [issue(2)]],
    "repos/fixture/repo/issues/8/dependencies/blocked_by": [
      [issue(90, { state: "closed" })],
      [issue(91)],
    ],
    "repos/fixture/repo/issues/2/dependencies/blocked_by": [[]],
  };
  writeFileSync(join(directory, "responses.json"), JSON.stringify(responses));
  writeFileSync(
    join(directory, "gh"),
    `#!/usr/bin/env node
import fs from "node:fs";
const args = process.argv.slice(2);
if(args[0] === "repo") {
  if(args[1] !== "view" || !args[2] || args[2].startsWith("--")) process.exit(45);
  console.log("fixture/repo");
}
else {
  if(args[0] !== "api" || args.some(a => ["--method", "-X", "-f", "-F"].includes(a))) process.exit(42);
  const responses = JSON.parse(fs.readFileSync(new URL("responses.json", import.meta.url)));
  const response = responses[args.at(-1)];
  if(response === undefined) process.exit(43);
  if(Array.isArray(response)) {
    if(!args.includes("--paginate") || args[args.indexOf("--jq") + 1] !== ".[] | @json") process.exit(44);
    for(const item of response.flat()) console.log(JSON.stringify(item));
  } else console.log(JSON.stringify(response));
}
`,
    { mode: 0o755 },
  );
  const output = execFileSync(
    process.execPath,
    [fileURLToPath(new URL("../wayfinder-frontier.mjs", import.meta.url)), "1"],
    {
      encoding: "utf8",
      env: { ...process.env, PATH: directory + delimiter + process.env.PATH },
      timeout: 10_000,
    },
  );
  assert.deepEqual(JSON.parse(output), { tag: "valid", frontier: [2] });
});
