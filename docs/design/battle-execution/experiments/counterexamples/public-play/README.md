# Where does an ordinary low-level battle go wrong over the public tools?

Seven whole battles went from character creation to the sheets after End
Battle, on both tool surfaces. None got stuck, refused a right answer or charged a cost
twice. Six offers or omissions contradict the SRD. Each has a red test in
[hunt-play-findings.test.ts](https://github.com/dearlordylord/5e-quint/blob/9290ab97c565ff289c7f5f7fed3ff680f00dd6d5/packages/mcp/src/hunt-play-findings.test.ts).

The next question is whether the untriggered release belongs to the same
change as [#261](https://github.com/dearlordylord/5e-quint/issues/261), which
would give readied spells the trigger a player writes.

## What contradicts the rules, worst first

### 1. An unconscious character keeps its weapon

> You have the Incapacitated and Prone conditions, and you drop whatever you're
> holding. ([rules-glossary.md:1507][glossary])

**Replay.** An Ogre hits a Fighter with 12 Hit Points for 15. A Cleric casts
Healing Word. On its turn the Fighter is offered "Take the Attack action with
Flail." The Flail should be on the ground, so the Fighter must pick it up first.

**Why it hurts.** It happens every time a character drops and is healed. The
engine already has dropped weapons, a landing place and "Pick Up Weapon".

### 2. Nobody can stabilize a dying ally by hand

> You can take the Help action to try to stabilize a creature with 0 Hit Points,
> which requires a successful DC 10 Wisdom (Medicine) check.
> ([playing-the-game.md:1245][playing])

**Replay.** The Ogre drops a Cleric. On its turn the Fighter beside the Cleric is
offered Help for an attack and Help for an ability check. Neither stabilizes.

**Why it hurts.** A party whose healer is down has no other way to stop the Death
Saving Throws. The table must leave the server's books to follow the rule.

### 3. A Moonbeam has no save on entering

> A creature also makes this save when the spell's area moves into its space and
> when it enters the spell's area or ends its turn there. ([spells.md:3976][spells])

**Replay.** A Wolf walks into the beam before it attacks. The only act is
"Moonbeam Saving Throw", the save at the end of its turn. Using it deals the
damage and passes the turn, so the Wolf loses its attack. Leaving it for later
lets a Wolf that would have died attack first. A Wolf that runs through and out
never saves.

[#1186](https://github.com/dearlordylord/5e-quint/issues/1186) covers the beam
appearing on a creature and moving onto one. Entering on one's own turn is not in
its text. The subject schema has an `entersArea` trigger that discovery never
offers.

### 4. A readied spell can be released before its trigger

> When the trigger occurs, you can either take your Reaction right after the
> trigger finishes or ignore the trigger. ([rules-glossary.md:1206][glossary])

**Replay.** A Wizard takes "Ready Ray of Frost for an attack hit." and ends the
turn. Nothing has hit anybody. The Ogre's first list of acts contains "Release Ray
of Frost with a Reaction." Taking it rolls the attack and deals the damage. It is
offered on the Wizard's own turn too.

**Control.** When the Ogre hits, the release is offered inside that hit, as it
should be. That test passes.

A readied attack or move waits for "Report Ready Trigger". Only spells have this
second door.

### 5. After one smite a hit keeps asking about the others

> You can take only one Bonus Action on your turn ([playing-the-game.md:687][playing])

**Replay.** A Paladin 5 who has prepared Searing Smite hits and takes the first
smite offered. Four more questions follow, one for each other smite and slot.
Each lists `use` and `decline`. Answering `use` is refused with "A hit can take
only one spell cast with the attacker's one Bonus Action."

No cost is charged twice. The server asks four questions with one lawful answer
each and lists an answer that it then refuses.

### 6. An Incapacitated Paladin can't end its Sacred Weapon

> You can end this effect early (no action required). ([classes.md:6049][classes])

**Replay.** A Paladin 5 uses Sacred Weapon. A Wizard's Sleep makes the Paladin
Incapacitated. On its turn the tools offer to end the effect and refuse the offer
with "Unit feature is no longer available for the current actor." Repeating it
gives the same offer and the same refusal.

While the effect lasts, the act that ends it reads "Use Sacred Weapon." It stands
beside "Start the Attack action with Sacred Weapon." A player who picks the first
one to attack loses the effect.

## Which battles were played

Characters were made with the creation tools and monsters came from the catalog.
No state was prepared. In every battle a new server opens the SQLite game at a
pending Reaction with an equal state, one wrong answer is refused before the right
one, and at least one creature that could react declines. Calls count every tool
call from creation to the last sheet.
[The battles](https://github.com/dearlordylord/5e-quint/blob/9290ab97c565ff289c7f5f7fed3ff680f00dd6d5/packages/mcp/src/hunt-play-battles.test.ts) state
the questions in order before each act and the Hit Points, Reactions, slots,
movement and conditions after it.

| Battle                                               | Rounds | Calls | Reopened at            | Wrong answer first       | End                                                            |
| ---------------------------------------------------- | ------ | ----- | ---------------------- | ------------------------ | -------------------------------------------------------------- |
| Barbarian 1, Cleric 1 against an Ogre                | 4      | 94    | Opportunity Attack     | 21 on a d20              | Barbarian fell twice, was stabilized and healed to 11          |
| Wizard 3, Warlock 3 against an Ogre and a Bugbear    | 2      | 77    | Shield                 | Two darts of three       | Shield and Rebuke used in round 1, both declined in round 2    |
| Rogue 5, Fighter 1 against a Bear and a Wolf         | 2      | 101   | Uncanny Dodge          | Target out of reach      | Rogue at 17 after declining everything in round 2              |
| Fighter 5 against an Ogre and a Bandit               | 2      | 76    | Opportunity Attack     | Shove without its effect | Bandit grappled, prone, dragged, released                      |
| Wizard 2, Fighter 2 against a Hobgoblin and a Goblin | 3      | 90    | Reported Ready trigger | Target out of range      | A readied attack let a readied cantrip go; a held spell lapsed |
| Cleric 3, Fighter 3 against two Goblins              | 2      | 82    | Opportunity Attack     | Target out of reach      | One Goblin dead, Bless lost to damage                          |
| Druid 5, Fighter 2 against two Wolves                | 4      | 90    | Opportunity Attack     | Too few dice             | Entangle, Spike Growth and Moonbeam in turn                    |

A second search let a program take offered acts at random. It answered from the
same table facts and checked Reactions, slots, the Hit Point range and turn order
after every call. It played 80 games over 12,635 calls with twelve classes, and 35
reached their seventh round. It found the sixth case and met the fourth on its own.
Otherwise no creature lost a slot or a Reaction that it hadn't used, or acted out of
turn. It did not check damage totals or movement.
Three notes of a Reaction spent unasked were two spells
released as in the fourth case and one Dissonant Whispers, which spends it by rule.
About half the games stopped early, at a question the program had no answer for or
at the server's limit of 120 calls a minute. Those questions remain untested here.
The program is a search tool and isn't part of the change.

## Which refusals would confuse a player

None of these blocks play. The question stays open and the right answer goes on.

- Two dice for 3d10 of Hellish Rebuke give "filled dice count does not match
  current phase". It names neither the count wanted nor the count sent.
- A readied Ray whose target fact leaves out the distance gives "Readied spell
  target must be a combatant within the selected spell's supported range." The
  distance was missing, not too long.
- On the ChatGPT surface one malformed field also reports `Expected
"interruptDecision"` for `fill.kind`, the name of an unrelated answer.
- On the regular surface, a Reaction to an Opportunity Attack's hit comes without
  a `replaySubject`. Answering with the Move that caused it is refused. The refusal
  names the right subject.
- The save against Hellish Rebuke doesn't name who saves. Naming the wrong creature
  gives "outcome must match the selected target" without saying which one it is.
- When a creature dies on its own turn, the next one has the single act "Start
  Turn". Every other turn starts by itself.
- "Moonbeam Saving Throw" doesn't say that it ends the turn.

## What this does not show

The battles use one route of dice each. They cover levels 1 to 5 and no
Counterspell, summons, items or movement other than walking. Cover, light and
obscurement were always absent. The red tests show today's behavior, and no fix
has been tried.

[glossary]: ../../../../../../.references/srd-5.2.1/rules-glossary.md
[classes]: ../../../../../../.references/srd-5.2.1/classes.md
[playing]: ../../../../../../.references/srd-5.2.1/playing-the-game.md
[spells]: ../../../../../../.references/srd-5.2.1/spells.md
