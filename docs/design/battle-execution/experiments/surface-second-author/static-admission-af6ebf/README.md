# Can one installation check SRD and collection Units together?

Within the tested graph, yes. A collection-owned Reef Rogue, its Edge and its Follow-up install beside the SRD in one index only after a mechanics owner recognizes each root. The code is a prototype on `claude/1349-mushroom-static-admission`, `af6ebf5b88`, and is not merged into the Core branch.

| Input                                                              | Result                                               |
| ------------------------------------------------------------------ | ---------------------------------------------------- |
| Reef class with its granted Edge                                   | Installed; the class grants Edge and Follow-up       |
| Follow-up pointed at an eligible Edge clone the class never grants | Installed; the clone is absent from the class grants |
| Edge with a shape the rider owner rejects                          | Whole installation refused, no catalog               |
| SRD Rogue refused by its canonical owner                           | Whole installation refused, no catalog               |
| Class grant pointing to a spell                                    | Whole installation refused, no catalog               |

## Runs

The first run on `c308de4647` executed none of these cases. The test sits in the root `scripts` folder, where `@dnd/*` package names do not resolve, so both its typecheck and Vitest stopped at imports. Every package check in that run passed: three typechecks, the selected Surface, Creation and Battle tests, complexity and circular dependencies. `af6ebf5b88` changes six import paths in the test and nothing else. Its strict typecheck and all five cases pass. [First run](first-c308/), [second run](af6ebf/).

## Independent review

[Gemini Neon](neon-review.md) says BLOCK. The coordinator compared its points with the source:

- **Stands.** The doc comment promises every independent issue at once, but a failed catalog build skips the collection owner's check.
- **Stands as a limit.** The only collection owner lives in the test. Dangling references inside other Unit families depend on whatever owner the caller supplies.
- **Stands as a test gap.** The five cases never omit the collection and never assert that provenance is absent. ID collisions are covered by the existing mixed-catalog tests, not by these five.
- **Does not stand for typed callers.** `mushroom: undefined` and an undecoded collection both violate the parameter type. Decoding is the caller's boundary.

It stays a prototype. Before a merge, fix the doc comment or the skipped check, and add the default-installation and provenance assertions.

This shows static installation only. It shows no earned Battle feature, no combat, no MCP play, and it adds no Core mechanic set.
