import { defineConfig } from "oxlint";
import explicitCallResultsFiles from "./scripts/eslint-rules/explicit-call-results-files.json" with { type: "json" };
import { createRequire } from "node:module";
const appRequire = createRequire(
  new URL("./packages/app/package.json", import.meta.url),
);

export default defineConfig({
  categories: { correctness: "off" },
  plugins: ["typescript", "react", "import"],
  jsPlugins: [
    {
      name: "dnd",
      specifier: new URL(
        "./scripts/eslint-rules/domain-oxlint.mjs",
        import.meta.url,
      ).pathname,
    },
    {
      name: "standard-policy",
      specifier: new URL(
        "./scripts/eslint-rules/standard-oxlint.mjs",
        import.meta.url,
      ).pathname,
    },
    {
      name: "simple-import-sort",
      specifier: appRequire.resolve("eslint-plugin-simple-import-sort"),
    },
    {
      name: "sort-destructure-keys",
      specifier: appRequire.resolve("eslint-plugin-sort-destructure-keys"),
    },
  ],
  ignorePatterns: [
    "packages/app/**/.tanstack/**",
    "packages/app/**/.vinxi/**",
    "packages/app/**/.output/**",
    "packages/surface/content/**",
    "**/node_modules/**",
    "**/dist/**",
    "**/build/**",
    "**/coverage/**",
    "**/*.gen.*",
    ".output/**",
    ".audit/**",
    ".artifacts/**",
    ".scratch/**",
    ".agents/skills/**",
    ".quint-cache/**",
    ".references/**",
    "scripts/raw-swarm/out/**",
    ".turbo/**",
    ".worktrees/**",
    "_apalache-out/**",
    "formal/lean-battle-core/**",
  ],
  rules: {},
  overrides: [
    {
      files: explicitCallResultsFiles,
      rules: { "dnd/typed-discards": "error" },
    },
    {
      files: ["**/*.js", "**/*.mjs", "**/*.cjs"],
      env: { node: true },
      rules: {
        "constructor-super": "error",
        "for-direction": "error",
        "getter-return": "error",
        "no-async-promise-executor": "error",
        "no-case-declarations": "error",
        "no-class-assign": "error",
        "no-compare-neg-zero": "error",
        "no-cond-assign": "error",
        "no-const-assign": "error",
        "no-constant-binary-expression": "error",
        "no-constant-condition": "error",
        "no-control-regex": "error",
        "no-debugger": "error",
        "no-delete-var": "error",
        "no-dupe-class-members": "error",
        "no-dupe-else-if": "error",
        "no-dupe-keys": "error",
        "no-duplicate-case": "error",
        "no-empty": "error",
        "no-empty-character-class": "error",
        "no-empty-pattern": "error",
        "no-empty-static-block": "error",
        "no-ex-assign": "error",
        "no-extra-boolean-cast": "error",
        "no-fallthrough": "error",
        "no-func-assign": "error",
        "no-global-assign": "error",
        "no-import-assign": "error",
        "no-invalid-regexp": "error",
        "no-irregular-whitespace": "error",
        "no-loss-of-precision": "error",
        "no-misleading-character-class": "error",
        "no-new-native-nonconstructor": "error",
        "no-nonoctal-decimal-escape": "error",
        "no-obj-calls": "error",
        "no-prototype-builtins": "error",
        "no-redeclare": "error",
        "no-regex-spaces": "error",
        "no-self-assign": "error",
        "no-setter-return": "error",
        "no-shadow-restricted-names": "error",
        "no-sparse-arrays": "error",
        "no-this-before-super": "error",
        "no-undef": "error",
        "no-unexpected-multiline": "error",
        "no-unreachable": "error",
        "no-unsafe-finally": "error",
        "no-unsafe-negation": "error",
        "no-unsafe-optional-chaining": "error",
        "no-unused-labels": "error",
        "no-unused-private-class-members": "error",
        "no-unused-vars": ["error", { ignoreRestSiblings: true }],
        "no-useless-backreference": "error",
        "no-useless-catch": "error",
        "no-useless-escape": "error",
        "no-with": "error",
        "require-yield": "error",
        "use-isnan": "error",
        "valid-typeof": "error",
      },
    },
    {
      files: ["**/*.ts", "**/*.tsx", "**/*.mts", "**/*.cts"],
      rules: {
        "standard-policy/double-assertion": "error",
        "dnd/type-only-unused": "error",
        "dnd/asserted-membership": "error",
        "dnd/conditional-assignment": "error",
        "dnd/shared-fixed-values": "error",
        "dnd/switch-defaults": "error",
        "no-var": "error",
        "prefer-const": "error",
        "prefer-rest-params": "error",
        "prefer-spread": "error",
        "typescript/ban-ts-comment": "error",
        "typescript/no-duplicate-enum-values": "error",
        "typescript/no-empty-object-type": "error",
        "typescript/no-explicit-any": "error",
        "typescript/no-extra-non-null-assertion": "error",
        "typescript/no-misused-new": "error",
        "typescript/no-namespace": "error",
        "typescript/no-non-null-asserted-optional-chain": "error",
        "typescript/no-require-imports": "error",
        "typescript/no-this-alias": "error",
        "typescript/no-unnecessary-type-constraint": "error",
        "typescript/no-unsafe-declaration-merging": "error",
        "typescript/no-unsafe-function-type": "error",
        "typescript/no-wrapper-object-types": "error",
        "typescript/prefer-as-const": "error",
        "typescript/prefer-namespace-keyword": "error",
        "typescript/triple-slash-reference": "error",
        "no-array-constructor": "error",
        "no-unused-expressions": "error",
        "no-unused-vars": [
          "error",
          {
            ignoreRestSiblings: true,
          },
        ],
      },
    },
    {
      files: ["packages/**/*.{ts,tsx,mts,cts,js,mjs,cjs}"],
      rules: { "dnd/workspace-import-direction": "error" },
    },
    {
      files: ["packages/battle-runtime/src/**/*.ts"],
      excludeFiles: [
        "**/*.test.ts",
        "**/*test-support.ts",
        "packages/battle-runtime/src/zero-hp-lifecycle.ts",
      ],
      rules: { "dnd/ask-for-the-dead-too": "error" },
    },
    {
      files: ["packages/{mcp,surface}/**/*.{ts,tsx,mts,cts,js,mjs,cjs}"],
      rules: { "standard-policy/no-suppression": "error" },
    },
    {
      files: ["packages/app/src/**/*.ts", "packages/app/src/**/*.tsx"],
      rules: {
        "dnd/type-only-unused": ["error", { argsIgnorePattern: "^_" }],
        "import/first": "error",
        "simple-import-sort/imports": "error",
        "simple-import-sort/exports": "error",
        "sort-destructure-keys/sort-destructure-keys": "error",
        "import/no-duplicates": "error",
        "typescript/consistent-type-imports": "warn",
        "typescript/no-non-null-assertion": "warn",
        "typescript/consistent-type-assertions": [
          "error",
          {
            assertionStyle: "as",
            objectLiteralTypeAssertions: "allow-as-parameter",
          },
        ],
        "typescript/array-type": [
          "warn",
          {
            default: "generic",
            readonly: "generic",
          },
        ],
        "no-unused-vars": [
          "error",
          {
            argsIgnorePattern: "^_",
            ignoreRestSiblings: true,
          },
        ],
        "typescript/no-floating-promises": "error",
        "typescript/no-unnecessary-type-assertion": "error",
        "typescript/no-unnecessary-condition": "error",
        "react/rules-of-hooks": "error",
        "react/exhaustive-deps": "warn",
        "object-shorthand": "error",
        "max-lines": [
          "error",
          {
            max: 420,
            skipBlankLines: true,
            skipComments: true,
          },
        ],
        "no-console": "warn",
        "no-magic-numbers": [
          "warn",
          {
            ignore: [0, 1],
            ignoreArrayIndexes: true,
            ignoreDefaultValues: true,
            enforceConst: true,
          },
        ],
      },
    },
    {
      files: ["packages/app/**/machine.ts"],
      rules: {
        "max-lines": [
          "error",
          {
            max: 580,
            skipBlankLines: true,
            skipComments: true,
          },
        ],
      },
    },
    {
      files: ["packages/app/**/machine-types.ts"],
      rules: {
        "max-lines": [
          "error",
          {
            max: 480,
            skipBlankLines: true,
            skipComments: true,
          },
        ],
      },
    },
    {
      files: ["packages/mcp/src/**/*.ts"],
      rules: {
        "max-lines": [
          "error",
          {
            max: 420,
            skipBlankLines: true,
            skipComments: true,
          },
        ],
      },
    },
    {
      files: [
        "**/*.test.ts",
        "**/*.test.tsx",
        "**/*.spec.ts",
        "**/mbt-shared.ts",
      ],
      rules: {
        "max-lines": "off",
        "no-magic-numbers": "off",
      },
    },
    {
      files: [
        "packages/battle-runtime/src/battle-reducer/attack-outcome-codecs.ts",
      ],
      rules: {
        "typescript/no-empty-object-type": [
          "error",
          {
            allowWithName:
              "^(Weapon|NonWeapon)?AttackOutcome(Facet|TriggerExecution)FieldSchemas$",
          },
        ],
      },
    },
    {
      files: ["packages/surface/src/surface/schema-spell.ts"],
      rules: {
        "typescript/no-empty-object-type": [
          "error",
          {
            allowWithName:
              "^(CreatureStatBlockProjectionFieldSchemas|(CreatureAttack|AuthoredProcedure)EffectAtomSchema)$",
          },
        ],
      },
    },
  ],
});
