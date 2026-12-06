# Code Review Rules

Unresolved audit requirements remain below. [Source dispositions](../scripts/instruction-audit/review-rules-reconciliation.json)
record executable owners and open engineering limits.

- Map changed reducer semantics to the owning obligation, QNT core and parity witness.
- Every `as T` needs a locally correct explanation of why a parser, guard,
  constructor or generic cannot replace it.
- Every declaration/export needs a current consumer unless future use was requested.
