# Consilium question: what is the one contract between a rule author and the shared Core?

READ ONLY. Do not edit files, run heavy commands or tests, or use git write commands. You answer alone; other reviewers get the same question and you will not see their answers. Source: the current directory, a checkout that holds both prototypes.

## Goal of the project

BEDR (issue #1349): a D&D 5.2.1 rules Core in which an author states only the rule. The author never deals with saving, restarting, replay, how play pauses, the order in which rules were installed, or another author's rule. An outside author publishes rules as data through the "Surface" DSL (Dhall/JSON), so a contract that only TypeScript closures can satisfy is not enough in the end. Runtime owns accepted answers and may rebuild a pending step by replaying them. Production is native and stays so for now; no families are being migrated.

## Evidence

- 50 sets of level 1-5 mechanics ran on the present fixture Core (docs/design/battle-execution/experiments/ordered-hit/core.ts). 31 diverge from the SRD. Causes: no place for a rule between the d20 and its result, on a miss, or before Hit Points are lost; only damage is visible to other rules; order of consequences follows registration. See composition-series/{mastery-and-miss,healing-and-duration,movement-and-control}/README.md.
- Prototype A, experiments/attack-lifecycle/: at each of eight steps Core states a fact and every rule answers with a value (a query, so it cannot ask); Core then orders, asks and charges costs. All 17 mastery scenes pass; no registration dependence found.
- Prototype B, experiments/change-lifecycle/: a rule is something a creature has until it is over; the author writes gives, ends, reduces, instead, after/watching, over; consequences are small procedures. All 17 healing sets and the movement rows pass; no registration dependence in 402 rearrangements. 1,080 lines.
- Known defects. A: no reaction that reduces a hit's damage (Uncanny Dodge, Deflect Attacks); Bless and Bane order fixed by Core; targeting (Sanctuary) and Nick live outside the contract; Core carries feat-specific flags. B: work whose source has ended is dropped (Warding Bond, Fire Shield, Holy Aura need the opposite); nothing before an event (Counterspell, Feather Fall, Shield); one target at a time; same-spell stacking; the instant-death check ignores Temporary Hit Points at 0. Both: rules are live closures, answers are matched by position, nothing was saved and restored.
- Both authors independently placed a Concentration save before a Reaction to the same damage.

## Answer

1. The one contract: state it in a short type sketch plus Shield, Uncanny Dodge, Hold Person, Warding Bond and Graze written in it, as an author would write them. Say what a rule may do at each point and what it may never do.
2. Which parts of A and B survive, which are dropped, and why. If neither should survive, say what replaces them.
3. How many concepts must an author know, and what stops the list of steps or events from growing with each new mechanic?
4. How do order, cost and "who decides" follow from the rule's own words and never from registration? What does Core do when the SRD leaves order to the player?
5. How does a pending question survive a save: what is data, what is replayed, and what identifies a question? Can the same rule be expressed as published data?
6. The cheapest decisive experiment, with the result that would prove your contract wrong. Name five mechanics that would break it first.
7. What should NOT be built now.
   Cite file:line for claims about the code; mark each as "read in code" or "inferred". Max 1100 words. One recommendation, not a survey.
