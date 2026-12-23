// KERNEL-COVERAGE: parity-witness BATTLE.MOVEMENT.FRONTIER_AND_RESOURCE_SPEND
// SRD 5.2.1 rules-glossary.md, "Grappling", Ending a Grapple: "The Grappled
// condition ends if the grappler has the Incapacitated condition".
import { describe, expect, test } from "vitest";
import { difficultyClass } from "@dnd/shared/types";
import {
  battleId,
  characterSeed,
  damageRollFillWithGroups,
  endTurn,
  fighterId,
  findAct,
  goblinId,
  magicSubject,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  snapshotBattle,
  spellRecord,
  spellTargetAllocationFill,
  startBattleSessionRight,
  statBlockCreatureInit,
  wizardId,
  wizardSpellcasting,
  type BattleState,
} from "./battle-runtime.test-support.ts";

/** The Wizard's turn, with the Goblin grappling the Fighter. */
function goblinGrapplesFighter() {
  return startBattleSessionRight({
    battleId: battleId("incapacitated-grappler"),
    combatants: [
      characterSeed({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 20,
        attack: null,
        spellcasting: wizardSpellcasting({
          cantrips: [],
          preparedSpells: [spellRecord("sleep"), spellRecord("magic_missile")],
          spellSlots: [{ spellLevel: 1, count: 1 }],
        }),
      }),
      characterSeed({ initiative: 15 }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
    initialHandGrapples: [
      {
        grapplerId: goblinId,
        targetId: fighterId,
        escapeDc: difficultyClass(13),
      },
    ],
  });
}

function fighterSpeedFeet(state: BattleState) {
  return snapshotBattle(state).combatants.find(
    ({ combatantId }) => combatantId === fighterId,
  )?.movement.speedFeet;
}

function sleepOnGoblin(succeeded: boolean) {
  const session = goblinGrapplesFighter();
  const subject = findAct(session, magicSubject("sleep")).subject;
  const save = requireHole(
    resolveBattleSubject({ state: session.state, subject, fills: [] }),
    "savingThrowOutcome",
  );
  return requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject,
      fills: [
        savingThrowOutcomeFill(save, [
          { targetId: goblinId, succeeded, withoutRoll: true },
        ]),
      ],
    }),
  );
}

describe("battle runtime: a grapple whose grappler a spell Incapacitates", () => {
  test("ends with a failed save against Sleep, so the held creature can move on its turn", () => {
    expect(fighterSpeedFeet(goblinGrapplesFighter().state)).toBe(0);

    const { state, snapshot } = sleepOnGoblin(false);
    expect(state.grapples).toEqual([]);
    expect(snapshot).toEqual(snapshotBattle(state));

    const fighterTurn = requireResolved(
      endTurn({ state, actorId: wizardId }),
    ).state;
    expect(fighterSpeedFeet(fighterTurn)).toBe(30);
  });

  test("holds after a successful save against Sleep", () => {
    const { state } = sleepOnGoblin(true);

    expect(state.grapples).toEqual(goblinGrapplesFighter().state.grapples);
    expect(fighterSpeedFeet(state)).toBe(0);
  });

  test("ends when a spell's damage drops the grappler to 0 Hit Points", () => {
    const session = goblinGrapplesFighter();
    const subject = findAct(session, magicSubject("magic_missile")).subject;
    const resolve = (
      fills: Parameters<typeof resolveBattleSubject>[0]["fills"],
    ) => resolveBattleSubject({ state: session.state, subject, fills });
    const allocation = spellTargetAllocationFill(
      requireHole(resolve([]), "spellTargetAllocation"),
      [{ targetId: goblinId, count: 3 }],
      wizardId,
    );
    const damage = requireHole(resolve([allocation]), "rolledDice");
    const { state } = requireResolved(
      resolve([allocation, damageRollFillWithGroups(damage, [[4, 4, 4]])]),
    );

    expect(state.combatants.get(goblinId)?.hp).toBe(0);
    expect(state.grapples).toEqual([]);
  });
});
