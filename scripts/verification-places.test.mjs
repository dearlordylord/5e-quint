import assert from "node:assert/strict";
import { test } from "node:test";
import { readVerificationPlaces } from "./verification-places.mjs";

const machine = (gibibytes, cores) => ({
  memory: gibibytes * 1024 ** 3,
  cores,
});
const places = (env, host) => readVerificationPlaces(env, host).places;

test("places follow the scarcer of memory and cores, and never reach zero", () => {
  assert.equal(places({}, machine(58, 12)), 3);
  assert.equal(places({}, machine(25, 12)), 2);
  assert.equal(places({}, machine(64, 8)), 2);
  assert.equal(places({}, machine(15, 12)), 1);
  assert.equal(places({}, machine(4, 2)), 1);
  assert.equal(places({}, machine(1024, 256)), 16);
});

test("CI has one place unless the operator sets another number", () => {
  assert.equal(places({ CI: "true" }, machine(58, 12)), 1);
  assert.equal(
    places({ CI: "true", DND_VERIFICATION_PLACES: "3" }, machine(4, 2)),
    3,
  );
});

test("a whole-machine command takes every place that any command can use", () => {
  assert.deepEqual(
    readVerificationPlaces(
      { DND_VERIFICATION_WHOLE_MACHINE: "1", DND_VERIFICATION_PLACES: "2" },
      machine(58, 12),
    ),
    { places: 16, whole: true },
  );
});

test("malformed settings are rejected", () => {
  for (const value of ["", "0", "-1", "1.5", "17", "all"])
    assert.throws(
      () => readVerificationPlaces({ DND_VERIFICATION_PLACES: value }),
      /DND_VERIFICATION_PLACES/,
    );
  for (const value of ["", "0", "true"])
    assert.throws(
      () => readVerificationPlaces({ DND_VERIFICATION_WHOLE_MACHINE: value }),
      /DND_VERIFICATION_WHOLE_MACHINE/,
    );
});
