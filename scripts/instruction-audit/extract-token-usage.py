"""Export numeric experiment usage without account metadata or transcript text."""
import argparse
import hashlib
import json
import pathlib
import statistics

parser = argparse.ArgumentParser()
parser.add_argument('--allocation', required=True, type=pathlib.Path)
parser.add_argument('--output', required=True, type=pathlib.Path)
args = parser.parse_args()
rows = []
for run in json.loads(args.allocation.read_text()):
    sessions = list((pathlib.Path(run['home']) / 'sessions').rglob('*.jsonl'))
    assert len(sessions) == 1, 'Expected one fresh worker session'
    infos = []
    for line in sessions[0].open():
        payload = json.loads(line).get('payload', {})
        info = payload.get('info')
        if payload.get('type') == 'token_count' and info and info.get('last_token_usage', {}).get('input_tokens', 0) > 0:
            infos.append(info)
    assert infos, 'No reported usage; do not infer zero cost'
    first, last = infos[0], infos[-1]
    usage = last['total_token_usage']
    exit_receipt = json.loads((args.allocation.parent / run['id'] / 'exit.json').read_text())
    rows.append({
        'condition': run['condition'], 'replicate': run['replicate'],
        'firstReportedRequestInputTokens': first['last_token_usage']['input_tokens'],
        'peakReportedRequestInputTokens': max(info['last_token_usage']['input_tokens'] for info in infos),
        'lastReportedRequestInputTokens': last['last_token_usage']['input_tokens'],
        'modelContextWindow': last['model_context_window'],
        'cumulativeInputTokens': usage['input_tokens'],
        'cumulativeCachedInputTokens': usage['cached_input_tokens'],
        'cumulativeUncachedInputTokens': usage['input_tokens'] - usage['cached_input_tokens'],
        'cumulativeOutputTokens': usage['output_tokens'],
        'finalUsageMayBeCensored': exit_receipt['deadlineReached'],
        'rolloutSha256': hashlib.sha256(sessions[0].read_bytes()).hexdigest(),
    })
rows.sort(key=lambda row: (row['condition'], row['replicate']))
metrics = ['firstReportedRequestInputTokens', 'peakReportedRequestInputTokens',
           'cumulativeInputTokens', 'cumulativeCachedInputTokens',
           'cumulativeUncachedInputTokens', 'cumulativeOutputTokens']
summary = {condition: {metric: statistics.median(row[metric] for row in rows if row['condition'] == condition)
                      for metric in metrics} for condition in sorted({row['condition'] for row in rows})}
output = {
    'method': 'Whitelisted numeric usage.info fields from actual persisted token_count events. Account limits, credit balances, billing identifiers and transcript content excluded. Request input counts concern one model request, not all repository bytes. Cumulative input repeatedly counts growing conversations and cached prefixes, not simultaneous context or a dollar cost.',
    'limits': 'Descriptive n=3 usage; tool output volume, turns, fixture diagnostics and shared resources vary. No exposure-adjusted scoring or causal per-file/pure-context-length latency claim. Deadline rows may omit unreported final usage; censored fields are last observed counts.',
    'rows': rows, 'conditionMedians': summary,
}
args.output.write_text(json.dumps(output, indent=2) + '\n')
print(json.dumps({'runs': len(rows), 'medians': summary}))
