# Official movement continuation descriptor

Official writer commit `5aa3d5b478ed2fc5155f5f8adecfca6c2df493c8` has parent Runtime source `16f8064c717a400a7171bbb2b4b3e31bac8b0d14`. Its only changed path is `packages/mcp/src/play-session-continuation-descriptor.gen.ts`, blob `671d02c796726f680a1af89487ef2625cb118d0c`. No descriptor was edited by hand.

The dedicated ARM run exits zero in 27 seconds and reports 13,780 descriptors, 65 refinements and 2,390,815 bytes. [Complete writer output](official-writer-arm.log). Command from a clean isolated checkout:

```sh
/workspace/.bedr-offload/offload --pull --node 24 bash -c 'set -eu; git rev-parse HEAD HEAD^{tree}; git status --porcelain; node --version; uname -m; . scripts/resource-lock-owner.sh; with_resource_lock_owner scripts/with-broad-workspace-lock.sh pnpm --filter @dnd/mcp generate:continuation-codec; git status --porcelain; git diff --stat'
```

[Independent source review](independent-source-review.md) allows this bounded generated change. The comparison accounts for optional movement outcomes, the nonempty movement-only accumulator alternative, and the removed completed movement in Tactical Shift's still-owed healing record. All 65 refinements remain unchanged. This is a source review, not public persistence proof.

The public test combined at `b5b6f683852590854ced97fa8efced1aad97e3e2` adds only the frozen test blob from `7e825c753debbc870d60c5d730bdaed2ffa46534`. Its earlier storage refusal remains separate evidence. The current public replay and final full regeneration are separate gates.
