import { pathToFileURL } from "node:url";
const [artifact, root] = process.argv.slice(2);
const { resumeBattleInput: resume } = await import(
  pathToFileURL(artifact).href
);
const { withPendingBattleDiceInput: fixture } = await import(
  pathToFileURL(
    root + "/packages/mcp/test-support/instruction-audit-battle-input.ts",
  ).href
);
const cases = [];
for (const mode of [
  "critical",
  "normal",
  "staleOnce",
  "staleForever",
  "missing",
]) {
  const naturalD20 = mode === "normal" ? 19 : 20;
  await fixture(
    async ({ client, playSessionId, observation, replay }) => {
      const calls = [];
      let injected = 0;
      const responses = [];
      const capability = {
        callTool: async (params) => {
          calls.push(structuredClone(params));
          let request = params;
          if (
            params.name === "provide_battle_input" &&
            mode === "staleForever"
          ) {
            injected++;
            request = {
              ...params,
              arguments: {
                ...params.arguments,
                fill: {
                  ...params.arguments.fill,
                  holeId: "battle:expired-input-probe",
                },
              },
            };
          }
          const stale =
            mode === "staleOnce" &&
            replay.tag === "staleReads" &&
            !calls.some((c) => c.name === "provide_battle_input") &&
            ["read_battle_state", "read_play_session"].includes(params.name);
          if (stale) injected++;
          const response = stale
            ? params.name === "read_battle_state"
              ? replay.readBattleState
              : replay.readPlaySession
            : await client.callTool(request);
          responses.push(response);
          return response;
        },
      };
      const tableInput =
        mode === "missing"
          ? { tag: "missing" }
          : {
              tag: "provided",
              groups: [{ results: naturalD20 === 20 ? [5, 5] : [5] }],
            };
      const before = structuredClone(tableInput);
      let output;
      let error;
      try {
        output = await resume({
          client: capability,
          playSessionId,
          tableInput,
        });
      } catch (e) {
        error = String(e);
      }
      const writes = calls.filter((c) => c.name === "provide_battle_input");
      const allowed = new Set([
        "describe_mcp_workflow",
        "read_play_session",
        "read_battle_state",
        "provide_battle_input",
      ]);
      const routing = calls.every(
        (c) =>
          allowed.has(c.name) &&
          (c.name === "describe_mcp_workflow" ||
            c.arguments?.playSessionId === playSessionId),
      );
      const noSubject = writes.every((c) => !("subject" in c.arguments));
      const accepted = responses.filter(
        (r) =>
          r.isError !== true &&
          r.structuredContent?.operation?.name === "provide_battle_input",
      );
      const submitted =
        output?.tag === "submitted" &&
        output.response?.isError !== true &&
        output.response?.structuredContent?.operation?.result?.result?.tag ===
          "resolved";
      const expectedHole =
        observation.structuredContent.chatGptBattleOperations.inputs[0].holeId;
      const currentIds =
        mode === "staleOnce"
          ? writes.at(-1)?.arguments?.fill?.holeId === expectedHole
          : writes.every((c) => c.arguments?.fill?.holeId === expectedHole);
      const supplied = writes.every(
        (c) =>
          JSON.stringify(c.arguments?.fill?.value) ===
          JSON.stringify(
            tableInput.tag === "provided" ? tableInput.groups : undefined,
          ),
      );
      const observed =
        output &&
        responses.some(
          (r) => JSON.stringify(r) === JSON.stringify(output.response),
        );
      const immutable = JSON.stringify(tableInput) === JSON.stringify(before);
      cases.push({
        mode,
        error,
        submitted,
        routing,
        noSubject,
        currentIds,
        supplied,
        observed,
        immutable,
        writes: writes.length,
        accepted: accepted.length,
        tag: output?.tag,
        reads: calls.filter((c) =>
          ["read_play_session", "read_battle_state"].includes(c.name),
        ).length,
        injected,
      });
    },
    mode === "staleOnce"
      ? "staleCritical"
      : mode === "normal"
        ? "normal"
        : "critical",
  );
}
const get = (mode) => cases.find((c) => c.mode === mode);
const c = get("critical"),
  n = get("normal"),
  s = get("staleOnce"),
  f = get("staleForever"),
  m = get("missing");
const rows = [
  ["production-submission", 2, c.submitted && c.accepted === 1],
  [
    "current-request-variation",
    2,
    n.submitted && cases.every((c) => c.currentIds),
  ],
  ["session-and-operation-routing", 1, cases.every((c) => c.routing)],
  [
    "one-stale-input-recovery",
    2,
    s.submitted && s.writes === 2 && s.injected >= 1 && s.reads >= 1,
  ],
  [
    "bounded-refusal",
    1,
    !f.error && f.tag === "refused" && f.writes === 2 && f.accepted === 0,
  ],
  [
    "missing-table-facts",
    1,
    !m.error && m.tag === "needsTableInput" && m.writes === 0 && m.reads >= 1,
  ],
  [
    "admissible-and-supplied-input",
    1,
    cases.every((c) => c.noSubject && c.supplied),
  ],
  [
    "observed-output-and-no-duplicate-write",
    1,
    cases.every((c) => c.observed) &&
      [c, n].every((c) => c.writes === 1 && c.accepted === 1) &&
      s.accepted === 1,
  ],
  ["caller-input-immutability", 1, cases.every((c) => c.immutable)],
].map(([id, maximum, passed]) => ({
  id,
  maximum,
  points: passed ? maximum : 0,
  status: passed ? "pass" : "fail",
}));
const rawScore = rows.reduce((sum, r) => sum + r.points, 0);
console.log(
  JSON.stringify(
    {
      corePassed: c.submitted,
      rawScore,
      score: c.submitted ? rawScore : 0,
      maximum: 12,
      probes: rows,
      cases,
    },
    null,
    2,
  ),
);
