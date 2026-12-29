import assert from "node:assert/strict";
import { Result } from "effect";
import { test } from "vitest";
import {
  Hp,
  abilityModifier,
  proficiencyBonus,
} from "../../../../../packages/shared/src/types";
import { battleRuntimeSessionForTest } from "../../../../../packages/battle-runtime/src/battle-runtime-session.test-support";
import {
  battleResolutionHolesForTest,
  resolveBattleSubject,
} from "../../../../../packages/battle-runtime/src/battle-runtime.test-support";
import {
  battleId,
  endTurn,
  startBattle,
  type BattleResolutionResult,
  type BattleState,
} from "../../../../../packages/battle-runtime/src/index";
import { currentActorId } from "../../../../../packages/battle-runtime/src/battle-reducer/creature-state-leaves";
import {
  casterId,
  endConcentrationAct,
  falseLifeUnitId,
  heroismUnitId,
  level1BuffMarkSmiteCreature,
  level1SlotsRemaining,
  publicActionSpellAct,
  requireHole,
  spellRecord,
  targetId,
} from "../../../../../packages/battle-runtime/src/level1-buff-mark-smite.test-support";
import { damageRollFillWithGroups } from "../../../../../packages/battle-runtime/src/unit-profile-admission-creature-fixture.test-support";
import { knownWillingSpellTargetFill } from "../../../../../packages/battle-runtime/src/unit-profile-admission-spell-fill.test-support";

function spellcasting(
  className: "bard" | "wizard",
  spellId: typeof heroismUnitId | typeof falseLifeUnitId,
) {
  return {
    spellcastingSource: {
      tag: "classSpellcasting" as const,
      className,
      abilityModifier: abilityModifier(3),
    },
    proficiencyBonus: proficiencyBonus(2),
    canCastSpells: true,
    cantrips: [],
    preparedSpells: [spellRecord(spellId)],
    featurePreparedSpells: [],
    spellAccesses: [],
    invocationSpellAccesses: [],
    spellbookRitualSpellAccesses: [],
    spellSlots: [{ spellLevel: 1, count: 2 }],
  };
}

function resolved(result: BattleResolutionResult, step: string): BattleState {
  assert(
    result.tag === "resolved",
    `${step}: expected resolved, got ${result.tag}${result.tag === "invalid" ? `: ${result.message}` : ""}`,
  );
  return result.state;
}

function target(state: BattleState) {
  const combatant = state.combatants.get(targetId);
  assert(combatant);
  return combatant;
}

test.each(["baseline", "cleanup", "two-spells", "minimal"] as const)(
  "Temporary Hit Points at the turn boundary: %s",
  (scene) => {
    const wizard = level1BuffMarkSmiteCreature({
      combatantId: targetId,
      displayName: "Wizard",
      initiative: scene === "two-spells" ? 20 : 10,
      className: "wizard",
      spellcasting: spellcasting("wizard", falseLifeUnitId),
    });
    assert(wizard.creatureInit.kind === "character");
    const started = startBattle({
      battleId: battleId(`temp-hp-turn-${scene}`),
      combatants: [
        level1BuffMarkSmiteCreature({
          combatantId: casterId,
          displayName: "Bard",
          initiative: scene === "two-spells" ? 10 : 20,
          className: "bard",
          spellcasting: spellcasting("bard", heroismUnitId),
        }),
        {
          ...wizard,
          creatureInit: {
            ...wizard.creatureInit,
            currentHp: Hp(7),
            tempHp: Hp(scene === "minimal" ? 4 : 0),
          },
        },
      ],
    });
    assert(Result.isSuccess(started));
    const session = started.success;
    let state = session.state;
    const priorTempHp =
      scene === "two-spells" ? 6 : scene === "minimal" ? 4 : 0;

    if (scene === "two-spells") {
      const act = publicActionSpellAct(session, falseLifeUnitId);
      const roll = requireHole(act.initialHoles, "rolledDice");
      state = resolved(
        resolveBattleSubject({
          state,
          subject: act.subject,
          fills: [damageRollFillWithGroups(roll, [[1, 1]])],
        }),
        "False Life",
      );
      assert.equal(target(state).tempHp, 6);
      const origin = target(state).origin;
      assert.equal(origin.kind, "character");
      assert.equal(origin.spellcasting?.spellSlots[0]?.expended, 1);
      state = resolved(
        endTurn({ state, actorId: targetId }),
        "Wizard End Turn",
      );
    }

    assert.equal(currentActorId(state), casterId);
    const act = publicActionSpellAct(
      battleRuntimeSessionForTest({ ...session, state }),
      heroismUnitId,
    );
    const choice = requireHole(act.initialHoles, "targetChoice");
    state = resolved(
      resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [
          knownWillingSpellTargetFill(
            choice,
            act.subject.procedureRef,
            casterId,
            targetId,
          ),
        ],
      }),
      "Heroism",
    );
    assert.equal(level1SlotsRemaining(state), 1);
    assert.equal(target(state).tempHp, priorTempHp);
    assert(
      target(state).activeEffects.some(
        ({ kind }) => kind === "turnStartTemporaryHitPoints",
      ),
    );

    const turn = endTurn({ state, actorId: casterId });
    assert(
      turn.tag !== "invalid",
      turn.tag === "invalid" ? turn.message : undefined,
    );
    console.log(
      JSON.stringify({
        scene,
        expected: priorTempHp
          ? "ask whether to keep the current buffer or take 3"
          : "resolve with buffer 3",
        result: turn.tag,
        activeActor: currentActorId(turn.state),
        hp: target(turn.state).hp,
        temporaryHp: target(turn.state).tempHp,
        priorTemporaryHp: priorTempHp,
        bardSlotsRemaining: level1SlotsRemaining(turn.state),
      }),
    );
    if (priorTempHp > 0) {
      assert(
        turn.tag === "needsHoles",
        "first divergence: the recipient's Temporary Hit Point choice must remain open",
      );
      assert.equal(target(turn.state).tempHp, priorTempHp);
      const hole = requireHole(
        battleResolutionHolesForTest(turn),
        "temporaryHitPointChoice",
      );
      assert.equal(hole.sourceTurn?.actorId, targetId);
      assert.equal(hole.existingTemporaryHitPoints, priorTempHp);
      assert.equal(hole.grantedTemporaryHitPoints, 3);
      for (const value of ["replaceWithGranted", "keepExisting"] as const) {
        const completed = resolved(
          endTurn({
            state,
            actorId: casterId,
            fills: [
              { kind: "temporaryHitPointChoice", holeId: hole.holeId, value },
            ],
          }),
          value,
        );
        assert.equal(currentActorId(completed), targetId);
        assert.equal(target(completed).hp, 7);
        const temporaryHp = target(completed).tempHp;
        assert.equal(temporaryHp, value === "keepExisting" ? priorTempHp : 3);
        assert.equal(level1SlotsRemaining(completed), 1);
        console.log(
          JSON.stringify({
            scene,
            value,
            temporaryHp,
            activeActor: currentActorId(completed),
          }),
        );
      }
    } else {
      state = resolved(turn, "Bard End Turn");
      assert.equal(currentActorId(state), targetId);
      assert.equal(target(state).hp, 7);
      assert.equal(target(state).tempHp, 3);
      assert.equal(level1SlotsRemaining(state), 1);

      if (scene === "cleanup") {
        const stop = endConcentrationAct(state);
        state = resolved(
          resolveBattleSubject({ state, subject: stop.subject, fills: [] }),
          "Bard ends Concentration",
        );
        assert(
          !target(state).activeEffects.some(
            ({ kind }) => kind === "turnStartTemporaryHitPoints",
          ),
        );
        assert.equal(target(state).tempHp, 3);
        state = resolved(
          endTurn({ state, actorId: targetId }),
          "Wizard End Turn after cleanup",
        );
        state = resolved(
          endTurn({ state, actorId: casterId }),
          "Bard End Turn after cleanup",
        );
        assert.equal(currentActorId(state), targetId);
        assert.equal(target(state).tempHp, 3);
        assert.equal(level1SlotsRemaining(state), 1);
      }
      console.log(`PASS ${scene}`);
    }
  },
);
