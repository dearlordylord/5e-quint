# Whose spell slot is at stake?

[Design question #1349](https://github.com/dearlordylord/5e-quint/issues/1349) · [Unusable Shield offer #1702](https://github.com/dearlordylord/5e-quint/issues/1702) · [Previous trial](../damage-response/README.md)

A Wizard with spare spell slots hits themself with Chromatic Orb. A natural 20 keeps the outcome of the attack fixed even when the Wizard casts Shield. Can the Wizard choose Shield, and how did they pay for it?

| How the Wizard casts Orb                                    | How the Wizard can cast Shield | What remains after 21 damage                                                   |
| ----------------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------ |
| Spend a slot                                                | Only by spending another slot  | No offer. One slot spent and the Reaction remains.                             |
| Use Magic Initiate                                          | Spend a slot                   | The free use, one slot and the Reaction are gone.                              |
| Spend a slot even though Magic Initiate offers Orb for free | Spend a slot                   | No offer. The free use and the Reaction remain.                                |
| Spend a slot                                                | Use Magic Initiate for Shield  | Only free Shield is offered. The free use, one slot and the Reaction are gone. |

In the Magic Initiate examples the Wizard starts at 40 HP, ends at 19 and spends the Action. The [new tests](slot-use.test.ts.fixture) use the procedure the player chose. A spell name alone cannot say who owes a slot. The first row also has an [earlier control](../common/self-hit.test.ts.fixture) without the feat.

## One rule for an Action and a Reaction

Follow [the casting procedure](../damage-response/casting.ts.fixture) into [declare and settle](battle.ts.fixture). The child can see the private state. The table gets its successor only when the enclosing call finishes.

```mermaid
sequenceDiagram
    participant A as Wizard
    participant P as Casting procedure
    participant B as Other mage
    participant H as Attack
    A->>P: Declare Orb and spend the Action
    P->>P: Reserve this caster's slot use if needed
    opt Counterspell
        B->>P: Cast using the same procedure
        P->>B: Spend the mage's Reaction and slot
        P->>A: Ask for a Constitution save
    end
    alt Orb countered
        P->>A: Keep the Action spent, spare the slot or consume the feat use
    else Orb takes effect
        P->>P: Pay the selected cost
        P->>H: Roll the attack
        H->>P: On a hit, offer only affordable Shield castings
        P->>H: Resolve chosen defense before checking the hit again
    end
```

A countered spell produces a `castCountered` event. Its caster loses the Action. The [existing Counterspell rule](../../../packages/battle-runtime/src/battle-reducer/spell-procedure-profiles/spell-cast-interruption-reaction.ts) spares a slot but consumes a free use. The test interrupts the free Orb and observes that the other mage spent a Reaction and a slot. A malformed answer produces a technical refusal, publishes no events and leaves the same decision open for correction.

## What the second experiment caught

The original binding refused the free Orb at declaration. The [first change](action-only/battle.ts.fixture) accepted the free Action and passed the original direction of the test. Reversing the payment sources still sent the player straight to damage. The [old offer query](../common/offers.ts.fixture) filtered out every Shield without a slot. Even if that query had passed the spell through, the defense code read the level from the slot and the payment code returned before applying armor.

The revised [offer query](offers.ts.fixture) preserves how to pay. [Defense](defense.ts.fixture) uses the admitted cast level and names the payment on the choice. It owns the question type that [the attack](cast.ts.fixture) includes in its public questions. Both forms of payment reach the same armor effect. The attack loop, response order, Counterspell procedure and [execution engine](../common/engine.ts.fixture) did not change. One older offer assertion now checks the type of payment along with the slot level.

This still leaves a cost. Declaration, interruption and successful settlement each distinguish a slot from a free use. The trial admits two payment kinds. It does not establish support for item charges, a free Counterspell offer, every source of a free casting or a readied release. A third source should test whether those three decisions belong together in a single payment procedure.

## Two ways to keep the current transaction

The [regression commit](https://github.com/dearlordylord/5e-quint/commit/cf4b375d26bae4f6cc55f5d6cdb74ccad123a581) exposes an offer that fails when selected. Two different implementations passed the same 48 Runtime examples in `chromatic-orb-reactions.test.ts` and `spell-hit-slot-use.test.ts` on that commit. Both passed Runtime typechecking. Only the selected branch went through tool play and the two new model walks. Neither version covered a spell waiting for a failed-save Reaction. [Grease interrupted by a Readied Orb](https://github.com/dearlordylord/5e-quint/issues/1716) exposed that gap.

- **Capture the obligation.** [This alternative](captured.patch) records it when opening a response to a hit or damage. Closing the response need not look up the spell again. It stores a fact that the cast already identifies. Its opening lookup also assumes the spell is still available.
- **Derive the obligation.** [The selected branch](https://github.com/dearlordylord/5e-quint/blob/67db56ef835ab148d83e7e1e214b7e9e6fd459fc/packages/battle-runtime/src/battle-reducer/spell-turn-resources.ts#L218) reads the retained procedure even if the caster could no longer start a fresh cast. This removes the previous damage-response payment field. It depends on the binding surviving until the response closes. It still needs to recognize the windows where another cast can occur.

Neither changes the current transaction into the laboratory's declaration procedure. Production temporarily claims a use for a response and still pays at settlement. The laboratory settles the casting before rolling the attack. Equivalent final costs alone do not establish equivalent intermediate states.

## Replay

Use Node 24.22.3 and pnpm with dependencies installed in the research checkout. Run each command separately from the repository root. The first two intentionally fail. On the four new examples the original failed three, and the Action-only version failed just the free Shield case. The final run typechecked the combined fixtures and passed all 137 examples in 37 files, including the four new ones.

```sh
bash research/1349/slot-use/run.sh before
bash research/1349/slot-use/run.sh action-only
bash research/1349/slot-use/run.sh after
```

For the captured alternative use a separate installed checkout at `cf4b375d26bae4f6cc55f5d6cdb74ccad123a581`. Point `TRIAL` at this directory. The patch deliberately omits the generated descriptor. Regenerate it from the changed type.

```sh
git apply "$TRIAL/captured.patch"
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --filter @dnd/mcp generate:continuation-codec
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --filter @dnd/battle-runtime typecheck
mkdir -p /tmp/1349-1682
{
  flock 9
  with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --filter @dnd/battle-runtime test --maxWorkers=1 --no-file-parallelism src/chromatic-orb-reactions.test.ts src/spell-hit-slot-use.test.ts
} 9>>/tmp/1349-1682/vitest.lock
```
