// A kernel that never has anything to say. A scene that passes with it proves
// nothing about the rules.
import type { KernelOf } from "./host";

export const silentKernel: KernelOf = () => ({
  inForce: () => [],
  over: () => [],
  *before(standing, own = []) {
    if (standing()) for (const { run } of own) yield* run();
    return undefined;
  },
  *happened(_path, _events, own = []) {
    for (const { isIdle, run } of own) if (!isIdle?.()) yield* run();
    return [];
  },
  options: () => [],
  *use() {},
});
