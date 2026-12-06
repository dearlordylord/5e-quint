# npm distribution and releases

[SDK manifest](../../distribution/sdk/package.json) · [MCP manifest](../../distribution/mcp/package.json) · [Release notes](../../distribution/CHANGELOG.md)

Use `pnpm check:distribution` for package changes and `pnpm build:distribution`
for build-only output. Keep the existing acceptance gates and four-axis review;
run `pnpm quality:milestone` on the stable integration candidate. Public commands
own their verification locks.

Record consumer-visible changes in the release notes. Prepare matching versions
and notes explicitly for a minor or major release. Restricted authored content
remains governed by the [authoring policy](../../docs/mushroom-playbook/AUTHORING.md).

The authenticated operator releases from their host with `pnpm local-release`.
Agents test only with the explicit `pnpm local-release --dry-run` command.
[Release code](release.mjs) and its [fake-host tests](release.test.mjs) own checkout,
versioning, qualification, integrity, retry and publication behavior.
A build or dry run does not establish publication. Report partial publication
accurately; the two registry writes are not atomic.

## Shared host/container checkouts

Do not run the host release install concurrently with builds on another platform
sharing its checkout. Agents use an isolated checkout with platform-local
dependencies; do not reinstall in the shared tree or symlink host `node_modules`.
Container npm authentication is not a handoff prerequisite. The operator uses
host credentials.

[Opaque Oracle](../../packages/opaque-oracle/README.md) · [Hosted HTTP deployment](../../operations/public-mcp/README.md) · [Plugin publication](../../plugins/dnd-srd-oracle/publication/README.md)
