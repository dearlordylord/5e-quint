# #1349. Selected Ready Ray quality and Runtime checks

Source `5c282372c1876c74ac3eb4d0ae78e4056902effe` on `exp/1349-core-caller-return-red`. The preceding behavior evidence, including the strict red and the early-return mutation with the correct 14 HP and Speed 20, is in `/tmp/1349-core-caller-return-abe281c755-evidence.md`.

On `abe281c755` the Runtime typecheck and 202 targeted tests passed. The workspace check for test facts passed. Complexity rejected seven functions scoring 9 to 22 against the limit of 8 (`/tmp/1349-core-caller-return-abe281c755-quality.log`). The source-only follow-up modifies three files, neither the checker nor its baseline. It makes transaction settlement share one result projection, gives deferred Core returns their own final error check, separates attaching a new wait from transferring an existing wait, derives retained questions without building an intermediate evaluation, and isolates the existing resolved snapshot path.

The dedicated aarch64 offload host used Node v24.22.3 and the ordinary broad lock. The runs used `bash -c`:

- Guarded `pnpm check:complexity` exited 0 and matched the exact baseline of 448 existing violations in 199 source files. None of the new production functions exceeded complexity 8.
- Guarded `pnpm check:test-table-facts` exited 0 with no new violations and nine existing refused-fact exceptions.
- Guarded `pnpm --dir packages/battle-runtime exec vitest run src/tactical-shift-core-return.test.ts --maxWorkers=1` passed all nine cases, three existing and six new. Combined exit 0 in 55 seconds. `/tmp/1349-core-caller-return-5c282372c1-quality-focused.log`.

The experiment still covers a single selected Core procedure with native descendant responses, including retained retry and technical failure recovery. An attempt to select a second Core route stops before execution. Phase object outcomes, aura suppression, a new Core pause created by a partially accepted invalid batch, and durable cross-process uniqueness still lack direct evidence here.
