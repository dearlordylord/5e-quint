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


def classification_category(value):
    category = {
        "restates-code-or-types": "restates-code",
        "Restates code or types": "restates-code",
        "Mechanically enforceable": "mechanically-enforceable",
        "Irreducible judgment call": "irreducible-judgment",
    }.get(value, value)
    if category not in {"restates-code", "mechanically-enforceable", "irreducible-judgment"}:
        raise ValueError(f"Unrecognized recorded classification: {value}")
    return category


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
        for key in ["sourceLines", "sourceSha256", "sourceUtf8Bytes"]:
            if key in source:
                local[key] = source[key]
    if isinstance(value.get("classification"), str):
        classification = classification_category(value["classification"])
        destination = {
            key: value[key] for key in [
                "owners", "owner", "ownerOrDisposition", "code", "tests",
                "structuredOwners", "disposition", "proseDisposition",
                "obligationDisposition", "obligationIds", "status",
            ] if key in value
        }
        if "terminalProseDisposition" in value:
            if "proseDisposition" in value:
                destination["initialProseDisposition"] = value["proseDisposition"]
            destination["proseDisposition"] = value["terminalProseDisposition"]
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


def receipt_rows(document, context, receipt):
    dispositions = document.get("dispositions", {})
    yield from recorded_rows(document, context, receipt + "#", dispositions)
    concepts = document.get("concepts")
    ranges = document.get("sourceRanges")
    if not isinstance(concepts, dict) or not isinstance(ranges, list):
        return
    source_context = dict(context)
    source = document.get("source", {})
    if isinstance(source, dict) and "path" in source:
        source_context["path"] = source["path"]
    for index, source_range in enumerate(ranges):
        first, last = source_range.get("startLine"), source_range.get("endLine")
        references = source_range.get("concepts")
        if (type(first) is not int or type(last) is not int or
                first < 1 or last < first or
                not isinstance(references, list) or not references):
            raise ValueError(f"Invalid source range at {receipt}#/sourceRanges/{index}")
        for reference_index, name in enumerate(references):
            concept = concepts.get(name) if isinstance(name, str) else None
            if not isinstance(concept, dict) or not isinstance(concept.get("classification"), str):
                raise ValueError(f"Unknown classified concept {name!r} at {receipt}#/sourceRanges/{index}")
            yield from recorded_rows(
                {**concept, "sourceLines": [first, last]}, source_context,
                f"{receipt}#/sourceRanges/{index}/concepts/{reference_index}", dispositions,
            )


def rows():
    progress = json.loads((DIRECTORY / "corpus-progress.json").read_text())
    supplement = json.loads((DIRECTORY / "source-format-supplement.json").read_text())
    sources = list(progress["files"])
    for source in supplement["files"]:
        sources.append({
            **source,
            "status": source.get("status", "supplementary: " + source["disposition"]),
        })
    grouped = {}
    by_path = {source["path"]: source for source in sources}
    if len(by_path) != len(sources):
        raise ValueError("Duplicate file across original and supplementary inventories")
    for source in sources:
        yield {
            "record_kind": "file-inventory",
            "source_path": source["path"], "source_bytes": source["bytes"],
            "source_lines": "", "classification": "",
            "concept": "Inventory status only; not an independently classified claim.",
            "destination_or_disposition": "",
            "scope_or_limit": "Original tracked inventory or supplementary format; alias is not a second body.",
            "source_status": source["status"],
            "receipt": "corpus-progress.json" if source in progress["files"] else "source-format-supplement.json",
        }
        if source.get("receipt"):
            grouped.setdefault(source["receipt"], []).append(source)
    for index, source in enumerate(supplement["files"]):
        if "classification" in source:
            yield {
                "record_kind": "source-disposition",
                "source_path": source["path"], "source_bytes": source["bytes"],
                "source_lines": "whole supplementary metadata/fixture record",
                "classification": classification_category(source["classification"]),
                "concept": source["role"],
                "destination_or_disposition": source["disposition"],
                "scope_or_limit": source.get("limit", ""),
                "source_status": by_path[source["path"]]["status"],
                "receipt": f"source-format-supplement.json#/files/{index}",
            }
    for receipt, sources in sorted(grouped.items()):
        document = json.loads((DIRECTORY / receipt).read_text())
        context = {
            "path": sources[0]["path"] if len(sources) == 1 else "",
            "source_status": "; ".join(sorted({s["status"] for s in sources})),
        }
        for row in receipt_rows(document, context, receipt):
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
