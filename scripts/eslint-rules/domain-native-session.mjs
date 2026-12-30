import { API } from "@typescript/native/sync";
import { resolve, relative } from "node:path";
import files from "./explicit-call-results-files.json" with { type: "json" };
import {
  explicitCallResults,
  typedDiscardExemptions,
} from "./explicit-call-results-native.mjs";

export function checkExplicitCallResults(root) {
  const api = new API();
  try {
    const config = api.parseConfigFile(
      resolve(root, "packages/battle-runtime/tsconfig.json"),
    );
    const program = api.createProgram(config.fileNames, config.options);
    try {
      const diagnostics = [];
      const exemptions = [];
      const checker = program.getProject().checker;
      for (const file of files) {
        const source = program.getSourceFile(resolve(root, file));
        if (!source) throw new Error(`Missing checked file ${file}`);
        for (const diagnostic of explicitCallResults(source, checker)) {
          const { line, character } = source.getLineAndCharacterOfPosition(
            diagnostic.start,
          );
          diagnostics.push({
            ...diagnostic,
            fileName: relative(root, source.fileName),
            line: line + 1,
            column: character + 1,
          });
        }
        exemptions.push(
          ...typedDiscardExemptions(source).map((item) => ({
            ...item,
            filename: relative(root, item.filename),
          })),
        );
      }
      return { diagnostics, exemptions };
    } finally {
      program.dispose();
    }
  } finally {
    api.close();
  }
}
