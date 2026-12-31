## 1. Choose B. Keep native rules and extract the laws of order.

**The strongest evidence is the partial repair of fights 27 and 28.** Runtime now resolves each Concentration save against the world the preceding save left behind. But the order in which the table lists the targets silently decides whether Bless contributes a die. The missing responsibility is identifiable, shared and consequential. Give it one owner.

That advances BEDR directly. A procedure can express game order without knowing how Runtime suspends or restores it. Publishing another rule from data would leave this fault untouched.

I would choose C if the existing kernel demonstrably resolved this moment and a second, different moment through the same unchanged ordering machinery, with less duplicated responsibility than two native procedures.

## 2. The strongest argument against B

Separate procedures could reproduce the present fragmentation at a higher level. Damage, attack and turn-end procedures might each learn to collect simultaneous effects, distinguish compulsory precedence from genuine choice, and reconsider eligibility after an answer.

The kernel already has evidence for those distinctions (`kernel/README.md:73–95`). Discarding that work prematurely risks rebuilding it three times. Compare the first two extractions explicitly for a shared law.

## 3. What the evidence establishes

- Shield tested matching and carrying an effect into subsequent native play. It exercised **zero ordering laws**. Its success provides little evidence for or against an ordering kernel (`kernel-shield/README.md:87–95`).
- The 333 changed lines include relocation and indentation. The stronger negative evidence is the native profile requirement and eight additional responsibilities predicted for Uncanny Dodge (`:54,80,129–140`).
- The opaque host's 92 Units are estimated coverage. Only ten published Units were played, plus one probe. Native readers and compiler pieces count different things (`opaque-host/README.md:92–123`).
- The frozen fights expose concrete failures, without establishing their prevalence. Three disagreements remain open readings. The driver supplies save outcomes and has no independent Quint or MCP confirmation (`frozen-fights/README.md:82–92,174–180`).

## 4. First slice — simultaneous Concentration saves from one damage event

Start with level-one Burning Hands and Bless. Preserve Fireball fights 27 and 28 as independent acceptance examples.

Build on the area-damage repair in `battle-reducer/spells-resolve-save-gates.ts`. Extract a named shared procedure for resolving simultaneous Concentration saves, alongside `ordered-hit.ts`. Inspect `damage-apply.ts` for the existing save calculation and eligibility. Keep damage application native.

The procedure should:

1. Collect saves owed from the same damage event.
2. Ask the turn's owner for the order when at least two are due, following `rules-glossary.md:1297`.
3. Resolve each against the current world, including whether Bless still applies.

Use `native-frozen-fights.test.ts` and its test support, an independently authored Quint model against production TypeScript, and both public MCP surfaces. Exercise both chosen orders under both target-list permutations, zero and one save, invalid answers, correction, and fresh-process restoration at every question.

**Failure** includes a missing order choice, a surplus question, stale Bless dice, repeated damage or payment, a regression among the 24 correct fights, or judges that survive deliberately restoring list order or stale reads.

Leave attack windows, Hellish Rebuke precedence, Surface, spell identities, the transaction owner and execution-engine migration untouched. No second pending question or recovery logic in the procedure.

## 5. Disposition of the experiments

Keep the contract, kernel, Shield and opaque-host prototypes as research records. Reuse the frozen expectations, mutation controls, distinction between precedence and choice, and the generator pattern in `ordered-hit.ts:34–53`.

Remove **Uncanny Dodge by adding only data** from the active plan (`consilium-3/README.md:17`). Suspend compiler expansion. Reconsider shared ordering machinery after the turn-end extraction, fights 16 and 17.

## 6. Question identity is a separate, immediate repair

Runtime must bind answers to the particular occurrence and branch, preserving identity across restoration. Test both stolen answers in `declined-then-sibling-attack`, including rejection followed by successful correction. Check MCP independently. The fault exists under every option (`frozen-fights/README.md:53–62`, BEDR `README.md:244–246`).

This recommendation uses the supplied excerpts alone. The architecture, context map and contributing guide were unavailable for verification.
