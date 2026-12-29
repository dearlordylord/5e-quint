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

    def play_case(self, name, inputs=None, expect_error=False):
        case = json.loads(Path(f'oracle/{name}.json').read_text())
        if inputs is not None:
            case['inputs'] = inputs
        sheets = json.loads(Path('oracle/sheets.generated.json').read_text())
        sheets.update(json.loads(Path('oracle/sheets.json').read_text()))
        with tempfile.TemporaryDirectory() as directory:
            sheet_path = Path(directory) / 'sheets.json'
            case_path = Path(directory) / 'case.json'
            sheet_path.write_text(json.dumps(sheets))
            case_path.write_text(json.dumps(case))
            raw = subprocess.check_output([
                os.environ.get('ORACLE_LEAN', '.lake/build/bin/oracle-lean'),
                '--content', str(sheet_path), str(case_path)], text=True)
        if path := os.environ.get('ORACLE_RAW_LOG'):
            with open(path, 'a') as log:
                log.write(raw + '\n')
        doc = json.loads(raw)
        if expect_error:
            self.assertIn('unsupported: Lean has no word', doc.get('error', ''))
        else:
            self.assertNotIn('error', doc)
        return doc['log']

    def test_generated_reaction_aliases_reach_the_offered_choice(self):
        # Actual battles: these answers must resolve the choice and its damage,
        # rather than merely marking the containing input block accepted.
        checks = [
            ('ask-mutual-warding-bond', 9, {'a': 116, 'b': 104}),
            ('ask-recast-warding-bond', 4, {'cleric': 116, 'fighter': 38}),
            ('port-attached-shares', 4, {'cloaker': 87, 'fighter': 28}),
            ('port-tactical-master', 1, {'ogre': 63}),
        ]
        for name, step, hp in checks:
            with self.subTest(case=name):
                row = self.play_case('cases/' + name)[step]
                self.assertEqual(row['result'], 'accepted')
                self.assertEqual(row['state']['ask']['kind'], 'command')
                for creature, expected in hp.items():
                    self.assertEqual(row['state']['creatures'][creature]['hp'], expected)

    def test_explicit_attack_action_opens_attack_before_replacement(self):
        log = self.play_case('fuzz/found/F104-breath-weapon', [
            'bless cleric', 'end', 'attack-action',
            ['species-dragonborn-breath-weapon/green cleric',
             'd20 1 +1 for=cleric.dex', 'dice 10 10']])
        opened, damaged = log[3], log[4]
        self.assertEqual(opened['result'], 'accepted')
        self.assertEqual(opened['state']['action'], 0)
        self.assertEqual(opened['state']['attacks'], 2)
        # F104's existing production discrepancy stays visible: the Lean
        # model reaches the Concentration save after the real20 damage.
        self.assertEqual(damaged['state']['creatures']['cleric']['hp'], 102)
        self.assertEqual(damaged['state']['ask']['kind'], 'save')
        self.assertEqual(damaged['state']['ask']['by'], 'cleric')
        self.assertEqual(damaged['state']['ask']['ability'], 'con')

    def test_meaningful_invalid_listed_action_is_refused(self):
        for commands in (['attack-action', 'attack-action'],
                         ['attack-action cleric cleric']):
            with self.subTest(commands=commands):
                log = self.play_case('fuzz/found/F104-breath-weapon',
                                     ['bless cleric', 'end'] + commands)
                self.assertEqual(log[-1]['result'], 'rejected')
                self.assertEqual(log[-1]['state'], log[-2]['state'])

    def test_meaningful_action_with_bad_option_is_not_ignored(self):
        log = self.play_case('fuzz/found/F104-breath-weapon',
                             ['bless cleric', 'end', 'attack-action/not-an-option'],
                             expect_error=True)
        # The unsupported spelling stops parsing; it cannot become a
        # successful observation claiming an Attack action happened.
        self.assertEqual(log[-1]['input'], 'end')

    def test_listed_alias_without_offer_is_only_a_helper(self):
        for helper in ('warding-bond.suffer', 'share', 'fighter-tactical-master/sap-slow'):
            with self.subTest(helper=helper):
                log = self.play_case('fuzz/found/F104-breath-weapon', [helper])
                self.assertEqual(log[-1]['result'], 'accepted')
                self.assertEqual(log[-1]['state'], log[0]['state'])

    def test_alias_with_bad_option_is_not_ignored_at_its_window(self):
        case = json.loads(Path('oracle/cases/port-tactical-master.json').read_text())
        inputs = case['inputs'][:1]
        inputs[0] = [line.replace('fighter-tactical-master/sap-slow',
                                 'fighter-tactical-master/not-an-option')
                     for line in inputs[0]]
        log = self.play_case('cases/port-tactical-master', inputs)
        self.assertEqual(log[-1]['result'], 'rejected')
        self.assertEqual(log[-1]['state']['ask']['options'], ['tactical-master'])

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
