import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { executeQualityMilestone } from "./workspace-quality-harness.mjs";
import qualityPlan from "./quality-milestone-plan.cjs";
import {
  verificationIndex,
  verificationInputs,
  receiptCoversSourceCheck,
  readReceipt,
  writeReceipt,
} from "./verification-receipts.mjs";
import {
  captureDialogueFailures,
  dialogueWorkflowOptions,
  runDialogueWorkflow,
} from "./dialogue-workflow.mjs";

const check = (id, prerequisites = []) => ({
  id,
  command: "fixture",
  args: [id],
  prerequisites,
});
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "dnd-verification-workflow-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const args of [
    ["init", "--quiet"],
    [
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=fixture@example.invalid",
      "commit",
      "--quiet",
      "--allow-empty",
      "-m",
      "fixture",
    ],
  ])
    assert.equal(spawnSync("git", args, { cwd: root }).status, 0);
  writeFileSync(join(root, "source.txt"), "before");
  return root;
}

test("ordinary failure stops independent expensive work; diagnostic mode collects", () => {
  for (const collectAll of [false, true]) {
    const calls = [];
    const result = executeQualityMilestone(
      [check("failure"), check("expensive")],
      {
        collectAll,
        execute: ({ id }) => {
          calls.push(id);
          return { status: id === "failure" ? 1 : 0 };
        },
        write: () => {},
      },
    );
    assert.deepEqual(
      calls,
      collectAll ? ["failure", "expensive"] : ["failure"],
    );
    assert.equal(result.exitCode, 1);
  }
});

test("emergency stops even diagnostic collection", () => {
  const calls = [];
  const result = executeQualityMilestone([check("oom"), check("expensive")], {
    collectAll: true,
    execute: ({ id }) => {
      calls.push(id);
      return { status: 137 };
    },
    write: () => {},
  });
  assert.deepEqual(calls, ["oom"]);
  assert.equal(result.exitCode, 137);
});

test("canonical plan has valid dependency ordering and defers expensive work", () => {
  const plan = qualityPlan.QUALITY_MILESTONE_PLAN;
  const prior = new Set();
  for (const entry of plan) {
    assert(!prior.has(entry.id));
    assert(entry.prerequisites.every((id) => prior.has(id)));
    prior.add(entry.id);
  }
  const index = (id) => plan.findIndex((entry) => entry.id === id);
  assert(index("markdown-links") < index("build"));
  assert(index("lint") < index("typecheck"));
  assert.equal(plan.at(-1).id, "coverage");
  assert.deepEqual(
    plan.at(-1).prerequisites,
    plan.slice(0, -1).map(({ id }) => id),
  );
});

test("receipt names exact scope, source, command, and stable successful execution", (t) => {
  const root = fixture(t),
    path = join(root, ".audit/receipt.json");
  const fingerprint = verificationInputs(root),
    entry = check("local");
  writeReceipt(path, {
    inputSha256: fingerprint,
    inputsStable: true,
    plan: [entry],
    outcomes: [{ id: "local", status: "PASS" }],
  });
  const receipt = readReceipt(path);
  assert(receiptCoversSourceCheck(receipt, verificationInputs(root), entry));
  assert(!receiptCoversSourceCheck(receipt, fingerprint, check("another")));
  assert(
    !receiptCoversSourceCheck(receipt, fingerprint, {
      ...entry,
      args: ["changed"],
    }),
  );
  const sourceMode = statSync(join(root, "source.txt")).mode & 0o777;
  chmodSync(join(root, "source.txt"), sourceMode ^ 0o100);
  assert(!receiptCoversSourceCheck(receipt, verificationInputs(root), entry));
  chmodSync(join(root, "source.txt"), sourceMode);
  assert(
    !receiptCoversSourceCheck(
      { ...receipt, inputsStable: false },
      fingerprint,
      entry,
    ),
  );
  assert(
    !receiptCoversSourceCheck(
      { ...receipt, outcomes: [{ id: "local", status: "FAIL" }] },
      fingerprint,
      entry,
    ),
  );
  writeFileSync(join(root, "source.txt"), "after");
  assert(!receiptCoversSourceCheck(receipt, verificationInputs(root), entry));
  writeFileSync(join(root, "source.txt"), "before");
  assert(receiptCoversSourceCheck(receipt, verificationInputs(root), entry));
  rmSync(join(root, "source.txt"));
  assert(!receiptCoversSourceCheck(receipt, verificationInputs(root), entry));
  writeFileSync(path, "null");
  assert.equal(readReceipt(path), null);
  writeFileSync(path, '{"version":1,"outcomes":[null]}');
  assert.equal(readReceipt(path), null);
});

test("source receipts can be inspected using a recorded foreign runtime without claiming local execution", (t) => {
  const root = fixture(t),
    path = join(root, ".audit/foreign-runtime.json"),
    entry = check("local");
  const runtime = {
    node: "v0.0.0-fixture",
    platform: "fixture-platform",
    arch: "fixture-cpu",
  };
  writeReceipt(path, {
    inputSha256: verificationInputs(root, runtime),
    inputsStable: true,
    plan: [entry],
    outcomes: [{ id: "local", status: "PASS" }],
  });
  const recorded = JSON.parse(readFileSync(path, "utf8"));
  writeFileSync(path, JSON.stringify({ ...recorded, runtime }));
  const receipt = readReceipt(path);
  assert(
    receiptCoversSourceCheck(
      receipt,
      verificationInputs(root, receipt.runtime),
      entry,
    ),
  );
  assert(!receiptCoversSourceCheck(receipt, verificationInputs(root), entry));
});

test("an index-only change invalidates source evidence for Git-aware checks", (t) => {
  const root = fixture(t),
    before = verificationInputs(root);
  const added = spawnSync("git", ["add", "source.txt"], { cwd: root });
  assert.equal(added.status, 0);
  assert.notEqual(verificationInputs(root), before);
  assert.equal(readFileSync(join(root, "source.txt"), "utf8"), "before");
});

test("verification captures a Git index larger than the subprocess default buffer", (t) => {
  const root = fixture(t);
  const blob = spawnSync("git", ["hash-object", "-w", "--stdin"], {
    cwd: root,
    input: "",
    encoding: "utf8",
  });
  assert.equal(blob.status, 0);
  const paths = Array.from(
    { length: 5000 },
    (_, index) =>
      `entry-${String(index).padStart(5, "0")}-${"x".repeat(180)}.ts`,
  );
  const indexed = spawnSync("git", ["update-index", "--index-info"], {
    cwd: root,
    input: paths
      .map((path) => `100644 ${blob.stdout.trim()}\t${path}\n`)
      .join(""),
    encoding: "utf8",
  });
  assert.equal(indexed.status, 0);
  const captured = verificationIndex(root);
  assert(Buffer.byteLength(captured) > 1024 * 1024);
  const entries = captured.split("\0").filter(Boolean);
  assert.equal(entries.length, paths.length);
  assert(entries[0].endsWith(`\t${paths[0]}`));
  assert(entries.at(-1).endsWith(`\t${paths.at(-1)}`));
});

test("a killed Git subprocess retains SIGKILL, PID and emergency exit semantics", (t) => {
  const root = fixture(t),
    bin = join(root, ".audit/bin");
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, "git"), "#!/bin/sh\nkill -KILL $$\n");
  chmodSync(join(bin, "git"), 0o755);
  const originalPath = process.env.PATH;
  process.env.PATH = `${bin}:${originalPath}`;
  try {
    assert.throws(
      () => verificationInputs(root),
      (error) =>
        error.exitCode === 137 &&
        /SIGKILL/u.test(error.message) &&
        /pid \d+/u.test(error.message),
    );
  } finally {
    process.env.PATH = originalPath;
  }
});

test("repair has hard budgets and qualification refuses resume before execution", () => {
  const args = [
    "--out",
    join(tmpdir(), "unused-dnd-workflow-output"),
    "--case",
    "fixture",
  ];
  const repair = dialogueWorkflowOptions(["repair", ...args]);
  assert(repair.args.includes("12"));
  assert.throws(
    () => dialogueWorkflowOptions(["repair", ...args, "--max-calls", "13"]),
    /between/,
  );
  assert.throws(
    () => dialogueWorkflowOptions(["qualify", ...args, "--resume", "prior"]),
    /fresh dialogue/,
  );
  assert.throws(
    () =>
      dialogueWorkflowOptions(["qualify", ...args, "--prepare-only", "true"]),
    /Unknown/,
  );
  assert.throws(
    () =>
      dialogueWorkflowOptions([
        "qualify",
        "--out",
        args[1],
        "--prompt",
        join(import.meta.dirname, "verification-workflow.test.mjs"),
      ]),
    /explicit --expect/,
  );
  const codex = dialogueWorkflowOptions([
    "repair",
    ...args,
    "--client",
    "codex",
  ]);
  assert(!codex.args.includes("--max-turns"));
});

test("failure capsule preserves actual pre-state, request, response, rolls and schema bytes", (t) => {
  const root = fixture(t);
  const call = {
    callId: "failed",
    name: "provide_battle_input",
    arguments: { fill: { faces: [1, 6, 13, 13] } },
    result: { isError: true },
  };
  writeFileSync(join(root, "calls.jsonl"), JSON.stringify(call) + "\n");
  const before = {
    label: "initial",
    states: { pending: "savingThrowOutcome" },
  };
  writeFileSync(
    join(root, "observations.jsonl"),
    [before, { callId: "failed", states: before.states }]
      .map(JSON.stringify)
      .join("\n"),
  );
  const schema = '{"tools":[{"name":"provide_battle_input"}]}\n';
  writeFileSync(join(root, "request-tools-0.json"), schema);
  const [path] = captureDialogueFailures(root, [call]);
  const capsule = JSON.parse(readFileSync(path, "utf8"));
  assert.deepEqual(capsule.before, before);
  assert.deepEqual(capsule.requestAndResponse, call);
  assert.equal(
    readFileSync(
      join(root, "failure-evidence/original/request-tools-0.json"),
      "utf8",
    ),
    schema,
  );
  assert.match(capsule.checkpointScope, /not a pre-call/);
});

function driverFixture(t) {
  const repo = fixture(t),
    own = join(repo, "packages/mcp/scripts/dialogue-evaluation");
  mkdirSync(own, { recursive: true });
  writeFileSync(join(own, "run.mjs"), "// driver fixture\n");
  writeFileSync(
    join(own, "evaluate.mjs"),
    'import {readFileSync} from "node:fs"; import {join} from "node:path"; export const evaluateRun = dir => JSON.parse(readFileSync(join(dir, "evaluated.json"))); export const dialogueAccepted = v => v.cleanScenarioPass === true;\n',
  );
  mkdirSync(join(repo, "plugins/dnd-srd-oracle/evals"), { recursive: true });
  writeFileSync(
    join(repo, "plugins/dnd-srd-oracle/evals/evaluation-inventory.json"),
    JSON.stringify({
      autonomousDialogue: [{ id: "fixture", expectation: "session" }],
    }),
  );
  const out = join(repo, ".audit/run");
  const artifacts = ({
    resumed = false,
    sourceChanged = false,
    rejectedCalls = [],
    newCalls = 1,
    status = "taskFailed",
  } = {}) => {
    mkdirSync(out, { recursive: true });
    const calls = [
      ...rejectedCalls,
      { callId: "new", name: "read_play_session", result: {} },
    ];
    writeFileSync(
      join(out, "calls.jsonl"),
      calls.map(JSON.stringify).join("\n"),
    );
    writeFileSync(
      join(out, "observations.jsonl"),
      [
        { label: "initial", states: {} },
        ...calls.map(({ callId }) => ({ callId, states: {} })),
      ]
        .map(JSON.stringify)
        .join("\n"),
    );
    for (const [file, value] of Object.entries({
      "verdict.json": {
        newCalls,
        status,
        terminationReason: "modelFinished",
        infrastructureError: null,
      },
      "evaluated.json": {
        rejectedCalls,
        cleanScenarioPass: rejectedCalls.length === 0,
      },
      "metadata.json": {
        resumedFrom: resumed ? "parent" : null,
        evidenceKind: "apiFunctionBridge",
      },
      "source-verification.json": { unchanged: !sourceChanged },
    }))
      writeFileSync(join(out, file), JSON.stringify(value));
  };
  return { repo, out, artifacts };
}

test("qualify runs the public milestone before a fresh driver and accepts only both passes", async (t) => {
  const f = driverFixture(t),
    calls = [];
  const result = await runDialogueWorkflow(
    ["qualify", "--repo", f.repo, "--out", f.out, "--case", "fixture"],
    {
      execute: (command, args) => {
        calls.push([command, ...args]);
        if (args[0] !== "quality:milestone") f.artifacts();
        return { status: 0 };
      },
    },
  );
  assert.equal(result, 0);
  assert.deepEqual(calls[0], ["pnpm", "quality:milestone"]);
  assert.equal(
    JSON.parse(readFileSync(join(f.out, "workflow-verdict.json"))).accepted,
    true,
  );
});

test("failed milestone prevents any model call", async (t) => {
  const f = driverFixture(t),
    calls = [];
  const result = await runDialogueWorkflow(
    ["qualify", "--repo", f.repo, "--out", f.out, "--case", "fixture"],
    {
      execute: (_, args) => {
        calls.push(args);
        return { status: 1 };
      },
    },
  );
  assert.equal(result, 1);
  assert.equal(calls.length, 1);
});

test("unknown case and downgraded case expectation fail before the milestone", async (t) => {
  const f = driverFixture(t),
    calls = [];
  for (const args of [
    ["--case", "missing"],
    ["--case", "fixture", "--expect", "catalog"],
  ]) {
    await assert.rejects(
      runDialogueWorkflow(
        ["qualify", "--repo", f.repo, "--out", f.out, ...args],
        {
          execute: (_, argv) => {
            calls.push(argv);
            return { status: 0 };
          },
        },
      ),
    );
  }
  assert.deepEqual(calls, []);
});

test("repair can never produce acceptance even if the evaluator is satisfied", async (t) => {
  const f = driverFixture(t),
    calls = [];
  const result = await runDialogueWorkflow(
    ["repair", "--repo", f.repo, "--out", f.out, "--resume", "prior"],
    {
      execute: (_, args) => {
        calls.push(args);
        f.artifacts({ resumed: true });
        return { status: 0 };
      },
    },
  );
  assert.equal(result, 0);
  assert.equal(calls.length, 1);
  assert.equal(
    JSON.parse(readFileSync(join(f.out, "workflow-verdict.json"))).accepted,
    false,
  );
});

test("repair grades new calls separately from historical rejection; empty or failed probes cannot pass", async (t) => {
  for (const variant of [
    "historical",
    "newRejection",
    "empty",
    "infrastructure",
  ]) {
    const f = driverFixture(t);
    const rejected = {
      callId: "old",
      name: "provide_battle_input",
      result: { isError: true },
    };
    const result = await runDialogueWorkflow(
      ["repair", "--repo", f.repo, "--out", f.out, "--resume", "prior"],
      {
        execute: () => {
          f.artifacts({
            resumed: true,
            rejectedCalls: [rejected],
            newCalls:
              variant === "empty" ? 0 : variant === "newRejection" ? 2 : 1,
            status:
              variant === "infrastructure"
                ? "infrastructureFailed"
                : "budgetExceeded",
          });
          return { status: 1 };
        },
      },
    );
    const verdict = JSON.parse(
      readFileSync(join(f.out, "workflow-verdict.json")),
    );
    assert.equal(result, variant === "historical" ? 0 : 1, variant);
    assert.equal(verdict.probe.healthy, variant === "historical", variant);
    assert.equal(verdict.scenarioClean, false);
    assert.equal(verdict.accepted, false);
  }
});

test("resumed artifacts and changed candidate cannot pass qualification", async (t) => {
  for (const variant of [
    "resumed",
    "changedDuringDialogue",
    "changedAfterMilestone",
  ]) {
    const f = driverFixture(t);
    const result = await runDialogueWorkflow(
      ["qualify", "--repo", f.repo, "--out", f.out, "--case", "fixture"],
      {
        execute: (_, args) => {
          if (args[0] === "quality:milestone") {
            if (variant === "changedAfterMilestone")
              writeFileSync(join(f.repo, "source.txt"), "concurrent edit");
          } else
            f.artifacts({
              resumed: variant === "resumed",
              sourceChanged: variant === "changedDuringDialogue",
            });
          return { status: 0 };
        },
      },
    );
    assert.equal(result, 1, variant);
    if (variant === "changedAfterMilestone") {
      assert(!existsSync(join(f.out, "workflow-verdict.json")));
      continue;
    }
    assert.equal(
      JSON.parse(readFileSync(join(f.out, "workflow-verdict.json"))).accepted,
      false,
    );
  }
});

test("broad CI workflows cancel superseded runs within their own PR or ref", () => {
  for (const [path, prefix] of [
    [".github/workflows/quality.yml", "quality"],
    [".github/workflows/qnt-proofs.yml", "qnt-proofs"],
    [".github/workflows/mbt.yml", "mbt"],
    [
      ".github/workflows/raw-swarm-deterministic.yml",
      "raw-swarm-deterministic",
    ],
  ]) {
    const workflow = readFileSync(path, "utf8");
    const concurrency = workflow.match(
      /^concurrency:\n((?: .*(?:\n|$))*)/m,
    )?.[1];
    assert(concurrency, `${path} must avoid running superseded broad checks`);
    assert.equal(
      concurrency.match(/^ {2}group: (.+)$/m)?.[1],
      `${prefix}-\${{ github.event.pull_request.number || github.ref }}`,
      `${path} must isolate PRs and refs`,
    );
    assert.match(concurrency, /^ {2}cancel-in-progress: true$/m, path);
  }
});

test("SRD CI entry runs for whole-PR inputs, skips unrelated changes and rejects bad bases", (t) => {
  const workflow = readFileSync(".github/workflows/quality.yml", "utf8");
  const section = workflow
    .split(
      "      - name: Verify changed SRD corpus against its pinned PDF\n",
    )[1]
    ?.split("\n      - name:")[0];
  assert(section, "Missing SRD CI entry");
  const body = section
    .split("        run: |\n")[1]
    .split("\n")
    .map((line) => line.replace(/^ {10}/, ""))
    .join("\n");
  const root = fixture(t);
  const bin = join(root, "bin");
  mkdirSync(bin);
  mkdirSync(join(root, "scripts"));
  writeFileSync(
    join(root, "scripts/resource-lock-owner.sh"),
    'with_resource_lock_owner() { "$@"; }\n',
  );
  const lock = join(root, "scripts/with-broad-workspace-lock.sh");
  writeFileSync(lock, '#!/bin/sh\nexec "$@"\n');
  chmodSync(lock, 0o755);
  for (const command of ["pdfinfo", "pdftotext", "pnpm"]) {
    const path = join(bin, command);
    writeFileSync(
      path,
      command === "pnpm"
        ? '#!/bin/sh\nprintf "%s\\n" "$*" >> "$SRD_MARKER"\n'
        : "#!/bin/sh\nexit 0\n",
    );
    chmodSync(path, 0o755);
  }
  const git = (...args) => {
    const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  const commit = () => {
    git("add", ".");
    git(
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=fixture@example.invalid",
      "commit",
      "--quiet",
      "-m",
      "input",
    );
  };
  commit();
  mkdirSync(join(root, "scripts/srd521"));
  writeFileSync(
    join(root, "scripts/srd521/pdf-source.json"),
    JSON.stringify({ path: ".references/custom-srd.pdf" }),
  );
  commit();
  const base = git("rev-parse", "HEAD");
  const marker = join(root, "calls");
  const run = (revision = base) => {
    rmSync(marker, { force: true });
    return spawnSync("bash", ["-c", body], {
      cwd: root,
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: `${bin}:${process.env.PATH}`,
        SRD_BASE: revision,
        SRD_MARKER: marker,
      },
    });
  };
  writeFileSync(join(root, "unrelated.md"), "unrelated");
  commit();
  assert.equal(run().status, 0);
  assert(!existsSync(marker));
  for (const path of [
    ".references/srd-5.2.1/spells.md",
    ".references/custom-srd.pdf",
    "scripts/srd521/pdf-source.json",
    "scripts/srd521/verify.mjs",
    "package.json",
    "pnpm-lock.yaml",
    ".github/workflows/quality.yml",
    ".github/actions/setup-workspace/action.yml",
  ]) {
    const prior = git("rev-parse", "HEAD");
    const target = join(root, path);
    mkdirSync(join(target, ".."), { recursive: true });
    writeFileSync(
      target,
      path === "scripts/srd521/pdf-source.json"
        ? JSON.stringify({ path: ".references/custom-srd.pdf", changed: true })
        : "changed",
    );
    commit();
    // A later unrelated commit must not hide the earlier input change.
    writeFileSync(join(root, "unrelated.md"), path);
    commit();
    const result = run(prior);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(readFileSync(marker, "utf8"), "srd:verify\n");
  }
  for (const revision of ["", "0".repeat(40)]) {
    assert.equal(run(revision).status, 0);
    assert.equal(readFileSync(marker, "utf8"), "srd:verify\n");
  }
  assert.notEqual(run("missing-srd-base").status, 0);
  assert(!existsSync(marker));
});
