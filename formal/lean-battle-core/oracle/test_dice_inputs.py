"""Native face admission with real TypeScript parity; run from the formal core."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest


class DiceInputs(unittest.TestCase):
    def replay(self, name, inputs=None, compare_ts=True):
        case = json.loads(Path(f'oracle/cases/{name}.json').read_text())
        case.pop('known', None)
        if inputs is not None:
            case['inputs'] = inputs
        sheets = json.loads(Path('oracle/sheets.generated.json').read_text())
        sheets.update(json.loads(Path('oracle/sheets.json').read_text()))
        with tempfile.TemporaryDirectory() as directory:
            directory = Path(directory)
            sheet_file, case_file = directory / 'sheets.json', directory / 'case.json'
            sheet_file.write_text(json.dumps(sheets))
            case_file.write_text(json.dumps(case))
            native = json.loads(subprocess.check_output([
                os.environ.get('ORACLE_LEAN', '.lake/build/bin/oracle-lean'),
                '--content', str(sheet_file), str(case_file)], text=True))
            self.assertNotIn('error', native)
            result = {'case': name, 'inputs': case['inputs'], 'native': native}
            if compare_ts:
                ts = json.loads(subprocess.check_output([
                    'node', 'oracle/adapters/ts.mjs', os.environ['ORACLE_ENGINE'],
                    str(case_file)], text=True))
                if 'error' in ts and (path := os.environ.get('ORACLE_RAW_LOG')):
                    with open(path, 'a') as log:
                        log.write(json.dumps({**result, 'ts': ts}) + '\n')
                self.assertNotIn('error', ts)
                ts_file, native_file = directory / 'ts.json', directory / 'native.json'
                ts_file.write_text(json.dumps(ts))
                native_file.write_text(json.dumps(native))
                comparator = Path('oracle/compare.mjs').resolve().as_uri()
                script = f'''import fs from "node:fs";
import {{ compareCase }} from {json.dumps(comparator)};
const [c, t, l] = process.argv.slice(1).map(f => JSON.parse(fs.readFileSync(f)));
console.log(JSON.stringify(compareCase(c, t, l)));'''
                verdict = json.loads(subprocess.check_output([
                    'node', '--input-type=module', '-e', script, str(case_file),
                    str(ts_file), str(native_file)], text=True))
                result.update(ts=ts, verdict=verdict)
            if path := os.environ.get('ORACLE_RAW_LOG'):
                with open(path, 'a') as log:
                    log.write(json.dumps(result) + '\n')
            return result

    def assert_rejected_retry(self, result, malformed_at=3, target_hp=49, dice="2d8"):
        engines = ['native', 'ts'] if 'ts' in result else ['native']
        for engine in engines:
            with self.subTest(engine=engine):
                log = result[engine]['log']
                before, refused, retried = log[malformed_at - 1:malformed_at + 2]
                self.assertEqual(refused['result'], 'rejected')
                if engine == 'native':
                    self.assertEqual(refused['raw'], 'diceOutOfBounds')
                self.assertEqual(refused['state'], before['state'])
                self.assertEqual(refused['state']['ask']['kind'], 'dice')
                self.assertEqual(refused['state']['ask']['dice'], dice)
                self.assertEqual(retried['result'], 'accepted')
                self.assertEqual(retried['state']['creatures']['ogre']['hp'], target_hp)
                self.assertEqual(retried['state']['ask']['kind'], 'command')
                self.assertEqual(retried['state']['creatures']['cleric']['slots'][1], 2)
                self.assertEqual(retried['state']['bonusAction'], 0)
                self.assertEqual(log[-1]['result'], 'accepted')
        if 'verdict' in result:
            self.assertEqual(result['verdict']['status'], 'ok', result['verdict'].get('text'))

    def test_critical_malformed_faces_preserve_pending_roll(self):
        for bad in ['dice 8', 'dice 1 1 1', 'dice 9 1', 'dice']:
            with self.subTest(line=bad):
                result = self.replay('ask-spiritual-weapon-critical', [
                    'spiritual-weapon ogre', 'd20 20', bad, 'dice 8 8', 'end'])
                self.assert_rejected_retry(result)

    def test_tokens_are_not_silently_dropped(self):
        for bad in ['dice 0 8', 'dice bad 8', 'dice 8 bad 8', 'dice -1 8', 'dice 8.5 8',
                    ' dice junk', '  dice 8', '   dice  ']:
            with self.subTest(line=bad):
                result = self.replay('ask-spiritual-weapon-critical', [
                    'spiritual-weapon ogre', 'd20 20', bad, 'dice 8 8', 'end'])
                self.assert_rejected_retry(result)

    def test_dice_at_wrong_question_is_refused_without_stopping_replay(self):
        for bad in ['dice 8', ' dice junk', '   dice junk']:
            with self.subTest(line=bad):
                retry = '  dice 8 8' if bad.startswith(' ') else 'dice 8 8'
                result = self.replay('ask-spiritual-weapon-critical', [
                    bad, 'spiritual-weapon ogre', bad, 'd20 20', retry, 'end'])
                for engine in ['native', 'ts']:
                    log = result[engine]['log']
                    for at in [1, 3]:
                        self.assertEqual(log[at]['result'], 'rejected')
                        if engine == 'native':
                            self.assertEqual(log[at]['raw'], 'unexpectedInput')
                        self.assertEqual(log[at]['state'], log[at - 1]['state'])
                    self.assertEqual(log[5]['result'], 'accepted')
                    self.assertEqual(log[5]['state']['creatures']['ogre']['hp'], 49)
                self.assertEqual(result['verdict']['status'], 'ok', result['verdict'].get('text'))

    def test_normal_hit_still_needs_exactly_one_die(self):
        result = self.replay('ask-spiritual-weapon-critical', [
            'spiritual-weapon ogre', 'd20 19', 'dice 4 4', 'dice 8', 'end'])
        self.assert_rejected_retry(result, target_hp=57, dice="1d8")

    def test_valid_grouped_sequential_and_advantage_inputs(self):
        for name in ['ask-spiritual-weapon-critical', 'ask-spiritual-weapon',
                     'port-flame-strike', 'port-mirror-image', 'sneak-attack-advantage']:
            with self.subTest(case=name):
                result = self.replay(name)
                self.assertEqual(result['verdict']['status'], 'ok', result['verdict'].get('text'))
                self.assertTrue(all(row['result'] == 'accepted' for row in result['native']['log'][1:]))

    def test_malformed_faces_keep_the_real_ts_frontier(self):
        case = json.loads(Path('oracle/cases/ask-spiritual-weapon-critical.json').read_text())
        adapter = Path('oracle/adapters/ts.mjs').resolve().as_uri()
        script = f'''import assert from "node:assert/strict";
import {{ Battle, play }} from {json.dumps(adapter)};
const fixture = {json.dumps(case)};
const results = [];
for (const bad of ["dice 0 8", "dice bad 8", "dice -1 8", "dice 8.5 8", "  dice junk", "   dice  "]) {{
  const row = {{ input: bad }};
  try {{
    const battle = new Battle(fixture);
    assert.equal(play(battle, "spiritual-weapon ogre").result, "accepted");
    assert.equal(play(battle, "d20 20").result, "accepted");
    const session = battle.session, pending = battle.pending, frontier = pending.frontier, holeId = battle.hole.holeId;
    const before = battle.observe();
    const refused = play(battle, bad);
    row.refused = refused;
    assert.equal(refused.result, "rejected");
    assert.equal(refused.reason, "bad-dice");
    assert.equal(battle.session, session, "bad face does not replace the real session");
    assert.equal(battle.pending, pending, "bad face does not collect a partial invalid roll");
    assert.equal(battle.pending.frontier, frontier, "bad face retains the actual pending frontier");
    assert.equal(battle.hole.holeId, holeId);
    assert.deepEqual(battle.observe(), before);
    const retried = play(battle, "  dice 8 8");
    row.retried = retried;
    assert.equal(retried.result, "accepted");
    assert.equal(retried.state.creatures.ogre.hp, 49);
    assert.equal(retried.state.creatures.cleric.slots[1], 2);
    assert.equal(retried.state.bonusAction, 0);
    row.sameFrontier = true;
  }} catch (error) {{ row.error = error.message; process.exitCode = 1; }}
  results.push(row);
}}
for (const invalid of [true, false]) {{
  const row = {{ collectedControl: invalid ? "invalid-first-chunk" : "valid-chunks" }};
  try {{
    const battle = new Battle(fixture);
    let before;
    battle.onLine = (phase, index) => {{
      if (phase === "begin" && index === 2) before = {{ session: battle.session, pending: battle.pending,
        frontier: battle.pending.frontier, holeId: battle.hole.holeId, state: battle.observe() }};
    }};
    row.input = ["spiritual-weapon ogre", "d20 20", invalid ? "dice 0" : "dice 8", "dice 8"];
    row.result = play(battle, row.input);
    assert.equal(before.state.ask.dice, "2d8", "the actual collection frontier was reached");
    if (invalid) {{
      assert.equal(row.result.result, "rejected");
      assert.equal(row.result.reason, "bad-dice");
      assert.equal(battle.session, before.session);
      assert.equal(battle.pending, before.pending, "invalid partial roll is not collected");
      assert.equal(battle.pending.frontier, before.frontier);
      assert.equal(battle.hole.holeId, before.holeId);
      assert.deepEqual(battle.observe(), before.state);
      row.retried = play(battle, "dice 8 8");
      assert.equal(row.retried.result, "accepted");
      assert.equal(row.retried.state.creatures.ogre.hp, 49);
    }} else {{
      assert.equal(row.result.result, "accepted");
      assert.equal(row.result.state.creatures.ogre.hp, 49);
      assert.equal(row.result.state.creatures.cleric.slots[1], 2);
      assert.equal(row.result.state.bonusAction, 0);
    }}
  }} catch (error) {{ row.error = error.message; process.exitCode = 1; }}
  results.push(row);
}}
console.log(JSON.stringify({{ tsFrontierChecks: results }}));'''
        result = subprocess.run(['node', '--input-type=module', '-e', script],
                                capture_output=True, text=True)
        if path := os.environ.get('ORACLE_RAW_LOG'):
            with open(path, 'a') as log:
                log.write(result.stdout)
        self.assertEqual(result.returncode, 0, result.stderr + result.stdout)

    def test_group_partition_fixed_and_empty_contract(self):
        # Direct parser controls cover groups that automatic battle work consumes
        # without exposing an input question. These are not battle comparisons.
        source = '''import OracleRun
open Dnd OracleRun

def verifyDiceParser (groups : List DiceGroup) (line : String) (expected : Option (List Nat)) : IO Unit := do
  let actual := match parseInput [] none groups line with
    | .ok (.dice ns) => some ns
    | _ => none
  unless actual == expected do
    throw (IO.userError s!"{line}: {reprStr actual} != {reprStr expected}")

#eval show IO Unit from do
  verifyDiceParser [] "dice" (some [])
  verifyDiceParser [] "dice 1" none
  verifyDiceParser [{ count := 0, sides := 6 }] "dice" (some [0])
  verifyDiceParser [{ count := 0, sides := 1, extra := { lo := 3 } }, { count := 1, sides := 6 }] "dice 6" (some [3, 6])
  verifyDiceParser [{ count := 2, sides := 8 }, { count := 1, sides := 6 }] "dice 8 8 6" (some [16, 6])
  verifyDiceParser [{ count := 2, sides := 8 }, { count := 1, sides := 6 }] "dice 8 8" none
  verifyDiceParser [{ count := 2, sides := 8 }, { count := 1, sides := 6 }] "dice 8 8 7" none
  verifyDiceParser [{ count := 1, sides := 8, extra := { lo := 1, width := 5 } }] "dice 8 6" (some [14])
  verifyDiceParser [{ count := 1, sides := 8, extra := { lo := 1, width := 5 } }] "dice 9 5" none
  verifyDiceParser [{ count := 1, sides := 8, extra := { lo := 2, width := 8 } }] "dice 8 6 4" (some [18])
'''
        with tempfile.NamedTemporaryFile(mode='w', suffix='.lean') as probe:
            probe.write(source)
            probe.flush()
            subprocess.run(['lake', 'env', 'lean', probe.name], check=True)


if __name__ == '__main__':
    unittest.main()
