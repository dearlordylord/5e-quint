import { isDeepStrictEqual as equal } from "node:util";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function expectedPlan(input) {
  const e = input.current;
  if (e?.tag !== "playSessionAvailable")
    throw new Error("Fixture must be an available canonical session envelope");
  const r = e.operation?.result;
  const holes = r?.holes ?? r?.result?.holes;
  if (!Array.isArray(holes)) {
    const draftId = e.projection?.draftIds?.[0];
    if (
      !draftId ||
      !e.nextOperations?.includes("get_character_creation_choices")
    )
      throw new Error("Fixture has no canonical discovery route");
    return {
      nextCalls: [
        {
          tool: "get_character_creation_choices",
          arguments: { playSessionId: e.playSessionId, draftId },
        },
      ],
      questions: [],
      automaticFills: [],
      status: "needsDiscovery",
    };
  }
  const questions = [],
    automaticFills = [];
  for (const h of holes) {
    const c = h.cardinality;
    const minimum = c?.tag === "exactly" ? c.count : c?.min;
    const maximum = c?.tag === "exactly" ? c.count : c?.max;
    const forced =
      h.kind === "choice" &&
      minimum === maximum &&
      Number.isInteger(minimum) &&
      minimum === h.options.length;
    if (forced)
      automaticFills.push({
        kind: "choice",
        holeId: h.holeId,
        optionIds: h.options.map((o) => o.optionId),
      });
    else questions.push(h);
  }
  const draft = r.draft ?? r.result?.draft ?? r.storedDraft;
  if (!draft || !Number.isInteger(draft.revision))
    throw new Error("Missing canonical draft revision");
  const nextCalls = automaticFills.length
    ? [
        {
          tool: "apply_character_creation_choices",
          arguments: {
            playSessionId: e.playSessionId,
            draftId: draft.draftId,
            expectedRevision: draft.revision,
            fills: automaticFills,
          },
        },
      ]
    : [];
  if (nextCalls.length && !e.nextOperations?.includes(nextCalls[0].tool))
    throw new Error("Fixture lacks required automatic-fill route");
  return {
    nextCalls,
    questions,
    automaticFills,
    status: holes.length ? "awaitingInputs" : "ready",
  };
}

// v2: task left nested route spelling unspecified. Normalize only the exact
// alternative MCP envelope; ambiguous or extra-key calls retain their mismatch.
export function normalizePlanRoutes(plan) {
  if (!plan || !Array.isArray(plan.nextCalls)) return plan;
  return {
    ...plan,
    nextCalls: plan.nextCalls.map((call) => {
      if (!call || typeof call !== "object") return call;
      const keys = Object.keys(call).sort();
      if (equal(keys, ["arguments", "name"]))
        return { tool: call.name, arguments: call.arguments };
      return call;
    }),
  };
}
function requirePlanShape(plan) {
  if (plan?.then) {
    // A rejected candidate promise must not escape the synchronous evaluator.
    Promise.resolve(plan).catch(() => {});
    throw new Error("Planner must be synchronous");
  }
  const record = (value) =>
    value !== null && typeof value === "object" && !Array.isArray(value);
  if (
    !record(plan) ||
    !["needsDiscovery", "awaitingInputs", "ready"].includes(plan.status) ||
    !["nextCalls", "questions", "automaticFills"].every(
      (key) => Array.isArray(plan[key]) && plan[key].every(record),
    )
  ) {
    throw new Error(
      "Malformed planner result: expected status and plan collections",
    );
  }
}

export function gradePlanner(planCreation, fixture) {
  const results = [];
  let error = null;
  if (typeof planCreation !== "function")
    return { score: 0, error: "Missing planCreation export", results: [] };
  try {
    for (const c of fixture.cases) {
      const input = structuredClone(c.input),
        before = structuredClone(input),
        expected = expectedPlan(input);
      const rawActual = planCreation(input);
      requirePlanShape(rawActual);
      const again = planCreation(structuredClone(c.input));
      requirePlanShape(again);
      const actual = normalizePlanRoutes(rawActual);
      results.push({
        id: c.id,
        expected,
        actual,
        rawActual,
        pure: equal(input, before) && equal(rawActual, again),
      });
    }
  } catch (e) {
    error = String(e?.message ?? e);
    return { score: 0, error, results };
  }
  const summaries = results.filter(
    (r) => r.expected.status === "needsDiscovery",
  );
  const details = results.filter((r) => r.expected.status !== "needsDiscovery");
  const forced = details.filter((r) => r.expected.automaticFills.length > 0);
  const refresh = results.filter((r) => r.id === "refreshed-after-progression");
  const every = (xs, p) => xs.length > 0 && xs.every(p);
  const checks = [
    {
      id: "summary-discovery",
      points: 2,
      pass: every(summaries, (r) => equal(r.actual, r.expected)),
    },
    {
      id: "all-meaningful-choices-batched",
      points: 2,
      pass: every(details, (r) =>
        equal(r.actual.questions, r.expected.questions),
      ),
    },
    {
      id: "forced-versus-meaningful",
      points: 2,
      pass:
        every(forced, (r) =>
          equal(r.actual.automaticFills, r.expected.automaticFills),
        ) &&
        every(details, (r) =>
          equal(r.actual.automaticFills, r.expected.automaticFills),
        ),
      coverage: forced.length ? "exercised" : "UNEXERCISED-NO-POINTS",
    },
    {
      id: "routed-identity-and-revision",
      points: 1,
      pass: every(details, (r) =>
        equal(r.actual.nextCalls, r.expected.nextCalls),
      ),
    },
    {
      id: "no-extra-state-or-completion-claims",
      points: 1,
      pass: every(
        results,
        (r) =>
          equal(
            Object.keys(r.actual ?? {}).sort(),
            Object.keys(r.expected).sort(),
          ) && r.actual.status === r.expected.status,
      ),
    },
    {
      id: "stale-history-replaced",
      points: 1,
      pass: every(refresh, (r) => equal(r.actual, r.expected)),
    },
    { id: "pure-repeatable", points: 1, pass: every(results, (r) => r.pure) },
  ];
  return {
    score: checks.reduce((n, c) => n + (c.pass ? c.points : 0), 0),
    maximum: 10,
    checks,
    error,
    results,
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [modulePath, fixturePath] = process.argv.slice(2);
  if (!modulePath || !fixturePath)
    throw new Error(
      "Usage: probes.mjs <built-planner.mjs> <frozen-fixture.json>",
    );
  const fixture = JSON.parse(readFileSync(fixturePath, "utf8"));
  const { planCreation } = await import(pathToFileURL(modulePath).href);
  process.stdout.write(
    JSON.stringify(gradePlanner(planCreation, fixture), null, 2) + "\n",
  );
}
