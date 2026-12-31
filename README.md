# D&D 5e Rules SDK

The SDK runs SRD 5.2.1 character creation, progression, Character Sheet operations,
and battles within the linked support matrix. Callers supply player decisions,
roll results, and Table facts through discovered choices and inputs.

[Architecture](ARCHITECTURE.md) · [Context map](CONTEXT-MAP.md) · [Checked level support](plans/unit-profile-coverage/level1-10-full-support.json)

## Use it

[SDK consumer](scripts/distribution/consumer.ts.txt) · [MCP acceptance scenario](packages/mcp/test-support/mcp-acceptance-scenarios.ts) · [MCP](packages/mcp/README.md) · [Browser app](packages/app/README.md)

[SDK distribution](distribution/sdk/README.md) · [MCP distribution](distribution/mcp/README.md) · [Release workflow](scripts/distribution/README.md) · [Release notes](distribution/CHANGELOG.md)

## Contribute

Start with the [task routes](CONTEXT-MAP.md), [contributor requirements](CONTRIBUTING.md)
and [focused verification](docs/agents/verification.md).

## Explore

[Creation](packages/character-creation-runtime/README.md) · [Character Sheet](packages/character-sheet-runtime/README.md) · [Battle](packages/battle-runtime/README.md) · [Cross-language conformance](packages/opaque-oracle/README.md)

[Authored record](packages/surface/content/ice_knife.dhall) · [Compiled record](packages/surface/content/ice_knife.json) · [Trace renderer](packages/surface/src/interpreter/mermaid.ts) · [Surface](packages/surface/README.md)

## License

Code is licensed under [Apache 2.0](LICENSE). SRD 5.2.1 content,
with one sentence completed from SRD 5.1, is available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); see
[NOTICE](NOTICE) for repository attribution and the
[working Markdown corpus attribution](.references/srd-5.2.1/attribution.md) for its SRD
attribution, Downfallx conversion credit, and source provenance.
