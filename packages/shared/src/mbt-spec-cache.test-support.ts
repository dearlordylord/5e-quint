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

/** Quint's code for a failure to get, start or read the Rust evaluator. */
const EVALUATOR_FAILURE = "QNT516";

export async function compileMbtSpec(spec: MbtSpec) {
  try {
    return await compileEvaluatorInput({
      ...spec,
      cacheDir: MBT_CACHE_DIR,
      quintBin: MBT_QUINT_BIN,
    });
  } catch (error) {
    if (!(error instanceof Error && error.message.includes(EVALUATOR_FAILURE)))
      throw error;
    throw new Error(
      `Quint could not download or start its Rust evaluator, quint_evaluator. Quint downloads it once, into ~/.quint or QUINT_HOME, and needs the network for that. To run the test without it, set MBT_BACKEND=typescript.\n${error.message}`,
      { cause: error },
    );
  }
}
