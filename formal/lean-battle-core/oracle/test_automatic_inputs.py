"""#1609 actual oracle regression, run in formal core; ORACLE_LEAN selects baseline."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

class AutomaticInputs(unittest.TestCase):
    def play(self, inputs, injured=False, expect_error=False):
        case = json.loads(Path('oracle/fuzz/found/F86-cure-wounds.json').read_text())
        case.pop('known')
        case['inputs'] = inputs
        if injured:
            case['roster'][1]['hp'] = 60
        with tempfile.NamedTemporaryFile(mode='w', suffix='.json') as f:
            json.dump(case, f)
            f.flush()
            raw = subprocess.check_output([os.environ.get('ORACLE_LEAN', '.lake/build/bin/oracle-lean'),
                '--content', 'oracle/sheets.generated.json', f.name], text=True)
        if path := os.environ.get('ORACLE_RAW_LOG'):
            with open(path, 'a') as log:
                log.write(raw + '\n')
        doc = json.loads(raw)
        if expect_error:
            self.assertIn('unsupported: Lean has no word', doc.get('error', ''))
        else:
            self.assertNotIn('error', doc)
        return doc['log']

    def test_missing_or_malformed_contract_fails_closed(self):
        binary = str(Path(os.environ.get('ORACLE_LEAN', '.lake/build/bin/oracle-lean')).resolve())
        sheets = str(Path('oracle/sheets.generated.json').resolve())
        case = str(Path('oracle/fuzz/found/F86-cure-wounds.json').resolve())
        for contract in (None, '{"automatic": 1}'):
            with self.subTest(contract=contract), tempfile.TemporaryDirectory() as directory:
                if contract is not None:
                    path = Path(directory) / 'oracle/vocabulary.json'
                    path.parent.mkdir()
                    path.write_text(contract)
                result = subprocess.run([binary, '--content', sheets, case], cwd=directory,
                                        capture_output=True, text=True)
                self.assertNotEqual(result.returncode, 0)

    def test_stale(self):
        log = self.play([['cure-wounds ranger', 'dice 1 1'], 'blessed-healer/1'])
        self.assertEqual(log[-1]['result'], 'accepted')
        self.assertEqual(log[-1]['state'], log[-2]['state'])

    def test_offered(self):
        log = self.play([['cure-wounds ranger', 'dice 1 1'], 'blessed-healer/1'], True)
        self.assertEqual(log[-1]['result'], 'accepted')
        # Blessed Healer independently restores 2 + level-one slot, from52.
        self.assertEqual(log[-1]['state']['creatures']['cleric']['hp'], 55)

    def test_other_pending_choice_unchanged(self):
        log = self.play([['cure-wounds ranger', 'dice 1 1'], 'fighter-tactical-master/1'], True)
        self.assertEqual(log[-1]['result'], 'accepted')
        self.assertEqual(log[-1]['state'], log[-2]['state'])

    def test_offered_bad_arguments_are_not_skipped(self):
        log = self.play([['cure-wounds ranger', 'dice 1 1'], 'blessed-healer/not-a-number'], True)
        self.assertEqual(log[-1]['result'], 'rejected')

    def test_invalid(self):
        log = self.play([['cure-wounds ranger', 'dice 1 1'], 'shield'])
        self.assertEqual(log[-1]['result'], 'rejected')
        for word in ('unknown-automatic', 'srd-blessed-healer/1'):
            with self.subTest(word=word):
                log = self.play([['cure-wounds ranger', 'dice 1 1'], word], expect_error=True)
                # Unknown words stop before a new observation; healing stays the last input.
                self.assertEqual(log[-1]['input'], 'cure-wounds ranger & dice 1 1')

    def test_pending_dice(self):
        log = self.play(['cure-wounds ranger', 'blessed-healer/1'])
        self.assertEqual(log[-1]['result'], 'accepted')
        self.assertEqual(log[-1]['state'], log[-2]['state'])

    def test_other_automatic(self):
        log = self.play(['fighter-tactical-master/1'])
        self.assertEqual(log[-1]['result'], 'accepted')
        self.assertEqual(log[-1]['state'], log[0]['state'])

if __name__ == '__main__':
    unittest.main()
