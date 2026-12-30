# Ordered-hit trial

[Roadmap item 3](../../ROADMAP.md#3-can-core-express-both-attacks) tests whether
one attack procedure can run the [paper traces](https://github.com/dearlordylord/5e-quint/blob/34ed9f993ba2614020925b348cd92e61b8348415/docs/design/battle-execution/attack-traces.md) with
independent contributions, offers, and obligations. The trial fails if Shield
leaves either hit standing, damage repeats, a dead target still gets Topple, or
the Fiend loses its Holy Aura save when the Cleric loses Concentration.

From the repository root, run:

```sh
pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/trial.ts
pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/authority-trial.ts
pnpm exec tsc --noEmit --strict --types node --skipLibCheck --module NodeNext --moduleResolution NodeNext docs/design/battle-execution/experiments/ordered-hit/*.ts
```

[Core](core.ts) reads a snapshot of the current fixture world and applies
changes through its own operations. Synchronous generators delegate with
`yield*`. The driver immediately resolves reads and changes. It consumes an
answer only on an explicit question. Core walks the candidates supplied by
the fixture. Each candidate determines its eligibility and can read the world
for facts it needs. This leaves world-wide discovery of grants and effects
untried.

[The trial](trial.ts) verifies the sequence of questions as well as HP and
resources that would hide a duplicate or a missed step.

| Attack    | Observed                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Barbarian | Shield spends the Reaction and slot and the same 16 misses AC 20. Declining gives one 17-damage event from the 2d6, 1d10 and Strength. Topple first puts the failed-save response before the damage. Damage first puts the damage response before Topple. A 5/12 HP target dies and loses the offer. A 5/22 HP target reaches 0 HP alive and keeps it.                                                         |
| Rogue     | The alternate Shield fixture prevents Sneak Attack and Trip from being offered. Once the hit stands, accepting Trip cuts Sneak Attack from 3d6 to 2d6. One 16-damage event precedes Trip and the failed-save response, then Hellish Rebuke. A decline leaves the same turn's next hit eligible. An acceptance uses Sneak Attack for that turn. A new turn gets three dice unless a fresh choice pays for Trip. |
| Holy Aura | The hit captures DC 17. Following damage and a failed Concentration save, the aura is gone and the Fiend still makes the save.                                                                                                                                                                                                                                                                                 |
| Orb       | A synthetic second pool rolls the same die size. Equal dice in that pool alone do not prompt for a leap. Equal dice in Orb's pool do, and its single scripted leap reuses the casting's choice without asking again.                                                                                                                                                                                           |

The dead target and the ended aura are the strongest counterexamples to a
single policy for everything selected at a hit. Fixing every offer at the hit
would make Topple available after death. Rediscovering every item at the point
of use would lose Holy Aura's already-owed save. The trial captures the item at
the outcome point and puts the liveness check in Topple's own procedure.

| Misuse                       | What catches it and what remains possible                                                                                                                                                                                                                                                                                                          |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC before Shield             | The shared attack reads AC by target identity again after the Reaction. A deliberately captured creature record still reports a hit despite AC 20. Both queries typecheck.                                                                                                                                                                         |
| HP before intervening damage | `heal` uses HP at the time of healing and produces 18 from 22 − 8 + 4. The earlier `update` accepted a closure that kept HP 22 and healed to 22. The effect update now excludes Hit Points.                                                                                                                                                        |
| Repeated damage              | The [admission owner](../admitted-step-boundary/spark-admission/README.md) does not run a finished admission again. The trial returns to the maul from a save at every question and after it ends. Its 17 damage and the 5 damage of the retaliation each happen once. `applyDamage` itself checks no ID, so calling `run` again deals new damage. |
| Choice from a different hit  | Brutal Strike's contribution is local to the attack generator. Trip is local to the current damage contribution and the turn records only Sneak Attack use. The same-turn and next-turn cases exercise those lifetimes. A rule can still capture values in its own closure and the scripted driver has no independent answer identity.             |
| Identical replacement        | Cleanup for E1 leaves E2 in place, and it clears the link when E1 still occupies it. The lookup requires the exact occurrence. This fixture relies on distinct IDs supplied by the caller and has no per-target binding lifecycle.                                                                                                                 |

The independent [synthetic damage rule](rules.ts) adds a named 2d8 pool. It
uses one existing candidate field and needs one fixture registration. Neither
the shared attack nor the driver changes. The Orb caller must select its own
pool. The trial uses a designated base pool, so this shows neither safe
ownership of arbitrary pools nor how to arbitrate multiple candidates that
modify the same roll or resource. Adding a new intervention window would
still require engaging the procedure that owns the timing.

The examples use TypeScript candidates attached explicitly by fixtures. The
named candidates approximate the published mechanics; their execution says
nothing about what Surface can decode. The Orb leap and same-size damage
extension are synthetic; the trial holds damage defenses, response placement,
range, and visibility fixed. It models two orderable items and script-supplied
save outcomes. Hamstring's speed reduction and Holy Aura's Blinded outcome are
observed in state, with expiry out of scope. This is uninterrupted fixture
evidence. Production routing, loaded rules, restart, and Quint-to-production
MBT are outside these fixture checks.

## Who can change Hit Points?

[Hellish Rebuke](../../../../../.references/srd-5.2.1/spells.md#L3134)
deals half damage on the successful save used here. The
[Round Down rule](../../../../../.references/srd-5.2.1/rules-glossary.md#L1228)
makes rolls of 1 and 2 deal 1 Fire damage. The 2-of-8 HP striker survives
with 1 HP, accepts Topple, and knocks the Wizard Prone. With rolls of 10 and
10, 10 Fire leaves 8 damage after the striker drops to 0 HP.
[Massive Damage](../../../../../.references/srd-5.2.1/playing-the-game.md#L1221)
kills the striker. The old direct subtraction first diverged at `maul Topple?`.
The repaired trial ends at Rebuke's damage question with the striker dead at
0 HP. Both cases record two HP losses, one for the hit and one for the
retaliation, and spend the Wizard's Reaction and slot once. Disabling the
shared death test makes the otherwise repaired trial ask `maul Topple?` again.

A rule supplies `DamageOccurrence` with the occurrence ID, source, target,
and damage amount. The attack and the save-based retaliation call the same
`applyDamage` procedure. The authority trial also applies a synthetic Flare
without constructing an attack. The HP loss recorded for lethal Flare is 2,
even though it deals 10 damage. The procedure uses all 10 for the death test.

Routing Rebuke through `applyDamage` left four well-typed bypasses in
`88f28e3163`. Returning `hp: -8` from `update`, returning a replacement world
from `apply`, yielding the old plain `apply` operation, and mutating a read
through a writable `{ hp: number }` alias all left −8 HP, no death, and no
damage recorded. The authority trial checks that a direct HP update and a
forged operation fail TypeScript and runtime checks. An HP edit hidden by
TypeScript structural assignment fails at runtime. A procedure can change
its local query snapshot or an object it supplied to the driver, but those
objects no longer share the live world's HP. Core alone creates world changes.
Rule code can call named damage and healing procedures, use sanctioned effect
updates, and mark Sneak Attack use for the current turn. The fixture's rule
hooks still omit a declaration of the effects their procedures may yield.

The second Spark in the authority trial is another application of the same
4-damage input and reduces the caster from 18 to 14 HP. An ID is a label, so
Core neither rejects an equal one nor treats a new one as a new cause. The
admission owner decides what is a repeat. The trial grants rule code access to damage and healing amounts
and assumes it runs trusted TypeScript. It covers the fixture HP and instant
death calculation. Damage defenses, death save failures, and general damage
responses to non-attack damage are outside this check.

## Independent die costs

The level 5 Goliath Rogue uses a shortbow with Advantage and a +4 Dexterity
modifier against a Medium target. [Sneak Attack](sneak-attack.ts) supplies
3d6. [Trip](cunning-strike-trip.ts) can forgo one die from that grant.
[Fire's Burn](fires-burn.ts) supplies 1d10 and spends one of the Rogue's three
uses on acceptance under [A199](../../../../assumptions/rolls-hits-and-reactions.md#a199-a-giant-ancestry-benefit-after-a-hit-is-offered-while-a-use-is-left-and-spends-it-when-taken).

The two registration orders each apply one 23 HP loss to the target. The
shortbow supplies `4 + 4`, the remaining Sneak Attack dice supply `5 + 3`, and
Fire's Burn supplies `7`. The loss is already visible when Trip asks for the
DC 15 Dexterity save. The target falls Prone and the ally spends its Reaction
on readied Ray before the target gets the Hellish Rebuke offer. Declining
Sneak Attack leaves 15 damage. Removing only Trip's registration leaves all
3d6 and produces 24 damage with the supplied rolls.

The fixture connects Trip to the configured Sneak Attack grant by symbol. Core
builds the available pools for each hit and pays the cost against the matching
pool before rolling. An unrelated 3d6 pool with the same display name remains
intact when Sneak Attack is declined. A mutation that selects by display name
instead of grant asks an unexpected Trip question on that case. A mutation
that delays damage until after Trip fails at the save because no loss has
been applied. Both checks stop before answering the failed assertion's question.
The fixture supplies the qualifying facts and the grant relationship directly.
Surface admission, competing costs on a single pool, and recovery of these
choices remain outside this trial.

## Readied Ray in MCP

The fixture and the selected Runtime Ray use the same
[ordered hit procedure](../../../../../packages/battle-runtime/src/ordered-hit.ts).
The public regular MCP test starts a battle, readies Ray of Frost and selects
its offered release during Vampiric Touch. It reopens the stored attack
question in a fresh server with the registered implementation. After a
rejected attack answer, it completes the accepted hit or miss under the same
release and returns to the original Touch. A hit asks for Cold damage and the
Concentration save. A miss asks for the pending Touch's Necrotic damage
immediately. Both branches advance initiative through a public End Turn.

```sh
pnpm --filter @dnd/mcp exec vitest run src/selected-ray-public-admission.test.ts -t 'route core'
bash docs/design/battle-execution/experiments/ordered-hit/controls.sh
```

The control mutates the shared hit decision and checks the questions and
resources in both executions. It then selects the legacy resolver under
the same deployment ID and requires the public check to reject the resulting
Ray damage question. Finally it forces a miss only in the legacy resolver
while the selected Core run still follows the hit path. The script restores
the changed source on exit.
