"""The classifier's output boundary; forum interpretation remains model judgment."""

from dataclasses import asdict, dataclass, fields
import json
from typing import Literal, get_args, get_origin, get_type_hints

RawCategory = Literal[
    "combat", "conditions", "hp_death", "ability_checks", "spellcasting",
    "movement", "equipment", "class_features", "rest_resources",
    "other_mechanics", "not_mechanics",
]


def parse_json(text):
    def unique_object(pairs):
        result = {}
        for name, value in pairs:
            if name in result:
                raise ValueError(f"duplicate classification field: {name}")
            result[name] = value
        return result

    return json.loads(text, object_pairs_hook=unique_object)


EMPTY_SUMMARY_CATEGORY: RawCategory = "not_mechanics"


@dataclass(frozen=True)
class Classification:
    is_raw: bool
    category: RawCategory
    rule_summary: str

    @classmethod
    def schema(cls):
        properties = {}
        for name, kind in get_type_hints(cls).items():
            if get_origin(kind) is Literal:
                properties[name] = {"type": "string", "enum": list(get_args(kind))}
            else:
                properties[name] = {"type": {bool: "boolean", str: "string"}[kind]}
        return {
            "type": "object",
            "properties": properties,
            "required": [field.name for field in fields(cls)],
            "additionalProperties": False,
            "if": {"properties": {"category": {"const": EMPTY_SUMMARY_CATEGORY}}},
            "then": {"properties": {"rule_summary": {"const": ""}}},
        }

    @classmethod
    def parse(cls, text):
        return cls.from_value(parse_json(text))

    @classmethod
    def from_value(cls, value):
        kinds = get_type_hints(cls)
        if not isinstance(value, dict) or value.keys() != kinds.keys():
            raise ValueError("classification must contain exactly its declared fields")
        for name, kind in kinds.items():
            field_value = value[name]
            if get_origin(kind) is Literal:
                valid = type(field_value) is str and field_value in get_args(kind)
            else:
                valid = type(field_value) is kind
            if not valid:
                raise ValueError(f"invalid classification field: {name}")
        if value["category"] == EMPTY_SUMMARY_CATEGORY and value["rule_summary"] != "":
            raise ValueError("not_mechanics requires an empty rule_summary")
        return cls(**value)

    def as_dict(self):
        return asdict(self)
