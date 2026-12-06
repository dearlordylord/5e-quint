import ts from "typescript";
import { resolve } from "node:path";

const root = resolve(process.argv[2] ?? process.cwd());
const virtualPath = resolve(
  root,
  "scripts/instruction-audit/consumer-check.virtual.ts",
);
const consumerPath = resolve(
  root,
  "packages/mcp/examples/resume-battle-input.ts",
);
const contractPath = resolve(
  root,
  "packages/mcp/test-support/instruction-audit-consumer-contract.ts",
);
const source = `import { resumeBattleInput } from ${JSON.stringify(consumerPath)};
import type { ResumeBattleInput } from ${JSON.stringify(contractPath)};
export const checkedConsumer: ResumeBattleInput = resumeBattleInput;
`;
const options = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  lib: ["lib.es2022.d.ts"],
  types: ["node"],
  allowImportingTsExtensions: true,
  verbatimModuleSyntax: true,
  noEmit: true,
  skipLibCheck: true,
  strict: true,
  exactOptionalPropertyTypes: true,
  noUnusedParameters: true,
  noFallthroughCasesInSwitch: true,
};
const host = ts.createCompilerHost(options);
const getSourceFile = host.getSourceFile.bind(host);
const fileExists = host.fileExists.bind(host);
const readFile = host.readFile.bind(host);
host.getSourceFile = (file, ...args) =>
  file === virtualPath
    ? ts.createSourceFile(file, source, options.target, true)
    : getSourceFile(file, ...args);
host.fileExists = (file) => file === virtualPath || fileExists(file);
host.readFile = (file) => (file === virtualPath ? source : readFile(file));
const program = ts.createProgram([virtualPath], options, host);
const diagnostics = ts.getPreEmitDiagnostics(program);
if (diagnostics.length > 0) {
  process.stderr.write(
    ts.formatDiagnosticsWithColorAndContext(diagnostics, host),
  );
  process.exitCode = 1;
} else {
  console.log("Consumer module and exported resume contract typecheck passed.");
}
