# Trace extraction from the production TypeScript engine

Result: PASS. `sample-trace.jsonl` is a full battle, 48 lines, with fixed dice.
Two runs gave identical bytes. Production repo read at commit `58737ced6`; not
modified.

## Run

```sh
cd <monorepo root>
node --experimental-transform-types --no-warnings \
  --import <this dir>/json-hook.mjs <this dir>/trace.ts > <this dir>/sample-trace.jsonl
```

About 15-35 s. `tsx` and `vitest` do not work in this container: the repo's
`node_modules` holds the macOS esbuild binary. Node 24 strips the types itself;
`json-hook.mjs` covers the repo's JSON imports without import attributes.

Files: `scenario.ts` (builds the battle), `trace.ts` (Lean-input adapter and the
input script).

## How the engine is driven

All paths are under `packages/`.

| Purpose | Function | File |
| --- | --- | --- |
| Start | `startBattle({battleId, combatants})` returns a `BattleRuntimeSession` | `battle-runtime/src/battle-start.ts` |
| List commands | `discoverBattleActs(session)` returns `{subject, initialHoles, presentation}` | `battle-runtime/src/battle-act-composition.ts` |
| Resolve a command | `resolveBattleRuntimeSubject({session, subject, fills})` | `battle-runtime/src/battle-session-execution.ts` |
| End turn | `endBattleRuntimeTurn({session, actorId, fills})` | same |
| Interrupts (not used here) | `resolveBattleRuntimeInterrupt({session, fill})` | same |
| Observe | `snapshotBattle(session.state)` | `battle-runtime/src/battle-reducer/battle-snapshot.ts` |
| Spell DC | `spellSaveDcForCaster(state, casterId)` | exported from `battle-runtime/src/index.ts` |
| Character to combatant | `characterSheetBattleInit` | `character-battle-runtime/src/index.ts` |
| Fixtures reused | `characterSheet`, `battleSessionFromSheets`, `monsterBattleInput`, `attackSubject`, fill builders | `character-battle-runtime/src/sdk-integration.test-support.ts` |

A result is `resolved`, `needsHoles` or `invalid`.

### Pending input

The engine has no single "awaiting" field. On `needsHoles`,
`result.envelope.frontier` is `{kind:"holes", holes}` or an interrupt decision.
The caller keeps the `subject` and the list of `fills`, appends a fill whose
`holeId` matches the hole, and calls the resolver again. The whole fill list is
replayed each time. A snapshot alone does not identify the continuation
(`battle-runtime/README.md`). The adapter keeps `{subject, fills, holes,
target}` as its `pending` value, which plays the role of Lean's `Awaiting`.

### Dice

There is no seed or RNG in battle-runtime. Every roll is an explicit fill:

| Roll | Fill | Caller must also supply |
| --- | --- | --- |
| Attack d20 | `{kind:"attackRoll", value:{total, d20TestRoll:{tag:"single", naturalD20}}}` | `total` (face + `hole.attackBonus`) |
| Damage, Second Wind | `{kind:"rolledDice", value:[{results:[...]}]}` | each die, not the sum |
| Saving throw | `{kind:"savingThrowOutcome", value:{outcomes:[{targetId, succeeded, d20TestRoll}]}}` | `succeeded` (face + save modifier vs DC) |
| Death save | `{kind:"deathSavingThrow", value:{d20TestRoll}}` | nothing |

The caller also supplies table facts: target distance for attacks
(`attackTargetDistance`), a `spellTarget` fact for Sacred Flame, and whether an
attacked creature is an enemy when asked.

## Mapping to Lean

### State (`Dnd.State`)

`CreatureId` is the adapter's roster index: fighter 0, cleric 1, skeleton 2,
goblin 3.

| Lean | TS snapshot |
| --- | --- |
| `hp`, `maxHp`, `tempHp`, `armorClass` | same names on `combatants[i]` |
| `life` | `dead` if `zeroHpLifecycle.dead` (monster) or `zeroHpLifecycle.deathSaves.tag == "dead"` (character); else `alive` if `hp > 0`; else `dying`. A healthy character also has tag `"dying"`, so do not read the tag as the life state. |
| `order` | `turnOrder` |
| `turn` | index of `currentActorId` in `turnOrder` |
| `round` | `round` |
| `budget.action` | `turn.actionResources.length > 0` (current actor only) |
| `budget.bonusAction` | `turn.bonusActionQuotaAvailable` (current actor only) |
| `budget.reaction` | `combatants[i].reactionAvailable` |
| `secondWindUses` | `combatants[0].origin.resources[0].usesRemaining` |
| (none) | `conditions`, emitted as an extra field |

Non-actors have `action` and `bonusAction` set to `null` in the trace.

### `Awaiting` and `Input`

| TS | Lean `Awaiting` | Lean `Input` |
| --- | --- | --- |
| no pending subject | `command` | `command c` |
| `discoverBattleActs` entry `tag:"action", action:"attack"` + `targetChoice` fill | (folded into `command`) | `command (attack t)` |
| `tag:"unitFeature"` with hole `Self-healing (1d10)` | (folded) | `command secondWind` |
| `tag:"actionSpell"`, spell id `sacred_flame` + `targetChoice` fill | (folded) | `command (sacredFlame t)` |
| `runtimeCommand endTurn` | (folded) | `command endTurn` |
| hole `attackRoll` | `attackRoll t` | `d20` |
| hole `rolledDice` in an attack, `hole.critical` | `damageRoll t critical` | `dice` |
| hole `rolledDice` in Second Wind | `secondWindRoll` | `dice` |
| hole `savingThrowOutcome` | `saveRoll t` | `d20` |
| hole `rolledDice` in Sacred Flame | `spellDamageRoll t` | `dice` |
| no TS equivalent (adapter: a team has no creature with hp > 0) | `finished w` | rejection `battleFinished` |
| hole `attackDamageDisposition` (knock out or ordinary damage, melee reducing to 0) | none; adapter answers `ordinaryDamage` | |
| hole `triggeredUseDecision` | none; adapter declines (not hit in this trace) | |
| hole `deathSavingThrow` at a dying character's turn start | none; adapter supplies d20 = 10 | |

### Trace line

`{step, input, adapterFills?, result, state}`. `input` is the Lean input, or
`null` for the initial state and for the automatic end of a dying creature's
turn. `adapterFills` lists what the adapter answered on its own. `result` is
`start`, `resolved` or `needsHoles`.

## Coverage

Covered: Second Wind; weapon hit, miss, natural 1, critical hit; Sacred Flame
failed and successful save; damage to 0 for a character (dying, Unconscious,
Prone) and for monsters (dead); dead creature skipped in initiative; a death
saving throw; team wipe.

Not covered:

- Cleric's mace hit (the cleric only makes a mace miss).
- Temp HP, resistance, vulnerability (the skeleton is vulnerable to
  bludgeoning, so one mace hit on it would cover this).
- Advantage and disadvantage, including attacks on the Unconscious creature.
- Rejected inputs. The adapter throws on `invalid`. For a comparison, map TS
  `invalid.reason` and `message` to Lean `Rejection`; this is not done.
- Damage or stabilisation on a dying creature, natural 20 on a death save.

## Where TS models more than, or differently from, the Lean prototype

- Death saving throws are modelled. A dying character gets a turn; Lean gives it
  none. Each such turn moves its death-save state, which this trace does not
  emit. A dying character can become dead in TS and not in Lean.
- Movement, position, reactions, opportunity attacks, interrupts, concentration,
  conditions, Dash/Dodge/Disengage/Help/Grapple/Shove/Ready all exist.
- Distance, reach, sight and cover are facts the caller states.
- No battle-over state. Ending the battle is a Table Decision.
- A command and its target are one Lean input but two TS things (subject and
  `targetChoice` fill).
- Action spending differs in timing: the snapshot still shows `action: true`
  while the attack roll, save or damage roll is pending. It turns `false` when
  the whole procedure resolves (steps 3-5, 7-9). If Lean spends at command time,
  compare budgets only on lines where `awaiting` is `command`.
- Second Wind: the adapter does not call TS until the die is known, so TS state
  is unchanged while `secondWindRoll` is awaited.

## Candidate findings against the plain SRD reading

None of the exercised numbers looked wrong: Second Wind 1d10+1 with two uses,
AC 16/13/14/15, critical doubling weapon dice, natural 1 misses, natural 20
hits, Unconscious and Prone at 0 HP, monsters dead at 0.

1. The engine accepts an attack `total` that does not fit the face. Face 19 with
   total 3 misses; face 2 with total 30 hits. It does apply natural 1 and
   natural 20.
2. The engine accepts `succeeded` that contradicts the d20. A natural 20 declared
   as a failed Dexterity save against DC 13 goes on to the damage roll. The hole
   gives the DC kind, bonuses and roll modes; the arithmetic is the caller's.
   Probably a deliberate table boundary, but it means a trace comparison checks
   the adapter's arithmetic, not the engine's, for totals and save success.
3. The fixture path builds a level 1 Fighter with no Fighting Style or Weapon
   Mastery and a Cleric with no Divine Order (`features: []`). The SRD requires
   them. This is what makes the battle simple; real character creation would add
   them.
4. A Cleric in chain mail (no heavy armor training) is offered no spell acts and
   no reason. The SRD does forbid the casting. The scenario gives the cleric a
   chain shirt.

## Fixture choices that affect comparison

- Species Human, background Criminal, to avoid Orc traits (Relentless
  Endurance) and Savage Attacker.
- Fighter STR 16, DEX 12, CON 14, starting at 3/12 HP. Cleric STR 14, DEX 10,
  CON 14, WIS 16, 10/10 HP, AC 13.
- Skeleton and Goblin Warrior from the SRD catalog. Initiative 20, 15, 10, 5.
- Dexterity save modifiers (+3, +2) are constants in `trace.ts`.
- A dice total is split into die faces greedily. Only the sum is meaningful; a
  rule that depends on individual faces would need faces in the Lean input.
