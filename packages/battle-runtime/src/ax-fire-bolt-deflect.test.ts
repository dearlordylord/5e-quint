import { test } from "vitest";
import { fireBoltDeflect } from "./ax-fire-bolt-deflect.test-support.ts";
for (const restore of [false, true]) {
  for (const mode of ["decline", "declineTarget", "saved", "failed"] as const) {
    test(`Fire Bolt Deflect ${mode} (${restore ? "restore" : "live"})`, () => {
      fireBoltDeflect(mode, restore);
    });
  }
}
