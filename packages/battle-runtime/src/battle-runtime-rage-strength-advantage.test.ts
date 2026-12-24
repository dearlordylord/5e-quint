// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.bonus-action-ongoing-rage
// KERNEL-COVERAGE: parity-witness BATTLE.SAVING_THROW.MODIFIER_COLLECTOR
// KERNEL-COVERAGE: parity-witness BATTLE.ABILITY_CHECK.ROLL_MODE_COLLECTOR
// RAW: .references/srd-5.2.1/classes.md, "Rage", Strength Advantage: "You have
// Advantage on Strength checks and Strength saving throws." Duration: "The Rage
// lasts until the end of your next turn".
import { SAVING_THROW_ROLL_MODE_MESSAGES } from "./battle-reducer/saving-throw-outcome-check.ts";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { DieRollResult } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  abilityCheckFill,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  discoverBattleActs,
  findAct,
  goblinId,
  grappleOutcomeFill,
  magicSubject,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  wizardId,
  type BattleRuntimeSession,
} from "./battle-runtime.test-support.ts";
import type { EscapeGrappleSkill } from "./battle-subjects.ts";
import {
  at,
  barbarianId,
  endTurns,
  grapple,
  grappled,
  grappleSave,
  rageBattle,
  raging,
} from "./rage-strength-advantage.test-support.ts";
import {
  gustOfWindAreaId,
  gustOfWindNorthDirectionId,
} from "./unit-profile-admission.test-support.ts";
import { directionalPersistentAreaEndTurnSaveAct } from "./unit-profile-admission-spell-fill.test-support.ts";

const ADVANTAGE = [{ targetId: barbarianId, rollMode: "advantage" }];
const rolledWithAdvantage = {
  tag: "multiple",
  first: DieRollResult(3),
  second: DieRollResult(15),
  rollMode: "advantage",
} as const;
const rolledOnce = { tag: "single", naturalD20: DieRollResult(4) } as const;

function castSave(
  session: BattleRuntimeSession,
  spellId: "entangle" | "gust_of_wind",
) {
  const { subject } = findAct(session, magicSubject(spellId));
  const hole = requireHole(
    resolveBattleSubject({ state: session.state, subject, fills: [] }),
    "savingThrowOutcome",
  );
  return { subject, hole };
}

/** The Barbarian caught by Entangle, on the turn after the Goblin's. */
function entangled(session: BattleRuntimeSession): BattleRuntimeSession {
  const { subject, hole } = castSave(session, "entangle");
  const [rollMode] = hole.targetRollModes;
  return endTurns(
    at(
      session,
      requireResolved(
        resolveBattleSubject({
          state: session.state,
          subject,
          fills: [
            savingThrowOutcomeFill(hole, [
              {
                targetId: barbarianId,
                succeeded: false,
                d20TestRoll:
                  rollMode?.rollMode === "advantage"
                    ? rolledWithAdvantage
                    : rolledOnce,
              },
            ]),
          ],
        }),
      ).state,
    ),
    wizardId,
    goblinId,
  );
}

function entangleEscape(session: BattleRuntimeSession) {
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "action" && subject.action === "escapeSpellRestraint",
  );
  const [hole] = act?.initialHoles ?? [];
  if (act === undefined || hole?.kind !== "abilityCheck") {
    throw new Error("Expected the check that breaks out of Entangle.");
  }
  return { subject: act.subject, hole };
}

function grappleEscape(
  session: BattleRuntimeSession,
  skill: EscapeGrappleSkill,
) {
  const [hole] = findAct(session.state, {
    tag: "action",
    actorId: barbarianId,
    action: "escapeGrapple",
    skill,
  }).initialHoles;
  if (hole?.kind !== "grappleOutcome" || hole.mode !== "escapeCheck") {
    throw new Error("Expected the check that escapes the Grapple.");
  }
  return hole;
}

/** The Barbarian under Reduce: Disadvantage on Strength checks and saves. */
function reduced(session: BattleRuntimeSession): BattleRuntimeSession {
  return at(
    session,
    battleStateWithAllocatedEffectForTest({
      state: session.state,
      ownerId: barbarianId,
      effect: {
        kind: "spellCreatureSizeChange",
        sourceCombatantId: wizardId,
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          "rage-strength-advantage-reduce",
        ),
        direction: "decrease",
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
      },
    }),
  );
}

describe("Rage: Advantage on Strength saving throws", () => {
  test("an area spell's Strength save lists Advantage for the raging Barbarian alone and takes the roll", () => {
    const session = endTurns(raging(rageBattle()), barbarianId);
    const { subject, hole } = castSave(session, "entangle");
    expect(hole).toMatchObject({ ability: "str", targetRollModes: ADVANTAGE });

    const outcome = { targetId: barbarianId, succeeded: true };
    const roll = (
      d20TestRoll: typeof rolledOnce | typeof rolledWithAdvantage,
    ) =>
      resolveBattleSubject({
        state: session.state,
        subject,
        fills: [savingThrowOutcomeFill(hole, [{ ...outcome, d20TestRoll }])],
      });
    expect(roll(rolledOnce)).toMatchObject({
      tag: "invalid",
      message: SAVING_THROW_ROLL_MODE_MESSAGES.advantage,
    });
    expect(roll(rolledWithAdvantage).tag).toBe("resolved");
  });

  test("a Grapple's Strength save has it, and its Dexterity save doesn't", () => {
    const session = endTurns(raging(rageBattle()), barbarianId, wizardId);
    const { target, hole } = grappleSave(session);
    expect(hole.targetSavingThrowChoices).toMatchObject([
      { ability: "str", targetRollModes: ADVANTAGE },
      { ability: "dex", targetRollModes: [] },
    ]);
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: grapple,
        fills: [
          target,
          {
            ...grappleOutcomeFill(hole, true),
            value: { succeeded: true, d20TestRoll: rolledWithAdvantage },
          },
        ],
      }).tag,
    ).toBe("resolved");
  });

  test("a lasting area's repeated Strength save has it while the Rage lasts, and not after", () => {
    const opening = rageBattle("gust_of_wind");
    const cast = (session: BattleRuntimeSession) => {
      const { subject, hole } = castSave(session, "gust_of_wind");
      expect(hole.targetRollModes).toEqual(ADVANTAGE);
      return at(
        session,
        requireResolved(
          resolveBattleSubject({
            state: session.state,
            subject,
            fills: [
              {
                kind: "savingThrowOutcome",
                holeId: hole.holeId,
                value: {
                  area: {
                    kind: "directionalPersistentAreaArea",
                    areaId: gustOfWindAreaId,
                    directionId: gustOfWindNorthDirectionId,
                    originAnchorId: wizardId,
                    affectedTargetIds: [],
                    creaturePushes: [],
                  },
                  outcomes: [],
                },
              },
            ],
          }),
        ).state,
      );
    };
    const repeatedSave = (session: BattleRuntimeSession) => {
      const act = directionalPersistentAreaEndTurnSaveAct(
        session.state,
        barbarianId,
      );
      const [hole] = act.initialHoles;
      if (hole?.kind !== "savingThrowOutcome") {
        throw new Error("Expected the Line's repeated save.");
      }
      return hole;
    };
    const secondTurn = endTurns(
      cast(endTurns(raging(opening), barbarianId)),
      wizardId,
      goblinId,
    );
    expect(repeatedSave(secondTurn)).toMatchObject({
      ability: "str",
      targetRollModes: ADVANTAGE,
    });

    // Nothing extends the Rage on the second turn, so it ends with it.
    const thirdTurn = endTurns(secondTurn, barbarianId, wizardId, goblinId);
    expect(repeatedSave(thirdTurn).targetRollModes).toEqual([]);
  });

  test("without Rage, or once it has ended, the questions list nothing", () => {
    const calm = endTurns(rageBattle(), barbarianId);
    const ended = endTurns(
      raging(rageBattle()),
      barbarianId,
      wizardId,
      goblinId,
      barbarianId,
    );
    for (const session of [calm, ended]) {
      expect(castSave(session, "entangle").hole.targetRollModes).toEqual([]);
      expect(
        grappleSave(endTurns(session, wizardId)).hole.targetSavingThrowChoices,
      ).toMatchObject([
        { ability: "str", targetRollModes: [] },
        { ability: "dex", targetRollModes: [] },
      ]);
    }
  });

  test("Disadvantage from another source cancels it", () => {
    const session = reduced(endTurns(raging(rageBattle()), barbarianId));
    expect(castSave(session, "entangle").hole.targetRollModes).toEqual([
      { targetId: barbarianId, rollMode: "normal" },
    ]);
  });
});

describe("Rage: Advantage on Strength checks", () => {
  test("breaking out of Entangle lists Advantage and takes the roll", () => {
    const session = entangled(endTurns(raging(rageBattle()), barbarianId));
    const { subject, hole } = entangleEscape(session);
    expect(hole).toMatchObject({ ability: "str", rollMode: "advantage" });
    expect(
      resolveBattleSubject({
        state: session.state,
        subject,
        fills: [
          abilityCheckFill(hole, {
            total: 18,
            rollMode: "advantage",
            rolledD20s: { first: 4, second: 15 },
          }),
        ],
      }).tag,
    ).toBe("resolved");
    expect(
      entangleEscape(entangled(endTurns(rageBattle(), barbarianId))).hole,
    ).not.toHaveProperty("rollMode");
  });

  test("escaping a Grapple has it with Athletics, and not with Acrobatics", () => {
    const session = grappled(
      endTurns(raging(rageBattle()), barbarianId, wizardId),
    );
    expect(grappleEscape(session, "athletics").rollMode).toBe("advantage");
    expect(grappleEscape(session, "acrobatics")).not.toHaveProperty("rollMode");
    const calm = grappled(endTurns(rageBattle(), barbarianId, wizardId));
    expect(grappleEscape(calm, "athletics")).not.toHaveProperty("rollMode");
  });

  test("Disadvantage from another source cancels it", () => {
    const small = reduced(
      grappled(endTurns(raging(rageBattle()), barbarianId, wizardId)),
    );
    expect(grappleEscape(small, "athletics").rollMode).toBe("normal");
    const poisoned = grappled(
      endTurns(
        raging(rageBattle("entangle", ["poisoned"])),
        barbarianId,
        wizardId,
      ),
    );
    expect(grappleEscape(poisoned, "athletics").rollMode).toBe("normal");
    expect(grappleEscape(poisoned, "acrobatics").rollMode).toBe("disadvantage");
  });
});
