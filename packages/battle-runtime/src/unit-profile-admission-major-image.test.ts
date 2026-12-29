// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L3-MAJOR-IMAGE major_image
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-illusory-image
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.ILLUSORY_IMAGE
// RAW: .references/srd-5.2.1/spells.md, "Major Image".
import {
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellOngoingAttachmentPath,
  spellOngoingAuthoredConditionalMechanicPath,
  spellOngoingInitialPhasePath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import { PositiveInteger } from "@dnd/shared/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { illusoryImages } from "./battle-reducer/illusory-image.ts";
import { resolveBattleConcentrationDamage } from "./battle-reducer/damage-apply.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import {
  ILLUSORY_IMAGE_FAILED_FACTS,
  illusoryImageProfile,
} from "./battle-reducer/spell-procedure-profiles/illusory-image.ts";
import { onlyHole, tryAnswer } from "./battle-play.test-support.ts";
import {
  assertBattleSnapshotCodecRoundTripForTest,
  expendedSlotsForSpellLevel,
} from "./battle-runtime.test-support.ts";
import { POINT_IN_PLAIN_VIEW } from "./call-lightning.test-support.ts";
import { battleAreaId } from "./identity.ts";
import {
  castImage,
  imageAreaId,
  imageBattle,
  imageFill,
  isStudy,
  majorImageSpellId,
  moveFill,
  ongoingMechanics,
  onlyImage,
  smallerImageSpell,
  startsImage,
  tryImage,
  tryMove,
} from "./illusory-image.test-support.ts";
import { BattleFillSchema, type BattleRuntimeSession } from "./index.ts";
import { projectSpellDefinitionRuleFacts } from "./procedure-admission/spell-definition-rule-facts.ts";
import { takes } from "./resilient-sphere.test-support.ts";
import { atNextTurnOf } from "./soundless-area.test-support.ts";
import {
  elapsedTimeTicks,
  maybeSpellAct,
  movementFeet,
  requireCombatant,
  spellCasterId,
  spellHoleInvocation,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

type OngoingMechanics = ReturnType<typeof ongoingMechanics>;
type Operation = OngoingMechanics["operations"][number];

function inspect(mechanics: OngoingMechanics) {
  return illusoryImageProfile.admitMechanics({
    mechanics,
    spellDefinitionRuleFacts: projectSpellDefinitionRuleFacts(mechanics),
  });
}

function issues(changes: Partial<OngoingMechanics>) {
  const inspection = inspect({
    ...ongoingMechanics(majorImageSpellId),
    ...changes,
  });
  if (inspection.tag !== "unsupported")
    throw new Error(`Expected unsupported mechanics, got ${inspection.tag}.`);
  return inspection.issues.map(({ failedFact, mechanicsPath }) => [
    failedFact,
    mechanicsPath,
  ]);
}

const effectPath = (index: number) =>
  spellOngoingOperationEffectPath(PositiveInteger(index));

describe("illusory image admission", () => {
  test("consumes every fact of the spell, and of another spell of its shape", () => {
    const { mechanics } = smallerImageSpell();
    if (mechanics.family !== "ongoing_effect")
      throw new Error("Expected an ongoing effect.");
    for (const supported of [ongoingMechanics(majorImageSpellId), mechanics])
      expect(inspect(supported)).toMatchObject({
        tag: "supported",
        admitted: { evidence: { unowned: [] } },
      });
  });

  test("reports each changed fact at its path", () => {
    const base = ongoingMechanics(majorImageSpellId);
    const { attachment, authoredConditionalMechanics, initialPhase } =
      ongoingMechanics("phantasmal_force");
    const [image, move, study, touch] = base.operations;
    const [fog] = ongoingMechanics("fog_cloud").operations;
    if (
      authoredConditionalMechanics === undefined ||
      initialPhase === undefined ||
      image === undefined ||
      move === undefined ||
      study?.effect.kind !== "ability_check_gate" ||
      touch === undefined ||
      fog === undefined
    )
      throw new Error("Expected the spells' facts.");
    const headers = issues({
      castingTime: { kind: "bonus_action" },
      range: { kind: "self" },
      duration: { kind: "instantaneous" },
      attachment,
      initialPhase,
      authoredConditionalMechanics,
    });
    expect(headers).toEqual([
      ["castingTime", spellMechanicsHeaderPath("castingTime")],
      ["range", spellMechanicsHeaderPath("range")],
      ["duration", spellDurationValuePath()],
      ["area", spellOngoingAttachmentPath()],
      ["initialPhase", spellOngoingInitialPhasePath()],
      [
        "authoredConditionalMechanics",
        spellOngoingAuthoredConditionalMechanicPath(PositiveInteger(1)),
      ],
    ]);
    const { predicate: _predicate, ...moveFromAnywhere } = move;
    const operations = issues({
      operations: [
        { ...image, effect: fog.effect },
        moveFromAnywhere as Operation,
        {
          ...study,
          effect: { ...study.effect, dc: { kind: "fixed", dc: 15 } },
        } as Operation,
        { ...touch, predicate: move.predicate } as Operation,
        fog,
      ],
    });
    expect(operations).toEqual([
      ["image", effectPath(1)],
      ["move", effectPath(2)],
      ["disbeliefCheck", effectPath(3)],
      ["physicalInteraction", effectPath(4)],
      ["operationCount", spellOngoingOperationPath(PositiveInteger(5))],
    ]);
    expect(
      new Set([...headers, ...operations].map(([failedFact]) => failedFact)),
    ).toEqual(new Set(ILLUSORY_IMAGE_FAILED_FACTS));
  });

  test("leaves other spells alone, a phantasm in one mind among them", () => {
    for (const spellId of ["fog_cloud", "phantasmal_force", "silence"])
      expect(inspect(ongoingMechanics(spellId))).toEqual({
        tag: "notRepresented",
      });
  });
});

describe("casting an illusory image", () => {
  test("asks for a spot within 120 feet that the caster sees, for a 20-foot Cube", () => {
    const session = imageBattle();
    const hole = onlyHole(startsImage(session));
    expect(hole).toMatchObject({
      kind: "spellAreaChoice",
      requiresCasterSight: true,
    });
    expect("area" in hole && hole.area).toStrictEqual({
      kind: "visibleSpotCube",
      sideFeet: movementFeet(20),
      rangeFeet: movementFeet(120),
    });
    expect(spellHoleInvocation(session, [hole])).toMatchObject({
      procedure: "illusoryImage",
      rangeFeet: movementFeet(120),
    });
  });

  // "Concentration, up to 10 minutes"; "The spell lasts until dispelled, without
  // requiring Concentration, if cast with a level 4+ spell slot."
  test.each([
    { slotLevel: 3, concentrates: true },
    { slotLevel: 4, concentrates: false },
    { slotLevel: 5, concentrates: false },
  ] as const)(
    "from a level $slotLevel slot needs Concentration: $concentrates",
    ({ slotLevel, concentrates }) => {
      const { state } = castImage(imageBattle(), { slotLevel });
      const image = onlyImage(state);
      expect(image).toEqual({
        kind: "illusoryImage",
        effectRef: expect.any(String),
        sourceProcedureRef: expect.any(String),
        sourceCombatantId: spellCasterId,
        sourceSpellLevel: slotLevel,
        areaId: imageAreaId,
        disbeliefCheck: { ability: "int", skill: "investigation" },
        rangeFeet: movementFeet(120),
        discernedByIds: [],
        expiresAt: concentrates
          ? {
              kind: "concentration",
              combatantId: spellCasterId,
              durationTicks: elapsedTimeTicks(100),
            }
          : { kind: "untilDispelled" },
      });
      expect(requireCombatant(state, spellCasterId).concentration).toEqual(
        concentrates
          ? {
              sourceProcedureRef: image.sourceProcedureRef,
              effectKind: "spellEffect",
            }
          : null,
      );
      expect(state.currentTurnResources.actionResources).toEqual([]);
      expect(expendedSlotsForSpellLevel(state, spellCasterId, slotLevel)).toBe(
        1,
      );
      const snapshot = snapshotBattle(state);
      expect(snapshot.illusoryImages).toEqual([
        {
          sourceCombatantId: spellCasterId,
          effectRef: image.effectRef,
          areaId: imageAreaId,
          discernedByIds: [],
        },
      ]);
      assertBattleSnapshotCodecRoundTripForTest(snapshot);
    },
  );

  test("can't harm a creature: every other one is as it was", () => {
    const session = imageBattle();
    const { state } = castImage(session);
    expect(requireCombatant(state, spellTargetId)).toEqual(
      requireCombatant(session.state, spellTargetId),
    );
  });

  test("isn't offered without a level 3 slot", () => {
    expect(
      maybeSpellAct({
        session: imageBattle([], {
          spellSlots: [{ spellLevel: 2, count: 2 }],
        }),
        spellId: majorImageSpellId,
      }),
    ).toBeUndefined();
  });

  test.each([
    { distanceFeet: 120, accepted: true },
    { distanceFeet: 121, accepted: false },
  ])(
    "takes a spot $distanceFeet feet away: $accepted",
    ({ distanceFeet, accepted }) => {
      expect(
        tryImage(startsImage(imageBattle()), {
          casterSightFacts: {
            ...POINT_IN_PLAIN_VIEW,
            distanceFeet: movementFeet(distanceFeet),
          },
        }),
      ).toMatchObject(
        accepted
          ? { tag: "accepted" }
          : {
              tag: "refused",
              reason: "invalidFill",
              message:
                "The spot the image appears at must be within 120 feet of the caster.",
            },
      );
    },
  );

  test.each([
    [
      "a spot the caster can't see",
      { ...POINT_IN_PLAIN_VIEW, hasSightLine: false },
      "The caster must see the spot the image appears at.",
    ],
    [
      "a spot behind Total Cover",
      { ...POINT_IN_PLAIN_VIEW, cover: "total" },
      "The spot the image appears at can't be behind Total Cover.",
    ],
  ] as const)("refuses %s", (_name, casterSightFacts, message) => {
    const session = imageBattle();
    const refused = tryImage(startsImage(session), { casterSightFacts });
    expect(refused).toMatchObject({ tag: "refused", message });
    expect(
      expendedSlotsForSpellLevel(refused.play.session.state, spellCasterId, 3),
    ).toBe(0);
  });

  test("refuses an area of another kind", () => {
    const play = startsImage(imageBattle());
    expect(
      tryAnswer(play, {
        kind: "spellAreaChoice",
        holeId: onlyHole(play).holeId,
        value: { kind: "unanchoredPointOriginSphereArea", areaId: imageAreaId },
      }),
    ).toMatchObject({
      tag: "refused",
      message: expect.stringContaining("The spell's area is an illusoryImage"),
    });
  });

  test("images that need no Concentration stand side by side, each with its own name", () => {
    const standing = () =>
      atNextTurnOf(castImage(imageBattle(), { slotLevel: 4 }), spellCasterId);
    expect(tryImage(startsImage(standing(), 4))).toMatchObject({
      tag: "refused",
      message: "An image must have a name no other one has.",
    });
    const areaId = battleAreaId("second-image");
    const { state } = castImage(standing(), { slotLevel: 4, areaId });
    expect(illusoryImages(state).map((image) => image.areaId)).toEqual([
      imageAreaId,
      areaId,
    ]);
  });

  test("a second Concentration ends the first image", () => {
    const first = atNextTurnOf(castImage(imageBattle()), spellCasterId);
    const areaId = battleAreaId("second-image");
    expect(onlyImage(castImage(first, { areaId }).state).areaId).toBe(areaId);
  });

  test.each([
    { slotLevel: 3, left: 0 },
    { slotLevel: 4, left: 1 },
  ] as const)(
    "from a level $slotLevel slot, a broken Concentration leaves $left images",
    ({ slotLevel, left }) => {
      const { state } = castImage(imageBattle(), { slotLevel });
      expect(
        illusoryImages(
          resolveBattleConcentrationDamage({
            state,
            combatantId: spellCasterId,
            damageAmount: 1,
            savingThrowSucceeded: false,
          }),
        ),
      ).toHaveLength(left);
    },
  );

  test("lasts 10 minutes from a level 3 slot, and longer from a level 4 slot", () => {
    const rounds = (cast: BattleRuntimeSession, count: number) =>
      Array.from({ length: count }).reduce<BattleRuntimeSession>(
        (battle) => atNextTurnOf(battle, spellCasterId),
        cast,
      );
    const minutes = castImage(imageBattle());
    expect(illusoryImages(rounds(minutes, 99).state)).toHaveLength(1);
    expect(illusoryImages(rounds(minutes, 100).state)).toEqual([]);
    const lasting = castImage(imageBattle(), { slotLevel: 4 });
    expect(illusoryImages(rounds(lasting, 100).state)).toHaveLength(1);
  });

  test("the fills round-trip", () => {
    const play = startsImage(imageBattle());
    const later = atNextTurnOf(castImage(imageBattle()), spellCasterId);
    const move = takes(later, (subject) =>
      "command" in subject ? subject.command === "moveIllusoryImage" : false,
    );
    for (const fill of [imageFill(onlyHole(play)), moveFill(onlyHole(move))]) {
      const encoded = Schema.encodeSync(BattleFillSchema)(fill);
      expect(Schema.decodeUnknownSync(BattleFillSchema)(encoded)).toEqual(fill);
    }
  });
});

describe("another spell of the same shape", () => {
  const small = smallerImageSpell();
  const session = imageBattle([small]);

  test("runs by its own record: range, size, duration and check", () => {
    expect(
      onlyHole(startsImage(imageBattle([small]), 4, small.id)),
    ).toMatchObject({
      area: { sideFeet: 5, rangeFeet: 30 },
    });
    expect(
      tryImage(startsImage(imageBattle([small]), 3, small.id), {
        casterSightFacts: {
          ...POINT_IN_PLAIN_VIEW,
          distanceFeet: movementFeet(31),
        },
      }),
    ).toMatchObject({ tag: "refused" });
    const cast = castImage(session, { spellId: small.id, slotLevel: 4 });
    expect(onlyImage(cast.state).expiresAt).toMatchObject({
      kind: "concentration",
      durationTicks: elapsedTimeTicks(10),
    });
    const fromLevel5 = castImage(imageBattle([small]), {
      spellId: small.id,
      slotLevel: 5,
    });
    expect(onlyImage(fromLevel5.state).expiresAt).toEqual({
      kind: "duration",
      durationTicks: elapsedTimeTicks(600),
    });
    expect(
      tryMove(atNextTurnOf(cast, spellCasterId), {
        newSpotDistanceFeet: movementFeet(31),
      }),
    ).toMatchObject({ tag: "refused" });
    expect(
      onlyHole(takes(atNextTurnOf(cast, spellTargetId), isStudy)),
    ).toMatchObject({ ability: "wis", skill: "insight" });
  });
});
