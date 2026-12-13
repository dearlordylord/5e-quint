import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

const cli = resolve(import.meta.dirname, "plugin-local-tunnel.mjs");

test("tunnel launcher shares credentials, keeps worktree source and preserves failures without shell evaluation", () => {
  const temporary = mkdtempSync(join(tmpdir(), "dnd-tunnel-"));
  try {
    const main = join(temporary, "main ' $(false) ");
    const worktree = join(temporary, "linked ' $(false) ");
    mkdirSync(main);
    const git = (...args) =>
      execFileSync(
        "git",
        [
          "-c",
          "user.name=Synthetic",
          "-c",
          "user.email=synthetic@example.invalid",
          ...args,
        ],
        { cwd: main, stdio: "pipe" },
      );
    git("init");
    writeFileSync(join(main, "fixture"), "synthetic\n");
    git("add", "fixture");
    git("commit", "-m", "synthetic");
    git("worktree", "add", "-b", "synthetic-linked", worktree);
    const bin = join(temporary, "bin");
    mkdirSync(bin);
    const capture = join(temporary, "capture.json");
    writeFileSync(
      join(bin, "tunnel-client"),
      `#!${process.execPath}
import('node:fs').then(({writeFileSync}) => {
writeFileSync(process.env.SYNTHETIC_CAPTURE, JSON.stringify({args:process.argv.slice(2),cwd:process.cwd(),credential:process.env.CONTROL_PLANE_API_KEY,unrelated:process.env.SHOULD_NOT_LOAD}));
process.exit(Number(process.env.SYNTHETIC_EXIT ?? 0));
});\n`,
    );
    chmodSync(join(bin, "tunnel-client"), 0o755);
    const marker = join(temporary, "must-not-exist");
    writeFileSync(
      join(main, ".env"),
      `CONTROL_PLANE_API_KEY=synthetic-main-key\nCONTROL_PLANE_TUNNEL_ID=synthetic-tunnel\nSHOULD_NOT_LOAD=$(touch '${marker}')\n`,
    );
    writeFileSync(
      join(worktree, ".env"),
      "CONTROL_PLANE_API_KEY=wrong-linked-key\n",
    );
    const env = {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      SYNTHETIC_CAPTURE: capture,
    };
    delete env.SHOULD_NOT_LOAD;
    for (const checkout of [main, worktree]) {
      const result = spawnSync(process.execPath, [cli, "init"], {
        cwd: checkout,
        env,
        encoding: "utf8",
      });
      assert.equal(result.status, 0, result.stderr);
      const call = JSON.parse(readFileSync(capture, "utf8"));
      assert.equal(call.cwd, checkout);
      assert.equal(call.credential, "synthetic-main-key");
      assert.equal(call.unrelated, undefined);
      assert(!call.args.includes("synthetic-main-key"));
      assert.equal(
        call.args[call.args.indexOf("--profile-dir") + 1],
        join(main, ".git/tunnel-client/profiles"),
      );
      const command = call.args[call.args.indexOf("--mcp-command") + 1];
      const tsx = join(checkout, "node_modules/.bin/tsx");
      mkdirSync(join(checkout, "node_modules/.bin"), { recursive: true });
      writeFileSync(
        tsx,
        `#!${process.execPath}\nconsole.log(JSON.stringify(process.argv.slice(2)));\n`,
      );
      chmodSync(tsx, 0o755);
      const executed = spawnSync("sh", ["-c", command], { encoding: "utf8" });
      assert.equal(executed.status, 0, executed.stderr);
      assert.deepEqual(JSON.parse(executed.stdout), [
        join(checkout, "packages/mcp/src/index.ts"),
      ]);
    }
    const foreground = spawnSync(process.execPath, [cli, "run"], {
      cwd: worktree,
      env,
      encoding: "utf8",
    });
    assert.equal(foreground.status, 0, foreground.stderr);
    const running = JSON.parse(readFileSync(capture, "utf8"));
    const runningCommand =
      running.args[running.args.indexOf("--mcp.command") + 1];
    const runningSource = spawnSync("sh", ["-c", runningCommand], {
      encoding: "utf8",
    });
    assert.equal(runningSource.status, 0, runningSource.stderr);
    assert.deepEqual(JSON.parse(runningSource.stdout), [
      join(worktree, "packages/mcp/src/index.ts"),
    ]);
    assert.equal(JSON.parse(readFileSync(capture, "utf8")).args[0], "run");
    const oldUnquotedCommand = `${join(worktree, "node_modules/.bin/tsx")} ${join(worktree, "packages/mcp/src/index.ts")}`;
    assert.notEqual(
      spawnSync("sh", ["-c", oldUnquotedCommand], { encoding: "utf8" }).status,
      0,
    );
    const failed = spawnSync(process.execPath, [cli, "doctor"], {
      cwd: worktree,
      env: { ...env, SYNTHETIC_EXIT: "23" },
      encoding: "utf8",
    });
    assert.equal(failed.status, 23);
    assert(
      JSON.parse(readFileSync(capture, "utf8")).args.includes("--explain"),
    );
    rmSync(capture);
    const invalid = spawnSync(process.execPath, [cli, "unexpected"], {
      cwd: main,
      env,
      encoding: "utf8",
    });
    assert.equal(invalid.status, 1);
    assert.throws(() => readFileSync(capture));
    assert.throws(() => readFileSync(marker));
    writeFileSync(
      join(main, ".env"),
      "CONTROL_PLANE_API_KEY=\nCONTROL_PLANE_TUNNEL_ID=synthetic-tunnel\n",
    );
    const missing = spawnSync(process.execPath, [cli, "init"], {
      cwd: worktree,
      env,
      encoding: "utf8",
    });
    assert.equal(missing.status, 1);
    assert.throws(() => readFileSync(capture));
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});
