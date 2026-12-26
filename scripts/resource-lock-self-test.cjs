#!/usr/bin/env node

const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("node:child_process");
const {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const { once } = require("node:events");
const { constants, tmpdir } = require("node:os");
const path = require("node:path");

const repositoryRoot = path.resolve(__dirname, "..");
const wrapperNames = [
  "resource-lock-owner.sh",
  "with-resource-lock.sh",
  "with-broad-workspace-lock.sh",
  "with-mbt-lock.sh",
];
const fixtureScriptNames = [
  ...wrapperNames,
  "process-supervision.sh",
  "verification-deadline-policy.mjs",
  "verification-budget.mjs",
  "raw-swarm/process-supervisor.c",
];
const retiredLockNames = [
  "ralph-heavy-verification.lock",
  "ralph-broad-workspace-check.lock",
  "ralph-mbt.lock",
];
const waitTimeoutMs = 20_000;
const resourceLockEnvironmentKeys = [
  "DND_RESOURCE_LOCK_KIND",
  "DND_RESOURCE_LOCK_OWNER_PID",
  "DND_RESOURCE_LOCK_OWNER_START_TIME",
  "DND_VERIFICATION_LOCK_ACQUISITION_TIMEOUT_MS",
  "DND_VERIFICATION_EXECUTION_TIMEOUT_MS",
  "DND_VERIFICATION_STAGE_TIMEOUT_MS",
  "DND_VERIFICATION_BUDGET_GIB",
  "DND_VERIFICATION_COMMANDS",
  "DND_VERIFICATION_NEED_GIB",
];
const childDiagnostics = new WeakMap();

function assertNestedLocksAreRejected(root, temporaryRoot) {
  const cleanEnvironment = Object.fromEntries(
    Object.entries(process.env).filter(
      ([key]) => !resourceLockEnvironmentKeys.includes(key),
    ),
  );
  for (const outer of ["broad", "mbt"]) {
    for (const inner of ["broad", "mbt"]) {
      const marker = path.join(
        temporaryRoot,
        `nested-${outer}-${inner}.called`,
      );
      const wrapper =
        inner === "broad" ? "with-broad-workspace-lock.sh" : "with-mbt-lock.sh";
      const result = spawnSync(
        path.join(root, "scripts", wrapper),
        [
          process.execPath,
          "-e",
          'require("node:fs").writeFileSync(process.argv[1], "called")',
          marker,
        ],
        {
          cwd: root,
          encoding: "utf8",
          env: { ...cleanEnvironment, DND_RESOURCE_LOCK_KIND: outer },
        },
      );
      assert.equal(
        result.status,
        70,
        `${inner} rejects nesting inside ${outer}`,
      );
      assert.match(result.stderr, /refusing nested resource lock inside/);
      assert.equal(
        existsSync(marker),
        false,
        "a nested lock never launches its payload",
      );
    }
  }
}

function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, encoding: "utf8" });
  assert.equal(
    result.status,
    0,
    `${command} ${args.join(" ")} failed:\n${result.stderr}`,
  );
  return result.stdout.trim();
}

function waitFor(predicate, description) {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const poll = () => {
      try {
        if (predicate()) {
          resolve();
          return;
        }
      } catch (error) {
        reject(error);
        return;
      }
      if (Date.now() - startedAt >= waitTimeoutMs) {
        reject(new Error(`Timed out waiting for ${description}.`));
        return;
      }
      setTimeout(poll, 10);
    };
    poll();
  });
}

function waitForResult(resultProvider, description) {
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const poll = () => {
      try {
        const result = resultProvider();
        if (result !== undefined) {
          resolve(result);
          return;
        }
        if (Date.now() - startedAt >= waitTimeoutMs) {
          reject(new Error(`Timed out waiting for ${description}.`));
          return;
        }
        setTimeout(poll, 10);
      } catch (error) {
        reject(error);
      }
    };
    poll();
  });
}

async function assertDetachedSupervision(
  supervised,
  detachedPidPath,
  linked,
  temporaryRoot,
) {
  try {
    const detachedIdentity = await waitForResult(() => {
      if (!existsSync(detachedPidPath)) return undefined;
      return processIdentity(
        Number(readFileSync(detachedPidPath, "utf8").trim()),
      );
    }, "the detached supervised child");

    try {
      assert.ok(detachedIdentity, "the detached child has a live identity");
      supervised.kill("SIGTERM");
      await waitFor(
        () => !processIdentityIsLive(detachedIdentity),
        "the detached child to be terminated by shared supervision",
      );

      const reacquiredLog = path.join(temporaryRoot, "reacquired.log");
      const reacquired = guardedSpawn(linked, "with-mbt-lock.sh", [
        "contender",
        reacquiredLog,
      ]);
      assert.equal(await waitForExit(reacquired, "the reacquirer"), 0);
      assert.deepEqual(logLines(reacquiredLog), ["contender-start"]);
    } finally {
      if (supervised.exitCode === null) supervised.kill("SIGKILL");
      signalProcessIdentity(detachedIdentity, "SIGKILL");
    }
  } catch (error) {
    if (supervised.exitCode === null) supervised.kill("SIGKILL");
    throw error;
  }
}

function waitForExit(child, description) {
  if (child.exitCode !== null || child.signalCode !== null)
    return Promise.resolve(child.exitCode);
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(
        new Error(
          `Timed out waiting for ${description} to exit (pid=${child.pid}). ${childDiagnostics.get(child)?.join("") ?? ""}`,
        ),
      );
    }, waitTimeoutMs);
    child.once("exit", (code) => {
      clearTimeout(timeout);
      resolve(code);
    });
  });
}

function guardedSpawn(root, wrapperName, probeArgs) {
  return guardedCommandSpawn(
    root,
    wrapperName,
    "scripts/lock-probe.sh",
    probeArgs,
  );
}

function guardedCommandSpawn(
  root,
  wrapperName,
  command,
  args,
  env,
  shellSetup = "",
) {
  const child = spawn(
    "bash",
    [
      "-c",
      `${shellSetup}. scripts/resource-lock-owner.sh && with_resource_lock_owner "$@"`,
      "resource-lock-self-test",
      `scripts/${wrapperName}`,
      command,
      ...args,
    ],
    {
      cwd: root,
      env: independentFixtureEnvironment(env),
      stdio: ["ignore", "ignore", "pipe"],
    },
  );
  const stderr = [];
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk) => stderr.push(chunk));
  childDiagnostics.set(child, stderr);
  return child;
}

async function assertResourceBudgets(root, temporaryRoot) {
  for (const [name, overrides, expected] of [
    [
      "default",
      { GOMEMLIMIT: undefined, GOMAXPROCS: undefined, NODE_OPTIONS: undefined },
      { memory: "3GiB", processors: "2", node: "--max-old-space-size=3072" },
    ],
    [
      "explicit",
      {
        GOMEMLIMIT: "5GiB",
        GOMAXPROCS: "3",
        NODE_OPTIONS: "--max-old-space-size=4096",
      },
      { memory: "5GiB", processors: "3", node: "--max-old-space-size=4096" },
    ],
  ]) {
    const resultPath = path.join(temporaryRoot, `resource-budget-${name}.json`);
    const child = guardedCommandSpawn(
      root,
      "with-broad-workspace-lock.sh",
      process.execPath,
      [
        "-e",
        'require("node:fs").writeFileSync(process.argv[1], JSON.stringify({ memory: process.env.GOMEMLIMIT, processors: process.env.GOMAXPROCS, node: process.env.NODE_OPTIONS, priority: require("node:os").getPriority() }))',
        resultPath,
      ],
      overrides,
    );
    assert.equal(await waitForExit(child, `${name} resource budget`), 0);
    const { priority, ...budget } = JSON.parse(
      readFileSync(resultPath, "utf8"),
    );
    assert.deepEqual(budget, expected);
    assert.equal(priority, Math.min(19, require("node:os").getPriority() + 10));
  }
}

function independentFixtureEnvironment(overrides) {
  const environment = { ...process.env };
  for (const key of resourceLockEnvironmentKeys) delete environment[key];
  return { ...environment, DND_VERIFICATION_COMMANDS: "1", ...overrides };
}

/** The wrapper of an older revision, reduced to how it takes its first lock. */
const OLDER_REVISION_WRAPPER = `#!/usr/bin/env bash
set -euo pipefail
exec {lock_fd}>"$(git rev-parse --path-format=absolute --git-common-dir)/dnd-heavy-verification.lock"
echo "older revision waits" >&2
until flock --exclusive --nonblock "$lock_fd"; do sleep 0.1; done
"$@"
`;

/**
 * Commands that run until the test releases them, so that the assertions about
 * who runs beside whom don't depend on how fast the host is.
 */
function queueScenario(name, temporaryRoot, commands) {
  const directory = path.join(temporaryRoot, `queue-${name}`);
  mkdirSync(directory);
  const logPath = path.join(directory, "log");
  const children = [];
  const start = (label, worktree, { wrapper, env, shellSetup } = {}) => {
    const child = guardedCommandSpawn(
      worktree,
      wrapper ?? "with-broad-workspace-lock.sh",
      "scripts/queue-probe.sh",
      [label, logPath, path.join(directory, label)],
      {
        DND_VERIFICATION_COMMANDS: String(commands),
        DND_VERIFICATION_BUDGET_GIB: "10",
        DND_VERIFICATION_NEED_GIB: "1",
        ...env,
      },
      shellSetup,
    );
    children.push(child);
    return {
      child,
      runs: () =>
        waitForProbeLine(child, logPath, `${label}-start`, `${label} to run`),
      says: (text) =>
        waitFor(() => {
          if (childDiagnostics.get(child).join("").includes(text)) return true;
          assertFixtureChildRunning(child, `${label} waiting`);
          return false;
        }, `${label} to say "${text}"`),
      release: async () => {
        writeFileSync(path.join(directory, label), "");
        assert.equal(await waitForExit(child, label), 0);
      },
    };
  };
  return {
    start,
    assertLog: (...lines) => assert.deepEqual(logLines(logPath), lines),
    stop: async () => {
      for (const child of children)
        if (child.exitCode === null && child.signalCode === null) {
          killWithDescendants(child.pid);
          await waitForExit(child, "a stopped queue fixture");
        }
    },
  };
}

function childPids(pid) {
  return readFileSync(`/proc/${pid}/task/${pid}/children`, "utf8")
    .split(" ")
    .filter(Boolean)
    .map(Number);
}

/**
 * The wrapper of an older revision outlives its owner. It would keep the output
 * open, so that a failed scenario hangs instead of failing.
 */
function killWithDescendants(pid) {
  try {
    const children = childPids(pid);
    process.kill(pid, "SIGKILL");
    children.forEach(killWithDescendants);
  } catch (error) {
    if (error.code !== "ENOENT" && error.code !== "ESRCH") throw error;
  }
}

function wrapperPid(owner) {
  const children = childPids(owner.pid);
  assert.equal(children.length, 1, "the owner shell runs only its wrapper");
  return children[0];
}

function ignoresTerminalStop(pid) {
  const status = readFileSync(`/proc/${pid}/status`, "utf8");
  const ignored = BigInt(`0x${/^SigIgn:\s+(\w+)$/m.exec(status)[1]}`);
  return ((ignored >> BigInt(constants.signals.SIGTSTP - 1)) & 1n) === 1n;
}

function holdsShare(pid) {
  const directory = `/proc/${pid}/fd`;
  return readdirSync(directory).some((fd) => {
    try {
      return /\/share-\d+-\d+$/.test(readlinkSync(path.join(directory, fd)));
    } catch (error) {
      if (error.code === "ENOENT") return false;
      throw error;
    }
  });
}

const QUEUE_SCENARIOS = {
  "three worktrees run side by side": [
    3,
    async ({ start }, worktrees) => {
      const commands = worktrees
        .slice(0, 3)
        .map((worktree, index) => start(`c${index}`, worktree));
      for (const command of commands) await command.runs();
      for (const command of commands) await command.release();
    },
  ],
  "no more commands run than the limit": [
    2,
    async ({ start, assertLog }, [one, two, three]) => {
      const a = start("a", one);
      await a.runs();
      const b = start("b", two);
      await b.runs();
      const c = start("c", three);
      await c.says("2 of 2 commands are taken");
      assertLog("a-start", "b-start");
      await a.release();
      await c.runs();
      assertLog("a-start", "b-start", "a-end", "c-start");
      await b.release();
      await c.release();
    },
  ],
  "a worktree runs one command": [
    4,
    async ({ start, assertLog }, [one, two]) => {
      const a = start("a", one);
      await a.runs();
      const second = start("second", one);
      await second.says("position 2 in the queue of this worktree");
      const other = start("other", two);
      await other.runs();
      assertLog("a-start", "other-start");
      await a.release();
      await second.runs();
      await second.release();
      await other.release();
    },
  ],
  "waiters run in order of arrival, past one that died": [
    1,
    async ({ start, assertLog }, [one, two, three, four]) => {
      const a = start("a", one);
      await a.runs();
      const b = start("b", two);
      await b.says("position 1 in the queue of this machine");
      const dead = start("dead", three);
      await dead.says("position 2 in the queue of this machine");
      const d = start("d", four);
      await d.says("position 3 in the queue of this machine");
      process.kill(wrapperPid(dead.child), "SIGKILL");
      await d.says("position 2 in the queue of this machine");
      await a.release();
      await b.runs();
      await d.says("position 1 in the queue of this machine");
      assertLog("a-start", "a-end", "b-start");
      await b.release();
      await d.runs();
      await d.release();
    },
  ],
  "Ctrl-Z does not stop a waiting command": [
    1,
    async ({ start }, [one, two, three]) => {
      const a = start("a", one);
      await a.runs();
      // The kernel drops the signal in a process group without a parent in its
      // session, so the waiter needs a group of its own below its shell.
      const waiter = start("waiter", two, { shellSetup: "set -m; " });
      await waiter.says("position 1 in the queue of this machine");
      const later = start("later", three);
      await later.says("position 2 in the queue of this machine");
      const pid = wrapperPid(waiter.child);
      process.kill(pid, "SIGTSTP");
      await a.release();
      await waiter.runs();
      assert.equal(ignoresTerminalStop(pid), false, "a running one can stop");
      await waiter.release();
      await later.runs();
      await later.release();
    },
  ],
  "the head keeps its ticket until it has the shared locks": [
    3,
    async ({ start, assertLog }, [one, two]) => {
      const gitDirectory = path.join(one, ".git");
      const holder = spawn(
        "flock",
        [path.join(gitDirectory, retiredLockNames.at(-1)), "cat"],
        { stdio: ["pipe", "pipe", "inherit"] },
      );
      try {
        holder.stdin.write("held\n");
        await once(holder.stdout, "data");
        const head = start("head", one);
        await head.says("waiting");
        const pid = wrapperPid(head.child);
        await waitFor(() => holdsShare(pid), "the head to take its share");
        const later = start("later", two);
        await later.says("position 2 in the queue of this machine");
        assertLog();
        holder.stdin.end();
        await head.runs();
        await later.runs();
        await head.release();
        await later.release();
      } finally {
        holder.kill("SIGKILL");
      }
    },
  ],
  "a command waits for its memory, and smaller ones stay behind it": [
    4,
    async ({ start, assertLog }, [one, two, three, four]) => {
      const need = (gib) => ({ env: { DND_VERIFICATION_NEED_GIB: gib } });
      const a = start("a", one, need("6"));
      await a.runs();
      const b = start("b", two, need("4"));
      await b.runs();
      const large = start("large", three, need("7"));
      await large.says("needs 7 GiB: 10 of 10 GiB");
      const small = start("small", four, need("1"));
      await small.says("position 2 in the queue of this machine");
      await b.release();
      await large.says("needs 7 GiB: 6 of 10 GiB");
      assertLog("a-start", "b-start", "b-end");
      await a.release();
      await large.runs();
      await small.runs();
      await large.release();
      await small.release();
    },
  ],
  "the share of a dead command is freed": [
    4,
    async ({ start }, [one, two]) => {
      const env = { DND_VERIFICATION_NEED_GIB: "all" };
      const dead = start("dead", one, { env });
      await dead.runs();
      const next = start("next", two, { env });
      await next.says("10 of 10 GiB");
      process.kill(wrapperPid(dead.child), "SIGKILL");
      await next.runs();
      await next.release();
    },
  ],
  "a whole-machine command runs alone and later ones stay behind it": [
    2,
    async ({ start, assertLog }, [one, two, three]) => {
      const a = start("a", one);
      await a.runs();
      const whole = start("whole", two, {
        env: { DND_VERIFICATION_NEED_GIB: "all" },
      });
      await whole.says("needs 10 GiB: 1 of 10 GiB");
      const later = start("later", three);
      await later.says("position 2 in the queue of this machine");
      assertLog("a-start");
      await a.release();
      await whole.runs();
      assertLog("a-start", "a-end", "whole-start");
      await whole.release();
      await later.runs();
      assertLog("a-start", "a-end", "whole-start", "whole-end", "later-start");
      await later.release();
    },
  ],
  "a command of an older revision runs alone, in its turn": [
    2,
    async ({ start, assertLog }, [one, two, three]) => {
      const a = start("a", one);
      await a.runs();
      const older = start("older", two, {
        wrapper: "older/with-resource-lock.sh",
      });
      await older.says("older revision waits");
      const later = start("later", three);
      await later.says("after an older revision's command");
      assertLog("a-start");
      await a.release();
      await older.runs();
      assertLog("a-start", "a-end", "older-start");
      await older.release();
      await later.runs();
      await later.release();
    },
  ],
  "a stopped command of an older revision holds up nobody": [
    2,
    async ({ start, assertLog }, [one, two, three]) => {
      const a = start("a", one);
      await a.runs();
      const older = start("older", two, {
        wrapper: "older/with-resource-lock.sh",
      });
      await older.says("older revision waits");
      const pid = wrapperPid(older.child);
      process.kill(pid, "SIGSTOP");
      try {
        const later = start("later", three);
        await later.runs();
        assertLog("a-start", "later-start");
        await later.release();
      } finally {
        process.kill(pid, "SIGCONT");
      }
      await a.release();
      await older.runs();
      await older.release();
    },
  ],
  "commands that overlap do not use up the wait for an older revision": [
    2,
    async ({ start, assertLog }, [one, two, three]) => {
      const a = start("a", one);
      await a.runs();
      const older = start("older", two, {
        wrapper: "older/with-resource-lock.sh",
      });
      await older.says("older revision waits");
      const later = start("later", three, {
        wrapper: "with-impatient-lock.sh",
      });
      await later.says("after an older revision's command");
      // Longer than the wait of the impatient wrapper.
      await new Promise((resolve) => setTimeout(resolve, 4_000));
      assertLog("a-start");
      await a.release();
      await older.runs();
      assertLog("a-start", "a-end", "older-start");
      await older.release();
      await later.runs();
      await later.release();
    },
  ],
  "the head gives way to older revisions for a limited time": [
    2,
    async ({ start, assertLog }, [one, two, three]) => {
      const wrapper = "older/with-resource-lock.sh";
      const first = start("first", one, { wrapper });
      await first.runs();
      const second = start("second", two, { wrapper });
      await second.says("older revision waits");
      const later = start("later", three, {
        wrapper: "with-impatient-lock.sh",
      });
      await later.says("waits no longer for commands of older revisions");
      assertLog("first-start");
      // Either can take the free lock: the older one looks every 0.1 s, and
      // `later` pauses between its attempts.
      await Promise.all([
        first.release(),
        second.release(),
        later.runs().then(later.release),
      ]);
    },
  ],
};

async function assertQueueScenarios(root, linked, temporaryRoot) {
  const worktrees = [root, linked];
  for (const name of ["third", "fourth"]) {
    const worktree = path.join(temporaryRoot, name);
    run("git", ["worktree", "add", "-b", name, worktree, "master"], root);
    worktrees.push(worktree);
  }
  for (const [index, [name, [commands, scenario]]] of Object.entries(
    QUEUE_SCENARIOS,
  ).entries()) {
    const fixture = queueScenario(index, temporaryRoot, commands);
    try {
      await scenario(fixture, worktrees);
    } catch (error) {
      throw new Error(`Queue scenario failed: ${name}`, { cause: error });
    } finally {
      await fixture.stop();
    }
    console.log(`Queue scenario passed: ${name}.`);
  }
}

function fixtureChildFailure(child, description) {
  if (child.exitCode === null && child.signalCode === null) return undefined;
  const status =
    child.signalCode === null
      ? `exit status ${child.exitCode}`
      : `signal ${child.signalCode}`;
  const stderr = childDiagnostics.get(child)?.join("").trim();
  return `${description} exited before expected probe output (${status})${
    stderr === undefined || stderr === "" ? "." : `:\n${stderr}`
  }`;
}

function assertFixtureChildRunning(child, description) {
  const failure = fixtureChildFailure(child, description);
  if (failure !== undefined) throw new Error(failure);
}

function waitForProbeLine(child, logPath, expectedLine, description) {
  return waitFor(() => {
    if (logLines(logPath).includes(expectedLine)) return true;
    assertFixtureChildRunning(child, description);
    return false;
  }, description);
}

function processIdentity(pid) {
  if (!Number.isSafeInteger(pid) || pid <= 1) return undefined;
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    const fields = stat.slice(stat.lastIndexOf(") ") + 2).split(" ");
    if (fields[0] === "Z" || fields[0] === "X") return undefined;
    return { pid, startTime: fields[19] };
  } catch {
    return undefined;
  }
}

function processIdentityIsLive(identity) {
  return processIdentity(identity.pid)?.startTime === identity.startTime;
}

function signalProcessIdentity(identity, signal) {
  if (!processIdentityIsLive(identity)) return;
  process.kill(identity.pid, signal);
}

function logLines(logPath) {
  return existsSync(logPath)
    ? readFileSync(logPath, "utf8").trim().split("\n")
    : [];
}

async function assertSerialized(holder, contender, logPath) {
  try {
    await waitForProbeLine(holder, logPath, "holder-start", "the holder");
    await new Promise((resolve) => setTimeout(resolve, 120));
    assert.deepEqual(logLines(logPath), ["holder-start"]);
    assert.equal(await waitForExit(holder, "the holder"), 0);
    await waitForProbeLine(
      contender,
      logPath,
      "contender-start",
      "the contender",
    );
    assert.equal(await waitForExit(contender, "the contender"), 0);
    assert.deepEqual(logLines(logPath), [
      "holder-start",
      "holder-end",
      "contender-start",
    ]);
  } finally {
    if (holder.exitCode === null) holder.kill("SIGTERM");
    if (contender.exitCode === null) contender.kill("SIGTERM");
  }
}

async function runSelfTest() {
  let readinessPolls = 0;
  await assert.rejects(
    waitForResult(() => {
      readinessPolls += 1;
      if (readinessPolls === 1) return undefined;
      throw new Error("fixture readiness failure");
    }, "scheduled readiness failure"),
    /fixture readiness failure/,
  );
  const guardSource = readFileSync(
    path.join(repositoryRoot, "scripts", "with-resource-lock.sh"),
    "utf8",
  );
  assert.ok(
    guardSource.includes('source "$script_directory/process-supervision.sh"'),
    "the resource guard sources the shared process-supervision helper",
  );
  const lockNames = ["dnd-heavy-verification.lock", ...retiredLockNames];
  let previousPosition = -1;
  for (const lockName of lockNames) {
    const position = guardSource.indexOf(lockName);
    assert.ok(position > previousPosition, `${lockName} has fixed lock order`);
    previousPosition = position;
  }

  const temporaryRoot = mkdtempSync(path.join(tmpdir(), "dnd-resource-lock-"));
  const root = path.join(temporaryRoot, "repository");
  const linked = path.join(temporaryRoot, "linked");
  mkdirSync(path.join(root, "scripts"), { recursive: true });
  try {
    for (const scriptName of fixtureScriptNames) {
      const destination = path.join(root, "scripts", scriptName);
      mkdirSync(path.dirname(destination), { recursive: true });
      copyFileSync(
        path.join(repositoryRoot, "scripts", scriptName),
        destination,
      );
      chmodSync(destination, 0o755);
    }
    const probePath = path.join(root, "scripts", "lock-probe.sh");
    writeFileSync(
      probePath,
      [
        "#!/usr/bin/env bash",
        "set -euo pipefail",
        'label="$1"',
        'log="$2"',
        'printf "%s-start\\n" "$label" >>"$log"',
        'if [[ "$label" == holder ]]; then',
        '  sleep "${3:-0.5}"',
        '  printf "%s-end\\n" "$label" >>"$log"',
        "fi",
        "",
      ].join("\n"),
    );
    chmodSync(probePath, 0o755);
    const queueProbePath = path.join(root, "scripts", "queue-probe.sh");
    writeFileSync(
      queueProbePath,
      [
        "#!/usr/bin/env bash",
        "set -euo pipefail",
        'printf "%s-start\\n" "$1" >>"$2"',
        'until [[ -e "$3" ]]; do sleep 0.05; done',
        'printf "%s-end\\n" "$1" >>"$2"',
        "",
      ].join("\n"),
    );
    chmodSync(queueProbePath, 0o755);
    const olderWrapperPath = path.join(
      root,
      "scripts/older/with-resource-lock.sh",
    );
    mkdirSync(path.dirname(olderWrapperPath));
    writeFileSync(olderWrapperPath, OLDER_REVISION_WRAPPER);
    chmodSync(olderWrapperPath, 0o755);
    const patience = "older_revision_patience_seconds=900";
    assert.ok(guardSource.includes(patience));
    for (const [name, source] of [
      [
        "with-impatient-resource-lock.sh",
        guardSource.replace(patience, "older_revision_patience_seconds=2"),
      ],
      [
        "with-impatient-lock.sh",
        '#!/usr/bin/env bash\nexec "$(dirname -- "$0")/with-impatient-resource-lock.sh" broad "$@"\n',
      ],
    ]) {
      const destination = path.join(root, "scripts", name);
      writeFileSync(destination, source);
      chmodSync(destination, 0o755);
    }
    const detachedProbePath = path.join(root, "scripts", "detached-probe.cjs");
    writeFileSync(
      detachedProbePath,
      [
        "#!/usr/bin/env node",
        'const { spawn } = require("node:child_process");',
        'const { writeFileSync } = require("node:fs");',
        'if (process.argv[2] === "child") {',
        "  writeFileSync(process.env.DETACHED_PID_PATH, String(process.pid));",
        '  process.on("SIGTERM", () => {});',
        "  setInterval(() => {}, 1_000);",
        "} else {",
        '  const child = spawn(process.execPath, [__filename, "child"], {',
        "    detached: true,",
        "    env: process.env,",
        '    stdio: "ignore",',
        "  });",
        "  child.unref();",
        "  setInterval(() => {}, 1_000);",
        "}",
        "",
      ].join("\n"),
    );
    chmodSync(detachedProbePath, 0o755);

    run("git", ["init", "-b", "master"], root);
    run("git", ["config", "user.email", "resource-lock@example.invalid"], root);
    run("git", ["config", "user.name", "Resource Lock Self-Test"], root);
    run("git", ["add", "scripts"], root);
    run("git", ["commit", "-m", "resource lock fixture"], root);
    run(
      "git",
      ["worktree", "add", "--no-checkout", "-b", "linked", linked, "master"],
      root,
    );
    mkdirSync(path.join(linked, "scripts"), { recursive: true });
    for (const scriptName of [
      ...fixtureScriptNames,
      "lock-probe.sh",
      "detached-probe.cjs",
      "queue-probe.sh",
      "older/with-resource-lock.sh",
    ]) {
      const destination = path.join(linked, "scripts", scriptName);
      mkdirSync(path.dirname(destination), { recursive: true });
      copyFileSync(path.join(root, "scripts", scriptName), destination);
      chmodSync(destination, 0o755);
    }
    assert.equal(
      run(
        "git",
        ["rev-parse", "--path-format=absolute", "--git-common-dir"],
        root,
      ),
      run(
        "git",
        ["rev-parse", "--path-format=absolute", "--git-common-dir"],
        linked,
      ),
    );

    assertNestedLocksAreRejected(root, temporaryRoot);
    await assertResourceBudgets(root, temporaryRoot);
    await assertQueueScenarios(root, linked, temporaryRoot);

    for (const variable of resourceLockEnvironmentKeys.filter((key) =>
      key.startsWith("DND_VERIFICATION_"),
    )) {
      const invalidLog = path.join(temporaryRoot, `${variable}.log`);
      const invalid = guardedCommandSpawn(
        root,
        "with-broad-workspace-lock.sh",
        "scripts/lock-probe.sh",
        ["contender", invalidLog],
        { [variable]: "none" },
      );
      assert.equal(
        await waitForExit(invalid, "an invalid deadline policy"),
        64,
      );
      assert.deepEqual(
        logLines(invalidLog),
        [],
        "invalid policy never launches a payload",
      );
      assert.ok(childDiagnostics.get(invalid).join("").includes(variable));
    }
    const executionExpired = guardedCommandSpawn(
      root,
      "with-broad-workspace-lock.sh",
      "sleep",
      ["30"],
      { DND_VERIFICATION_EXECUTION_TIMEOUT_MS: "250" },
    );
    assert.equal(
      await waitForExit(executionExpired, "the execution deadline"),
      124,
    );
    assert.ok(
      childDiagnostics
        .get(executionExpired)
        .join("")
        .includes("execution deadline"),
    );

    const deadlineLog = path.join(temporaryRoot, "acquisition-deadline.log");
    const deadlineHolder = guardedSpawn(root, "with-broad-workspace-lock.sh", [
      "holder",
      deadlineLog,
    ]);
    await waitForProbeLine(
      deadlineHolder,
      deadlineLog,
      "holder-start",
      "the deadline holder",
    );
    const expiredContender = guardedCommandSpawn(
      linked,
      "with-mbt-lock.sh",
      "scripts/lock-probe.sh",
      ["contender", deadlineLog],
      {
        DND_VERIFICATION_LOCK_ACQUISITION_TIMEOUT_MS: "150",
      },
    );
    try {
      assert.equal(
        await waitForExit(expiredContender, "the deadline contender"),
        124,
        "blocked acquisition expires instead of launching its command",
      );
      assert.ok(
        childDiagnostics
          .get(expiredContender)
          .join("")
          .includes("acquisition deadline"),
      );
      assert.equal(
        await waitForExit(deadlineHolder, "the unaffected deadline holder"),
        0,
      );
      assert.deepEqual(logLines(deadlineLog), ["holder-start", "holder-end"]);
    } finally {
      if (deadlineHolder.exitCode === null) deadlineHolder.kill("SIGTERM");
      if (expiredContender.exitCode === null) expiredContender.kill("SIGTERM");
    }

    const sharedLog = path.join(temporaryRoot, "shared.log");
    const sharedHolder = guardedSpawn(root, "with-broad-workspace-lock.sh", [
      "holder",
      sharedLog,
    ]);
    await waitForProbeLine(
      sharedHolder,
      sharedLog,
      "holder-start",
      "the shared-lock holder",
    );
    const sharedContender = guardedSpawn(linked, "with-mbt-lock.sh", [
      "contender",
      sharedLog,
    ]);
    await assertSerialized(sharedHolder, sharedContender, sharedLog);

    const commonDir = run(
      "git",
      ["rev-parse", "--path-format=absolute", "--git-common-dir"],
      root,
    );
    const cumulativePrimaryLog = path.join(
      temporaryRoot,
      "cumulative-primary.log",
    );
    const cumulativeAliasLog = path.join(temporaryRoot, "cumulative-alias.log");
    const cumulativeContenderLog = path.join(
      temporaryRoot,
      "cumulative-contender.log",
    );
    const cumulativeHolders = [
      ["dnd-heavy-verification.lock", cumulativePrimaryLog, "0.6"],
      [retiredLockNames[0], cumulativeAliasLog, "1.2"],
    ].map(([lockName, log, duration]) =>
      spawn(
        "flock",
        [
          "--exclusive",
          path.join(commonDir, lockName),
          probePath,
          "holder",
          log,
          duration,
        ],
        { cwd: root, stdio: "ignore" },
      ),
    );
    try {
      await waitForProbeLine(
        cumulativeHolders[0],
        cumulativePrimaryLog,
        "holder-start",
        "the cumulative primary holder",
      );
      await waitForProbeLine(
        cumulativeHolders[1],
        cumulativeAliasLog,
        "holder-start",
        "the cumulative alias holder",
      );
      const cumulativeContender = guardedCommandSpawn(
        linked,
        "with-mbt-lock.sh",
        "scripts/lock-probe.sh",
        ["contender", cumulativeContenderLog],
        { DND_VERIFICATION_LOCK_ACQUISITION_TIMEOUT_MS: "900" },
      );
      try {
        assert.equal(
          await waitForExit(cumulativeContender, "the cumulative contender"),
          124,
          "the acquisition budget must not restart at a later alias",
        );
        assert.deepEqual(logLines(cumulativeContenderLog), []);
      } finally {
        if (cumulativeContender.exitCode === null)
          cumulativeContender.kill("SIGTERM");
      }
      for (const holder of cumulativeHolders)
        assert.equal(await waitForExit(holder, "a cumulative holder"), 0);
    } finally {
      for (const holder of cumulativeHolders)
        if (holder.exitCode === null) holder.kill("SIGTERM");
    }

    for (const retiredLockName of retiredLockNames) {
      const logPath = path.join(temporaryRoot, `${retiredLockName}.log`);
      const holder = spawn(
        "flock",
        [
          "--exclusive",
          path.join(commonDir, retiredLockName),
          probePath,
          "holder",
          logPath,
        ],
        { cwd: root, stdio: "ignore" },
      );
      await waitForProbeLine(
        holder,
        logPath,
        "holder-start",
        `${retiredLockName} holder`,
      );
      const contender = guardedSpawn(linked, "with-mbt-lock.sh", [
        "contender",
        logPath,
      ]);
      await assertSerialized(holder, contender, logPath);
    }

    const deadlineDetachedPidPath = path.join(
      temporaryRoot,
      "deadline-detached-child.pid",
    );
    const deadlineSupervised = guardedCommandSpawn(
      root,
      "with-broad-workspace-lock.sh",
      process.execPath,
      ["scripts/detached-probe.cjs"],
      {
        DETACHED_PID_PATH: deadlineDetachedPidPath,
        DND_VERIFICATION_EXECUTION_TIMEOUT_MS: "5000",
      },
    );
    const deadlineDetachedIdentity = await waitForResult(() => {
      if (!existsSync(deadlineDetachedPidPath)) {
        assertFixtureChildRunning(
          deadlineSupervised,
          "the escaped-child deadline wrapper",
        );
        return undefined;
      }
      return processIdentity(
        Number(readFileSync(deadlineDetachedPidPath, "utf8").trim()),
      );
    }, "the deadline's escaped child");
    assert.ok(deadlineDetachedIdentity);
    console.log(
      `Deadline fixture child pid=${deadlineDetachedIdentity.pid} startTime=${deadlineDetachedIdentity.startTime}; supervisor owner pid=${deadlineSupervised.pid}.`,
    );
    const cleanupContenderLog = path.join(
      temporaryRoot,
      "deadline-cleanup-contender.log",
    );
    const cleanupContender = guardedSpawn(linked, "with-mbt-lock.sh", [
      "contender",
      cleanupContenderLog,
    ]);
    try {
      await waitForProbeLine(
        cleanupContender,
        cleanupContenderLog,
        "contender-start",
        "the post-cleanup contender",
      );
      assert.equal(
        processIdentityIsLive(deadlineDetachedIdentity),
        false,
        "a successor acquires only after the escaped TERM-resistant descendant is settled",
      );
      assert.equal(
        await waitForExit(deadlineSupervised, "the escalated deadline cleanup"),
        137,
        "deadline cleanup preserves the existing escalation status",
      );
      assert.ok(
        childDiagnostics
          .get(deadlineSupervised)
          .join("")
          .includes("execution deadline"),
      );
      assert.equal(
        await waitForExit(cleanupContender, "the post-cleanup contender"),
        0,
      );
      console.log(
        `Deadline fixture cleanup status=137; child pid=${deadlineDetachedIdentity.pid} settled before successor pid=${cleanupContender.pid} acquired; successor status=0.`,
      );
    } finally {
      if (deadlineSupervised.exitCode === null)
        deadlineSupervised.kill("SIGTERM");
      if (cleanupContender.exitCode === null) cleanupContender.kill("SIGTERM");
      signalProcessIdentity(deadlineDetachedIdentity, "SIGKILL");
    }

    const detachedPidPath = path.join(temporaryRoot, "detached-child.pid");
    const supervised = guardedCommandSpawn(
      root,
      "with-broad-workspace-lock.sh",
      process.execPath,
      ["scripts/detached-probe.cjs"],
      { DETACHED_PID_PATH: detachedPidPath },
    );
    await assertDetachedSupervision(
      supervised,
      detachedPidPath,
      linked,
      temporaryRoot,
    );
  } finally {
    if (existsSync(linked)) {
      spawnSync("git", ["worktree", "remove", "--force", linked], {
        cwd: root,
        stdio: "ignore",
      });
    }
    rmSync(temporaryRoot, { recursive: true, force: true });
  }
  console.log("Resource lock self-test passed.");
}

runSelfTest().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
