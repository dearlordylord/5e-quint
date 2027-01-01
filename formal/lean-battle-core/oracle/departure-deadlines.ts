import fs from "node:fs";
import path from "node:path";
import { Result } from "effect";
import { expect, test } from "vitest";
import { Round } from "../../../packages/shared/src/types.ts";
import {
  answered,
  askedHole,
  begun,
  openedPlay,
  turnEnded,
  turnStarting,
  type BattlePlay,
} from "../../../packages/battle-runtime/src/battle-play.test-support.ts";
import { battleRuntimeSessionWithState } from "../../../packages/battle-runtime/src/battle-runtime-context.ts";
import {
  attackDamageDispositionFill,
  attackRollFill,
  attackTargetFill,
  battleId,
  characterSeed,
  damageRollFillWithGroups,
  expendedSlotsForSpellLevel,
  spellRecord,
  startBattleSessionRight,
  statBlockCreatureInit,
  wizardSpellcasting,
} from "../../../packages/battle-runtime/src/battle-runtime.test-support.ts";
import { battleStateWithLowLevelSourceOwnedEffectOccurrenceForTest } from "../../../packages/battle-runtime/src/low-level-effect-occurrence.test-support.ts";
import {
  combatantId,
  discoverBattleActs,
  removeBattleRuntimeCombatants,
  snapshotBattle,
  type CombatantId,
} from "../../../packages/battle-runtime/src/index.ts";
import {
  knownWillingSpellTargetFill,
  spellAct,
} from "../../../packages/battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import { zeroHpLifecycleIsTerminal } from "../../../packages/battle-runtime/src/battle-reducer/creature-state-leaves.ts";
import { activeEffectGrantsAttackRollMode } from "../../../packages/battle-runtime/src/battle-reducer/attack-roll-mode-collector.ts";

const current = combatantId("departure-current");
const clock = combatantId("departure-clock");
const bearer = combatantId("departure-bearer");
const reserve = combatantId("departure-reserve");
const directory = process.env.DEPARTURE_EVIDENCE;
if (directory === undefined) throw new Error("Set DEPARTURE_EVIDENCE.");
const serialize = (_key: string, value: unknown) =>
  value instanceof Map ? { map: [...value] } : value;

test("current departure crosses a retained dead end clock without ending a survivor's other effects", () => {
  const history: unknown[] = [];
  const record = (label: string, play: BattlePlay) => {
    history.push({
      label,
      snapshot: snapshotBattle(play.session.state),
      pending: play.pending,
    });
    fs.writeFileSync(
      path.join(directory, "histories.json"),
      JSON.stringify(history, serialize, 2) + "\n",
    );
  };
  const creature = (play: BattlePlay, id: CombatantId) => {
    const found = play.session.state.combatants.get(id);
    if (found === undefined) throw new Error(`Missing creature ${id}.`);
    return found;
  };
  const grantsMode = (play: BattlePlay, mode: "advantage" | "disadvantage") =>
    activeEffectGrantsAttackRollMode(
      play.session.state,
      creature(play, bearer),
      creature(play, reserve),
      mode,
      {
        attack: undefined,
        attackerSeesTarget: true,
        attackerPerceivesWithBlindsightOrTruesight: false,
      },
    );
  const end = (play: BattlePlay, label: string) => {
    const result = turnEnded(play);
    expect(result.pending).toBe(null);
    record(label, result);
    return result;
  };
  let play = openedPlay(
    startBattleSessionRight({
      battleId: battleId("departure-dead-end-clock"),
      combatants: [
        characterSeed({
          combatantId: current,
          displayName: "Current",
          initiative: 30,
        }),
        statBlockCreatureInit({ combatantId: clock, initiative: 20 }),
        characterSeed({
          combatantId: bearer,
          displayName: "Bearer",
          initiative: 10,
          currentHp: 40,
          maxHp: 40,
          classLevels: [{ className: "bard", level: 1 }],
          spellcasting: wizardSpellcasting({
            className: "bard",
            cantrips: [],
            preparedSpells: [spellRecord("heroism")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        characterSeed({
          combatantId: reserve,
          displayName: "Reserve",
          initiative: 5,
          currentHp: 80,
          maxHp: 80,
        }),
      ],
    }),
  );
  record("opening", play);
  play = end(play, "round1-current-end");
  play = end(play, "round1-clock-end");
  play = begun(
    play,
    spellAct({ session: play.session, spellId: "heroism", slotLevel: 1 }),
  );
  play = answered(
    play,
    knownWillingSpellTargetFill(
      askedHole(play, "targetChoice"),
      "heroism",
      bearer,
      bearer,
    ),
  );
  expect(play.pending).toBe(null);
  expect(expendedSlotsForSpellLevel(play.session.state, bearer, 1)).toBe(1);
  expect(creature(play, bearer).concentration).not.toBe(null);
  record("public-heroism-cast", play);
  const timed = battleStateWithLowLevelSourceOwnedEffectOccurrenceForTest({
    state: play.session.state,
    sourceCombatantId: bearer,
    ownerId: bearer,
    effect: {
      kind: "nextAttackRollBySelf",
      mode: "advantage",
      expiresAt: { kind: "endOfTurn", combatantId: clock, round: Round(2) },
    },
  });
  const unrelated = battleStateWithLowLevelSourceOwnedEffectOccurrenceForTest({
    state: timed.state,
    sourceCombatantId: bearer,
    ownerId: bearer,
    effect: {
      kind: "nextAttackRollBySelf",
      mode: "disadvantage",
      expiresAt: { kind: "endOfTurn", combatantId: bearer, round: Round(3) },
    },
  });
  play = openedPlay(
    battleRuntimeSessionWithState(play.session, unrelated.state),
  );
  record("explicit-low-level-clock-fixtures-not-authored-grants", play);
  play = end(play, "round1-bearer-end");
  play = end(play, "round1-reserve-end");
  expect(snapshotBattle(play.session.state)).toMatchObject({
    currentActorId: current,
    round: 2,
  });
  const attack = discoverBattleActs(play.session).find(
    ({ subject }) => subject.tag === "action" && subject.action === "attack",
  );
  if (attack === undefined) throw new Error("Expected Current's real attack.");
  play = begun(play, attack);
  play = answered(
    play,
    attackTargetFill(askedHole(play, "targetChoice"), current, clock),
  );
  const lethalRoll = askedHole(play, "attackRoll");
  play = answered(
    play,
    attackRollFill(lethalRoll, {
      total: 15 + Number(lethalRoll.attackBonus),
      naturalD20: 15,
    }),
  );
  play = answered(
    play,
    damageRollFillWithGroups(askedHole(play, "rolledDice"), [[7]]),
  );
  play = answered(
    play,
    attackDamageDispositionFill(askedHole(play, "attackDamageDisposition"), {
      kind: "ordinaryDamage",
    }),
  );
  expect(play.pending).toBe(null);
  expect(zeroHpLifecycleIsTerminal(creature(play, clock))).toBe(true);
  expect(play.session.state.combatants.has(clock)).toBe(true);
  expect(grantsMode(play, "advantage")).toBe(true);
  expect(grantsMode(play, "disadvantage")).toBe(true);
  record("stay-before-clock-boundary-direct-contribution-observer", play);
  const common = play;
  const beforeBearer = structuredClone(creature(common, bearer));
  const observations: unknown[] = [
    {
      route: "stay-before-clock-boundary",
      observer: "direct-production-activeEffectGrantsAttackRollMode",
      advantage: grantsMode(common, "advantage"),
      disadvantage: grantsMode(common, "disadvantage"),
    },
  ];

  for (const route of ["remove-current", "complete-current-turn"] as const) {
    let fork = openedPlay(structuredClone(common.session));
    if (route === "remove-current") {
      const removed = removeBattleRuntimeCombatants({
        session: fork.session,
        combatantIds: [current],
      });
      if (Result.isFailure(removed))
        throw new Error(JSON.stringify(removed.failure));
      fork = openedPlay(removed.success);
      record(`${route}-public-removal`, fork);
      expect(fork.session.state.combatants.has(current)).toBe(false);
      expect(fork.session.state.combatants.has(clock)).toBe(true);
      expect(fork.session.state.currentTurnStart).not.toBe("started");
      fork = turnStarting(fork);
      expect(fork.pending).toBe(null);
    } else {
      fork = end(fork, route);
      expect(fork.session.state.combatants.has(current)).toBe(true);
    }
    record(`${route}-bearer-first-turn`, fork);
    expect(snapshotBattle(fork.session.state)).toMatchObject({
      currentActorId: bearer,
      round: 2,
    });
    const surviving = creature(fork, bearer);
    expect(grantsMode(fork, "advantage")).toBe(false);
    expect(grantsMode(fork, "disadvantage")).toBe(true);
    expect(
      surviving.activeEffects.some(
        (effect) => effect.effectRef === timed.effectRef,
      ),
    ).toBe(false);
    expect(
      surviving.activeEffects.find(
        (effect) => effect.effectRef === unrelated.effectRef,
      ),
    ).toEqual(
      beforeBearer.activeEffects.find(
        (effect) => effect.effectRef === unrelated.effectRef,
      ),
    );
    expect(surviving.concentration).toEqual(beforeBearer.concentration);
    expect(surviving.tempHp).toBe(3);
    expect(expendedSlotsForSpellLevel(fork.session.state, bearer, 1)).toBe(1);
    const heroismRefs = beforeBearer.activeEffects
      .filter(
        (effect) =>
          effect.kind === "conditionImmunity" ||
          effect.kind === "turnStartTemporaryHitPoints",
      )
      .map((effect) => effect.effectRef);
    expect(heroismRefs).toHaveLength(2);
    expect(
      surviving.activeEffects.filter((effect) =>
        heroismRefs.includes(effect.effectRef),
      ),
    ).toHaveLength(2);
    const observerAttack = discoverBattleActs(fork.session).find(
      ({ subject }) => subject.tag === "action" && subject.action === "attack",
    );
    if (observerAttack === undefined)
      throw new Error("Expected Bearer's real attack.");
    fork = begun(fork, observerAttack);
    fork = answered(
      fork,
      attackTargetFill(askedHole(fork, "targetChoice"), bearer, reserve),
    );
    const question = askedHole(fork, "attackRoll");
    record(`${route}-first-bearer-attack-question`, fork);
    expect(question.rollMode).toBe("disadvantage");
    expect(fork.pending?.subject).toMatchObject({
      tag: "action",
      actorId: bearer,
      action: "attack",
    });
    observations.push({
      route,
      question,
      concentration: surviving.concentration,
      tempHp: surviving.tempHp,
      expendedSlots: expendedSlotsForSpellLevel(fork.session.state, bearer, 1),
      activeEffects: surviving.activeEffects,
    });
  }
  fs.writeFileSync(
    path.join(directory, "observations.json"),
    JSON.stringify(
      {
        fixtureBoundary:
          "Canonical low-level effects, not authored grants; Heroism, lethal attack, removal and observed attack use production commands.",
        timedEffectRef: timed.effectRef,
        unrelatedEffectRef: unrelated.effectRef,
        observations,
      },
      serialize,
      2,
    ) + "\n",
  );
});
