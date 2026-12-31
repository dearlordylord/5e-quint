# Consilium question 4: does the rule kernel go on, and what is built next?

READ ONLY. Do not edit files, run heavy commands or use git write commands. You answer alone; others get the same question.

## Where the project stands (BEDR, issue #1349)

Goal: Core procedures resolve D&D 5.2.1 rules in game order without knowing about saving, restarts or how play pauses; the right questions, lawful options, single consequences and costs survive a Reaction, a wrong answer and a restart; readiness is proven by independent Quint model-based tests against production TypeScript and by play over MCP. Production is native Battle Runtime and stays so until a cutover is proven. New behaviour is prioritised by the level at which players meet it, low levels first. Old saves never matter.

## Evidence since question 3 (all unreviewed except where said)

1. rule-contract/kernel: a stateless kernel (649 lines) passes 37 of 37 law scenes against a pretended host with 13 operations; 25 by a stricter count, over the limit of 15. The pretended host knew distances and had a list of rules in force.
2. rule-contract/kernel-shield, REAL Battle Runtime, one pinned implementation (readied Ray of Frost): Shield's +5 runs from its rule file; older Quint bridges and public games stay green. 56 of the kernel's 649 lines were needed. No law of order, no condition was used, because Runtime opens one window for all. "No damage from Magic Missile" could not be carried. 333 lines of existing Runtime code changed (217 predicted). A file without a native profile couldn't be cast at all. Uncanny Dodge needs eight kinds of edit beyond a file, among them an identity of class features, which changes the save.
3. rule-contract/third-author: of 12 randomly drawn Units an outside author could write 1 whole; 31 new words needed.
4. rule-contract/from-surface: 19 of 31 rules compile from their published Surface record. Half of 231 battle Units (levels 1-5) need 112 further compiler pieces, all 576; 443 serve one Unit. Native readers have the same tail (135 readers, 120 for one Unit).
5. rule-contract/opaque-host: Core reads only laws, the host gets effects unread, declaring five kinds of fact. 5 of 6 drawn Units needed no new law. It reaches 92 of 231 Units (40 %). No saving against native readers is visible.
6. counterexamples/frozen-fights: 36 fights worked out by hand from the SRD and played on the REAL native Runtime: 24 right, 12 wrong. Three of the 12 test an order that the SRD leaves open. The other nine have six causes; most are one moment that holds two things which somebody must order (two Concentration saves from one roll, two effects at a turn's end, push before damage), or a change outside a hit that must act before the hit ends. Also: two attacks of one turn ask questions with the same id, so an old answer fits the next question.
7. Tonight about 25 native errors at levels 1-5 were found and 12 repair branches made, each with red tests first, a Quint bridge that is red on the unfixed Runtime, and mutants. Typical repair: one shared procedure replaces several copies (damage of one roll to several creatures; damage for each 5 feet of a walk that can pause; one gate for casting refusals).

## Options (you may reject all and state another)

A. Go on as planned: Uncanny Dodge from data beside Shield; then measure.
B. Stop rules from data. Keep native rules. Extract from native Runtime the laws of order as named procedures that own one moment each (a hit, the damage of one event, the end of a turn, the start of a casting), each proven by the frozen fights, Quint and public play. Rules from data may come back later on top of them.
C. Keep the kernel, but point it at what native code gets wrong: let it own the order at one real moment (for example the end of a turn, or one damage event on several creatures) while effects stay native.
D. Stop architecture work; only repair native errors.

## Answer (at most 700 words)

1. Which option, and the one strongest reason. Say what evidence would have made you choose otherwise.
2. The strongest argument AGAINST your choice.
3. What in the evidence is weak or misread.
4. The first slice: exact moment, files, judges, what counts as failure, and what must not be touched.
5. What happens to the existing kernel, contract and prototypes: keep as record, reuse which part, delete which branch from the plan.
6. The one-question-id fault (6): is it part of this decision or a separate repair?
   Name files and lines where you can.
