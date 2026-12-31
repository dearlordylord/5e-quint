# Second Wind / Tactical Shift interrupted by a readied Ray

Baseline eb4762dec7a7fd080ea627dcbeaf7f43aef90bd5. Written before the test.

## Rule evidence

- SRD classes.md:4674–4678,4794–4800. Fighter level 5 has three Second Wind uses. Activating it uses a Bonus Action and regains 1d10 + Fighter level HP. A roll of 3 restores 8 HP.
- SRD classes.md:4830–4832. Alongside that activation, Tactical Shift permits moving up to half Speed without provoking Opportunity Attacks. Speed 30 gives 15 feet of special movement. The SRD does not expressly order movement and healing. Use Runtime's already available moveFirst choice as the admitted branch. The independent result concerns that choice, without claiming it decides the timing of every simultaneous effect.
- SRD spells.md:5136–5145 and rules-glossary.md:723–725. A real level 2 Spike Growth area is Difficult Terrain. Five feet of travel costs 10 feet and deals 2d4 Piercing. The table supplies observed travel inside the area; use [2,2] for 4. The movement is from the Tactical Shift allowance.
- SRD rules-glossary.md:1199–1208. Use a perceivable trigger, the Fighter suffering visible injury from the spikes, and take the prepared Reaction after the damage. The Wizard readied and held the Ray on an earlier turn, maintains Concentration through its release, and spends a Reaction. The Ray cantrip uses no slot.
- SRD spells.md:4501–4512. At Wizard level 1, a hit from the Ray deals 1d8 Cold and reduces the target's Speed by 10 until the start of the Wizard's next turn.
- SRD playing-the-game.md:1142–1148 and rules-glossary.md:889–891. Subtract damage from current HP and apply healing to current HP, up to the HP maximum. These are separate effects and the Fighter stays above 0 HP throughout.

## Independent predicted observations

1. Wizard (initiative 15) Ready, Druid (20) real Spike Growth, Fighter (10) Second Wind. Setup from offered acts proceeds Druid cast → End Turn → Wizard Ready → End Turn → Fighter. The Fighter starts at 22/40 HP, Speed 30, 3 Second Wind uses.
2. Choose the offered moveFirst. Before accepting the Spike damage roll, the damage has not applied. Five feet charges 10 feet of the 15-foot special movement budget, zero regular movement spent.
3. Once the 2d4 roll is accepted, the Fighter has 18 HP before healing. An afterDamage opportunity belongs to the Fighter's interrupted action and offers the Wizard's actual readied Ray. The damage result is Druid → Fighter, amount 4, HP loss 4, with no Hit.
4. Choose the actual Core readied release via the registered dependency. Answer the offered spatial/target questions. Retain and restore at its attack roll with the same configured dependency. A semantically wrong roll leaves the same Ray pending with Fighter HP 18. The corrected roll on the returned transaction is a legal ordinary hit. The Wizard spends one Reaction; Druid Concentration remains.
5. Accept 1d8 [3]. The Fighter takes 3 cold damage and gets Slow. The unfinished movement-first action heals from 15 to 23 HP and keeps Speed 20. No healing gives 15, healing from the pre-Ray state gives 26 and loses some or all Ray changes, and two heals give 31.
6. One movement outcome (cost 10), zero normal movement spent, one Bonus Action spent, uses 3→2. A normal Move remains available. An actual End Turn moves initiative from Fighter to Druid and retains Ray Slow.
7. The earliest mismatch terminates the executable scenario. Start with a single moving recipient. This evidence will not decide how to order damage when multiple creatures move together.

Based on the separate native Move result, the predicted baseline mismatch is a settled Second Wind with HP 26 instead of HP 18 and an offered Ray.

Additional pre-run cross-check: SRD rules-glossary.md:1295–1297 assigns ordering of simultaneous effects on a turn to the person taking that turn. This supports exercising the already offered moveFirst. The Ready trigger is observable injury at the end of the Spike damage, so rules-glossary.md:1206 places the readied release before the later heal on that chosen order.
