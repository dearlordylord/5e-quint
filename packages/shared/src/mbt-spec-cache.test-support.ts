import path from "node:path";

import {
  compileEvaluatorInput,
  type CompileEvaluatorInputOptions,
} from "@firfi/quint-connect";

export const REPOSITORY_ROOT = path.resolve(import.meta.dirname, "../../..");

/** Each checkout and each worktree has its own cache. */
export const MBT_CACHE_DIR = path.join(REPOSITORY_ROOT, ".quint-cache");

/** The pinned Quint, so that no other version on `PATH` changes the cache key. */
export const MBT_QUINT_BIN = path.join(
  REPOSITORY_ROOT,
  "node_modules/.bin/quint",
);

/** Everything a test says about its spec that decides the cache entry. */
export type MbtSpec = Omit<
  CompileEvaluatorInputOptions,
  "cacheDir" | "quintBin" | "verbose"
>;

export function compileMbtSpec(spec: MbtSpec) {
  return compileEvaluatorInput({
    ...spec,
    cacheDir: MBT_CACHE_DIR,
    quintBin: MBT_QUINT_BIN,
  });
}
