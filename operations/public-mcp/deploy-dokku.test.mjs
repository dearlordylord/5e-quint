import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  copyFileSync,
  writeFileSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const directory = fileURLToPath(new URL(".", import.meta.url));
const release = "a".repeat(40);
const previous = "b".repeat(40);
const imageId = `sha256:${"c".repeat(64)}`;

function runDeployment(settings = {}) {
  const scratch = mkdtempSync(join(tmpdir(), "dokku-preflight-test-"));
  const operations = join(scratch, "operations/public-mcp");
  const binaries = join(scratch, "bin");
  mkdirSync(operations, { recursive: true });
  mkdirSync(binaries);
  copyFileSync(
    process.env.DND_DEPLOY_SCRIPT_UNDER_TEST ??
      join(directory, "deploy-dokku.sh"),
    join(operations, "deploy-dokku.sh"),
  );
  copyFileSync(
    join(directory, "dokku-environment.sh"),
    join(operations, "dokku-environment.sh"),
  );
  const commandLog = join(scratch, "commands.jsonl");
  const remoteScript = join(scratch, "preflight.sh");
  const fake = `#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const name = path.basename(process.argv[1]);
const args = process.argv.slice(2);
if(name === 'ssh' && args[0] === '-C') args.shift();
const joined = args.join(' ');
fs.appendFileSync(process.env.TEST_COMMAND_LOG, JSON.stringify({name,args})+'\\n');
if(name === 'git') {
 if(joined === 'branch --show-current') console.log('master');
 else if(args[0] === 'rev-parse') console.log('${release}');
 process.exit(0);
}
if(name === 'gh') {
 if(args[0] === 'run' && args[1] === 'list') console.log('123');
 if(args[0] === 'run' && args[1] === 'download') fs.writeFileSync(path.join(args[args.indexOf('--dir')+1], 'image.tar'), 'image');
 process.exit(0);
}
if(name === 'ssh') {
 if(joined.includes('flock --nonblock')) {
  console.log('acquired'); process.stdin.resume();
 } else if(args[1] === 'bash' && args[2] === '-s') {
  let source=''; process.stdin.on('data', chunk => source+=chunk);
  process.stdin.on('end',()=>{fs.writeFileSync(process.env.TEST_REMOTE_SCRIPT,source);process.exit(process.env.TEST_PREFLIGHT_FAIL==='1'?1:0)});
 } else {
  if(joined.includes('--checks-disabled-list')) console.log('web');
  else if(joined.includes('--storage-deploy-mounts')) console.log('-v /var/lib/dokku/data/storage/dnd-oracle:/var/lib/dnd-oracle');
  else if(args[1] === 'config:get') {
   const values = {DND_PLAY_SESSION_DATABASE_PATH:'/var/lib/dnd-oracle/play-sessions.sqlite',DND_MCP_PUBLIC_ORIGIN:'https://dnd-oracle.apps.loskutoff.com',DND_SAVED_SESSION_AUTHORIZATION_DATABASE_PATH:'/var/lib/dnd-oracle/saved-session-authorization.sqlite',DND_SAVED_SESSION_AUTHORIZATION_SECRET:'synthetic-secret-with-32-characters',DND_MCP_PUBLISHER_NAME:'Synthetic Publisher',DND_MCP_PUBLICATION_MODE:'disabled',DND_MCP_ENVIRONMENT:'production',DND_OPENAI_APPS_CHALLENGE:'',DND_MCP_RELEASE:'${previous}'};
   console.log(values[args.at(-1)] ?? '');
  } else if(joined.includes('test -e')) process.exit(process.env.TEST_CONVERTED==='1'?0:1);
  else if(joined.includes(' cat ') && joined.includes('migration-admission')) console.log('${release}');
  else if(joined.includes('MemAvailable:')) console.log(1048576);
  else if(joined.includes('SwapFree:')) console.log(2097152);
  else if(joined.includes('docker image inspect')) {
   if(args.includes('--format')) console.log('${imageId}');
   else console.log(JSON.stringify([{RootFS:{Layers:['layer']},Config:{Cmd:['node'],Labels:{role:joined.includes('dokku/dnd-oracle')?'wrapper':'base'}}}]));
  }
  process.exit(0);
 }
}
`;
  for (const name of ["git", "gh", "ssh", "pnpm"])
    writeFileSync(join(binaries, name), fake, { mode: 0o755 });
  writeFileSync(
    join(operations, "smoke-origin.sh"),
    `#!/usr/bin/env node\nconst fs=require('node:fs');fs.appendFileSync(process.env.TEST_COMMAND_LOG,JSON.stringify({name:'smoke',args:process.argv.slice(2)})+'\\n');process.exit(process.env.TEST_SMOKE_FAIL==='1'?1:0);\n`,
    { mode: 0o755 },
  );
  try {
    const result = spawnSync(
      "bash",
      [join(operations, "deploy-dokku.sh"), "production"],
      {
        env: {
          ...process.env,
          PATH: `${binaries}:${process.env.PATH}`,
          TEST_COMMAND_LOG: commandLog,
          TEST_REMOTE_SCRIPT: remoteScript,
          ...settings,
        },
        encoding: "utf8",
        timeout: 20000,
      },
    );
    const commands = readFileSync(commandLog, "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    return {
      ...result,
      commands,
      preflight: (() => {
        try {
          return readFileSync(remoteScript, "utf8");
        } catch {
          return "";
        }
      })(),
    };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

function calls(result, text) {
  return result.commands.filter((command) =>
    command.args.join(" ").includes(text),
  );
}

test("refuses incompatible retained sessions before changing the serving release", () => {
  const result = runDeployment({ TEST_PREFLIGHT_FAIL: "1" });
  assert.equal(result.status, 1, result.stderr);
  assert.equal(calls(result, "config:set").length, 0);
  assert.equal(calls(result, "git:from-image").length, 0);
  assert.match(result.preflight, /sqlite3[\s\S]*\.backup/);
  assert.match(result.preflight, /--network none/);
  assert.match(result.preflight, /--cpus 1 --memory 1g --memory-swap 1g/);
  assert.match(result.preflight, /openSqlitePlaySessionRepository/);
});

test("restores the exact archived base image when HTTPS smoke fails", () => {
  const result = runDeployment({ TEST_SMOKE_FAIL: "1" });
  assert.equal(result.status, 1, result.stderr);
  const deployments = calls(result, "git:from-image");
  assert.equal(deployments.length, 2);
  assert.ok(deployments[0].args.includes(`dnd-oracle:${release}`));
  assert.ok(deployments[1].args.includes(`dnd-oracle:${previous}`));
  assert.equal(calls(result, "docker image load --input").length, 1);
  assert.equal(calls(result, "rm -f").length, 0);
  assert.ok(calls(result, `DND_MCP_RELEASE=${previous}`).length > 0);
});

test("keeps a converted database closed instead of rolling it back after smoke failure", () => {
  const result = runDeployment({ TEST_SMOKE_FAIL: "1", TEST_CONVERTED: "1" });
  assert.equal(result.status, 1, result.stderr);
  assert.equal(calls(result, "git:from-image").length, 1);
  assert.equal(calls(result, "ps:stop").length, 1);
  assert.equal(calls(result, "rm -f").length, 0);
});

test("discards the rollback archive only after the deployed release passes HTTPS smoke", () => {
  const result = runDeployment();
  assert.equal(result.status, 0, result.stderr);
  const smokeIndex = result.commands.findIndex(
    (command) => command.name === "smoke",
  );
  const cleanupIndex = result.commands.findIndex((command) =>
    command.args.join(" ").includes("rm -f"),
  );
  assert.ok(smokeIndex >= 0 && cleanupIndex > smokeIndex);
  assert.equal(calls(result, "git:from-image").length, 1);
});
