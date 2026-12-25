// The repo imports JSON without import attributes (bundler style); tell Node it is JSON.
import { registerHooks } from "node:module";
registerHooks({
  load(url, context, nextLoad) {
    if (!url.endsWith(".json")) return nextLoad(url, context);
    const result = nextLoad(url, { ...context, format: "json", importAttributes: { type: "json" } });
    return { ...result, format: "json" };
  },
});
