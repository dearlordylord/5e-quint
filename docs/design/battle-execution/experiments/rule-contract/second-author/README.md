# What can an author who never saw the Core not say?

Phase 1 log. The report replaces this page when all three phases are done.

## Questions the outside does not answer

Written down as they came up, from the two READMEs, `schema.ts` and the example JSON.

1. **Counterspell.** How do I say "a spell", any spell? A pattern takes `this_spell` or one name.
2. **Counterspell.** `before` changes the world while a proposal waits. Shield works because Armor Class is compared again. What does Core compare again for a proposed `spell_cast`? Is there any world in which it goes away?
3. **Counterspell.** Can someone who is neither caster nor target answer a proposed `spell_cast`?
4. **Counterspell.** Can Counterspell answer Counterspell? The prototype says a spell cast as a Reaction is not announced.
5. **Fireball.** What is the `target` of a spell that is aimed at a point?
6. **Fireball.** I write the same `dice` twice, for a failed and a successful save. Is that one roll? Only one branch runs, so it does no harm here. With two targets it would.
7. **Fire Shield.** How do I write "as you choose" between two things? Two `may` clauses don't exclude each other.
8. **Fire Shield.** `weapon` is `this_item` or `any`. Where is "melee"? Does `any` include a spell attack?
9. **Fire Shield.** Is the weapon's own damage part of a tie with my `after attack_hit`, and is it visible to me at all?
10. **Fire Shield.** What happens if the bearer casts it again? Warding Bond had to write that itself.
11. **Feather Fall.** Are falls outside the contract, or only not there yet? How would I tell from the schema?
12. **Nick.** Which rule gives the extra attack of the Light property? Is it a rule at all, or the table's action?
13. **Nick.** How does a rule offer something at a time the player picks, instead of in answer to an event?
14. **Nick, Savage Attacker, Relentless Endurance.** Where does a rule remember that it was used this turn or since a Long Rest?
15. **Great Weapon Fighting.** `change` concerns damage _taken by the bearer_. How does an attacker change their own damage?
16. **Savage Attacker.** If I hold both feats, who decides whether 1s become 3s before I pick a roll?
17. **Bless with Bane.** Who rolls the two dice, and is anyone asked about their order?
18. **Bless.** Does a Death Saving Throw count as `saving_throw`?
19. **Sanctuary.** What happens before the attack roll? The first event of an attack is `attack_hit`.
20. **Sanctuary.** `damage_dealt` with `dealer: me` ends the ward. Does the Warding Bond's share count as dealt? It has `nobody` as its dealer, so I assume not.
21. **Relentless Endurance.** Is `at_0_hit_points` in an `after damage_taken` true before or after a character falls Unconscious?
22. **Hellish Rebuke.** Can the bearer answer if the damage left them at 0 Hit Points? The text needs a Reaction, and an Unconscious creature has none. The rule does not say it. Does Core?
23. **Hellish Rebuke.** Who cancels the second attack of a dead attacker?
24. **All.** A refused feature without `spell` reports `Missing key at ["spell"]` and hides the real mistake. Which word was wrong?
