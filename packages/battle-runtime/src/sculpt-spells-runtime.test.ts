// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L6-WIZARD-SCULPT-SPELLS wizard_sculpt_spells
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-save-protected-creatures
// RAW: .references/srd-5.2.1/classes.md "Sculpt Spells": "When you cast an
// Evocation spell that affects other creatures that you can see, you can
// choose a number of them equal to 1 plus the spell's level. The chosen
// creatures automatically succeed on their saving throws against the spell,
// and they take no damage if they would normally take half damage on a
// successful save."
import { describe, expect, test } from "vitest";

import type { BattleFill } from "./battle-state-execution.ts";
import {
  battleResolutionHolesForTest,
  damageRollFillWithGroups,
  fighterId,
  requireHole,
  requireNeedsHoles,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  secondSkeletonId,
  skeletonId,
  wizardId,
} from "./battle-runtime.test-support.ts";
import { spellSaveProtectedCreaturesHoleId } from "./battle-reducer/spell-save-protected-creatures.ts";
import { characterUnitProcedureBindings } from "./character-execution-admission.ts";
import type { CombatantId } from "./identity.ts";
import {
  castAct,
  evokerBattle,
  protectedCreaturesFill,
  protectedCreaturesHole,
  PROTECTED_CREATURES_LABEL,
  type EvokerSession,
} from "./sculpt-spells.test-support.ts";

function resolveBurningHands(input: {
  readonly session: EvokerSession;
  readonly slotLevel: number;
  readonly protectedIds: readonly CombatantId[];
  readonly outcomes: Parameters<typeof savingThrowOutcomeFill>[1];
}) {
  const { state } = input.session;
  const act = castAct(input.session, "burning_hands", input.slotLevel);
  const protection = protectedCreaturesFill(
    protectedCreaturesHole(act.initialHoles),
    input.protectedIds,
  );
  const awaitingSave = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [protection],
  });
  const saveHole = requireHole(awaitingSave, "savingThrowOutcome");
  const save = savingThrowOutcomeFill(saveHole, input.outcomes);
  const awaitingDamage = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [protection, save],
  });
  return { act, protection, save, saveHole, awaitingDamage };
}

function hpOf(
  state: EvokerSession["state"],
  id: CombatantId,
): number | undefined {
  return state.combatants.get(id)?.hp;
}

describe("Sculpt Spells runtime", () => {
  test("admits the Surface Sculpt Spells record as a battle support profile", () => {
    const wizard = evokerBattle().state.combatants.get(wizardId);
    if (wizard?.origin.kind !== "character") {
      throw new Error("Expected the Evoker character.");
    }
    expect(
      characterUnitProcedureBindings(wizard.origin.execution).flatMap(
        ({ procedure }) =>
          procedure.kind === "unitSupportProfile" &&
          typeof procedure.execution === "object" &&
          procedure.execution.kind === "spellSaveProtectedCreatures"
            ? [procedure.execution.spellSaveProtectedCreatures]
            : [],
      ),
    ).toEqual([
      {
        spellFilter: { kind: "spellSchool", school: "evocation" },
        maxCreatures: "onePlusSpellLevel",
      },
    ]);
  });

  test("offers 0 to 1 plus the cast level of the other creatures before the save", () => {
    const session = evokerBattle();
    const levelOne = protectedCreaturesHole(
      castAct(session, "burning_hands", 1).initialHoles,
    );
    const levelTwo = protectedCreaturesHole(
      castAct(session, "burning_hands", 2).initialHoles,
    );

    expect(levelOne).toMatchObject({ minTargets: 0, maxTargets: 2 });
    expect(levelTwo).toMatchObject({ minTargets: 0, maxTargets: 3 });
    expect(levelOne.choices).not.toContain(wizardId);
    expect(levelOne.choices).toEqual(
      expect.arrayContaining([fighterId, skeletonId, secondSkeletonId]),
    );
  });

  test("a protected creature succeeds without rolling and takes no damage; the others take half or full", () => {
    const session = evokerBattle();
    const { act, protection, save, saveHole, awaitingDamage } =
      resolveBurningHands({
        session,
        slotLevel: 1,
        protectedIds: [fighterId],
        outcomes: [
          { targetId: fighterId, succeeded: true, withoutRoll: true },
          { targetId: skeletonId, succeeded: true, naturalD20: 15 },
          { targetId: secondSkeletonId, succeeded: false, naturalD20: 2 },
        ],
      });

    expect(saveHole.targetAutomaticSuccesses).toEqual([fighterId]);
    const damage = requireHole(awaitingDamage, "rolledDice");
    const resolved = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          protection,
          save,
          damageRollFillWithGroups(damage, [[4, 3, 2]]),
        ],
      }),
    );

    expect(hpOf(resolved.state, fighterId)).toBe(12);
    expect(hpOf(resolved.state, skeletonId)).toBe(
      (hpOf(session.state, skeletonId) ?? 0) - 4,
    );
    expect(hpOf(resolved.state, secondSkeletonId)).toBe(
      (hpOf(session.state, secondSkeletonId) ?? 0) - 9,
    );
  });

  test("protecting no creature leaves every save as rolled", () => {
    const session = evokerBattle();
    const { act, protection, save, saveHole, awaitingDamage } =
      resolveBurningHands({
        session,
        slotLevel: 1,
        protectedIds: [],
        outcomes: [{ targetId: fighterId, succeeded: true, naturalD20: 15 }],
      });

    expect(saveHole.targetAutomaticSuccesses).toBeUndefined();
    const damage = requireHole(awaitingDamage, "rolledDice");
    const resolved = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          protection,
          save,
          damageRollFillWithGroups(damage, [[4, 3, 2]]),
        ],
      }),
    );
    expect(hpOf(resolved.state, fighterId)).toBe(8);
  });

  test.each([
    {
      name: "more creatures than 1 plus the spell's level",
      protectedIds: [fighterId, skeletonId, secondSkeletonId],
      message:
        "Protected creatures must number at most 1 plus the spell's level.",
    },
    {
      name: "a repeated creature",
      protectedIds: [fighterId, fighterId],
      message: "Protected creatures must not repeat.",
    },
    {
      name: "the caster",
      protectedIds: [wizardId],
      message: "Protected creatures must be creatures other than the caster.",
    },
  ])("rejects $name", ({ protectedIds, message }) => {
    const session = evokerBattle();
    const act = castAct(session, "burning_hands", 1);
    const result = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        protectedCreaturesFill(
          protectedCreaturesHole(act.initialHoles),
          protectedIds,
        ),
      ],
    });
    expect(result).toMatchObject({ tag: "invalid", message });
  });

  test.each([
    {
      name: "a creature the spell doesn't affect",
      outcomes: [{ targetId: skeletonId, succeeded: false, naturalD20: 2 }],
      message:
        "Protected creatures must be creatures the spell affects that succeed on the saving throw without rolling.",
    },
    {
      name: "a creature that rolls its save",
      outcomes: [{ targetId: fighterId, succeeded: true, naturalD20: 15 }],
      message: `${fighterId} automatically succeeds on this saving throw; its outcome is a success without a roll.`,
    },
  ])("rejects protecting $name", ({ outcomes, message }) => {
    const { awaitingDamage } = resolveBurningHands({
      session: evokerBattle(),
      slotLevel: 1,
      protectedIds: [fighterId],
      outcomes,
    });
    expect(awaitingDamage).toMatchObject({ tag: "invalid", message });
  });

  test("a spell of another school asks for no protected creatures and rejects them", () => {
    const session = evokerBattle();
    const command = castAct(session, "command", 1);
    expect(
      command.initialHoles.some(
        (hole) => hole.label === PROTECTED_CREATURES_LABEL,
      ),
    ).toBe(false);

    const burningHandsHole = protectedCreaturesHole(
      castAct(session, "burning_hands", 1).initialHoles,
    );
    const forged = {
      ...protectedCreaturesFill(burningHandsHole, [fighterId]),
      holeId: spellSaveProtectedCreaturesHoleId({
        procedure: "compelledNextTurnBehavior",
      }),
    };
    const targetsHole = command.initialHoles.find(
      (hole) => hole.kind === "spellTargetList",
    );
    const optionHole = command.initialHoles.find(
      (hole) => hole.kind === "compelledBehaviorOptionChoice",
    );
    if (targetsHole === undefined || optionHole === undefined) {
      throw new Error("Expected Command's target and option holes.");
    }
    const commandFills: readonly BattleFill[] = [
      protectedCreaturesFill(targetsHole, [skeletonId]),
      {
        kind: "compelledBehaviorOptionChoice",
        holeId: optionHole.holeId,
        value: "halt",
      },
    ];
    expect(
      battleResolutionHolesForTest(
        requireNeedsHoles(
          resolveBattleSubject({
            state: session.state,
            subject: command.subject,
            fills: commandFills,
          }),
        ),
      ).map((hole) => hole.kind),
    ).toEqual(["savingThrowOutcome"]);
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: command.subject,
        fills: [...commandFills, forged],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Protected creatures require a caster feature that protects creatures from this spell's save.",
    });
  });

  test("a Wizard without Sculpt Spells asks for no protected creatures and rejects them", () => {
    const withFeature = evokerBattle();
    const hole = protectedCreaturesHole(
      castAct(withFeature, "burning_hands", 1).initialHoles,
    );
    const session = evokerBattle({ evoker: { characterUnitRefs: [] } });
    const act = castAct(session, "burning_hands", 1);
    expect(
      act.initialHoles.some(
        (candidate) => candidate.label === PROTECTED_CREATURES_LABEL,
      ),
    ).toBe(false);

    const result = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [protectedCreaturesFill(hole, [fighterId])],
    });
    expect(result).toMatchObject({
      tag: "invalid",
      message:
        "Protected creatures require a caster feature that protects creatures from this spell's save.",
    });
    expect(
      battleResolutionHolesForTest(
        requireNeedsHoles(
          resolveBattleSubject({
            state: session.state,
            subject: act.subject,
            fills: [],
          }),
        ),
      ).map((candidate) => candidate.kind),
    ).toEqual(["savingThrowOutcome"]);
  });
});
