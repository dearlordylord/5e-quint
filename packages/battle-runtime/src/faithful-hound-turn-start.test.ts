// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-source-turn-strike-save-damage
//
// Bites in the same start of a turn as a Reaction, another bite or another roll.
// Each case compares the Hit Points at the end, so damage that lands twice, or
// not at all, fails it. The rules are ASSUMPTIONS.md A219.
import { describe, expect, test } from "vitest";
import {
  answered,
  askedHole,
  begun,
  openedPlay,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { battleTable } from "./battle-table.test-support.ts";
import {
  applyIsolatedHpDamageForTest,
  concentrationSavingThrowFill,
  deathSavingThrowFill,
  interruptDecisionFill,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  afterBiteDamage,
  afterBiteSave,
  afterStrikeAnswer,
  biteDice,
  endedTurn,
  HOUND_BATTLE,
  hitPoints,
  houndBattle,
  strikeFill,
  TARGET_HP,
  withHound,
} from "./faithful-hound.test-support.ts";
import { battleAreaId, combatantId } from "./identity.ts";
import type {
  BattleFill,
  BattleHole,
  BattleRuntimeSession,
  CombatantId,
} from "./index.ts";
import { spellTargetListFillForTest } from "./spell-target-list.test-support.ts";
import { damageRollFillWithGroups } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  endCasterTurnAndReadyTargetRayOfFrost,
  spellBattleWithTargetRayOfFrost,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  requireCombatant,
  singleTargetSavingThrowOutcomeFill,
  spellAct,
  spellCasterId,
  spellRecord,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

const secondId = combatantId("faithful-hound-second-enemy");
const thirdId = combatantId("faithful-hound-third-enemy");
const ENEMIES = [spellTargetId, secondId, thirdId] as const;
type EnemyId = (typeof ENEMIES)[number];

/** What one hound does as the turn starts. A failed save opens a Reaction window. */
type Bite =
  | "nobody"
  | "casterTooFarAway"
  | { readonly fails: EnemyId }
  | { readonly succeeds: EnemyId };

const BITE_DAMAGE = 4;
const houndName = (index: number) => battleAreaId(`faithful-hound-${index}`);

/** Every turn up to the caster's next one is over, and no hound bit. */
function nextCasterTurn(play: BattlePlay): BattlePlay {
  let next = play;
  for (let turn = 0; turn <= ENEMIES.length; turn += 1) next = endedTurn(next);
  while (next.pending !== null) {
    const [hole] = next.pending.holes;
    next =
      hole?.kind === "startTurnOccurrenceOrder"
        ? answered(next, inOfferedOrder(hole))
        : afterStrikeAnswer(next, { kind: "noEnemyWithinReach" });
  }
  return next;
}

const inOfferedOrder = ({
  holeId,
  occurrences: [first, second, ...others],
}: Extract<
  BattleHole,
  { readonly kind: "startTurnOccurrenceOrder" }
>): BattleFill => ({
  kind: "startTurnOccurrenceOrder",
  holeId,
  value: {
    occurrenceIds: [
      first.occurrenceId,
      second.occurrenceId,
      ...others.map(({ occurrenceId }) => occurrenceId),
    ],
  },
});

/** The caster casts Hideous Laughter on the creature, whose save fails. */
function withHideousLaughter(
  play: BattlePlay,
  targetId: CombatantId,
): BattlePlay {
  const casting = begun(
    play,
    spellAct({
      session: play.session,
      spellId: "hideous_laughter",
      slotLevel: 1,
    }),
  );
  const saving = answered(
    casting,
    spellTargetListFillForTest(
      askedHole(casting, "spellTargetList"),
      spellCasterId,
      targetId,
    ),
  );
  return afterBiteSave(saving, targetId, false);
}

/**
 * The caster has a hound for each bite and is about to start a turn. The first
 * enemy holds a Readied Ray of Frost, so a failed save asks about its Reaction.
 */
function beforeTheBites(
  hounds: number,
  laughingId: EnemyId | null = null,
): BattleRuntimeSession {
  let play = openedPlay(
    spellBattleWithTargetRayOfFrost({
      ...HOUND_BATTLE,
      preparedSpells: [
        spellRecord("faithful_hound"),
        spellRecord("hideous_laughter"),
      ],
      spellSlots: [
        { spellLevel: 4, count: 3 },
        { spellLevel: 1, count: 1 },
      ],
      extraTargetIds: [secondId, thirdId],
      extraTargetHp: TARGET_HP,
      extraTargetMaxHp: TARGET_HP,
    }),
  );
  for (let hound = 0; hound < hounds; hound += 1) {
    if (hound > 0) play = nextCasterTurn(play);
    play = withHound(play, { areaId: houndName(hound) });
  }
  if (laughingId !== null) {
    play = withHideousLaughter(nextCasterTurn(play), laughingId);
  }
  const readied = endCasterTurnAndReadyTargetRayOfFrost({
    session: play.session,
    casterId: spellCasterId,
  });
  const beforeLastTurn = endedTurn(endedTurn(openedPlay(readied)));
  // The spell's own save at the end of the laughing creature's turn fails.
  return laughingId === null
    ? beforeLastTurn.session
    : afterBiteSave(beforeLastTurn, laughingId, false).session;
}

function biteAnswer(hole: BattleHole, bites: readonly Bite[]): BattleFill {
  const biteOf = (areaId: string): Bite => {
    const bite = bites.find((_, index) => houndName(index) === areaId);
    if (bite === undefined) throw new Error(`Expected no bite of ${areaId}.`);
    return bite;
  };
  if (hole.kind === "startTurnOccurrenceOrder") return inOfferedOrder(hole);
  if (hole.kind === "persistentAreaSourceTurnStrike") {
    const bite = biteOf(hole.areaId);
    if (bite === "nobody") {
      return strikeFill(hole, { kind: "noEnemyWithinReach" });
    }
    if (bite === "casterTooFarAway") return strikeFill(hole, { kind: bite });
    return strikeFill(hole, {
      kind: "strikesEnemyWithinReach",
      targetId: "fails" in bite ? bite.fails : bite.succeeds,
    });
  }
  if (hole.kind === "savingThrowOutcome") {
    if (!("persistentAreaSaveDamage" in hole)) {
      // The new save against Hideous Laughter that the bite's damage asks for.
      return singleTargetSavingThrowOutcomeFill(hole, secondId, true);
    }
    const saving = hole.persistentAreaSaveDamage;
    const bite = biteOf(saving.areaId);
    return singleTargetSavingThrowOutcomeFill(
      hole,
      saving.targetId,
      typeof bite === "object" && "succeeds" in bite,
    );
  }
  if (hole.kind === "rolledDice") {
    return damageRollFillWithGroups(hole, [biteDice(1)]);
  }
  if (hole.kind === "concentrationSavingThrow") {
    return concentrationSavingThrowFill(hole, true);
  }
  if (hole.kind === "deathSavingThrow") return deathSavingThrowFill(hole, 5);
  throw new Error(`Unexpected question ${hole.kind}.`);
}

/** The caster's turn starts, and every Reaction is declined. */
function turnStarted(session: BattleRuntimeSession, bites: readonly Bite[]) {
  const table = battleTable(session);
  const asked: BattleHole["kind"][] = [];
  let subject: Parameters<typeof table.answer>[0] = {
    tag: "runtimeCommand",
    actorId: thirdId,
    command: "endTurn",
  };
  let windows = 0;
  let frontier = table.answer(subject);
  for (;;) {
    if (frontier.kind === "interruptDecision") {
      windows += 1;
      frontier = table.decide(
        interruptDecisionFill(frontier.decisionHole, {
          kind: "decline",
          responderId: spellTargetId,
        }),
      );
      if (frontier.kind !== "holes") throw new Error("Expected a question.");
      subject = frontier.replaySubject;
      continue;
    }
    const [hole] = frontier.holes;
    asked.push(hole.kind);
    const fill = biteAnswer(hole, bites);
    const next = table.tryAnswer(subject, fill);
    if (next.tag === "settled") {
      return { state: next.session.state, windows, asked };
    }
    frontier = table.answer(subject, fill);
  }
}

const damageOf = (
  { state }: Pick<ReturnType<typeof turnStarted>, "state">,
  id: EnemyId,
) => TARGET_HP - hitPoints(state, id);

describe("a turn that starts with bites and Reactions", () => {
  test.each<{
    readonly name: string;
    readonly bites: readonly Bite[];
    readonly windows: number;
  }>([
    {
      name: "a window, then a hound with nobody to bite",
      bites: [{ fails: secondId }, "nobody"],
      windows: 1,
    },
    {
      name: "a window, then a bite whose save succeeds",
      bites: [{ fails: secondId }, { succeeds: thirdId }],
      windows: 1,
    },
    {
      name: "a window whose damage asks for a Concentration save, then a hound with nobody to bite",
      bites: [{ fails: spellTargetId }, "nobody"],
      windows: 1,
    },
    {
      name: "a successful save, then a window",
      bites: [{ succeeds: thirdId }, { fails: secondId }],
      windows: 1,
    },
    {
      name: "two windows",
      bites: [{ fails: secondId }, { fails: spellTargetId }],
      windows: 2,
    },
    {
      name: "a window for the second of three hounds",
      bites: ["nobody", { fails: secondId }, { succeeds: thirdId }],
      windows: 1,
    },
    {
      name: "a hound that ends, then a window, then one with nobody to bite",
      bites: ["casterTooFarAway", { fails: secondId }, "nobody"],
      windows: 1,
    },
    {
      name: "three windows",
      bites: [
        { fails: spellTargetId },
        { fails: secondId },
        { fails: thirdId },
      ],
      windows: 3,
    },
  ])("$name: each failed save costs one bite", ({ bites, windows }) => {
    const started = turnStarted(beforeTheBites(bites.length), bites);
    expect(started.windows).toBe(windows);
    for (const id of ENEMIES) {
      const failed = bites.some(
        (bite) =>
          typeof bite === "object" && "fails" in bite && bite.fails === id,
      );
      expect(damageOf(started, id)).toBe(failed ? BITE_DAMAGE : 0);
    }
  });

  test("a window, then the caster's Death Saving Throw: one bite and one failure", () => {
    const session = beforeTheBites(1);
    const caster = requireCombatant(session.state, spellCasterId);
    const dying = battleRuntimeSessionForTest({
      ...session,
      state: {
        ...session.state,
        combatants: new Map(session.state.combatants).set(
          spellCasterId,
          applyIsolatedHpDamageForTest(caster, Number(caster.hp), {
            deathFailuresAtZeroHp: 1,
          }),
        ),
      },
    });
    const started = turnStarted(dying, [{ fails: secondId }]);
    expect(started.asked).toContain("deathSavingThrow");
    expect(damageOf(started, secondId)).toBe(BITE_DAMAGE);
    expect(started.state.combatants.get(spellCasterId)).toMatchObject({
      zeroHpLifecycle: { deathSaves: { deathSaves: { failures: 1 } } },
    });
  });

  test("a window, then the new save of a creature under Hideous Laughter", () => {
    const started = turnStarted(beforeTheBites(1, secondId), [
      { fails: secondId },
    ]);
    expect(started.windows).toBe(1);
    expect(started.asked).toEqual([
      "persistentAreaSourceTurnStrike",
      "savingThrowOutcome",
      "rolledDice",
      "savingThrowOutcome",
    ]);
    expect(damageOf(started, secondId)).toBe(BITE_DAMAGE);
  });
});

test("a bite on a creature under Hideous Laughter asks for its new save", () => {
  const nextOwnTurn = endedTurn(
    endedTurn(
      withHound(
        houndBattle({
          preparedSpells: [
            spellRecord("faithful_hound"),
            spellRecord("hideous_laughter"),
          ],
          spellSlots: [
            { spellLevel: 4, count: 1 },
            { spellLevel: 1, count: 1 },
          ],
        }),
      ),
    ),
  );
  const cast = afterStrikeAnswer(nextOwnTurn, { kind: "noEnemyWithinReach" });
  const laughing = withHideousLaughter(cast, spellTargetId);
  // The spell's own save at the end of the target's turn fails too.
  const atBite = afterBiteSave(
    endedTurn(endedTurn(laughing)),
    spellTargetId,
    false,
  );
  const damaged = afterBiteDamage(
    afterBiteSave(
      afterStrikeAnswer(atBite, {
        kind: "strikesEnemyWithinReach",
        targetId: spellTargetId,
      }),
      spellTargetId,
      false,
    ),
    biteDice(1),
  );
  expect(askedHole(damaged, "savingThrowOutcome").ability).toBe("wis");
  const saved = afterBiteSave(damaged, spellTargetId, true);
  expect(saved.pending).toBeNull();
  expect(hitPoints(saved.session.state, spellTargetId)).toBe(
    TARGET_HP - BITE_DAMAGE,
  );
});
