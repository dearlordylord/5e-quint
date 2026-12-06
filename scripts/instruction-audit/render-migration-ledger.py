"""Render recorded source dispositions; this does not qualify enforcement."""
import csv
import json
import sys
from pathlib import Path

DIRECTORY = Path(__file__).resolve().parent
FIELDS = [
    "record_kind", "source_path", "source_bytes", "source_lines", "classification", "concept",
    "destination_or_disposition", "scope_or_limit", "source_status", "receipt",
]


def compact(value):
    return value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)


def recorded_rows(value, context, pointer, dispositions):
    if isinstance(value, list):
        for index, child in enumerate(value):
            yield from recorded_rows(child, context, f"{pointer}/{index}", dispositions)
        return
    if not isinstance(value, dict):
        return
    local = dict(context)
    for key in ["path", "sourceLines", "sourceSha256", "sourceUtf8Bytes"]:
        if key in value:
            local[key] = value[key]
    source = value.get("source")
    if isinstance(source, dict) and "path" in source:
        local["path"] = source["path"]
    if isinstance(value.get("classification"), str):
        classification = value["classification"]
        if classification == "restates-code-or-types":
            classification = "restates-code"
        if classification not in {
            "restates-code", "mechanically-enforceable", "irreducible-judgment"
        }:
            raise ValueError(f"Unrecognized recorded classification at {pointer}")
        destination = {
            key: value[key] for key in [
                "owners", "owner", "ownerOrDisposition", "code", "tests",
                "structuredOwners", "disposition", "proseDisposition",
                "obligationDisposition", "obligationIds", "status",
            ] if key in value
        }
        if "dispositionRef" in value:
            reference = value["dispositionRef"]
            if reference not in dispositions:
                raise ValueError(f"Unknown disposition {reference} at {pointer}")
            destination["sharedDisposition"] = dispositions[reference]
        yield {
            "record_kind": "source-disposition",
            "source_path": local["path"],
            "source_lines": compact(local.get("sourceLines", "")),
            "classification": classification,
            "concept": compact(value.get("concept", value.get("claim", value.get("sourceText", value.get("id", value.get("disposition", pointer)))))),
            "destination_or_disposition": compact(destination),
            "scope_or_limit": compact({
                key: value[key] for key in [
                    "qualification", "qualificationLimit", "limits", "closed"
                ] if key in value
            }),
            "source_status": local["source_status"],
            "receipt": pointer,
        }
    for key, child in value.items():
        # Source metadata is context, not a second claim tree.
        if key != "source":
            yield from recorded_rows(child, local, f"{pointer}/{key}", dispositions)


def rows():
    progress = json.loads((DIRECTORY / "corpus-progress.json").read_text())
    grouped = {}
    by_path = {source["path"]: source for source in progress["files"]}
    for source in progress["files"]:
        yield {
            "record_kind": "file-inventory",
            "source_path": source["path"], "source_bytes": source["bytes"],
            "source_lines": "", "classification": "",
            "concept": "Inventory status only; not an independently classified claim.",
            "destination_or_disposition": "",
            "scope_or_limit": "Original tracked inventory; alias is not a second body.",
            "source_status": source["status"], "receipt": "corpus-progress.json",
        }
        if source.get("receipt"):
            grouped.setdefault(source["receipt"], []).append(source)
    for receipt, sources in sorted(grouped.items()):
        document = json.loads((DIRECTORY / receipt).read_text())
        context = {
            "path": sources[0]["path"] if len(sources) == 1 else "",
            "source_status": "; ".join(sorted({s["status"] for s in sources})),
        }
        for row in recorded_rows(document, context, receipt + "#", document.get("dispositions", {})):
            if not row["source_path"]:
                raise ValueError(f"Missing source owner at {row['receipt']}")
            if row["source_path"] not in by_path:
                raise ValueError(f"Unknown inventoried source at {row['receipt']}")
            row["source_bytes"] = by_path[row["source_path"]]["bytes"]
            row["source_status"] = by_path[row["source_path"]]["status"]
            yield row


if __name__ == "__main__":
    writer = csv.DictWriter(sys.stdout, fieldnames=FIELDS, lineterminator="\n")
    writer.writeheader()
    writer.writerows(sorted(rows(), key=lambda row: (row["source_path"], row["receipt"])))
