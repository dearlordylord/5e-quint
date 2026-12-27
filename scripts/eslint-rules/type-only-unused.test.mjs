import assert from "node:assert/strict";
import { test } from "node:test";
import { lintRuleWithOxlint } from "./oxlint-rule-test-support.mjs";
import { legacySuppressionRules } from "./type-only-unused.mjs";

for (const source of [
  'const runtimeOnlyForType=["a","b"] as const; export type Choice=typeof runtimeOnlyForType[number];',
  "const value={key:1}; export type T=typeof value.key;",
  "const value=1; function read(){type T=typeof value;}",
  "const {_value}=factory(); export type T=typeof _value;",
])
  test(`rejects a value consumed only by type queries ${source}`, () => {
    assert.equal(lintRuleWithOxlint(source, "type-only-unused").length, 1);
  });

for (const source of [
  "const value=1; export type T=typeof value; console.log(value);",
  "export const value=1; export type T=typeof value;",
  "const value=1; export {value}; export type T=typeof value;",
  'import {value} from "dep"; export type T=typeof value;',
  "const value=1;",
  "type Value=number; export type T=Value;",
])
  test(`preserves value usage or checks owned by other rules ${source}`, () => {
    assert.deepEqual(lintRuleWithOxlint(source, "type-only-unused"), []);
  });

test("legacy suppression mapping retains both ordinary and type-only unused checks", () => {
  assert.deepEqual(
    legacySuppressionRules["@typescript-eslint/no-unused-vars"],
    ["eslint/no-unused-vars", "dnd/type-only-unused"],
  );
});

for (const source of [
  "function value(){} export type T=typeof value;",
  "class Value{} export type T=typeof Value;",
  "export function value(arg:number){type T=typeof arg;}",
  "let value:number; export type T=typeof value;",
])
  test(`rejects other runtime declarations used only by type queries ${source}`, () => {
    assert.equal(lintRuleWithOxlint(source, "type-only-unused").length, 1);
  });
test("preserves the default after-used argument policy", () => {
  assert.deepEqual(
    lintRuleWithOxlint(
      "export function value(before:number,used:number){type T=typeof before;return used;}",
      "type-only-unused",
    ),
    [],
  );
});

test("typed const underscore exemptions belong to the scoped discard runner", () => {
  assert.equal(
    lintRuleWithOxlint(
      "const _value:number=factory(); export type T=typeof _value;",
      "type-only-unused",
    ).length,
    1,
  );
});

test("anonymous callback parameters used only by type queries remain unused", () => {
  assert.equal(
    lintRuleWithOxlint(
      "export const run=(arg:number)=>{type T=typeof arg;};",
      "type-only-unused",
    ).length,
    1,
  );
});

test("after-used includes destructured and defaulted later parameters", () => {
  for (const source of [
    "export function run(before:number,used:number=1){type T=typeof before;return used;}",
    "export function run(before:number,{used}:{used:number}){type T=typeof before;return used;}",
  ])
    assert.deepEqual(lintRuleWithOxlint(source, "type-only-unused"), []);
});

for (const source of [
  "function value(){return value()} export type T=typeof value;",
  "class Value{static create(){return new Value()}} export type T=typeof Value;",
  "const value=()=>value(); export type T=typeof value;",
])
  test(`self-reference does not make a type-only declaration used ${source}`, () => {
    assert.equal(lintRuleWithOxlint(source, "type-only-unused").length, 1);
  });
test("type signatures declare no runtime arguments", () => {
  assert.deepEqual(
    lintRuleWithOxlint(
      "export type Change=(combatant:number)=>typeof combatant;",
      "type-only-unused",
    ),
    [],
  );
});

test("runtime parameter reads count inside their owning function", () => {
  assert.deepEqual(
    lintRuleWithOxlint(
      "export function value(arg:number){type T=typeof arg; return arg;}",
      "type-only-unused",
    ),
    [],
  );
});
