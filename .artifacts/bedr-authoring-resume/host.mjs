import { registerHooks } from "node:module";
const base = new URL(
  "../../docs/design/battle-execution/experiments/rule-contract/",
  import.meta.url,
);
import { readFileSync } from "node:fs";
const extended = new URL("kernel/fake-host.ts?movement", base);
registerHooks({
  load(url, context, next) {
    if (url !== extended.href) return next(url, context);
    const original = readFileSync(extended, "utf8");
    const anchor = "    push: ({ path }";
    if (original.split(anchor).length !== 2)
      throw Error("Host insertion point changed");
    const operation = readFileSync(
      new URL("./movement.txt", import.meta.url),
      "utf8",
    );
    return {
      format: "module-typescript",
      shortCircuit: true,
      source: original.replace(anchor, operation + anchor),
    };
  },
  resolve(specifier, context, next) {
    if (
      context.parentURL?.startsWith(base.href) &&
      specifier.startsWith(".") &&
      !specifier.endsWith(".ts")
    )
      return next(specifier + ".ts", context);
    return next(specifier, context);
  },
});
const load = (path) => import(new URL(path, base));
export const { battleWith } = await load("kernel/fake-host.ts");
export const { kernelOf } = await load("kernel/kernel.ts");
export const { battle, documents, held } = await load("prototype/table.ts");

export const { battleWith: withMovement } = await import(extended);
