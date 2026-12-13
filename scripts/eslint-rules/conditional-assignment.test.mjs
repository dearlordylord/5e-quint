import assert from "node:assert/strict";
import { test } from "node:test";
import parser from "@typescript-eslint/parser";
import { Linter } from "eslint";
import rule from "./conditional-assignment.mjs";

const ruleId = "dnd/conditional-assignment";

function lint(body) {
  return new Linter().verify(
    `function example(flag: boolean, kind: number) {
  ${body}
}`,
    {
      files: ["**/*.ts"],
      languageOptions: { parser },
      plugins: { dnd: { rules: { "conditional-assignment": rule } } },
      rules: { [ruleId]: "error" },
    },
    { filename: "fixture.ts" },
  );
}

const invalid = {
  "if/else": `
    if (flag) value = 1;
    else value = 2;`,
  "else-if chain": `
    if (flag) value = 1;
    else if (kind === 0) value = 2;
    else value = 3;`,
  "nested alternatives": `
    if (flag) {
      if (kind === 0) value = 1;
      else value = 2;
    } else {
      value = 3;
    }`,
  "switch with grouped cases": `
    switch (kind) {
      case 0:
      case 1: { value = 1; break; }
      default: value = 2;
    }`,
  "switch with a nested alternative and an early return": `
    switch (kind) {
      case 0:
        if (flag) value = 1;
        else value = 2;
        return valueFromElsewhere();
      default: value = 3;
    }`,
  "branches with a shadowed local": `
    if (flag) {
      { let value = 0; value += 1; }
      value = 1;
    } else {
      value = 2;
    }`,
};

for (const [name, branches] of Object.entries(invalid)) {
  test(`reports the declaration for ${name}`, () => {
    const messages = lint(`let value: number; ${branches} return value;`);
    assert.equal(messages.length, 1);
    const [message] = messages;
    assert.equal(message.ruleId, ruleId);
    assert.equal(message.messageId, "placeholder");
    assert.equal(message.line, 2);
    assert.equal(message.column, 7);
    assert.match(message.message, /expression.*return a value.*record/);
  });
}

const valid = {
  accumulator: `
    let value: number;
    if (flag) value = 1; else value = 2;
    for (let i = 0; i < kind; i++) value += i;
    return value;`,
  "loop writes from outer arms": `
    let value: number;
    if (flag) {
      for (let i = 0; i < kind; i++) value = i;
    } else value = 2;
    return value;`,
  "loop counter without a declaration initializer": `
    let i: number;
    for (i = 0; i < kind; i++) consume(i);
    return i;`,
  "builder used within each branch": `
    let value: number[];
    if (flag) { value = []; value.push(1); }
    else { value = []; value.push(2); }
    return value;`,
  "initialized local with intervening reads": `
    let value = 0;
    consume(value);
    if (flag) value = 1; else value = 2;
    return value;`,
  "sequential writes in one arm": `
    let value: number;
    if (flag) { value = 1; value = 2; }
    else value = 3;
    return value;`,
  "sequential conditionals": `
    let value: number;
    if (flag) value = 1;
    if (kind) value = 2;
    return value;`,
  "switch fallthrough": `
    let value: number;
    switch (kind) {
      case 0: value = 1; if (flag) break;
      default: value = 2;
    }
    return value;`,
  "assignment during switch dispatch": `
    let value: number;
    switch (kind) {
      case (value = 1): break;
      default: value = 2;
    }
    return value;`,
  "a deferred write": `
    let value: number;
    if (flag) register(() => { value = 1; });
    else value = 2;
    return value;`,
  "write from destructuring": `
    let value: number;
    if (flag) [value] = [1]; else value = 2;
    return value;`,
  "self-referential write": `
    let value: number;
    if (flag) value = value + 1; else value = 2;
    return value;`,
  "value read only within a branch": `
    let value: number;
    if (flag) { value = 1; consume(value); } else value = 2;`,
};

for (const [name, body] of Object.entries(valid)) {
  test(`allows ${name}`, () => {
    assert.deepEqual(lint(body), []);
  });
}

test("reports a placeholder declared and consumed within one loop iteration", () => {
  const messages = lint(`
    while (flag) {
      let value: number;
      if (kind) value = 1; else value = 2;
      consume(value);
    }
  `);
  assert.deepEqual(
    messages.map((message) => message.ruleId),
    [ruleId],
  );
});

test("allows a binding overwritten by alternative branches across loop iterations", () => {
  for (const loop of [
    "while (flag)",
    "for (const item of items)",
    "for (let index = 0; index < 3; index++)",
  ]) {
    assert.deepEqual(
      lint(`let value: number;
        ${loop} {
          if (kind) value = 1;
          else value = 2;
        }
        return value;`),
      [],
      loop,
    );
  }
});

test("does not treat a labeled block break as a switch exit", () => {
  assert.deepEqual(
    lint(`let value: number;
      switch (kind) {
        case 0:
          value = 1;
          finish: { break finish; }
        default:
          value = 2;
      }
      return value;`),
    [],
  );
});

test("reports read-only closure captures created after the alternatives", () => {
  const messages = lint(`let value: number;
    if (flag) value = 1;
    else value = 2;
    return items.map(() => value);`);
  assert.deepEqual(
    messages.map((message) => message.ruleId),
    [ruleId],
  );
});

for (const initializer of ["0", "null", "false", '""']) {
  test(`reports an initialized placeholder overwritten by both alternatives: ${initializer}`, () => {
    const messages = lint(`let value = ${initializer};
      if (flag) value = 1; else value = 2;
      return value;`);
    assert.deepEqual(
      messages.map((message) => message.messageId),
      ["placeholder"],
    );
  });
}

test("preserves an initializer with observable evaluation", () => {
  assert.deepEqual(
    lint(`let value = capture();
    if (flag) value = 1; else value = 2;
    return value;`),
    [],
  );
});
