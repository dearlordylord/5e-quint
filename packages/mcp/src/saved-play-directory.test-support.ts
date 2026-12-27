import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Runs the game on a play-session database in a new directory, then removes it. */
export async function inSavedPlayDirectory(
  game: (databasePath: string) => Promise<void>,
): Promise<void> {
  const directory = await mkdtemp(join(tmpdir(), "dnd-saved-table-"));
  try {
    await game(join(directory, "play-sessions.sqlite"));
  } finally {
    await rm(directory, { force: true, recursive: true });
  }
}
