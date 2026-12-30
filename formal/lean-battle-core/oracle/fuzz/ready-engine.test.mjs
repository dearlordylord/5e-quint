import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
const self = fileURLToPath(import.meta.url),
  core = fileURLToPath(new URL("../../", import.meta.url));
const repo = path.resolve(process.env.DND_REPO ?? path.join(core, "../.."));
process.chdir(core);
assert.equal(
  spawnSync("bash", [
    path.join(repo, "scripts/assert-resource-lock.sh"),
    "broad",
  ]).status,
  0,
);
const enginePath = path.resolve(process.env.ORACLE_ENGINE);
const directory =
  process.env.READY_EVIDENCE ??
  fs.mkdtempSync(path.join(os.tmpdir(), "ready-law-"));
fs.mkdirSync(directory, { recursive: true });
const hash = (file) =>
  createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const write = (name, value) =>
  fs.writeFileSync(
    path.join(directory, name),
    JSON.stringify(
      value,
      (_key, item) =>
        item instanceof Map
          ? { map: [...item] }
          : item instanceof Set
            ? { set: [...item] }
            : item,
      2,
    ) + "\n",
  );
const source = path.join(
  repo,
  "packages/battle-runtime/src/battle-reducer/spells-resolve-release.ts",
);
const fingerprints = () =>
  Object.fromEntries(
    [
      self,
      enginePath,
      source,
      "oracle/adapters/ts.mjs",
      "oracle/sheets.generated.json",
      "oracle/sheets.json",
      ...[
        "accepted-ledgers",
        "ready-ledger",
        "reaction-ledger",
        "cast-accepted",
        "resource-ledger",
        "duration-ledger",
      ].map((n) => `oracle/fuzz/${n}.mjs`),
    ].map((file) => [file, hash(file)]),
  );
const setup = (second = false) => ({
  roster: [
    {
      id: "B",
      sheet: "evoker5",
      init: 30,
      team: "foes",
      with: {
        level: 3,
        spells: ["chromatic-orb"],
        cantrips: [],
        slots: [2, second ? 1 : 0],
      },
    },
    {
      id: "A",
      sheet: "evoker5",
      init: 25,
      team: "party",
      with: {
        level: 3,
        spells: ["shield", "grease"],
        cantrips: ["acid-splash"],
        slots: [2, 0],
      },
    },
    {
      id: "C",
      sheet: "evoker5",
      init: 10,
      team: "party",
      with: { level: 3, spells: ["shield"], cantrips: [], slots: [2, 0] },
    },
  ],
});
async function execute(mode) {
  const { Battle, play } = await import("../adapters/ts.mjs");
  const {
    initialAcceptedLedgers,
    advanceAcceptedLedgers,
    assertAcceptedLedgers,
  } = await import("./accepted-ledgers.mjs");
  const { checkState } = await import("./laws.mjs");
  const engine = await import(pathToFileURL(enginePath)),
    { sdk } = engine;
  const inputs = fingerprints(),
    results = [];
  try {
    for (const name of mode === "clean"
      ? [
          "expiry-reprepare",
          "end-Concentration",
          "decline-damage-lost-Concentration",
          "release-decline-Shield",
          "release-other-Shield",
          "decline-Grease-completes",
          "slot-level1-release",
          "slot-level2-release",
        ]
      : ["Ready-payment"]) {
      const second = name.startsWith("slot-level") || mode === "wrong-level";
      const selectedLevel =
        name === "slot-level2-release" || mode === "wrong-level" ? 2 : 1;
      const profile = setup(second);
      const battle = new Battle(profile),
        accepted = [],
        steps = [],
        tableFacts = [],
        admissions = [];
      battle.acceptedFold = {
        advance: advanceAcceptedLedgers,
        value: initialAcceptedLedgers(
          profile.roster,
          battle.sheets,
          battle.session.state,
          battle.observe(),
          battle.reactionAdmissions(),
          battle.resourceOpening(),
        ),
      };
      const capture = () =>
        structuredClone({
          state: battle.session.state,
          pending: battle.pending,
          ledger: battle.acceptedFold.value.ready,
          observation: battle.observe(),
        });
      battle.onAccepted = (
        before,
        after,
        operation,
        beforeSnapshot,
        afterSnapshot,
      ) =>
        accepted.push(
          structuredClone({
            before,
            after,
            operation,
            beforeSnapshot,
            afterSnapshot,
          }),
        );
      if (second) {
        assert.match(
          battle.continueSettlement.toString(),
          /this\.fromHigherSlot\(c\.choice\.subject\?\.procedureRef\)/,
        );
        battle.fromHigherSlot = () => false;
      }
      const originalSubmission = battle.resourceSubmission;
      battle.resourceSubmission = function (operation) {
        const submission = originalSubmission.call(this, operation);
        admissions.push(structuredClone({ operation, cast: submission.cast }));
        return submission;
      };
      const originalFact = battle.tableFact;
      battle.tableFact = function (pending) {
        const hole = pending.frontier.holes?.[0],
          subject = pending.frontier.replaySubject;
        let operation;
        if (
          hole?.kind === "targetChoice" &&
          subject.command === "releaseReadiedSpell"
        ) {
          const request = hole.spellTargetSpatialFactRequest;
          assert.equal(request.casterId, "B");
          assert.equal(request.requiresExactDistance, true);
          assert.equal(request.requiresEnemyProximityQualification, true);
          assert.ok(hole.choices.includes("C"));
          operation = {
            kind: "ordinarySubject",
            subject,
            fills: [
              {
                kind: hole.kind,
                holeId: hole.holeId,
                value: "C",
                spatialFacts: [
                  {
                    kind: "spellTarget",
                    casterId: request.casterId,
                    targetId: "C",
                    sourceProcedureRef: request.sourceProcedureRef,
                    distanceFeet: 30,
                    cover: "none",
                    attackerCover: "none",
                  },
                  {
                    kind: "rangedAttackEnemyProximity",
                    attackerId: request.casterId,
                    procedureRef: request.sourceProcedureRef,
                    enemies: [],
                  },
                ],
              },
            ],
          };
        } else operation = originalFact.call(this, pending);
        tableFacts.push(
          structuredClone({ frontier: pending.frontier, operation }),
        );
        return operation;
      };
      const check = () => {
        assertAcceptedLedgers(battle.acceptedFold.value);
        const law = battle.acceptedFold.value.ready;
        assert.deepEqual(law.excludedProfiles, {});
        for (const row of Object.values(law.rows))
          assert.equal(row.uncovered, null);
      };
      const submit = (label, action, refused = false) => {
        const before = capture(),
          session = battle.session,
          pending = battle.pending,
          fold = battle.acceptedFold;
        let output, error;
        try {
          output = action();
        } catch (e) {
          error = { message: e.message, reason: e.reason, raw: e.raw };
        }
        steps.push({ label, before, after: capture(), output, error });
        if (refused) {
          assert.ok(error || output?.result === "rejected");
          assert.equal(battle.session, session);
          assert.equal(battle.pending, pending);
          assert.equal(battle.acceptedFold, fold);
          assert.deepEqual(battle.session.state, before.state);
          assert.deepEqual(structuredClone(battle.pending), before.pending);
        } else {
          assert.equal(error, undefined, JSON.stringify(error));
          if (output?.result) assert.equal(output.result, "accepted");
        }
        if (mode === "clean") check();
      };
      const input = (text) => submit(text, () => play(battle, text));
      const ready = () => {
        const offered = battle.acts();
        const act = offered.find(
          (x) =>
            x.presentation?.invocation?.spellId === "chromatic_orb" &&
            x.subject.mode?.tag === "ready" &&
            x.subject.mode.trigger === "saveFailed" &&
            x.presentation.invocation.slotLevel === selectedLevel,
        );
        assert.ok(act);
        assert.equal(act.presentation.invocation.tag, "spellSlot");
        const bound = battle.session.state.combatants
          .get("B")
          .origin.execution.procedureBindings.find(
            (x) => x.procedureRef === act.subject.procedureRef,
          ).procedure.execution;
        assert.deepEqual(bound.resource, {
          tag: "spellSlot",
          slotPool: "spellcasting",
          slotLevel: selectedLevel,
        });
        assert.equal(act.presentation.invocation.slotLevel, selectedLevel);
        if (second)
          assert.deepEqual(
            [
              ...new Set(
                offered
                  .filter(
                    (x) =>
                      x.presentation?.invocation?.spellId === "chromatic_orb" &&
                      x.subject.mode?.tag === "ready" &&
                      x.subject.mode.trigger === "saveFailed",
                  )
                  .map((x) => x.presentation.invocation.slotLevel),
              ),
            ].sort(),
            [1, 2],
          );
        tableFacts.push({
          kind: "offered-slot-level-choice",
          selected: act,
          offered,
        });
        submit("actual offered Ready Orb", () =>
          battle.transact(
            { word: "chromatic-orb/fire", targets: [] },
            { kind: "ordinarySubject", subject: act.subject, fills: [] },
          ),
        );
      };
      let detected;
      try {
        check();
        ready();
        if (second && mode === "clean") {
          const row = battle.acceptedFold.value.ready.rows.B;
          assert.deepEqual(
            [row.expended, row.secondExpended],
            selectedLevel === 2 ? [0, 1] : [1, 0],
          );
          const latest = admissions.at(-1).cast.admission;
          assert.equal(latest.slotLevel, selectedLevel);
          assert.equal(latest.slotPool, "spellcasting");
        }
        if (mode !== "clean") {
          const law = battle.acceptedFold.value.ready;
          assert.equal(accepted.length, 1);
          assert.equal(law.counts.ready, 1);
          assert.equal(law.mismatch.owner, mode === "wrong-actor" ? "A" : "B");
          assert.equal(law.mismatch.reason, "slot-payment");
          assert.equal(
            law.mismatch.expected,
            ["wrong-actor", "wrong-level"].includes(mode) ? 0 : 1,
          );
          assert.equal(law.mismatch.slotPool, "spellcasting");
          assert.equal(law.mismatch.slotLevel, 1);
          assert.equal(
            law.mismatch.observed,
            mode === "double-debit"
              ? 2
              : ["wrong-actor", "wrong-level"].includes(mode)
                ? 1
                : 0,
          );
          assert.equal(
            battle.session.state.combatants.get("A").origin.spellcasting
              .spellSlots[0].expended,
            mode === "wrong-actor" ? 1 : 0,
          );
          if (mode === "wrong-level") {
            const row = law.rows.B;
            assert.equal(row.uncovered, null);
            assert.deepEqual([row.expended, row.secondExpended], [0, 1]);
            const slots =
              battle.session.state.combatants.get("B").origin.spellcasting
                .spellSlots;
            assert.deepEqual(
              [1, 2].map((level) =>
                Number(
                  slots.find((x) => Number(x.spellLevel) === level).expended,
                ),
              ),
              [1, 0],
            );
            assert.equal(
              slots.reduce((n, x) => n + Number(x.expended), 0),
              1,
            );
          }
          checkState(battle.session.state);
          assertAcceptedLedgers({
            ...battle.acceptedFold.value,
            ready: { ...law, mismatch: null },
          });
          assert.throws(
            () => assertAcceptedLedgers(battle.acceptedFold.value),
            (e) => e.law === "ready-resource",
          );
        } else if (name === "expiry-reprepare") {
          input("end");
          input("end");
          input("end");
          assert.equal(battle.observe().actor, "B");
          assert.equal(battle.acceptedFold.value.ready.counts.expired, 1);
          ready();
          assert.equal(battle.acceptedFold.value.ready.rows.B.expended, 2);
          assert.equal(battle.acceptedFold.value.ready.counts.ready, 2);
        } else if (name === "end-Concentration") {
          const act = battle
            .acts()
            .find((x) => x.subject.command === "endConcentration");
          assert.ok(act);
          submit("actual offered end Concentration", () =>
            battle.transact(
              { word: "end-concentration", targets: [] },
              { kind: "ordinarySubject", subject: act.subject, fills: [] },
            ),
          );
          assert.equal(
            battle.acceptedFold.value.ready.counts.lostConcentration,
            1,
          );
          assert.equal(battle.acceptedFold.value.ready.rows.B.expended, 1);
        } else if (name === "decline-Grease-completes") {
          input("end");
          input("grease B");
          input("d20 2");
          input("decline chromatic-orb");
          assert.equal(battle.pending, null);
          assert.equal(battle.acceptedFold.value.ready.rows.A.expended, 1);
          assert.equal(battle.acceptedFold.value.ready.rows.B.expended, 1);
          assert.equal(battle.acceptedFold.value.ready.rows.B.reaction, true);
          assert.ok(battle.acceptedFold.value.ready.rows.B.held);
          assert.equal(battle.acceptedFold.value.ready.counts.declines, 1);
          assert.equal(battle.acceptedFold.value.ready.root, null);
        } else {
          input("end");
          input("acid-splash B");
          input("d20 2");
          assert.equal(battle.offer.decisionHole.trigger, "saveFailed");
          if (name === "decline-damage-lost-Concentration") {
            input("decline chromatic-orb");
            assert.equal(battle.acceptedFold.value.ready.counts.declines, 1);
            assert.equal(battle.hole.kind, "rolledDice");
            input("dice 4");
            assert.equal(battle.hole.kind, "concentrationSavingThrow");
            input("d20 2");
            assert.equal(
              battle.acceptedFold.value.ready.counts.lostConcentration,
              1,
            );
            assert.equal(battle.acceptedFold.value.ready.rows.B.expended, 1);
            assert.equal(battle.acceptedFold.value.ready.rows.B.reaction, true);
          } else {
            const release = battle.offer.choices.find(
              (x) => x.subject?.command === "releaseReadiedSpell",
            ).subject;
            assert.equal(release.readiedSpellCasterId, "B");
            assert.equal(
              release.procedureRef,
              battle.session.state.readiedSpells.get("B").procedureRef,
            );
            submit("B accepts exact offered release", () =>
              battle.decide(
                {
                  kind: "resolve",
                  responderId: "B",
                  choice: {
                    kind: "releaseReadiedSpell",
                    procedureRef: release.procedureRef,
                    fills: [],
                  },
                },
                {
                  ...battle.pending,
                  word: "chromatic-orb/fire",
                  reaction: "chromatic-orb",
                  targets: ["C"],
                  interrupted: ["B"],
                },
              ),
            );
            assert.equal(battle.hole.kind, "attackRoll");
            submit("lawful Orb hit", () =>
              battle.answer(
                sdk.attackRollFill(battle.hole, {
                  total: 15 + battle.hole.attackBonus,
                  naturalD20: 15,
                }),
              ),
            );
            input(
              name === "release-other-Shield" ? "shield" : "decline shield",
            );
            const hole = battle.hole;
            assert.equal(hole.kind, "rolledDice");
            submit(
              "wrong Orb dice refused",
              () => battle.answer(sdk.damageRollFillWithGroups(hole, [[1]])),
              true,
            );
            submit("exact pending Orb retry", () =>
              battle.answer(
                sdk.damageRollFillWithGroups(hole, [
                  selectedLevel === 2 ? [1, 2, 3, 4] : [1, 2, 3],
                ]),
              ),
            );
            assert.equal(battle.hole.kind, "rolledDice");
            assert.equal(battle.pending.frontier.replaySubject.actorId, "A");
            assert.equal(battle.acceptedFold.value.ready.rows.B.held, null);
            assert.equal(battle.acceptedFold.value.ready.counts.completions, 1);
            assert.deepEqual(
              [
                battle.acceptedFold.value.ready.rows.B.expended,
                battle.acceptedFold.value.ready.rows.B.secondExpended,
              ],
              selectedLevel === 2 ? [0, 1] : [1, 0],
            );
            input("dice 4");
            assert.equal(battle.pending, null);
            assert.equal(battle.acceptedFold.value.ready.rows.A.expended, 0);
            assert.equal(
              battle.acceptedFold.value.ready.rows.C.expended,
              name === "release-other-Shield" ? 1 : 0,
            );
            input("end");
            assert.equal(battle.observe().actor, "C");
            assert.equal(
              battle.acceptedFold.value.ready.rows.B.reaction,
              false,
            );
            input("end");
            assert.equal(battle.observe().actor, "B");
            assert.equal(battle.acceptedFold.value.ready.rows.B.reaction, true);
            assert.deepEqual(
              [
                battle.acceptedFold.value.ready.rows.B.expended,
                battle.acceptedFold.value.ready.rows.B.secondExpended,
              ],
              selectedLevel === 2 ? [0, 1] : [1, 0],
            );
          }
        }
      } catch (e) {
        detected = { message: e.message, stack: e.stack };
      }
      if (second && mode === "clean" && !detected) {
        const resolved = accepted.filter(
          (x) =>
            x.operation.kind === "interruptDecision" &&
            x.operation.fill.value.kind === "resolve",
        );
        assert.equal(resolved.length, 1);
        assert.equal(resolved[0].operation.fill.value.responderId, "B");
        assert.equal(
          resolved[0].operation.fill.value.choice.kind,
          "releaseReadiedSpell",
        );
      }
      write(name + ".json", {
        name,
        mode,
        setup: profile,
        steps,
        accepted,
        tableFacts,
        admissions,
        adapterPolicy: second
          ? {
              override: "fromHigherSlot returns false for this fixture",
              original: Battle.prototype.fromHigherSlot.toString(),
              settlement: Battle.prototype.continueSettlement.toString(),
            }
          : null,
        detected,
        final: capture(),
        faultHits: engine.readyLawFaultProbe?.hits ?? 0,
      });
      assert.equal(detected, undefined, detected?.stack);
      if (mode !== "clean") assert.equal(engine.readyLawFaultProbe.hits, 1);
      results.push({
        name,
        acceptedTransitions: accepted.length,
        suppliedInputs: steps.length,
        status: mode === "clean" ? "PASS" : "ACCEPTED-FAULT-DETECTED",
        faultHits: engine.readyLawFaultProbe?.hits ?? 0,
        counts: battle.acceptedFold.value.ready.counts,
        oldChecksPassWithReadyLawDisabled: mode !== "clean" ? true : undefined,
      });
    }
  } finally {
    write("receipt.json", {
      mode,
      results,
      before: inputs,
      after: fingerprints(),
    });
    assert.deepEqual(fingerprints(), inputs);
  }
  console.log(JSON.stringify(results));
}
async function buildFault(name) {
  const { build } = await import(
    pathToFileURL(path.join(repo, "node_modules/esbuild/lib/main.js"))
  );
  const original = fs.readFileSync(source, "utf8"),
    before = hash(source);
  const from = "      ...expendSpellSlot(state, actorId, resource),";
  const expressions = {
    "missing-debit": "state",
    "double-debit":
      "expendSpellSlot(expendSpellSlot(state, actorId, resource), actorId, resource)",
    "wrong-level":
      "expendSpellSlot(state, actorId, { ...resource, slotLevel: 1 })",
    "wrong-actor":
      "expendSpellSlot(expendSpellSlot(state, actorId, resource), [...state.combatants.keys()].find(id => id !== actorId)!, resource)",
  };
  assert.equal(original.split(from).length, 2);
  const to = `      ...(readyLawFaultProbe.hits++, ${expressions[name]}),`;
  let loads = 0;
  const outfile = path.join(directory, name + ".mjs"),
    entry =
      fs.readFileSync("oracle/adapters/engine-entry.ts", "utf8") +
      `\nexport { readyLawFaultProbe } from ${JSON.stringify(source)};\n`;
  await build({
    stdin: {
      contents: entry,
      loader: "ts",
      resolveDir: path.join(repo, "packages/character-battle-runtime/src"),
    },
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node22",
    logLevel: "warning",
    outfile,
    plugins: [
      {
        name,
        setup(api) {
          api.onLoad({ filter: /spells-resolve-release\.ts$/ }, (args) => {
            if (args.path !== source) return;
            loads++;
            return {
              contents:
                "export const readyLawFaultProbe = { hits: 0 };\n" +
                original.replace(from, to),
              loader: "ts",
            };
          });
        },
      },
    ],
  });
  assert.equal(loads, 1);
  assert.equal(hash(source), before);
  return {
    name,
    source,
    sourceSha256: before,
    outfile,
    engineSha256: hash(outfile),
    loads,
  };
}
if (process.argv[2] === "--child") await execute(process.argv[3]);
else {
  const run = (mode, engine) => {
    const childDirectory = path.join(directory, mode);
    fs.mkdirSync(childDirectory, { recursive: true });
    const child = spawnSync(process.execPath, [self, "--child", mode], {
      encoding: "utf8",
      timeout: 90_000,
      env: {
        ...process.env,
        ORACLE_ENGINE: engine,
        READY_EVIDENCE: childDirectory,
      },
    });
    fs.writeFileSync(
      path.join(childDirectory, "stdout.log"),
      child.stdout ?? "",
    );
    fs.writeFileSync(
      path.join(childDirectory, "stderr.log"),
      child.stderr ?? "",
    );
    write(mode + "-command.json", {
      mode,
      engine,
      status: child.status,
      signal: child.signal,
      error: child.error?.message,
    });
    assert.equal(child.status, 0, child.stderr);
  };
  run("clean", enginePath);
  const faults = [];
  for (const name of [
    "missing-debit",
    "double-debit",
    "wrong-actor",
    "wrong-level",
  ]) {
    const fault = await buildFault(name);
    faults.push(fault);
    run(name, fault.outfile);
  }
  write("fault-builds.json", faults);
  console.log(
    "Ready accepted observer: eight clean histories and four independently reached accepted-debit faults passed.",
  );
}
