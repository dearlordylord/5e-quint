// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L3-PLANT-GROWTH plant_growth
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-movement-cost-area
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.MOVEMENT_COST_AREA
import { PositiveInteger } from "@dnd/shared/types";
import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellModalActivationModePath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { SpellMechanics } from "@dnd/surface/surface/types";
import { describe, expect, test } from "vitest";
import {
  askedHole,
  begun,
  cancelled,
  commandAct,
  playedThrough,
  tryAnswer,
  turnEnded,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { discoverBattleActs } from "./battle-act-composition.ts";
import { battleSnapshotProjection } from "./battle-execution-composition.ts";
import { applyBattleHitPointDamage } from "./battle-reducer/damage-apply.ts";
import { zeroHpLifecycleIsTerminal } from "./battle-reducer/creature-state-leaves.ts";
import { movementCostAreaProfile } from "./battle-reducer/spell-procedure-profiles/movement-cost-area.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  assertBattleSnapshotCodecRoundTripForTest,
  expendedSlotsForSpellLevel,
} from "./battle-runtime.test-support.ts";
import { freedomOfMovementUnitId } from "./freedom-of-movement.test-support.ts";
import {
  asksToMove,
  brambleId,
  feetSpent,
  overgrows,
  PLANT_GROWTH_SLOTS,
  overgrownArea,
  plantGrowthAct,
  plantGrowthBattle,
  plantGrowthUnitId,
  thicketId,
  walkFill,
  walks,
  type Walk,
} from "./movement-cost-area.test-support.ts";
import { projectSpellDefinitionRuleFacts } from "./procedure-admission/spell-definition-rule-facts.ts";
import { jumpUnitId } from "./unit-profile-admission-catalog.test-support.ts";
import {
  bonusSpellAct,
  jumpSpellTargetListFill,
  knownWillingSpellTargetFill,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  movementFeet,
  requireCombatant,
  requireHole,
  spellCasterId,
  spellHoleInvocation,
  spellRecord,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

type ModalMechanics = Extract<
  SpellMechanics,
  { readonly family: "modal_activation" }
>;
type Modes = ModalMechanics["mode"]["options"];

function plantGrowth(): ModalMechanics {
  const { mechanics } = spellRecord(plantGrowthUnitId);
  if (mechanics.family !== "modal_activation")
    throw new Error("Expected Plant Growth to have casting modes.");
  return mechanics;
}

const inspect = (mechanics: SpellMechanics) =>
  movementCostAreaProfile.admitMechanics({
    mechanics,
    spellDefinitionRuleFacts: projectSpellDefinitionRuleFacts(mechanics),
  });

function issues(changes: Partial<ModalMechanics>) {
  const inspection = inspect({ ...plantGrowth(), ...changes });
  if (inspection.tag !== "unsupported")
    throw new Error(`Expected unsupported mechanics, got ${inspection.tag}.`);
  return inspection.issues.map(({ failedFact, mechanicsPath }) => [
    failedFact,
    mechanicsPath,
  ]);
}

const OVERGROWTH = spellModalActivationModePath(PositiveInteger(1));
const ENRICHMENT = spellModalActivationModePath(PositiveInteger(2));

describe("movement cost area admission", () => {
  test("owns the mode cast as an action, and not the one that takes hours", () => {
    const inspection = inspect(plantGrowth());
    if (inspection.tag !== "supported")
      throw new Error(`Expected supported mechanics, got ${inspection.tag}.`);
    const { consumed, unowned } = inspection.admitted.evidence;
    expect(consumed).toContainEqual(OVERGROWTH);
    expect(unowned).toEqual([ENRICHMENT]);
  });

  test("reports each changed fact at its path", () => {
    const { mode } = plantGrowth();
    const [overgrowth, enrichment] = mode.options;
    if (enrichment === undefined) throw new Error("Expected both modes.");
    const withModes = (options: Modes) =>
      issues({ mode: { ...mode, options } });
    expect(issues({ range: { kind: "self" } })).toEqual([
      ["range", spellMechanicsHeaderPath("range")],
    ]);
    expect(
      issues({
        duration: { kind: "timed", value: { unit: "minute", amount: 1 } },
      }),
    ).toEqual([["duration", spellDurationValuePath()]]);
    const { excludedAreas: _excluded, ...wholeSphere } =
      overgrowth.attachment.kind === "area"
        ? overgrowth.attachment
        : { ...overgrowth.attachment, excludedAreas: undefined };
    expect(
      withModes([{ ...overgrowth, attachment: wholeSphere }, enrichment]),
    ).toEqual([["area", OVERGROWTH]]);
    expect(
      withModes([
        {
          ...overgrowth,
          effects: [...overgrowth.effects, ...enrichment.effects],
        },
        enrichment,
      ]),
    ).toEqual([["effects", OVERGROWTH]]);
    expect(
      withModes([
        overgrowth,
        { ...enrichment, castingTime: { kind: "action" } },
      ]),
    ).toEqual([["otherMode", ENRICHMENT]]);
  });

  test("admits a record without a slower mode", () => {
    const { mode } = plantGrowth();
    expect(
      inspect({
        ...plantGrowth(),
        mode: { ...mode, options: [mode.options[0]] },
      }),
    ).toMatchObject({
      tag: "supported",
      admitted: { evidence: { unowned: [] } },
    });
  });

  test("leaves other spells and modes alone", () => {
    const { mode } = plantGrowth();
    const enrichment = mode.options[1];
    if (enrichment === undefined) throw new Error("Expected both modes.");
    for (const mechanics of [
      spellRecord("gust_of_wind").mechanics,
      { ...plantGrowth(), mode: { ...mode, options: [enrichment] as const } },
    ])
      expect(inspect(mechanics)).toEqual({ tag: "notRepresented" });
  });
});

/** The other creature's turn, once the caster has overgrown the thicket. */
const intoThicket = (play: BattlePlay = plantGrowthBattle()): BattlePlay =>
  turnEnded(overgrows(play));

const areas = ({ session }: BattlePlay) => session.state.movementCostAreas;

describe("casting Plant Growth", () => {
  test("asks for a 100-foot-radius Sphere within 150 feet, less what the caster excludes", () => {
    const play = plantGrowthBattle();
    const act = plantGrowthAct(play);
    const asked = askedHole(begun(play, act), "spellAreaChoice");
    expect(asked).toMatchObject({
      casterMayExcludeAreas: true,
      area: { kind: "pointOriginSphere", radiusFeet: movementFeet(100) },
    });
    expect(spellHoleInvocation(play.session, act.initialHoles)).toMatchObject({
      procedure: "movementCostArea",
      rangeFeet: movementFeet(150),
      feetPerFoot: 4,
    });
  });

  test("takes the Magic action and a slot, and no Concentration", () => {
    const play = overgrows(plantGrowthBattle(), thicketId, 4);
    const { state } = play.session;
    expect(areas(play)).toEqual([{ areaId: thicketId, feetPerFoot: 4 }]);
    expect(expendedSlotsForSpellLevel(state, spellCasterId, 4)).toBe(1);
    expect(expendedSlotsForSpellLevel(state, spellCasterId, 3)).toBe(0);
    expect(requireCombatant(state, spellCasterId)).toMatchObject({
      concentration: null,
      activeEffects: [],
    });
    expect(() => plantGrowthAct(play)).toThrow();
    const { snapshot } = battleSnapshotProjection(state);
    expect(snapshot.movementCostAreas).toEqual(areas(play));
    assertBattleSnapshotCodecRoundTripForTest(snapshot);
  });

  test("can't be Readied, unlike a spell with an attack roll", () => {
    const { session } = plantGrowthBattle(["guiding_bolt"]);
    const spellActs = (tag: "cast" | "ready") =>
      discoverBattleActs(session).flatMap(({ subject }) =>
        subject.tag === "actionSpell" && subject.mode.tag === tag
          ? [subject.procedureRef]
          : [],
      );
    const bolts = PLANT_GROWTH_SLOTS.map(
      ({ spellLevel: slotLevel }) =>
        spellAct({ session, spellId: "guiding_bolt", slotLevel }).subject
          .procedureRef,
    );
    expect(spellActs("cast")).toHaveLength(4);
    expect(new Set(spellActs("ready"))).toEqual(new Set(bolts));
  });

  test("refuses another kind of area, and a name that is taken", () => {
    const again = turnEnded(intoThicket());
    const asking = begun(again, plantGrowthAct(again));
    const hole = askedHole(asking, "spellAreaChoice");
    expect(
      tryAnswer(asking, {
        kind: "spellAreaChoice",
        holeId: hole.holeId,
        value: { kind: "soundlessArea", areaId: brambleId, insideIds: [] },
      }),
    ).toMatchObject({
      tag: "refused",
      message:
        "The spell's area is a movementCostArea with its areaId: the Sphere, without the areas the caster excludes.",
    });
    expect(tryAnswer(asking, overgrownArea(hole))).toMatchObject({
      tag: "refused",
      message: "A movement cost area must have a name no other one has.",
    });
    expect(areas(cancelled(asking))).toHaveLength(1);
    expect(tryAnswer(asking, overgrownArea(hole, brambleId)).tag).toBe(
      "accepted",
    );
  });
});

describe("moving through overgrown plants", () => {
  test("isn't asked about before they grow", () => {
    expect(
      askedHole(asksToMove(plantGrowthBattle()), "movement").factRequests,
    ).toEqual([]);
  });

  test("costs 4 feet for each foot inside them", () => {
    const play = intoThicket();
    expect(askedHole(asksToMove(play), "movement").factRequests).toEqual([
      { kind: "movementCostArea", areas: areas(play) },
    ]);
    expect(
      feetSpent(
        walks(play, {
          path: [{ distanceFeet: 5 }],
          inside: [[thicketId, 5]],
        }),
      ),
    ).toBe(20);
  });

  test("costs nothing extra outside them", () => {
    const play = intoThicket();
    expect(feetSpent(walks(play, { path: [{ distanceFeet: 15 }] }))).toBe(15);
    expect(
      feetSpent(
        walks(play, { path: [{ distanceFeet: 15 }], inside: [[thicketId, 5]] }),
      ),
    ).toBe(30);
  });

  test("adds the extra feet of Difficult Terrain and of crawling", () => {
    // Rules Glossary "Difficult Terrain": 1 extra foot. 5 x 4 + 5.
    expect(
      feetSpent(
        walks(intoThicket(), {
          path: [{ distanceFeet: 5, difficultTerrain: "tableTerrain" }],
          inside: [[thicketId, 5]],
        }),
      ),
    ).toBe(25);
    expect(
      feetSpent(
        walks(intoThicket(), {
          path: [{ distanceFeet: 5, activity: "crawling" }],
          inside: [[thicketId, 5]],
        }),
      ),
    ).toBe(25);
  });

  test("counts the feet in each of two areas", () => {
    const both = turnEnded(overgrows(intoThicket(), brambleId));
    expect(
      feetSpent(
        walks(both, {
          path: [{ distanceFeet: 7 }],
          inside: [
            [thicketId, 4],
            [brambleId, 2],
          ],
        }),
      ),
    ).toBe(25);
  });

  test("costs as much under Freedom of Movement, since it isn't Difficult Terrain", () => {
    const play = plantGrowthBattle([freedomOfMovementUnitId]);
    const act = spellAct({
      session: play.session,
      spellId: freedomOfMovementUnitId,
      slotLevel: 4,
    });
    const free = playedThrough(play, act, (hole) => {
      if (hole.kind !== "targetChoice")
        throw new Error(`Unexpected question: ${hole.kind}.`);
      return knownWillingSpellTargetFill(
        hole,
        freedomOfMovementUnitId,
        spellCasterId,
        spellCasterId,
      );
    });
    const overgrown = turnEnded(overgrows(turnEnded(free)));
    expect(
      feetSpent(
        walks(overgrown, {
          path: [{ distanceFeet: 5, difficultTerrain: "tableTerrain" }],
          inside: [[thicketId, 5]],
        }),
      ),
    ).toBe(20);
  });

  test("isn't asked about, or paid for, by a jump of the Jump spell", () => {
    const grown = plantGrowthBattle([jumpUnitId]);
    const jumper = turnEnded(turnEnded(overgrows(grown)));
    const jumping = playedThrough(
      jumper,
      bonusSpellAct({
        session: jumper.session,
        spellId: jumpUnitId,
        slotLevel: 3,
      }),
      (hole) => {
        if (hole.kind !== "spellTargetList")
          throw new Error(`Unexpected question: ${hole.kind}.`);
        return jumpSpellTargetListFill(hole, spellCasterId, jumpUnitId, [
          spellCasterId,
        ]);
      },
    );
    const jump = commandAct(jumping, "fixedCostMovementReplacement");
    if (jump === undefined) throw new Error("Expected to jump.");
    const asking = begun(jumping, jump);
    expect(
      askedHole(asking, "movement").factRequests.map(({ kind }) => kind),
    ).toEqual(["fixedCostMovementReplacement"]);
    expect(
      askedHole(asksToMove(jumping), "movement").factRequests.map(
        ({ kind }) => kind,
      ),
    ).toEqual(["movementCostArea"]);
  });

  const sameArea =
    "Each movementCostArea crossing names a different area from the movement question.";
  const wholeFeet =
    "A movementCostArea crossing's distanceFeet must be a positive integer.";
  test.each<readonly [string, NonNullable<Walk["inside"]>, string]>([
    ["an area that isn't there", [[brambleId, 5]], sameArea],
    [
      "one area twice",
      [
        [thicketId, 2],
        [thicketId, 2],
      ],
      sameArea,
    ],
    ["no feet", [[thicketId, 0]], wholeFeet],
    ["half a foot", [[thicketId, 0.5]], wholeFeet],
    [
      "more feet than the route has",
      [[thicketId, 6]],
      "The feet inside movementCostArea areas can't be more than the path's distance: a foot inside two areas counts in one.",
    ],
  ])("refuses %s", (_answer, inside, message) => {
    const asking = asksToMove(intoThicket());
    expect(
      tryAnswer(
        asking,
        walkFill(askedHole(asking, "movement"), {
          path: [{ distanceFeet: 5 }],
          inside,
        }),
      ),
    ).toMatchObject({ tag: "refused", message });
  });

  test("refuses a route that costs more than the Speed allows", () => {
    const asking = asksToMove(intoThicket());
    expect(
      tryAnswer(
        asking,
        walkFill(askedHole(asking, "movement"), {
          path: [{ distanceFeet: 10 }],
          inside: [[thicketId, 10]],
        }),
      ).tag,
    ).toBe("refused");
  });

  test("goes on when the caster is dead", () => {
    const { session } = intoThicket();
    const caster = requireCombatant(session.state, spellCasterId);
    const state = applyBattleHitPointDamage({
      saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
      state: session.state,
      target: caster,
      damageAmount: Number(caster.maxHp) * 2,
      damageTypes: ["slashing"],
      deathFailuresAtZeroHp: 1,
      damageSourceId: spellTargetId,
    });
    expect(
      zeroHpLifecycleIsTerminal(requireCombatant(state, spellCasterId)),
    ).toBe(true);
    expect(state.movementCostAreas).toEqual(session.state.movementCostAreas);
    const play = {
      session: battleRuntimeSessionForTest({ ...session, state }),
      pending: null,
    };
    expect(
      feetSpent(
        walks(play, { path: [{ distanceFeet: 5 }], inside: [[thicketId, 5]] }),
      ),
    ).toBe(20);
  });

  test("isn't a spell that Dispel Magic can end", () => {
    const play = intoThicket(plantGrowthBattle(["dispel_magic"]));
    const act = spellAct({
      session: play.session,
      spellId: "dispel_magic",
      slotLevel: 3,
    });
    expect(
      requireHole(act.initialHoles, "ongoingSpellTargetChoice").choices,
    ).toEqual(
      [spellCasterId, spellTargetId].map((targetId) => ({
        kind: "combatant",
        combatantId: targetId,
      })),
    );
  });
});
