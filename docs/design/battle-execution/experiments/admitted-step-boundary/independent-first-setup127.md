# Independent structured Ray run

- Frozen revision: `ecace88a4e516efae3227d4e85ac8b6b22853e7a` (detached clean checkout `/tmp/1349-structured-ray-independent`).
- Offload: `/workspace/.bedr-offload/offload --pull --node 24`, 16-core ARM server; remote checkout reported the requested revision.
- Result: **not run**, exit 127. The first failure was `node: command not found` in the remote `bash -lc` environment. `pnpm --version` and `scripts/with-resource-lock.sh` also failed because Node was unavailable. Node and pnpm versions therefore were not obtained. No test count or behavioral result can be claimed.
- Requested focused command was supplied once; there was no retry, lock bypass, code change, MCP, MBT or full series. The lock wrapper could not start its Node-based work.
- Full output: `/tmp/1349-structured-ray-independent-run.log`. This gives no evidence that Spark is fixed and does not change the production/default route.
