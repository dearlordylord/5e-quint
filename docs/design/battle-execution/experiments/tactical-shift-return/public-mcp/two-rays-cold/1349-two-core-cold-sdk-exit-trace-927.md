# SDK exit trace at 92750958576e

The frozen `pnpm-lock.yaml` pins `packages/mcp` to `@modelcontextprotocol/sdk` 1.30.0 with zod 4.6.7. The separate checkout `/tmp/dnd-mcp-two-core-rays-cold-1349` currently has no `node_modules`, so its actual runtime resolution is unverified.

The installed matching version in `/workspace/typescript/dnd/node_modules/.pnpm/@modelcontextprotocol+sdk@1.30.0_zod@4.6.7/node_modules/@modelcontextprotocol/sdk/dist/esm/` registers the spawned child's `close` handler in `client/stdio.js:83–85`: it clears `_process` and calls transport `onclose`. `shared/protocol.js:220–223,248–265` forwards that to client `onclose`. The test helper awaits that client callback after SIGKILL, asserts null transport PID, and only then starts the consumer. With this matching SDK implementation, the awaited callback observes child process close before consumer startup. The test does not assert an OS exit code or signal. Static inspection only; no test was executed.
