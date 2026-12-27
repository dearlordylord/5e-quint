import { fork } from "node:child_process";
import { performance } from "node:perf_hooks";
import path from "node:path";

// Parent alone owns time and job completion. Worker progress cannot reset either clock.
export async function crew(jobs, { workerURL, parallel, seedMilliseconds, startupMilliseconds, commandMilliseconds, checkpointRoot, done, measurements = [] }) {
  let serial = 0;
  await Promise.all(Array.from({ length: Math.min(parallel, jobs.length) }, async () => {
    while (jobs.length) {
      let job = jobs.shift();
      const child = fork(workerURL, ["--worker"], { stdio: ["ignore", "inherit", "inherit", "ipc"] });
      let id, directory, seedDeadline, clock, active = null, attempt = 0, failure = null, finished = false;
      const startupStarted = performance.now(), startupDeadline = startupStarted + startupMilliseconds;
      await new Promise((over) => {
        function fail(cause, message) {
          if (failure || finished) return;
          failure = { cause, message, id, checkpointDir: directory, attempt, active, seed: job.seed };
          clearTimeout(clock);
          child.kill("SIGKILL");
        }
        function due() {
          const now = performance.now();
          if (!seedDeadline) return now >= startupDeadline ? "startup-timeout" : null;
          const commandDeadline = active?.state === "running" ? active.started + active.remaining : Infinity;
          if (now >= Math.min(seedDeadline, commandDeadline)) return seedDeadline <= commandDeadline ? "seed-timeout" : "command-timeout";
          return null;
        }
        function arm() {
          clearTimeout(clock);
          const deadline = seedDeadline ? Math.min(seedDeadline, active?.state === "running" ? active.started + active.remaining : Infinity) : startupDeadline;
          clock = setTimeout(() => { const cause = due(); if (cause) fail(cause); else arm(); }, Math.max(1, deadline - performance.now()));
        }
        function dispatch() {
          id = `${process.pid}-${++serial}`;
          directory = path.join(checkpointRoot, id);
          attempt = 0;
          active = null;
          seedDeadline = performance.now() + seedMilliseconds;
          arm();
          child.send({ type: "job", ...job, id, checkpointDir: directory });
        }
        child.on("message", (message) => {
          if (failure || finished) return;
          const cause = due();
          if (cause) return fail(cause);
          if (message?.type === "ready" && !seedDeadline) {
            measurements.push({ kind: "startup", milliseconds: performance.now() - startupStarted });
            return dispatch();
          }
          if (!id || message?.id !== id) return;
          if (message.type === "begin") {
            if (active || message.attempt !== attempt + 1) return;
            attempt = message.attempt;
            active = { state: "running", attempt, started: performance.now(), remaining: commandMilliseconds, spent: 0 };
          } else if (["pause", "resume", "end"].includes(message.type)) {
            if (!active || message.attempt !== active.attempt) return;
            const now = performance.now();
            if (message.type === "pause") {
              if (active.state !== "running") return;
              const elapsed = now - active.started;
              Object.assign(active, { state: "paused", remaining: active.remaining - elapsed, spent: active.spent + elapsed });
            } else if (message.type === "resume") {
              if (active.state !== "paused") return;
              Object.assign(active, { state: "running", started: now });
            } else {
              if (active.state !== "running") return;
              measurements.push({ kind: "command", seed: job.seed, attempt, milliseconds: active.spent + now - active.started });
              active = null;
            }
          } else if (message.type === "result") {
            if (active) return fail("protocol-error");
            clearTimeout(clock);
            done(job, message.value, { id, checkpointDir: directory, attempt, active });
            job = jobs.shift();
            if (job) return dispatch();
            finished = true;
            child.kill();
            return;
          } else return;
          arm();
          child.send({ type: "armed", boundary: message.type, id, attempt });
        });
        child.on("error", (error) => fail("worker-error", error.message));
        child.on("exit", (code, signal) => {
          clearTimeout(clock);
          if (!finished && job) done(job, null, failure ?? { cause: "worker-exit", id, checkpointDir: directory, attempt, active, code, signal });
          finished = true;
          over();
        });
        arm();
      });
    }
  }));
}
