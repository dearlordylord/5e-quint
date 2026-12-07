"""Refresh source-presence metadata; this does not classify or prove claims."""
import collections
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DIRECTORY = Path(__file__).resolve().parent


def refreshed_rows(rows, root=ROOT):
    texts = {}
    result = []
    for row in rows:
        path = root / row["source_path"]
        if row["source_visibility"] == "local-source-text-withheld":
            state = "private-source-not-published"
        elif not path.exists():
            state = "source-document-deleted"
        else:
            if path not in texts:
                text = path.read_text()
                texts[path] = (text, " ".join(text.split()))
            text, normalized = texts[path]
            statement = row["statement"]
            if statement in text:
                state = "source-unit-retained-verbatim"
            elif " ".join(statement.split()) in normalized:
                state = "source-unit-retained-with-whitespace-changes"
            else:
                state = "source-unit-edited-or-removed"
        result.append({**row, "current_source_state": state})
    return result


def refreshed_summary(summary, rows):
    return {
        **summary,
        "sourceStateMethod": (
            "refresh-claim-ledger.py compares each published statement to the present "
            "source, exactly and with collapsed whitespace. Private withheld statements "
            "are not inferred. Source presence is not executable-enforcement evidence."
        ),
        "sourceStates": dict(collections.Counter(row["current_source_state"] for row in rows)),
        "destinationEvidence": dict(collections.Counter(row["destination_evidence"] for row in rows)),
    }


def main():
    ledger = DIRECTORY / "CLAIM-LEDGER.csv"
    with ledger.open(newline="") as source:
        reader = csv.DictReader(source)
        fields = reader.fieldnames
        rows = refreshed_rows(list(reader))
    with ledger.open("w", newline="") as destination:
        writer = csv.DictWriter(destination, fieldnames=fields, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    summary_path = DIRECTORY / "claim-ledger-summary.json"
    summary = refreshed_summary(json.loads(summary_path.read_text()), rows)
    summary_path.write_text(json.dumps(summary, indent=2) + "\n")
    print(json.dumps(summary["sourceStates"]))


if __name__ == "__main__":
    main()
