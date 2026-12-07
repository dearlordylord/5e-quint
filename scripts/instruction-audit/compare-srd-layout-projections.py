import argparse
import collections
import hashlib
import json
import re
import subprocess
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--base', required=True)
args = parser.parse_args()
changed = subprocess.check_output(['git', 'diff', '--name-only', args.base], text=True).splitlines()
files = [name for name in changed if name.startswith('plans/') and name.endswith('.json')]
counts = collections.Counter()
unexpected = []
source_hashes = {}


def digest_at_base(name):
    return hashlib.sha256(subprocess.check_output(['git', 'show', args.base + ':' + name])).hexdigest()


def source_lines(text):
    return re.sub(r'(\.references/[^\s:]+\.md):\d+(?:-\d+)?', r'\1:<lines>', text)


def compare(before, after, location):
    if before == after:
        return
    if isinstance(before, dict) and isinstance(after, dict):
        if before.keys() != after.keys():
            unexpected.append({'path': location, 'reason': 'object keys changed'})
        for key in before.keys() & after.keys():
            compare(before[key], after[key], location + [key])
    elif isinstance(before, list) and isinstance(after, list):
        if len(before) != len(after):
            unexpected.append({'path': location, 'reason': 'array length changed'})
        for index, (left, right) in enumerate(zip(before, after)):
            compare(left, right, location + [index])
    elif location[-1] in {'line', 'lineStart', 'lineEnd'} and type(before) is int and type(after) is int:
        assert 0 < after <= before, location
        counts['lineCoordinates'] += 1
    elif isinstance(before, str) and isinstance(after, str) and source_lines(before) == source_lines(after):
        counts['citationCoordinates'] += 1
    elif location[-2] == 'sourceDigests' and str(location[-1]).startswith('.references/srd-5.2.1/'):
        name = location[-1]
        old_hash = digest_at_base(name)
        new_hash = hashlib.sha256(Path(name).read_bytes()).hexdigest()
        assert (before, after) == (old_hash, new_hash), location
        source_hashes[name] = {'before': old_hash, 'after': new_hash}
        counts['derivedSourceDigests'] += 1
    elif location[0] == 'plans/unit-profile-coverage/srd-unit-inventory.json' and location[-1] == 'detail' and isinstance(before, str) and isinstance(after, str) and before.rstrip(' |') == after.rstrip(' |'):
        counts['emptyTrailingDetailColumns'] += 1
    else:
        unexpected.append({'path': location, 'before': before, 'after': after})


for name in files:
    compare(json.loads(subprocess.check_output(['git', 'show', args.base + ':' + name])), json.loads(Path(name).read_text()), [name])
report = {
    'base': args.base,
    'scope': 'Only changed plans JSON; exact comparison preserves object keys, array membership/order, identifiers and support classifications. Only source-line fields/citations, verified derived source hashes and empty trailing detail delimiters are excluded.',
    'fileHashes': {name: {'before': digest_at_base(name), 'after': hashlib.sha256(Path(name).read_bytes()).hexdigest()} for name in files},
    'classifiedChanges': dict(counts),
    'sourceHashes': source_hashes,
    'unexpectedDifferences': unexpected,
}
print(json.dumps(report, indent=2))
raise SystemExit(bool(unexpected))
