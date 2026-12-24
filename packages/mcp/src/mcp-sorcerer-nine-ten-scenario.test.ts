import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, test } from "vitest";

import { connectToSavedPlaySessions } from "../test-support/character-advancement-acceptance.ts";
import { verifySorcererLevelProgression } from "../test-support/sorcerer-progression.ts";

describe("MCP Sorcerer 9 and 10 scenario", () => {
  test("advances a Sorcerer 8 to 9 and 10 across a restored Play Session and uses Metamagic gained at 10", async () => {
    const directory = await mkdtemp(join(tmpdir(), "dnd-sorcerer-"));
    try {
      await verifySorcererLevelProgression(() =>
        connectToSavedPlaySessions(
          join(directory, "play-sessions.sqlite"),
          "principal:sorcerer-scenario",
        ),
      );
    } finally {
      await rm(directory, { force: true, recursive: true });
    }
  }, 120_000);
});
