import { fileURLToPath } from "node:url";
import { checkExplicitCallResults } from "./eslint-rules/domain-native-session.mjs";
const result = checkExplicitCallResults(
  fileURLToPath(new URL("../", import.meta.url)),
);
if (process.argv.includes("--json")) console.log(JSON.stringify(result));
else
  for (const diagnostic of result.diagnostics)
    console.error(
      `${diagnostic.fileName}:${diagnostic.line}:${diagnostic.column} ${diagnostic.ruleId} ${diagnostic.messageId}`,
    );
if (result.diagnostics.length) process.exitCode = 1;
