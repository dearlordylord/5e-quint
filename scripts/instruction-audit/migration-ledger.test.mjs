import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

test("migration table includes complete inventories and current dispositions", () => {
  execFileSync(
    "python3",
    [
      "-c",
      `import collections, importlib.util, json
from pathlib import Path
root = Path('scripts/instruction-audit')
spec = importlib.util.spec_from_file_location('ledger', root / 'render-migration-ledger.py')
ledger = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ledger)
original = json.loads((root / 'corpus-progress.json').read_text())['files']
supplement = json.loads((root / 'source-format-supplement.json').read_text())['files']
expected = {f['path']: f['bytes'] for f in original + supplement}
records = list(ledger.rows())
assert (root / "TRACEABILITY.md").read_text() == ledger.traceability(), "Stale obligation index: regenerate from current registry"
assert (root / "RESULTS.md").read_text() == ledger.summary(), "Stale audit summary: regenerate from current source/obligation/scorecard owners"
inventory = [r for r in records if r['record_kind'] == 'file-inventory']
assert collections.Counter(r['source_path'] for r in inventory) == collections.Counter(expected.keys())
assert {r['source_path']: r['source_bytes'] for r in inventory} == expected
claims = [r for r in records if r['record_kind'] == 'source-disposition']
# The Creation receipt stores source ranges separately from shared concepts.
creation_atomicity = [r for r in claims if r['source_path'] == 'packages/character-creation-runtime/EXPLANATORY_TIME_DIAGRAM.md' and r['source_lines'] == '[10, 12]' and r['classification'] == 'mechanically-enforceable']
assert any('fill-reducer.ts' in r['destination_or_disposition'] for r in creation_atomicity), 'Creation atomicity source range lost from review table'
for source in original:
    if source['status'] == 'source-pass-complete':
        assert source.get('receipt'), source['path']
        assert any(r['source_path'] == source['path'] for r in claims), source['path']
assert all(r['classification'] in {'restates-code', 'mechanically-enforceable', 'irreducible-judgment'} for r in claims)
for source in supplement:
    if 'classification' in source:
        assert any(r['source_path'] == source['path'] and r['receipt'].startswith('source-format-supplement.json#') for r in claims), source['path']
# A current disposition must supersede the retained-text checkpoint, while
# preserving the checkpoint as history rather than presenting it as current.
root_pruning = json.loads((root / 'root-residual-dispositions.json').read_text())
for index, entry in enumerate(root_pruning['entries']):
    current = next(r for r in claims if r['receipt'] == f'root-residual-dispositions.json#/entries/{index}')
    destination = json.loads(current['destination_or_disposition'])
    assert destination['proseDisposition'] == entry['terminalProseDisposition'], entry['sourceId']
    assert destination['initialProseDisposition'] == entry['proseDisposition'], entry['sourceId']
# Records with no later decision retain their ordinary disposition unchanged.
legacy = {'classification': 'irreducible-judgment', 'proseDisposition': 'keep concise'}
legacy_row = next(ledger.recorded_rows(legacy, {'path': 'example.md', 'source_status': 'open'}, 'fixture#', {}))
assert json.loads(legacy_row['destination_or_disposition']) == {'proseDisposition': 'keep concise'}
qa = json.loads((root / 'qa-classification-enforcement.json').read_text())
assert len([r for r in claims if r['source_path'] == qa['source']['path']]) == len(qa['claims'])
# Selected source inventories must account for the actual original bytes.
# This qualifies source coverage only, never the prose's enforcement claims.
import copy, hashlib, subprocess
# Known private units remain hash-only, separately counted, and completely located.
import csv
private_document = json.loads((root / 'private-source-unit-dispositions.json').read_text())
with (root / 'CLAIM-LEDGER.csv').open() as handle:
    legacy_records = list(csv.DictReader(handle))
ledger.validate_private_unit_dispositions(private_document, legacy_records)
presence_spec = importlib.util.spec_from_file_location('presence', root / 'refresh-claim-ledger.py')
presence = importlib.util.module_from_spec(presence_spec)
presence_spec.loader.exec_module(presence)
assert presence.refreshed_rows(legacy_records) == legacy_records, 'Stale source-presence states: refresh claim ledger'
legacy_summary = json.loads((root / 'claim-ledger-summary.json').read_text())
assert presence.refreshed_summary(legacy_summary, legacy_records) == legacy_summary, 'Stale source/destination counters'
# A real deleted-source row must never continue to report retained text.
removed_index = next(index for index, row in enumerate(legacy_records) if row['source_path'] == 'plans/RESEARCH_summons_and_polymorph.md' and row['source_visibility'] != 'local-source-text-withheld')
stale_presence = copy.deepcopy(legacy_records)
stale_presence[removed_index]['current_source_state'] = 'source-unit-retained-verbatim'
assert presence.refreshed_rows(stale_presence) != stale_presence
for mutation in ['missing-unit', 'duplicate-unit', 'wrong-unit-hash', 'wrong-classification', 'wrong-subspan', 'wrong-authority', 'raw-source-field']:
    broken = copy.deepcopy(private_document)
    if mutation == 'missing-unit':
        broken['units'].pop()
    elif mutation == 'duplicate-unit':
        broken['units'][0] = copy.deepcopy(broken['units'][1])
    elif mutation == 'wrong-unit-hash':
        broken['units'][0]['sourceUnitSha256'] = '0' * 64
    elif mutation == 'wrong-classification':
        broken['units'][0]['claims'][0]['classification'] = 'unreviewed'
    elif mutation == 'wrong-subspan':
        broken['units'][0]['claims'][0]['sourceUnitUtf8Span'][0] += 1
    elif mutation == 'wrong-authority':
        broken['units'][0]['claims'][0]['authority'] = 'superseded-proposal'
    else:
        broken['units'][0]['claims'][0]['sourceText'] = 'synthetic raw source field'
    try:
        ledger.validate_private_unit_dispositions(broken, legacy_records)
    except (AssertionError, ValueError):
        pass
    else:
        raise AssertionError((mutation, 'accepted invalid private unit reconciliation'))
# Bad range/concept joins must refuse rendering instead of dropping evidence.
creation_receipt = json.loads((root / 'creation-runtime-reconciliation.json').read_text())
for name in ['scope', 'surface-boundary', 'extension-review']:
    concept = creation_receipt['concepts'][name]
    emitted = [r for r in claims if r['source_path'] == creation_receipt['source']['path'] and r['concept'] == concept['claim']]
    assert len(emitted) > 1, name
    for row in emitted:
        destination = json.loads(row['destination_or_disposition'])
        assert destination['proseDisposition'] == concept['terminalProseDisposition'], name
        assert destination['initialProseDisposition'] == concept['proseDisposition'], name
        assert 'disposition' not in destination, name
for mutation in ['unknown-concept', 'invalid-range']:
    broken = copy.deepcopy(creation_receipt)
    if mutation == 'unknown-concept':
        broken['sourceRanges'][0]['concepts'] = ['absent-concept']
    else:
        broken['sourceRanges'][0]['startLine'] = 0
    try:
        list(ledger.receipt_rows(broken, {'path': creation_receipt['source']['path'], 'source_status': 'fixture'}, 'fixture'))
    except ValueError:
        pass
    else:
        raise AssertionError((mutation, 'accepted invalid source/concept join'))

def validate_receipt_source(document, original):
    assert len(original) == document['bytes']
    assert hashlib.sha256(original).hexdigest() == document['sha256']
    lines = original.splitlines(keepends=True)
    offsets = [0]
    for line in lines:
        offsets.append(offsets[-1] + len(line))
    covered = bytearray(len(original))
    for claim in document['claims']:
        assert claim.get('classification') in {'restates-code', 'mechanically-enforceable', 'irreducible-judgment'}
        first, last = claim['sourceLines']
        assert 1 <= first <= last <= len(lines)
        start, end = claim['sourceUtf8Span']
        if 'sourceText' in claim:
            assert offsets[first - 1] <= start < end <= offsets[last]
            assert original[start:end] == claim['sourceText'].encode('utf-8')
        else:
            assert [start, end] == [offsets[first - 1], offsets[last]]
        assert hashlib.sha256(original[start:end]).hexdigest() == claim['sourceSha256']
        assert claim.get('disposition') or claim.get('dispositionRef') or claim.get('proseDisposition')
        if document.get('dispositionAuthorityRequired'):
            ledger.validate_claim_authority(claim, document['dispositions'])
        covered[start:end] = b'1' * (end - start)
    assert all(covered[index] for index, value in enumerate(original) if value not in b' \\t\\r\\n')

for name in [
    'sdk-package-readme-reconciliation.json',
    'mcp-package-readme-reconciliation.json',
    'plugin-package-readme-reconciliation.json',
    'plugin-publication-runbook-reconciliation.json',
    'plugin-developer-runbook-reconciliation.json',
    'raw-coverage-classification-reconciliation.json',
    'historical-player-example-reconciliation.json',
    'opaque-oracle-readme-reconciliation.json',
    'character-sheet-readme-reconciliation.json',
    'character-battle-readme-reconciliation.json',
    'public-mcp-operations-partial-reconciliation.json',
    'forest-qnt-adr-reconciliation.json',
    'surface-readme-reconciliation.json',
    'rule-core-readme-reconciliation.json',
    'mushroom-collection-contract-reconciliation.json',
    'iroh-research-reconciliation.json',
    'root-readme-reconciliation.json',
    'oauth-provider-research-reconciliation.json',
    'quint-retrospective-reconciliation.json',
    'monster-stat-block-parity-reconciliation.json',
    'battle-domain-glossary-reconciliation.json',
    'semantic-review-reconciliation.json',
    'ralph-archive-reconciliation.json',
    'linux-runner-readme-reconciliation.json',
    'glama-research-reconciliation.json',
    'incursion-research-reconciliation.json',
    'stat-block-pressure-report-reconciliation.json',
    'companion-design-retirement.json',
    'companion-research-retirement.json',
    'wild-shape-action-plan-retirement.json',
    'wild-shape-perception-plan-retirement.json',
    'battle-connectivity-map-retirement.json',
    'command-atomic-replay-open.json',
    'rust-damage-dry-run-retirement.json',
    'rust-recovery-dry-run-retirement.json',
    'generator-backlog-retirement.json',
    'kernel-bc-prd-open.json',
    'shove-grapple-scenario-open.json',
    'dash-scenario-execution-open.json',
    'capability-context-report-retirement.json',
    'authored-prose-policy-retirement.json',
    'quantized-spatial-research-retirement.json',
    'plugin-rejection-audit-open.json',
    'mcp-readme-reconciliation.json',
    'equipment-research-reconciliation.json',
    'unit-profile-readme-reconciliation.json',
    'kernel-readme-reconciliation.json',
    'unit-profile-matrix-plan-reconciliation.json',
    'unit-profile-parity-prd-reconciliation.json',
    'cleanroom-subgraph-refresh-reconciliation.json',
    'restricted-invocation-research-reconciliation.json',
    'level5-progression-audit-reconciliation.json',
    'creation-battle-admission-plan-reconciliation.json',
    'sdk-raw-integration-plan-reconciliation.json',
    'cleanroom-context-reconciliation.json',
    'battle-requirements-reconciliation.json',
    'cleanroom-readiness-ledger-reconciliation.json',
    'distribution-changelog-reconciliation.json',
    'ubiquitous-language-reconciliation.json',
    'assumptions-full-source-inventory.json',
    'scenario-input-claim-inventory.json',
    'creation-readme-reconciliation.json',
    'battle-readme-reconciliation.json',
    'srd-defect-index-open.json',
    'execution-reconciliation-report-open.json',
    'shared-algebras-readme-reconciliation.json',
]:
    receipt = json.loads((root / name).read_text())
    if name == 'scenario-input-claim-inventory.json':
        documents = [file | {'sourceCommit': receipt['sourceCommit']} for file in receipt['files']]
    elif name in {'rule-core-readme-reconciliation.json', 'mushroom-collection-contract-reconciliation.json'}:
        documents = [receipt['source'] | {'claims': receipt['claims'], 'sourceCommit': receipt['source'].get('sourceCommit', receipt.get('sourceCommit'))}]
    elif name in {'linux-runner-readme-reconciliation.json', 'glama-research-reconciliation.json', 'incursion-research-reconciliation.json', 'shared-algebras-readme-reconciliation.json', 'character-battle-readme-reconciliation.json', 'assumptions-full-source-inventory.json', 'forest-qnt-adr-reconciliation.json', 'surface-readme-reconciliation.json'}:
        documents = [receipt['files'][0] | {'sourceCommit': receipt['sourceCommit']}]
    else:
        documents = [receipt]
    for document in documents:
        original_bytes = subprocess.check_output(['git', 'show', document['sourceCommit'] + ':' + document['path']])
        validate_receipt_source(document, original_bytes)
        for mutation in ['missing-claims', 'missing-classification', 'wrong-span', 'wrong-hash']:
            broken = copy.deepcopy(document)
            if mutation == 'missing-claims':
                broken['claims'] = []
            elif mutation == 'missing-classification':
                del broken['claims'][0]['classification']
            elif mutation == 'wrong-span':
                broken['claims'][0]['sourceUtf8Span'][1] -= 1
            else:
                broken['claims'][0]['sourceSha256'] = '0' * 64
            try:
                validate_receipt_source(broken, original_bytes)
            except AssertionError:
                pass
            else:
                raise AssertionError((name, mutation, 'accepted incomplete source mapping'))
        if document.get('dispositionAuthorityRequired'):
            broken = copy.deepcopy(document)
            broken['claims'][0]['authority'] = 'accepted-existing-contract'
            try:
                validate_receipt_source(broken, original_bytes)
            except AssertionError:
                pass
            else:
                raise AssertionError((name, 'accepted inconsistent claim/disposition authority'))
        for index, claim in enumerate(document['claims']):
            if 'sourceText' not in claim:
                continue
            for mutation in ['wrong-text', 'wrong-containing-lines']:
                broken = copy.deepcopy(document)
                if mutation == 'wrong-text':
                    broken['claims'][index]['sourceText'] += ' changed'
                else:
                    broken['claims'][index]['sourceLines'] = [line + 1 for line in claim['sourceLines']]
                try:
                    validate_receipt_source(broken, original_bytes)
                except AssertionError:
                    pass
                else:
                    raise AssertionError((name, index, mutation, 'accepted false sub-line attribution'))
`,
    ],
    {
      cwd: fileURLToPath(new URL("../../", import.meta.url)),
      timeout: 300_000,
      stdio: "pipe",
    },
  );
});
