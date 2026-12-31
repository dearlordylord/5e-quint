# Modeling Assumptions

This index maps choices required where SRD 5.2.1 is silent, ambiguous, or leaves a model boundary open. Open the owning domain file under `docs/assumptions/` for each entry's full ruling and SRD basis.

**Admission rule:** Record only genuine SRD 5.2.1 gaps or model choices, keeping entries language-neutral (no `packages/` links and no hardcoded SRD line numbers). Leave pure RAW to `.references/srd-5.2.1/`, architectural tradeoffs to `ARCHITECTURE.md` / `docs/adr/`, and mark runtime restrictions under `**Implementation limit:**`.

## [Rolls, Hits, and Reactions](docs/assumptions/rolls-hits-and-reactions.md)

_Read when working on:_ D20 rerolls, added dice, saving throws, Magic/Legendary Resistance, Attack Outcome Points, hit order, Reactions, and Stat Block on-hit effects.

### D20 Tests, Rerolls, Added Dice, and Saving Throws

- [A55](docs/assumptions/rolls-hits-and-reactions.md#a55-different-reroll-sources-may-apply-sequentially-to-the-same-die): Different reroll sources may apply sequentially to the same die
- [A67](docs/assumptions/rolls-hits-and-reactions.md#a67-a-d20-minimum-applies-to-the-d20-that-stands): A d20 minimum applies to the d20 that stands
- [A68](docs/assumptions/rolls-hits-and-reactions.md#a68-dice-added-to-a-failed-d20-test-come-after-its-rerolls): Dice added to a failed D20 Test come after its rerolls
- [A69](docs/assumptions/rolls-hits-and-reactions.md#a69-a-bonus-to-a-death-saving-throw-counts-toward-10-after-the-d20s-1-or-20): A bonus to a Death Saving Throw counts toward 10 after the d20's 1 or 20
- [A70](docs/assumptions/rolls-hits-and-reactions.md#a70-a-die-added-to-a-missed-attack-roll-or-failed-ability-check-answers-the-result-as-it-stands): A die added to a missed attack roll or failed ability check answers the result as it stands
- [A75](docs/assumptions/rolls-hits-and-reactions.md#a75-careful-spells-automatic-success-overrides-a-conditions-automatic-failure): Careful Spell's automatic success overrides a condition's automatic failure
- [A78](docs/assumptions/rolls-hits-and-reactions.md#a78-a-feature-die-on-any-ability-check-or-saving-throw-is-asked-with-the-other-added-dice): A feature die on any ability check or saving throw is asked with the other added dice
- [A84](docs/assumptions/rolls-hits-and-reactions.md#a84-cutting-words-can-target-the-bards-own-successful-ability-check): Cutting Words can target the Bard's own successful ability check
- [A136](docs/assumptions/rolls-hits-and-reactions.md#a136-magic-resistance-reaches-the-saves-an-effect-a-rule-calls-magical-asks-for): Magic Resistance reaches the saves an effect a rule calls magical asks for
- [A141](docs/assumptions/rolls-hits-and-reactions.md#a141-a-creature-chooses-to-succeed-on-a-failed-saving-throw-after-every-other-decision-on-it): A creature chooses to succeed on a failed saving throw after every other decision on it
- [A153](docs/assumptions/rolls-hits-and-reactions.md#a153-greater-magic-resistance-decides-saves-against-magic-and-the-attack-rolls-of-spells): Greater Magic Resistance decides saves against magic and the attack rolls of spells
- [A164](docs/assumptions/rolls-hits-and-reactions.md#a164-sculpt-spells-counts-the-level-a-spell-is-cast-at-and-which-saves-offer-its-choice): Sculpt Spells counts the level a spell is cast at, and which saves offer its choice
- [A184](docs/assumptions/rolls-hits-and-reactions.md#a184-primal-knowledges-strength-check-is-answered-with-a-total-and-its-rerolls-keep-the-roll-mode-the-roll-shows): Primal Knowledge's Strength check is answered with a total, and its rerolls keep the roll mode the roll shows
- [A185](docs/assumptions/rolls-hits-and-reactions.md#a185-countercharm-is-offered-on-the-failed-save-itself-for-a-spells-first-save-and-rerolls-it-once): Countercharm is offered on the failed save itself, for a spell's first save, and rerolls it once

### Attack Outcome Points, Hit Order, and Reactions

- [A43](docs/assumptions/rolls-hits-and-reactions.md#a43-scalar-reductions-on-mixed-damage-are-allocated-proportionally): Scalar reductions on mixed damage are allocated proportionally
- [A44](docs/assumptions/rolls-hits-and-reactions.md#a44-stat-block-multiattack-dispatch-is-a-named-attack-continuation): Stat Block Multiattack dispatch is a named-attack continuation
- [A50](docs/assumptions/rolls-hits-and-reactions.md#a50-mixed-damage-frenzy-is-a-table-decision): Mixed-damage Frenzy is a Table Decision
- [A54](docs/assumptions/rolls-hits-and-reactions.md#a54-graze-fixes-outgoing-damage-vulnerability-doubles-damage-taken): Graze fixes outgoing damage; Vulnerability doubles damage taken
- [A86](docs/assumptions/rolls-hits-and-reactions.md#a86-mixed-damage-after-a-failed-deflect-attacks-redirect-save-is-a-table-decision): Mixed damage after a failed Deflect Attacks redirect save is a Table Decision
- [A87](docs/assumptions/rolls-hits-and-reactions.md#a87-superior-hunters-prey-checks-sight-and-distance-when-the-first-damage-triggers-it): Superior Hunter's Prey checks sight and distance when the first damage triggers it
- [A88](docs/assumptions/rolls-hits-and-reactions.md#a88-the-turns-creature-orders-the-uses-at-an-attacks-outcome-point-and-each-is-decided-when-its-turn-comes): The turn's creature orders the uses at an attack's Outcome Point, and each is decided when its turn comes
- [A89](docs/assumptions/rolls-hits-and-reactions.md#a89-punch-and-grab-out-of-reach-after-an-earlier-uses-move-is-spent-without-a-grapple): Punch and Grab out of reach after an earlier use's move is spent without a grapple
- [A90](docs/assumptions/rolls-hits-and-reactions.md#a90-a-reaction-to-a-step-of-a-hits-order-comes-right-after-that-step): A Reaction to a step of a hit's order comes right after that step
- [A102](docs/assumptions/rolls-hits-and-reactions.md#a102-holy-auras-blinding-save-happens-whatever-the-hits-damage-does-to-the-spell): Holy Aura's Blinding save happens whatever the hit's damage does to the spell
- [A112](docs/assumptions/rolls-hits-and-reactions.md#a112-fire-shields-damage-comes-once-the-attack-is-over-whatever-the-hit-did): Fire Shield's damage comes once the attack is over, whatever the hit did
- [A155](docs/assumptions/rolls-hits-and-reactions.md#a155-the-table-says-which-shots-wind-wall-deflects-and-a-deflected-shot-rolls-to-hit-and-misses): The table says which shots Wind Wall deflects, and a deflected shot rolls to hit and misses
- [A165](docs/assumptions/rolls-hits-and-reactions.md#a165-the-damage-type-of-an-empowered-strike-is-chosen-when-the-attack-is-declared): The damage type of an Empowered Strike is chosen when the attack is declared
- [A190](docs/assumptions/rolls-hits-and-reactions.md#a190-what-has-begun-goes-on-after-its-creature-drops-to-0-hit-points): What has begun goes on after its creature drops to 0 Hit Points
- [A199](docs/assumptions/rolls-hits-and-reactions.md#a199-a-giant-ancestry-benefit-after-a-hit-is-offered-while-a-use-is-left-and-spends-it-when-taken): A Giant Ancestry benefit after a hit is offered while a use is left, and spends it when taken
- [A200](docs/assumptions/rolls-hits-and-reactions.md#a200-fire-shields-damage-is-damage-from-the-shielded-creature): Fire Shield's damage is damage from the shielded creature
- [A201](docs/assumptions/rolls-hits-and-reactions.md#a201-stones-endurance-is-offered-once-an-attacks-damage-is-rolled-and-reduces-it-before-resistance): Stone's Endurance is offered once an attack's damage is rolled, and reduces it before Resistance
- [A202](docs/assumptions/rolls-hits-and-reactions.md#a202-cleaves-or-horde-breakers-attack-that-a-ward-makes-its-attacker-lose-is-spent): Cleave's or Horde Breaker's attack that a ward makes its attacker lose is spent
- [A224](docs/assumptions/rolls-hits-and-reactions.md#a224-storms-thunder-is-offered-once-a-creatures-damage-is-dealt-and-its-1d8-is-damage-from-the-goliath): Storm's Thunder is offered once a creature's damage is dealt, and its 1d8 is damage from the Goliath
- [A226](docs/assumptions/rolls-hits-and-reactions.md#a226-a-readied-attack-that-a-ward-stops-can-turn-to-another-creature-it-reaches): A readied attack that a ward stops can turn to another creature it reaches
- [A228](docs/assumptions/rolls-hits-and-reactions.md#a228-cleave-can-follow-the-one-melee-attack-of-a-reaction): Cleave can follow the one melee attack of a Reaction
- [A229](docs/assumptions/rolls-hits-and-reactions.md#a229-one-damage-takes-its-concentration-saves-in-the-order-of-the-damage): One damage takes its Concentration saves in the order of the damage
- [A230](docs/assumptions/rolls-hits-and-reactions.md#a230-concentration-lost-while-a-readied-spell-is-released-doesnt-start-again): Concentration lost while a readied spell is released doesn't start again

### Stat Block Attacks and On-Hit Effects

- [A110](docs/assumptions/rolls-hits-and-reactions.md#a110-the-table-says-how-far-an-attacker-moved-straight-at-its-target): The table says how far an attacker moved straight at its target
- [A113](docs/assumptions/rolls-hits-and-reactions.md#a113-a-stat-block-attack-whose-bonus-fits-several-abilities-uses-strength-in-melee-and-dexterity-at-range): A Stat Block attack whose bonus fits several abilities uses Strength in melee and Dexterity at range
- [A115](docs/assumptions/rolls-hits-and-reactions.md#a115-the-table-says-where-an-attacks-push-or-pull-leaves-its-target): The table says where an attack's push or pull leaves its target
- [A118](docs/assumptions/rolls-hits-and-reactions.md#a118-when-a-stat-block-attacks-hit-calls-for-a-saving-throw-and-who-is-an-elf): When a Stat Block attack's hit calls for a saving throw, and who is an elf
- [A120](docs/assumptions/rolls-hits-and-reactions.md#a120-when-a-hits-failed-saving-throw-has-degrees-and-what-petrified-keeps-off): When a hit's failed saving throw has degrees, and what Petrified keeps off
- [A122](docs/assumptions/rolls-hits-and-reactions.md#a122-a-hits-poisoned-that-the-target-saves-against-each-turn): A hit's Poisoned that the target saves against each turn
- [A128](docs/assumptions/rolls-hits-and-reactions.md#a128-what-a-stat-block-attacks-grapple-holds): What a Stat Block attack's grapple holds
- [A129](docs/assumptions/rolls-hits-and-reactions.md#a129-how-a-stat-block-attacks-condition-until-a-turn-works): How a Stat Block attack's condition until a turn works
- [A131](docs/assumptions/rolls-hits-and-reactions.md#a131-a-hits-poisoned-whose-saves-come-after-the-battle): A hit's Poisoned whose saves come after the battle
- [A137](docs/assumptions/rolls-hits-and-reactions.md#a137-each-hits-speed-decrease-applies): Each hit's Speed decrease applies
- [A145](docs/assumptions/rolls-hits-and-reactions.md#a145-when-the-attack-a-hit-grants-can-be-made): When the attack a hit grants can be made
- [A154](docs/assumptions/rolls-hits-and-reactions.md#a154-how-an-attached-monster-moves-comes-off-and-suffocates-its-target): How an attached monster moves, comes off and suffocates its target
- [A158](docs/assumptions/rolls-hits-and-reactions.md#a158-when-a-rug-smothers-its-target-and-what-a-grapple-against-teleporting-stops): When a rug smothers its target, and what a grapple against teleporting stops

## [Space, Sight, Movement, and Areas](docs/assumptions/space-sight-movement-and-areas.md)

_Read when working on:_ Observer sight, line of sight, light exposure, cover, movement/Prone/Jump, Freedom of Movement, Emanation auras, and persistent areas.

### Sight, Light, Cover, and Movement

- [A17](docs/assumptions/space-sight-movement-and-areas.md#a17-standing-from-prone-requires-a-nonzero-movement-expenditure): Standing from Prone requires a nonzero movement expenditure
- [A51](docs/assumptions/space-sight-movement-and-areas.md#a51-hypnotic-pattern-physical-shake-reachability-is-a-table-decision): Hypnotic Pattern physical shake reachability is a Table Decision
- [A59](docs/assumptions/space-sight-movement-and-areas.md#a59-a-chromatic-orb-leap-measures-cover-from-the-previous-target): A Chromatic Orb leap measures cover from the previous target
- [A61](docs/assumptions/space-sight-movement-and-areas.md#a61-a-prone-levitated-creature-cant-move-along-a-path): A Prone Levitated creature can't move along a path
- [A62](docs/assumptions/space-sight-movement-and-areas.md#a62-a-jump-spends-its-fixed-movement-whatever-its-path-crosses): A Jump spends its fixed movement whatever its path crosses
- [A66](docs/assumptions/space-sight-movement-and-areas.md#a66-cover-adds-after-an-ac-floor): Cover adds after an AC floor
- [A106](docs/assumptions/space-sight-movement-and-areas.md#a106-sight-is-one-decision-the-table-gives-the-geometry-it-turns-on): Sight is one decision; the table gives the geometry it turns on
- [A127](docs/assumptions/space-sight-movement-and-areas.md#a127-freedom-of-movement-stops-what-spells-do-to-speed-not-what-they-do-otherwise): Freedom of Movement stops what spells do to Speed, not what they do otherwise
- [A148](docs/assumptions/space-sight-movement-and-areas.md#a148-the-table-reports-whether-a-creature-is-in-the-light-its-trait-names): The table reports whether a creature is in the light its trait names
- [A160](docs/assumptions/space-sight-movement-and-areas.md#a160-a-hit-that-knocks-a-walking-creature-prone-stops-its-move): A hit that knocks a walking creature Prone stops its move
- [A196](docs/assumptions/space-sight-movement-and-areas.md#a196-cover-that-the-table-doesnt-name-for-an-attacker-is-none): Cover that the table doesn't name for an attacker is none
- [A194](docs/assumptions/space-sight-movement-and-areas.md#a194-the-movement-question-names-each-creature-that-could-make-an-opportunity-attack-and-the-table-names-the-reaches-the-walk-leaves): The movement question names each creature that could make an Opportunity Attack, and the table names the reaches the walk leaves
- [A203](docs/assumptions/space-sight-movement-and-areas.md#a203-levitates-self-movement-counts-all-vertical-travel-against-20-feet-per-turn): Levitate's self-movement counts all vertical travel against 20 feet per turn
- [A204](docs/assumptions/space-sight-movement-and-areas.md#a204-a-push-asks-whether-a-third-creatures-grapple-is-still-in-range-and-open-hand-techniques-push-counts-from-5-feet): A push asks whether a third creature's grapple is still in range, and Open Hand Technique's Push counts from 5 feet
- [A225](docs/assumptions/space-sight-movement-and-areas.md#a225-clouds-jaunt-is-a-magical-teleport-of-the-goliath-alone-and-a-use-is-spent-where-it-is-taken): Cloud's Jaunt is a magical teleport of the Goliath alone, and a use is spent where it is taken

### Auras, Emanations, and Persistent Areas

- [A97](docs/assumptions/space-sight-movement-and-areas.md#a97-a-creature-in-several-auras-of-protection-keeps-the-one-it-chose-until-it-chooses-again): A creature in several Auras of Protection keeps the one it chose until it chooses again
- [A98](docs/assumptions/space-sight-movement-and-areas.md#a98-an-auras-own-immunities-dont-decide-whether-the-aura-is-active): An aura's own Immunities don't decide whether the aura is active
- [A99](docs/assumptions/space-sight-movement-and-areas.md#a99-casting-spirit-guardians-doesnt-make-creatures-already-in-the-emanation-save): Casting Spirit Guardians doesn't make creatures already in the Emanation save
- [A100](docs/assumptions/space-sight-movement-and-areas.md#a100-spirit-guardians-halved-speed-doubles-what-each-foot-costs-a-member): Spirit Guardians' halved Speed doubles what each foot costs a member
- [A101](docs/assumptions/space-sight-movement-and-areas.md#a101-holy-auras-chosen-creatures-are-its-reported-members-and-only-other-attackers-have-disadvantage): Holy Aura's chosen creatures are its reported members, and only other attackers have Disadvantage
- [A107](docs/assumptions/space-sight-movement-and-areas.md#a107-castings-of-one-damage-area-spell-that-hold-a-creature-at-once-act-as-one): Castings of one damage-area spell that hold a creature at once act as one
- [A139](docs/assumptions/space-sight-movement-and-areas.md#a139-stinking-clouds-poisoned-condition-outlasts-the-cloud-until-the-turn-ends): Stinking Cloud's Poisoned condition outlasts the cloud until the turn ends
- [A142](docs/assumptions/space-sight-movement-and-areas.md#a142-black-tentacles-hurt-a-creature-before-they-hold-it-and-each-casting-holds-it-separately): Black Tentacles hurt a creature before they hold it, and each casting holds it separately
- [A146](docs/assumptions/space-sight-movement-and-areas.md#a146-guardian-of-faith-asks-for-one-save-on-a-turn-at-most-and-vanishes-by-the-damage-it-deals): Guardian of Faith asks for one save on a turn at most, and vanishes by the damage it deals
- [A147](docs/assumptions/space-sight-movement-and-areas.md#a147-an-area-that-saves-on-the-first-entry-on-a-turn-or-at-a-turns-start-saves-once-per-turn): An area that saves on the first entry on a turn or at a turn's start saves once per turn
- [A150](docs/assumptions/space-sight-movement-and-areas.md#a150-conjure-animals-pack-moves-30-feet-over-its-casters-turn-once-the-caster-has-moved): Conjure Animals' pack moves 30 feet over its caster's turn, once the caster has moved
- [A152](docs/assumptions/space-sight-movement-and-areas.md#a152-wall-of-fire-burns-a-creature-on-entering-the-wall-and-again-when-its-turn-ends-by-it): Wall of Fire burns a creature on entering the wall and again when its turn ends by it
- [A167](docs/assumptions/space-sight-movement-and-areas.md#a167-magic-circle-hampers-each-creature-of-its-types-and-in-reverse-only-those-it-holds): Magic Circle hampers each creature of its types, and in reverse only those it holds
- [A168](docs/assumptions/space-sight-movement-and-areas.md#a168-daylight-dispels-darkness-that-its-sunlight-reaches-and-the-table-says-when): Daylight dispels Darkness that its sunlight reaches, and the table says when
- [A210](docs/assumptions/space-sight-movement-and-areas.md#a210-the-table-says-who-is-entirely-inside-silence-for-its-casting-rule-too): The table says who is entirely inside Silence, for its casting rule too
- [A217](docs/assumptions/space-sight-movement-and-areas.md#a217-each-foot-through-plant-growths-plants-costs-4-feet-and-any-other-extra-feet-are-added): Each foot through Plant Growth's plants costs 4 feet, and any other extra feet are added
- [A219](docs/assumptions/space-sight-movement-and-areas.md#a219-faithful-hound-bites-whenever-an-enemy-is-near-and-the-table-answers-as-its-casters-turn-starts): Faithful Hound bites whenever an enemy is near, and the table answers as its caster's turn starts

## [Turns, Conditions, and Life](docs/assumptions/turns-conditions-and-life.md)

_Read when working on:_ Turn/round boundaries, battle end/handoff, compelled turns, Banishment, conditions, burning, wounds, Hydra heads, 0 HP, drains, Exhaustion, and revival.

### Turns, Time, Roster, and Battle Boundaries

- [A2](docs/assumptions/turns-conditions-and-life.md#a2-turn-completion-is-a-timing-boundary): Turn completion is a timing boundary
- [A4](docs/assumptions/turns-conditions-and-life.md#a4-a-round-is-the-models-smallest-elapsed-time-unit): A round is the model's smallest elapsed-time unit
- [A26](docs/assumptions/turns-conditions-and-life.md#a26-stable-recovery-timers-do-not-cross-the-battle-handoff-boundary): Stable recovery timers do not cross the battle handoff boundary
- [A27](docs/assumptions/turns-conditions-and-life.md#a27-active-wild-shape-does-not-cross-the-character-sheet-handoff-boundary): Active Wild Shape does not cross the character-sheet handoff boundary
- [A33](docs/assumptions/turns-conditions-and-life.md#a33-mid-combat-roster-and-initiative-changes-are-caller-decisions): Mid-combat roster and initiative changes are caller decisions
- [A73](docs/assumptions/turns-conditions-and-life.md#a73-a-dead-creatures-turn-passes-without-being-taken): A dead creature's turn passes without being taken
- [A183](docs/assumptions/turns-conditions-and-life.md#a183-the-table-can-end-a-battle-while-spells-and-features-still-last): The table can end a battle while spells and features still last
- [A187](docs/assumptions/turns-conditions-and-life.md#a187-a-character-rights-itself-when-it-leaves-a-battle-unless-a-condition-it-keeps-holds-it): A character rights itself when it leaves a battle, unless a condition it keeps holds it
- [A213](docs/assumptions/turns-conditions-and-life.md#a213-riding-the-steed-of-find-steed): Riding the steed of Find Steed
- [A214](docs/assumptions/turns-conditions-and-life.md#a214-the-bonus-actions-and-life-bond-of-the-steed-of-find-steed): The Bonus Actions and Life Bond of the steed of Find Steed
- [A215](docs/assumptions/turns-conditions-and-life.md#a215-a-summoned-creature-takes-its-turn-directly-after-its-casters): A summoned creature takes its turn directly after its caster's
- [A216](docs/assumptions/turns-conditions-and-life.md#a216-creatures-made-from-remains-wait-for-orders-and-dodge-until-they-get-them): Creatures made from remains wait for orders, and Dodge until they get them
- [A222](docs/assumptions/turns-conditions-and-life.md#a222-a-summoned-creature-whose-spell-lasts-disappears-the-moment-that-spell-ends): A summoned creature whose spell lasts disappears the moment that spell ends
- [A223](docs/assumptions/turns-conditions-and-life.md#a223-phantom-steeds-mount-rolls-its-own-initiative-and-fades-with-its-rider-on-it): Phantom Steed's mount rolls its own Initiative, and fades with its rider on it

### Compelled Turns, Restricted Actions, and Banishment

- [A52](docs/assumptions/turns-conditions-and-life.md#a52-commands-halt-prevents-dropping-prone): Command's Halt prevents Dropping Prone
- [A96](docs/assumptions/turns-conditions-and-life.md#a96-a-turned-creature-moves-as-far-as-the-table-rules-it-can-then-its-turn-ends): A turned creature moves as far as the table rules it can, then its turn ends
- [A116](docs/assumptions/turns-conditions-and-life.md#a116-fears-flight-comes-first-in-the-turn-takes-the-dash-only-with-somewhere-to-go-and-leaves-the-rest-of-the-turn): Fear's flight comes first in the turn, takes the Dash only with somewhere to go, and leaves the rest of the turn
- [A119](docs/assumptions/turns-conditions-and-life.md#a119-a-creature-in-banishments-demiplane-is-out-of-reach-but-keeps-its-turns-and-one-sent-to-another-plane-has-no-more-turns): A creature in Banishment's demiplane is out of reach but keeps its turns, and one sent to another plane has no more turns
- [A121](docs/assumptions/turns-conditions-and-life.md#a121-which-of-bestow-curses-curses-applies-and-what-its-forced-dodge-costs): Which of Bestow Curse's curses applies, and what its forced Dodge costs
- [A133](docs/assumptions/turns-conditions-and-life.md#a133-confusions-roll-tells-battle-what-the-turn-allows-and-the-table-picks-the-direction-and-the-random-creature): Confusion's roll tells Battle what the turn allows, and the table picks the direction and the random creature
- [A134](docs/assumptions/turns-conditions-and-life.md#a134-compulsions-directed-move-comes-before-the-creatures-other-movement-and-the-end-of-its-turn-and-only-a-creature-that-moved-repeats-the-save): Compulsion's directed move comes before the creature's other movement and the end of its turn, and only a creature that moved repeats the save
- [A166](docs/assumptions/turns-conditions-and-life.md#a166-what-a-creature-did-in-aura-of-courage-counts-once-abjure-foes-limits-it-again): What a creature did in Aura of Courage counts once Abjure Foes limits it again
- [A173](docs/assumptions/turns-conditions-and-life.md#a173-blink-rolls-last-at-the-end-of-each-of-ten-turns-and-its-caster-is-out-of-reach-until-its-next-turn-or-the-spells-end): Blink rolls last at the end of each of ten turns, and its caster is out of reach until its next turn or the spell's end
- [A181](docs/assumptions/turns-conditions-and-life.md#a181-a-creature-made-to-move-goes-as-far-as-the-table-says-it-can-or-stays-where-it-is): A creature made to move goes as far as the table says it can, or stays where it is

### Conditions, Hazards, Hit Points, Death, and Revival

- [A72](docs/assumptions/turns-conditions-and-life.md#a72-damage-that-temporary-hit-points-absorb-at-0-hit-points): Damage that Temporary Hit Points absorb at 0 Hit Points
- [A80](docs/assumptions/turns-conditions-and-life.md#a80-exhaustion-leaves-passive-perception-and-only-returning-to-life-changes-its-level-in-a-battle): Exhaustion leaves Passive Perception, and only returning to life changes its level in a battle
- [A82](docs/assumptions/turns-conditions-and-life.md#a82-each-stunning-strike-halves-a-creatures-speed): Each Stunning Strike halves a creature's Speed
- [A83](docs/assumptions/turns-conditions-and-life.md#a83-a-condition-a-creature-becomes-immune-to-is-suppressed-not-ended): A condition a creature becomes immune to is suppressed, not ended
- [A104](docs/assumptions/turns-conditions-and-life.md#a104-a-drain-counts-all-the-damage-taken-and-a-character-it-kills-keeps-it): A drain counts all the damage taken, and a character it kills keeps it
- [A108](docs/assumptions/turns-conditions-and-life.md#a108-maximized-healing-changes-only-the-dice-rolled-for-the-healing): Maximized healing changes only the dice rolled for the healing
- [A124](docs/assumptions/turns-conditions-and-life.md#a124-a-wound-that-loses-hit-points-each-turn): A wound that loses Hit Points each turn
- [A126](docs/assumptions/turns-conditions-and-life.md#a126-a-revivals-minute-is-ten-rounds-from-the-turn-the-creature-died-on): A revival's minute is ten rounds from the turn the creature died on
- [A144](docs/assumptions/turns-conditions-and-life.md#a144-what-burning-means-for-a-creature): What burning means for a creature
- [A157](docs/assumptions/turns-conditions-and-life.md#a157-a-hydras-heads): A Hydra's heads

## [Spells, Items, Weapons, and Classes](docs/assumptions/spells-items-weapons-and-classes.md)

_Read when working on:_ Weapons, hands, grip, swaps, ammo, Light/Nick, Combining Spell Effects, Metamagic, spell damage/targeting, magic items, potions, wands, Wild Shape, and class/species features.

### Weapons, Hands, Grip, Swaps, and Ammunition

- [A8](docs/assumptions/spells-items-weapons-and-classes.md#a8-light-property-extra-attack-uses-melee-weapons): Light-property extra attack uses melee weapons
- [A57](docs/assumptions/spells-items-weapons-and-classes.md#a57-a-thrown-weapon-is-not-held-with-two-hands-for-its-damage): A thrown weapon is not held with two hands for its damage
- [A58](docs/assumptions/spells-items-weapons-and-classes.md#a58-any-weapon-may-be-held-with-both-hands): Any weapon may be held with both hands
- [A60](docs/assumptions/spells-items-weapons-and-classes.md#a60-the-free-object-interaction-belongs-to-the-creatures-own-turn): The free object interaction belongs to the creature's own turn
- [A63](docs/assumptions/spells-items-weapons-and-classes.md#a63-a-weapon-change-after-an-attack-comes-before-the-next-attack): A weapon change after an attack comes before the next attack
- [A64](docs/assumptions/spells-items-weapons-and-classes.md#a64-a-stat-blocks-ammunition-attack-needs-no-free-hand): A stat block's ammunition attack needs no free hand
- [A65](docs/assumptions/spells-items-weapons-and-classes.md#a65-a-creature-changes-its-weapon-grip-for-free-on-its-own-turn): A creature changes its weapon grip for free on its own turn
- [A105](docs/assumptions/spells-items-weapons-and-classes.md#a105-nick-acts-on-the-extra-attacks-own-weapon-and-the-turn-has-one-light-extra-attack): Nick acts on the extra attack's own weapon, and the turn has one Light extra attack
- [A109](docs/assumptions/spells-items-weapons-and-classes.md#a109-a-monsters-thrown-weapons-are-counted-from-its-gear): A monster's thrown weapons are counted from its Gear
- [A111](docs/assumptions/spells-items-weapons-and-classes.md#a111-a-magic-weapons-bonus-and-its-magic-ammunitions-bonus-add-together): A magic weapon's bonus and its magic ammunition's bonus add together
- [A186](docs/assumptions/spells-items-weapons-and-classes.md#a186-sacred-weapon-starts-the-attack-action-and-leaves-all-of-its-attacks): Sacred Weapon starts the Attack action and leaves all of its attacks

### Spellcasting, Combining Spell Effects, and Spell Damage

- [A1](docs/assumptions/spells-items-weapons-and-classes.md#a1-spell-invocation-requires-ability-to-act): Spell invocation requires ability to act
- [A49](docs/assumptions/spells-items-weapons-and-classes.md#a49-enlargereduce-creature-effects-are-target-exclusive): Enlarge/Reduce creature effects are target-exclusive
- [A79](docs/assumptions/spells-items-weapons-and-classes.md#a79-one-casting-of-a-spell-applies-at-a-time-and-potency-is-the-average): One casting of a spell applies at a time, and potency is the average
- [A81](docs/assumptions/spells-items-weapons-and-classes.md#a81-a-numeric-spell-effect-is-as-potent-as-the-size-of-its-change): A numeric spell effect is as potent as the size of its change
- [A85](docs/assumptions/spells-items-weapons-and-classes.md#a85-a-concentration-spell-whose-effects-have-all-ended-ends-the-casters-concentration): A Concentration spell whose effects have all ended ends the caster's Concentration
- [A91](docs/assumptions/spells-items-weapons-and-classes.md#a91-potent-spellcasting-adds-to-a-cantrips-own-damage-not-to-a-weapon-attack-the-cantrip-changes): Potent Spellcasting adds to a cantrip's own damage, not to a weapon attack the cantrip changes
- [A92](docs/assumptions/spells-items-weapons-and-classes.md#a92-improved-blessed-strikes-grants-its-temporary-hit-points-once-per-cast-and-only-for-damage-above-0): Improved Blessed Strikes grants its Temporary Hit Points once per cast, and only for damage above 0
- [A94](docs/assumptions/spells-items-weapons-and-classes.md#a94-empowered-spell-and-seeking-spell-dont-count-toward-the-metamagic-options-per-spell): Empowered Spell and Seeking Spell don't count toward the Metamagic options per spell
- [A95](docs/assumptions/spells-items-weapons-and-classes.md#a95-elemental-affinitys-modifier-goes-on-any-one-damage-roll-of-a-casting-after-transmuted-spell): Elemental Affinity's modifier goes on any one damage roll of a casting, after Transmuted Spell
- [A114](docs/assumptions/spells-items-weapons-and-classes.md#a114-phantasmal-killers-psychic-damage-again-is-a-new-full-roll-of-the-castings-dice): Phantasmal Killer's "Psychic damage again" is a new full roll of the casting's dice
- [A130](docs/assumptions/spells-items-weapons-and-classes.md#a130-when-bestow-curse-adds-its-1d8-necrotic-damage-and-what-changes-it): When Bestow Curse adds its 1d8 Necrotic damage, and what changes it
- [A132](docs/assumptions/spells-items-weapons-and-classes.md#a132-a-chromatic-orb-that-hits-a-mirror-image-duplicate-doesnt-leap): A Chromatic Orb that hits a Mirror Image duplicate doesn't leap
- [A174](docs/assumptions/spells-items-weapons-and-classes.md#a174-what-a-creature-in-gaseous-form-can-still-do-and-how-its-speed-changes): What a creature in Gaseous Form can still do, and how its Speed changes
- [A175](docs/assumptions/spells-items-weapons-and-classes.md#a175-what-a-resilient-sphere-stops-and-what-it-leaves-alone): What a Resilient Sphere stops, and what it leaves alone

- [A172](docs/assumptions/spells-items-weapons-and-classes.md#a172-dimension-doors-blocked-arrival-is-one-damage-roll-and-the-table-says-when-an-arrival-is-blocked): Dimension Door's blocked arrival is one damage roll, and the table says when an arrival is blocked
- [A179](docs/assumptions/spells-items-weapons-and-classes.md#a179-a-chromatic-orb-doesnt-have-to-leap-to-its-caster): A Chromatic Orb doesn't have to leap to its caster
- [A180](docs/assumptions/spells-items-weapons-and-classes.md#a180-a-ray-aimed-at-a-familiar-that-is-gone-is-lost): A ray aimed at a familiar that is gone is lost
- [A207](docs/assumptions/spells-items-weapons-and-classes.md#a207-when-and-how-a-phantasm-deals-its-damage): When and how a phantasm deals its damage
- [A218](docs/assumptions/spells-items-weapons-and-classes.md#a218-the-table-shows-major-image-and-says-whom-physical-interaction-reveals-it-to): The table shows Major Image, and says whom physical interaction reveals it to
- [A221](docs/assumptions/spells-items-weapons-and-classes.md#a221-what-a-creature-that-polymorph-turns-into-a-beast-keeps-and-what-ends): What a creature that Polymorph turns into a Beast keeps, and what ends
- [A227](docs/assumptions/spells-items-weapons-and-classes.md#a227-the-damage-roll-of-dragons-breath-is-its-casters-not-the-exhaling-creatures): The damage roll of Dragon's Breath is its caster's, not the exhaling creature's

### Magic Items, Potions, and Wands

- [A117](docs/assumptions/spells-items-weapons-and-classes.md#a117-a-magic-item-that-sets-an-ability-score-lends-it-and-hit-points-follow): A magic item that sets an ability score lends it, and Hit Points follow
- [A123](docs/assumptions/spells-items-weapons-and-classes.md#a123-a-potions-spell-effect-combines-like-a-casting-and-the-table-mixes-potions): A potion's spell effect combines like a casting, and the table mixes potions
- [A125](docs/assumptions/spells-items-weapons-and-classes.md#a125-one-magic-item-on-two-kinds-of-base-item-counts-as-two-copies-of-it): One magic item on two kinds of base item counts as two copies of it
- [A135](docs/assumptions/spells-items-weapons-and-classes.md#a135-a-raised-strength-reaches-a-stat-blocks-saves-and-skills-not-its-printed-attacks): A raised Strength reaches a Stat Block's saves and skills, not its printed attacks
- [A138](docs/assumptions/spells-items-weapons-and-classes.md#a138-a-potion-of-poison-is-damage-from-whoever-gives-it-and-what-outlasts-a-battle-is-the-tables): A Potion of Poison is damage from whoever gives it, and what outlasts a battle is the table's
- [A151](docs/assumptions/spells-items-weapons-and-classes.md#a151-a-spell-that-takes-a-wands-last-charge-is-finished-before-the-wands-d20-is-rolled): A spell that takes a wand's last charge is finished before the wand's d20 is rolled
- [A156](docs/assumptions/spells-items-weapons-and-classes.md#a156-a-spell-from-an-item-uses-the-best-of-its-holders-spellcasting-abilities): A spell from an item uses the best of its holder's spellcasting abilities
- [A159](docs/assumptions/spells-items-weapons-and-classes.md#a159-a-wand-of-paralysis-targets-any-creature-its-holder-sees-and-its-last-charge-is-rolled-for-after-the-save): A Wand of Paralysis targets any creature its holder sees, and its last charge is rolled for after the save
- [A169](docs/assumptions/spells-items-weapons-and-classes.md#a169-beads-thrown-from-a-necklace-of-fireballs-detonate-together-and-nobody-casts-a-spell): Beads thrown from a Necklace of Fireballs detonate together, and nobody casts a spell
- [A170](docs/assumptions/spells-items-weapons-and-classes.md#a170-a-javelin-of-lightning-becomes-a-bolt-in-the-place-of-one-attack-of-the-attack-action): A Javelin of Lightning becomes a bolt in the place of one attack of the Attack action

### Companions, Wild Shape, and Class or Species Features

- [A46](docs/assumptions/spells-items-weapons-and-classes.md#a46-an-owners-long-rest-does-not-restore-a-surviving-retained-companion): An owner's Long Rest does not restore a surviving retained companion
- [A47](docs/assumptions/spells-items-weapons-and-classes.md#a47-recasting-a-retained-companion-preserves-its-identity-and-carries-hit-points): Recasting a retained companion preserves its identity and carries Hit Points
- [A76](docs/assumptions/spells-items-weapons-and-classes.md#a76-a-size-an-ongoing-feature-sets-comes-before-a-spells-size-change): A size an ongoing feature sets comes before a spell's size change
- [A77](docs/assumptions/spells-items-weapons-and-classes.md#a77-a-wild-shape-form-ends-a-species-traits-ongoing-feature): A Wild Shape form ends a species trait's ongoing feature
- [A93](docs/assumptions/spells-items-weapons-and-classes.md#a93-wild-resurgences-level-1-spell-slot-is-an-extra-slot-that-vanishes-on-a-long-rest): Wild Resurgence's level 1 Spell Slot is an extra slot that vanishes on a Long Rest
- [A103](docs/assumptions/spells-items-weapons-and-classes.md#a103-a-character-makes-wild-resurgences-spell-slot-exchange-only-while-it-can-act): A character makes Wild Resurgence's Spell Slot exchange only while it can act
- [A140](docs/assumptions/spells-items-weapons-and-classes.md#a140-a-multiclass-characters-paladin-and-ranger-levels-round-up-class-by-class): A multiclass character's Paladin and Ranger levels round up class by class
- [A149](docs/assumptions/spells-items-weapons-and-classes.md#a149-one-choice-gives-the-half-dragon-its-resistance-and-its-claws-damage): One choice gives the Half-Dragon its Resistance and its Claw's damage
- [A178](docs/assumptions/spells-items-weapons-and-classes.md#a178-a-limited-use-spent-outside-a-battle-keeps-only-its-temporary-hit-points): A limited use spent outside a battle keeps only its Temporary Hit Points
- [A182](docs/assumptions/spells-items-weapons-and-classes.md#a182-a-wild-shape-forms-readied-attack-cant-be-released-once-the-form-has-ended): A Wild Shape form's readied attack can't be released once the form has ended
- [A188](docs/assumptions/spells-items-weapons-and-classes.md#a188-divine-spark-asks-for-the-effect-and-damage-type-before-the-roll-and-doesnt-check-the-holy-symbol): Divine Spark asks for the effect and damage type before the roll, and doesn't check the Holy Symbol
- [A189](docs/assumptions/spells-items-weapons-and-classes.md#a189-choose-rest-gated-feature-state-when-the-feature-is-gained): Choose rest-gated feature state when the feature is gained
- [A191](docs/assumptions/spells-items-weapons-and-classes.md#a191-agonizing-blast-adds-nothing-when-the-charisma-modifier-is-below-0): Agonizing Blast adds nothing when the Charisma modifier is below 0
- [A193](docs/assumptions/spells-items-weapons-and-classes.md#a193-repelling-blast-pushes-at-the-hit-before-the-beams-damage): Repelling Blast pushes at the hit, before the beam's damage
- [A195](docs/assumptions/spells-items-weapons-and-classes.md#a195-divine-sense-names-the-creatures-and-the-table-says-which-are-within-60-feet): Divine Sense names the creatures, and the table says which are within 60 feet
- [A197](docs/assumptions/spells-items-weapons-and-classes.md#a197-lay-on-hands-refuses-points-that-would-do-nothing): Lay On Hands refuses points that would do nothing
- [A198](docs/assumptions/spells-items-weapons-and-classes.md#a198-a-monk-in-a-wild-shape-form-strikes-with-its-own-unarmed-strike): A Monk in a Wild Shape form strikes with its own Unarmed Strike
- [A211](docs/assumptions/spells-items-weapons-and-classes.md#a211-the-table-judges-a-suggestion-and-says-when-it-is-done): The table judges a Suggestion and says when it is done
- [A212](docs/assumptions/spells-items-weapons-and-classes.md#a212-dispel-magic-ends-a-charm-on-the-target-it-names-not-on-the-spells-other-targets): Dispel Magic ends a charm on the target it names, not on the spell's other targets
- [A220](docs/assumptions/spells-items-weapons-and-classes.md#a220-a-curses-end-is-the-end-of-the-spell-that-laid-it): A curse's end is the end of the spell that laid it
