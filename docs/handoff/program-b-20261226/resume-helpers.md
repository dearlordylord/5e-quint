# Resume the saved SDK helpers

These helpers use the production SDK with InMemoryTransport and ephemeral local services. They are not deployed-service or connected-MCP play. They contain no saved session handles. Every execution creates fresh sessions and copies actual returned subjects, holes, readyCalls, schemas, and options.

[The artifact manifest](artifact-manifest.json) records original executed/reviewed hashes and published hashes. The only executable publication adaptation replaces an obsolete absolute default checkout with `process.cwd()`. Pass `--repo` explicitly anyway. The published adaptations were NOTRUN. Historical results belong to the original hashes, not a new execution of the archive.

Keep this archive outside the clean product checkout used by `--repo`. Output must also be outside that checkout. Use Node24.22.3 and pnpm10.29.3, exact source HEAD, frozen owning dependencies, existing resource wrappers, and current cross-orchestrator reservations. The helper verifies source/dependency ownership and stability; it performs no install, merge, generation, build, deployment, or machine operation. Clear `DND_ADMIN_MIRROR_URL` and `DND_ADMIN_MIRROR_SESSION_ID` before execution.

## Wizard and Wall

[stage3-choices.mjs](helpers/wizard/stage3-choices.mjs) contains the fresh draft acquisition and progression prefix, so old stage1/stage2 handles are unnecessary. [The decision policy](helpers/wizard/decision-policy.md) and [independent helper review](reviews/wizard-helper-code.md) preserve the accepted choices and fail-closed boundaries.

The last actual execution was on fc6, not final6c9. Both surfaces accepted Wizard9 progression and six ordinary fills, reaching revision7: Soldier, Dwarf, standard array, Dwarvish/Draconic, Neutral Good, and Arcana/Investigation. Actual process exited1 after35.877s because a newly returned `wizard_scholar` / `class_feature_proficiency_choice` family was unknown to the helper. Its current menu required exactly one Arcana or Investigation choice. This was a helper stop, not a production rejection.

No spellbook or preparation choice was submitted. No character was finalized. No Wall battle was played. Both hosts closed and source/dependency hashes remained stable. Do not reuse revision7 or any historical identifier.

Next authorized work is a reviewed helper delta recognizing that actual Scholar family, using its current schema and options. Then replay fresh acquisition and accepted choices. Do not fabricate its executable option IDs or extend support to all unknown families. Wall must be offered in the current spellbook and preparation choices; this helper does not prove its battle consequences.

After review and owning qualification, the command shape is:

```sh
cd "$QUAL_REPO"
# QUAL_HELPERS is the absolute path to this archive's helpers directory.
# QUAL_HEAD is the selected exact 40-character product commit.
# QUAL_OUT is a fresh directory outside QUAL_REPO.
unset DND_ADMIN_MIRROR_URL DND_ADMIN_MIRROR_SESSION_ID
pnpm exec tsx "$QUAL_HELPERS/wizard/stage3-choices.mjs" \
  --repo="$QUAL_REPO" --expected-head="$QUAL_HEAD" \
  --surface=regular,chatgpt --mode=discover --out="$QUAL_OUT"
```

Use the existing owning route and a900second execution bound. This command is documentation, not authorization to start a new B run. It currently stops at the known Scholar blocker until that delta is reviewed.

## Dispel Evil and Good and Pass without Trace

[The prepared driver](helpers/dispel/driver.mjs) received [independent CODE review](reviews/dispel-helper-code.md). Its historical source hash is `87d106fbafa84f0258ea9bbf27236f48b58a057f0daada41d825259d48e9032a`. It was NEVER executed against MCP. Syntax/setup-shape inspection is not spell-play evidence.

The intended future composition is not yet created. It requires current qualified records/Wall plus the exact three reviewed UI files from9ad, followed by composition hashes, two carry reviews, and owning checks. Do not use fc6 with its known type failure or guess a composition SHA.

The helper accepts only the explicit `Unicorn,Skeleton` roster and positive ammunition stock. It copies current catalog IDs, verifies served records against the checkout and Skeleton undead status, and validates the actual advertised stock schema. `--ammunition-per-kind=1` supplies authored arrow ammunition, not fabricated battle answers. No target, distance, willingness, roll, cover, or damage answer is automatic.

Within an already coordinated owner/resource lease, use a fresh private FIFO to prevent immediate stdin EOF:

```sh
cd "$QUAL_REPO"
unset DND_ADMIN_MIRROR_URL DND_ADMIN_MIRROR_SESSION_ID
mkdir -m 700 "$QUAL_CONTROL"
mkfifo -m 600 "$QUAL_CONTROL/commands.fifo"
exec 3<>"$QUAL_CONTROL/commands.fifo"
QUAL_EXIT=0
timeout --kill-after=5s 900s pnpm exec tsx "$QUAL_HELPERS/dispel/driver.mjs" \
  --repo="$QUAL_REPO" --expected-head="$QUAL_HEAD" \
  --surface=regular,chatgpt --mode=interactive \
  --roster=Unicorn,Skeleton --ammunition-per-kind=1 --out="$QUAL_OUT" \
  < "$QUAL_CONTROL/commands.fifo" > "$QUAL_CONTROL/stdout.jsonl" \
  2> "$QUAL_CONTROL/stderr.log" || QUAL_EXIT=$?
exec 3>&-
printf '{"exit":%s}\n' "$QUAL_EXIT" > "$QUAL_CONTROL/process-exit.json"
```

The coordinating caller writes one JSON command per line to the FIFO, after reading the prior actual response. The source lists supported operations near its interactive loop: `discover`, `take`, `answer`, `reaction`, `call`, `inspect`, `endTurn`, and `quit`. Offer and readyCall indices are session-local. Never replay historical indices or opaque identifiers.

Resolve the actual offered Dispel cast on each surface, retain protection/concentration/use cost, and advance the turn. Select the Skeleton's actual melee attack against the Unicorn. Answer only the requested facts. Use advertised `roll_dice` for the requested Disadvantage groups; retain faces without redraws. Resolve hit or miss, damage when applicable, concentration, and the returned aftermath. Merely selecting an attack target is incomplete.

On the later Unicorn turn, cast offered Pass without Trace, retain the actual modifier and use cost, and reach a fresh action-ready menu. Historical accepted self targeting omitted distance0; supplying that unasked distance was a real refusal. If the fresh menu offers Hide/Stealth, resolve its real check and demonstrate the engine's +10 contribution. If it does not, preserve that limit. An advertised hide tool, raw d20 with caller-added10, character query, or an Owl's Help mention is not an offered Unicorn Stealth check.

End through the actual offered routes, then send `{"op":"quit"}`. Require exactly one successful end_battle per retained battle, followed by read_play_session state none, and natural process exit. Every refusal, timeout, signal, duplicate-menu failure, or cleanup failure remains visible. The helper's receipt has `automaticConsequenceQualification:false`; the caller must bind the actual protected attack and post-Pass menu sequences separately.

## Historical prefix driver

[The shutdown-corrected prefix driver](helpers/prefix/driver.mjs) preserves the prior finite roster and caller-driven protocol. Original hash `9314173cad8799f782a6624f875261de0fde6e2dc966e210d34381a2ad2e1701` had natural shutdown evidence, with duplicate-menu failures retained as exit1. The earlier product prefix's cleanup followed by SIGINT130 remains failure evidence. Neither helper cleanup nor a successful cast projection establishes full spell readiness.
