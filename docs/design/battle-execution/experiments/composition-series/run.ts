import { isDeepStrictEqual, parseArgs } from "node:util";
import { run } from "../ordered-hit/core";
import type { Question, Scenario, Scene } from "./scenarios";
import {
  attackCase,
  mechanics,
  observerCase,
  primitiveCase,
  replacementCase,
  replayedSpark,
  siphonCase,
  spikeReceiptCase,
} from "./scenarios";

type Divergence = {
  label: string;
  actual: unknown;
  expected: unknown;
};
class ScenarioMismatch extends Error {
  constructor(readonly divergence: Divergence) {
    super(divergence.label);
  }
}

function equal(label: string, actual: unknown, expected: unknown) {
  if (!isDeepStrictEqual(actual, expected))
    throw new ScenarioMismatch({ label, actual, expected });
}

function execute(scenario: Scenario, questions = scenario.questions) {
  const dialogue: Question[] = [];
  try {
    const result = run(
      scenario.execute(),
      scenario.world,
      questions.map(([, answer]) => answer),
      (prompt, _world, index) => {
        // run calls this before it hands the answer to the generator.
        equal("question before answer", prompt, questions[index]?.[0]);
        dialogue.push([prompt, questions[index][1]]);
      },
    );
    scenario.verify(result.world, result.result, equal);
    return { dialogue };
  } catch (error) {
    const question = questions[dialogue.length]?.[0];
    const divergence =
      error instanceof ScenarioMismatch
        ? error.divergence
        : {
            label: "procedure stopped",
            actual: error instanceof Error ? error.message : String(error),
            expected: question ?? "procedure return",
          };
    return { dialogue, divergence };
  }
}

function knownDivergence(scenario: Scenario, failure: Divergence) {
  if (scenario.known === "three orderable consequences") {
    return (
      failure.label === "procedure stopped" &&
      failure.actual === "Ordered hit supports at most two items." &&
      typeof failure.expected === "string" &&
      failure.expected.startsWith("swing order hit consequences")
    );
  }
  if (scenario.known === "observer misses non-hit damage") {
    return (
      failure.label === scenario.known &&
      isDeepStrictEqual(failure.actual, [
        { source: "striker", target: "target", loss: 4, hit: "swing" },
      ])
    );
  }
  if (scenario.known === "no general damage receipt") {
    return failure.label === scenario.known && failure.actual === 3;
  }
  return (
    failure.label === "author rename repeats damage after reload" &&
    failure.actual === 14 &&
    failure.expected === 18
  );
}

function minimize(
  scenario: Scenario,
  original: NonNullable<ReturnType<typeof execute>["divergence"]>,
) {
  // Each attempt reruns the owning procedure and keeps the same first failure.
  // Keep answers for the verified prefix and a named expected question at the
  // boundary, otherwise a missing-answer error could masquerade as the failure.
  let attempt = scenario.questions;
  while (attempt.length > 0) {
    const smaller = attempt.slice(0, -1);
    if (!isDeepStrictEqual(execute(scenario, smaller).divergence, original))
      break;
    attempt = smaller;
  }
  const reproduced = execute(scenario, attempt);
  equal("minimized failure reproduces", reproduced.divergence, original);
  return { replay: attempt, answered: reproduced.dialogue.length };
}

type Entry = { scenario: Scenario; scene?: Scene };
const unpermuted = (
  registration: Scene["registration"],
  choices: Partial<Scene> = {},
) => ({
  scene: { registration, ...choices },
  scenario: attackCase({ registration, ...choices }),
});

function minimizeRules(entry: Entry, failure: Divergence) {
  const scene = entry.scene;
  if (!scene) return entry.scenario;
  let registration = scene.registration;
  for (const id of scene.registration) {
    const fewer = registration.filter((rule) => rule !== id);
    const candidate = attackCase({
      ...scene,
      registration: fewer,
      order: undefined,
    });
    if (isDeepStrictEqual(execute(candidate).divergence, failure))
      registration = fewer;
  }
  return attackCase({ ...scene, registration });
}

const baselines: Entry[] = [
  unpermuted([]),
  unpermuted(["brutal"]),
  unpermuted(["shield"], { defense: "block" }),
  unpermuted(["topple"]),
  unpermuted(["rebuke"]),
  unpermuted(["aura"]),
  unpermuted(["sneak"]),
  unpermuted(["burn"]),
  unpermuted(["topple", "brutal"], { damageFirst: false }),
  unpermuted(["topple", "shield"], { defense: "survive" }),
  unpermuted(["topple", "rebuke"], { damageFirst: false }),
  unpermuted(["topple"], { ready: "miss" }),
  unpermuted(["sneak", "trip"]),
  unpermuted(["sneak", "burn"]),
  unpermuted(["sneak", "shield"], { defense: "decline" }),
  unpermuted(["burn", "shield"], { defense: "block" }),
  unpermuted(["brutal", "shield"], { defense: "block" }),
  unpermuted(["burn", "rebuke"]),
  unpermuted(["aura", "rebuke"]),
  unpermuted(["topple", "aura"]),
  unpermuted(["topple", "shield", "rebuke"], { ready: "hit" }),
  unpermuted(["topple", "brutal", "rebuke"], {
    ready: "miss",
    damageFirst: false,
  }),
  unpermuted(["sneak", "burn", "trip"]),
  unpermuted(["sneak", "trip", "rebuke"], { ready: "hit" }),
  unpermuted(["sneak", "trip", "burn", "rebuke"], { ready: "hit" }),
  unpermuted(["sneak", "trip", "burn", "shield", "rebuke"], { ready: "hit" }),
  unpermuted(["sneak", "trip", "burn", "shield", "rebuke"], {
    defense: "block",
  }),
  ...[
    primitiveCase(true, false, 0),
    spikeReceiptCase(),
    primitiveCase(false, true, 2),
    primitiveCase(true, true, 2),
    primitiveCase(true, true, 10),
    replacementCase(false),
    replacementCase(true),
    siphonCase(false, false),
    siphonCase(true, false),
    siphonCase(true, true),
    observerCase(false, false),
    observerCase(true, false),
    observerCase(true, true),
    replayedSpark(false),
    replayedSpark(true),
  ].map((scenario) => ({ scenario })),
];

function randomSource(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function weight(scenario: Scenario) {
  // Each behavior carries its own weight. Use the mean across known levels
  // so adding more mechanics does not mechanically increase selection weight.
  const known = scenario.mechanics.flatMap((id) => {
    const level = mechanics[id].level;
    return level === null ? [] : [100 - (70 * (level - 1)) / 19];
  });
  return known.length ? known.reduce((a, b) => a + b) / known.length : 0;
}

function generate(scene: Scene, random: () => number) {
  const chance = () => random() < 0.5;
  const registration = [...scene.registration];
  for (let end = registration.length - 1; end > 0; end--) {
    const swap = Math.floor(random() * (end + 1));
    [registration[end], registration[swap]] = [
      registration[swap],
      registration[end],
    ];
  }
  const defense = (["decline", "block", "survive"] as const)[
    Math.floor(random() * 3)
  ];
  const ready =
    scene.ready === undefined
      ? undefined
      : (["decline", "miss", "hit"] as const)[Math.floor(random() * 3)];
  return unpermuted(registration, {
    defense,
    ready,
    die: random() < 0.2 ? 6 : defense === "survive" ? 14 : 8,
    useBrutal: chance(),
    useSneak: chance(),
    useBurn: chance(),
    useTopple: chance(),
    useTrip: chance(),
    fails: chance(),
    auraEnds: chance(),
    auraBlinds: chance(),
    useRebuke: chance(),
    damageFirst: chance(),
    fireUses: chance() ? 1 : 0,
    sneakUsed: chance(),
  });
}

const { values } = parseArgs({
  options: {
    seed: { type: "string", default: "1349" },
    runs: { type: "string", default: "512" },
    only: { type: "string" },
    "list-interactions": { type: "boolean" },
  },
});
const seed = Number(values.seed);
const repeatCount = Number(values.runs);
if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff)
  throw new Error("Seed must be an unsigned 32-bit integer");
if (!Number.isSafeInteger(repeatCount) || repeatCount < 0)
  throw new Error("Runs must be a nonnegative integer");

const focus = baselines.filter(
  ({ scenario }) => !values.only || scenario.id === values.only,
);
if (focus.length === 0) throw new Error(`No case named ${values.only}`);
const random = randomSource(seed);
let budget = 0;
const sampled = new Set<string>();
const weighted = focus.flatMap(({ scenario, scene }) => {
  const key = scenario.mechanics.toSorted().join("+");
  if (
    sampled.has(key) ||
    (!scene &&
      (scenario.owner !== "fixture primitives" ||
        scenario.mechanics.includes("observer")))
  )
    return [];
  sampled.add(key);
  const frequency = weight(scenario);
  if (frequency === 0) return [];
  budget += frequency;
  return [{ scenario, scene, limit: budget }];
});

const counts = new Map<
  Scenario["owner"],
  {
    runs: number;
    passing: number;
    knownFailures: number;
    unexpectedFailures: number;
    interactions: Set<string>;
    configuredSetsWithAnyPassingRun: Set<string>;
    configuredSetsWithFailures: Set<string>;
    verifiedInteractionSets: Set<string>;
    nestedRuns: number;
    inputVariants: Set<string>;
    registrationOrders: Set<string>;
    questions: Set<string>;
    dialogues: Set<string>;
  }
>();
const representatives = new Map<
  string,
  { entry: Entry; failure: Divergence }
>();
let unexpected = 0;

function record(entry: Entry) {
  const { scenario } = entry;
  const outcome = execute(scenario);
  const owner = counts.get(scenario.owner) ?? {
    runs: 0,
    passing: 0,
    knownFailures: 0,
    unexpectedFailures: 0,
    interactions: new Set<string>(),
    configuredSetsWithAnyPassingRun: new Set<string>(),
    configuredSetsWithFailures: new Set<string>(),
    verifiedInteractionSets: new Set<string>(),
    nestedRuns: 0,
    inputVariants: new Set<string>(),
    registrationOrders: new Set<string>(),
    questions: new Set<string>(),
    dialogues: new Set<string>(),
  };
  counts.set(scenario.owner, owner);
  const interaction = scenario.mechanics.toSorted().join("+");
  owner.runs++;
  owner.interactions.add(interaction);
  owner.inputVariants.add(
    JSON.stringify([
      interaction,
      scenario.world,
      scenario.questions.toSorted(([a], [b]) => a.localeCompare(b)),
    ]),
  );
  owner.registrationOrders.add(
    JSON.stringify([interaction, scenario.registration]),
  );
  owner.questions.add(
    JSON.stringify(outcome.dialogue.map(([question]) => question)),
  );
  owner.dialogues.add(JSON.stringify(outcome.dialogue));
  if (outcome.divergence === undefined) {
    owner.passing++;
    owner.configuredSetsWithAnyPassingRun.add(interaction);
    owner.verifiedInteractionSets.add(scenario.engaged.toSorted().join("+"));
    if ((scenario.depth ?? 1) > 1) owner.nestedRuns++;
    return;
  }
  owner.configuredSetsWithFailures.add(interaction);
  const known = knownDivergence(scenario, outcome.divergence);
  if (known) owner.knownFailures++;
  else {
    owner.unexpectedFailures++;
    unexpected++;
  }
  const key = known ? scenario.known! : JSON.stringify(outcome.divergence);
  if (!representatives.has(key))
    representatives.set(key, { entry, failure: outcome.divergence });
}

for (const entry of focus) record(entry);
for (let repeat = 0; repeat < repeatCount && weighted.length > 0; repeat++) {
  const ticket = random() * budget;
  const selected = weighted.find(({ limit }) => limit > ticket);
  if (!selected) continue;
  if (selected.scene) {
    record(generate(selected.scene, random));
  } else {
    const active = selected.scenario.mechanics;
    record({
      scenario: primitiveCase(
        active.includes("spikeDamage"),
        active.includes("heal"),
        Math.floor(random() * 18),
      ),
    });
  }
}

console.log(
  JSON.stringify(
    {
      seed,
      requestedSeededRuns: repeatCount,
      owners: Object.fromEntries(
        [...counts].map(([owner, count]) => [
          owner,
          {
            ...Object.fromEntries(
              Object.entries(count).map(([key, value]) => [
                key,
                value instanceof Set ? value.size : value,
              ]),
            ),
            configuredSetsWithAllRunsPassing:
              count.interactions.size - count.configuredSetsWithFailures.size,
            ...(values["list-interactions"]
              ? {
                  configuredKeys: [...count.interactions].sort(),
                  failingKeys: [...count.configuredSetsWithFailures].sort(),
                  verifiedKeys: [...count.verifiedInteractionSets].sort(),
                }
              : {}),
          },
        ]),
      ),
    },
    null,
    2,
  ),
);

for (const [tag, { entry, failure }] of representatives) {
  const reduced = minimizeRules(entry, failure);
  console.log(
    JSON.stringify({
      case: reduced.id,
      known: knownDivergence(entry.scenario, failure) ? tag : undefined,
      registration: reduced.registration,
      first: failure,
      ...minimize(reduced, failure),
    }),
  );
}
if (unexpected) process.exitCode = 1;
