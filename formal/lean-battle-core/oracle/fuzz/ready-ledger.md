# Independent Ready resource observer

`accepted-ledgers.mjs` now runs the Ready observer on real accepted `Battle.transact` transitions. It changes no production behavior. Expected expenditure starts at zero against declared sheet allowances and advances from accepted offered spell identity, resource identity, actor and turn—not observed slot changes. A root and its released child have separate owners. Release belongs to `readiedSpellCasterId`, even when `actorId` names the interrupted caster.

The private adapter admits a fresh spell through the actual offered subject and `battleSelectedSpellInvocationForProcedure`. The observer checks its selected procedure, scope, access and slot resource against the bound execution, and checks the spell combining key when supplied. Chromatic Orb's execution has no combining key; its canonical identity comes from that selected-invocation admission, not a guessed procedure kind. Continuation completion requires the matching accepted root/release execution lineage; unrelated completion cannot credit a payment. Declining an actually offered readied release may itself finish the interrupted Grease: the matching checkpoint continuation identifies the root that pays, while the declined spell stays held. Mechanical subject identity is checked independently of question labels.

## Supported profile and rules

Only ordinary-initiative Wizard3 fixtures with declared first-level spellcasting slots (one through four, zero higher-level slots), initially unspent slots, free Reactions and no existing Concentration/Ready are admitted. Supported roots are prepared first-level Chromatic Orb Ready on a failed-save trigger, prepared first-level Grease, and class-cantrip Acid Splash; the supported nested payment is prepared first-level Shield. Spell/resource identity remains explicit. Release selections begin with empty fills and answer the actual returned questions. Unknown profiles, casts, unmodeled commands/features/items/actions and other Reaction payments remain visibly uncovered per actor. Unsupported nested work also excludes the affected root/release owner; unrelated held Ready owners keep their checks. An exclusion never clears a recorded mismatch.

Ready pays one slot when its accepted root settles. Release spends its owner's Reaction, never another slot; decline keeps the held spell and Reaction. Matching release completion ends held magic and Concentration, even while the interrupted cantrip still awaits damage. Next actual own-turn start expires held magic and refreshes Reaction without refunding slots. Explicit offered ending and a matched failed Concentration save are supported losses. Death, zero HP, incapacitating conditions, other Concentration replacements, special Reaction cadences, extra turns, slot recovery, other classes/pools/free casts/items/metamagic and other spell payment timing are outside this profile. Zero-HP/incapacitating continuations are explicitly excluded. Ordinary turn identity is `(round,current actor)` plus actual started-phase transition, not round alone.

Local SRD 5.2.1: `rules-glossary.md:1197,1201,1206,1208` grounds Reaction refresh, Ready lifetime, decline and preparation payment/release; `:453,457` grounds Concentration ending and damage saves. `spells.md:87,89,167` grounds slot payment, Long Rest restoration and one expenditure per caster per turn. Spell descriptions: Acid Splash `:275–285`, Chromatic Orb `:968–983`, Shield `:4909–4915`. No new ruling is invented.

## Executed evidence

Six distinct SDK histories: expiry then a second paid Ready; explicit ending; declined release then Acid Splash damage and failed Concentration; completed release with declined Shield; completed release with another defender's paid Shield; declined release that completes Grease. Across these independent fixtures: seven preparations, two releases, two declined releases, one expiry, two supported Concentration losses, two refused wrong-dice submissions with unchanged detached state/pending payload and exact session/pending/fold identity, followed by successful retries. Forty-five accepted runtime callbacks and 43 supplied inputs are different units: callbacks include automatic answers, while inputs include two refusals.

Three separate source interventions each produce one accepted Ready transaction and one source hit. Missing debit yields owner B expected1/observed0; double debit expected1/observed2; extra wrong-actor debit keeps B correctly paid1 but yields unrelated A expected0/observed1. All require the `ready-resource` law and exact actor/pool/level mismatch evidence; generic state bounds and the other accepted ledgers still pass with only this new law disabled; none is merely refused before acceptance. Production source remains unchanged. Scalar tests additionally reject nonzero opening balances, unrelated root/child completion and forged decline lineage; unsupported nested cancellation excludes only affected owners, keeps unrelated Ready conservation and retains earlier findings.

`pnpm test:formal-engine-controls` now runs both `ready-ledger.test.mjs` and `ready-engine.test.mjs`, fingerprints their sources, and retains their full raw receipts under its run's `ready/` directory. The unchanged broad suite was not rerun for this wiring. Scoped scalar tests, JavaScript syntax, shell syntax, six real histories and three source-fault builds ran. Existing Quint MBT remains intact; this is an independent SDK law, with no Lean, native or public MCP coverage claim. Known #1716 stays separate; this observer establishes no new production defect.

With project pnpm dependencies and a source-matched engine/generated sheet cache:

```sh
export DND_REPO="$PWD"
export ORACLE_ENGINE=/absolute/path/to/engine.mjs
export READY_EVIDENCE=/absolute/new/evidence-directory
. scripts/resource-lock-owner.sh
with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm exec node formal/lean-battle-core/oracle/fuzz/ready-engine.test.mjs
```

Worker evidence: `/tmp/lean-day29/wave4/ready/corrected-verified/`; cache/source provenance and exact commands: `/tmp/lean-day29/wave4/ready/provenance.json`. Earlier setup/admission/answer/token-comparison failures are retained as harness attempts, not extra coverage. Independent review is attributed separately by the campaign owner.
