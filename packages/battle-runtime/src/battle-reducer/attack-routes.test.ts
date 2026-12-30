import { describe, expect, test } from "vitest";
import {
  discoverBattleActCandidates,
  fighterAttackSubject,
  fighterVsGoblinBattle,
  fighterId,
  goblinAttackSubject,
  goblinTurnBattle,
  resolveBattleSubject,
  targetFill,
  withHitOrder,
} from "../battle-runtime.test-support.ts";
import {
  weaponMasteryBattle,
  attackSubject,
  attackAct,
  requireHole,
  primaryTargetId,
  attackRollFill,
  savingThrowOutcomeFill,
} from "../weapon-mastery-property.test-support.ts";
import {
  isWeaponAttackSubject,
  statBlockActionRouteForDiscoveredAct,
  weaponAttackRouteForDiscoveredAct,
} from "./attack-routes.ts";

describe("attack route boundary", () => {
  test("keeps Topple's offer, decision and saving throw under Weapon Mastery", () => {
    const state = weaponMasteryBattle("mastery_topple");
    const subject = attackSubject(state, "Quarterstaff");
    const target = requireHole(
      attackAct(state, subject).initialHoles,
      "targetChoice",
    );
    const targetChoice = targetFill(target, primaryTargetId);
    const attackRoll = requireHole(
      resolveBattleSubject({ state, subject, fills: [targetChoice] }),
      "attackRoll",
    );
    const hit = withHitOrder({
      state,
      subject,
      fills: [
        targetChoice,
        attackRollFill(attackRoll, { total: 15, naturalD20: 10 }),
      ],
    });
    const offered = resolveBattleSubject(hit);
    expect(offered.routeEvents).toContainEqual(
      expect.objectContaining({
        subject: "weaponMasteryProperty",
        owner: "battleFeatureResource",
      }),
    );
    const decision = requireHole(offered, "triggeredUseDecision");
    const useTopple = {
      kind: "triggeredUseDecision",
      holeId: decision.holeId,
      value: "use",
    } as const;
    const used = resolveBattleSubject({
      state,
      subject,
      fills: [...hit.fills, useTopple],
    });
    expect(used.routeEvents).toContainEqual(
      expect.objectContaining({
        subject: "weaponMasteryProperty",
        fill: "triggeredUseDecision",
        owner: "battleFeatureResource",
      }),
    );
    const save = requireHole(used, "savingThrowOutcome");
    const failed = resolveBattleSubject({
      state,
      subject,
      fills: [
        ...hit.fills,
        useTopple,
        savingThrowOutcomeFill(save, primaryTargetId, false),
      ],
    });
    expect(failed.routeEvents).toContainEqual(
      expect.objectContaining({
        subject: "weaponMasteryProperty",
        fill: "savingThrowOutcome",
        owner: "battleConditionLifecycle",
      }),
    );
  });

  test("classifies weapon Attack subjects without claiming other actions", () => {
    const state = fighterVsGoblinBattle();

    expect(isWeaponAttackSubject(fighterAttackSubject(state))).toBe(true);
    expect(
      isWeaponAttackSubject({
        tag: "action",
        action: "dash",
        actorId: fighterId,
        speedKind: "walk",
      }),
    ).toBe(false);
  });

  test("projects weapon and stat-block Attack discovery through focused owners", () => {
    const state = fighterVsGoblinBattle();
    const weaponAct = discoverBattleActCandidates(state).find(
      (act) =>
        act.subject.tag === "action" &&
        act.subject.action === "attack" &&
        act.subject.actorId === fighterId,
    );
    if (weaponAct === undefined)
      throw new Error("Expected a weapon Attack act.");
    const goblinState = goblinTurnBattle();
    const expectedGoblinSubject = goblinAttackSubject(goblinState, "Scimitar");
    const statBlockAct = discoverBattleActCandidates(goblinState).find(
      (act) =>
        act.subject.tag === "action" &&
        act.subject.action === "attack" &&
        act.subject.procedureRef === expectedGoblinSubject.procedureRef,
    );
    if (statBlockAct === undefined) {
      throw new Error("Expected a Stat Block Attack act.");
    }

    expect(weaponAttackRouteForDiscoveredAct(state, weaponAct)).toEqual([
      expect.objectContaining({
        subject: "weaponAttack",
        owner: "battleActionEconomy",
      }),
    ]);
    expect(
      statBlockActionRouteForDiscoveredAct(goblinState, statBlockAct),
    ).toEqual([
      expect.objectContaining({
        subject: "statBlockAction",
        owner: "battleStatBlockAction",
      }),
    ]);
  });
});
