# D&D MCP

You make the choices; your assistant presents options and asks for missing
information. Begin with: “Create a level 1 fighter. Walk me through the available
choices.”

The stdio server keeps sessions only for its process lifetime. Restarting it
discards that local state; saved HTTP sessions require the separate hosted deployment.

See the executable `verifyBaselineVertical` [character-to-battle example](https://github.com/dearlordylord/5e-quint/blob/master/packages/mcp/test-support/mcp-acceptance-scenarios.ts),
[workflow and session contract](https://github.com/dearlordylord/5e-quint/blob/master/packages/mcp/README.md),
and [support scope](https://github.com/dearlordylord/5e-quint#readme).
[Persistent HTTP hosting](https://github.com/dearlordylord/5e-quint/blob/master/operations/public-mcp/README.md)
is a separate deployment. [Report an issue](https://github.com/dearlordylord/5e-quint/issues).
