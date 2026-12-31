# Topple changes the next Brutal Strike offer

Frozen source `09085f7634bb6fdbfc665fd31c05c8a16279a9f3` records one new fixture interaction set, two passing variants and zero added nesting depth. The recorded ARM execution used `2868eb45785020d6bc881e6d846384649e2bf008`; the last commit adds only its receipt. Shared Core and existing rule implementations are unchanged.

The first Lance hit applies Topple. At a supplied 10-foot distance, its Prone outcome cancels Reckless Attack Advantage on the second attack and removes the Brutal Strike offer. On a successful save, the player can forgo Advantage for Brutal Strike. Actual control application changes the next choice through a live source query.

Both first hits deal 8 damage, including Strength +4, and leave 22 of 30 HP. The failed-save branch ends Prone at 14 HP without Hamstring Blow. The successful-save branch ends standing at 8 HP with Speed reduced by 15 feet. Removing only the live Prone grant fails at the expected next question despite correct earlier damage and condition. [The raw lawful run](lawful/offload.log) preserves both variants, the causal control and restored source hashes. [Independent source review](independent-review.md) allows this bounded fixture.

[The original review blocked](original-block.md) the earlier setup because it omitted Strength from weapon damage. Its zero exit was not a lawful character result. The old raw evidence remains under `faulty-setup`; the corrected execution remains separate. This closes a test-setup defect, not a production bug.

The mean level weight is 90.42 for Attack 1, Topple imposing Prone 1, Reckless Attack 2, Extra Attack 5 and Brutal Strike 9. No upgrades or Wish are exercised. Extra Attack admission, remaining Brutal Strike availability, distance and save outcomes are supplied. This proves neither turn-resource bookkeeping nor restore, Runtime, Quint MBT, MCP, Surface or generic application authority. Do not add this set to incompatible pressure inventories.
