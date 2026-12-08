# npm distribution and releases

[SDK manifest](../../distribution/sdk/package.json) · [MCP manifest](../../distribution/mcp/package.json) · [Release notes](../../distribution/CHANGELOG.md)

Restricted authored content
remains governed by the [authoring policy](../../docs/mushroom-playbook/AUTHORING.md).

The authenticated operator releases from their host with `pnpm local-release`.
Agents test only with the explicit `pnpm local-release --dry-run` command.
[Release code](release.mjs) and its [fake-host tests](release.test.mjs) own checkout,
versioning, qualification, integrity, retry and publication behavior.
A build or dry run does not establish publication; the two registry writes are not atomic.

Container npm authentication is not a handoff prerequisite. The operator uses
host credentials.

[Opaque Oracle](../../packages/opaque-oracle/README.md) · [Hosted HTTP deployment](../../operations/public-mcp/README.md) · [Plugin publication](../../plugins/dnd-srd-oracle/publication/README.md)
