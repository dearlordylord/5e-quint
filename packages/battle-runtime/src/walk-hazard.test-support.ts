// Walks through the spikes of Spike Growth, for the tests of what they hurt and
// who may answer it.
import { movementFeet } from "@dnd/shared/types";
import { expect } from "vitest";
import {
  battleId,
  monksFocusResource,
  movementFill,
  startBattleSessionRight,
  supportedBattleUnitRef,
  targetFill,
  unitFeatureDecisionFill,
  testMovementPath,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  A,
  B,
  C,
  D,
  huntTable,
  person,
  spells,
  type HuntTable,
  type Traits,
} from "./hunt-reactions-table.test-support.ts";
import {
  battleAreaId,
  battleTablePositionId,
  combatantId,
  type BattleLineDirectionId,
  type CombatantId,
} from "./identity.ts";
import {
  executeCompelledApproachMovementFill,
  executeCompelledFleeMovementFill,
  executeDirectedMoveMovementFill,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

export const E = combatantId("E");
export const rayOfFrost = spells([], 1, ["ray_of_frost"]);
export const moveOf = (actorId: CombatantId) =>
  ({ tag: "runtimeCommand", actorId, command: "move" }) as const;

/** The feet of the path in the spikes of each of these casters, in order. */
export type InSpikesOf = readonly (readonly [CombatantId, number])[];
export type Segment = Parameters<typeof testMovementPath>[0];
export const outside = (distanceFeet: number): Segment => ({ distanceFeet });
export const inside = (distanceFeet: number): Segment => ({
  distanceFeet,
  difficultTerrain: "areaDifficultTerrain",
});

/** The spikes of each caster, up before anybody's walk. */
export const spikesOf = (t: HuntTable, ...casters: readonly CombatantId[]) => {
  for (const caster of casters) {
    t.cast("spike_growth");
    t.answer(
      spikeGrowthAreaFill(
        t.hole("spellAreaChoice"),
        battleAreaId(`spikes of ${caster}`),
      ),
    );
  }
};
export const druid = (id: CombatantId, initiative: number, more: Traits = {}) =>
  person(id, initiative, 40, { ...spells(["spike_growth"], 2), ...more });

/** The question's own request, with the feet in each area that is crossed. */
export const crossing = (t: HuntTable, inSpikes: InSpikesOf) => {
  const request = t
    .hole("movement")
    .factRequests.find(({ kind }) => kind === "areaDifficultTerrain");
  if (request?.kind !== "areaDifficultTerrain")
    throw new Error("Expected the question about the spikes.");
  const sources = inSpikes.map(([caster, feet]) => {
    const source = request.sources.find(
      ({ sourceCombatantId }) => sourceCombatantId === caster,
    );
    if (source?.kind !== "areaMovementDistanceDamage")
      throw new Error(`Expected the spikes of ${caster}.`);
    return {
      ...source,
      kind: source.kind,
      damageDistanceFeet: movementFeet(feet),
    };
  });
  return { ...request, sources };
};

export const pathThrough = (
  t: HuntTable,
  inSpikes: InSpikesOf,
  path: readonly [Segment, ...Segment[]],
  leaves: readonly CombatantId[] = [],
) =>
  movementFill(t.hole("movement"), {
    path: testMovementPath(...path),
    provokedOpportunityAttacks: leaves.map((reactorId) => ({
      reactorId,
      distanceFeet: movementFeet(5),
    })),
    areaDifficultTerrain: crossing(t, inSpikes),
  });

/** Walks this path, `feet` of it all in D's spikes if nothing else is said. */
export const walks = (
  t: HuntTable,
  actorId: CombatantId,
  feet: number,
  options: {
    readonly inSpikes?: InSpikesOf;
    readonly path?: readonly [Segment, ...Segment[]];
    readonly leaves?: readonly CombatantId[];
  } = {},
) => {
  t.begin(moveOf(actorId));
  t.answer(
    pathThrough(
      t,
      options.inSpikes ?? [[D, feet]],
      options.path ?? [inside(feet)],
      options.leaves,
    ),
  );
};

/** The roll that is asked: whom it hurts, whose spikes, and what is rolled. */
export const roll = (t: HuntTable) => {
  const hole = t.hole("rolledDice");
  if (!("areaMovementDistanceDamage" in hole))
    throw new Error("Expected the spikes' dice.");
  const { targetId, sourceCombatantId, distanceFeet, damage } =
    hole.areaMovementDistanceDamage;
  return {
    hurts: targetId,
    from: sourceCombatantId,
    feet: Number(distanceFeet),
    dice: `${damage.expr.dice}d${damage.expr.dieSize}`,
  };
};
export const fiveFeet = (hurts: CombatantId = A, from: CombatantId = D) => ({
  hurts,
  from,
  feet: 5,
  dice: "2d4",
});

/** Asked for the 2d4 of the next 5 feet, and nothing else. */
export const hurts = (
  t: HuntTable,
  dice: readonly [number, number],
  expected = fiveFeet(),
) => {
  expect(t.asks()).toBe("rolledDice");
  expect(roll(t)).toEqual(expected);
  t.damage(dice);
};

/** Nobody is asked any more: Hit Points, feet paid, movements told. */
export const over = (t: HuntTable, id: CombatantId = A) => {
  expect(t.asks()).toBe("nothing");
  return {
    hp: t.hp(id),
    spent: t.feetSpent(id),
    moved: t.moves().map(({ feet }) => feet),
  };
};
export const isDying = (t: HuntTable, id: CombatantId = A) =>
  expect(t.creature(id).zeroHpLifecycle).toMatchObject({
    deathSaves: { tag: "dying" },
  });

export const among = (
  saved: boolean,
  ...combatants: Parameters<typeof startBattleSessionRight>[0]["combatants"]
) =>
  huntTable(
    startBattleSessionRight({ battleId: battleId("walk-hazard"), combatants }),
    saved,
  );

/** D's spikes stand and it is A's turn. */
export const spiked = (
  saved: boolean,
  hitPoints = 40,
  more: Traits = {},
  ...others: Parameters<typeof startBattleSessionRight>[0]["combatants"]
) => {
  const t = among(
    saved,
    druid(D, 50),
    person(A, 30, hitPoints, more),
    ...others,
  );
  spikesOf(t, D);
  t.endTurn(D);
  return t;
};

/** C holds a Ray of Frost for the next damage, then it is A's turn. */
export const rayHeld = (
  saved: boolean,
  hitPoints = 40,
  more: Traits = {},
  ...others: Parameters<typeof startBattleSessionRight>[0]["combatants"]
) => {
  const t = among(
    saved,
    druid(D, 50),
    person(C, 40, 20, rayOfFrost),
    person(A, 30, hitPoints, more),
    ...others,
  );
  spikesOf(t, D);
  t.endTurn(D);
  t.cast("ray_of_frost", "ready", "afterDamage");
  t.endTurn(C);
  return t;
};
export const RAY_OFFER = `afterDamage? ${C}:releaseReadiedSpell`;
/** C's Ray hits A for 5 and takes 10 feet of its Speed. */
export const frosted = (t: HuntTable) => {
  expect(t.asks()).toBe(RAY_OFFER);
  t.take(C, "releaseReadiedSpell");
  t.spellTarget(C, A);
  t.roll(18);
  t.damage([5]);
};

export const monk = (hitPoints: number): Traits => {
  const focus = monksFocusResource({ usesRemaining: 10 });
  return {
    currentHp: hitPoints,
    classLevels: [{ className: "monk", level: 10 }],
    resources: [focus],
    characterUnitRefs: [supportedBattleUnitRef(focus.unit)],
  };
};
/** The Monk A takes B along through these areas. */
export const carriesB = (
  t: HuntTable,
  feet: number,
  areas: { readonly monk: InSpikesOf; readonly carried: InSpikesOf },
) => {
  const wind = t
    .acts()
    .find(
      ({ subject }) =>
        subject.tag === "monkFocusOption" &&
        subject.option === "stepOfTheWind" &&
        subject.mode === "focusDisengageDash" &&
        subject.speedKind === "walk",
    )?.subject;
  if (wind?.tag !== "monkFocusOption")
    throw new Error("Expected the Step of the Wind.");
  t.begin(wind);
  t.answer(unitFeatureDecisionFill(t.hole("unitFeatureDecision"), "use"));
  t.answer(targetFill(t.hole("targetChoice"), B));
  t.begin(moveOf(A));
  const [source, ...more] = crossing(t, areas.carried).sources;
  if (source === undefined) throw new Error("Expected the spikes.");
  const fill = pathThrough(t, areas.monk, [inside(feet)]);
  if (fill.value.brutalStrikeForcefulBlow !== undefined)
    throw new Error("Expected an ordinary Move.");
  t.answer({
    ...fill,
    value: {
      ...fill.value,
      carriedCreaturePlacement: {
        combatantId: B,
        sourceProcedureRef: wind.procedureRef,
        destinationId: battleTablePositionId("beside the Monk"),
        areaCrossing: {
          kind: "movementDistanceDamage",
          sources: [source, ...more],
        },
      },
    },
  });
};

export const commandOffered = (t: HuntTable, command: string) => {
  const act = t
    .acts()
    .find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" && subject.command === command,
    );
  if (act === undefined) throw new Error(`Expected ${command}.`);
  return act.subject;
};
export const casterOf = (spellId: string, spellLevel: 3 | 4): Traits => ({
  spellcasting: wizardSpellcasting({
    cantrips: [],
    preparedSpells: [spellRecord(spellId)],
    spellSlots: [{ spellLevel, count: 1 }],
  }),
});

/** What the table says of a route beside its feet, as its question asks it. */
const told = <Fact>(fact: Fact | undefined): Fact => {
  if (fact === undefined) throw new Error("Expected the table's word.");
  return fact;
};
export const awayFromTheSource = (t: HuntTable) => ({
  compelledFlee: told(
    executeCompelledFleeMovementFill(t.hole("movement"), {
      distanceFeet: 5,
      canGoNoFarther: true,
      provokedOpportunityAttacks: [],
    }).value.compelledFlee,
  ),
});
export const towardTheSource = (t: HuntTable, comesBeside: boolean) => ({
  compelledApproach: told(
    executeCompelledApproachMovementFill(t.hole("movement"), {
      distanceFeet: 5,
      movedWithinFiveFeetOfCaster: comesBeside,
      provokedOpportunityAttacks: [],
    }).value.compelledApproach,
  ),
});
export const inTheDirection = (
  t: HuntTable,
  directionId: BattleLineDirectionId,
) => ({
  directedMove: told(
    executeDirectedMoveMovementFill(t.hole("movement"), {
      distanceFeet: 5,
      directionId,
      provokedOpportunityAttacks: [],
    }).value.directedMove,
  ),
});
