# MCP qualification — incomplete

Frozen source commit `0ebf0f487586d9428a5d1531867e7c6f15c5e60b`, tree `0071f6a369c538886c0f96c20957ad7dab5bf87f`. Local detached checkout `/tmp/1349-0eb-mcp` was clean at this commit before and after. Execution used Node v24.22.3 and pnpm 10.29.3 on the 16-core ARM offload host under the broad lock.

The official `pnpm --dir packages/mcp typecheck` passed (exit 0), including `check:continuation-codec` and TypeScript `tsc --noEmit --singleThreaded`. The codec check reported 13,780 descriptors, 65 refinements and 2,390,815 bytes; these are generated codec inventory counts, not test cases.

No MCP test file was run: 0 of the requested 40 cases executed, all nine files unrun. Overall wrapper exit 1 is a **harness setup failure**, not an observed behavioral failure. I used `.audit/1349-0eb-mcp` as output directory; at this source revision `.audit/` is not ignored. After typecheck the script's clean-check detected `?? .audit/` and stopped before the first test file. This was my adaptation error. No check was retried. The server's archive was created successfully (tar exit 0) before log transfer. Server-side final status includes this untracked evidence directory; no source changes were made.

Server originals: `/srv/logs/1349-0eb-mcp.log`, `.exit`, `.tar.gz`, and `.tar.exit`. Local evidence including the archived metadata, typecheck log and exit record: `/tmp/1349-0eb-mcp-evidence/`; offload wrapper log: `/tmp/1349-0eb-mcp-offload.log`. A fresh authorized qualification must use an output directory outside the checkout (or otherwise already ignored) while preserving the exact requested checks. This run does not qualify MCP behavior.

## Corrected recorder run

The operator authorized a new run after the recorder setup failure above, which occurred before any test case ran. The saved recorder files were removed from the server checkout only after archiving; all new output went to `/srv/logs/1349-0eb-mcp-work` outside the checkout. No ignore rule or clean guard was weakened. The official typecheck was not repeated.

At the same commit and tree, all nine files passed on the 16-core ARM server, **40 test cases passed**, none skipped: respectively 10, 8, 4, 4, 2, 2, 2, 6 and 2. Each file exit was 0; the server runner exit was 0 and tar exit was 0. Each file used the normal broad lock, maxWorkers=1, bail=1 and default timeouts. The server and local checkout were clean before and after, including untracked files. Node v24.22.3, pnpm 10.29.3. No source was modified.

The original SSH connection exited 255 during the third file, but the existing remote process survived and completed all nine files; no checks were retried. Its durable exit, archive and per-file logs were retrieved after completion. Corrected evidence is `/tmp/1349-0eb-mcp-evidence/1349-0eb-mcp-work/` and `/tmp/1349-0eb-mcp-evidence/1349-0eb-mcp-corrected.tar.gz`; the original attempt remains separately preserved under `/tmp/1349-0eb-mcp-evidence/.audit/` and `/tmp/1349-0eb-mcp-evidence/1349-0eb-mcp.*`. This establishes the requested automated MCP test and typecheck outcomes at this SHA, not full production readiness or independent MBT qualification.
