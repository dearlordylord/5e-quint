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
