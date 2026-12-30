import copy
import re
import unittest

import content
import port
from core import load, load_mappers


class CurseMetadataTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        load_mappers()
        cls.records = content.records()

    def translate(self, raw):
        return port.translate(raw, load("ids.json"), load("ignore.json"),
                              load("gaps.json"), self.records)

    def test_hex_marks_target_not_concentration_anchor(self):
        record, module = self.translate(self.records["hex"])
        self.assertEqual(record.missing, {})
        text = module.text()
        effects = re.findall(r"def (effect\w*) .*?: EffectKind where\n(.*?)(?=\n\ndef)", text, re.S)
        self.assertEqual(sum("isCurse := true" in body for _, body in effects), 1)
        target = next(name for name, body in effects if "isCurse := true" in body)
        self.assertIn("checkModes", next(body for name, body in effects if name == target))
        self.assertIn(f".applyEffect ({target} v x) .target", text)
        self.assertNotRegex(text, rf"\.applyEffect \({target}[^)]*\) \.source")

    def test_absent_metadata_uses_false_default(self):
        raw = copy.deepcopy(self.records["hex"])
        del raw["mechanics"]["attachment"]["value"]["isCurse"]
        record, module = self.translate(raw)
        self.assertEqual(record.missing, {})
        self.assertNotIn("isCurse", module.text())

    def test_invalid_metadata_is_rejected(self):
        for value in (False, 1, "true", None):
            with self.subTest(value=value):
                raw = copy.deepcopy(self.records["hex"])
                raw["mechanics"]["attachment"]["value"]["isCurse"] = value
                record, _ = self.translate(raw)
                self.assertIn("value:mark.isCurse", record.missing)

    def test_remove_curse_remains_unsupported(self):
        record, _ = self.translate(self.records["remove_curse"])
        self.assertTrue(record.missing)


if __name__ == "__main__":
    unittest.main()
