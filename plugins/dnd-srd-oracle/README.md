# 5.5e SRD Oracle development

The [MCP package](../../packages/mcp/README.md) owns runtime workflows.
The [publication handoff](publication/README.md) owns release evidence.

## Local stdio

The [connection test](../../packages/mcp/src/plugin-local-connection.test.ts)
uses the [source-only descriptor](../../packages/mcp/test-support/dnd-srd-oracle-local-mcp.json):

```sh
pnpm --filter @dnd/mcp exec vitest run src/plugin-local-connection.test.ts \
  --pool=threads --maxWorkers=1
```

This checks the local process, not an installed ChatGPT connection.

## Private tunnel

Use the [current tunnel setup guide](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels)
for workspace association, permissions and client installation. The repository
[launcher](../../scripts/plugin-local-tunnel.mjs) owns checkout selection,
credential loading, profile setup and foreground execution:

```sh
node scripts/plugin-local-tunnel.mjs init
node scripts/plugin-local-tunnel.mjs doctor
node scripts/plugin-local-tunnel.mjs run
```

Supply the tunnel runtime key and ID through the environment or the main
checkout's literal dotenv file. Keep the foreground client running during
calls. For a managed runtime, use upstream
[onboarding](https://github.com/openai/tunnel-client/blob/master/docs/onboarding.md)
and confirm its health before testing.

## Install and observe

Follow the [current connection guide](https://developers.openai.com/plugins/deploy/connect-chatgpt)
and the installed `codex plugin --help`. The repository
[marketplace manifest](../../.agents/plugins/marketplace.json) owns package names.
Use a stable checkout; refresh the installed package after edits and unregister
its marketplace before deleting the checkout. Validate the package and Skill
with the platform's current authoring validators before installation.

Use the [canonical evaluation inventory](evals/evaluation-inventory.json) for
prompts. The [artifact checks](../../packages/mcp/src/plugin-evaluation-artifacts.test.ts)
own case shapes, evidence identities and expectation matching. Record actual
case observations and retain reviewable, redacted tool calls/results and times;
a conversation identifier alone is not evidence of those contents. Local tests
and local plugin-cache state do not establish installed ChatGPT behavior.
