#!/usr/bin/env python3
"""Compare the four 0eb series logs with the exact 3be baseline logs."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path


HERE = Path(__file__).resolve().parent
REPO_ROOT = HERE.parents[7]
PREFIX = b"[broad-workspace-check] "
NAMES = (
    "composition-series.log",
    "ordered-hit-pressure.log",
    "diverse-pending-work.log",
    "ordered-hit-authority.log",
)
BASELINE_DIR = (
    REPO_ROOT
    / "docs/design/battle-execution/experiments/unified-series-final/3be48e9702/rawlogs"
)
CANDIDATE_DIR = HERE.parent / "rawlogs"


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def remove_initial_lock_lines(data: bytes) -> tuple[bytes, int]:
    lines = data.splitlines(keepends=True)
    count = 0
    while count < len(lines) and lines[count].startswith(PREFIX):
        count += 1
    return b"".join(lines[count:]), count


def main() -> int:
    comparisons = []
    all_payloads_equal = True
    for name in NAMES:
        baseline_path = BASELINE_DIR / name
        candidate_path = CANDIDATE_DIR / name
        baseline_raw = baseline_path.read_bytes()
        candidate_raw = candidate_path.read_bytes()
        baseline_payload, baseline_prefix_lines = remove_initial_lock_lines(baseline_raw)
        candidate_payload, candidate_prefix_lines = remove_initial_lock_lines(candidate_raw)
        payload_equal = baseline_payload == candidate_payload
        all_payloads_equal = all_payloads_equal and payload_equal
        comparisons.append(
            {
                "file": name,
                "baselinePath": baseline_path.relative_to(REPO_ROOT).as_posix(),
                "baselineRawSha256": sha256(baseline_raw),
                "baselineLeadingPrefixLinesRemoved": baseline_prefix_lines,
                "baselinePayloadSha256": sha256(baseline_payload),
                "candidatePath": candidate_path.relative_to(REPO_ROOT).as_posix(),
                "candidateRawSha256": sha256(candidate_raw),
                "candidateLeadingPrefixLinesRemoved": candidate_prefix_lines,
                "candidatePayloadSha256": sha256(candidate_payload),
                "rawEqual": baseline_raw == candidate_raw,
                "payloadEqual": payload_equal,
            }
        )

    print(
        json.dumps(
            {
                "prefixBytes": PREFIX.decode("ascii"),
                "operation": "remove only contiguous leading lines beginning with prefixBytes; preserve all remaining bytes",
                "comparisons": comparisons,
            },
            indent=2,
        )
    )
    return 0 if all_payloads_equal else 1


if __name__ == "__main__":
    raise SystemExit(main())
