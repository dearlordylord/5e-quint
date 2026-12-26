import { availableParallelism, totalmem } from "node:os";

/** The most places a machine can have, and what a whole-machine command takes. */
export const MAXIMUM_PLACES = 16;
// The shared typecheck, the largest command measured, took 5.7 GiB. The rest is
// for whatever else the machine runs.
const MEMORY_PER_PLACE = 10 * 1024 ** 3;
// GOMAXPROCS and the MBT workers are 2 by default, and each has helpers. With 3
// cores for each of four commands on a shared host, two tests that take
// milliseconds alone ran into Vitest's limit of 5 s.
const CORES_PER_PLACE = 4;

function thisMachine() {
  return {
    memory: Math.min(totalmem(), process.constrainedMemory() || Infinity),
    cores: availableParallelism(),
  };
}

export function readVerificationPlaces(
  env = process.env,
  { memory, cores } = thisMachine(),
) {
  const whole = env.DND_VERIFICATION_WHOLE_MACHINE;
  if (whole !== undefined && whole !== "1")
    throw new Error("DND_VERIFICATION_WHOLE_MACHINE must be 1 or unset.");
  const override = env.DND_VERIFICATION_PLACES;
  if (
    override !== undefined &&
    (!/^[1-9][0-9]?$/.test(override) || Number(override) > MAXIMUM_PLACES)
  )
    throw new Error(
      `DND_VERIFICATION_PLACES must be an integer from 1 to ${MAXIMUM_PLACES}.`,
    );
  if (whole !== undefined) return { places: MAXIMUM_PLACES, whole: true };
  if (override !== undefined) return { places: Number(override), whole: false };
  if (env.CI) return { places: 1, whole: false };
  const fitting = Math.floor(
    Math.min(memory / MEMORY_PER_PLACE, cores / CORES_PER_PLACE),
  );
  return {
    places: Math.max(1, Math.min(fitting, MAXIMUM_PLACES)),
    whole: false,
  };
}

if (process.argv[1] === import.meta.filename) {
  try {
    const { places, whole } = readVerificationPlaces();
    process.stdout.write(`${places}\n${whole}\n`);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 64;
  }
}
