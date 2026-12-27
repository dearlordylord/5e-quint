import { expect, test } from "vitest";
import { deathSaveCount, Hp } from "@dnd/shared/types";
import {
  magicSuppressionEmanationEffectTemplateForTest,
  magicSuppressionEmanationMembershipForTest,
} from "../antimagic-field.test-support.ts";
import { battleRuntimeSessionForTest } from "../battle-runtime-session.test-support.ts";
import { withDamageCurse } from "../bestow-curse.test-support.ts";
import {
  battleStateWithAllocatedEffectForTest,
  requireResolved,
} from "../battle-runtime.test-support.ts";
import { battleAreaId, combatantId, type CombatantId } from "../identity.ts";
import {
  discoverBattleActs,
  endTurn,
  resolveBattleSubject,
  retainBattleRuntimeSession,
  restoreBattleRuntimeSession,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeSession,
  type BattleSubject,
} from "../index.ts";
import {
  damageRollFillWithGroups,
  damageTypeChoiceFill,
  POINT_IN_PLAIN_VIEW,
  requireHole,
  requireResultHole,
  savingThrowOutcomeFill,
  singleTargetSavingThrowOutcomeFill,
  spellAct,
  spellBattle,
  spellCasterId,
  spellRecord,
  spellTargetId,
  spellTargetListFill,
} from "../unit-profile-admission.test-support.ts";

type AreaReport = Extract<
  BattleSubject,
  {
    readonly command:
      | "persistentAreaSaveDamageSave"
      | "persistentAreaSaveCompositeSave"
      | "persistentAreaSaveConditionEscapeSave";
  }
>;
type AreaChoice = Extract<
  BattleFill,
  { readonly kind: "spellAreaChoice" }
>["value"];

const areaId = battleAreaId("reported-area");
const tableSelectedPoint = { kind: "tableSelectedPoint" } as const;
const allyId = combatantId("ally");

const CASTER = spellCasterId;
const TARGET = spellTargetId;

function battleWith(
  spells: readonly (readonly [spellId: string, slotLevel: 1 | 2 | 3 | 4 | 5])[],
): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: spells.map(([spellId]) => spellRecord(spellId)),
    spellSlots: spells.map(([, spellLevel]) => ({ spellLevel, count: 1 })),
    targetHp: 100,
    targetMaxHp: 100,
    extraTargetIds: [allyId],
    extraTargetHp: 10,
    extraTargetMaxHp: 10,
  });
}

function at(
  session: BattleRuntimeSession,
  state: BattleRuntimeSession["state"],
): BattleRuntimeSession {
  return battleRuntimeSessionForTest({ ...session, state });
}

function cast(
  session: BattleRuntimeSession,
  spellId: string,
  value: AreaChoice,
): BattleRuntimeSession {
  const act = spellAct({ session, spellId });
  const { holeId } = requireHole(act.initialHoles, "spellAreaChoice");
  const fills: BattleFill[] = [{ kind: "spellAreaChoice", holeId, value }];
  const { state } = session;
  const placed = resolveBattleSubject({ state, subject: act.subject, fills });
  if (placed.tag === "resolved") return at(session, placed.state);
  fills.push(
    damageTypeChoiceFill(
      requireResultHole(placed, "damageTypeChoice"),
      "radiant",
    ),
  );
  return at(
    session,
    requireResolved(
      resolveBattleSubject({ state, subject: act.subject, fills }),
    ).state,
  );
}

function nextTurn(
  session: BattleRuntimeSession,
  actorId: CombatantId,
): BattleRuntimeSession {
  const { state } = session;
  return at(session, requireResolved(endTurn({ state, actorId })).state);
}

function isAreaReport(subject: BattleSubject): subject is AreaReport {
  return (
    subject.tag === "runtimeCommand" &&
    (subject.command === "persistentAreaSaveDamageSave" ||
      subject.command === "persistentAreaSaveCompositeSave" ||
      subject.command === "persistentAreaSaveConditionEscapeSave")
  );
}

function offeredReports(session: BattleRuntimeSession) {
  return discoverBattleActs(session).flatMap(({ subject, initialHoles }) =>
    isAreaReport(subject) ? [{ subject, initialHoles }] : [],
  );
}

/** Every report about the area a table could make, open now or not. */
function everyReport(session: BattleRuntimeSession): readonly AreaReport[] {
  const [area] = [...session.state.combatants.values()].flatMap(
    ({ activeEffects }) =>
      activeEffects.filter(
        (effect) => "areaId" in effect && effect.areaId === areaId,
      ),
  );
  if (area === undefined) throw new Error("Expected a standing area.");
  const { effectRef } = area;
  return [...session.state.combatants.keys()].flatMap(
    (actorId): readonly AreaReport[] => {
      const report = { tag: "runtimeCommand", actorId } as const;
      if (area.kind === "persistentAreaSaveConditionEscape") {
        return (["entersArea", "startsTurnInArea"] as const).map((trigger) => ({
          ...report,
          command: "persistentAreaSaveConditionEscapeSave",
          areaId,
          effectRef,
          trigger,
        }));
      }
      if (area.kind === "persistentAreaSaveComposite") {
        return (["firstEntryOnTurn", "turnStartInArea"] as const).map(
          (kind) => ({
            ...report,
            command: "persistentAreaSaveCompositeSave",
            areaMembershipTrigger: { kind, areaId, effectRef },
          }),
        );
      }
      const command = "persistentAreaSaveDamageSave" as const;
      return [
        ...(
          [
            "appearsInArea",
            "areaMovesIntoSpace",
            "firstEntryOnTurn",
            "turnEndInArea",
          ] as const
        ).map((kind) => ({
          ...report,
          command,
          areaMembershipTrigger: { kind, areaId, effectRef },
        })),
        ...(["enemyFirstEntryOnTurn", "enemyTurnStartInArea"] as const).map(
          (kind) => ({
            ...report,
            command,
            areaMembershipTrigger: { kind, areaId, effectRef },
          }),
        ),
      ] as const;
    },
  );
}

function expectOffersWhatResolves(session: BattleRuntimeSession): void {
  const { state } = session;
  const open = everyReport(session).flatMap((subject) => {
    const asked = resolveBattleSubject({ state, subject, fills: [] });
    return asked.tag === "needsHoles" && asked.frontier.kind === "holes"
      ? [{ subject, initialHoles: asked.frontier.holes }]
      : [];
  });
  const byReport = (
    left: { readonly subject: AreaReport },
    right: { readonly subject: AreaReport },
  ) =>
    JSON.stringify(left.subject).localeCompare(JSON.stringify(right.subject));
  expect([...offeredReports(session)].sort(byReport)).toEqual(
    [...open].sort(byReport),
  );
}

const pointArea = <const Kind extends string>(kind: Kind) => ({
  kind,
  areaId,
  originAnchor: tableSelectedPoint,
});
const seenArea = <const Kind extends string>(kind: Kind) => ({
  kind,
  areaId,
  casterSightFacts: POINT_IN_PLAIN_VIEW,
});

test.each<
  readonly [string, 2 | 3 | 4 | 5, AreaChoice, onCast: number, onNext: number]
>([
  ["wall_of_fire", 4, pointArea("anchoredPointOriginWallArea"), 7, 4],
  ["wind_wall", 3, pointArea("anchoredPointOriginWallArea"), 3, 0],
  ["insect_plague", 5, pointArea("anchoredPointOriginSphereArea"), 7, 4],
  ["web", 2, pointArea("pointOriginCubeArea"), 3, 4],
  ["sleet_storm", 3, pointArea("anchoredPointOriginCylinderArea"), 3, 4],
  // It asks only a creature that starts its turn there.
  ["stinking_cloud", 3, pointArea("anchoredPointOriginSphereArea"), 0, 1],
  ["cloudkill", 5, pointArea("anchoredPointOriginSphereArea"), 7, 4],
  [
    "black_tentacles",
    4,
    seenArea("unanchoredPointOriginGroundSquareArea"),
    7,
    4,
  ],
  // The ally is designated unaffected.
  [
    "spirit_guardians",
    3,
    {
      kind: "casterDesignatedSelfEmanationArea",
      areaId,
      unaffectedCreatureIds: [allyId],
    },
    2,
    3,
  ],
  ["conjure_woodland_beings", 4, { kind: "selfEmanationArea", areaId }, 4, 5],
  ["conjure_animals", 3, seenArea("unoccupiedSpaceOriginEmanationArea"), 4, 4],
  [
    "guardian_of_faith",
    4,
    seenArea("unoccupiedSpaceOriginEmanationArea"),
    2,
    3,
  ],
])(
  "%s: the reports offered are the ones the battle takes",
  (spellId, slotLevel, area, onCast, onNext) => {
    const standing = restoreBattleRuntimeSession(
      structuredClone(
        retainBattleRuntimeSession(
          cast(battleWith([[spellId, slotLevel]]), spellId, area),
        ),
      ),
    );
    expectOffersWhatResolves(standing);
    expect(offeredReports(standing)).toHaveLength(onCast);
    const targetsTurn = nextTurn(standing, CASTER);
    expectOffersWhatResolves(targetsTurn);
    expect(offeredReports(targetsTurn)).toHaveLength(onNext);
  },
);

const entryStartAreas = [
  ["web", 2, pointArea("pointOriginCubeArea")],
  ["sleet_storm", 3, pointArea("anchoredPointOriginCylinderArea")],
  ["stinking_cloud", 3, pointArea("anchoredPointOriginSphereArea")],
] as const;

function isStartReport(subject: AreaReport): boolean {
  return subject.command === "persistentAreaSaveConditionEscapeSave"
    ? subject.trigger === "startsTurnInArea"
    : subject.areaMembershipTrigger.kind === "turnStartInArea";
}

test.each(entryStartAreas)(
  "%s: a hand-built start cannot replay the start before the area appeared",
  (spellId, slotLevel, area) => {
    const standing = restoreBattleRuntimeSession(
      structuredClone(
        retainBattleRuntimeSession(
          cast(battleWith([[spellId, slotLevel]]), spellId, area),
        ),
      ),
    );
    const subject = everyReport(standing).find(
      (report) => report.actorId === CASTER && isStartReport(report),
    );
    if (subject === undefined) throw new Error("Expected a start subject.");
    expect(
      offeredReports(standing).some(({ subject }) => isStartReport(subject)),
    ).toBe(false);
    expect(
      resolveBattleSubject({ state: standing.state, subject, fills: [] }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
    });
    const targetsTurn = nextTurn(standing, CASTER);
    expect(
      offeredReports(targetsTurn).filter(({ subject }) =>
        isStartReport(subject),
      ),
    ).toHaveLength(1);
    const casterNext = restoreBattleRuntimeSession(
      structuredClone(
        retainBattleRuntimeSession(
          nextTurn(nextTurn(targetsTurn, TARGET), allyId),
        ),
      ),
    );
    const offered = offeredReports(casterNext).find(
      (report) =>
        report.subject.actorId === CASTER && isStartReport(report.subject),
    );
    if (offered === undefined)
      throw new Error("Expected the caster's next start.");
    const fill = singleTargetSavingThrowOutcomeFill(
      requireHole(offered.initialHoles, "savingThrowOutcome"),
      CASTER,
      true,
    );
    // The exact same hole is valid next round, but cannot authorize the earlier turn.
    expect(
      resolveBattleSubject({ state: standing.state, subject, fills: [fill] }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
    });
    expect(
      resolveBattleSubject({ state: casterNext.state, subject, fills: [fill] })
        .tag,
    ).toBe("resolved");
  },
);

test.each(entryStartAreas)(
  "%s: recasting leaves the replaced area's reports stale",
  (spellId, spellLevel, area) => {
    const opening = spellBattle({
      preparedSpells: [spellRecord(spellId)],
      spellSlots: [{ spellLevel, count: 2 }],
      targetHp: 100,
      targetMaxHp: 100,
      extraTargetIds: [allyId],
      extraTargetHp: 10,
      extraTargetMaxHp: 10,
    });
    const standing = cast(opening, spellId, area);
    const targetTurn = nextTurn(standing, CASTER);
    const report = offeredReports(targetTurn).find(
      ({ subject }) => subject.actorId === TARGET && isStartReport(subject),
    );
    if (report === undefined) throw new Error("Expected a target start.");
    const fill = singleTargetSavingThrowOutcomeFill(
      requireHole(report.initialHoles, "savingThrowOutcome"),
      TARGET,
      true,
    );
    const casterTurn = nextTurn(nextTurn(targetTurn, TARGET), allyId);
    const recast = cast(casterTurn, spellId, area);
    const afterRecast = nextTurn(recast, CASTER);
    for (const fills of [[], [fill]]) {
      expect(
        resolveBattleSubject({
          state: afterRecast.state,
          subject: report.subject,
          fills,
        }),
      ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
    }
    expect(
      offeredReports(recast).some(({ subject }) => isStartReport(subject)),
    ).toBe(false);
    expect(
      offeredReports(afterRecast).some(({ subject }) => isStartReport(subject)),
    ).toBe(true);
  },
);

test.each(entryStartAreas)(
  "%s: a discovered save becomes stale when its target dies or enters Antimagic Field",
  (spellId, slotLevel, area) => {
    const standing = nextTurn(
      cast(battleWith([[spellId, slotLevel]]), spellId, area),
      CASTER,
    );
    const reports = offeredReports(standing).filter(
      ({ subject }) => subject.actorId === TARGET,
    );
    expect(reports.length).toBeGreaterThan(0);
    const target = standing.state.combatants.get(TARGET)!;
    if (target.positiveHpUnconscious !== null) {
      throw new Error("Expected an area-report target that isn't knocked out.");
    }
    const dead = {
      ...standing.state,
      combatants: new Map(standing.state.combatants).set(TARGET, {
        ...target,
        hp: Hp(0),
        zeroHpLifecycle: { policy: "diesAtZeroHp" as const },
      }),
    };
    const suppressed = battleStateWithAllocatedEffectForTest({
      state: standing.state,
      ownerId: allyId,
      effect: magicSuppressionEmanationEffectTemplateForTest({
        areaId: battleAreaId("protected-target"),
        aura: magicSuppressionEmanationMembershipForTest({
          sourceCombatantId: allyId,
          originIncluded: false,
          nonOriginCombatantIds: [TARGET],
        }),
      }),
    });
    for (const state of [dead, suppressed]) {
      expect(
        offeredReports(at(standing, state)).filter(
          ({ subject }) => subject.actorId === TARGET,
        ),
      ).toEqual([]);
      for (const report of reports) {
        const fill = singleTargetSavingThrowOutcomeFill(
          requireHole(report.initialHoles, "savingThrowOutcome"),
          TARGET,
          false,
        );
        for (const fills of [[], [fill]]) {
          expect(
            resolveBattleSubject({ state, subject: report.subject, fills }),
          ).toMatchObject({
            tag: "invalid",
            reason: "staleSubject",
          });
        }
      }
    }
    if (spellId !== "stinking_cloud") {
      expect(
        offeredReports(at(standing, suppressed)).some(
          ({ subject }) => subject.actorId === CASTER,
        ),
      ).toBe(true);
    }
  },
);

// playing-the-game.md, "Falling Unconscious": it makes Death Saving Throws and
// isn't dead. spells.md, "Antimagic Field" suppresses spells "in the area", and
// the caster's area lies outside it.
test.each(entryStartAreas)(
  "%s: asks a dying creature too, and does so while its caster is in an Antimagic Field",
  (spellId, slotLevel, area) => {
    const standing = nextTurn(
      cast(battleWith([[spellId, slotLevel]]), spellId, area),
      CASTER,
    );
    const target = standing.state.combatants.get(TARGET)!;
    if (target.positiveHpUnconscious !== null) {
      throw new Error("Expected an area-report target that isn't knocked out.");
    }
    const dying = {
      ...standing.state,
      combatants: new Map(standing.state.combatants).set(TARGET, {
        ...target,
        hp: Hp(0),
        zeroHpLifecycle: {
          policy: "usesDeathSavingThrows" as const,
          deathSaves: {
            tag: "dying" as const,
            deathSaves: {
              successes: deathSaveCount(0),
              failures: deathSaveCount(0),
            },
          },
        },
      }),
    };
    const casterInField = battleStateWithAllocatedEffectForTest({
      state: standing.state,
      ownerId: allyId,
      effect: magicSuppressionEmanationEffectTemplateForTest({
        areaId: battleAreaId("around-the-caster"),
        aura: magicSuppressionEmanationMembershipForTest({
          sourceCombatantId: allyId,
          originIncluded: false,
          nonOriginCombatantIds: [CASTER],
        }),
      }),
    });
    const start = offeredReports(standing).find(
      ({ subject }) => subject.actorId === TARGET && isStartReport(subject),
    );
    if (start === undefined) throw new Error("Expected the target's start.");
    for (const state of [dying, casterInField]) {
      expect(
        offeredReports(at(standing, state)).map(({ subject }) => subject),
      ).toContainEqual(start.subject);
      expect(
        resolveBattleSubject({ state, subject: start.subject, fills: [] }).tag,
      ).toBe("needsHoles");
    }
  },
);

// One act can stand for the reports of several creatures, so its question has to
// fit each of them. A question that follows names its creature: an answer to it
// says nothing else of whom it is for.
test.each<
  readonly [string, 3 | 4 | 5, AreaChoice, moment: string, followUp: boolean]
>([
  [
    "wall_of_fire",
    4,
    pointArea("anchoredPointOriginWallArea"),
    "appearsInArea",
    true,
  ],
  [
    "wall_of_fire",
    4,
    pointArea("anchoredPointOriginWallArea"),
    "firstEntryOnTurn",
    false,
  ],
  [
    "insect_plague",
    5,
    pointArea("anchoredPointOriginSphereArea"),
    "firstEntryOnTurn",
    true,
  ],
  [
    "cloudkill",
    5,
    pointArea("anchoredPointOriginSphereArea"),
    "firstEntryOnTurn",
    true,
  ],
  [
    "black_tentacles",
    4,
    seenArea("unanchoredPointOriginGroundSquareArea"),
    "firstEntryOnTurn",
    true,
  ],
  [
    "spirit_guardians",
    3,
    {
      kind: "casterDesignatedSelfEmanationArea",
      areaId,
      unaffectedCreatureIds: [],
    },
    "firstEntryOnTurn",
    true,
  ],
  [
    "conjure_animals",
    3,
    seenArea("unoccupiedSpaceOriginEmanationArea"),
    "firstEntryOnTurn",
    true,
  ],
  // Its damage is fixed: only the curses on the creature are rolled.
  [
    "guardian_of_faith",
    4,
    seenArea("unoccupiedSpaceOriginEmanationArea"),
    "enemyFirstEntryOnTurn",
    true,
  ],
])(
  "%s: the first question of a report is the same for each creature, and only that one",
  (spellId, slotLevel, area, moment, followUp) => {
    const battle = battleWith([[spellId, slotLevel]]);
    const { procedureRef } = spellAct({ session: battle, spellId }).subject;
    const standing = cast(battle, spellId, area);
    const state = [TARGET, allyId].reduce(
      (cursed, targetId) =>
        withDamageCurse(cursed, {
          casterId: CASTER,
          targetId,
          sourceProcedureRef: procedureRef,
        }),
      standing.state,
    );
    const questions = offeredReports(at(standing, state))
      .filter(
        ({ subject }) =>
          [TARGET, allyId].includes(subject.actorId) &&
          "areaMembershipTrigger" in subject &&
          subject.areaMembershipTrigger.kind === moment,
      )
      .map(({ subject, initialHoles: [first] }) => {
        if (first?.kind !== "savingThrowOutcome") return [first?.holeId];
        const { actorId } = subject;
        const failed = resolveBattleSubject({
          state,
          subject,
          fills: [singleTargetSavingThrowOutcomeFill(first, actorId, false)],
        });
        return [first.holeId, requireResultHole(failed, "rolledDice").holeId];
      });
    expect(questions).toHaveLength(2);
    const [ofTarget = [], ofAlly = []] = questions;
    expect(ofTarget).toHaveLength(followUp ? 2 : 1);
    expect(ofAlly[0]).toBe(ofTarget[0]);
    if (followUp) expect(ofAlly[1]).not.toBe(ofTarget[1]);
  },
);

// ASSUMPTIONS.md A147: the limit is per turn, not per round.
test.each<readonly [string, 2 | 3, AreaChoice]>([
  ["web", 2, pointArea("pointOriginCubeArea")],
  ["sleet_storm", 3, pointArea("anchoredPointOriginCylinderArea")],
])(
  "%s: a creature moved in on another's turn saves then, once, and again as its own turn starts",
  (spellId, slotLevel, area) => {
    const standing = cast(battleWith([[spellId, slotLevel]]), spellId, area);
    const ofTarget = (battle: BattleRuntimeSession) =>
      offeredReports(battle).filter(
        ({ subject }) => subject.actorId === TARGET,
      );
    const [entry, ...others] = ofTarget(standing);
    if (entry === undefined) throw new Error("Expected the target's entry.");
    expect(others).toEqual([]);
    const { state } = standing;
    const saved = requireResolved(
      resolveBattleSubject({
        state,
        subject: entry.subject,
        fills: [
          singleTargetSavingThrowOutcomeFill(
            requireHole(entry.initialHoles, "savingThrowOutcome"),
            TARGET,
            false,
          ),
        ],
      }),
    ).state;
    expect(saved.combatants.get(TARGET)).not.toEqual(
      state.combatants.get(TARGET),
    );
    expect(ofTarget(at(standing, saved))).toEqual([]);
    expect(
      resolveBattleSubject({ state: saved, subject: entry.subject, fills: [] }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
    expect(ofTarget(nextTurn(at(standing, saved), CASTER))).toHaveLength(2);
  },
);

// A battle that kept the answer to another report could never finish this one:
// each right answer after it would come beside one that answers nothing.
test.each<readonly [spellId: string, slotLevel: 4 | 5, AreaChoice]>([
  ["wall_of_fire", 4, pointArea("anchoredPointOriginWallArea")],
  ["insect_plague", 5, pointArea("anchoredPointOriginSphereArea")],
])(
  "%s: a report refuses the answer to any other report as it is given",
  (spellId, slotLevel, area) => {
    const session = cast(battleWith([[spellId, slotLevel]]), spellId, area);
    const { state } = session;
    const reports = offeredReports(session);
    const answer = (hole: BattleHole | undefined, targetId: CombatantId) =>
      hole?.kind === "savingThrowOutcome"
        ? singleTargetSavingThrowOutcomeFill(hole, targetId, false)
        : hole?.kind === "rolledDice"
          ? damageRollFillWithGroups(hole, [[1, 1, 1, 1, 1]])
          : undefined;
    const answers = reports.flatMap(({ subject, initialHoles: [hole] }) => {
      const fill = answer(hole, subject.actorId);
      return fill === undefined ? [] : [{ subject, fill }];
    });
    expect(answers).toHaveLength(reports.length);

    for (const { subject, fill } of answers) {
      const own = resolveBattleSubject({ state, subject, fills: [fill] });
      expect(own.tag).not.toBe("invalid");
      for (const other of answers) {
        if (other.fill.holeId === fill.holeId) continue;
        expect(
          resolveBattleSubject({ state, subject, fills: [other.fill] }),
        ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
      }
    }
    expect(
      new Set(answers.map(({ fill }) => fill.holeId)).size,
    ).toBeGreaterThan(1);
  },
);

test("a dead creature is offered no report", () => {
  const session = nextTurn(
    cast(
      battleWith([["wall_of_fire", 4]]),
      "wall_of_fire",
      pointArea("anchoredPointOriginWallArea"),
    ),
    CASTER,
  );
  const ofAlly = (battle: BattleRuntimeSession) =>
    offeredReports(battle).filter(({ subject }) => subject.actorId === allyId);
  const [entry] = ofAlly(session);
  if (entry === undefined) throw new Error("Expected the ally's entry.");
  const { state } = session;
  const burned = requireResolved(
    resolveBattleSubject({
      state,
      subject: entry.subject,
      fills: [
        damageRollFillWithGroups(
          requireHole(entry.initialHoles, "rolledDice"),
          [[8, 8, 8, 8, 8]],
        ),
      ],
    }),
  ).state;
  expect(ofAlly(nextTurn(at(session, burned), TARGET))).toEqual([]);
});

// The order ends the creature's turn, so the report has to come before it.
test("a creature that must follow Command: Grovel still saves against an area it starts its turn in", () => {
  let session = cast(
    battleWith([
      ["guardian_of_faith", 4],
      ["command", 1],
    ]),
    "guardian_of_faith",
    seenArea("unoccupiedSpaceOriginEmanationArea"),
  );
  for (const actorId of [CASTER, TARGET, allyId]) {
    session = nextTurn(session, actorId);
  }
  const { state } = session;
  const { subject, initialHoles } = spellAct({ session, spellId: "command" });
  const option = requireHole(initialHoles, "compelledBehaviorOptionChoice");
  const fills: BattleFill[] = [
    spellTargetListFill(
      requireHole(initialHoles, "spellTargetList"),
      CASTER,
      "command",
      [TARGET],
    ),
    {
      kind: "compelledBehaviorOptionChoice",
      holeId: option.holeId,
      value: "grovel",
    },
  ];
  fills.push(
    savingThrowOutcomeFill(
      requireResultHole(
        resolveBattleSubject({ state, subject, fills }),
        "savingThrowOutcome",
      ),
      [{ targetId: TARGET, succeeded: false, withoutRoll: true }],
    ),
  );
  const ordered = at(
    session,
    requireResolved(resolveBattleSubject({ state, subject, fills })).state,
  );
  const targetsTurn = nextTurn(ordered, CASTER);
  expectOffersWhatResolves(targetsTurn);
  const report = offeredReports(targetsTurn).find(
    ({ subject: reported }) =>
      reported.command === "persistentAreaSaveDamageSave" &&
      reported.areaMembershipTrigger.kind === "enemyTurnStartInArea",
  );
  if (report === undefined) throw new Error("Expected the start of the turn.");
  const hurt = requireResolved(
    resolveBattleSubject({
      state: targetsTurn.state,
      subject: report.subject,
      fills: [
        singleTargetSavingThrowOutcomeFill(
          requireHole(report.initialHoles, "savingThrowOutcome"),
          TARGET,
          false,
        ),
      ],
    }),
  ).state;
  expect(hurt.combatants.get(TARGET)?.hp).toBe(80);
  const commands = discoverBattleActs(at(targetsTurn, hurt)).map(
    ({ subject: next }) => ("command" in next ? next.command : next.tag),
  );
  expect(commands).toContain("executeCompelledGrovel");
});
