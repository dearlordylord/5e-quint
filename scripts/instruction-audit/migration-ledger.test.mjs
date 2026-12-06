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
inventory = [r for r in records if r['record_kind'] == 'file-inventory']
assert collections.Counter(r['source_path'] for r in inventory) == collections.Counter(expected.keys())
assert {r['source_path']: r['source_bytes'] for r in inventory} == expected
claims = [r for r in records if r['record_kind'] == 'source-disposition']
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
`,
    ],
    {
      cwd: fileURLToPath(new URL("../../", import.meta.url)),
      timeout: 300_000,
      stdio: "pipe",
    },
  );
});
