import { ESLint } from "eslint";
const engine = new ESLint();
const files = process.argv.slice(2);
if (!files.length)
  throw new Error("Supply representative workspace source files");
const policies = {};
for (const file of files) {
  const config = await engine.calculateConfigForFile(file);
  policies[file] = config
    ? {
        rules: config.rules,
        linterOptions: config.linterOptions,
        parserOptions: config.languageOptions?.parserOptions,
        parser: config.languageOptions?.parser?.meta?.name,
      }
    : null;
}
console.log(JSON.stringify(policies, null, 2));
