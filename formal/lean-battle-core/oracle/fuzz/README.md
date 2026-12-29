# Random battles in both engines

A battle of 2 to 4 creatures and 5 to 15 commands, made from a seed, is played step by step in the Lean model and in the production engine. Each new
disagreement is shrunk to a small case. What has been found so far is in [FINDINGS.md](FINDINGS.md).

## Run

```sh
oracle/fuzz/run.sh 1 300              # these seeds, a few minutes
oracle/fuzz/run.sh 17                 # one seed again: the same battle, as long as the pool is the same
FUZZ_KEEP=1 oracle/fuzz/run.sh 1 300  # writes new cases to oracle/fuzz/found/ and not to oracle/fuzz/.work/new/
node oracle/fuzz/show.mjs <case.json> # a case on one screen
ORACLE_CASES=oracle/fuzz/found oracle/run.sh --all   # all cases that were kept, against both engines
ORACLE_CASES=oracle/fuzz/found VERBOSE=1 oracle/run.sh F74  # one of them, with each engine's own words
```

It needs the engine of `oracle/setup-ts.sh`, or `ORACLE_ENGINE`. Output separates requested seeds, opening probes, admitted histories, command horizons and winners. A seed may try up to eight rosters. Every probe keeps its own setup, empty-input replay and raw opening diagnostics in its checkpoint directory. Only the admitted roster owns the flat history findings, failures and accepted steps; an earlier failed roster never becomes a defect in a later winning battle.

The exit status is 1 for a new finding, infrastructure failure, elapsed timeout, or fewer than 95% of **requested seeds** reaching a native winner or their command horizon with a command besides `end`. Engine-only runs count engine winners separately and claim no Lean agreement. A typed unsupported/rejected roster may be retried; it is a setup refusal, without a rule-defect claim. Missing or malformed output and native process errors are infrastructure failures even if a later roster admits. A well-formed opening difference remains a finding, with its own replay; an independent opening law stops that seed immediately. Deduplicating equivalent opening signatures does not turn their probe count into a battle count.

`FUZZ_AGAIN="F74 F75"` retains cases for those recorded findings too. `FUZZ_JOBS` (3) processes play at once, `FUZZ_SHRINK` (60) limits new disagreements to shrink, and `FUZZ_SHRINK_SECONDS` (60) limits each shrink. Opening reproductions keep zero accepted inputs and bypass command shrinking. The executable reproduction stays an ordinary case; the diagnostic receipt retains opening identity and raw records.

A seed line records adopted steps/wanted steps, termination, roster (`/p` party, `/f` foes), and findings. `won` means the lane's engine declared a winner; a command horizon is not a finished battle. `no way on` means twelve command proposals in a row did not work. Historical counts of 298/300 and 993/1000 reaching their horizons used older inputs and reporting; they do not establish present agreement or completed-battle coverage.

`pnpm exec node oracle/fuzz/opening-accounting.test.mjs` exercises actual Duel/comparator/CLI accounting with controlled adapter records. Checkpoint, deadline and opening-law controls cover durability and recovery. These protocol controls are separate from engine rule fault qualification. The diagnostic timing runner requires first-probe admission for a clean timing job; rejected setups remain visible without becoming law findings, and all measured durations remain in their original distributions.

## Concentration and Cutting Words qualification

With the current bundle available as `ORACLE_ENGINE`, run from `formal/lean-battle-core`:

```sh
node oracle/fuzz/concentration-replacement.test.mjs --engine
node oracle/fuzz/cutting-words-timing.test.mjs
node oracle/fuzz/downed-source-engine.test.mjs
```

`DND_REPO` can name the frozen installed production checkout used to build the bundle. Keep the named revision, bundle and production package inputs together; a separately built bundle is not evidence for changed source. Run engine checks under the repository's shared resource guard.

The first two commands are strict checks: on production `45e71b9e65` they exit 1 for existing [Concentration replacement #1454](https://github.com/dearlordylord/5e-quint/issues/1454) and [post-Cutting-Words defense #1453](https://github.com/dearlordylord/5e-quint/issues/1453), after their reached bundle-fault controls execute. A nonzero exit alone is not defect evidence: inspect each receipt for reached actions, complete consequences, violations and setup failures. Receipts, raw observations and planted bundles are retained in new directories under `oracle/.engine/`; the controls leave production source unchanged.

Concentration checks nine replacement cast histories: first target save and surviving effect identities are independent assertions. Successful Counterspell prevents that target save. Non-Concentration casting and another caster's Bane preserve the original effect. The stale-die refusal is adapter validation, not a direct reducer invalid-input proof. The retained-effect bundle fault must newly fail a clean Reaction-window history; a baseline-red cast does not count as a newly detected fault.

Cutting Words checks a converted miss and surviving-hit resolve/decline paths for both Shield and Uncanny Dodge. Each planted debit records its own reached counter delta and the actual reduced attack total against the defender's AC. Synthetic checker mutations remain separate from these real bundle faults. Exported cases and raw stepwise observations support differential replay; the export groups through the reduction so intermediate combined versus serial questions do not hide the disputed after-cut offer; six fresh TS replays verify the grouped checkpoints and final resources.

The downed-source check covers HP 1 and 5 against failed and successful Hellish Rebuke saves. Both downed branches forbid a fresh Horde Breaker; both surviving branches actually finish the second attack against its target. Reaction payment is checked before automatic turn advancement can restore it. These are bounded action histories, not completed battles, MCP play, general rule qualification or Quint MBT.

## How it works

| File | |
|---|---|
| `pool.py` | The creatures and the commands that each knows. All come from cases in which both engines agree on one rule alone (`ok` in `oracle/bulk.tsv`, `oracle/cases/` without `known`), so a disagreement is one of combination. Characters get several features of their class, a species, spells and items at once |
| `generate.mjs` | The battle: roster, commands that the engine offers, targets, who stands in which area. A d20 is often a 1, a 20, just enough or one less. Whoever concentrates is hit more often, and casts another such spell more often |
| `duel.mjs` | One step in both engines. First each line for itself, which compares every question. If that differs, the command and its answers in one block, which compares what came of it |
| `shrink.mjs` | Leaves out steps, creatures, spells and items, and makes rolls plain, as long as the signature stays |
| `known.json`, `known.mjs` | The disagreements that are on record, and the conditions on Hit Points that some of them name |

A step is kept only if both engines agree after it. After a disagreement the battle goes on from before that step with another command. So one battle can find
several things, and one that is known hides no other. The summary counts a battle as `agreed throughout` only if no step differed.

Answers in a block can have a name, which `oracle/run.sh` understands as well: `d20 7 for=ogre.dex` is the saving throw of the ogre, `dice 3 for=ogre` the dart at the ogre,
`decline shield` declines that one offer. A `?` in front (`?decline counterspell`) is for the engine that asks, and the other one passes it by.

## A new disagreement

1. Look at the case (`show.mjs`), and at both logs: copy it to a directory and run `ORACLE_CASES=<dir> VERBOSE=1 oracle/run.sh --all`.
2. Try it with a control, a case that differs in one thing. Most first disagreements were faults of the adapter or of the generator.
3. If it stays, look the rule up in the SRD, and for the engine in the `ASSUMPTIONS.md` and `docs/adr/` of production. Give it a number, a row in `FINDINGS.md`, and keep the case under `found/`
   with `"known": {"finding": "F74", "says": "<the text of the DIFF line from 'at input'>"}`.
4. Add the pattern to `known.json`:

```json
{"finding": "F74", "match": "^(move|leave-reach): TS \\[turn.movement: N -> N\\] Lean", "on": "actor prone", "why": "Crawling costs twice"}
```

`match` is a regular expression for the signature, which the run prints below each new case: the command and the changed facts, with `X` for every creature and `N` for every number. `on`
is one for the line `On the table`: the effects that lie on anybody, `actor <effect>`, `by <class>` or `by stat block`, `dead` and `dying`, `sheet <name>`, `said <word>` for the uses
in this step, `before <command>` for the steps before. The words are in alphabetical order. The first pattern that fits counts. Make both as narrow as the finding: a wide pattern hides new faults.

The signature has no numbers. If the finding is about an amount, `test` names a condition of `known.mjs` as well: who loses how many Hit Points in each engine, against the modifier or the die that the finding is about.

`F` numbers up to F73 are those of `oracle/README.md`. `order` is another order of the questions with the same result, `H` a gap of the adapter, `N2` a refusal by both for reasons of another class,
`N5` an area that has ended the battle in Lean and goes on to the winners in the engine.

## What it cannot generate

* Summoned creatures. The adapter knows the creatures of the roster only. I did not look into how the engine lets one join a running battle. Lean has `scenarios/summon`.
* What the engine does not offer: breaths and other saves of stat blocks, legendary actions, Lay on Hands, Font of Magic, and the traits that are text for it. Stat blocks with Regeneration or Berserk are left out, because
  no turn would end in the same way with them.
* Places. The adapter has fixed answers for distances, cover and light. Random are only who stands in an Aura of Protection or in the area of Stinking Cloud, Cloudkill, Insect Plague, Flaming Sphere, Gust of Wind and Spirit Guardians, and
  one caster of each at a time. Moonbeam, Wall of Fire, Wind Wall and Spike Growth are not placed. Auras of stat blocks reach nobody else.
* Uses that the engines ask about at different times: Abjure Foes, Tactical Master, Horde Breaker, Nick, Potion of Diminution, Magic Weapon and Enlarge/Reduce on a stat block. Also Fly, whose end wants a fact about the fall.
* Characters with features of their level that have no translation: Monks from level 10, Paladins from level 10 and with an oath from level 7, Rangers from level 13, Druids with a circle from level 10.
* A Grapple by who has both hands full (production wants a free hand), or of who is held already (F73). Two creatures that could answer one spell with Counterspell: they decline.
* Reactions of stat blocks that the engine takes for text: Parry, and Shield and Counterspell of the Mage, the Archmage and the Lich. Lean declines them (`unasked.json`).

## What it cannot see

A pattern of `known.json` hides every other fault that looks the same. Where that is left:

* F31: a stat block that is enlarged or reduced may differ by up to 4 Hit Points for a hit, and 8 for a Critical Hit, in the direction of what was cast before in the battle. A fault of that size in its attacks is not seen, and neither are other dice asked for by one engine alone. The die itself cannot be compared, because only Lean asks for it.
* F94: a spell of Evocation from a wand of an Evoker may differ by the Intelligence modifier, whole or half, for each creature. That it is added to one damage roll only is not checked.
* F99: Scorching Ray of a Draconic Sorcerer may do the Charisma modifier more for each ray that hits after the first. Not checked is whether that many rays have hit.
* F98: a stat block with a Potion of Giant Strength may do any amount more in Lean. F83: a missed True Strike of an Evoker may do any damage in Lean. F103: a Rakshasa may take up to twice the damage in the engine.
* "Lean alone asks for dice": only for a spell with a saving throw, and only if both engines agree about everything after it. Not seen: a save that comes out differently at a creature that is immune to the damage.
* The patterns without numbers, for effects, movement and offers. F29, F33, F39, F74, F97 and F107 let any number of feet differ in the situation that they name.
* The order of what is asked inside of a command, wherever the result is the same.

## Does it find faults?

Three planted faults, each alone and with seeds 1 to 300, against 0 new without them:

| Fault | First seed | Smallest case |
|---|--:|--:|
| 1 too much on each Wisdom save, in the adapter | 92 | 1 step |
| In a copy of the engine a second Concentration spell does not end the first | 22 | 2 steps |
| The adapter asks the saves of several creatures in the opposite order | 79 | 1 step |

A first version of the second fault changed a function of the engine that ordinary castings do not use. The fuzzer rightly found nothing, so a planted fault has to be shown to do something first.

## Independent engine laws

`pnpm test:formal-laws` checks the predicates with planted faults. `pnpm test:formal-laws:fuzz FIRST LAST` plays engine-only random battles through the shared proof lock. `pnpm test:formal-fuzz FIRST LAST` retains the differential TS/Lean lane. Engine-only output names its mode and never claims agreement with Lean. The fuzz wrapper also plays a fixed engine case to check that accepted transactions and attack rolls reach the predicates, and rejects a corrupted engine-result Hit Point value.

The law checks run independently of the Lean verdict and cannot be suppressed by `known.json`. A failed law writes the same seed and replayable inputs as other findings. The parent reserves each job before starting its worker. Startup has a 20-second allowance, including imports and the input pool; each command has a 15-second TypeScript allowance across proposals, answer batches, automatic continuations and commit retries. The worker waits for the parent to arm each command before running it. Acknowledged Lean comparison pauses only the command allowance and resumes its remaining time. The whole seed still has an uninterrupted 90-second deadline. The parent checks monotonic elapsed time even when its timer callback was delayed, kills and reaps a timed-out worker once, then starts the next seed. A command timeout is an independent termination finding in the ordinary saved cases and summary; startup and infrastructure failures alone are not command-law findings.

Atomic checkpoints live under a fresh `oracle/fuzz/.work/checkpoints-*` directory, outside the new-case directory that a run clears. Immutable attempt records and the current snapshot preserve committed commands, exact retry lines and block boundaries, completed adapter lines, accepted engine operations and the pending call separately. Accepted operations are saved before synchronous automatic continuation; completed commands and collected findings are saved before observation or next-command selection. A published but unarmed next attempt retains the validated committed history. Pending answers are replay input, never reported as accepted operations. A battle that gives no result prints the path of its `*-replay.json`, a case with the committed commands and the pending one; the diagnostics file beside it has the exact answer lines and batches. The seed, run again on the same engine, plays the same battle. Missing, malformed or stale evidence produces an explicit checkpoint error. Atomic close-and-rename protects against worker death, not machine power loss.

One candidate fork may submit at most 40 automatic engine operations in total. This includes table-fact replies, queued zone saves, automatic declines and saves, aura membership reports, and recursive retaliation, charge, Grovel and turn continuations. The initial manual command or answer does not spend that allowance. Counting happens immediately before the engine call, including calls the engine refuses. Each proposal and each commit retry uses a fresh fork; several `play` calls on the same fork share its allowance. A returned or refused inner transaction does not reset it. The older local 40-iteration transaction cap and the separate 80-answer-**batch** proposal cap remain; a batch can contain multiple answer lines. The 90-second whole-seed deadline remains independent of the command allowance.

The wrapper's `automatic-work-engine.test.mjs` uses a test-only `ORACLE_ENGINE` facade. It captures an actually offered Grovel subject and repeats its real accepted transaction. The clean control, cumulative allowed edge, rejected excess call, fork isolation, exception origin restoration and normal Duel finding establish this counter wiring. Repeated synthetic Grovel is a deliberately corrupt engine frontier, not a legal battle or a random-path coverage claim. The separate `deadline-engine.test.mjs` facade exercises synchronous hangs before ready, during open/proposal, after accepted fills, in automatic continuation, during commit, and between commands. It checks exact replay boundaries, retained findings, ordinary two-seed summary counts and recovery of the next seed. Engine-free checkpoint and supervisor controls cover malformed evidence, stale messages, duplicate completion, acknowledged pause/resume and seed-expiry or exit between checkpoint publication and command acknowledgement. The [standalone controls route](#standalone-controls) runs `supervisor`, `checkpoint`, `unarmed-start` and `deadline-engine`, as well as [the repeated-question test](REPEATED-QUESTION.md), [the Dodge and Reckless Attack test](OPPOSED-SOURCES.md), the [Reaction ledger's four tests](REACTION-LEDGER.md) (the ledger itself runs in every battle), [the downed-source test](DOWNED-SOURCE.md) and [the opening-law report test](OPENING-LAW-REPORT.md).

The engineering budgets were checked on Node 24.22.3 Linux arm64 with three workers: 15 process-cold starts took at most 1.48 seconds; 323 timed command attempts, including 299 committed commands, took at most 2.62 seconds. The measurement included 24 random seed prefixes and five supported long fixture prefixes: single- and two-target Cloudkill, Spirit Guardians, Grovel continuation and ninth-level Fireball. The five fixtures had no refusal, unsupported operation or law finding. The random prefixes had no law findings, but did include 23 refusals and one unsupported save answer. `deadline-timings.mjs` takes these measurements. These are finite scheduling measurements, not a latency guarantee, OS-cold-cache test, healing coverage, completed MCP games or Lean agreement. Both direct engine smoke tests in `run.sh` also have an external 60-second GNU timeout with a five-second kill fallback.

Current checks cover these parts of #1380:

| Rule | Checked behavior | Remaining coverage |
|---|---|---|
| Termination | Parent-owned startup/command/seed deadlines, bounded answer batches and automatic submissions, durable accepted-versus-pending replay, planted synchronous hangs, one repeated attack-roll question and next-seed recovery | Other repeated questions and broader random-path coverage |
| Concentration | Active effects, stored light emitters and outlined objects cannot outlive their concentration source | Summoned creatures and uniqueness of cast occurrences |
| Duration | No nonpositive duration, named turn expiration, round countdown of retained effects | A record duration omitted entirely by the engine |
| Reaction | A spent Reaction returns only on its own turn, or every turn for Reactive | For an Opportunity Attack, bounded Retaliation or prepared Wizard5 level1 attack-hit Shield of the [profiles that the ledger knows](REACTION-LEDGER.md), a Reaction not spent, spent twice or given back early is found from the accepted decisions. Other payments (other spell profiles, readied acts, damage reductions) and the other profiles: a Reaction that skips spending, or comes back within the command that spent it |
| Advantage | The adapter combines opposed sources of a question into a normal roll. This checks the harness, not the engine. One fixed case checks the engine: Reckless Attack against Dodge accepts one d20 | Other faults of the engine: its sources are in the question, and the adapter combines them |
| Uses | Nonnegative uses, spell-slot expenditure within count, resource pools within limits | A use that incorrectly skips spending its resource |
| Attack actions | A completed character `attack` or `attack-again` weapon attack consumes a credit, counting Extra Attack, Action Surge and single-attack spell actions | Stat Block and interrupted attacks that end the turn |
| Damage and healing | Nonnegative Hit Points and Temporary Hit Points, Hit Points within the maximum, with what Aid and its like add | Damage conservation across a form, Temporary Hit Point replacement |
| Downed creatures | No attack roll at 0 Hit Points. Four bounded histories check failed/successful Hellish Rebuke saves: a downed Ranger gets no Horde Breaker, while a surviving Ranger completes the second attack | Other follow-up attacks and other Reactions that drop their attacker, in random battles |

This table describes the predicates, not proof that random generation reached every branch. The planted predicate faults do not replace planted faults in the engine. Keep #1380 open until its requested laws and first full-run evidence are complete.

Historical result at `5072ef73ab`: the differential run failed before running battles at `Dnd/Combos.lean:325`, which references the missing generated `Content.PaladinSacredWeapon.effect`. The Lean and generator inputs are unchanged between the base `a910b6815a` and master `5072ef73ab`. [Issue #1505](https://github.com/dearlordylord/5e-quint/issues/1505) tracks that baseline failure. That historical result is superseded for saved-case replay by the [29 December 2026 baseline](../reports/2026-12-29-baseline.md), which records 382 files at `45e71b9e65`. Random-play and rule-law results remain separately reported. Engine-only qualification does not replace the differential lane.


## Standalone controls

From the repository root with Node 24 and frozen pnpm dependencies installed,
run `pnpm test:formal-engine-controls`. Its one resource owner takes the broad
workspace lock. The runner builds this checkout's engine, generates the ported
sheets and pool once, then runs these files sequentially in fresh Node processes:

1. `opposed-sources-engine.test.mjs`
2. `repeated-question-engine.test.mjs`
3. `reaction-ledger.test.mjs`
4. `reaction-engine.test.mjs`
5. `shield-ledger.test.mjs`
6. `shield-engine.test.mjs`
7. `supervisor.test.mjs`
8. `checkpoint.test.mjs`
9. `unarmed-start.test.mjs`
10. `deadline-engine.test.mjs`
11. `downed-source-engine.test.mjs`
12. `opening-law-report.test.mjs`
13. `opening-accounting.test.mjs`
14. `deadline-timing-outcomes.test.mjs`
15. `laws.test.mjs` (also `pnpm test:formal-laws`)
16. `attack-surge-engine.test.mjs`
17. `requested-facts-engine.test.mjs`
18. `opposed-roll-adapter.test.mjs`
19. `accepted-ledgers.test.mjs`
20. `resource-ledger.test.mjs`
21. `resource-ledger-source-plants.test.mjs`
22. `resource-engine.test.mjs`
23. `cast-ledger.test.mjs`
24. `cast-engine.test.mjs full`

The Action Surge fixture checks one offered and paid Fighter5 Surge immediately
after the ordinary action is exhausted. Four subprocesses compare the clean
engine, a duplicated action grant, that fault with only the new count expectation
disabled, and the clean engine again. This is one authored scenario, not an
accepted-history Attack ledger or whole-law qualification.

The requested-fact fixture checks eleven real-engine target-answer paths, including
separate distance/cover requests, willingness, the current Hellish Rebuke requests
and a sphere target list. It retains actual questions, submitted fills and refusals;
it does not count these paths as completed battles or qualify all spell targets.

The opposed-roll fixture checks four circumstances through the normal driver:
plain, Dodge alone, Reckless Attack alone, and both together. It checks wrong-shape
refusal and recovery, replay, and fork isolation. Eight additional projection
controls are synthetic, including explicit normal and Brutal suppression. They
do not qualify accepted table circumstances or actual Brutal Strike play.

The other two test files of this folder, `laws-engine.test.mjs` and
`automatic-work-engine.test.mjs`, run in `run.sh`, so in the
[Lean battle core](../../../../.github/workflows/lean-battle-core.yml) job when
its Lean check passes. A new test file belongs in one of these two places.

The caller's `DND_REPO` and `ORACLE_ENGINE` are replaced with checkout-local paths.
The runner sets `SURGE_EVIDENCE` to its unique `run.*/surge` directory, so the
normal nightly artifact retains the Surge receipts, source hashes and engine
bundles on success or failure. The runner also replaces `REQUESTED_FACTS_ADAPTER`
with this checkout's adapter and sets `REQUESTED_FACTS_EVIDENCE` to
`run.*/requested-facts.transactions.json`. That same artifact retains the raw
requested-fact transactions and the adapter, test, saved-input and engine hashes
in `requested-facts-inputs.sha256`.

The opposed-roll control's per-file log retains driver results, accepted operations,
final observations, and its terminal summary. `opposed-roll-inputs.sha256` binds
its adapter, test, roster, and engine. Both files
are inside the same normal nightly artifact on success or failure.

A missing file or a setup error stops the route at once. A red file does not: every
later file still runs, and the last lines name the red ones. A file is red when it
exits nonzero or prints nothing, so each one has to end by saying what it checked.
The count of files is not a count of assertions, laws or completed battles. Deliberate faults
and hangs inside these fixtures must meet their own assertions; an unexpected
runtime failure still fails the route. Existing 20/15/90-second and 80-answer-batch/
40-automatic-operation allowances are unchanged.

The `formal-engine-controls` job in
[MBT nightly](../../../../.github/workflows/mbt-nightly.yml) owns a separate
checkout, full workspace setup and 15-minute ceiling. It does not depend on the
MBT job or run a random campaign. Its `formal-engine-controls-nightly` artifact is
uploaded on success or failure and includes the command log, per-step exits,
source-file hashes and surviving temporary evidence. A failed or cancelled job also
uploads `formal-engine-controls-nightly-reactions`, the engines and traces of
`.engine/reactions-*` and `.engine/shield-*`.
The runner prints its `.work/engine-controls/run.*` directory. Deadline controls
can replace `.work/new` and `.work/last.json`; this route is for its own checkout.
A hard kill can interrupt receipt writing or upload, and partial logs are never a
passing result. The separate job's actual run, not unrelated green PR checks,
establishes CI execution. This route establishes no whole law, Lean agreement,
random-campaign coverage, completed battle or public MCP capability.

The four Resource controls check the accepted fold, scalar ledger, exact source
plants and bounded Fighter1 Second Wind engine contrast. The runner hashes their
selected files in `control-inputs.sha256` and binds their ledger, adapter, built
engine and spender/reset sources in `resource-inputs.sha256`. On success or failure
it copies the actual newly created `.engine/resource-*` directories, including
raw receipts and mutant bundles, into `run.*/resource/` for the existing nightly
artifact. Older Resource directories are excluded. A hard kill can still prevent
copying. These twenty-two selected files do not establish whole Resource
conservation, completed MCP play or a successful actual nightly execution.

The Cast controls check a bounded accepted Bless recast on A then B. The runner
passes `full` to `cast-engine.test.mjs`. Its four children check the clean engine,
a reached cleanup omission, that omission with only Cast disconnected, and the
restored engine. Their expected exits are 0, 1, 0, and 0. The rejected omission
must report `prior-occurrence-retained`, pass the older checks, and preserve the
accepted parent. A timeout or an unhit omission is a failure.

`cast-inputs.sha256` binds the adapter, engine, Cast tests, direct ledger imports,
and the cleanup source. Per-step `.argv` files retain the selected commands.
On success or failure, the runner copies only newly created `.engine/cast-*`
directories into `run.*/cast/`. The existing nightly artifact retains their raw
JSON observations, stdout, stderr, receipts, and clean and mutant bundles.
Older Cast directories are excluded. A hard kill can prevent this copy.
These controls do not qualify general Concentration behavior, interrupted
histories, Lean agreement, or public MCP play.
