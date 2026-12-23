// KERNEL-COVERAGE: parity-witness BATTLE.PERCEPTION.OBSERVER_SIGHT BATTLE.CONDITION.FRIGHTENED_SOURCE
// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.ROLL_MODE_COLLECTOR BATTLE.ABILITY_CHECK.ROLL_MODE_COLLECTOR
// Paul's source-sight matrix exercised through the integrated exact-roll witness protocol.
import { Hp, movementFeet } from "@dnd/shared/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { BattleFillSchema } from "./battle-reducer/battle-codecs.ts";
import { frightenedSourceIds } from "./battle-reducer/frightened-source-sight.ts";
import {
  battleId,
  armorClass,
  battleObjectId,
  movementFill,
  interruptDecisionFill,
  attackExecutionSelectionForSubjectForTest,
  opportunityAttackProcedureSelectionForTest,
  attackInitialTargetHole,
  attackTargetFill,
  characterSeed,
  fighterAttackSubject,
  fighterId,
  goblinId,
  hidePrerequisites,
  startBattleSessionRight,
  statBlockCreatureInit,
  wizardId,
} from "./battle-runtime.test-support.ts";
import { battleTable } from "./battle-table.test-support.ts";
import {
  at,
  DARK,
  LIT,
  senseUnitRefs,
  withSightConditions,
  type Sense,
} from "./creature-sight-cases.test-support.ts";
import type {
  BattleFill,
  CombatantId,
  BattleRuntimeSession,
  BattleSubject,
  ObserverSightSpatialFacts,
} from "./index.ts";
import { frightenedOf } from "./frightened.test-support.ts";
import {
  fireBoltUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellObjectTargetFill,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
const FOG = { ...LIT, obscuredBy: "heavyObscurement" } as const;
const MAGICAL_DARKNESS = { ...LIT, obscuredBy: "magicalDarkness" } as const;
const NO_LINE = { ...LIT, hasSightLine: false };
function fighterSession(
  input: { readonly sense?: Sense; readonly fighterInitiative?: number } = {},
): BattleRuntimeSession {
  return startBattleSessionRight({
    battleId: battleId("frightened-source-matrix"),
    combatants: [
      characterSeed({
        combatantId: fighterId,
        displayName: "Fighter",
        initiative: input.fighterInitiative ?? 20,
        characterUnitRefs: senseUnitRefs(input.sense, "fighter"),
      }),
      statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
      characterSeed({
        combatantId: wizardId,
        displayName: "Dread Wizard",
        initiative: 5,
        attack: null,
      }),
    ],
    hidePrerequisites: hidePrerequisites([
      [fighterId, { kind: "heavilyObscuredOutOfEnemyLineOfSight" }],
    ]),
  });
}
type FrightenedSightCase = {
  readonly name: string;
  readonly blinded?: true;
  readonly sourceInvisible?: true;
  readonly sense?: Sense;
  readonly sightFacts: ObserverSightSpatialFacts;
  readonly withinLineOfSight: boolean;
};

const FRIGHTENED_SIGHT_CASES: readonly FrightenedSightCase[] = [
  { name: "in good light", sightFacts: at(30, LIT), withinLineOfSight: true },
  {
    name: "behind a wall",
    sightFacts: at(30, NO_LINE),
    withinLineOfSight: false,
  },
  { name: "in fog", sightFacts: at(30, FOG), withinLineOfSight: false },
  { name: "in Darkness", sightFacts: at(30, DARK), withinLineOfSight: false },
  {
    name: "in Darkness with Darkvision",
    sense: "darkvision",
    sightFacts: at(30, DARK),
    withinLineOfSight: true,
  },
  {
    name: "in Darkness past Darkvision",
    sense: "darkvision",
    sightFacts: at(35, DARK),
    withinLineOfSight: false,
  },
  {
    name: "in magical Darkness with Truesight",
    sense: "truesight",
    sightFacts: at(30, MAGICAL_DARKNESS),
    withinLineOfSight: true,
  },
  // Blindsight perceives without relying on sight, so it opens no line.
  {
    name: "in fog with Blindsight",
    sense: "blindsight",
    sightFacts: at(30, FOG),
    withinLineOfSight: false,
  },
  {
    name: "Invisible",
    sourceInvisible: true,
    sightFacts: at(30, LIT),
    withinLineOfSight: true,
  },
];

function fearfulFighter(input: FrightenedSightCase): BattleRuntimeSession {
  return frightenedOf(
    withSightConditions(
      fighterSession(input.sense === undefined ? {} : { sense: input.sense }),
      input.sourceInvisible === true ? { targetInvisible: true } : {},
      { observerId: fighterId, targetId: wizardId },
    ),
    fighterId,
    wizardId,
  );
}

function codec(fill: BattleFill): BattleFill {
  return Schema.decodeUnknownSync(BattleFillSchema)(
    Schema.encodeSync(BattleFillSchema)(fill),
  );
}
function sightAnswer(
  hole: Extract<
    import("./index.ts").BattleHole,
    { readonly kind: "frightenedSourceSight" }
  >,
  sourceFacts: Extract<
    BattleFill,
    { readonly kind: "frightenedSourceSight" }
  >["value"]["sourceFacts"],
): BattleFill {
  return codec({
    kind: "frightenedSourceSight",
    holeId: hole.holeId,
    value: { sourceFacts },
  });
}
describe("Frightened source sight with exact-roll witnesses", () => {
  test.each(FRIGHTENED_SIGHT_CASES)(
    "attack with source $name: disadvantage $withinLineOfSight",
    (input) => {
      const table = battleTable(fearfulFighter(input));
      const subject = fighterAttackSubject(table.state(), "Longsword");
      const target = attackTargetFill(
        attackInitialTargetHole(table.state(), subject),
        fighterId,
        goblinId,
      );
      const asked = table.hole(
        table.answer(subject, target),
        "frightenedSourceSight",
      );
      expect(asked).toMatchObject({
        rollerId: fighterId,
        sourceIds: [wizardId],
      });
      const roll = table.hole(
        table.answer(
          subject,
          sightAnswer(asked, [
            { sourceId: wizardId, spatial: input.sightFacts },
          ]),
        ),
        "attackRoll",
      );
      expect(roll.rollMode).toBe(
        input.withinLineOfSight ? "disadvantage" : undefined,
      );
    },
  );
  test.each(FRIGHTENED_SIGHT_CASES)(
    "Hide with source $name: disadvantage $withinLineOfSight",
    (input) => {
      const table = battleTable(fearfulFighter(input));
      const subject = {
        tag: "action",
        actorId: fighterId,
        action: "hide",
      } satisfies BattleSubject;
      const asked = table.hole(table.answer(subject), "frightenedSourceSight");
      const roll = table.hole(
        table.answer(
          subject,
          sightAnswer(asked, [
            { sourceId: wizardId, spatial: input.sightFacts },
          ]),
        ),
        "abilityCheck",
      );
      expect(roll.rollMode).toBe(
        input.withinLineOfSight ? "disadvantage" : undefined,
      );
    },
  );
  test("target placement alone does not invent a source observation", () => {
    const table = battleTable(
      frightenedOf(fighterSession(), fighterId, goblinId),
    );
    const subject = fighterAttackSubject(table.state(), "Longsword");
    const asked = table.hole(
      table.answer(
        subject,
        attackTargetFill(
          attackInitialTargetHole(table.state(), subject),
          fighterId,
          goblinId,
        ),
      ),
      "frightenedSourceSight",
    );
    expect(asked.sourceIds).toEqual([goblinId]);
    expect(
      table.hole(
        table.answer(
          subject,
          sightAnswer(asked, [{ sourceId: goblinId, spatial: at(5, FOG) }]),
        ),
        "attackRoll",
      ).rollMode,
    ).toBeUndefined();
  });
  test.each([
    { first: LIT, second: NO_LINE, mode: "disadvantage" },
    { first: NO_LINE, second: LIT, mode: "disadvantage" },
    { first: NO_LINE, second: NO_LINE, mode: undefined },
  ] as const)(
    "two fully witnessed sources: $mode",
    ({ first, second, mode }) => {
      const table = battleTable(
        frightenedOf(fighterSession(), fighterId, wizardId, goblinId),
      );
      const subject = fighterAttackSubject(table.state(), "Longsword");
      const asked = table.hole(
        table.answer(
          subject,
          attackTargetFill(
            attackInitialTargetHole(table.state(), subject),
            fighterId,
            goblinId,
          ),
        ),
        "frightenedSourceSight",
      );
      expect(
        table.hole(
          table.answer(
            subject,
            sightAnswer(asked, [
              { sourceId: wizardId, spatial: at(30, first) },
              { sourceId: goblinId, spatial: at(5, second) },
            ]),
          ),
          "attackRoll",
        ).rollMode,
      ).toBe(mode);
    },
  );
  test("missing, duplicate and unrequested source facts are refused", () => {
    const table = battleTable(
      frightenedOf(fighterSession(), fighterId, wizardId, goblinId),
    );
    const subject = {
      tag: "action",
      actorId: fighterId,
      action: "hide",
    } satisfies BattleSubject;
    const asked = table.hole(table.answer(subject), "frightenedSourceSight");
    const seen = { sourceId: wizardId, spatial: at(30, LIT) };
    for (const facts of [
      [],
      [seen],
      [seen, seen],
      [seen, { sourceId: fighterId, spatial: at(0, LIT) }],
    ])
      expect(table.tryAnswer(subject, sightAnswer(asked, facts))).toMatchObject(
        { tag: "invalid", resolution: { reason: "invalidFill" } },
      );
  });
  test.each([fireBoltUnitId, "eldritch_blast"])(
    "%s asks the actual caster before its attack roll",
    (spellId) => {
      const session = frightenedOf(
        spellBattle({
          cantrips: [spellRecord(spellId)],
          casterClassLevels: [{ className: "wizard", level: 1 }],
        }),
        spellCasterId,
        spellTargetId,
      );
      const table = battleTable(session);
      const act = spellAct({ session, spellId });
      const asked = table.hole(
        table.answer(
          act.subject,
          spellTargetFill(
            requireHole(act.initialHoles, "targetChoice"),
            spellId,
            spellCasterId,
            spellTargetId,
          ),
        ),
        "frightenedSourceSight",
      );
      expect(asked.rollerId).toBe(spellCasterId);
      expect(
        table.hole(
          table.answer(
            act.subject,
            sightAnswer(asked, [
              { sourceId: spellTargetId, spatial: at(30, LIT) },
            ]),
          ),
          "attackRoll",
        ).rollMode,
      ).toBe("disadvantage");
    },
  );
  test("a source that left battle is not requested", () => {
    const { state } = frightenedOf(fighterSession(), fighterId, wizardId);
    const combatants = new Map(state.combatants);
    combatants.delete(wizardId);
    expect(frightenedSourceIds(state, fighterId)).toEqual([wizardId]);
    expect(frightenedSourceIds({ ...state, combatants }, fighterId)).toEqual(
      [],
    );
  });
});

describe("Frightened object attacks and reactions use the actual roller", () => {
  test.each([
    { line: LIT, mode: "disadvantage" },
    { line: NO_LINE, mode: undefined },
  ] as const)("weapon object attack: $mode", ({ line, mode }) => {
    const table = battleTable(
      frightenedOf(fighterSession(), fighterId, wizardId),
    );
    const subject = fighterAttackSubject(table.state(), "Longsword");
    const objectId = battleObjectId("feared-door");
    const asked = table.hole(
      table.answer(
        subject,
        codec({
          kind: "objectTargetChoice",
          holeId: attackInitialTargetHole(table.state(), subject).holeId,
          value: objectId,
          spatialFacts: [
            {
              kind: "attackObjectTarget",
              actorId: fighterId,
              objectId,
              range: { kind: "meleeReach" },
              attackerCanSeeObject: true,
              cover: "none",
              armorClass: armorClass(15),
              damageDisposition: { kind: "hitPoints", hitPoints: Hp(30) },
            },
          ],
        }),
      ),
      "frightenedSourceSight",
    );
    expect(asked.rollerId).toBe(fighterId);
    expect(
      table.hole(
        table.answer(
          subject,
          sightAnswer(asked, [{ sourceId: wizardId, spatial: at(30, line) }]),
        ),
        "attackRoll",
      ).rollMode,
    ).toBe(mode);
  });
  test.each([
    { spellId: fireBoltUnitId, line: LIT, mode: "disadvantage" },
    { spellId: fireBoltUnitId, line: NO_LINE, mode: undefined },
    { spellId: "eldritch_blast", line: LIT, mode: "disadvantage" },
    { spellId: "eldritch_blast", line: NO_LINE, mode: undefined },
  ] as const)("$spellId object attack: $mode", ({ spellId, line, mode }) => {
    const session = frightenedOf(
      spellBattle({
        cantrips: [spellRecord(spellId)],
        casterClassLevels: [{ className: "wizard", level: 1 }],
      }),
      spellCasterId,
      spellTargetId,
    );
    const act = spellAct({ session, spellId });
    const table = battleTable(session);
    const asked = table.hole(
      table.answer(
        act.subject,
        spellObjectTargetFill({
          hole: requireHole(act.initialHoles, "objectTargetChoice"),
          objectId: battleObjectId("feared-crate"),
          spellId,
          casterId: spellCasterId,
          rangeFeet: movementFeet(120),
          distanceFeet: movementFeet(30),
          enemies: [],
          attackerCanSeeObject: true,
          ...(spellId === fireBoltUnitId
            ? { ignitionDisposition: { kind: "notFlammable" as const } }
            : {}),
        }),
      ),
      "frightenedSourceSight",
    );
    expect(asked.rollerId).toBe(spellCasterId);
    expect(
      table.hole(
        table.answer(
          act.subject,
          sightAnswer(asked, [
            { sourceId: spellTargetId, spatial: at(30, line) },
          ]),
        ),
        "attackRoll",
      ).rollMode,
    ).toBe(mode);
  });
  function opportunityAttack(sourceId: CombatantId) {
    const table = battleTable(
      frightenedOf(
        fighterSession({ fighterInitiative: 1 }),
        fighterId,
        sourceId,
      ),
    );
    const subject = {
      tag: "runtimeCommand",
      actorId: goblinId,
      command: "move",
    } satisfies BattleSubject;
    const provoked = table.answer(
      subject,
      movementFill(table.hole(table.answer(subject), "movement"), {
        distanceFeet: 5,
        provokedOpportunityAttacks: [
          {
            reactorId: fighterId,
            distanceFeet: movementFeet(5),
            ...attackExecutionSelectionForSubjectForTest(
              fighterAttackSubject(table.state(), "Longsword"),
            ),
          },
        ],
      }),
    );
    if (provoked.kind !== "interruptDecision")
      throw new Error("Expected Opportunity Attack window");
    const choice = provoked.choices.find(
      (candidate) => candidate.kind === "nestedProcedure",
    );
    if (
      choice?.kind !== "nestedProcedure" ||
      choice.subject.command !== "opportunityAttack"
    )
      throw new Error("Expected Opportunity Attack");
    const started = table.decide(
      interruptDecisionFill(provoked.decisionHole, {
        kind: "resolve",
        responderId: fighterId,
        choice: opportunityAttackProcedureSelectionForTest(choice),
      }),
    );
    return { table, subject: choice.subject, started };
  }
  test.each([
    { source: goblinId, line: LIT, mode: "disadvantage" },
    { source: wizardId, line: LIT, mode: "disadvantage" },
    { source: wizardId, line: NO_LINE, mode: undefined },
  ] as const)("reactor source $source: $mode", ({ source, line, mode }) => {
    const { table, subject, started } = opportunityAttack(source);
    const asked = table.hole(started, "frightenedSourceSight");
    expect(asked.rollerId).toBe(fighterId);
    expect(asked.sourceIds).toEqual([source]);
    expect(
      table.hole(
        table.answer(
          subject,
          sightAnswer(asked, [{ sourceId: source, spatial: at(30, line) }]),
        ),
        "attackRoll",
      ).rollMode,
    ).toBe(mode);
  });
});
