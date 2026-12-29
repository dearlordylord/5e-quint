# Ready Ray and Shield during Vampiric Touch

The rules expectations were frozen from SRD 5.2.1 before inspecting candidate
results. The existing Ready entry confirmed Ray of Frost during fixture mapping,
before the Quint model and driver were written.

A level 5 Wizard with the Sage background has Dexterity 10, base AC 10 and
Vampiric Touch prepared. Magic Initiate (Wizard) grants Shield with its free
cast unused. The wizard has 16 of 28 HP and unspent level 1 and level 3 slots.
An opposing level 1 Wizard with Intelligence 14 knows Ray of Frost and has
8 of 8 HP. A Medium Bandit within the Touch wizard's reach has AC 12 and
11 HP. The Ray wizard acts first, the Touch wizard next, then the Bandit.
The Ray wizard is within 60 feet of the Touch wizard and has no enemy within
5 feet. The creatures can see one another
and the attacks have no cover. [Sage, character-origins.md:49–55](../../../../../../.references/srd-5.2.1/character-origins.md#L49)
· [Wizard levels and spell slots, classes.md:9886–9898 and 9950–9962](../../../../../../.references/srd-5.2.1/classes.md#L9886)
· [Bandit, monsters-A-Z.md:944–950](../../../../../../.references/srd-5.2.1/monsters-A-Z.md#L944)
· [Base AC and ranged attacks, playing-the-game.md:381–385 and 1082–1084](../../../../../../.references/srd-5.2.1/playing-the-game.md#L381)

1. The Ray wizard Readies Ray of Frost on their own turn, uses their action
   and holds the spell with Concentration. When the perceivable
   trigger occurs during the initial Touch attack, they choose the offered
   release, use their Reaction, choose the Touch wizard as the target and make
   the ranged spell attack. The cantrip spends no slot. [Ready and
   Reaction, rules-glossary.md:1195–1208](../../../../../../.references/srd-5.2.1/rules-glossary.md#L1195)
   · [Cantrips and Ray of Frost, spells.md:95 and 4501–4512](../../../../../../.references/srd-5.2.1/spells.md#L4501)
2. The ordinary Ray roll is 10 + 2 Intelligence + 2 Proficiency = 14 against
   AC 10. Shield can respond to this hit. The Touch wizard has already cast
   a spell using a level 3 slot on this turn, so Shield cannot use any slot
   even though level 1 slots remain. Magic Initiate allows Shield to be cast
   once without a slot, so that choice is lawful with the wizard's Reaction.
   [Spell attack and AC, playing-the-game.md:338–385](../../../../../../.references/srd-5.2.1/playing-the-game.md#L338)
   · [Slot use, spells.md:85–87 and 165–167](../../../../../../.references/srd-5.2.1/spells.md#L165)
   · [Magic Initiate, feats.md:31–43](../../../../../../.references/srd-5.2.1/feats.md#L31)
   · [Shield, spells.md:4905–4915](../../../../../../.references/srd-5.2.1/spells.md#L4905)
3. Saving and restoring at the Shield choice preserves the question and both
   attacks. Submitting the superseded Ray attack roll through the restored
   session is refused. Answer the current question using the session, token
   and frontier actually returned by that refusal. Acceptance spends the
   Touch wizard's Reaction and free cast. Shield gives AC 15 against the same
   accepted Ray roll of 14, causing a miss. There is no Ray damage,
   Speed reduction or damage-triggered Concentration save. [Shield, spells.md:4909–4915](../../../../../../.references/srd-5.2.1/spells.md#L4909)
   · [Ray hit effects, spells.md:4510](../../../../../../.references/srd-5.2.1/spells.md#L4510)
   · [Concentration, rules-glossary.md:451–459](../../../../../../.references/srd-5.2.1/rules-glossary.md#L451)
4. The same Touch remains in progress and asks for its Necrotic damage after
   the hit. Supply three d6 results of 2. The Bandit takes 6 damage and the
   Touch wizard heals 3, once each. The Touch wizard spends one level 3 slot
   in all, keeps their level 1 slots, and retains Touch Concentration. The
   actual End Turn advances initiative to the Bandit. Shield still applies
   until the start of the Touch wizard's next turn. [Vampiric Touch,
   spells.md:5744–5757](../../../../../../.references/srd-5.2.1/spells.md#L5744)
   · [Round Down, rules-glossary.md:1228–1230](../../../../../../.references/srd-5.2.1/rules-glossary.md#L1228)
   · [Turn order, playing-the-game.md:887–899](../../../../../../.references/srd-5.2.1/playing-the-game.md#L887)

The SRD governs the consequences, turns, and reaction timing. The restored
question and refusal behavior exercise the Runtime continuation contract in
[ADR 0009](../../../../../adr/0009-battle-continuation-checkpoints-and-frontiers.md)
and [ADR 0010](../../../../../adr/0010-battle-pending-procedures-derive-from-execution-requests.md).
This is a fixed trace through one nested reaction. It leaves other spell
payments, other Ready triggers, other attacks and MCP play outside its scope.
