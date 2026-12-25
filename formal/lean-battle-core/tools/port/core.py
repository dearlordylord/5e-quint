"""Closed-world reading of a record.

A record is wrapped in a `Node`. Reading a field through it leaves a trace, and at the end
`Record.audit` goes over the raw JSON: a field that nobody read and that `ignore.json` does not name
blocks the record. So a mapper cannot forget a field, it can only fail to say what it means.
"""
import collections
import fnmatch
import importlib
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))


def load(name):
    with open(os.path.join(HERE, name), encoding="utf8") as f:
        return json.load(f)


class Missing(Exception):
    """This part of the record cannot be said. `what` is `slot:kind` or `slot:kind(detail)`."""

    def __init__(self, what, why=""):
        super().__init__(what)
        self.what, self.why = what, why


class Node:
    """An object of the record. `node["x"]` and `node.get("x")` count as reading `x`."""

    def __init__(self, raw, path, record):
        self.raw, self.record = raw, record
        self._kind = raw.get("kind") if isinstance(raw.get("kind"), str) else None
        self.path = path + (f"<{self._kind}>" if self._kind and path else "")

    @property
    def kind(self):
        """The word of the node. Whoever takes a node apart has to ask for it, see `Record.audit`."""
        self.record.read.add((id(self.raw), "kind"))
        return self._kind

    @kind.setter
    def kind(self, word):
        self._kind = word

    def _wrap(self, value, path):
        if isinstance(value, dict):
            return Node(value, path, self.record)
        if isinstance(value, list):
            return [self._wrap(v, path) for v in value]
        return value

    def __contains__(self, key):
        return key in self.raw

    def __getitem__(self, key):
        if key not in self.raw:
            raise Missing(f"absent:{self.kind or 'node'}.{key}", "the record has no such field")
        self.record.read.add((id(self.raw), key))
        return self._wrap(self.raw[key], f"{self.path}.{key}")

    def get(self, key, default=None):
        return self[key] if key in self.raw else default

    def want(self, key, *values):
        """Reads a field that may only have these values. Anything else is a missing word."""
        value = self.raw.get(key)
        if value not in values:
            raise Missing(f"value:{self.kind or 'node'}.{key}={json.dumps(value)}")
        self.record.read.add((id(self.raw), key))
        return value


# ---------------------------------------------------------------- mappers

MAPPERS = {}


def maps(slot, *kinds):
    """Registers the meaning of a node kind in a position. One file in `kinds/` for each kind."""
    def register(fn):
        for kind in kinds:
            if (slot, kind) in MAPPERS:
                raise SystemExit(f"two mappers for {slot}:{kind}")
            MAPPERS[slot, kind] = fn
        return fn
    return register


def load_mappers():
    for name in sorted(os.listdir(os.path.join(HERE, "kinds"))):
        if name.endswith(".py") and name != "__init__.py":
            importlib.import_module(f"kinds.{name[:-3]}")


# ---------------------------------------------------------------- one record

class Record:
    def __init__(self, raw, ids, ignore, library=None):
        self.raw, self.ids, self.ignore_list, self.library = raw, ids, ignore, library or {}
        self.id, self.kind = raw["id"], raw["kind"]
        self.read = {(id(raw), k) for k in ("id", "kind", "name", "provenance")}
        self.missing = {}                       # what -> why
        self.cuts = []                          # named facets that are left out
        self.ignored = collections.OrderedDict()  # what -> reason
        self.closed = [id(raw.get("provenance"))]  # raw nodes that are dealt with as a whole
        self.words = {}                         # (word, "mapped" | "ignored: reason")
        self.outside = None                     # reason why it plays no part in a battle
        self.casts = []                         # `Rule`s of spells that this item casts

    @property
    def node(self):
        return Node(self.raw, "", self)

    @property
    def base(self):
        return self.ids[self.id][0]

    @property
    def word(self):
        return re.sub(r"^(stat_block|magic_item)_", "", self.id).replace("_", "-")

    @staticmethod
    def family(mechanics):
        """The mechanics with their family as the kind."""
        mechanics.kind = mechanics["family"]
        return mechanics

    @property
    def section(self):
        return self.raw["provenance"].get("section", "")

    def cut(self, facet):
        """Leaves out something that a creature MAY do. Every battle of the model must still be a battle
        of the rule: what always happens, or what forbids something, must not be cut."""
        if facet not in self.cuts:
            self.cuts.append(facet)

    def fail(self, e):
        self.missing.setdefault(e.what, e.why)

    def close(self, value):
        """The whole of it is accounted for. Text and numbers are, as soon as they are read."""
        for v in value if isinstance(value, list) else [value]:
            if isinstance(v, Node):
                self.closed.append(id(v.raw))

    def map(self, slot, node, *args):
        """What `node` means in this position. An unknown kind blocks the record and gives `None`."""
        name = f"{slot}:{node.kind}"
        reason = self.ignore_list["kinds"].get(name)
        if (slot, node.kind) in MAPPERS:
            self.words[name, "mapped"] = 1
            try:
                return MAPPERS[slot, node.kind](node, *args)
            except Missing as e:
                self.fail(e)
        elif reason:
            self.ignored.setdefault(name, reason)
            self.words[name, "ignored: " + reason] = 1
        else:
            self.fail(Missing(name))
        self.close(node)
        return None

    def try_map(self, slot, node, *args):
        """Like `map`, but the caller decides what a missing word means: it is raised."""
        if (slot, node.kind) not in MAPPERS:
            raise Missing(f"{slot}:{node.kind}")
        self.words[f"{slot}:{node.kind}", "mapped"] = 1
        return MAPPERS[slot, node.kind](node, *args)

    def number(self, node):
        """A number that is written as a node. There is only one way so far."""
        return self.try_map("literal", node)

    # ---- what nobody read

    def ignored_field(self, path):
        plain = path.replace("[]", "")
        for pattern, reason in self.ignore_list["fields"].items():
            if fnmatch.fnmatchcase(plain, pattern):
                self.ignored.setdefault(pattern, reason)
                return True
        return False

    def audit(self, value=None, path=""):
        if value is None:
            value = self.raw
        if isinstance(value, list):
            for v in value:
                self.audit(v, path)
        elif isinstance(value, dict) and id(value) not in self.closed:
            kind = value.get("kind")
            here = path + (f"<{kind}>" if isinstance(kind, str) and path else "")
            for key, v in value.items():
                if key == "kind" and path:
                    if isinstance(v, str) and (id(value), key) not in self.read:
                        self.fail(Missing(f"kind:{v}", f"nobody looked at the word at {here}"))
                    continue
                if (id(value), key) in self.read:
                    self.audit(v, f"{here}.{key}")
                elif not self.ignored_field(f"{here}.{key}"):
                    self.fail(Missing(f"field:{(kind or path.rsplit('.', 1)[-1].split('<')[0])}.{key}", f"at {here}.{key}"))
