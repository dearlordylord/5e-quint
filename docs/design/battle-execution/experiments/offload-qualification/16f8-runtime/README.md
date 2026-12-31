# Runtime checks on 16f8064c71

On source `16f8064c717a400a7171bbb2b4b3e31bac8b0d14`, tree `a9e37d6241976f0ce2e105ba38b763675f738da8`, Runtime typecheck passed, followed by 470 passing tests in the exact [30 files](files.txt). Four ordinary Move tests are included in the 470. The [ARM log](arm.log) records exit 0 and the same HEAD and tree before and after; `git status --porcelain` printed no paths. These are selected Runtime checks, not an independent review or a production qualification.

The offload requested Node 24 on the dedicated 16-core ARM server; the command did not print the exact Node version or `uname`, so those are not independently recorded in this log. Both commands used the normal broad resource lock; Vitest used one worker, bail on first failure and default timeouts. No tests were rerun for this archive.

The actual local launch, with the original 29-file list augmented by the ordinary Move test, was:

```bash
mapfile -t files < /workspace/typescript/dnd/docs/design/battle-execution/experiments/offload-qualification/153-822-catchup/eb1351d274/runtime-union-files.txt
files+=(src/ordinary-move-spike-core-return.test.ts)
printf -v args ' %q' "${files[@]}"
script='set +e; git rev-parse HEAD HEAD^{tree}; git status --porcelain; . scripts/resource-lock-owner.sh; with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --filter @dnd/battle-runtime typecheck; code=$?; if [ "$code" -eq 0 ]; then with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --dir packages/battle-runtime exec vitest run'"$args"' --maxWorkers=1 --bail=1; code=$?; fi; git rev-parse HEAD HEAD^{tree}; git status --porcelain; printf "CHECK_EXIT=%s\n" "$code"; exit "$code"'
/workspace/.bedr-offload/offload --pull --node 24 bash -c "$script" 2>&1 | tee /tmp/1349-runtime-16f8-terra-arm.log
exit "${PIPESTATUS[0]}"
```
