# When does the next target become a legal question?

[Issue #1659](https://github.com/dearlordylord/5e-quint/issues/1659) · [Read the seven cases](damage-response.test.ts.fixture) · [Read the attack and the Orb loop together](cast.ts.fixture#L83-L132)

A Wizard casts Chromatic Orb while concentrating on Conjure Minor Elementals. The first creature takes 19 Thunder and 7 Acid damage. The Orb dice match. Before the Wizard picks a second target, that creature can cast Hellish Rebuke. The Wizard takes 8 Fire damage. The first hit stands whichever way the Concentration save goes.

```mermaid
sequenceDiagram
  participant O as Chromatic Orb
  participant A as Spell attack
  participant B as First target
  participant W as Wizard
  O->>A: Attack B with Thunder
  A->>B: Apply 26 damage
  A->>B: Offer a Reaction if eligible
  opt B casts Hellish Rebuke
    B->>W: Resolve the Dexterity save and Fire damage
    W->>W: Resolve Concentration
  end
  A-->>O: Return hit with original Orb dice
  O->>W: Choose a new target within range
  O->>A: Attack using the current battle
  alt Concentration ended
    A-->>O: 18 Thunder
  else Concentration continues
    A->>W: Choose a bonus type again
    A-->>O: 18 Thunder and 13 Cold
  end
```

The ordering decision in [spellAttack](cast.ts.fixture#L92-L104) is small.

```ts
const hit = yield * ops.damage(roll, extras);
yield * ops.afterDamage(hit);
return hit;
```

The attack delegates [the response](damage-response.ts.fixture#L79-L165) after it applies damage. The caller retains the dice it needs to decide whether the Orb leaps. The next attack discovers bonuses from the battle it receives. The Orb loop, host and battle binding stayed unchanged. Six implementation files changed to support the response, including shared save and damage handling. Most of the work lies in binding the response to the correct creatures and validating the answers.

In the two other matching-roll cases, declining the offer or failing the visibility check leaves the Wizard at 40 HP with the bonus available. A fifth case uses a nonmatching roll. The target can still respond before the cast ends. A decline leaves the Reaction available, making a repeated offer observable.

## Repeat the trial

Use Node 24.22.3 with the dependencies installed in this research checkout. Run the commands separately from the repository root.

```bash
bash research/1349/damage-response/run.sh before
bash research/1349/damage-response/run.sh after
```

The first command intentionally fails four of five tests. Three visible hits jump straight to the leap. The terminal hit finishes without an offer. The unseen control passes. The second command checked types and passed 133 tests across 36 files, including 126 inherited tests, five timing cases and two Counterspell cases. The cases compare live play with detached recovery within one process, including a pending Concentration save. A wrong responder and a stale Dexterity answer must leave a correct reply possible.

The test host rebuilds private state from accepted replies. It can recompute a hit during recovery. The result verifies the final HP and expenditure in one game. It says nothing about multiple processes competing to publish a result.

## Can someone else counter the response?

In the [third-caster check](damage-response.test.ts.fixture#L271), both Wizards know Counterspell. A casts the Orb. C declines to interrupt it. B takes 7 damage and casts Hellish Rebuke. Only C may now spend a slot to interrupt B. A has already used a slot this turn. This case starts without Elementals.

One run continues live and another restores at B’s Constitution save. The test submits an answer from A first. The host rejects it, publishes no events and keeps B’s question. B then answers.

| B’s save | Effect on A           | B’s expenditure       | Next hit         |
| -------- | --------------------- | --------------------- | ---------------- |
| Failure  | A stays at 40 HP      | Reaction only         | C takes 6 damage |
| Success  | A takes 8 Fire damage | Reaction and one slot | C takes 6 damage |

C spends a Reaction and one slot in both cases. On failure the game publishes the cancellation of B’s spell as well as the earlier decline. On success it publishes the decline alone. These observations concern the event kinds represented in this trial. They are not a complete history of game actions.

The additional tests changed only the scene and test harness. [The earlier implementation](https://github.com/dearlordylord/5e-quint/tree/72ee2749d8/research/1349/damage-response) already handled this nesting.

## What remains specific to this trial?

The adapter supplies a placeholder continuation to use existing Reaction discovery. It accepts a slotted spell with one target, a save and damage. It does not handle further damage Reactions to Rebuke itself, source penalties or specialized follow-up effects. These tests do not cover a caster at zero HP. The existing production transaction and the tool games are separate evidence.

## Separate Glyph probe

[Issue #1711](https://github.com/dearlordylord/5e-quint/issues/1711) concerns an earlier boundary. A stored Chromatic Orb is admitted, but the triggering creature answer fails before the first attack. The Guiding Bolt control succeeds. This does not test the timing of a damage Reaction.

Apply [the diagnostic patch](glyph.patch) in a separate clean checkout of `52d32eb2f6`. With the dependencies installed, run the following focused check there. The Orb case is expected to fail.

```bash
source scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --filter @dnd/battle-runtime test src/unit-profile-admission-glyph-of-warding.test.ts -t "owner #1659 Glyph chained release reachability"
```
