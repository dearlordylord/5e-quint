# D&D 5e Rules SDK

[![Glama score](https://glama.ai/mcp/servers/dearlordylord/5e-quint/badges/score.svg)](https://glama.ai/mcp/servers/dearlordylord/5e-quint)

An executable, formally specified implementation of D&D 5e SRD 5.2.1 rules
for character creation, progression, character sheets, and combat.

Supports every SRD class and its abilities through
[level 10](plans/unit-profile-coverage/level1-10-full-support.json), within the
documented runtime and table-adjudication boundaries.

The [shipped SRD catalog](plans/unit-profile-coverage/README.md#collection-boundaries)
contains only SRD 5.2.1 content. Closed-license content is not included; the
architecture separates authored content from reusable rule procedures so that
separately supplied closed-license content can build on the same foundation.
The current public catalog builders accept SRD collections; additional mechanics
must pass the owning runtime's admission boundary or receive new procedure
support. See [content architecture](ARCHITECTURE.md#content-scope-and-licensing).

## How it works

Rules have formal models in [Quint](https://quint.sh/) and are executed by
[TypeScript reducers](ARCHITECTURE.md).

The engine tells your application what it needs next: character choices,
available Battle Acts, or a missing input such as a target or roll result.
When a rule depends on a player choice or table observation, the runtime returns
a question to fill. Answering one question can reveal the next.

The core runtime does not roll dice or infer battlefield geometry. Callers provide
those facts as witnesses through the API.

A required input is a **Hole**; its answer is a **Fill**. In Battle, callers
discover **Acts**, select one, and answer the questions needed to resolve it.
See the [creation workflow](packages/character-creation-runtime/README.md#runtime-flow)
and [Battle protocol](packages/battle-runtime/README.md#runtime-protocol).

## Use it

Use the SDK as the rules engine for a game, a character builder, or tools for
running encounters. Your application supplies player decisions and table facts;
the runtime applies supported mechanics and returns the next state and inputs.
Work toward implementations in other languages is in progress through the
[conformance tooling](packages/opaque-oracle/README.md), with language-neutral contracts,
formal models, and conformance tools. Availability in arbitrary languages is a
goal, not a shipped SDK promise.

The [MCP server](packages/mcp/README.md) exposes these workflows to an agent,
including Play Sessions that can recover across HTTP server restarts.

The executable [baseline acceptance scenario](packages/mcp/test-support/mcp-acceptance-scenarios.ts) exercises the tool-level workflow.

The agent discovers Acts and answers the runtime's questions through tools;
the particular choices and outcomes depend on the battle state. See
[MCP usage](packages/mcp/README.md#play-through-an-agent) for the tool-level flow.
For a browser view, run the [character creation UI and battle visualizer](packages/app/README.md#run-locally).

## npm packages

The SDK and stdio MCP distribution targets are `@dearlordylord/dnd-sdk` and
`@dearlordylord/dnd-mcp`. See [distribution and release instructions](scripts/distribution/README.md)
for package builds, verification, publication, and registry-status checks;
[release notes](distribution/CHANGELOG.md) identify unreleased changes.
Consumer instructions: [SDK](distribution/sdk/README.md) and [MCP](distribution/mcp/README.md).

## SDK example

See the executable [packed SDK consumer](scripts/distribution/consumer.ts.txt),
validated by `pnpm check:distribution`.

## Inspect the content

Inspect authored [Dhall](packages/surface/content/ice_knife.dhall) and
[compiled JSON](packages/surface/content/ice_knife.json). The
[interpreter](packages/surface/src/interpreter/mermaid.ts) renders dependency traces.

Another authored record can reuse implemented mechanical procedures without a
handler keyed to its name. New procedure shapes need runtime support. The
[Surface authoring guide](packages/surface/README.md#authoring-format-dhall--json)
shows how to compile, validate, and generate a full review trace;
[architecture](ARCHITECTURE.md#authored-content) explains the content boundary.

## Explore

| Build or inspect                               | Start here                                                            |
| ---------------------------------------------- | --------------------------------------------------------------------- |
| Character creation and progression             | [Creation runtime](packages/character-creation-runtime/README.md)     |
| Persistent character state and rests           | [Character Sheet runtime](packages/character-sheet-runtime/README.md) |
| Battle Acts, fills, and interrupts             | [Battle runtime](packages/battle-runtime/README.md)                   |
| Tool-driven play with recoverable sessions     | [MCP](packages/mcp/README.md)                                         |
| Character creation UI and battle visualization | [Website](packages/app/README.md)                                     |
| Package ownership and verification design      | [Architecture](ARCHITECTURE.md)                                       |

## License

Code is licensed under [Apache 2.0](LICENSE). SRD 5.2.1 content is available
under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); see
[NOTICE](NOTICE) for repository attribution and the
[working Markdown corpus attribution](.references/srd-5.2.1/attribution.md) for its SRD
attribution, Downfallx conversion credit, and source provenance.
