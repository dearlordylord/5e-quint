import assert from "node:assert/strict";
import { Schema } from "effect";
import { Trait, TraitName } from "../../node_modules/traits/dist/Trait.js";
import {
  traitIgnores,
  excludeIgnored,
} from "../../node_modules/traits/dist/traitIgnores.js";

const name = Schema.decodeUnknownSync(TraitName);
assert.equal(name("domain-policy"), "domain-policy");
for (const invalid of [
  "trait-domain-policy",
  "DomainPolicy",
  "domain_policy",
  "x".repeat(81),
]) {
  assert.throws(() => name(invalid));
}
const decode = Schema.decodeUnknownSync(Trait);
const valid = {
  name: "domain-policy",
  subject: "source",
  requirement: "retain meaning",
  purpose: "correctness",
};
assert.equal(decode(valid).name, "domain-policy");
for (const field of ["name", "subject", "requirement", "purpose"]) {
  const value = { ...valid };
  delete value[field];
  assert.throws(() => decode(value));
}
assert.throws(() => decode({ ...valid, subject: " " }));
assert.equal(
  decode({ ...valid, applicability: "boundary", context: "example" }).context,
  "example",
);
assert.deepEqual(
  [
    ...traitIgnores(
      "// traits-ignore-file domain-policy: justified\nconst x=0;",
    ),
  ],
  ["domain-policy"],
);
assert.equal(
  traitIgnores("const x=0;\n// traits-ignore-file domain-policy: late").size,
  0,
);
assert.equal(traitIgnores("// traits-ignore-file domain-policy: ").size, 0);
assert.equal(
  excludeIgnored(
    "<!-- traits-ignore-file domain-policy: justified -->\n<!doctype html>",
  )([valid]).length,
  0,
);
console.log(
  "Pinned Traits schema/directive controls passed; no server, model, credentials or store opened.",
);
