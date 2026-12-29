# Combined focused Runtime qualification

The ARM run on exact `1535726f2a15a1ab1b374b4ce6aaa1bb84d79c82` passed all 348 Vitest cases in 24 unique files and exited zero. The inputs are the 14 Runtime files from the [1060 qualification](../../1060c7d88c/runtime-mcp-types-public-arm.log) and the 16 from the [e4ae Ready defense qualification](../../../admitted-step-boundary/ready-shield/final-runtime-e4ae-arm.log), with six shared files selected once. Node 24.22.3 and pnpm 10.29.3 ran on aarch64. [Raw log](arm.log) · [File list](files.txt)

From a clean checkout of the recorded revision, point `runtime_fixture_list` to a copy of the recorded list and run:

```sh
mapfile -t ready_suite_files < "$runtime_fixture_list"
/workspace/.bedr-offload/offload --pull --node 24 bash -c '
  git rev-parse HEAD &&
  node --version && pnpm --version && uname -m &&
  . scripts/resource-lock-owner.sh &&
  with_resource_lock_owner scripts/with-resource-lock.sh broad \
    pnpm --dir packages/battle-runtime exec vitest run --maxWorkers=1 --bail 1 "$@"
' bash "${ready_suite_files[@]}"
```
