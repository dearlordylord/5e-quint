#!/usr/bin/env python3
"""Verify fixtures and reconstruct the original extracted comparison bundle."""
import argparse
import hashlib
import json
from pathlib import Path

root = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('destination', type=Path, help='new directory for the historical bundle')
args = parser.parse_args()
entries = json.loads((root / 'entries.json').read_text())['entries']
# Verify everything before creating the destination.
verified = []
for entry in entries:
    data = (root / entry['source']).read_bytes()
    if len(data) != entry['size'] or hashlib.sha256(data).hexdigest() != entry['sha256']:
        raise SystemExit('Fixture mismatch: ' + entry['path'])
    relative = Path(entry['path'])
    if relative.is_absolute() or '..' in relative.parts:
        raise SystemExit('Invalid output path: ' + entry['path'])
    verified.append((entry, data))
args.destination.mkdir(parents=True, exist_ok=False)
for entry, data in verified:
    target = args.destination / entry['path']
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)
    target.chmod(entry['mode'] & 0o777)
print(f'Reconstructed and verified {len(verified)} historical files.')
