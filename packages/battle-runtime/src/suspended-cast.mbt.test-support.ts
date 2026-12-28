import { expect, it } from "vitest";
import { DieRollResult } from "@dnd/shared/types";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import {
  booleanField,
  defineDriver,
  numberFromQuintInt,
  quintRecordField,
  quintStateRecord,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  endTurn,
  findHole,
  interruptDecisionFill,
  requireResolved,
  resolveReadySpellForTest,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  combatantId,
  type BattleFill,
  type BattleRuntimeSession,
} from "./index.ts";
import {
  spellCasterId as A,
  spellTargetId as B,
  greaseAreaId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  damageTypeChoiceFill,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const C = combatantId("suspended-other-wizard");
type Input = Parameters<typeof settleBattleRuntimeTransaction>[0];
type Settlement = ReturnType<typeof settleBattleRuntimeTransaction>;
const schema = {
  initSelf: {},
  initOther: {},
  doCastGrease: {},
  doFailSave: {},
  doReleaseOrb: {},
  doChooseType: {},
  doChooseTarget: {},
  doHit: {},
  doShield: {},
  doDamage: {},
  doEndTurn: {},
} as const;

function opening() {
  const first = spellBattle({
    casterHp: 40,
    casterMaxHp: 40,
    targetHp: 40,
    targetMaxHp: 40,
    preparedSpells: [spellRecord("grease"), spellRecord("shield")],
    spellSlots: [{ spellLevel: 1, count: 2 }],
    targetSpellcasting: wizardSpellcasting({
      cantrips: [],
      preparedSpells: [spellRecord("chromatic_orb")],
      spellSlots: [{ spellLevel: 1, count: 2 }],
    }),
    extraTargetIds: [C],
    extraTargetHp: 40,
    extraTargetMaxHp: 40,
    extraTargetSpellcasting: wizardSpellcasting({
      cantrips: [],
      preparedSpells: [spellRecord("shield")],
      spellSlots: [{ spellLevel: 1, count: 2 }],
    }),
  });
  const second = battleRuntimeSessionForTest({
    ...first,
    state: requireResolved(endTurn({ state: first.state, actorId: A })).state,
  });
  const orb = spellAct({
    session: second,
    spellId: "chromatic_orb",
    slotLevel: 1,
  });
  if (orb.subject.tag !== "actionSpell")
    throw new Error("Expected the offered Orb.");
  const readied = requireResolved(
    resolveReadySpellForTest({
      state: second.state,
      actorId: B,
      procedureRef: orb.subject.procedureRef,
      trigger: "saveFailed",
    }),
  ).state;
  const third = requireResolved(endTurn({ state: readied, actorId: B })).state;
  return battleRuntimeSessionForTest({
    ...second,
    state: requireResolved(endTurn({ state: third, actorId: C })).state,
  });
}

function driver() {
  return defineDriver(schema, () => {
    let session: BattleRuntimeSession = opening();
    let transaction: Input["transaction"] = null;
    let settlement: Settlement | null = null;
    let phase = "ready";
    let target = "A";
    const frontier = () => {
      if (settlement?.tag !== "needsHoles")
        throw new Error("Expected an offered question.");
      return settlement.resolution.envelope.frontier;
    };
    const step = (operation: Input["operation"], next: string) => {
      settlement = settleBattleRuntimeTransaction({
        session,
        transaction,
        operation,
      });
      if (settlement.tag !== "needsHoles" && settlement.tag !== "settled")
        throw new Error(`Unexpected settlement ${settlement.tag}`);
      session = settlement.resolution.session;
      transaction =
        settlement.tag === "needsHoles" ? settlement.transaction : null;
      phase = next;
    };
    const fill = (answer: BattleFill, next: string) => {
      const asked = frontier();
      if (asked.kind !== "holes") throw new Error("Expected ordinary holes.");
      step(
        {
          kind: "ordinarySubject",
          subject: asked.replaySubject,
          fills: [answer],
        },
        next,
      );
    };
    const hole = <K extends Parameters<typeof findHole>[1]>(kind: K) => {
      const asked = frontier();
      if (asked.kind !== "holes") throw new Error("Expected ordinary holes.");
      return findHole(asked.holes, kind);
    };
    const react = (
      command: "releaseReadiedSpell" | "castTriggeredReactionSpell",
      next: string,
    ) => {
      const asked = frontier();
      if (asked.kind !== "interruptDecision")
        throw new Error("Expected a real Reaction.");
      const choice = asked.choices.find(
        (c) => c.kind === "nestedProcedure" && c.subject.command === command,
      );
      if (
        choice?.kind !== "nestedProcedure" ||
        choice.subject.command !== command
      )
        throw new Error("Expected an offered spell Reaction.");
      const responderId = command === "releaseReadiedSpell" ? B : C;
      step(
        {
          kind: "interruptDecision",
          fill: interruptDecisionFill(asked.decisionHole, {
            kind: "resolve",
            responderId,
            choice: {
              kind: command,
              procedureRef: choice.subject.procedureRef,
              fills: [],
            },
          }),
        },
        next,
      );
    };
    const init = (victim: string) => {
      session = opening();
      transaction = null;
      settlement = null;
      phase = "ready";
      target = victim;
    };
    return {
      initSelf: () => init("A"),
      initOther: () => init("C"),
      doCastGrease: () => {
        const act = spellAct({ session, spellId: "grease", slotLevel: 1 });
        step(
          { kind: "ordinarySubject", subject: act.subject, fills: [] },
          "save",
        );
      },
      doFailSave: () =>
        fill(
          {
            kind: "savingThrowOutcome",
            holeId: hole("savingThrowOutcome").holeId,
            value: {
              area: {
                kind: "persistentAreaSaveConditionArea",
                areaId: greaseAreaId,
                originAnchorId: A,
                affectedTargetIds: [B],
              },
              outcomes: [
                {
                  targetId: B,
                  succeeded: false,
                  d20TestRoll: { tag: "single", naturalD20: DieRollResult(2) },
                },
              ],
            },
          },
          "release",
        ),
      doReleaseOrb: () => react("releaseReadiedSpell", "type"),
      doChooseType: () =>
        fill(damageTypeChoiceFill(hole("damageTypeChoice"), "fire"), "target"),
      doChooseTarget: () =>
        fill(
          spellTargetFill(
            hole("targetChoice"),
            "chromatic_orb",
            B,
            target === "A" ? A : C,
          ),
          "attack",
        ),
      doHit: () => {
        const attack = hole("attackRoll");
        fill(
          attackRollFill(attack, {
            naturalD20: 20,
            total: 20 + Number(attack.attackBonus),
          }),
          target === "A" ? "damage" : "shield",
        );
      },
      doShield: () => react("castTriggeredReactionSpell", "damage"),
      doDamage: () =>
        fill(
          damageRollFillWithGroups(hole("rolledDice"), [[1, 2, 3, 4, 5, 6]]),
          "settled",
        ),
      doEndTurn: () => {
        step(
          {
            kind: "ordinarySubject",
            subject: { tag: "runtimeCommand", command: "endTurn", actorId: A },
            fills: [],
          },
          "ended",
        );
      },
      getState: () => {
        const creature = (id: typeof A) => {
          const c = session.state.combatants.get(id);
          if (c === undefined) throw new Error("Expected combatant");
          return c;
        };
        const slots = (id: typeof A) => {
          const origin = creature(id).origin;
          return origin.kind === "character"
            ? (origin.spellcasting?.spellSlots.find((s) => s.spellLevel === 1)
                ?.expended ?? 0)
            : 0;
        };
        const asked =
          settlement?.tag === "needsHoles"
            ? settlement.resolution.envelope.frontier
            : null;
        return {
          phase,
          target,
          hpA: Number(creature(A).hp),
          hpC: Number(creature(C).hp),
          slotsA: slots(A),
          slotsB: slots(B),
          slotsC: slots(C),
          reactionA: creature(A).reactionAvailable,
          reactionB: creature(B).reactionAvailable,
          reactionC: creature(C).reactionAvailable,
          frontier:
            asked === null
              ? "resolved"
              : asked.kind === "interruptDecision"
                ? asked.trigger
                : asked.holes.map((h) => h.kind).join(","),
        };
      },
    };
  });
}

export function suspendedCastParity() {
  for (const [init, maxSteps] of [
    ["initSelf", 8],
    ["initOther", 9],
  ] as const) {
    it(
      `holds Grease's slot through a Readied Orb (${init})`,
      async () => {
        await runMbt({
          spec: mbtSpecPath(
            import.meta.dirname,
            "battle-runtime-suspended-cast.mbt.qnt",
          ),
          init,
          step: "step",
          driver: driver(),
          maxSteps,
          needsAllSteps: true,
          stateCheck: stateCheck(
            (raw) => {
              const q = quintRecordField(quintStateRecord(raw), "qState");
              return {
                phase: q["phase"],
                target: q["target"],
                hpA: numberFromQuintInt(q["hpA"], "hpA"),
                hpC: numberFromQuintInt(q["hpC"], "hpC"),
                slotsA: numberFromQuintInt(q["slotsA"], "slotsA"),
                slotsB: numberFromQuintInt(q["slotsB"], "slotsB"),
                slotsC: numberFromQuintInt(q["slotsC"], "slotsC"),
                reactionA: booleanField(q, "reactionA"),
                reactionB: booleanField(q, "reactionB"),
                reactionC: booleanField(q, "reactionC"),
                frontier: q["frontier"],
              };
            },
            (expected, actual) => {
              expect(actual).toEqual(expected);
              return true;
            },
          ),
        });
      },
      MBT_TEST_TIMEOUT_MS,
    );
  }
}
