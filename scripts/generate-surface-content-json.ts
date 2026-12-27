import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  checkDhallJsonCompilerVersion,
  compileDhallToJson,
} from "./check-surface-content-json-sync.ts";
import { discoverCanonicalSurfaceContentPeers } from "./surface-content-peer-discovery.ts";

export function generateSurfaceContentJson(
  contentDirectory: string,
  compile: typeof compileDhallToJson = compileDhallToJson,
): number {
  const peers = discoverCanonicalSurfaceContentPeers(contentDirectory);
  const temporaryDirectory = mkdtempSync(
    join(tmpdir(), "surface-json-generate-"),
  );
  try {
    for (const { sourceName, peerName } of peers) {
      const source = join(contentDirectory, sourceName);
      const temporaryPeer = join(temporaryDirectory, peerName);
      const issue = compile(source, temporaryPeer);
      if (issue !== undefined) throw new Error(`${sourceName}: ${issue}`);
      const peer = join(contentDirectory, peerName);
      const bytes = readFileSync(temporaryPeer);
      if (!existsSync(peer) || !readFileSync(peer).equals(bytes)) {
        writeFileSync(peer, bytes);
      }
    }
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
  return peers.length;
}

function main(): void {
  const compiler = spawnSync("dhall-to-json", ["--version"], {
    encoding: "utf8",
  });
  if (compiler.error || compiler.status !== 0) {
    throw new Error(
      "dhall-to-json is required to regenerate Surface content JSON peers.",
    );
  }
  const issue = checkDhallJsonCompilerVersion(compiler.stdout);
  if (issue !== undefined) throw new Error(issue);
  const count = generateSurfaceContentJson(
    join(process.cwd(), "packages/surface/content"),
  );
  console.log(
    `Surface content JSON regenerated: ${count} canonical Dhall peers.`,
  );
}

if (process.argv[1]?.endsWith("generate-surface-content-json.ts") === true) {
  main();
}
