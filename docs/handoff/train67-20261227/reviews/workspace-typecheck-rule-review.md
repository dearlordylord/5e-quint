# RULE/contract review — ACCEPT

Reviewed source-only against 95bb32ebcd. No actionable contract or behavior mismatch found in the bound delta. This is approval of the additive execution choice, not proof that the current workspace compiles or runs faster.

The explicit `--typechecks workspace` preserves affected packages, every per-package typecheck inventory row, lint and test selection. The default stays packages; `typecheck:affected` execution is unchanged. No-change input produces no execution commands. Invalid options and missing/changed public or under-broad routes fail before a plan is emitted.

Coverage review: the existing workspace runner includes all ten Node packages with whole `**/*.ts` globs, including their tests. It preserves the MCP continuation-codec check. App (including TSX, DOM libraries, JSX, side-effect import checks) and all three prototype packages remain separate invocations of their actual package scripts. The shared runner validates Node config/include shapes, script extras and compiler flags before running. The shared program has stronger unused-local checking than battle-runtime, character-battle-runtime, MCP and opaque-oracle, and also adds exact optional-property checking for shared/shared-algebras. Therefore this is broader coverage and can reject code that its affected package scripts accept; options are not identical. Existing paths/resolveJsonModule treatment is unchanged.

Execution review: root cwd `.` and public `pnpm typecheck` are correct. Under an existing broad lease the reviewed adapter requires the exact planned `pnpm run typecheck:turbo`, avoiding a nested broad lock while retaining its assert-resource-lock check. It retains owner wrapping, literal argv quoting, remote resource declarations and the existing 900-second command limit. The runner memoryLimit behavior is untouched (default 6GiB, explicit nondefault value preserved). Codec, shared compiler and four standalone checks all contribute to nonzero result; SIGKILL/137 is preserved. None of the active 65/66/A runners is modified by these files.

Fixture review: added tests distinguish inventory from selected execution, assert no planning execution, reject changed routes and invalid CLI forms, and cover empty affected selection. Private renderer tests cover exact under-broad adaptation and rejection of absent/wrong body argv. They are meaningful for this planner/adapter delta; no test execution was performed by this reviewer.

Unverified limits: no semantic compiler, Vitest, installation, remote operation or current workspace compile was run. Static review cannot establish current unused-local cleanliness, runtime duration or actual next-batch adoption. Historical 186/190 seconds and fresh 466 seconds have different inputs/load and do not measure speedup. The existing runner performs more work outside affected packages; source inspection proves removal of repeated shared-program invocations in the selected plan, not a wall-clock improvement.

Exact reviewed SHA-256 (changed bytes make this acceptance stale):

- scripts/affected-typecheck.mjs: 35f00e5b707175677c2f69a3ed37bd62fe38a76687d60b9227c36e03a84af70c
- scripts/plan-verification.mjs: f57c8a7a7ba96a408f8e2757548c64874b949ccaaef7f725d731d02f62cf6f76
- scripts/affected-typecheck.test.mjs: d0bb4b9801b83d76344034f6e0ed5119b596f1f9c0ac86c686d9d84c0e0e8210
- docs/agents/verification.md: 0a49311f63e099da3386fc36fae4b5049e5ac29a5c2b3432813e60b9732131f4
- nanny/render-owning-commands.py: 982c0f18e8e5a8692fa885e0fc832467008692eb5699d8be3d5cae012a08bf9e
- nanny/test_render_owning_commands.py: 9f29f8decdbe196612619afee354eac47d77dc5d553c538e84295fe650d82174
