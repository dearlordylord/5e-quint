# @dnd/character-creation-runtime

[Public API](src/index.ts) · [Consumer protocol](src/consumer-protocol.ts) · [Types](src/types.ts)

Discover the current frontier, then submit a batch against that revision. All
fills in a batch refer to the same pre-mutation frontier. They can open new holes
for the next batch; a rejected batch leaves the draft unchanged. This keeps a
batch atomic instead of letting later fills depend on partial acceptance.
