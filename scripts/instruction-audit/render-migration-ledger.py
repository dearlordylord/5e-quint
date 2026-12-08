"""Render recorded source dispositions; this does not qualify enforcement."""
import csv
import json
import sys
from pathlib import Path

DIRECTORY = Path(__file__).resolve().parent
FIELDS = [
    "record_kind", "source_path", "source_bytes", "source_lines", "classification", "concept",
    "destination_or_disposition", "scope_or_limit", "source_status", "receipt",
]


def compact(value):
    return value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)


def current_source_bytes(path):
    source = DIRECTORY.parent.parent / path
    try:
        return source.lstat().st_size
    except FileNotFoundError:
        return 0


def classification_category(value):
    category = {
        "restates-code-or-types": "restates-code",
        "Restates code or types": "restates-code",
        "Mechanically enforceable": "mechanically-enforceable",
        "Irreducible judgment call": "irreducible-judgment",
    }.get(value, value)
    if category not in {"restates-code", "mechanically-enforceable", "irreducible-judgment"}:
        raise ValueError(f"Unrecognized recorded classification: {value}")
    return category


def recorded_rows(value, context, pointer, dispositions):
    if isinstance(value, list):
        for index, child in enumerate(value):
            yield from recorded_rows(child, context, f"{pointer}/{index}", dispositions)
        return
    if not isinstance(value, dict):
        return
    local = dict(context)
    for key in ["path", "sourceLines", "sourceSha256", "sourceUtf8Bytes"]:
        if key in value:
            local[key] = value[key]
    source = value.get("source")
    if isinstance(source, dict) and "path" in source:
        local["path"] = source["path"]
        for key in ["sourceLines", "sourceSha256", "sourceUtf8Bytes"]:
            if key in source:
                local[key] = source[key]
    if isinstance(value.get("classification"), str):
        classification = classification_category(value["classification"])
        destination = {
            key: value[key] for key in [
                "owners", "owner", "ownerOrDisposition", "code", "tests",
                "structuredOwners", "disposition", "proseDisposition",
                "obligationDisposition", "obligationIds", "sourceRole", "status",
            ] if key in value
        }
        if "terminalProseDisposition" in value:
            if "proseDisposition" in value:
                destination["initialProseDisposition"] = value["proseDisposition"]
            destination["proseDisposition"] = value["terminalProseDisposition"]
        if "dispositionRef" in value:
            reference = value["dispositionRef"]
            if reference not in dispositions:
                raise ValueError(f"Unknown disposition {reference} at {pointer}")
            destination["sharedDisposition"] = dispositions[reference]
        yield {
            "record_kind": "source-disposition",
            "source_path": local["path"],
            "source_lines": compact(local.get("sourceLines", "")),
            "classification": classification,
            "concept": compact(value.get("concept", value.get("claim", value.get("sourceText", value.get("id", value.get("disposition", pointer)))))),
            "destination_or_disposition": compact(destination),
            "scope_or_limit": compact({
                key: value[key] for key in [
                    "qualification", "qualificationLimit", "executionQualification", "limits", "closed"
                ] if key in value
            }),
            "source_status": local["source_status"],
            "receipt": pointer,
        }
    for key, child in value.items():
        # Source metadata is context, not a second claim tree.
        if key != "source":
            yield from recorded_rows(child, local, f"{pointer}/{key}", dispositions)


def receipt_rows(document, context, receipt):
    dispositions = document.get("dispositions", {})
    yield from recorded_rows(document, context, receipt + "#", dispositions)
    concepts = document.get("concepts")
    ranges = document.get("sourceRanges")
    if not isinstance(concepts, dict) or not isinstance(ranges, list):
        return
    source_context = dict(context)
    source = document.get("source", {})
    if isinstance(source, dict) and "path" in source:
        source_context["path"] = source["path"]
    for index, source_range in enumerate(ranges):
        first, last = source_range.get("startLine"), source_range.get("endLine")
        references = source_range.get("concepts")
        if (type(first) is not int or type(last) is not int or
                first < 1 or last < first or
                not isinstance(references, list) or not references):
            raise ValueError(f"Invalid source range at {receipt}#/sourceRanges/{index}")
        for reference_index, name in enumerate(references):
            concept = concepts.get(name) if isinstance(name, str) else None
            if not isinstance(concept, dict) or not isinstance(concept.get("classification"), str):
                raise ValueError(f"Unknown classified concept {name!r} at {receipt}#/sourceRanges/{index}")
            yield from recorded_rows(
                {**concept, "sourceLines": [first, last]}, source_context,
                f"{receipt}#/sourceRanges/{index}/concepts/{reference_index}", dispositions,
            )


def rows():
    progress = json.loads((DIRECTORY / "corpus-progress.json").read_text())
    supplement = json.loads((DIRECTORY / "source-format-supplement.json").read_text())
    sources = list(progress["files"])
    for source in supplement["files"]:
        sources.append({
            **source,
            "status": source.get("status", "supplementary: " + source["disposition"]),
        })
    grouped = {}
    by_path = {source["path"]: source for source in sources}
    if len(by_path) != len(sources):
        raise ValueError("Duplicate file across original and supplementary inventories")
    for source in sources:
        yield {
            "record_kind": "file-inventory",
            "source_path": source["path"], "source_bytes": source["bytes"],
            "source_lines": "", "classification": "",
            "concept": "Inventory status only; not an independently classified claim.",
            "destination_or_disposition": compact({"currentSourceBytes": current_source_bytes(source["path"])}),
            "scope_or_limit": "Original tracked inventory or supplementary format; current bytes use filesystem entries, with deleted files zero and symlinks counted as link text. Alias is not a second body.",
            "source_status": source["status"],
            "receipt": "corpus-progress.json" if source in progress["files"] else "source-format-supplement.json",
        }
        if source.get("receipt"):
            grouped.setdefault(source["receipt"], []).append(source)
    for index, source in enumerate(supplement["files"]):
        if "classification" in source:
            yield {
                "record_kind": "source-disposition",
                "source_path": source["path"], "source_bytes": source["bytes"],
                "source_lines": "whole supplementary metadata/fixture record",
                "classification": classification_category(source["classification"]),
                "concept": source["role"],
                "destination_or_disposition": source["disposition"],
                "scope_or_limit": source.get("limit", ""),
                "source_status": by_path[source["path"]]["status"],
                "receipt": f"source-format-supplement.json#/files/{index}",
            }
    for receipt, sources in sorted(grouped.items()):
        document = json.loads((DIRECTORY / receipt).read_text())
        context = {
            "path": sources[0]["path"] if len(sources) == 1 else "",
            "source_status": "; ".join(sorted({s["status"] for s in sources})),
        }
        for row in receipt_rows(document, context, receipt):
            if not row["source_path"]:
                raise ValueError(f"Missing source owner at {row['receipt']}")
            if row["source_path"] not in by_path:
                raise ValueError(f"Unknown inventoried source at {row['receipt']}")
            row["source_bytes"] = by_path[row["source_path"]]["bytes"]
            row["source_status"] = by_path[row["source_path"]]["status"]
            yield row


def validate_claim_authority(claim, dispositions):
    authority = claim['authority']
    allowed = {
        'restates-code': {'copied-code-or-history'},
        'mechanically-enforceable': {'accepted-existing-contract', 'superseded-proposal'},
        'irreducible-judgment': {'retired-guidance'},
    }
    assert claim['classification'] in allowed
    assert authority in allowed[claim['classification']]
    disposition = dispositions[claim['dispositionRef']]
    assert disposition['authority'] == authority
    if authority == 'accepted-existing-contract':
        owners = claim.get('owners', disposition.get('owners'))
        assert isinstance(owners, list) and owners
        assert all(isinstance(owner, str) and (DIRECTORY.parent.parent / owner).is_file() for owner in owners)


def validate_private_unit_dispositions(document, legacy_records):
    expected = {row['unit_id']: row for row in legacy_records
                if row['source_visibility'] == 'local-source-text-withheld'}
    units = document['units']
    assert len(units) == len(expected)
    assert len({unit['id'] for unit in units}) == len(units)
    assert {unit['id'] for unit in units} == set(expected)
    for unit in units:
        assert set(unit) == {'id', 'path', 'sourceUnitSha256', 'sourceUnitBytes',
                             'legacySourceLines', 'currentTextPresence', 'publicOwnerReceipt', 'claims'}
        original = expected[unit['id']]
        assert unit['path'] == original['source_path']
        assert unit['sourceUnitSha256'] == original['source_unit_sha256']
        assert unit['legacySourceLines'] == [int(original['source_start_line']), int(original['source_end_line'])]
        assert type(unit['sourceUnitBytes']) is int and unit['sourceUnitBytes'] > 0
        assert (DIRECTORY / unit['publicOwnerReceipt']).is_file()
        assert unit['claims']
        cursor = 0
        for claim in unit['claims']:
            expected_fields = {'sourceUnitUtf8Span', 'sourceSha256', 'classification', 'concept', 'dispositionRef', 'authority'}
            if claim['authority'] == 'accepted-existing-contract':
                expected_fields.add('owners')
            assert set(claim) == expected_fields
            validate_claim_authority(claim, document['dispositions'])
            start, end = claim['sourceUnitUtf8Span']
            assert type(start) is int and type(end) is int
            assert start == cursor and start < end <= unit['sourceUnitBytes']
            assert classification_category(claim['classification']) == claim['classification']
            assert claim['classification'] in {'restates-code', 'mechanically-enforceable', 'irreducible-judgment'}
            assert document['dispositions'][claim['dispositionRef']]['disposition']
            assert isinstance(claim['concept'], str) and claim['concept'].strip()
            assert len(claim['sourceSha256']) == 64 and all(char in '0123456789abcdef' for char in claim['sourceSha256'])
            if start == 0 and end == unit['sourceUnitBytes']:
                assert claim['sourceSha256'] == unit['sourceUnitSha256']
            cursor = end
        assert cursor == unit['sourceUnitBytes']


def private_unit_summary():
    document = json.loads((DIRECTORY / 'private-source-unit-dispositions.json').read_text())
    with (DIRECTORY / 'CLAIM-LEDGER.csv').open() as source:
        validate_private_unit_dispositions(document, list(csv.DictReader(source)))
    return len(document['units']), sum(len(unit['claims']) for unit in document['units']), len({unit['path'] for unit in document['units']})


def summary():
    root_receipt = json.loads((DIRECTORY / 'root-residual-dispositions.json').read_text())
    terminal_pruning = root_receipt['wholeCorpusTerminalPruning']
    private_units, private_claims, private_paths = private_unit_summary()
    private_document = json.loads((DIRECTORY / 'private-source-unit-dispositions.json').read_text())
    captured_bodies = [body for body in private_document.get('capturedPrivateBodies', {}).get('files', [])
                       if body.get('claims') and body.get('status', '').startswith('complete captured-body')]
    captured_claims = sum(len(body['claims']) for body in captured_bodies)
    progress = json.loads((DIRECTORY / 'corpus-progress.json').read_text())
    sources = progress['files']
    complete = sum(source['status'] == 'source-pass-complete' for source in sources)
    pending = sum(source['status'] == 'pending-source-claim-reconciliation' for source in sources)
    partial_roots = sum(source['status'] == 'root-partial' for source in sources)
    open_projections = sum(source['status'] == 'projection-removed-semantic-subclaims-open' for source in sources)
    obligations = json.loads((DIRECTORY / 'obligations.json').read_text())['obligations']
    records = list(rows())
    inventories = sum(row['record_kind'] == 'file-inventory' for row in records)
    dispositions = sum(row['record_kind'] == 'source-disposition' for row in records)
    file_records = [row for row in records if row['record_kind'] == 'file-inventory']
    original_bytes = sum(row['source_bytes'] for row in file_records)
    current_bytes = sum(current_source_bytes(row['source_path']) for row in file_records)
    score_rows = []
    for label, directory, task in [('Creation repair', 'ablation-v2', 1), ('MCP consumer', 'ablation-consumer', 2)]:
        scorecard = json.loads((DIRECTORY / directory / f'task-{task}-scorecard.json').read_text())
        scores = [', '.join(str(row['total']) for row in sorted(scorecard['rows'], key=lambda row: row['replicate']) if row['condition'] == condition) for condition in ['A', 'B', 'C']]
        score_rows.append([f'[{label}]({directory}/TASK-{task}-RESULTS.md)', *scores, scorecard['selectedCondition']])
    table = [['Task', 'Full A / 16', 'Domain B / 16', 'Minimal C / 16', 'Selected'], *score_rows]
    widths = [max(len(row[index]) for row in table) for index in range(5)]
    render_row = lambda row: '| ' + ' | '.join(value.ljust(width) for value, width in zip(row, widths)) + ' |'
    score_table = '\n'.join([render_row(table[0]), '| ' + ' | '.join('-' * width for width in widths) + ' |', *map(render_row, table[1:])])
    return f'''# Instruction audit results — incomplete

Generated by `python3 scripts/instruction-audit/render-migration-ledger.py --summary`.
The existing audit self-test rejects a stale summary.

**{complete}/{complete + pending} authored source passes complete; {pending} pending.**
There are {len(obligations)} scoped executable obligations, {dispositions:,} overlapping
source dispositions and {inventories} file inventories. These are different counts:
source review and byte accounting do not prove a mechanical parent implemented.
The same {inventories} inventoried entries total **{original_bytes:,} original bytes
and {current_bytes:,} current bytes**. Deleted files count zero; symlinks count
link-text bytes. These totals include retained RAW/history and supplementary
artifacts, exclude new audit evidence, and do not measure injected context.
Each file-inventory row records its current byte count.
Outside that authored-source denominator, {partial_roots} partial root and
{open_projections} removed projections retain unresolved semantic claims.

[Original and supplementary file inventory with byte sizes and statuses,
plus recorded claim categories, destinations, qualification limits and receipts](MIGRATIONS.csv) is in the generated migration table.
[Obligations](obligations.json) link concrete requirements to executable owners,
negative controls and ordinary gates. [Corpus progress](corpus-progress.json) records
pending sources; [supplementary formats](source-format-supplement.json) and private
source reconciliation are not silently included in the authored-source numerator.
The [private legacy-unit supplement](private-source-unit-dispositions.json) records
{private_units} SHA-joined units / {private_claims} classified subclaims across {private_paths} paths.
{len(captured_bodies)} separately captured private variants now have {captured_claims} byte/hash-bound
claim dispositions in the same receipt.
Their identity was reconstructed and checked locally; raw text is withheld. This
still does not close the historical private-filesystem inventory. The same receipt
records the bounded effective-worktree discovery and seven disposed captured
instruction/documentation bodies; different dirty checkout variants are separate.

Both frozen blinded coding-task evaluations are complete. Each task has three fresh isolated
attempts per condition, separate blinded judging, automated probes and exposure
records. The pre-registered rule starts with C and promotes a larger set only for
at least a two-point median gain over the selected smaller set, without pooling tasks.

{score_table}

Both select C for these two coding tasks. No additional cohort is proposed. These small near-ceiling samples
do not establish universal equivalence or individual-document efficacy. Task 1's
infrastructure amendment and deadline limits and Task 2's repaired grading layout
and stricter exact-two-write criterion remain in their linked reports.

Actual initial-message injection is distinct from opening a file. The
[Task 1 exposure audit](ablation-v2/TASK-1-EXPOSURE.md) and
[Task 2 report](ablation-consumer/TASK-2-RESULTS.md) link persisted transcript audits,
opened/never-opened file inventories, blind artifact packets, judge access records
and token usage. Missing direct opens do not exclude snippets or injected influence.

The root contains the selected minimal C body. Current whole-corpus terminal pruning
covers **{terminal_pruning['fileCount']} source Markdown files: {terminal_pruning['beforeBytes']:,}
to {terminal_pruning['afterBytes']:,} bytes** against `ed7b5de80`; exact file hashes and
terminal source-claim dispositions are recorded in the
[root receipt](root-residual-dispositions.json). These are source changes, not a
universal enforcement result. Independent product acceptance, RAW/history and
publication authority remain at their owners. The frozen Task 1 statement that
corpus work was incomplete described that earlier boundary; current reconciliation
supersedes it for source-disposition status, without changing the frozen study.
Remaining product/navigation text is provisional unless its receipt establishes
a terminal disposition. Surface
owns authored facts; Unit identity, runtime execution support and narration retain
their separate owners. No byte reduction establishes a game capability delivered.
The [canonical product Skill and UI carrier](public-product-skill-reconciliation.json)
are retired with their local marketplace advertisement. Named Skill activation is
removed; existing MCP connection routes remain. Candidate evidence v3 drops the
retired Skill-pass marker and preserves actual MCP, policy and release gates.
Scoped package/stdio/candidate/live-gate tests are separate from the frozen studies.

[Check costs and raw samples](CHECK-COST-CURRENT.md) distinguish expanded workloads,
queue time and hosted CI from paired local measurements. Six public lint samples
on master `73d7acf98` and candidate `770bbf257` passed. The paired differences
change sign and wall-time ranges overlap; the result is inconclusive. This does
not measure whole-CI critical paths. Stable final-candidate qualification remains
open. Published CI results prove only their recorded revisions and scopes; later
local checks do not inherit them.

The concrete repeated resource-admission validation is repaired through opaque
prepared state and typed Result failures. Actual old code fails all three selected
expected-failure regression cases. The combined runtime selection passed 28 tests
with 105 skipped in 9.17 seconds; the final private boolean refactor passed two
targeted tests with 22 skipped in 9.43 seconds. Strict native declarations passed
before that last refactor: 425 files / 10,288,384 bytes. Public signatures and
imports are unchanged, but that emit is not relabeled as a compile of final source.
Remaining work is stable final-candidate CI and
task-wide acceptance. The root receipt separately records broad semantic and external-host
limits; finite controls do not establish universal guarantees. The source-pass counter
is not a count of enforced rules. No full-goal completion is claimed.

The [earlier chronological report](https://github.com/dearlordylord/5e-quint/blob/f98b8f1a600013534c479cc639a599b5edc61777/scripts/instruction-audit/RESULTS.md)
is historical evidence, including the incremental receipts, qualifications and
local RAW quotations; its historical counters are not the current scorecard.
'''

def traceability():
    obligations = json.loads((DIRECTORY / 'obligations.json').read_text())['obligations']
    def cell(value):
        return str(value).replace('|', '&#124;').replace('\n', ' ')
    def owner_link(owner):
        path = owner.split(':', 1)[0]
        if (DIRECTORY.parent.parent / path).is_file():
            return '[' + cell(owner) + '](../../' + path + ')'
        return '`' + cell(owner) + '`'
    entries = []
    for obligation in obligations:
        sources = '<br>'.join('`' + cell(source['path']) + '`' for source in obligation['sources'])
        mechanisms = '<br>'.join(owner_link(owner) for owner in obligation['mechanism'])
        entries.append('| ' + ' | '.join([cell(obligation['id']), cell(obligation['requirement']), sources, mechanisms]) + ' |')
    return '''# Instruction migration traceability

Generated by `python3 scripts/instruction-audit/render-migration-ledger.py --traceability`.
The existing audit self-test rejects a stale index.

This index links the scoped obligations recorded in [the registry](obligations.json).
Each registry entry additionally records scope, actual negative controls, ordinary
gate, disposition and open parent limits. A listed child does not establish its
whole architectural parent or a game capability complete.

[The full claim table](MIGRATIONS.csv) includes original/supplementary file sizes,
statuses, recorded categories, destinations and receipt pointers. Its overlapping
source dispositions are not unique enforced rules. [Current results](RESULTS.md)
report source progress, both frozen scorecards, exposure limits and remaining work.

<!-- prettier-ignore -->
| Rule | Requirement | Original source | Executable mechanism |
| --- | --- | --- | --- |
''' + '\n'.join(entries) + '''

[The historical chronological traceability report](https://github.com/dearlordylord/5e-quint/blob/f98b8f1a600013534c479cc639a599b5edc61777/scripts/instruction-audit/TRACEABILITY.md)
retains earlier review history and incremental qualification notes. Its historical
counters and intermediate decisions are not current status. The registry and each
linked receipt retain their independently declared scope and unresolved parents.
'''

if __name__ == "__main__":
    if sys.argv[1:] == ["--traceability"]:
        sys.stdout.write(traceability())
        sys.exit(0)
    if sys.argv[1:] == ["--summary"]:
        sys.stdout.write(summary())
        sys.exit(0)
    writer = csv.DictWriter(sys.stdout, fieldnames=FIELDS, lineterminator="\n")
    writer.writeheader()
    writer.writerows(sorted(rows(), key=lambda row: (row["source_path"], row["receipt"])))
