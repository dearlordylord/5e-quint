# Movement order across two ways of interrupting a Move

## Tactical Shift after the path commits

The third Runtime game is a level 5 Fighter's Tactical Shift with Second
Wind and `moveFirst`. The Fighter uses Tactical Shift for 5 feet inside
Spike Growth. It costs 10 feet of the feature's movement and deals 4
Piercing. The Fighter spends the Bonus Action and one Second Wind use.
Healing remains pending at 18 HP with zero ordinary movement spent.

Before choosing the offered Ray, report the second Fighter's Ready
trigger. The second Fighter takes the offered 5-foot Ready Move on
clear ground. The Ogre declines its offered Opportunity Attack.
The selected Ray then restores at its attack roll, refuses unavailable
Seeking Spell and accepts the corrected answer. Cold damage is 3, and
Second Wind heals 8 once. The Fighter finishes at 23 HP and Speed 20.

On `466af8dba1e4025aa9f6454120a38b0582dec9ec` the two ordinary Move
games passed. This Tactical game reached the expected HP and resource
costs, then failed at the movement order. It returned the 5-foot
Ready Move before the 10-foot cost of the Tactical path that had
already happened. [Raw failure][tactical-red]

The shared damage-response entrance on
`c1d5fd0c9a1c58cf865ef636879404710787fc1a` collects the committed
movement at entry. Both producers use the same outcome accumulator,
and the Tactical completion only applies any healing that remains.
The new game returns Tactical movement before the Ready Move, at zero
ordinary movement spent. A separate Move then deals 4 Piercing,
leaves the Fighter at 19 HP with 10 feet of ordinary movement spent,
and produces its own single movement result. End Turn passes to the
Druid.

That exact source passed Runtime TypeScript, the existing complexity
baseline of 447 violations in 198 files, and all 26 tests across the
two focused files on ARM Node 24.22.3. This total includes the three
new ordinary/Tactical scenarios and 23 existing Tactical and Ready
cases. [Raw qualification][tactical-green]

[tactical-red]: tactical-order-466a-red-arm.log
[tactical-green]: tactical-order-c1d5-arm.log
