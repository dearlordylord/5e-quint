# A second mover responds before the readied Ray

Frozen child control for the [ordinary Move through Spike Growth][ordinary]
in #1349. This adds a reported Ready movement and a declined Opportunity
Attack while the Fighter's original Move is waiting on a damage response.
The final result has to preserve two distinct movements in the order they
happened. The source audit uses `eb1351d274afedc19a1f1ca5ab51f0fc1248a0fe`.

## Legal scene

Keep the Druid's Spike Growth and the level 1 Wizard A's Ray of Frost.
The Fighter starts at 22 HP, AC 13 and Speed 30, with the same path and
Ray roll as in the ordinary Move expectations. A level 3 Human Fighter
can have those values with Constitution 10, fixed HP of 6 per level
after first, and leather armor with Dexterity 14. The initiative order
is Druid, A, B, C, Fighter. B is a level 1 Human Fighter with Speed 30 and Ready available.
C is an Ogre hostile to B, with a usable melee attack and an available
Reaction. [Level 1 HP][hp], [higher levels][fixed-hp], [leather][armor],
[Human][human], [Ogre attacks][ogre]

A Readies Ray of Frost on their turn. B uses the ordinary Ready action
on their own turn and chooses Movement. Both prepare to respond when
they see the Fighter visibly recoil from the first thorn injury. After
that trigger finishes, the Fighter's player chooses B's response first.
“If two or more things happen at the same time on a turn, the person at
the game table—player or GM—whose turn it is decides the order in which
those things happen.” B's then-declared movement happens during the
Fighter's turn, spending B's Reaction and using B's Speed.
[Ready][ready], [Simultaneous Effects][order], [Reaction][reaction]

The table sees both of the Fighter's 5-foot segments wholly inside the
same Spike Growth. B's entire 5-foot segment is on clear ground, outside
the area. B starts 5 feet from the visible and unimpeded C, then walks
directly away to 10 feet. C can see B at the reach boundary. A remains
30 feet from the Fighter with clear line of sight, no cover and no enemy
within 5 feet of A. Keep C far from both of the Fighter's segments and
from A. No one else threatens either route. These are table facts about
the scene. “You can make an Opportunity Attack when a creature that you
can see leaves your reach.” B uses a Reaction to move, so the exception
for movement without an action or Reaction does not apply.
[Opportunity Attacks][oa], [ranged attack geometry][ranged]

## Expected play

1. Accept the Fighter's ordinary 5-foot Move and the first Spike roll
   `[2, 2]`. The Fighter is at 18 HP with 10 feet of movement spent.
   The outer Move still owns the `afterDamage` decision and offers A's
   held Ray. Keep it pending.
2. Before choosing A, discover and submit B's offered Report Ready
   Trigger using the current transaction. Choose B's offered Ready
   Movement and answer its actual movement hole. Report the 5-foot
   ordinary path outside Spike Growth. Report C and the 5-foot separation
   just before B leaves C's reach. The child Opportunity Attack is C's offer
   against B at the reach boundary. Decline it through its decision.
3. The declined attack deals no damage and leaves C's Reaction
   available. B completes 5 feet once, using one Reaction and the held
   response. There is no Spike roll or debit to the Fighter's movement
   from B's path. The original `afterDamage` decision and A's same
   eligible Ray return. The Fighter still has 18 HP and 10 feet spent.
4. Select that offered Core Ray, choose the Fighter and use the
   [ordinary Move Ray inputs][ordinary]. Total 15 hits AC 13 and 3 Cold
   brings the Fighter to 15 HP and Speed 20. A spends one Reaction and
   releases the spell they were holding. The original Move settles
   with exactly two movement outcomes in order, first the Fighter's
   5 actual feet costing 10 and then B's 5 actual feet costing 5.
   Check those two mover IDs, costs and turn-movement flags from the
   outcomes. B's off-turn move uses its Ready allowance. The Fighter's first
   path, damage and costs do not repeat. The Druid's spell and single
   slot expenditure persist.
5. A newly offered Fighter Move spends the remaining 10 feet for 5
   actual feet through the same Spike Growth. The new `[2, 2]` brings
   the Fighter to 11 HP with 20 feet spent and yields only that new
   movement result. There is no second Ray or B release. An offered
   End Turn passes initiative to the Druid.

This control distinguishes losing the child movement result when Ray
returns, duplicating either outcome, or reversing physical order. B's
consequences complete before A responds. The original Move completes
after A responds.

## Existing entrances and first boundary

- Runtime discovery keeps Report Ready Trigger available during an
  interrupt if B has a readied response and a Reaction
  (`battle-discovery.ts:877–889,1687–1707`). Admission allows a
  different `reportReadyTrigger` subject on an interrupt decision
  (`battle-runtime-transaction.ts:2490–2541`). Use the exposed subject
  and no fills. `ready-trigger.ts:22–54` checks the held response and
  opens `reportedReadyTrigger`. The offered
  `releaseReadiedMovement` uses the budgeted Movement hole
  (`interrupt-execution.ts:1200–1230`,
  `readied-release.ts:480–487,520–550`). This report belongs before A's
  selection, while the live question is a decision.
- Use the movement hole's table facts. The existing OA report can give
  C's combatant ID and distance 5 at the reach being left. The engine
  finds legal melee options and opens the window before the movement
  completes (`opportunity-attack-reactors.ts:94–139`,
  `opportunity-attack-window.ts:13–50`). Supply no area fact for B's
  entirely clear path (`movement-path.ts:390–407`). The existing
  public walk scenario covers Ready declaration, Report Ready Trigger,
  movement and OA decline on both surfaces
  (`packages/mcp/src/walk-past-opportunity-attack-play.test.ts:149–174,217–229,261–288`).
- The existing Runtime test
  `battle-runtime-transaction-unwind.test.ts:2112–2428` already places
  that child sequence over a pending **Opportunity Attack** and checks
  that declining the child attack brings the original offer back.
  Its final assertions check closure and available acts. The case here
  needs a pending Spike `afterDamage` offer and checks the ordered
  movements after the selected Core Ray returns.

The old [ordinary Move counterexample][counterexample] stops at the
missing `afterDamage` offer before a child could be reported. Conditional
on that offer, the audited Runtime entry points admit this child shape.
In an execution, stop at the first missing real offer. This record adds
expectations only. No Runtime or MCP run was made.

[ordinary]: ordinary-move-spike-ray-expectations.md
[counterexample]: same-source-existing-counterexample-7580.md
[hp]: ../../../../../.references/srd-5.2.1/character-creation.md#L594-L613
[fixed-hp]: ../../../../../.references/srd-5.2.1/character-creation.md#L775-L794
[armor]: ../../../../../.references/srd-5.2.1/equipment.md#L485-L488
[human]: ../../../../../.references/srd-5.2.1/character-origins.md#L295-L299
[ogre]: ../../../../../.references/srd-5.2.1/monsters-A-Z.md#L12560-L12566
[ready]: ../../../../../.references/srd-5.2.1/rules-glossary.md#L1199-L1208
[order]: ../../../../../.references/srd-5.2.1/rules-glossary.md#L1295-L1297
[reaction]: ../../../../../.references/srd-5.2.1/rules-glossary.md#L1197
[oa]: ../../../../../.references/srd-5.2.1/playing-the-game.md#L1094-L1100
[ranged]: ../../../../../.references/srd-5.2.1/playing-the-game.md#L1082-L1084
