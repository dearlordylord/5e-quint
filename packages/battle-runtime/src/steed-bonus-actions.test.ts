// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.BONUS_ACTION_EFFECT
//
// RAW: .references/srd-5.2.1/spells.md, "Find Steed", Otherworldly Steed:
// "Fell Glare", "Fey Step" and "Healing Touch", each "(Recharges after a Long
// Rest)".
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import { creatureIsEnclosed } from "./battle-reducer/enclosing-barrier.ts";
import { removeCombatantsFromBattle } from "./battle-reducer/combatant-removal.ts";
import {
  askedHole,
  answered,
  onlyHole,
  submitToBattle,
  openedPlay,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { FORMS, steedId } from "./find-steed.test-support.ts";
import {
  battleEffectExecutionRefForTest,
  savingThrowOutcomeFill,
} from "./battle-runtime.test-support.ts";
import { battleAreaId, discoverBattleActs, type CombatantId } from "./index.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  difficultyClass,
  movementFeet,
  NonNegativeInteger,
} from "@dnd/shared/types";
import {
  battleExecutionScopeOrdinal,
  battleId,
  battleStatBlockExecutionScopeRef,
  battleStatBlockProcedureExecutionRef,
} from "./identity.ts";
import {
  magicSuppressionEmanationEffectTemplateForTest,
  magicSuppressionEmanationMembershipForTest,
} from "./antimagic-field.test-support.ts";
import {
  besideSteedAndCaster,
  blinkingBesideSteedAndCaster,
  commanded,
  creature,
  isRiding,
  mountActed,
  mountActionAct,
  riderId,
  turnedToMist,
  withCondition,
  withCreature,
} from "./mounted-combat.test-support.ts";
import {
  beside,
  besideEnclosedSteed,
  bonusActionAct,
  bonusActionAnswer,
  bonusActionBegun,
  bonusActionTaken,
  ended,
  hpOf,
  isFrightened,
  riding,
  SPELLCASTING_FOE,
  withHitPoints,
  withLimitedSteed,
  withSlowedSteed,
  type SteedForm,
} from "./steed-bonus-actions.test-support.ts";
import { spellTargetId } from "./unit-profile-admission-catalog.test-support.ts";

const EVERY_FORM = Object.keys(FORMS) as readonly SteedForm[];
const commandNames = ({ session }: BattlePlay) =>
  discoverBattleActs(session).map(({ subject }) =>
    subject.tag === "runtimeCommand" ? subject.command : subject.tag,
  );

describe("a steed's Bonus Action", () => {
  // The steed "takes its turn immediately after yours".
  test.each(EVERY_FORM)(
    "of a %s steed is its own on foot, once until a Long Rest",
    (form) => {
      const casters = beside(form);
      expect(bonusActionAct(casters)).toBeUndefined();
      const steeds = ended(casters);
      expect(bonusActionAct(steeds)?.subject).toMatchObject({
        actorId: steedId,
      });
      const taken = bonusActionTaken(steeds);
      expect(bonusActionAct(taken)).toBeUndefined();
      const nextRound = ended(ended(ended(taken)));
      expect(bonusActionAct(nextRound)).toBeUndefined();
    },
  );

  test.each(EVERY_FORM)(
    "of a %s steed is its rider's to direct, beside its action",
    (form) => {
      const mounted = riding(form);
      expect(bonusActionAct(mounted)?.subject).toMatchObject({
        actorId: riderId,
        mountId: steedId,
      });
      const taken = bonusActionTaken(mounted);
      expect(bonusActionAct(taken)).toBeUndefined();
      expect(mountActionAct(taken, "dash")).toBeDefined();
      expect(bonusActionAct(mountActed(mounted, "dodge"))).toBeDefined();
      // Directed, the steed has nothing left at its own place.
      expect(bonusActionAct(ended(taken))).toBeUndefined();
    },
  );

  test("leaves the rider's own Bonus Action alone", () => {
    const taken = bonusActionTaken(riding("celestial"), { targetId: riderId });
    expect(taken.session.state.currentTurnResources.currentHasBonusAction).toBe(
      true,
    );
  });

  // spells.md, "Resilient Sphere": "Nothing ... can pass through the barrier, in
  // or out". Teleporting takes the steed out, which leaves nobody inside.
  test("reaches nobody else from a barrier, unless it teleports out", () => {
    const enclosedSteedsTurn = (form: SteedForm) =>
      ended(besideEnclosedSteed(form));
    const celestial = enclosedSteedsTurn("celestial");
    expect(
      askedHole(bonusActionBegun(celestial), "targetChoice"),
    ).toMatchObject({ choices: [steedId] });
    expect(bonusActionAct(enclosedSteedsTurn("fiend"))).toBeUndefined();

    const fey = enclosedSteedsTurn("fey");
    expect(creatureIsEnclosed(creature(fey, steedId))).toBe(true);
    const out = bonusActionTaken(fey);
    expect(creatureIsEnclosed(creature(out, steedId))).toBe(false);
    expect(creature(out, spellTargetId).concentration).toBeNull();
  });

  // spells.md, "Gaseous Form" forbids attacks and spells, and names no others.
  test("isn't lost to a steed in the form of a misty cloud", () => {
    const foesTurn = ended(ended(besideSteedAndCaster()));
    const misty = ended(ended(turnedToMist(foesTurn, steedId)));
    expect(bonusActionAct(misty)?.subject).toMatchObject({ actorId: steedId });
  });

  // spells.md, "Blink": "You can affect and be affected only by other creatures
  // on the Ethereal Plane".
  test("doesn't reach a caster that has vanished to the Ethereal Plane", () => {
    const casters = blinkingBesideSteedAndCaster();
    const targetsAsCasterTurnEnds = (vanishes: boolean) =>
      askedHole(
        bonusActionBegun(commanded(casters, "endTurn", { vanishes })),
        "targetChoice",
      ).choices;
    expect(targetsAsCasterTurnEnds(false)).toContain(riderId);
    expect(targetsAsCasterTurnEnds(true)).not.toContain(riderId);
  });

  test("isn't there for an Incapacitated steed", () => {
    expect(
      bonusActionAct(withCondition(riding("fey"), steedId, "incapacitated")),
    ).toBeUndefined();
    expect(
      bonusActionAct(
        withCondition(ended(beside("fey")), steedId, "incapacitated"),
      ),
    ).toBeUndefined();
  });

  test.each([
    ["noActionOrBonusAction", false, false],
    ["moveActionOrBonusAction", true, false],
  ] as const)(
    "of a directed steed under %s",
    (restriction, atFirst, afterItsAction) => {
      const bound = withLimitedSteed(riding("fey"), restriction);
      expect(bonusActionAct(bound) !== undefined).toBe(atFirst);
      expect(mountActionAct(bound, "dodge") !== undefined).toBe(atFirst);
      if (!atFirst) return;
      expect(bonusActionAct(mountActed(bound, "dodge")) !== undefined).toBe(
        afterItsAction,
      );
      expect(mountActionAct(bonusActionTaken(bound), "dodge")).toBeUndefined();
      expect(
        bonusActionAct(commanded(bound, "moveMount", { feet: 5 })),
      ).toBeUndefined();
    },
  );

  // spells.md, "Slow": "on its turns, it can take either an action or a Bonus
  // Action, not both."
  test("or an action, not both, for a directed steed that is Slowed", () => {
    const slowed = withSlowedSteed(riding("fey", SPELLCASTING_FOE));
    expect(bonusActionAct(slowed)).toBeDefined();
    expect(mountActionAct(slowed, "dodge")).toBeDefined();
    expect(bonusActionAct(mountActed(slowed, "dodge"))).toBeUndefined();
    expect(mountActionAct(bonusActionTaken(slowed), "dodge")).toBeUndefined();
  });
});

describe("Healing Touch", () => {
  // "One creature within 5 feet of the steed regains a number of Hit Points
  // equal to 2d8 plus the spell's level."
  test.each([
    [2, 9],
    [4, 11],
  ])("of a level %i casting restores 2d8 plus the level", (slot, restored) => {
    const play = withHitPoints(riding("celestial", {}, slot), riderId, 50);
    const healed = bonusActionTaken(play, { targetId: riderId, dice: [3, 4] });
    expect(hpOf(healed, riderId)).toBe(50 + restored);
  });

  test("offers every creature that isn't dead, the steed included", () => {
    const asked = bonusActionBegun(riding("celestial"));
    expect(askedHole(asked, "targetChoice")).toMatchObject({
      choices: [riderId, spellTargetId, steedId],
      targetSpatialFactRequest: {
        kind: "unitFeatureTargetWithinRange",
        actorId: steedId,
        rangeFeet: 5,
      },
    });
    const wounded = withHitPoints(riding("celestial"), steedId, 1);
    const healed = bonusActionTaken(wounded, { targetId: steedId });
    expect(hpOf(healed, steedId)).toBe(10);
  });

  test("restores no more than the target's maximum", () => {
    const healed = bonusActionTaken(
      withHitPoints(riding("celestial"), riderId, 98),
      {
        targetId: riderId,
      },
    );
    expect(hpOf(healed, riderId)).toBe(100);
  });

  test("works where the steed can't see its target", () => {
    const blinded = withCondition(riding("celestial"), steedId, "blinded");
    const healed = bonusActionTaken(withHitPoints(blinded, riderId, 50), {
      targetId: riderId,
    });
    expect(hpOf(healed, riderId)).toBe(59);
  });

  // It is no spell, so the steed shares nothing (ASSUMPTIONS.md A214).
  test("of the rider restores nothing to the steed", () => {
    const wounded = withHitPoints(
      withHitPoints(riding("celestial"), riderId, 50),
      steedId,
      5,
    );
    const healed = bonusActionTaken(wounded, { targetId: riderId });
    expect(hpOf(healed, steedId)).toBe(5);
  });

  test("refuses each wrong answer, and then takes the right ones", () => {
    const asked = bonusActionBegun(
      withHitPoints(riding("celestial"), riderId, 50),
    );
    const hole = askedHole(asked, "targetChoice");
    const right = bonusActionAnswer(hole, { targetId: riderId });
    for (const wrong of [
      // Nobody said that the rider is within 5 feet.
      { ...right, spatialFacts: [] },
      // The fact is about another creature.
      { ...right, value: spellTargetId },
      { ...right, value: "nobody" as CombatantId },
    ])
      expect(tryAnswer(asked, wrong as typeof right).tag).toBe("refused");
    const rolling = answered(asked, right);
    const roll = onlyHole(rolling);
    for (const dice of [[3], [3, 4, 5], [9, 1]])
      expect(tryAnswer(rolling, bonusActionAnswer(roll, { dice })).tag).toBe(
        "refused",
      );
    expect(hpOf(answered(rolling, bonusActionAnswer(roll)), riderId)).toBe(59);
  });
});

describe("Fell Glare", () => {
  test("is a Wisdom save against the caster's spell save DC", () => {
    const hole = askedHole(
      bonusActionBegun(riding("fiend")),
      "savingThrowOutcome",
    );
    expect(hole).toMatchObject({
      ability: "wis",
      dc: { kind: "fixed", dc: 13 },
      targetIds: [riderId, spellTargetId],
      targetSpatialFactRequest: {
        kind: "unitFeatureVisibleTargetWithinRange",
        actorId: steedId,
        rangeFeet: 60,
      },
    });
  });

  // "until the end of your next turn": the caster's, not the steed's.
  test("frightens until the end of the caster's next turn", () => {
    const glared = bonusActionTaken(riding("fiend"));
    expect(isFrightened(glared, spellTargetId)).toBe(true);
    const castersNext = ended(ended(ended(glared)));
    expect(isFrightened(castersNext, spellTargetId)).toBe(true);
    expect(isFrightened(ended(castersNext), spellTargetId)).toBe(false);
  });

  test("on the steed's own turn lasts to the end of the same turn", () => {
    const glared = bonusActionTaken(ended(beside("fiend")));
    expect(isFrightened(glared, spellTargetId)).toBe(true);
    const castersNext = ended(ended(glared));
    expect(isFrightened(castersNext, spellTargetId)).toBe(true);
    expect(isFrightened(ended(castersNext), spellTargetId)).toBe(false);
  });

  test("frightens no longer once the steed is gone", () => {
    const glared = bonusActionTaken(riding("fiend"));
    expect(isFrightened(glared, spellTargetId)).toBe(true);
    const { session } = glared;
    const steedless = openedPlay(
      battleRuntimeSessionWithState(
        session,
        Result.getOrThrow(
          removeCombatantsFromBattle({
            state: session.state,
            combatantIds: [steedId],
          }),
        ),
      ),
    );
    expect(isFrightened(steedless, spellTargetId)).toBe(false);
  });

  test("does nothing to a creature that saves, and is spent", () => {
    const glared = bonusActionTaken(riding("fiend"), { succeeded: true });
    expect(isFrightened(glared, spellTargetId)).toBe(false);
    expect(bonusActionAct(glared)).toBeUndefined();
  });

  test("needs a creature that the steed can see", () => {
    expect(
      bonusActionAct(withCondition(riding("fiend"), steedId, "blinded")),
    ).toBeUndefined();
    const hidden = withCondition(riding("fiend"), spellTargetId, "invisible");
    expect(
      askedHole(bonusActionBegun(hidden), "savingThrowOutcome"),
    ).toMatchObject({ targetIds: [riderId] });
  });

  test("refuses each wrong answer, and then takes the right one", () => {
    const asked = bonusActionBegun(riding("fiend"));
    const hole = askedHole(asked, "savingThrowOutcome");
    const right = bonusActionAnswer(hole);
    if (right.kind !== "savingThrowOutcome") throw new Error("Unexpected.");
    const twoTargets = savingThrowOutcomeFill(hole, [
      { targetId: spellTargetId, succeeded: false },
      { targetId: riderId, succeeded: false },
    ]);
    for (const wrong of [
      // Nobody said that the foe is within 60 feet.
      { ...right, spatialFacts: [] },
      bonusActionAnswer(hole, { targetId: steedId }),
      { ...right, value: twoTargets.value },
    ])
      expect(tryAnswer(asked, wrong).tag).toBe("refused");
    expect(isFrightened(answered(asked, right), spellTargetId)).toBe(true);
  });
});

describe("Fey Step", () => {
  // The transaction in which the steed's Bonus Action takes this destination.
  const settledStep = (play: BattlePlay) => {
    const asked = bonusActionBegun(play);
    if (asked.pending === null) throw new Error("Expected a question.");
    const { transaction, subject } = asked.pending;
    return submitToBattle(asked.session, transaction, {
      kind: "ordinarySubject",
      subject,
      fills: [bonusActionAnswer(onlyHole(asked))],
    });
  };

  // "The steed teleports, along with its rider, to an unoccupied space of your
  // choice up to 60 feet away from itself."
  test("takes the rider along, who stays on without a saving throw", () => {
    const result = settledStep(riding("fey"));
    expect(result).toMatchObject({
      tag: "settled",
      resolution: {
        teleports: [
          {
            kind: "selfTeleport",
            actorId: steedId,
            riderId,
            destination: { kind: "unoccupiedDestination", distanceFeet: 60 },
            spendsMovement: false,
            provokesOpportunityAttacks: false,
          },
        ],
      },
    });
    const stepped = bonusActionTaken(riding("fey"));
    expect(isRiding(stepped)).toBe(true);
    expect(commandNames(stepped)).toContain("moveMount");
  });

  test("on foot takes nobody along", () => {
    const result = settledStep(ended(beside("fey")));
    if (result.tag !== "settled") throw new Error("Expected a settled act.");
    const { teleports } = result.resolution;
    expect(teleports).toMatchObject([{ actorId: steedId }]);
    expect(teleports?.[0]).not.toHaveProperty("riderId");
  });

  test("needs no destination that the steed can see", () => {
    const blinded = withCondition(riding("fey"), steedId, "blinded");
    expect(bonusActionAct(bonusActionTaken(blinded))).toBeUndefined();
  });

  test("refuses another space, and then takes the right one", () => {
    const asked = bonusActionBegun(riding("fey"));
    const hole = askedHole(asked, "teleportDestination");
    for (const feet of [0, 61])
      expect(tryAnswer(asked, bonusActionAnswer(hole, { feet })).tag).toBe(
        "refused",
      );
    const right = bonusActionAnswer(hole);
    if (right.kind !== "teleportDestination") throw new Error("Unexpected.");
    const { value } = right;
    const kind = "unoccupiedVisibleDestination" as const;
    for (const wrong of [
      { ...value, kind },
      { ...value, actorId: riderId },
    ])
      expect(tryAnswer(asked, { ...right, value: wrong }).tag).toBe("refused");
    expect(isRiding(answered(asked, right))).toBe(true);
  });

  // spells.md, "Antimagic Field": "teleportation" doesn't work there.
  test.each([
    ["steed", steedId],
    ["rider", riderId],
  ])("isn't there while the %s is in an Antimagic Field", (_who, inside) => {
    const suppressed = withCreature(riding("fey"), spellTargetId, (foe) => ({
      ...foe,
      activeEffects: [
        ...foe.activeEffects,
        {
          ...magicSuppressionEmanationEffectTemplateForTest({
            areaId: battleAreaId("steed-antimagic"),
            aura: magicSuppressionEmanationMembershipForTest({
              sourceCombatantId: spellTargetId,
              originIncluded: true,
              nonOriginCombatantIds: [inside],
            }),
          }),
          effectRef: battleEffectExecutionRefForTest("steed-antimagic"),
        },
      ],
    }));
    expect(bonusActionAct(suppressed)).toBeUndefined();
  });

  const monsterAttackRef = battleStatBlockProcedureExecutionRef(
    battleStatBlockExecutionScopeRef(
      battleId("steed-grapple"),
      spellTargetId,
      battleExecutionScopeOrdinal(0),
    ),
    NonNegativeInteger(0),
  );
  test("isn't there while a grapple keeps the steed or its rider from teleporting", () => {
    for (const targetId of [steedId, riderId]) {
      const { session } = riding("fey");
      const held = openedPlay(
        battleRuntimeSessionWithState(session, {
          ...session.state,
          grapples: [
            {
              grapplerId: spellTargetId,
              targetId,
              escapeDc: difficultyClass(20),
              reachFeet: movementFeet(15),
              attackProcedureRef: monsterAttackRef,
              preventsTeleportation: true,
            },
          ],
        }),
      );
      expect(bonusActionAct(held)).toBeUndefined();
    }
  });
});
