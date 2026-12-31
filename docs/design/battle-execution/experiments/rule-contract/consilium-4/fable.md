**Consilium 4 answer: option B, started at one moment only.**

Checked in code: `rule-kernel.ts`, `rule-words.ts`, `rule-reactions.ts`, `ordered-hit.ts` and its callers on the kernel-shield branch; `damage-apply.ts`, `battle-runtime-protocol.ts`, `interrupt-lifecycle.ts`, `spell-damage-to-several-creatures.ts` and `persistent-spatial-spell-procedures.ts` on the candidate at `1e9dc4d54c`. I read the two READMEs but not the design rationale, and ran nothing.

## 1. Choice

**B.** The real-Runtime kernel decides nothing that native code gets wrong. `rule-kernel.ts:36-49` is one pattern match with no order, no condition and no question. Every measured native error is about order or event identity, and tonight's repairs already take B's shape: `battle-reducer/spell-damage-to-several-creatures.ts` (188 lines) replaced copies in `spells-resolve-save-gates.ts` and `spells-resolve-attack-burst.ts`.

I would have chosen otherwise on this evidence:

- **A:** the Shield slice had needed a law of order or `holds` in real Runtime, or a second rule had cost only a file.
- **C:** the kernel's order laws had survived contact with Runtime. They did not; the only order code there is `ordered-hit.ts`, which is not the kernel.
- **D:** the nine wrong fights had nine causes.

## 2. Strongest argument against

B is a refactor of the largest files (`turn-boundary-lifecycle.ts` 8,714 lines, `attack-main.ts` 7,806) while 12 repair branches are in flight. D reaches the same shared procedures bug by bug, with red tests and no plan. Also, lawful order questions mostly end the same (scenes 17 and 28 end right), so players get more prompts for little.

## 3. Weak or misread evidence

- **"Shield's +5 runs from its rule file" overstates.** Only the number 5 and the who-pattern come from the file.
  - `rule-kernel.ts:46` hardcodes the duration owner and never reads `lasts`.
  - `rule-words.ts:20-23` admits one literal.
  - `rule-reactions.ts:75-82` hardcodes `spellArmorClassBonus`.
- **Quint and public play cannot tell the routes apart.** Two of four mutants stay green there, so "bridges stay green" proves non-interference only.
- **"56 of 649 lines" is not a subset result.** It is a different, trivial kernel.
- **Step 1 broke its own limit** (25 against 15) and went on.
- **"24 right" is soft.** The driver's author judged it, with eight kinds of accepted difference, and neither Quint nor MCP ran.
- **"Most are one moment with two things" rests on four scenes** (16, 17, 27, 28). Scenes 9 and 31 are not order at all, and 10 and 12 are a refused act mid-hit.
- **Items 4 and 5 show no saving against native readers.** That is a negative result reported as coverage.

## 4. First slice

**Moment:** the damage of one event on several creatures, including what each owes afterwards (Concentration saves, shared damage). It is level 1 (Burning Hands with Bless) and already half-built.

**Files:**

- `battle-reducer/spell-damage-to-several-creatures.ts`, which today has two importers.
- `damage-apply.ts:1014` (`damageLifecycleConcentrationSavingThrowHoles`, called from 12 non-test files) and `:2477-2509`.
- `spells-resolve-save-gates.ts`.

The owner asks the person whose turn it is for the order only when two or more consequences can change each other. It reuses the `order` shape and `isOrderedHitItemOrder` from `ordered-hit.ts:24-52`. It also mints the event's identity.

**Judges:**

- Frozen scenes 5, 27 and 28 leave `test.fails`, and the other 24 stay unchanged with no new `ACCEPTED` row.
- A Quint bridge that is red on `1e9dc4d54c`.
- One MCP game.
- Mutants: reversed order, and a save computed on the pre-damage state.
- An edit prediction committed first.

**Failure:**

- The owner becomes a thirteenth caller instead of reducing the twelve.
- Any of the 24 changes.
- Real edits exceed 1.5 times the prediction.
- An order question appears where no outcome can differ.

**Do not touch:** `attack-main.ts`, `turn-boundary-lifecycle.ts`, the hit window, `lab1349-paid-owner/`, Surface, or scenes 23-25 (open reading).

The second slice is the end of a turn (`persistent-spatial-spell-procedures.ts:3274`, scenes 16 and 17), and only if the first passes.

## 5. Existing kernel, contract and prototypes

- **Keep as record, unmerged:** the kernel, kernel-shield, opaque-host, from-surface and third-author. Kernel-shield changes 333 native lines for an effect native already has.
- **Reuse:**
  - `ordered-hit.ts`.
  - The frozen-fights driver and expectations, as the standing judge.
  - The finding that Runtime forgets which rule a procedure came from (`spellCombiningKey` is absent on most procedures), recorded as a constraint.
- **Delete from the plan:** Uncanny Dodge from data, the Surface compiler tail, and the vocabulary and author experiments.

## 6. The one-question-id fault

It is the same fault as the decision, but two repairs.

- **Concentration, inside slice 1:** the id is `battle:concentration:saving-throw:<combatantId>` with `damageOccurrence: { kind: "untrackedDamage" }` (`damage-apply.ts:2490, 2506-2509`). The moment has no identity, so the damage-event owner must mint it.
- **Interrupt decision, separate and now:** the id is a constant (`battle-runtime-protocol.ts:157`, compared at `interrupt-lifecycle.ts:337`). Give it its own branch with a red test from `declined-then-sibling-attack`, and derive the id from the window.

I found no revision guard in `battle-runtime-transaction.ts`, and I did not check MCP.
