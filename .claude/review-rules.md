# Code Review Rules

Unresolved mechanical obligations from the audit remain below. Root requirements
are owned by `CLAUDE.md`; [source dispositions](../scripts/instruction-audit/review-rules-reconciliation.json)
record qualified scopes and open parents.

- Map changed reducer semantics to the owning obligation, QNT core and parity witness.
- Every `as T` needs a locally correct explanation of why a parser, guard,
  constructor or generic cannot replace it.
- Independent collection validation must accumulate issues; dependencies,
  ordered mutation and protocol ordering may stop early.
- Every declaration/export needs a current consumer unless future use was requested.
- No conditional-assignment `let`; the existing lint covers only its documented syntax.

## MCP Context Cost

For changed tool definitions, report before/after serialized input/output schema
bytes per tool and bytes for the full `tools/list` response.
