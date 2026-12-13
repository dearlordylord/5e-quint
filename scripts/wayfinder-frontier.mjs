import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const decisionLabels = new Set([
  "wayfinder:research",
  "wayfinder:prototype",
  "wayfinder:grilling",
  "wayfinder:task",
]);
const object = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

function issueProblems(issue, location) {
  if (!object(issue)) return [`${location}: expected an issue object`];
  const problems = [];
  if (!Number.isSafeInteger(issue.number) || issue.number < 1)
    problems.push(`${location}: invalid issue number`);
  if (issue.state !== "open" && issue.state !== "closed")
    problems.push(`${location}: invalid issue state`);
  if (Object.hasOwn(issue, "pull_request"))
    problems.push(`${location}: a pull request is not a decision issue`);
  return problems;
}

export function selectWayfinderFrontier(graph) {
  if (!object(graph) || !Array.isArray(graph.children))
    return { tag: "invalid", issues: ["expected a map and ordered children"] };
  const issues = issueProblems(graph.map, "map");
  if (
    !Array.isArray(graph.map?.labels) ||
    !graph.map.labels.some((label) => label?.name === "wayfinder:map")
  )
    issues.push("map: missing wayfinder:map label");
  const seen = new Set([graph.map?.number]);
  for (const [index, child] of graph.children.entries()) {
    const location = `child ${index + 1}`;
    if (!object(child)) {
      issues.push(`${location}: expected issue and blockers`);
      continue;
    }
    issues.push(...issueProblems(child.issue, location));
    const issue = child.issue;
    if (!object(issue)) continue;
    if (seen.has(issue.number)) issues.push(`${location}: duplicate issue`);
    seen.add(issue.number);
    if (
      !Array.isArray(issue.labels) ||
      issue.labels.filter((label) => decisionLabels.has(label?.name)).length !==
        1
    )
      issues.push(`${location}: expected exactly one decision label`);
    if (
      !Array.isArray(issue.assignees) ||
      issue.assignees.some(
        (assignee) => typeof assignee?.login !== "string" || !assignee.login,
      )
    )
      issues.push(`${location}: invalid assignees`);
    const needsBlockers =
      issue.state === "open" &&
      Array.isArray(issue.assignees) &&
      issue.assignees.length === 0;
    if (needsBlockers && !Array.isArray(child.blockers))
      issues.push(`${location}: missing native blocker snapshot`);
    else if (Array.isArray(child.blockers))
      for (const [blockerIndex, blocker] of child.blockers.entries())
        issues.push(
          ...issueProblems(blocker, `${location} blocker ${blockerIndex + 1}`),
        );
  }
  if (issues.length > 0) return { tag: "invalid", issues };
  return {
    tag: "valid",
    frontier: graph.children
      .filter(
        ({ issue, blockers }) =>
          issue.state === "open" &&
          issue.assignees.length === 0 &&
          blockers.every((blocker) => blocker.state === "closed"),
      )
      .map(({ issue }) => issue.number),
  };
}

export function readWayfinderFrontier(repository, mapNumber, api) {
  if (
    !/^[A-Za-z0-9_-]+\/[A-Za-z0-9_.-]+$/u.test(repository) ||
    [".", ".."].includes(repository.split("/")[1]) ||
    !Number.isSafeInteger(mapNumber) ||
    mapNumber < 1
  )
    return { tag: "invalid", issues: ["invalid repository or map number"] };
  const route = `repos/${repository}/issues`;
  const map = api(`${route}/${mapNumber}`);
  const mapResult = selectWayfinderFrontier({ map, children: [] });
  if (mapResult.tag === "invalid") return mapResult;
  if (map.number !== mapNumber)
    return {
      tag: "invalid",
      issues: ["map identity does not match the request"],
    };
  const children = api(`${route}/${mapNumber}/sub_issues`, true);
  if (!Array.isArray(children))
    return {
      tag: "invalid",
      issues: ["native sub-issues response is not an array"],
    };
  return selectWayfinderFrontier({
    map,
    children: children.map((issue) => ({
      issue,
      blockers:
        issueProblems(issue, "child").length === 0 &&
        issue.state === "open" &&
        Array.isArray(issue.assignees) &&
        issue.assignees.length === 0
          ? api(`${route}/${issue.number}/dependencies/blocked_by`, true)
          : undefined,
    })),
  });
}

function main() {
  const [mapArgument, ...extra] = process.argv.slice(2);
  if (!/^[1-9][0-9]*$/u.test(mapArgument ?? "") || extra.length > 0) {
    console.error("Usage: pnpm wayfinder:frontier <map-issue-number>");
    return 1;
  }
  const origin = execFileSync("git", ["remote", "get-url", "origin"], {
    encoding: "utf8",
    timeout: 30_000,
  }).trim();
  const repository = execFileSync(
    "gh",
    [
      "repo",
      "view",
      origin,
      "--json",
      "nameWithOwner",
      "--jq",
      ".nameWithOwner",
    ],
    { encoding: "utf8", timeout: 30_000 },
  ).trim();
  const result = readWayfinderFrontier(
    repository,
    Number(mapArgument),
    (route, paginated) => {
      const output = execFileSync(
        "gh",
        [
          "api",
          ...(paginated ? ["--paginate", "--jq", ".[] | @json"] : []),
          route,
        ],
        {
          encoding: "utf8",
          timeout: 30_000,
          maxBuffer: 16 * 1024 * 1024,
        },
      );
      if (!paginated) return JSON.parse(output);
      return output
        .split(/\r?\n/u)
        .filter(Boolean)
        .map((line) => JSON.parse(line));
    },
  );
  console.log(JSON.stringify(result, null, 2));
  return result.tag === "valid" ? 0 : 1;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
