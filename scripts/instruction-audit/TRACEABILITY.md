# Instruction migration traceability

The requested audit includes a claim inventory, a disposition for every claim,
and executable enforcement before enforceable prose is deleted. The initial PR
published an experiment summary, not that complete migration ledger. That was an
incomplete handoff. This report separates verified migrations from classification
records that still lack a verified destination.

## Current reconciliation

Original source Markdown was restored before resuming migration. The historical
CSV below is not the current completion ledger. The tracked base inventory has
346 paths; local untracked/ignored source reconciliation remains separate.

[Current migration table](MIGRATIONS.csv) joins all 346 original file sizes and
52 supplementary format/inline-source records with their statuses and recorded
source dispositions. [Completeness controls](migration-ledger-completeness.json)
show the former renderer omitted the initial 12 supplementary sources; the
current renderer includes all 52 discovered sources and their recorded claims. It distinguishes inventory
rows from claim rows and links each claim to its exact structured receipt.
Overlapping source groups and subclaims remain separate; row totals are not
unique rules, proved enforcement, or completed files. Regenerate with
`python3 scripts/instruction-audit/render-migration-ledger.py`. The unreviewed
files and mechanical parent gaps remain visible rather than receiving invented
destinations.

[Source-location coverage](source-claim-coverage.json) exposes unmatched line
ranges in all 345 source bodies. Historical review text locates some content in
221 bodies; that establishes neither complete claim coverage nor enforcement.
The reconciliation qualifies zero additional claims. Identical text hashes can
have different meanings in different contexts, so classifier disagreements need
source review rather than a majority vote.

[Other instruction formats](source-format-supplement.json) records fifty-two
supplementary YAML, JSONC, example-text and inline Python/TypeScript sources.
These sources were not separately varied by the registered Markdown treatments.
Minimal C had no discovered skills or extra Markdown treatment docs; it retained
configuration files and common task inputs. The ablation does not establish that
every natural-language string was absent from C. Initial injection and returned
file content are separate evidence.

[Saved-session authorization](saved-session-authorization-readme-reconciliation.json)
now has all 97 original lines located in 18 overlapping groups. The README shrinks
5,110→662 bytes by removing service/schema/dependency/command restatements.
Four existing focused tests passed; generated-HTML checks are not browser tests,
and no external OAuth/deployment witness was rerun.
[Startup database identity](distinct-sqlite-storage-enforcement.json) now has a
correlated configuration filter and seven filesystem tests, including a real
dangling-link regression and isolated filter-removal control. Secret lifecycle,
optional recovery and deletion/patch retirement conditions remain open.
This remains a partial source pass; the startup guard uses the existing package
test gate.

[Reviewed obligations](obligations.json) records the current incremental work,
with source clauses, exact scope, mechanisms, negative controls, normal gates,
prose disposition, and unresolved parent obligations. A verified child does not
close its broader source sentence. In particular, conditional assignment remains
partial. The original review-rule body and its final three residual prompts are
retired under both frozen C rules. [Their receipt](review-rules-reconciliation.json)
separates bounded executable children from open engineering parents; neither
text removal nor declaration exposure establishes those broader guarantees.

[Four SDK-player role guides](sdk-player-guides-reconciliation.json) now have
66 source dispositions. API walkthroughs and worked examples are removed;
fixed-fact preservation, delegated choices, prefix recovery and tactical judgment
remain concise and explicitly under-enforced or empirically unqualified. Eight
word-presence assertions are removed in favor of existing behavior owners.
Six inline launcher/capability/reminder sources are now inventoried separately:
shorter Markdown alone would not remove their delivered instructions.
The [continuation protocol source pass](player-protocol-reminder-reconciliation.json)
removes the seven-string tuple and both deliveries. API shapes and output
admission retain their existing typed/runtime owners. Choosing the correct
procedure and per-target occurrence remains under-enforced and needs final
behavioral probes. Five other inline producers remain pending. The exact graph
comparison predicts one changed declaration; full native emission remains open.

[QA classifier output](qa-classification-enforcement.json) now uses an exact
JSON boundary and a dataclass-derived delivered schema. Four invalid outputs
cached by the old classifier are refused before writes by the candidate. Eleven
Python cases run through one bridge in the existing audit self-test gate. The
semantic classifier prompt remains unqualified; old cache readers are outside
this migration. Generated schema bytes still count as delivered context.

[Mushroom policy/glossary source pass](mushroom-authoring-policy-reconciliation.json)
classifies 51 groups and consolidates the remaining human/private decisions at
AUTHORING.md. Public types, strict excess-field decoding and deterministic
artifact generation retain code/test owners. Private hygiene/fidelity, exact
reviewed-base promotion and authorization remain open; no public fixture or
metadata claims to certify them. The old glossary and future intersection
explanations are removed. Retained instructions are not empirically qualified.

[Mushroom cross-family identity](mushroom-collection-contract-reconciliation.json)
closes one measured collection-validation gap using the existing duplicate-ID
predicate. The old decoder accepted the collision; decode, encode and source
projection now reject it in an ordinary Surface test. The broader composed
installation, label and owner-approval claims remain open in their owning
documents. Eleven source groups remove a repeated namespace explanation and a
hypothetical procedure illustration; this is not a complete Mushroom source
pass. Scenario review's actual inline reference to AUTHORING.md is now inventoried.

[Historical admission/Oracle research and app guidance](history-and-app-reconciliation.json)
now map 62 groups to actual typed install/rejection, runtime interrupt, app route,
server and sheet projection owners, or explicit historical decision retirement.
Twelve A exposure records across two tasks contain no injection/read/body/search
observation for the two deleted research paths. Their deletion changes neither
accepted issue contracts nor any runtime. Broad identity, exhaustive fill parsing
and future shadow-state guarantees remain open; the app residual is unqualified.

[Main architecture](main-architecture-reconciliation.json) has a full original
source pass: 35,821 original bytes become a 2,847-byte residual, with 82 located
claim groups. Package/type inventories move to their existing owners; obsolete
raw-Surface retention permission is deleted. Licensing, canonical ownership,
table decisions and formal-authoring constraints remain concise and explicitly
unqualified by the exact-C experiment. Unresolved mechanical parents stay open;
this is not a universal architecture enforcement result.

[Workspace dependency direction](workspace-import-direction-enforcement.json) now
rejects forbidden direct imports and runtime dependency declarations across 14
internal packages with 43 explicit allowed edges. The actual root-lint control
passes with the rule disabled and fails with it enabled; 11 focused cases cover
syntax, manifest changes and new-package admission. The existing public rule
self-test gate passes 100 tests. Semantic ownership, indirect imports and the
broader architecture enforcement remain open. No new CI stage was added.

[QNT guidance](qnt-language-reconciliation.json) now has dispositions for every
non-heading source line. Compiler-owned constraints have live positive/negative
fixtures; [variant payload evidence](quint-variant-probe.json) records two actual
mutations rejected by two new production tests. Unqualified parity, caller
protocol and backend constraints remain explicit gaps. The
[Ralph archive](ralph-archive-reconciliation.json) is removed; compatibility
locks and existing acquisition-order/deadline controls remain unchanged.

[Verification guidance](verification-reconciliation.json) has a complete source
pass, with input admission, caller readiness and semantic evidence reuse retained
as explicit gaps. Existing implementations and 29 focused passing tests own the
removed command, fingerprint, dialogue and deadline descriptions. This does not
claim a local full milestone or universal scanner/continuation correctness.

The [state-machine workflow ledger](state-machine-workflow-reconciliation.json)
reconciles its three source documents. Updated pinned controller checks passed
typecheck and 12 real CLI/watch/migration tests. Its responses now carry the
absolute database path passed to the store and the explicit instance ID; removing
the path fails the actual CLI test. Revision, stopped-state, unresolved-operation
and receipt-byte guards remain. The local skill and activation metadata are
removed under C. External dispatch/user intent are unobservable, not declared
universally enforced. Existing stores require explicit runtime migration; none
was opened or migrated for this audit.

[PR review coordination](prepare-pr-review-reconciliation.json) now has an owned
`pnpm review:report` entry point and six ordinary-gate tests for section order,
fetched title, source PR navigation, refused unresolved links, malformed input
and real CLI output. An actual run read PR #921 and checked published links.
Ignoring URL failures causes three tests to fail. HTTP reachability is not
semantic evidence truth; URL fragments are refused, and arbitrary external/HTML
reports remain outside this command. The residual skill and activation metadata
are deleted. No independent implementation/review worker or new eval task ran.
[Six boundary documents](boundary-documents-reconciliation.json) map navigation,
placement judgments, scalar contracts, portable Surface case contracts and an
explicitly superseded ADR. Existing focused tests passed 45 cases. The new
[root-glossary admission control](root-context-admission-probe.json) rejected the
actual forbidden file accepted by the old gate, then passed the valid checkout;
it runs in the existing inventory with two controls and no new stage.

[Four ownership ADRs](ownership-adrs-reconciliation.json) now have located
subclaim dispositions. Existing authored Surface/provenance types, sheet-to-battle
projection and companion registry facts replace descriptions; naming rationale is
removed. The new compiler fixture preserves the precise ordinary/turn procedure
return branches. Unenforced semantic ownership and canonical-request caller gaps
remain concise. Compiler diagnostic timeouts are disclosed, with only completed
positive and negative checks accepted; no failed batch is called a full pass.

[Reference README dispositions](reference-readmes-reconciliation.json) preserve
unchanged attribution and legal/source artifacts, retarget the root attribution
link and remove duplicate history/review directions. General publication and
provenance constraints remain; no private-source or whole-corpus verification
is claimed from this editorial pass. The SRD README was common to all A/B/C
arms, so its removal is not a measured per-file prune result.

[Three prototype walkthroughs](prototype-readmes-reconciliation.json) are removed
after checking unchanged package kinds, typed policies, weight evaluator, route
revision validation and CLI command owners. The existing public CLI smoke passed;
it is not a full geometry or RAW parity result. Main architecture retains the
product spatial ownership restriction.

[Eight level-1 prechecks](l1-prechecks-reconciliation.json) have source-located
dispositions. Historical 144-Unit/93-target snapshots are retired rather than
promoted to current truth; actual structured reports remain canonical. Existing
language codec/finalization/restoration controls and a new prepared-access
projection test replace corresponding requirements. The new test rejects an
actual wrong-preparation output; broader source/choice correlations remain an
explicit gap. No profile, Unit evidence row or production rule changed.

[Two level-3 prechecks](l3-prechecks-reconciliation.json) separate stale metrics
and deferred-profile snapshots from current structured facts. Inventory and
strict support reports now consume one existing band algorithm; the public
checker passes and an actual off-by-one mutation is rejected. Existing golden
controls remain unchanged. Broader semantic row/evidence truth remains explicit
in the concise metric residual; this does not prove all runtime support.

The first removal concerns internal-package privacy. Structured-input provenance
labels have negative controls, but the broader prohibition is restored because
label validation does not establish correct attribution. Root
installation now has an executable manager guard. Existing explicit/implicit-any
checks have live negative controls, but broader type and boundary policies remain
in prose pending reconciliation. No result here authorizes another bulk deletion.

The creation-runtime diagram has a complete source pass of
[28 concepts and 432 source fragments](creation-runtime-reconciliation.json).
Its atomicity obligation has independent snapshots and a real accepted-prefix
negative control. Same-source replacement now collapses all duplicate selections,
preserves neighbors and accepted metadata, and retains parsed grant-level identity.
The new public tests reject the original implementation. The affected MBT passes
with an explicit seed after a pre-existing Fighter bundle omission was repaired
in the formal model. [Focused evidence](ablation-v2/integration-repair-checks.json)
records both failures and successful checks.

The [registered creation ablation](ablation-v2/TASK-1-RESULTS.md) scored all nine
artifacts 16/16 and selected minimal root C. The explanatory diagram is deleted.
Its 28 destinations remain reviewable; this is one completed document, not the
whole repository audit. [Exposure evidence](ablation-v2/TASK-1-EXPOSURE.md)
separates injected text, returned file content and paths without direct reads.

The [second registered consumer task](ablation-consumer/TASK-2-RESULTS.md)
completed all nine worker attempts and nine fresh blind judges. Corrected
medians are A 16, B 15, C 15; the fixed +2 rule again selects C. A grader
dependency-layout defect was independently reproduced and recorded before
rescoring unchanged artifacts; original invalid diagnostics remain identified.
The six point losses reflect an exact-two-attempt probe stricter than the
prompt's upper bound, not observed unbounded retries. Actual injection,
per-file exposure, judge access and exact blind packets are linked in that
report. These results do not close the outstanding enforce-before-prune work.

The [root clause index](root-claim-index.json) binds 118 located source units
to exact UTF-8 byte spans in the original root. It accounts for every
non-heading source line, not necessarily every independent semantic claim.
Ninety-six judgment clauses are removed after both fixed retention decisions;
four verified code restatements are also removed. The live root falls from
12,891 bytes to 2,083 bytes. Seventeen mechanical units and one previously
misclassified caller-protocol unit remain pending splitting, enforcement and
scope review. This intermediate root is not tested C and is not a qualified
final instruction set. Original source offsets and unresolved statuses remain
visible rather than declaring those parent claims complete. The
[root residual dispositions](root-residual-dispositions.json) separate the
editorial and engineering outcome for all twenty units from the first residue.
Only the nested-wrapper subclaim is additionally removed after guard controls;
publishing, memory consent and host waiting restrictions retain their authority.

A second completed family removes 32 generated coverage reports: 13,472,197
tracked Markdown bytes. Their structured records and renderers remain canonical.
The two existing coverage gates now compare complete sorted SHA-256 receipts
instead of retaining the generated Markdown. Receipts were seeded from committed
blobs before either renderer ran; both public gates reproduced them exactly.
On-demand rendering after removal also reproduced all 32 original byte hashes.
[Per-report destinations and evidence](generated-report-migration.json) include
that limit: rendering a statement does not prove its runtime semantics. This
removal is reproducible-projection cleanup, not closure of every semantic claim.

A further complete source pass removes the explicit-call-results README. Its
[14 source units](eslint-rule-doc-reconciliation.json) map to the existing
rule, compiler/lint fixtures, configuration or failed judgment-text retention.
The old self-test command was stale; the canonical gate already runs all rule
tests. Its broad compiler-options summary also overstated distribution scope: a
packed-consumer compiler explicitly enables unused-local checking. That claim
is removed rather than promoted into an acceptance condition.

The new fixed-values lint rejects scalar-union aliases that duplicate a literal
const tuple with a related vocabulary name in the same file. It caught two unchanged repository definitions;
MBT now reuses its existing derived result type and Animals derives its section
type from its shared tuple. [Actual failure and repair evidence](shared-fixed-values-probe.json)
includes 15 new rule controls, all 83 existing/new rule tests, and 19 affected
production tests. Dynamic tuples, type-only unions and cross-file ownership
remain outside this selector; the broader root instruction remains pending.

The existing inventory gate also rejects missing or mismatched installed pnpm
lock metadata. A [real stale-installation control](installed-lockfile-probe.json)
reproduces the rc.112 dependency error discovered during this recovery. Checks
run before the isolated frozen install are diagnostic only; current creation
evidence uses the locked Effect 4.1.4 installation. Metadata equality does not
attest individual package bytes or platform ABI.

## Conditional assignment

Original policy from `.claude/review-rules.md`:

> No `let` for conditional assignment: use a const/ternary, returned record,
> extracted function, or `Either.gen`/`Effect.gen`.

| Obligation                                     | Executable destination                                                                                       | Evidence                                                                                                        |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Reject branch-assigned placeholders            | [ESLint implementation](../eslint-rules/conditional-assignment.mjs), rule `dnd/conditional-assignment`       | [Negative cases and valid controls](../eslint-rules/conditional-assignment.test.mjs)                            |
| Apply it to workspace TypeScript               | [Root ESLint configuration](../../eslint.config.mjs), `error` severity                                       | [Workspace scope tests](../eslint-rules/workspace-scope.test.mjs)                                               |
| Run the rule and its tests in qualification    | [Milestone plan](../quality-milestone-plan.cjs), `eslint-rules-self-test` prerequisite of `lint`             | [Passing Quality run on f79694ce7](https://github.com/dearlordylord/5e-quint/actions/runs/47537581919)          |
| Demonstrate it catches actual repository cases | [Port fix commit](https://github.com/dearlordylord/5e-quint/commit/f79694ce787a241e34c1614b3b58055ff2886fd7) | Initial CI rejected three newly upstream test helpers; corrected helpers and all 42 tests in their files passed |

The rule is deliberately a syntactic subset, not a universal ban on `let`.
It targets uninitialized local identifier declarations with multiple plain writes
in mutually exclusive branches and a later value read. It excludes accumulators,
loop-carried writes, cross-function writes, exports, and initialized bindings.
For example, `let result = 0; if (flag) result = 1; else result = 2;` is outside
its selector. It does not prove that a returned record has the right domain
meaning, or mandate a particular ternary, function, or Effect implementation.
The original unrestricted sentence has therefore not been fully encoded.

## Verified changes and their limits

| Concept                                                                       | Destination                                                                                                                                                                                      | Remaining limit                                                                                                    |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Keep internal workspace packages private                                      | [Manifest check](../workspace-private-manifests.mjs), [negative controls](../workspace-private-manifests.test.mjs), existing [workspace inventory gate](../workspace-quality-harness.mjs)        | Checks manifests, not release authorization                                                                        |
| Bound SRD discovery and prove exact local reads                               | [Passage CLI](../srd521/passage.mjs), [tests including linked worktrees](../srd521/passage.test.mjs)                                                                                             | Does not force an agent to invoke it or prove a game-rule interpretation                                           |
| Exclude archived/dependency trees from lint, include authored workspace files | [ESLint configuration](../../eslint.config.mjs), [scope tests](../eslint-rules/workspace-scope.test.mjs)                                                                                         | Scope checks cover named boundary examples                                                                         |
| Keep one supervisor timestamp authority                                       | [Typed initialization authority](../raw-swarm/sdk-player/supervisor-initialization.ts), [consumer](../raw-swarm/sdk-player-execution.ts), [runner tests](../raw-swarm/runner-boundaries.test.ts) | Addresses this initialization protocol, not every duplicated fact in the repository                                |
| Preserve bounded container resource defaults and explicit overrides           | [Linux runner tests](../linux-verification/runner.test.mjs)                                                                                                                                      | Existing launcher behavior is asserted; no new resource scheduler                                                  |
| Make inventory fail safely on unreadable, aliased, or nonregular sources      | [Inventory](inventory.mjs), [tests](inventory.test.mjs)                                                                                                                                          | Semantic classification remains a reviewed activity                                                                |
| Reject evaluator shortcuts and malformed or asynchronous artifacts            | [Lint-task probes](probes.mjs), [planner probes](creation-planner-probes.mjs), adjacent tests                                                                                                    | The two sampled tasks do not establish universal instruction usefulness                                            |
| Keep typed Unit mechanics, provenance, and derived prose distinct             | Existing Surface catalog and runtime admission owners; [per-concept reconciliation](creation-runtime-reconciliation.json)                                                                        | This PR does not make every nested prose field mechanically irrelevant; no new universal ownership gate is claimed |
| Avoid repeated schema descriptor construction                                 | [Publication signature implementation](../../packages/surface/src/surface/publication-delta-verifier-core.ts)                                                                                    | This is an implementation optimization, not a prose policy enforcement; causal speedup is unmeasured               |

## Source-unit ledger

[CLAIM-LEDGER.csv](CLAIM-LEDGER.csv) publishes the original reviewed units for the
27 changed Markdown sources covered by the frozen audit.
[Summary counts](claim-ledger-summary.json) are machine-readable. Search the
`statement` column for a policy, then read `destination` and
`destination_evidence`. An empty destination means no verified per-unit migration
was recorded, not that no implementation exists.

There are 3,531 rows. They include overlapping semantic groups and structural or
historical units; they are not 3,531 unique atomic concepts. Of those rows,
1,420 have no independently verified per-unit destination recorded, 817 have
only an original audit evidence pointer, 1,293 retain their source text, and one
has the verified conditional-assignment subset described above. Those are
publication statuses, not a completed enforcement proof.

The CSV is a frozen snapshot of `825f142..f79694ce7`, not the current restored
source state. Its deletion counts must not be read as current deletions.

The ledger preserves original unresolved categories, including historical data,
mixed groups, and mechanical candidates. These do not satisfy a completed
three-category claim audit merely by being listed. The rows expose that remaining
work. The verified-change table above supplies specific owners for the new code;
it does not silently upgrade every related ledger row to verified.

Source line numbers belong to the original local audit snapshots. They can differ
from lines on Git master. Each source unit has a SHA-256. Statements are published
only when they occur in the public PR base; 98 differing local-source units have
their text withheld. The newly upstream `prepare-pr-review` skill and the new
results reports are outside this ledger. The private full inventory includes
additional unchanged, generated, ignored, and untracked files.

Document deletion is reported separately from semantic disposition. A deleted
source document does not prove that each concept moved into executable code.
The PR still needs per-claim reconciliation before it can be described as a
complete migration of every enforceable instruction. The two-task median ablation
cannot substitute for that reconciliation.

The [Traits reconciliation](traits-reconciliation.json) locates all nonblank source
units of the local skill and three preference files. Formal schema/directive
contracts have positive and negative probes; semantic workflow and preference
judgments failed both bundle retention rules. The provider was absent from eval
tools, so this measures the available text, not live Traits effectiveness. Manual
tooling remains. The unvaried Hapsland classifier prompt was subsequently removed
as unqualified judgment text; no isolated classifier effect was measured.

The [selected-identity gate ledger](selected-identity-gate-reconciliation.json)
removes another duplicate checker description. Existing scanner fixtures cover
marker/data mismatches, missing runtime imports and unreachable QNT actions.
Static import reachability does not prove that a runtime function executes;
the broader requirement remains at its existing coverage README owner. The
public profile-checker self-test passed without changing its implementation or
adding a mandatory check.

The [authored identity probe](authored-identity-probe.json) records the unchanged
normal gate on 1,099 checked source files and its rejection of a controlled real
production file dispatching on an SRD name. Lexicon, AST-role, path and collision
exemptions are explicit. This demonstrates the existing selector, not all possible
semantic identity flow, so the broader Surface dispatch requirement remains.

The obsolete [reducer refactor map](refactor-map-reconciliation.json) is removed
after a source pass across all 576 lines. Its referenced monolith is absent
already at the frozen base. Historical inventories/measurements are deleted
rather than promoted to current truth; proposed partitions, shims, extraction
order and risk rankings fail both bundle retention decisions. Actual workspace
compiler controls reject separated overloads (TS2391) and non-exported imports
(TS2459), with valid controls passing. Existing frontier presentation and typed
procedure-fact contracts retain their code and production tests. No historical
module-size/cycle arrangement or per-pass test stage becomes a new gate.

[Creation architecture graph dispositions](creation-architecture-graph-reconciliation.json)
locate 536 fields, flow edges and boundary-note lines. This is a finer source
index, not a count of 536 independently proved laws. Current Result-based
application/finalization APIs replace stale throw descriptions; SRD collection
types, source-to-hole mapping and existing reducer tests own the other current
facts. Broader semantic policies remain in their existing package/root owners.
No runtime behavior, test or model changes, and no extra verification stage.

[Battle architecture graph dispositions](battle-architecture-graph-reconciliation.json)
map all non-heading source content. Exact procedure owner paths replace module
narration; route candidate composition and private-symbol interrupt admission
replace local protocol explanations. Broad identity, future QNT placement and
caller-persistence requirements remain open in their owning README/root/ADRs.
Proof-closure ceilings and execution-import admission already run in the unchanged
ordinary milestone. No all-spell RAW parity or global future-code guarantee is
inferred from this source pass.

[Four further ADRs](remaining-adrs-reconciliation.json) now map to actual typed
frontiers, private interrupt admission, directional witness/roll-mode owners,
authenticated-only saved-session creation, principal authorization, canonical
retention JSON and the container definition. Twelve existing boundary tests
exercise local SQLite ownership, expiry, deletion, quotas, no guest secret in
results and OAuth challenge. Stale guest-first root prose and historical
platform measurements are removed; no current provider-capacity or full RAW
parity claim is made. Broad ownership and caller protocols stay at their existing
package/root owners, with explicit open parents.

The [manual-review source ledger](semantic-review-reconciliation.json) replaces the
remaining Traits README with canonical-schema CLI output and three ordinary-gate
tests. Coverage is explicitly unreported even for an empty findings list; a
controlled false-completeness mutation is rejected. The existing audit self-test
passed 47 tests. No live provider or classifier quality claim is made.

The [review-rule source ledger](review-rules-reconciliation.json) classifies the
complete original review file, with separate subclaims for mixed paragraphs.
Shared qualified obligations are reused; semantic review advice is pruned.
Cast explanations, independent validation, export consumers, changed-obligation
mapping, schema-size reporting and broader conditional-assignment coverage remain
explicit mechanical gaps. This source pass does not close those parents or claim
the retained text earned the selected C bundle. No executable gate changed.

[Fourteen mining-report source passes](mining-report-family-reconciliation.json)
share one checked builder and renderer. The existing checker recomputed all
structured reports successfully. Controlled defects in class-access filtering,
identity deduplication and mined-presence/support separation each fail an
existing assertion; the source was restored exactly. The duplicate proposed
test was removed. No runtime algorithm, new test or mandatory stage was added.
Recorded metadata and manual backlog notes remain data, not proof of complete
gameplay support or earned additional agent guidance.

[Ten disposition-report source passes](strict-report-family-reconciliation.json)
reuse the shared strict builder. Redundant renderer guidance and a stale
level-specific explanation are removed; actual bands and the report contract
are rendered as data. All canonical structured-owner bytes remain unchanged.
A diagnostic-percentage substitution passed the old self-test. The new fixture
subcase proves that even 100% diagnostic readiness cannot override blockers,
and rejects the same mutation. Existing passing-disposition/zero-runtime-support
coverage remains. Only the ten rendered report digests change.

The [remaining projection ledger](remaining-projection-reconciliation.json)
locates 126 original sections across eight reports. Six have scoped source-pass
completion; the two inventory bodies remain open for canonical narrative and
acceptance cells. The procedure row-completeness obligation includes the exact
old-test escape and new counterexample. Five temporary defects are rejected by
new or existing assertions; production files were restored exactly. Removing
criteria sentences from JSON is recorded separately from preserving executable
selection, layer conjunction and report data. No JSON move is counted as an
enforcement mechanism.

[Metadata follow-up](report-metadata-cleanup.json) removes the repeated
denominator, support-gate, class-access and derived-field descriptions from
their producers and 27 canonical JSON owners: 67 metadata keys. Recursive
comparison permits only those deletions; every remaining value and list order
is identical. Existing mining/support and class-access assertions remain. The
prose-warning snapshot now checks the actual separate mining and runtime
sections. Canonical data were regenerated explicitly; no fallback reader or
automatic migration was added. Manual narrative and backlog cells remain open.

The [shared source-disposition ledger](source-dispositions.json) now covers
19 retired frontier-decision documents, with original and pre-deletion hashes,
852 source locator blocks, shared destinations, current inventory lookups and
explicit exceptions. It preserves the five active no-matrix decisions as code.
Two invalid admissions survived the previous self-test and now fail for every
declared candidate. Runtime owner selection and hypothetical future promotion
requirements are separated from those finite predicates; the latter do not
prove the former. The migration CSV expands shared destinations, avoiding a
second policy text copy for every source block.

The [additional projection ledger](additional-projection-reconciliation.json)
extends the existing render-fidelity obligation to the historical RAW report and
SDK integration inventory. Both JSON owners remain byte-identical. Seven actual
CLI invocations include two corrupted-receipt rejections and exact optional
render recovery; ordinary checks leave Markdown absent. Their semantic source
passes remain open, including historical metadata and manual SDK planning cells.

The [L3 survey ledger](l3-runtime-surveys-reconciliation.json) maps 29 source
groups from Haste, Slow and Tongues to current authored records, profile and
runtime owners, existing tests, unchanged closure decisions, or retired task
procedure. Forty-one focused runtime tests passed; no new test/stage or fresh
QNT/MBT result is claimed. Broader identity-dispatch and review policies remain
open rather than being declared enforced from these two profiles.

The [additional L3 ledger](l3-additional-surveys-reconciliation.json) locates
every substantive paragraph in five more surveys, including mixed historical
and mechanical subclaims. Current declarations and 175 passing focused runtime
tests replace completed repair/implementation instructions. Canonical closure
decisions remain unchanged; broad policy and future-owner judgments are not
claimed enforced by these profile examples.

[Four Glyph/Quickened research sources](glyph-quickened-research-reconciliation.json)
now map to current typed owners and unchanged canonical deferred contracts.
The actual missing Quickened save-gated-damage example becomes two assertions
inside an existing proof run: the old examples accept a one-predicate defect;
the augmented examples reject it on the CI TypeScript backend, while all three
intact runs pass. No new CI stage or runtime behavior was added.

The focused runtime run passed 183 tests and timed out on one existing test.
That test passed separately with the shared-host timeout, taking 1.63 seconds of
test execution after 186 seconds of imports. This granular continuation qualifies
the finite test set without repeating its successful prefix; neither run is a
performance comparison. Hostile-creature summon and additional harmful-object
requirements remain unsupported and unimplemented in canonical deferred tasks.
Deleting their duplicate research does not turn backlog prose into enforcement.

[Switch-default admission](switch-defaults-enforcement.json) replaces the
prospective root prohibition with one syntax-only rule in the existing root
lint gate. Configured parser discovery found 78 existing defaults in 29 files;
these exact fingerprints remain open legacy exceptions. New defaults in an
already-exempted file are rejected, while object properties named `default`
are accepted. Six checks and focused ordinary lint passed. No runtime fallback
or compiler `never` check was removed; `effect/Match` adoption stays separate.
The residual root is still not the empirically tested 63-byte C condition.

The [Surface architecture crosswalk](surface-architecture-reconciliation.json)
classifies each list item/paragraph from the umbrella and four phase plans.
Existing static/contextual admission results, paired-source checks and collection
contracts map to their current owners. Full-profile parse-once/completeness,
acyclic initialization, exact codecs, catalog-change determinism, codec-property
coverage, broader source classification and an exact two-check repair protocol
remain mechanically testable proposal predicates with explicit open statuses.
The later registry split intentionally retains deferral; missing global codec
evidence is recorded as unestablished, rather than proof of failure. Active
RAW, identity, canonical-format and acceptance obligations retain their existing
root/package/domain owners. This audit adds no migration backlog or new policy.

The [Scenario execution crosswalk](scenario-execution-reconciliation.json)
removes the 4,072-byte duplicate execution hub and maps all its original
nonheading source spans into 17 overlapping claim groups. Existing catalogue,
session, module admission and source-freezing owners retain concrete contracts;
semantic setup fidelity, truthful obstructions and serious tactics remain open.
All six A replicates across the two frozen tasks left this file unopened.
The pre-registered bundle result selected C; it supplies no per-file causal
estimate. Four backlink owners now route directly to existing commands, roles
or implementation. Other retained role pages do not inherit qualification.
The corpus now has 98 completed authored source passes and 143 pending; these
are file reconciliation counts, not delivery or enforcement completion.
Markdown links and the migration ledger pass; no runtime changes or new CI
stage justify repeating the previously checked execution suite.

The [Scenario authoring crosswalk](scenario-authoring-reconciliation.json)
removes the 10,622-byte duplicate authoring hub. Its 36 overlapping source
groups distinguish executable completeness, batching, conclusion/evidence shape,
bounded revision and admission from semantic novelty and review truth. All six
A replicates left this document unopened; the bundle prune rule selected C.
Existing inline generation/comparison instructions are explicitly text rather
than enforcement. The comparison template is the fourteenth supplementary
source awaiting its own pass. Publication uses ordered renames with rollback;
the removed word “atomically” did not establish crash or concurrent-reader
atomicity. Corpus counts are now 99 completed authored passes and 142 pending.
Link and ledger checks pass. No runtime or CI-stage changes were introduced.

The terminal root now contains the exact 63 bytes selected by both frozen
experiments, with the unchanged 9-byte `AGENTS.md` symlink. The
[root residual record](root-residual-dispositions.json) binds the removed
2,052-byte intermediate root and exact replacement hashes to both scorecards.
This supersedes earlier statements that the live root differs from C. No new
model run or scoring change was made. Open parse-once, narrow return, exhaustive
matching, modeled-rule traceability, authorization and caller-routing limits
remain open engineering obligations; root deletion is not their enforcement.
Other role/policy/prompt sources still require their own retention disposition.
The original root index remains partially qualified for those mechanisms.

The [evidence review crosswalk](evidence-review-reconciliation.json) removes
the 5,597-byte duplicate review hub, mapping 22 overlapping source groups to
packet/citation/identity validation, immutable import, issue routing and open
semantic judgments. Its six A exposure rows are all negative; both frozen
bundle rules selected C. Current commandless review policy already rejects
commands/tools, so the removed on-demand extraction guidance was too broad
for that invocation. No review implementation or test was changed. The two
actual review `.prompt.txt` templates are now inventoried separately and remain
unqualified; template prose is not code enforcement. There are 100 completed
authored source passes, 141 pending, and 16 supplementary source files.

The [Scenario authority role audit](scenario-authority-role-audit.json) verifies
23 unchanged source bodies against their 69 source/review/stage byte and hash
references: 14 are live and nine contained historical authorities. These
concrete task inputs are distinct from general coding guidance. All23 remain
pending source-claim reconciliation: integrity does not prove RAW, setup
fidelity, tactical quality or context benefit. Their bytes and existing
acceptance/history contracts were preserved.

The [level1–8/level1–9 baseline crosswalk](level18-level19-baselines-reconciliation.json)
retires two dated accounting snapshots (6,946 original bytes,11 overlapping
groups). Current inventory, mining-frontier and coverage owners replace their
duplicated counts and stale absence lists; original historical command results
remain history rather than current verification. Existing level9 denominator
validation was inspected. Neither file had recorded A exposure in either task,
and the bundle rule selected C. No game rule, runtime algorithm, structured
report or acceptance stage changed. Corpus counts are102 completed authored
source passes and139 pending. Link and ledger checks pass.

The [level<4 choice-closure projection receipt](lt4-choice-closure-reconciliation.json)
removes the 7,872-byte generated Markdown while preserving canonical JSON
bytes and all existing modes/strict blocker checks. The public check now uses
the already-tested shared digest helper; `--render-reports` explicitly recreates
byte-identical Markdown. The saved old script fails without that file, the new
default passes, and an actually corrupted receipt fails. No CI stage was added.
The [five paired diagnostic measurements](lt4-check-cost-samples.json) observed
median standalone wall time224.47→251.95ms (+27.47ms, about12.2%) and CPU
229.39→284.04ms. Shared-host noise, five pairs and standalone Node invocations
limit this result; it is not a whole-CI or production timing comparison.

This projection is not semantically closed: its literal “future character-sheet
spell-access owner” metadata is contradicted by existing creation parsing and
finalization owners. Those strings remain in unchanged structured report data
and require repair/qualification rather than a new instruction. Counts are
102 completed authored source passes,138 pending,30 completed projection
passes and five deleted projections with semantic subclaims open.

The [selection-ownership repair](lt4-selection-ownership-enforcement.json)
replaces that stale future-owner child with a structured reference to the
existing canonical kernel obligation and its runtime files. Obligation identity
and actual owner paths remain distinct. With the canonical obligation removed,
the saved old checker passes strict mode with0 blockers; the new checker
rejects with3. Restoring the record passes. One positive and five negative
ownership cases now run through the existing unit-profile self-test; no CI
stage or per-case process was added. The public unit-profile check passed
498 Units/302 profiles, and focused continuation qualified the final self-test
hook without repeating its unchanged normal-report stage.

The generated report was explicitly rewritten from v1 to v2 in a separate
write operation; its19 targets and all nonownership facts are unchanged. No
compatibility reader or automatic load migration exists. The earlier exact
Markdown/JSON reproduction and timing receipts describe the projection-only
`bbc0570f0` stage; this subsequent metadata repair intentionally changes the
three ownership facts and is outside that timing sample. Other existing RAW
line-range drift is diagnostic, not a basis for claiming rule support or for
expanding this ownership repair. There are34 scoped engineering obligations,
not an exhaustive unique-rule count.

Hosted [Raw Swarm run47630012580](https://github.com/dearlordylord/5e-quint/actions/runs/47630012580)
passed on published`38fe9a074`:300 tests in seven files plus497 in37 files.
All14 consumer-distribution cases passed, including the typed-consumer, frozen
source and replay case, which also asserts the public declaration measure
against the committed reviewed manifest. The reminder and guide receipts now
include this separate exact-head qualification. Its261,699ms integration time
is unpaired, not a cost comparison. The original local timeout/137 remains
failed. Other workflow lanes and final task-wide qualification are separate.

The [level-five/six MCP vertical reconciliation](l5-l6-mcp-vertical-reconciliation.json)
retires two dated decision plans (19,102 bytes;22 source groups). Their creation,
durable sheet and battle handoff steps already have executable MCP helpers and
real client/server tests. The receipt names the exact helpers and limits: sheet
Expertise is separate from the inherited battle act; snapshot checks do not
prove all internal effects or independent MBT properties. Historical alternative
selection and task-status advice are retired, without cancelling feature work.
No runtime, Unit, Surface or acceptance gate changes. Existing tests were
inspected, not rerun as fresh qualification for a Markdown-only deletion.

The [four spell-boundary notes reconciliation](spell-boundary-notes-reconciliation.json)
retires obsolete Sleep/Command/Starry Wisp implementation blockers and the
duplicate Darkness point-origin decision. All original nonheading claims have
source spans and hashes. Current Unit claims, typed effect/target/command APIs
and named positive/negative tests own the finite acceptance requirements.
Darkness object-origin admission remains rejected; the deferred claim stays
canonical. This source pass changes no game behavior, infers no universal
architecture enforcement and does not cancel independent work. The active
Command atomic replay specification now links directly to executable tests.

The [falling, light and chained-attack note reconciliation](spell-event-light-chain-notes-reconciliation.json)
retires three more historical implementation plans. Existing typed event,
outline/emitter and chained replay APIs plus named positive/negative tests own
finite acceptance requirements; old absence/deferment claims are superseded.
The receipt distinguishes inspected assertions from unexecuted model/runtime
owners. Canonical Unit claims retain support scope, and caller facts remain
distinct from map derivation. No runtime behavior or mandatory check changes.

The [Cleave/Topple reconciliation](cleave-topple-notes-reconciliation.json)
retires the old Sap-only/missing-runtime plan. Current profile claims, derived
Topple save DC, optional-use procedures, signed Cleave damage tests and the
existing per-turn reset property own finite acceptance invariants. Canonical
selected Unit facts and caller spatial witnesses remain distinct. No runtime
change or fresh broad qualification is claimed by this source retirement.

The [Warlock/companion retirement](warlock-companion-reconciliation.json)
completes the preceding partial source pass and removes the four historical
notes. Character-to-Battle projection and integration assertions resolve the
initially unlocated Pact Blade and Tome selection owners. Two exceptions
receive no enforcement credit: the old no-tombstone proposal is superseded by
typed/tested durable settlement, and later atomic Tome reconjuration remains
unverified. Neither source retirement closes an independent live obligation.
Current canonical registries, scenario inputs and their acceptance criteria
remain. Counts measure source disposition, not whole-feature implementation.

The [optional-input source pass](optional-input-reconciliation.json) retires the
24,799-byte historical audit with all60 signature rows mapped. Current required
inputs, discriminated resolution and admission boundaries own finite signature
constraints; seven old refactored names are gone. Per-signature independence
assessments are design judgments, and the retained syntactic scanner is diagnostic.
No global optional-parameter prohibition or new enforcement is claimed. Both
frozen A cohorts never directly opened this body; C wins at bundle level only.

Current inventory totals supersede dated checkpoints above:398 files (346
original plus52 supplementary),5,393 overlapping source groups,43 scoped
engineering obligations,136 completed authored source passes and104 pending.
Thirty-two removed projections have completed source passes; three retain semantic
subclaims. Full retained-text qualification, final paired check cost, reviewer
convergence and task-wide qualification remain open.

The main architecture's old root-policy link is corrected after root pruning.
Its [identity checker](../check-authored-id-dispatch-boundary.cjs) owns recognized
selectors and explicit exemptions; battle runtime owns its execution boundary.
The main-architecture receipt no longer names the63-byte root as a RAW or identity
policy destination. This closes a misleading crosswalk, not universal semantic
identity flow or RAW-traceability enforcement.

The [Surface manual diagram](surface-manual-diagram-reconciliation.json) source
pass removes repeated schema/admission/reducer/table diagrams. The actual
installer API and inspected assertions keep authored Unit/Stat Block inputs,
mechanics admission, runtime catalogs and presentation facts distinct. Broad
identity-flow, ownership and publication rules retain their canonical owners
and explicit enforcement gaps; the diagram's removal does not close them.

The [terminal-disposition repair](migration-ledger-terminal-disposition.json)
fixes a report defect: current rows previously displayed initial retention
checkpoints instead of the recorded final pruning decisions. The existing
regression test rejects the old renderer on the real20-entry root receipt; the
fixed renderer prioritizes terminal decisions, preserves initial history and
keeps the legacy fallback. Eight obligation descriptions no longer claim their
removed source prose remains retained. No engineering parent is newly closed.

The [Surface publication-delta reconciliation](surface-publication-delta-reconciliation.json)
removes the historical rationale and stale runtime-support snapshot. Existing
certificate discriminants, pinned production authority, exact comparisons and
positive/negative tests own finite evidence checks. The package README now links
to the verifier itself. This source pass neither refreshes the frozen certificate
nor promotes its optional diagnostic into acceptance, and receives no credit
for human review or faithful game-rule implementation.

The [Surface direct-import continuation](surface-readme-reconciliation.json)
uses a real production file under ordinary root ESLint to demonstrate a static
template bypass before fixing the existing rule. Its15 focused cases now cover
bare/relative/escaped template imports and template require, allowed imports,
unchanged integration roles and manifest checks. Only the corresponding duplicate
README paragraph is removed; full README source reconciliation stays pending.
This extends the existing dependency obligation, without a new policy registry,
mandatory stage or semantic ownership guarantee.

The [product skill delivery/source audit](public-product-skill-delivery-audit.json)
registers36 previously omitted non-Markdown sources: plugin discovery metadata,
MCP handshake/workflow guidance, descriptions and response/schema instructions.
The original346-path completion denominator does not change. The table now has
398 file records, including52 supplementary entries. The AST discovery is bounded
and misses named/positional producers; four such producers are separately added.
Discovery is neither complete claim classification nor model-visible exposure.
The public skill, its historical snapshots and remaining inline bodies stay open.

The Surface README continuation inventories all original nonempty/nonheading
lines as54 source groups and removes reviewed type/API/command duplication.
The remaining11,585 bytes retain explicit unqualified or under-enforced claims,
not a completed source pass or a measured winning bundle. The original source
stays pending, with119 completed authored files and121 pending. Current receipt
owners follow removed descriptions into actual schema/manifest/check owners;
frozen experiment inputs and scores are unchanged.

The [public skill source-group inventory](public-product-skill-reconciliation.json)
classifies 61 overlapping groups across the canonical 7,518-byte skill and two
4,250-byte historical copies. All three original bodies are currently restored/unchanged. All three
source passes remain pending: candidate code/test owners are discovery pointers,
not qualified enforcement. Conversation judgments, current-operation identity,
actual model exposure and player-workflow benefit still require evidence.
Duplicated workflow/tool-description strings do not count as executable checks;
the frozen coding-task scorecards remain unchanged.

Production selection/transaction guards own the cancellation constraints, and
the existing five-case MCP suite passed. The223-byte Skill deletion candidate
was restored when the existing publication validator rejected its changed source
digest. Historical static predictions remain unchanged; they are not new
activation evidence. Final Skill pruning/retention remains open, and static
requalification is deferred until that candidate is stable. The focused
12.55-second cancellation run is not a paired cost comparison.

The [QNT forest ADR reconciliation](forest-qnt-adr-reconciliation.json) inventories
28 original source groups and reduces the ADR from 7,961 to 1,816 bytes. Existing
closure/storage self-tests and the public gate pass; seven computed-oracle
exceptions remain. Budget/leaf/protocol vocabulary restatements and unqualified
historical timing narratives are removed. The old complete-three-gates claim is
withdrawn; calibration joins and arbitrary witness semantics remain open. Five
retrospective citations pin the original Git object so historical evidence does
not silently point at rewritten lines. Retained judgments and the concise
admission contract have no independently qualified text benefit; source status
remains pending and completed-source counts do not increase.

The [local line-citation check](local-citation-bounds-enforcement.json) extends
the existing Markdown-links stage after the old checker accepted 13 actual
out-of-bounds citations. The enhanced checker rejects all 13 before repair;
historical objects and replacement span bounds were verified locally. The old
function also fails the new regression assertions. Existing self-tests, the
public checker and focused ESLint pass. Named headings, in-bounds relevance and
external URLs remain outside this check. Five alternating standalone pairs on
the same repaired tree measured 85.76→204.04 ms median wall (+118.28 ms, about
138%) and 95.14→197.41 ms child CPU; all ten measured runs passed. These exclude
pnpm and the separate self-test process and do not qualify whole-CI cost.

The citation-check wall ranges overlap (before 71.22–251.04 ms; after
120.79–264.62 ms). The median difference is descriptive; this small shared-host
sample does not establish a stable 138% regression or its cause.

The [Shared Algebras source inventory and boundary repair](shared-algebras-readme-reconciliation.json)
classifies 45 original groups and reduces its README from 10,656 to 1,007 bytes.
Canonical action-restriction schemas move from Surface into shared game facts;
Surface references that same definition and the pure resource reducer consumes
it directly. Three strict JSON Schema documents and 24 decode outcomes are
byte-identical. The existing dependency lint rejects Surface imports in four
named pure algebras while permitting explicit adapters elsewhere. Five new
rejection groups fail with the old rule; all 21 rule tests and 42 existing
reducer tests pass, along with affected Shared/Algebras/Surface typechecks.
This extends the existing import obligation: 35 scoped obligations remain.
Broader purity, coverage completeness and retained-policy benefit remain open;
completed-source totals do not increase.

The [type-level dice research retirement](type-level-dice-research-reconciliation.json)
removes a 21,192-byte independent exploration after classifying 61 original
source groups. The source explicitly labels its proposed compiler experiment
unimplemented and independent of application architecture. No type-level PRNG,
new compiler benchmark or security/statistical assertion is delivered or
credited. Existing runtime DRDice sampling is unchanged. Both frozen A cohorts
made zero direct reads/body injections of this file; C wins at bundle level,
without an individual-file causal claim. No retained tracked Markdown backlink
required repair. This completes one historical source pass: 120 complete and
120 pending original authored sources; broader goal obligations remain open.

The existing complete ESLint rule self-test command passed **110/110** cases
on the current import-rule implementation (22.117 seconds, unpaired). This
qualifies the combined rule delta, not final task-wide milestone or paired
combined cost. Scope review preserved RAW behavior (same schemas/unchanged
reducers), authored Surface facts and Unit identity, one canonical shared
contract, and explicit adapter boundaries. Initial missing/unused imports were
repaired before affected typechecks and focused lint passed. General purity
and the remaining corpus obligations are still open.

The [follow-up plan repair](unit-follow-up-plan-enforcement.json) adds the 36th
scoped obligation. The old validator accepted invented task IDs in all80
progression follow-ups when the recommendation began with “Promote”. The new
check derives assignment from the canonical Unit claim, rejects those80
forgeries, and explicitly preserves all80 as unassigned backlog. Repeated
progression recommendations become a short display of that state. Assignment
is separate from implementation and runtime support. This reuses the existing
inventory gate; other narrative cells and all five projection semantic passes
remained open at that checkpoint; the later LT4 review below completes one source pass. Final combined cost and task-wide qualification remain open.

The [Opaque Oracle architecture pass](opaque-oracle-architecture-reconciliation.json)
removes6,559 bytes of duplicate implementation narrative. Existing schema,
admission, production-composition, distribution, transport and atomic-corpus
controls remain unchanged. The canonical Cleanroom role and authored-identity
policy retain their existing owners; README navigation links directly to them
and the Trace schema. Neither frozen A cohort opened this body; deletion follows
the C bundle rule, without a per-file causal claim. No runtime change, new check
or repeated execution of unchanged Oracle tests is claimed. Original authored
source totals are now121 complete and119 pending; the overall goal remains open.

The [shared-contract integration repair](shared-contract-integration-repair.json)
records three dependent artifacts missed after moving the schema owner. The
unused Surface import exceptions are removed, the continuation descriptor is
regenerated, and the declaration manifest changes only after actual diff review.
Four fresh strict declaration emissions substituted into the independently
verified prior tree reproduce CI's entire419-file content ledger exactly, with
a225-byte net change. Public inspection then passes. This is scoped
reconstruction backed by CI byte identity, not a fresh full local typecheck.
Two full local diagnostic attempts failed: controlled cancellation after19minutes
(exit137) and a600-second retry timeout (exit124). Both left no observed children
and no cgroup OOM events. Matching CI's8GiB setting did not establish a fix or
a performance result. Hosted declaration/distribution qualification on the next
head and final combined check-cost measurement remain open.

The [LT4 canonical-input repair](lt4-canonical-report-inputs-enforcement.json)
adds the37th scoped obligation. Nineteen duplicate anchors now derive from
complete provenance in the record found by Unit identity, including Defense's
different filename and multi-passage species sources. A changed canonical
provenance value passed the old check; it now rejects the stale report.
The persisted invocation mode also made strict checking fail with0blockers.
The v3 report excludes CLI policy: default and strict now check the same bytes,
while a missing canonical owner still produces3strict blockers. Existing
admission facts and all19 targets are unchanged. Fixed renderer instructions
and unlinked activation advice are retired; strict remains opt-in. No new stage.
This completes the original LT4 source review, bringing removed projection
source passes to31, with4semantic bodies open. Canonical RAW range correctness
and whole runtime support remain unqualified at their existing owners.

Historical RAW report: [complete source reconciliation](raw-coverage-narrative-reconciliation.json).
1,725 duplicate workflow reasons become canonical closure tags; existing requirement
backlinks remain. Historical review attestations are data, not proof of sound review.

SDK inventory planning advice: [scoped pruning](sdk-inventory-advisory-pruning.json).
Structured task/lane/owner/RAW/seed facts remain. Full assertion coverage is open.

Metric meanings: [duplicate-description removal](unit-metric-description-pruning.json).
Existing metrics expressions and key-coverage check remain the executable owners.

Linux runner instructions: [source reconciliation and retry-admission gap](linux-runner-readme-reconciliation.json).
Existing portable snapshot/container-plan controls retain the finite guarantees;
end-to-end platform diagnostics remain opt-in.

Wayfinder map frontier: [scoped conversion and open write protocol](issue-tracker-reconciliation.json).
The read-only native selector validates roles and excludes assigned/closed/blocked
children in native order. It does not reserve tasks or enforce later agent actions.

[Inventory wording checks](inventory-wording-guard-removal.json) removes two
English-substring predicates from the Unit inventory validator. A wording-only
negative sentence previously rejected an otherwise valid supported row. The
canonical report is byte-identical; its actual authored grant/runtime owners and
four existing behavior tests remain. The public self-test/producer passes with
498 Units and 302 profiles. Future recommendations and broader report semantics
remain open; no new mandatory gate or game behavior is introduced.

[Unit report advisory copies](unit-advisory-pruning.json): delete 26,094 recommendation
fields across 25 JSON projections. Complete 38-file comparison preserves every other
value and array order. Batch intent, acceptance and canonical follow-up plans remain.
This reduces generated output by 4,701,943 bytes; context exposure and whole-report
semantic qualification are separate, still-open questions.

[Surface free-cast ownership repair](surface-runtime-support-gap.json) removes
the exhibited three-record support table. Surface reads authored grant pairs;
Battle admits its resource shape; Sheet requires an explicit caster-save benefit.
The existing identity-dispatch check loses its types.ts exception and rejects
the real old table with direct or aliased exports. This is a scoped repair;
the broader Surface source pass remains open.

[Request metrics review binding](request-metrics-review-binding-repair.json): the
configuration declaration relocation invalidated one disclosure source SHA. The
remaining 11,091 bytes, including all logging/metrics behavior, are byte-identical.
Only that binding is refreshed; fourteen focused tests pass. Current MCP
package-only coverage qualification is recorded separately.

[Assumptions A88/A89 source pass](assumptions-runtime-reconciliation.json) removes
995 bytes of procedural restatement after mapping existing runtime owners and
passing four selected cases. Five source groups are classified; the remaining
assumptions, hit/damage clauses and rationale retention remain open. The file
stays pending, so the completed-source count does not increase.

[Raw Swarm pilot authorization](raw-swarm-operations-reconciliation.json): two
historical permission/time-window groups are removed from active instructions.
The original record remains in Git; no current campaign authority, workflow or
runtime capability is changed. The same receipt maps replay certificate fields,
exact call counts, immutability, model admission and deterministic inventory to
existing code and tests. Removing those restatements saves another 3,010 bytes
across OPERATIONS and README; the human campaign assignment stays open. Twelve
replay/input cases and ten selected lane boundary/scanner cases pass. Native
security and the remaining operations source pass stay open.

[Manual protocol retirement](manual-exploration-protocols-reconciliation.json)
locates every original nonblank line of both manuals, with 79 semantic groups
and structural headings. The two README navigation records are explicitly
located at candidate63a068424 rather than given invented825 source positions.
Ten proposed manual coordination/evidence controls remain identified as unimplemented
and retired with those workflows; none is presented as a code migration. Both
files fail the explicit earned-retention default; the frozen C decision applies
to coding bundles, without an individual-manual or installed-client effect claim.

[CI repair](surface-integration-ci-repair.json) identifies both actual599 failures,
focused repair evidence, unchanged acceptance policy, the only removed baseline
entry, and the40-byte export-only declaration delta. The earlier Surface declaration
reconstruction is a checkpoint superseded by this follow-up, not hosted emission
proof. Subsequent exact-head CI and final combined task qualification remain open.

[Complete Raw Swarm README reconciliation](raw-swarm-readme-reconciliation.json)
locates all original nonblank source lines in 92 semantic groups or structural
headings. The README now contains only owner navigation required by the operator.
Existing code owners retain their contracts; generic judgments are retired, with
no individual-document causal claim and no new mandatory check.

Correction to declaration evidence: hosted599 passed the native boundary phase
(300 cases in seven files), including 14 consumer-distribution and 30 declaration-cache
cases. Its strict build admitted the preceding exact 8919… manifest before an
unrelated guarded-phase export failure. The full Raw Swarm run still failed.
Hosted8b now passes all 797 Raw Swarm cases and independently admits the current
0867… manifest; final task qualification remains open. See the linked CI repair receipt for exact identities.

[Complete public OPERATIONS reconciliation](raw-swarm-operations-full-reconciliation.json)
locates all public base lines in 194 overlapping semantic groups or headings.
The remaining 70,296-byte manual is deleted; command navigation points directly
to existing owners. Implemented single-controller continuation, frozen-prefix
validation and canonical replay remain distinct from unimplemented multi-controller
routing, private brief isolation and fork execution proposals. Those proposals
are retired as prose, with no implementation credit or cancellation of independent
acceptance obligations. Existing comparison thresholds and runtime gates remain.

The older local ledger has 546 units for this path: 517 match public base text
and 29 withhold local text. Their original hashes and visibility states remain
recorded separately and unqualified. Public source completion does not qualify
those private bodies. No new production behavior, test or mandatory stage is added.

Hosted8b follow-up: Raw Swarm passes 300 native-boundary and 497 guarded cases;
strict consumer declaration admission confirms the 0867… manifest. Workspace
typecheck and all three coverage shards pass. Quality passes complexity and
reaches a missing existing Unit profile owner annotation. Restoring that
machine-readable annotation at the generic grant reader passes the existing
self-test and 498-Unit/302-profile check; a scoped declaration transform remains
byte-identical. The last blocked milestone stages and packed-consumer gate remain
open. QNT run 47678008218 passes. These are correctness observations, not paired costs.

[Navigation and owner reconciliation](navigation-owners-reconciliation.json)
locates the complete public sources of CONTEXT-MAP, plans/README, issue-tracker
and saved-session authorization README in 68 overlapping groups. Their remaining
normative procedures/judgments are retired; short operator-required owner indexes
remain. The existing frontier selector and storage configuration checks retain
their scoped evidence. No GitHub write workflow, external secret lifecycle or
future browser recovery guarantee is newly implemented or claimed. The older
authorization source hashes used final line feeds; this receipt preserves those
hashes and records its explicit normalized line-range hashes separately.

[Admin Mirror plan](admin-mirror-plan-reconciliation.json) has 39 located source
groups. Its 4,895-byte type/architecture restatement is removed. Hosted8b passed
all 24 mirror tests, with every named source owner unchanged; source inspection
keeps projection, authoritative MCP state and UI roles separate. Future durable
observability receives no implementation credit and no new gate.

[Coverage checkpoint](coverage-checkpoint-reconciliation.json) has 14 located
groups. The 3,110-byte dated checkpoint is removed; its declared requirements
owner, GitHub issue227, is independently confirmed open. Its historical thresholds
and counters are not current coverage evidence. Existing configured floors and
source globs remain; passing current coverage shards does not establish the
independent99-percent and zero-complexity-debt targets. The audit does not resume
the frozen coverage program or modify unrelated untracked artifacts.

[Historical offline-kit source ledger](offline-migration-kit-reconciliation.json)
locates every original README line in 33 groups. `prepareMigrationKit` now compares
its fixed historical target against the canonical serving-format constant before
reading the manifest or modifying a checkout. The actual API regression fails
against the old implementation and passes with the guard. Existing captured-module
checks bring the suite to seven cases; current storage/recovery tests pass 20/20.
The existing audit self-test stage runs this suite, without a new stage or
historical conversion build. Current-format offline conversion, readiness, full
disk qualification and external writer exclusion remain separate open contracts.
Operator-only recovery-file retention remains concise and is not automated.

[Migration specification source pass](play-session-migration-spec-reconciliation.json)
locates 45 source groups and consolidates repeated stories/decisions into a
concise accepted contract. Canonical snapshot/history/catalog-reference
restatements have actual code and current test owners. Exact-source offline
conversion to format1, all-save readiness and complete encoding/disk qualification
remain open; the historical4→5 fixture cannot close them. This retires duplicate
text, not the accepted feature or its independent obligations. No new converter,
fixture, gate or runtime check is introduced by this source pass.

[Canonical product Skill minimization](public-product-skill-minimization.json)
removes6,900bytes of optional operating/conversation policy. The618-byte descriptor
retains discovery metadata and one workflow-router sentence because the existing
marketplace/package advertises a Skill. It is a product-compatibility exception
to literal zero Skill files, not a causal retention win. A fresh independent
static review predicted the five current activation cases before parent label
comparison; all five matched. Actual model activation/tool execution remained
zero. Individual text efficacy is unestablished; no third empirical cohort ran.

One concrete mechanic moved from that Skill into the advertised fill schema:
explicit singleTarget/targetList saves now reject area fields already rejected by
the runtime. The real old-schema test failed before repair;35final affected
schema/publication tests pass. Existing source-bound publication validation is
preserved with genuinely fresh evidence of the exact new descriptor, not a
rewritten old attestation. Two historical exported packages remain unchanged and
separately open. Other inline producers and whole-family semantic correctness
remain unqualified.

The public `check:plugin-submission-fast` gate is **not passing**: it reported
8,139issues (139open schema nodes,7,983unreviewed high-risk paths,16stale scope
decisions and one disclosure binding). The [constant-relocation witness](format-constant-disclosure-binding-repair.json)
repairs only that disclosure binding after reconstructing the prior repository
bytes exactly; the other three rate/window owners are unchanged. Its five
existing policy tests pass. The remaining8,138surface findings stay open;
the [matched base/head attribution](plugin-fast-gate-baseline-attribution.json)
now proves identical issue objects and observed nodes; unrelated review hashes
were not renewed. Focused compatibility tests do not establish publication
readiness or final audit completion.

A physical-file audit corrected an older disposition overclaim: the original
review-rule body was reduced, but `.claude/review-rules.md` was not deleted. Its
six residual review/context-cost requirements remain, including the partially
enforced conditional-assignment rule. The source receipt already declared this
unfinished difference from tested C; obligation rows now agree with the actual
file. Classification completion must not be read as full prose retirement.

The [distribution ledger](distribution-reconciliation.json) locates all 24 source
groups. Version grammar, matching manifests, clean checkout, verified tarball
identity, retry receipts and registry admission stay in `scripts/distribution/release.mjs`
and its existing tests; packaging and import topology stay in `build.mjs` and
`check.mjs`. External shared-platform activity and publication interpretation
remain explicit residuals. No new release behavior, stage or consumer promise.

The [complete tool-context result repair](tool-context-complete-result-repair.json)
moves actual byte measurement into the existing SDK-validated report CLI. The
previous implementation omitted nextCursor and \_meta, demonstrated as181instead
of243bytes by a valid synthetic capture. The same fixture rejects SDK normalization dropping38bytes of advertised
securitySchemes. Measurement uses validated original JSON; the ordinary MCP
regression now passes.
This does not automate capture or require a baseline report on every PR; that
parent remains retained and open. No new budget, mandatory stage or game rule.

The [mandatory context-accounting follow-up](tool-context-mandatory-accounting.json)
closes that invocation parent for all four current catalogs. Existing protocol tests
check raw wire metrics and payload digests, while the existing Quality step emits
changed-tool before/after sizes against the PR base or push-before. The first base
was independently captured at825; its four artifacts exactly match the candidate.
Three cheap controls and four existing live-catalog cases pass without snapshot
updates. MCP Context Cost prose is removed; five other review parents remain.
These byte counts and single-run test durations are neither token measurements
nor a paired estimate of added CI cost. Whole-audit qualification remains open.

The [wait/resume research source pass](wait-resume-research-reconciliation.json)
retires the optional15,098-byte dated vendor note after38 source dispositions.
Neither frozen A cohort opened it. Its future integration alternatives and
prototype suggestion were explicitly non-authoritative and unselected; deleting
them implements no wake feature and cancels no independently accepted contract.
No new tests or gate are warranted for this source retirement.

A [live source/setup drift probe](scenario-source-setup-drift.json) found that
the canonical Goblin/Skeleton input requires60feet and theater of mind, but
the ready setup and its existing test use adjacent geometry cells. The actual
setup API returns an enemy-within-five-feet witness; the source-derived
assertion fails. A second direct relation probe measures5feet and geometryDerived
from the actual setup, against authored60feet. This is unresolved input correspondence, not a prose
restatement or a completed migration. Scenario source counts remain unchanged.

The tracer initial-state child is now repaired: one parsed60-foot Table answer
feeds both directions, and the ordinary SDK test verifies the actual relations.
Original scenario and RAW review bytes stay fixed. Geometry-dependent tests use
an explicit adjacent fixture. The related run passes55cases and times out only
in an existing15-second catalogue CLI case; the identical isolated case also
times out on base825. The public CLI completes with all14live records and the
corrected tracer metadata. No timeout is raised or full-green claim made.
The [receipt](scenario-source-setup-drift.json) records43rd scoped obligation
and all failed/passed evidence; scenario source-pass counts stay136/104.

## Level-five accounting snapshot

The [source receipt](level5-accounting-reconciliation.json) maps all293 original
lines into182 groups; it records original47,795 bytes and immutable source spans.
The [check receipt](level5-spell-access-completeness.json) identifies two scoped
obligations: exact source denominators and SDK seed owner admission. Missing or
duplicate class paths fail even when110 rows and42 spell identities remain; a
missing unseeded feature fails even when all28 rows and existing seeds survive.
Fourteen focused Node cases and the normal inventory gate pass. No new CI stage,
parser, runtime state, or spell support was added. Canonical data and five missing
SDK paths remain unchanged; progression source reconciliation is separate.

The retired `INDUCTIVE_PROOF_SPIKE.md` has a complete [source receipt](inductive-spike-reconciliation.json): existing lane classification and formal invariant owners replace the report. The tentative initiative proof-shaping suggestion remains unimplemented; historical simulation statements are not current proof evidence. No executable or formal inputs changed.

`authored-scenario-initial-relations` qualifies four initial actor/distance contracts in the existing Raw Swarm setup test file. Its [receipt](scenario-initial-relations-reconciliation.json) records the failing95-foot control, canonical source hashes, the23 task-input bodies, actual observed runtimes and limits. Setup correspondence does not prove later Dodge, range, Disengage or multi-turn execution outcomes.

`death-saving-throw-witness-oracle-sync` compares four literal projections to QNT-computed results without copying expected outputs. `qnt-dotted-import-closure` repairs an actual path omission in the shared closure check, demonstrated by the existing over-budget self-test. The [retired research receipt](witness-literal-reconciliation.json) accounts for all86 original lines and preserves the broader unimplemented limits; checks landed in35e55f26c before prose deletion.

## Historical research and open deployment contracts

The [SRD comparison receipt](srd-comparison-reconciliation.json) records exact
source spans for the retired extraction report. Its fourteen groups concern a
historical experiment. The sibling defect index retains DX-006 and DX-007 as
recorded unresolved presentation findings. No source correction is claimed.

The [Incursion receipt](incursion-research-reconciliation.json) separates external
implementation descriptions from local procedure, artifact, application, and
trace requirements. Existing narrow obligations do not close those broad parents.
The [Glama receipt](glama-research-reconciliation.json) maps local HTTP and owner
checks to existing tests. The operations README retains the provider adoption
conditions. The four selected local tests passed on 334a15561. They do not prove
live provider privacy, routing, durability, or unrelated-account isolation.
Both source files remain pending. The source-pass count is 152, with 88 pending.

## Scenario execution beyond initial setup

The [shared execution receipt](scenario-shared-execution-reconciliation.json)
adds Help and two-Wolf actor/distance contracts to the existing four cases.
`authored-scenario-turn-attack-frontier` also resolves actual Dodge, End Turn,
and the following ranged target selection through typed runtime APIs. The
attack-roll frontier requires Disadvantage while the same unmodified setup
without Dodge has no roll-mode constraint. This is one finite scenario path.
A controlled ordinary-Dodge mutation leaves all six initial cases passing and
fails the new execution case. Restored source passes all seven selected cases.
No damage resolution, general lifecycle proof, live-player adherence, or
scenario source-pass completion is claimed. The SDK-player tsconfig excludes
test files. Focused Vitest and ESLint results are not a new semantic compiler run.

The [native-result API migration](scenario-native-result-reconciliation.json)
encodes one bounded connascence claim: scenario successor admission accepts the
native battle result with its effect payload. All 16 existing calls were migrated;
separate session/effect arguments are rejected by compiler contracts. The owner
file passed 41 tests, and the subsequently corrected compiled fixtures passed the
affected test and SDK compiler. Native fields remain optional and structural;
this does not prove provenance or close the general connascence parent.
The declaration review reused one emitted artifact: only the scenario-session
API declaration changed, reducing the same 422-file tree by 60 bytes. No new
mandatory stage, dependency, timeout or performance budget was introduced.

The [dice guidance pass](dice-guidance-reconciliation.json) removes five schema
annotations that repeat existing constraints. Existing Effect/AJV negative
cases and protocol tests passed (13 tests across five files). Each of the four
actual catalogs shrank by 329 bytes; only `roll_dice` changed. Removed output
annotations were absent from those catalog entries and earn no delivered-byte
savings. Validation schemas match after excluding descriptions and the root
content-derived output identifier. Three other expressions and the remaining
29 MCP producers remain open; this is outside the frozen Markdown treatment.

The [Character/Battle README pass](character-battle-readme-reconciliation.json)
replaces API enumeration and the stale fixed settlement sequence with links to
code owners. Existing negative tests for Pact capacity drift, mixed slot-source
state and a feature capacity mismatch passed (three selected cases). They use
synthetic Battle context fixtures and do not prove full encounter trajectories.
The direct import prohibition is already enforced by root ESLint; three concrete
Character Sheet import forms were rejected before its sentence was removed.
Universal capacity and semantic ownership requirements remain open; this
file retains pending status rather than receiving completion credit.

The [tactical-space README pass](tactical-space-readme-reconciliation.json)
replaces kernel/API restatements and the uncompiled illustration with links to
types, executable examples and the existing spatial-policy owner. All 53 current
package tests passed in 0.8 s, including malformed inputs and forged/stale preview
rejection. This does not qualify browser execution, networking or every geometry.
Authored source passes are now 153/240; 87 remain pending. Broader architecture
obligations are unchanged.

The [MCP guidance batch](mcp-guidance-batch-reconciliation.json) removes 21
independent plan descriptions and makes the accounting report consume actual
registered tool descriptions. Two regressions reject missing definitions and
check the report owner; two compiler-negative contracts distinguish owned
and retained descriptors. Seven redundant schema annotations and three shape
sentences were also removed. Existing MCP typecheck, operation accounting and
four real catalog cases passed; the later node-test delta passed separately.
Each ChatGPT catalog lost 980 bytes and each regular catalog 1,051 bytes.
The source placeholders earn no tools/list savings. Full captured local replies
are equivalent excluding descriptions after expanding local schema references;
ChatGPT additionally shares one unchanged integer schema. The unchanged
422-file declaration closure passed from cache. Five producer passes remain
partial, and all semantic guidance and other producers remain open. There are
now 56 scoped obligations; source progress remains 153/240 with87 pending.

The nine JSON example contracts in `workflow-guide.ts` now belong to
[`workflow-input-examples.ts`](../../packages/mcp/src/workflow-input-examples.ts):
existing encoded schema types check their shape and existing workflow tests
parse/decode both surfaces. The live Stat Block target test consumes the example
after discovery substitution. The [receipt](workflow-guidance-reconciliation.json)
records six original-example failures, two development corrections, protocol
sentence repairs and the increased tool-result bytes. Canonical procedure
references use production constructors; they are illustrative identities, not
provenance for a live session. The rest of the guide remains a partial pass.

`docs/research/awesome-mcp-submission-readiness.md` is retired with its
[50-group receipt](awesome-readiness-reconciliation.json). Local package/bin
metadata remains in `distribution/mcp/package.json`; the Docker build/start
recipe remains in `operations/public-mcp/Dockerfile`. Published-registry and
Glama readiness are historical unqualified observations, not facts transferred
to those files. Optional submission and competitive-positioning recommendations
are discarded; no new mandatory external gate replaces a speculative listing.

The attribution requirement from `docs/research/srd-attribution-comparators.md`
now has a bounded executable owner: [the checker](../distribution/srd-attribution.mjs)
reads the prescribed statement from the tracked local legal source, and the
existing [packed gate](../distribution/check.mjs) checks `package/NOTICE` from
both archives. [Source dispositions](attribution-survey-reconciliation.json)
keep19 overlapping groups separate from that single obligation. Comparative
notices and legal interpretations receive no enforcement credit. Canonical
legal data, the shipped notice and accepted authoring/release contracts remain.

`docs/research/workflow-churn-audit.md` is retired with its
[scoped reconciliation](workflow-churn-reconciliation.json). The canonical
milestone plan and workspace harness own coverage execution, test-script
ownership and proof opt-outs; the comparator implementation and its existing
oracle tests own the finite Unicode examples. The old report's proposed full
mutation-equality validation was not performed by this retirement. Historical
collector behavior and retired receipt-lane proposals have separate dispositions.
Original measurements and the unresolved historical profiler settlement failure
remain structured history, without current speedup or verification credit.
