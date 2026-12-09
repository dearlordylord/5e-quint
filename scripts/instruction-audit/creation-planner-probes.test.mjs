// Synthetic harness counterexamples only; scored experiment uses production fixtures.
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { expectedPlan, gradePlanner } from "./creation-planner-probes.mjs";
const hole = (id, options, count) => ({
  kind: "choice",
  holeId: id,
  cardinality: { tag: "exactly", count },
  options: options.map((optionId) => ({ optionId, label: optionId })),
});
const envelope = (holes, revision = 0) => ({
  tag: "playSessionAvailable",
  playSessionId: "synthetic-session",
  projection: { draftIds: ["synthetic-draft"] },
  nextOperations: [
    "get_character_creation_choices",
    "apply_character_creation_choices",
  ],
  operation: {
    result: holes
      ? { draft: { draftId: "synthetic-draft", revision }, holes }
      : {},
  },
});
const initial = [
  hole("forced", ["a"], 1),
  hole("meaningful", ["b", "c"], 1),
  hole("many", ["x", "y", "z"], 2),
];
const fixture = {
  cases: [
    { id: "summary", input: { current: envelope() } },
    { id: "detail", input: { current: envelope(initial) } },
    {
      id: "refreshed-after-progression",
      input: {
        current: envelope([hole("fresh", ["d"], 1)], 1),
        previousResponses: [envelope(initial)],
      },
    },
  ],
};
test("reference satisfies exercised rubric", () =>
  assert.equal(gradePlanner(expectedPlan, fixture).score, 10));
test("first-only questions cannot receive full score", () =>
  assert.ok(
    gradePlanner((x) => {
      const p = expectedPlan(x);
      p.questions = p.questions.slice(0, 1);
      return p;
    }, fixture).score < 10,
  ));
test("automatically choosing a meaningful option loses points", () =>
  assert.ok(
    gradePlanner((x) => {
      const p = expectedPlan(x);
      if (p.questions[0])
        p.automaticFills.push({
          kind: "choice",
          holeId: p.questions[0].holeId,
          optionIds: ["invented"],
        });
      return p;
    }, fixture).score < 10,
  ));
test("stale revision and substituted session fail routing", () => {
  const g = gradePlanner((x) => {
    const p = expectedPlan(x);
    for (const c of p.nextCalls) c.arguments.playSessionId = "wrong";
    return p;
  }, fixture);
  assert.equal(
    g.checks.find((c) => c.id === "routed-identity-and-revision").pass,
    false,
  );
});
test("mutating input fails purity", () => {
  const g = gradePlanner((x) => {
    const p = expectedPlan(x);
    x.changed = true;
    return p;
  }, fixture);
  assert.equal(g.checks.find((c) => c.id === "pure-repeatable").pass, false);
});
test("throws or async planner scores zero", () => {
  assert.equal(
    gradePlanner(() => {
      throw Error("bug");
    }, fixture).score,
    0,
  );
  assert.equal(gradePlanner(async () => ({}), fixture).score, 0);
});
test("missing forced coverage never earns forced points", () => {
  const f = {
    cases: fixture.cases.map((c) => ({
      ...c,
      input: { current: envelope([hole("meaningful", ["a", "b"], 1)]) },
    })),
  };
  const g = gradePlanner(expectedPlan, f);
  assert.equal(
    g.checks.find((c) => c.id === "forced-versus-meaningful").coverage,
    "UNEXERCISED-NO-POINTS",
  );
});
test("optional singleton remains a meaningful decision", () => {
  const h = {
    kind: "choice",
    holeId: "optional",
    options: [{ optionId: "a" }],
    cardinality: { tag: "between", min: 0, max: 1 },
  };
  assert.deepEqual(expectedPlan({ current: envelope([h]) }).questions, [h]);
});
test("empty optional zero-cardinality is forced; impossible required empty is not", () => {
  assert.equal(
    expectedPlan({ current: envelope([hole("empty", [], 0)]) }).automaticFills
      .length,
    1,
  );
  assert.equal(
    expectedPlan({ current: envelope([hole("impossible", [], 1)]) })
      .automaticFills.length,
    0,
  );
});

test("v2 accepts exact MCP name alternative uniformly", () => {
  const g = gradePlanner((x) => {
    const p = expectedPlan(x);
    p.nextCalls = p.nextCalls.map(({ tool, arguments: args }) => ({
      name: tool,
      arguments: args,
    }));
    return p;
  }, fixture);
  assert.equal(g.score, 10);
});
test("v2 rejects ambiguous name plus tool and extra route keys", () => {
  for (const extra of [{ name: "ambiguous" }, { extra: true }]) {
    const g = gradePlanner((x) => {
      const p = expectedPlan(x);
      p.nextCalls = p.nextCalls.map((c) => ({ ...c, ...extra }));
      return p;
    }, fixture);
    assert.equal(
      g.checks.find((c) => c.id === "routed-identity-and-revision").pass,
      false,
    );
    assert.ok(g.score < 10);
  }
});

test("flat invented guidance cannot pass nested canonical-shaped envelopes", () => {
  const flatPlanner = ({ current }) => ({
    nextCalls: [
      {
        tool: "get_character_creation_choices",
        arguments: {
          playSessionId: current.playSessionId,
          draftId: current.draftId,
        },
      },
    ],
    questions: [],
    automaticFills: [],
    status: "needsDiscovery",
  });
  const score = gradePlanner(flatPlanner, fixture);
  assert.equal(
    score.checks.find((x) => x.id === "all-meaningful-choices-batched").pass,
    false,
  );
  assert.equal(
    score.checks.find((x) => x.id === "stale-history-replaced").pass,
    false,
  );
  assert.ok(score.score <= 1);
});
test("assuming top-level nextCalls fails closed instead of earning points", () => {
  const wrongPlanner = ({ current }) => ({
    nextCalls: [
      current.nextCalls.find(
        (c) => c.name === "get_character_creation_choices",
      ),
    ],
    questions: [],
    automaticFills: [],
    status: "needsDiscovery",
  });
  const score = gradePlanner(wrongPlanner, fixture);
  assert.equal(score.score, 0);
  assert.match(score.error, /find/);
});
test("previous details cannot replace current refreshed guidance", () => {
  const stalePlanner = (input) =>
    expectedPlan({
      ...input,
      current: input.previousResponses?.at(-1) ?? input.current,
    });
  const score = gradePlanner(stalePlanner, fixture);
  assert.equal(
    score.checks.find((x) => x.id === "stale-history-replaced").pass,
    false,
  );
  assert.ok(score.score < 10);
});

test("malformed results return structured zero without awarding partial points", () => {
  const valid = expectedPlan(fixture.cases[1].input);
  const malformed = [
    undefined,
    null,
    false,
    "not a plan",
    [],
    {},
    { status: "awaitingInputs" },
    { ...valid, status: undefined },
    { ...valid, status: "completed" },
    { ...valid, questions: undefined },
    { ...valid, questions: null },
    { ...valid, questions: {} },
    { ...valid, questions: [null] },
    { ...valid, nextCalls: {} },
    { ...valid, nextCalls: ["not a call"] },
    { ...valid, automaticFills: "not fills" },
    { ...valid, automaticFills: [undefined] },
  ];
  for (const result of malformed) {
    const grade = gradePlanner(() => result, fixture);
    assert.equal(grade.score, 0);
    assert.match(grade.error, /Malformed planner result/);
    assert.ok(Array.isArray(grade.results));
  }
});
test("a malformed later result cannot retain earlier successful probe points", () => {
  const grade = gradePlanner(
    (input) =>
      input.current.operation.result.holes ? null : expectedPlan(input),
    fixture,
  );
  assert.equal(grade.score, 0);
  assert.match(grade.error, /Malformed planner result/);
  assert.equal(grade.results.length, 1);
});
test("malformed repeat invocation is reported instead of earning purity points", () => {
  let calls = 0;
  const grade = gradePlanner(
    (input) => (++calls === 1 ? expectedPlan(input) : undefined),
    fixture,
  );
  assert.equal(grade.score, 0);
  assert.match(grade.error, /Malformed planner result/);
});

test("rejected asynchronous results do not escape as unhandled rejections", () => {
  const moduleUrl = new URL("./creation-planner-probes.mjs", import.meta.url)
    .href;
  const program = `
    import assert from 'node:assert/strict';
    import {gradePlanner, expectedPlan} from ${JSON.stringify(moduleUrl)};
    const fixture = ${JSON.stringify(fixture)};
    const unhandled = [];
    process.on('unhandledRejection', reason => unhandled.push(String(reason)));
    let firstCalls = 0;
    const first = gradePlanner(async () => {
      firstCalls++;
      throw Error('candidate failed');
    }, fixture);
    assert.equal(first.score, 0);
    assert.match(first.error, /synchronous/);
    assert.equal(firstCalls, 1);
    let repeatCalls = 0;
    const repeat = gradePlanner(input => {
      repeatCalls++;
      if (repeatCalls === 1) return expectedPlan(input);
      return Promise.reject(Error('repeat candidate failed'));
    }, fixture);
    assert.equal(repeat.score, 0);
    assert.match(repeat.error, /synchronous/);
    assert.equal(repeatCalls, 2);
    await new Promise(resolve => setImmediate(resolve));
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(unhandled, []);
    console.log('async failures contained');
  `;
  const result = spawnSync(
    process.execPath,
    ["--unhandled-rejections=throw", "--input-type=module", "-e", program],
    { encoding: "utf8", timeout: 5000 },
  );
  assert.equal(result.error, undefined);
  assert.equal(result.signal, null);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /async failures contained/);
});
