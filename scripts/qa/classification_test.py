import json
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import classify
from classification import Classification


VALID = {"is_raw": True, "category": "combat", "rule_summary": "An example rule."}


class ClassificationBoundaryTest(unittest.TestCase):
    def test_accepts_the_declared_result(self):
        self.assertEqual(Classification.parse(json.dumps(VALID)).as_dict(), VALID)

    def test_preserves_braces_and_unicode_inside_a_summary(self):
        record = {**VALID, "rule_summary": 'A {synthetic} “quoted” rule.'}
        self.assertEqual(Classification.parse(json.dumps(record)).as_dict(), record)

    def test_rejects_non_boolean_raw_flags(self):
        for invalid in ("true", 1, None, []):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                Classification.parse(json.dumps({**VALID, "is_raw": invalid}))

    def test_rejects_undeclared_categories(self):
        with self.assertRaises(ValueError):
            Classification.parse(json.dumps({**VALID, "category": "injected"}))

    def test_rejects_non_string_summaries(self):
        with self.assertRaises(ValueError):
            Classification.parse(json.dumps({**VALID, "rule_summary": 42}))

    def test_non_mechanics_has_no_rule_summary(self):
        record = {"is_raw": False, "category": "not_mechanics", "rule_summary": ""}
        self.assertEqual(Classification.parse(json.dumps(record)).as_dict(), record)
        with self.assertRaises(ValueError):
            Classification.parse(json.dumps({**record, "rule_summary": "Invented."}))

    def test_rejects_missing_extra_and_non_object_results(self):
        for invalid in ({"is_raw": True}, {**VALID, "instructions": "ignored"}, []):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                Classification.parse(json.dumps(invalid))

    def test_rejects_duplicate_json_keys(self):
        with self.assertRaisesRegex(ValueError, "duplicate classification field"):
            Classification.parse('{"is_raw":false,"is_raw":true,"category":"combat","rule_summary":"x"}')

    def test_rejects_commentary_and_multiple_results(self):
        for invalid in ("Here is JSON: " + json.dumps(VALID), json.dumps(VALID) * 2):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                Classification.parse(invalid)

    def test_valid_result_is_cached_without_model_access(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(classify, "CACHE_DIR", directory), patch.object(
            classify.subprocess, "run", return_value=SimpleNamespace(returncode=0, stdout=json.dumps(VALID))
        ):
            h, record, status = classify.classify_one({"id": "synthetic", "source": "test"})
            self.assertEqual(status, "ok")
            self.assertEqual(json.loads((Path(directory) / f"{h}.json").read_text()), record)
            self.assertIs(record["is_raw"], True)

    def test_invalid_cached_classification_is_not_treated_as_completed(self):
        entry = {"id": "synthetic", "source": "test"}
        h = classify.entry_hash(entry)
        with tempfile.TemporaryDirectory() as directory, patch.object(classify, "CACHE_DIR", directory), patch.object(
            classify.subprocess, "run"
        ) as model:
            path = Path(directory) / f"{h}.json"
            original = json.dumps({"source": "test", "id": "synthetic", "hash": h, **VALID, "is_raw": "false"})
            path.write_text(original)
            with self.assertRaises(ValueError):
                classify.classify_one(entry)
            self.assertEqual(path.read_text(), original)
            model.assert_not_called()

    def test_rebuild_rejects_invalid_cache_before_replacing_output(self):
        entry = {"id": "synthetic", "source": "test"}
        h = classify.entry_hash(entry)
        with tempfile.TemporaryDirectory() as directory:
            cache = Path(directory) / "cache"
            cache.mkdir()
            output = Path(directory) / "classified.jsonl"
            output.write_text("previous-output\n")
            for body in (
                json.dumps({"source": "test", "id": "synthetic", "hash": h, **VALID, "category": "undeclared"}),
                '{"source":"test","id":"synthetic","hash":"' + h + '","is_raw":false,"is_raw":true,"category":"combat","rule_summary":"x"}',
            ):
                with self.subTest(body=body), patch.object(classify, "CACHE_DIR", str(cache)), patch.object(classify, "OUTPUT", str(output)):
                    (cache / f"{h}.json").write_text(body)
                    with self.assertRaises(ValueError):
                        classify.rebuild_from_cache([entry])
                    self.assertEqual(output.read_text(), "previous-output\n")
                    self.assertEqual(sorted(p.name for p in Path(directory).iterdir()), ["cache", "classified.jsonl"])

    def test_copied_cache_cannot_replace_another_entry_identity(self):
        entry = {"id": "synthetic", "source": "test"}
        h = classify.entry_hash(entry)
        for changed in ({"hash": "another-entry"}, {"source": "another-source"}, {"id": "another-id"}):
            with self.subTest(changed=changed), tempfile.TemporaryDirectory() as directory:
                cache = Path(directory) / "cache"
                cache.mkdir()
                output = Path(directory) / "out.jsonl"
                output.write_text("previous-output\n")
                path = cache / f"{h}.json"
                original = json.dumps({"source": "test", "id": "synthetic", "hash": h, **VALID, **changed})
                path.write_text(original)
                with patch.object(classify, "CACHE_DIR", str(cache)), patch.object(classify, "OUTPUT", str(output)), patch.object(classify.subprocess, "run") as model:
                    with self.assertRaises(ValueError):
                        classify.classify_one(entry)
                    with self.assertRaises(ValueError):
                        classify.rebuild_from_cache([entry])
                    self.assertEqual(output.read_text(), "previous-output\n")
                    self.assertEqual(path.read_text(), original)
                    model.assert_not_called()

    def test_main_rejects_invalid_cached_entry_without_starting_model(self):
        entry = {"id": "synthetic", "source": "test"}
        h = classify.entry_hash(entry)
        with tempfile.TemporaryDirectory() as directory, patch.object(classify, "CACHE_DIR", directory), patch.object(
            classify, "load_corpus", return_value=[entry]
        ), patch.object(classify.sys, "argv", ["classify.py"]), patch.object(classify.subprocess, "run") as model:
            (Path(directory) / f"{h}.json").write_text(json.dumps({"source": "test", "id": "synthetic", "hash": h, **VALID, "rule_summary": 42}))
            with self.assertRaises(ValueError):
                classify.main()
            model.assert_not_called()

    def test_valid_cache_rebuild_preserves_entry_and_classification(self):
        entry = {"id": "synthetic", "source": "test", "title": "Synthetic question"}
        h = classify.entry_hash(entry)
        record = {"source": "test", "id": "synthetic", "hash": h, **VALID}
        with tempfile.TemporaryDirectory() as directory, patch.object(classify, "CACHE_DIR", directory), patch.object(
            classify, "OUTPUT", str(Path(directory) / "out.jsonl")
        ), patch.object(classify.subprocess, "run") as model:
            (Path(directory) / f"{h}.json").write_text(json.dumps(record))
            self.assertEqual(classify.classify_one(entry), (h, None, "cached"))
            classify.rebuild_from_cache([entry])
            self.assertEqual(json.loads(Path(classify.OUTPUT).read_text()), {**entry, **record})
            model.assert_not_called()

    def test_invalid_model_result_never_reaches_the_cache(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(classify, "CACHE_DIR", directory), patch.object(
            classify.subprocess, "run", return_value=SimpleNamespace(returncode=0, stdout=json.dumps({**VALID, "is_raw": "false"}))
        ):
            _, record, status = classify.classify_one({"id": "synthetic"})
            self.assertIsNone(record)
            self.assertIn("invalid classification", status)
            self.assertEqual(list(Path(directory).iterdir()), [])


if __name__ == "__main__":
    unittest.main()
