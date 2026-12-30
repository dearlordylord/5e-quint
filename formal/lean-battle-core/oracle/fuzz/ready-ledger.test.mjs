import assert from "node:assert/strict";
import {
  initialReadyLedger,
  advanceReadyLedger,
  assertReadyLedger,
} from "./ready-ledger.mjs";
const roster = [{ id: "B" }, { id: "A" }];
const sheets = Object.fromEntries(
  roster.map(({ id }) => [id, { class: "wizard", level: 3, slots: [2, 0] }]),
);
const subject = {
  tag: "actionSpell",
  actorId: "B",
  procedureRef: "orb",
  mode: { tag: "ready", trigger: "saveFailed" },
};
const resource = { tag: "spellSlot", slotPool: "spellcasting", slotLevel: 1 };
const invocation = {
  procedure: "chainedSpellAttackDamage",
  access: { tag: "prepared" },
  resource,
  spellRuleFacts: { castingSource: { className: "wizard" } },
};
const snap = { currentActorId: "B", round: 1 };
function state({ paidB = 0, paidA = 0, held = false, reaction = true } = {}) {
  return {
    currentTurnStart: "started",
    interruptStack: [],
    readiedSpells: new Map(
      held
        ? [
            [
              "B",
              {
                procedureRef: "orb",
                trigger: "saveFailed",
                expiresAt: { kind: "startOfTurn", combatantId: "B" },
              },
            ],
          ]
        : [],
    ),
    combatants: new Map(
      roster.map(({ id }) => [
        id,
        {
          combatantId: id,
          reactionAvailable: id === "B" ? reaction : true,
          concentration:
            id === "B" && held ? { sourceProcedureRef: "orb" } : null,
          origin: {
            kind: "character",
            classLevels: [{ className: "wizard", level: 3 }],
            execution: {
              scopeRef: id + "-scope",
              procedureBindings: [
                {
                  procedureRef: "orb",
                  procedure: { kind: "spellInvocation", execution: invocation },
                },
              ],
            },
            spellcasting: {
              spellSlots: [
                {
                  ...resource,
                  spellLevel: 1,
                  count: 2,
                  expended: id === "B" ? paidB : paidA,
                },
              ],
            },
          },
        },
      ]),
    ),
  };
}
const descriptor = {
  kind: "fresh",
  subject,
  admission: {
    spellId: "chromatic_orb",
    procedure: invocation.procedure,
    access: "prepared",
    resource: "spellSlot",
    slotPool: "spellcasting",
    slotLevel: 1,
    className: "wizard",
    scopeRef: "B-scope",
  },
};
const start = () => initialReadyLedger(roster, sheets, state(), snap);
const transition = (after, extra = {}) => ({
  before: state(),
  after,
  beforeSnapshot: snap,
  afterSnapshot: snap,
  operation: { kind: "ordinarySubject", subject, fills: [] },
  outcome: { tag: "settled" },
  offered: null,
  submission: { cast: descriptor },
  ...extra,
});
const clean = advanceReadyLedger(
  start(),
  transition(state({ paidB: 1, held: true })),
);
assertReadyLedger(clean);
assert.equal(clean.rows.B.expended, 1);
assert.equal(clean.counts.ready, 1);
for (const [after, owner, expected, observed] of [
  [state({ held: true }), "B", 1, 0],
  [state({ paidB: 2, held: true }), "B", 1, 2],
  [state({ paidA: 1, held: true }), "B", 1, 0],
]) {
  const bad = advanceReadyLedger(start(), transition(after));
  assert.equal(bad.mismatch.owner, owner);
  assert.equal(bad.mismatch.reason, "slot-payment");
  assert.equal(bad.mismatch.expected, expected);
  assert.equal(bad.mismatch.observed, observed);
  assert.throws(
    () => assertReadyLedger(bad),
    (error) => error.law === "ready-resource",
  );
  assert.equal(
    advanceReadyLedger(
      bad,
      transition(state(), { submission: { cast: { kind: "unknown" } } }),
    ),
    bad,
  );
}
assert.equal(
  initialReadyLedger(roster, sheets, state({ paidB: 1 }), snap).mismatch
    .expected,
  0,
);
assert.equal(start().rows.B.expended, 0);
const release = {
  tag: "runtimeCommand",
  actorId: "A",
  command: "releaseReadiedSpell",
  readiedSpellCasterId: "B",
  procedureRef: "orb",
};
const offered = {
  kind: "interruptDecision",
  decisionHole: { holeId: "release" },
  choices: [{ kind: "nestedProcedure", subject: release }],
};
const decision = (kind) => ({
  kind: "interruptDecision",
  fill: {
    kind: "interruptDecision",
    holeId: "release",
    value: {
      kind,
      responderId: "B",
      ...(kind === "resolve" && {
        choice: { kind: release.command, procedureRef: "orb", fills: [] },
      }),
    },
  },
});
const otherTurn = { currentActorId: "A", round: 1 };
const declined = advanceReadyLedger(
  clean,
  transition(state({ paidB: 1, held: true }), {
    before: state({ paidB: 1, held: true }),
    beforeSnapshot: otherTurn,
    afterSnapshot: otherTurn,
    operation: decision("decline"),
    offered,
    submission: { cast: { kind: "pending" } },
  }),
);
assertReadyLedger(declined);
assert.equal(declined.rows.B.held.procedure, "orb");
assert.equal(declined.rows.B.reaction, true);
assert.equal(declined.counts.declines, 1);
const active = state({ paidB: 1, held: true, reaction: false });
active.interruptStack = [{ frame: { activeInterrupt: { subject: release } } }];
const releasing = advanceReadyLedger(
  clean,
  transition(active, {
    before: state({ paidB: 1, held: true }),
    beforeSnapshot: otherTurn,
    afterSnapshot: otherTurn,
    operation: decision("resolve"),
    offered,
    outcome: {
      tag: "needsHoles",
      frontier: { kind: "ordinaryHoles", replaySubject: release },
    },
    submission: { cast: { kind: "pending" } },
  }),
);
assertReadyLedger(releasing);
assert.equal(releasing.rows.B.expended, 1);
assert.equal(releasing.rows.B.reaction, false);
const completed = advanceReadyLedger(
  releasing,
  transition(state({ paidB: 1, reaction: false }), {
    before: active,
    beforeSnapshot: otherTurn,
    afterSnapshot: otherTurn,
    operation: { kind: "ordinarySubject", subject: release, fills: [] },
    offered: { kind: "ordinaryHoles", replaySubject: release },
    submission: { cast: { kind: "pending" } },
  }),
);
assertReadyLedger(completed);
assert.equal(completed.rows.B.held, null);
assert.equal(completed.rows.B.expended, 1);
assert.equal(completed.counts.completions, 1);
const expiry = advanceReadyLedger(
  clean,
  transition(state({ paidB: 1 }), {
    before: state({ paidB: 1, held: true }),
    beforeSnapshot: otherTurn,
    afterSnapshot: { ...snap, round: 2 },
    operation: {
      kind: "ordinarySubject",
      subject: { tag: "runtimeCommand", command: "endTurn", actorId: "A" },
      fills: [],
    },
    submission: { cast: { kind: "other" } },
  }),
);
assertReadyLedger(expiry);
assert.equal(expiry.counts.expired, 1);
assert.equal(expiry.rows.B.expended, 1);
assert.equal(expiry.rows.B.reaction, true);
const failure = {
  kind: "concentrationSavingThrow",
  holeId: "con",
  combatantId: "B",
};
const lost = advanceReadyLedger(
  clean,
  transition(state({ paidB: 1 }), {
    before: state({ paidB: 1, held: true }),
    beforeSnapshot: otherTurn,
    afterSnapshot: otherTurn,
    operation: {
      kind: "ordinarySubject",
      subject: { tag: "actionSpell", actorId: "A", procedureRef: "acid" },
      fills: [
        { kind: failure.kind, holeId: "con", value: { succeeded: false } },
      ],
    },
    offered: {
      kind: "ordinaryHoles",
      replaySubject: { tag: "actionSpell", actorId: "A", procedureRef: "acid" },
      holes: [failure],
    },
    submission: { cast: { kind: "pending" } },
  }),
);
assertReadyLedger(lost);
assert.equal(lost.counts.lostConcentration, 1);
assert.equal(lost.rows.B.expended, 1);
const unrelated = { ...release, readiedSpellCasterId: "A" };
const badContinuation = advanceReadyLedger(
  releasing,
  transition(state({ paidB: 1, reaction: false }), {
    before: active,
    beforeSnapshot: otherTurn,
    afterSnapshot: otherTurn,
    operation: { kind: "ordinarySubject", subject: unrelated, fills: [] },
    offered: { kind: "ordinaryHoles", replaySubject: release },
    submission: { cast: { kind: "pending" } },
  }),
);
assert.equal(badContinuation.mismatch.reason, "continuation-not-offered");
const waiting = advanceReadyLedger(
  start(),
  transition(state(), {
    outcome: {
      tag: "needsHoles",
      frontier: { kind: "ordinaryHoles", replaySubject: subject },
    },
  }),
);
const unrelatedCompletion = advanceReadyLedger(
  waiting,
  transition(state(), {
    operation: {
      kind: "ordinarySubject",
      subject: { tag: "runtimeCommand", command: "endTurn", actorId: "A" },
      fills: [],
    },
    submission: { cast: { kind: "other" } },
  }),
);
assert.equal(
  unrelatedCompletion.mismatch.reason,
  "root-completed-by-unrelated-continuation",
);
assert.equal(unrelatedCompletion.counts.ready, 0);
assert.equal(unrelatedCompletion.rows.B.expended, 0);
const unsupported = initialReadyLedger(
  roster,
  { ...sheets, B: { ...sheets.B, level: 5 } },
  state(),
  snap,
);
assert.equal(
  unsupported.excludedProfiles.B,
  "opening:Wizard3-declared-level1-and2-slots-required",
);
const unknown = advanceReadyLedger(
  start(),
  transition(state({ paidB: 1, held: true }), {
    submission: { cast: { kind: "unknown" } },
  }),
);
assert.equal(unknown.rows.B.uncovered, "history:unknown-cast-provenance");
assert.equal(unknown.counts.ready, 0);
assert.ok(Object.isFrozen(clean) && Object.isFrozen(clean.rows.B));
const greaseSubject = {
  tag: "actionSpell",
  actorId: "A",
  procedureRef: "grease",
  mode: { tag: "cast" },
};
const greaseBefore = state({ paidB: 1, held: true });
greaseBefore.combatants.get("A").origin.execution.procedureBindings.push({
  procedureRef: "grease",
  procedure: {
    kind: "spellInvocation",
    execution: {
      ...invocation,
      procedure: "persistentAreaSaveCondition",
      spellCombiningKey: "grease",
    },
  },
});
const greaseDescriptor = {
  kind: "fresh",
  subject: greaseSubject,
  admission: {
    ...descriptor.admission,
    spellId: "grease",
    procedure: "persistentAreaSaveCondition",
    scopeRef: "A-scope",
  },
};
const pendingGrease = advanceReadyLedger(
  clean,
  transition(greaseBefore, {
    before: greaseBefore,
    beforeSnapshot: otherTurn,
    afterSnapshot: otherTurn,
    operation: { kind: "ordinarySubject", subject: greaseSubject, fills: [] },
    submission: { cast: greaseDescriptor },
    outcome: {
      tag: "needsHoles",
      frontier: { kind: "ordinaryHoles", replaySubject: greaseSubject },
    },
  }),
);
const beforeDecline = structuredClone(greaseBefore);
beforeDecline.interruptStack = [
  {
    frame: {
      trigger: "saveFailed",
      continuation: { kind: "replay", subject: greaseSubject },
      eligibleResponders: ["B"],
      choices: offered.choices,
    },
  },
];
beforeDecline.interruptStack[0].frame.choices = [
  {
    ...offered.choices[0],
    initialHoles: [
      {
        kind: "damageTypeChoice",
        holeId: "damage-type",
        label: "Presentation only",
      },
    ],
  },
];
const declineTransition = transition(
  state({ paidA: 1, paidB: 1, held: true }),
  {
    before: beforeDecline,
    beforeSnapshot: otherTurn,
    afterSnapshot: otherTurn,
    operation: decision("decline"),
    offered,
    submission: { cast: { kind: "pending" } },
  },
);
const resumedGrease = advanceReadyLedger(pendingGrease, declineTransition);
assertReadyLedger(resumedGrease);
assert.equal(resumedGrease.rows.A.expended, 1);
assert.ok(resumedGrease.rows.B.held);
assert.equal(resumedGrease.rows.B.reaction, true);
assert.equal(resumedGrease.root, null);
const unrelatedDecline = structuredClone(beforeDecline);
unrelatedDecline.interruptStack[0].frame.continuation.subject = {
  ...greaseSubject,
  procedureRef: "unrelated",
};
const badDecline = advanceReadyLedger(pendingGrease, {
  ...declineTransition,
  before: unrelatedDecline,
});
assert.equal(
  badDecline.mismatch.reason,
  "root-completed-by-unrelated-continuation",
);
assert.equal(badDecline.rows.A.expended, 0);
const unknownDecision = {
  kind: "interruptDecision",
  fill: {
    kind: "interruptDecision",
    holeId: "unknown",
    value: {
      kind: "resolve",
      responderId: "X",
      choice: {
        kind: "castTriggeredReactionSpell",
        procedureRef: "unsupported-counterspell",
        fills: [],
      },
    },
  },
};
const unsupportedTransition = transition(state({ paidB: 1, held: true }), {
  before: beforeDecline,
  beforeSnapshot: otherTurn,
  afterSnapshot: otherTurn,
  operation: unknownDecision,
  offered: {
    kind: "interruptDecision",
    decisionHole: { holeId: "unknown" },
    choices: [],
  },
  submission: { cast: { kind: "pending" } },
});
const unsupportedChild = advanceReadyLedger(
  pendingGrease,
  unsupportedTransition,
);
assertReadyLedger(unsupportedChild);
assert.equal(
  unsupportedChild.rows.A.uncovered,
  "history:unsupported-nested-responder",
);
assert.equal(unsupportedChild.rows.B.uncovered, null);
assert.equal(unsupportedChild.root, null);
const damagedUnrelatedOwner = advanceReadyLedger(pendingGrease, {
  ...unsupportedTransition,
  after: state({ held: true }),
});
assert.equal(damagedUnrelatedOwner.mismatch.owner, "B");
assert.equal(damagedUnrelatedOwner.mismatch.reason, "slot-payment");
assert.equal(
  advanceReadyLedger(damagedUnrelatedOwner, unsupportedTransition),
  damagedUnrelatedOwner,
);
const unknownDecline = advanceReadyLedger(pendingGrease, {
  ...unsupportedTransition,
  after: state({ paidA: 1, paidB: 1, held: true }),
  operation: {
    ...unknownDecision,
    fill: {
      ...unknownDecision.fill,
      value: { kind: "decline", responderId: "X" },
    },
  },
});
assertReadyLedger(unknownDecline);
assert.equal(
  unknownDecline.rows.A.uncovered,
  "history:unsupported-nested-responder",
);
assert.equal(unknownDecline.rows.B.uncovered, null);
const releaseUncovered = advanceReadyLedger(releasing, {
  ...unsupportedTransition,
  before: active,
  after: state({ paidB: 1, reaction: false }),
});
assertReadyLedger(releaseUncovered);
assert.equal(
  releaseUncovered.rows.B.uncovered,
  "history:unsupported-nested-responder",
);
assert.equal(releaseUncovered.rows.A.uncovered, null);
assert.equal(releaseUncovered.release, null);
const unknownSubject = {
  tag: "unitFeature",
  actorId: "X",
  procedureRef: "unsupported-work",
};
const unknownOrdinary = advanceReadyLedger(pendingGrease, {
  ...unsupportedTransition,
  operation: { kind: "ordinarySubject", subject: unknownSubject, fills: [] },
  offered: { kind: "ordinaryHoles", replaySubject: unknownSubject },
});
assertReadyLedger(unknownOrdinary);
assert.equal(
  unknownOrdinary.rows.A.uncovered,
  "history:unsupported-feature-item-or-action",
);
assert.equal(unknownOrdinary.rows.B.uncovered, null);
assert.equal(unknownOrdinary.root, null);
console.log(
  "Ready scalar law: declared allowance, missing/double/wrong debit, sticky mismatch, decline/release, expiry, lost Concentration and continuation identity passed. Real acceptance is checked separately.",
);
const twoLevelSheets = { ...sheets, B: { ...sheets.B, slots: [2, 1] } };
function twoLevelState({ first = 0, second = 0, held = false } = {}) {
  const value = state({ paidB: first, held });
  const origin = value.combatants.get("B").origin;
  origin.spellcasting.spellSlots.push({
    ...resource,
    spellLevel: 2,
    count: 1,
    expended: second,
  });
  origin.execution.procedureBindings[0].procedure.execution = {
    ...invocation,
    resource: { ...resource, slotLevel: 2 },
  };
  return value;
}
const twoLevelOpening = initialReadyLedger(
  roster,
  twoLevelSheets,
  twoLevelState(),
  snap,
);
assertReadyLedger(twoLevelOpening);
const twoLevelTransition = (after) =>
  transition(after, {
    before: twoLevelState(),
    submission: {
      cast: {
        ...descriptor,
        admission: { ...descriptor.admission, slotLevel: 2 },
      },
    },
  });
const correctLevel = advanceReadyLedger(
  twoLevelOpening,
  twoLevelTransition(twoLevelState({ second: 1, held: true })),
);
assertReadyLedger(correctLevel);
assert.deepEqual(
  [correctLevel.rows.B.expended, correctLevel.rows.B.secondExpended],
  [0, 1],
);
const wrongLevel = advanceReadyLedger(
  twoLevelOpening,
  twoLevelTransition(twoLevelState({ first: 1, held: true })),
);
assert.equal(wrongLevel.rows.B.uncovered, null);
assert.deepEqual(wrongLevel.mismatch, {
  owner: "B",
  reason: "slot-payment",
  ordinal: 1,
  expected: 0,
  observed: 1,
  slotPool: "spellcasting",
  slotLevel: 1,
});
const zeroSecond = state();
zeroSecond.combatants.get("B").origin.spellcasting.spellSlots.push({
  ...resource,
  spellLevel: 2,
  count: 0,
  expended: 0,
});
assertReadyLedger(initialReadyLedger(roster, sheets, zeroSecond, snap));
zeroSecond.combatants.get("B").origin.spellcasting.spellSlots[1].expended = 1;
assert.equal(
  initialReadyLedger(roster, sheets, zeroSecond, snap).mismatch.slotLevel,
  2,
);
const absentSecond = initialReadyLedger(roster, twoLevelSheets, state(), snap);
assert.equal(absentSecond.mismatch.reason, "slot-profile");
assert.equal(absentSecond.mismatch.slotLevel, 2);
console.log(
  "Ready level identity: declared levels1/2, same-total wrong-level debit, absent/present zero rows passed.",
);
