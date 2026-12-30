# Does an outside author's class work in a fight?

Yes, in Battle Runtime, for one class. A collection-owned "Reef Rogue" installs beside the SRD, earns its Edge through ordinary Character Creation and uses it on real attacks. No type cast, injected grant or invented SRD citation is involved. The code is `bfd7dacfd5` on `claude/1349-mushroom-battle`. It is not merged, and nobody has reviewed it.

| Situation                                                                 | Result                                           |
| ------------------------------------------------------------------------- | ------------------------------------------------ |
| An ally stands next to the target, or the attack has Advantage            | Edge adds 1d6, once per turn                     |
| Alone, with Disadvantage, with a weapon that is not Finesse, or on a miss | Nothing is added                                 |
| The next turn, after saving and restoring                                 | Edge is offered again                            |
| Level 5, Follow-up's Trip                                                 | Edge drops from 3d6 to 2d6 and the Ogre is Prone |
| An installed copy that the class never grants                             | It never appears                                 |
| The stock SRD Rogue, with and without the collection                      | Plays the same                                   |
| The default production profile                                            | Still rejects the class                          |

The obstacle was a type. Battle demanded an SRD citation from every Unit although it only read the facts. Code that reads mechanics now takes facts, and code that shows a citation takes the cited record. Saved values keep the citation when there is one.

`scripts/mushroom-earned-edge-battle.test.ts` passes 9 of 9, and eight broken versions each fail a named test. The suites of character battle, sheet and creation give the same totals as before.

Not shown: play over public MCP, Quint model-based testing, a second class, or a class with spells.
