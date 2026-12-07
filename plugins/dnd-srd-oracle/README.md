# 5.5e SRD Oracle developer-mode runbook

This directory contains the `dnd-srd-oracle` Skill and evaluation artifacts. The MCP
server remains the runtime composition owner in
[`packages/mcp/README.md`](../../packages/mcp/README.md); this document owns
the developer-mode connection procedure.

The public-release listing source and deterministic production-package builder
are in [`publication/README.md`](publication/README.md). They require the real
HTTPS origin and exact verified publisher identity before adding a production
MCP connection, so this source package remains usable with local stdio and the
Secure MCP Tunnel during development.

## Verify the local connection

From the repository root, install the workspace with pnpm and run the existing
source-checkout protocol seam:

```sh
pnpm install
pnpm --filter @dnd/mcp exec vitest run src/plugin-local-connection.test.ts \
  --pool=threads --maxWorkers=1
```

The source-only descriptor at
[`packages/mcp/test-support/dnd-srd-oracle-local-mcp.json`](../../packages/mcp/test-support/dnd-srd-oracle-local-mcp.json)
starts `@dnd/mcp` through its stdio entrypoint. It is used only by the
source-checkout test; it is not part of the installed plugin package and is
not a ChatGPT developer-mode endpoint.

## Connect the MCP server in ChatGPT developer mode

ChatGPT developer mode requires an account/workspace that permits developer
mode. Follow the current [OpenAI plugin connection guide](https://developers.openai.com/plugins/deploy/connect-chatgpt):

1. In ChatGPT, open **Settings → Security and login** and enable **Developer
   mode**.
2. Start the MCP server through a public HTTPS endpoint with a streamable HTTP
   `/mcp` route, or use the Secure MCP Tunnel procedure below. The public Node
   entrypoint is documented in
   [`packages/mcp/README.md`](../../packages/mcp/README.md); do not enter the
   local stdio command as a public URL.
3. Open **Plugins**, choose **+**, enter the user-facing name and description,
   select the connection method, and create the connection. For a public
   endpoint, enter the full `/mcp` URL; for a tunnel, select **Tunnel** and
   choose or enter its `tunnel_id`. For a local stdio tunnel, choose **No
   authentication**: its Play Sessions exist only for that server process and
   it does not advertise saved-session tools. Do not configure a user-facing API
   key. A public endpoint uses standard MCP OAuth for all stateful Play Session
   tools while keeping stateless catalog discovery anonymous. The provider-
   neutral contract is owned by
   [Play Session contract](../../packages/mcp/README.md#recovery-and-persistence):
   hosted stateful play, saving, and recovery use standard MCP OAuth.
4. Review the discovered tool names, descriptions, schemas, and annotations.
   Resolve transport, initialization, schema, or authentication errors before
   evaluating selection.
5. Start a new conversation, add the separately created MCP connection from
   the tools menu, and run the `mcpToolSelection` cases in
   [`evals/evaluation-inventory.json`](evals/evaluation-inventory.json). Record
   the model, conversation identifier, selected tool, arguments, result or
   structured error, confirmation behavior, and the conclusion against the
   inventory expectation under `installedConnectionToolSelection`.

## Evidence artifacts and their owners

The API and installed-ChatGPT evidence contracts, inventory matching, and
observation-state checks are executable in
[`plugin-evaluation-artifacts.test.ts`](../../packages/mcp/src/plugin-evaluation-artifacts.test.ts).
The historical observations are
[`api-mcp-selection-evidence.json`](evals/api-mcp-selection-evidence.json) and
[`installed-chatgpt-evidence.json`](evals/installed-chatgpt-evidence.json).

These historical files do not certify a release candidate. Record current
installed-draft observations externally through the
[publication handoff](publication/README.md) after packaging and installation.

## Observe MCP tool selection from the Responses API

Reach the same MCP server from the OpenAI Responses API with a funded
`OPENAI_API_KEY`. `CONTROL_PLANE_API_KEY` authorizes Secure MCP Tunnel
control-plane operations only and is not an OpenAI API credential. Use a public
HTTPS `/mcp` endpoint or the Secure MCP Tunnel runtime below, then send each
`mcpToolSelection` prompt as its own request, chaining the follow-up case with
`previous_response_id`:

```sh
curl https://api.openai.com/v1/responses \
  -H "Authorization: Bearer $OPENAI_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "model": "gpt-5.6",
    "tools": [
      {
        "type": "mcp",
        "server_label": "dnd-srd-oracle",
        "server_url": "https://<public-endpoint>/mcp",
        "require_approval": "never"
      }
    ],
    "input": "List the installed redistributable SRD character options."
  }'
```

Record the model, response identifier, advertised server and tool metadata, the
selected tool with its arguments and result or structured error or the
confirmed absence of a tool call, the approval behavior, the observation time,
and the conclusion in
[`evals/api-mcp-selection-evidence.json`](evals/api-mcp-selection-evidence.json).
Do not drive a browser for these cases. If the API cannot produce this
evidence, retain the exact failure in each case's `blocker` and in the
artifact's `unresolvedEvidenceReason` rather than substituting another product
surface.

## Secure MCP Tunnel for the private local server

Secure MCP Tunnel keeps a private MCP server off the public internet. It is a
developer-mode testing path, not a public-plugin submission path. The
[official tunnel guide](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels)
owns current permissions, releases, networking, and command details.

1. In Platform tunnel settings, create or select a tunnel and record its
   `tunnel_id`. The operator needs Platform Tunnels **Read + Use**; creating or
   editing a tunnel also needs **Manage**. The target ChatGPT workspace must be
   associated with the tunnel, and ChatGPT developer-mode access is a separate
   workspace permission.
2. Download `tunnel-client` from the Platform tunnel settings download link or
   the latest public release. Keep the client on a host that can reach the
   private server and permit outbound HTTPS to `api.openai.com:443` (or the
   configured mTLS endpoint). No inbound firewall port is required.
3. Put the runtime credential and tunnel id in the main repository checkout's
   root `.env`, which is git-ignored. Linked worktrees share that file through
   the Git common directory rather than copying the secret into every
   worktree. `CONTROL_PLANE_API_KEY` is the tunnel-client control-plane
   credential; `CONTROL_PLANE_TUNNEL_ID` identifies the selected tunnel. They
   are separate from the MCP/app authentication setting above. Never commit
   either value or expose the runtime key as a user-facing API key.

   ```dotenv
   CONTROL_PLANE_API_KEY=<runtime-api-key>
   CONTROL_PLANE_TUNNEL_ID=<tunnel-id>
   ```

4. Run the repository launcher from the checkout or linked worktree whose MCP
   code you want to test:

   ```sh
   node scripts/plugin-local-tunnel.mjs init
   node scripts/plugin-local-tunnel.mjs doctor
   node scripts/plugin-local-tunnel.mjs run
   ```

   Run `init` once per profile, then use `doctor` and `run`. The launcher reads
   literal dotenv values from the main checkout; shell expansion in `.env` is
   not supported. Keep the foreground client running during discovery and calls.
   For a managed background runtime, follow the upstream
   [runtime onboarding](https://github.com/openai/tunnel-client/blob/master/docs/onboarding.md)
   using the `dnd-srd-oracle-local` profile in the Git common directory's
   `tunnel-client/profiles`. Confirm running, healthy, ready status before use.

5. In ChatGPT Plugins, create a developer-mode connection, choose **Tunnel**,
   and select the associated tunnel or enter its `tunnel_id`. Review discovered
   metadata, then run the MCP evaluation cases.

The tunnel is transport only: it does not change the MCP protocol, runtime
state ownership, or the installed-evidence record. If the tunnel is not listed,
check workspace association and Tunnels **Read + Use**, then run
`node scripts/plugin-local-tunnel.mjs doctor` again.

If ChatGPT reports that an `AppsSDKAppVersion` object exceeds the CosmosDB 2 MB
limit, the tunnel has already completed discovery and schema validation. Run
the MCP server tests before retrying; they measure the complete registered tool
catalog and prevent capacity-rich battle result schemas from expanding the app
version beyond that storage limit:

```sh
pnpm --filter @dnd/mcp test
```

## Install and evaluate the plugin package

After the MCP connection works, install the Skill-only package from this
repository's local marketplace. The manifest intentionally has no
`mcpServers` entry: a checkout-relative `pnpm` command cannot survive an
installed plugin's cache location. The MCP connection and installed Skill are
therefore enabled together in the conversation but evaluated as distinct
evidence.

From the repository root, validate the package and Skill without adding Python
dependencies to the workspace. These commands require `uv` and the built-in
plugin-creator and skill-creator packages. Override the two task-specific root
variables when Codex is installed somewhere other than the shown default:

```sh
plugin_creator_root=/home/node/.codex/skills/.system/plugin-creator
skill_creator_root=/home/node/.codex/skills/.system/skill-creator

uv run --with pyyaml python "$plugin_creator_root/scripts/validate_plugin.py" \
  plugins/dnd-srd-oracle
uv run --with pyyaml python "$skill_creator_root/scripts/quick_validate.py" \
  plugins/dnd-srd-oracle/skills/dnd-srd-oracle
```

Register the repository marketplace and install the package. Use a stable
checkout path that will remain present while the plugin is installed. A linked
worktree is valid for an active development run, but removing that worktree
leaves the globally configured marketplace path stale:

```sh
repository_root="$(git rev-parse --show-toplevel)"
marketplace_file="$repository_root/.agents/plugins/marketplace.json"
plugin_creator_root=/home/node/.codex/skills/.system/plugin-creator

codex plugin marketplace add "$repository_root"
marketplace_name="$(
  python3 "$plugin_creator_root/scripts/read_marketplace_name.py" \
    --marketplace-path "$marketplace_file"
)"
codex plugin add "dnd-srd-oracle@$marketplace_name"
codex plugin list
```

`codex plugin list` confirms only the local Codex cache/config state. It is not
installed ChatGPT evidence. The install command copies the local package into
the plugin cache; it does not load later source edits automatically. After
changing the package, update its cachebuster and reinstall it from this
non-default marketplace:

```sh
repository_root="$(git rev-parse --show-toplevel)"
marketplace_file="$repository_root/.agents/plugins/marketplace.json"
plugin_creator_root=/home/node/.codex/skills/.system/plugin-creator

python3 "$plugin_creator_root/scripts/update_plugin_cachebuster.py" \
  "$repository_root/plugins/dnd-srd-oracle"
marketplace_name="$(
  python3 "$plugin_creator_root/scripts/read_marketplace_name.py" \
    --marketplace-path "$marketplace_file"
)"
codex plugin add "dnd-srd-oracle@$marketplace_name"
```

If the registered checkout or worktree must be removed, unregister its global
entry first with `codex plugin marketplace remove dnd-srd-play`. Register and
install again from the replacement checkout before opening a new conversation.

Restart or refresh the ChatGPT desktop app, open the Plugins Directory, select
**5.5e SRD Oracle Development**, and confirm that **5.5e SRD Oracle** is installed and
enabled. Keep the separately created developer-mode MCP connection enabled and
start a new conversation. Run the direct, natural, follow-up, negative, and
authoring-boundary prompts in the evaluation inventory. For a combined
workflow, retain the Play Session handle, use only returned Creation Hole
options and Battle Acts/Holes, stop at meaningful choices, and record the
final Character Session list.

Use the `completeWorkflow` prompts from the
[canonical evaluation inventory](evals/evaluation-inventory.json).

Record those observations in
[`evals/installed-chatgpt-evidence.json`](evals/installed-chatgpt-evidence.json)
only after an authorized installation and conversation run. A `pending` or
`blocked` case is intentional when no authorized ChatGPT account or workspace
offers that surface; automated local MCP tests, static Skill-forward tests, and
Responses API tool-selection observations must not be promoted to installed
evidence.

Skill activation requires an account that can install a Skill. On an account
whose Skills surface is empty and gated to ChatGPT Work, the five
`skillActivation` cases are recorded as `blocked` with that reason rather than
inferred from the MCP connection's behavior.

For an operator-to-repository handoff, provide the redacted case-level prompt,
observed Skill activation, visible tool calls and results, the final visible
response, and the observation time. A ChatGPT conversation UUID by itself is
not readable by repository automation and cannot establish those facts, and a
shared ChatGPT page redacts app tool names, arguments, and results.
