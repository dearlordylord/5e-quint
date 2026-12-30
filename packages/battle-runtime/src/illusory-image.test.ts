// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-illusory-image
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.ILLUSORY_IMAGE
// What happens to an image after its casting: its caster moves it, and other
// creatures see through it.
// RAW: .references/srd-5.2.1/spells.md, "Major Image".
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { statBlockId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import { removeCombatantsFromBattle } from "./battle-reducer/combatant-removal.ts";
import {
  answered,
  askedHole,
  begun,
  onlyHole,
  openedPlay,
  submitToBattle,
  tryAnswer,
} from "./battle-play.test-support.ts";
import {
  abilityCheckFill,
  assertBattleSnapshotCodecRoundTripForTest,
  battleEffectExecutionRefForTest,
  battleId,
  statBlockCatalog,
  statBlockCreatureInit,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { snapshotBattle } from "./battle-reducer/battle-snapshot.ts";
import { illusoryImages } from "./battle-reducer/illusory-image.ts";
import { battleAreaId, combatantId, type CombatantId } from "./identity.ts";
import {
  castImage,
  dispelEffectFill,
  imageAreaId,
  imageBattle,
  imageBystanderId,
  imageFill,
  majorImageSpellId,
  isMove,
  isReport,
  isStudy,
  moveFill,
  onlyImage,
  reportDiscerners,
  tryMove,
} from "./illusory-image.test-support.ts";
import {
  discoverBattleActs,
  startBattle,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
} from "./index.ts";
import {
  enclosing,
  sessionWithState,
  settledSession,
  takes,
} from "./resilient-sphere.test-support.ts";
import {
  antimagicFieldFill,
  atNextTurnOf,
  requireSettled,
} from "./soundless-area.test-support.ts";
import { counterspellTargetSpellcasting } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  movementFeet,
  requireCombatant,
  requireHole,
  resolveBattleSubject,
  spellAct,
  spellCasterId,
  spellRecord,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

const STALE = { tag: "invalid", reason: "staleSubject" };

const offered = (
  session: BattleRuntimeSession,
  matches: (subject: BattleSubject) => boolean,
) =>
  discoverBattleActs(session)
    .map(({ subject }) => subject)
    .filter(matches);

/** The state with a condition on this creature. */
function incapacitated(
  session: BattleRuntimeSession,
  creatureId: CombatantId,
): BattleRuntimeSession {
  const creature = requireCombatant(session.state, creatureId);
  if (creature.positiveHpUnconscious !== null)
    throw new Error("Expected a conscious creature.");
  return sessionWithState(session, {
    ...session.state,
    combatants: new Map(session.state.combatants).set(creatureId, {
      ...creature,
      standaloneConditions: applyCondition(
        creature.standaloneConditions,
        "incapacitated",
      ),
    }),
  });
}

/** The target's turn, in a battle with an image. */
const targetTurn = (session = castImage(imageBattle())) =>
  atNextTurnOf(session, spellTargetId);

/** The actor's Study action, with this total on its check. */
function studied(
  session: BattleRuntimeSession,
  total: number,
): BattleRuntimeSession {
  const play = takes(session, isStudy);
  return settledSession(
    answered(play, abilityCheckFill(askedHole(play, "abilityCheck"), total)),
  );
}

describe("a creature's Study action on an image", () => {
  test("asks for Intelligence (Investigation) against the spell save DC", () => {
    expect(onlyHole(takes(targetTurn(), isStudy))).toMatchObject({
      kind: "abilityCheck",
      ability: "int",
      skill: "investigation",
      dc: 13,
    });
  });

  test("that meets the DC lets that creature alone see through it, and the image stays", () => {
    const session = studied(targetTurn(), 13);
    const image = onlyImage(session.state);
    expect(image.discernedByIds).toEqual([spellTargetId]);
    expect(session.state.currentTurnResources.actionResources).toEqual([]);
    expect(
      requireCombatant(session.state, spellCasterId).concentration,
    ).not.toBeNull();
    const snapshot = snapshotBattle(session.state);
    expect(snapshot.illusoryImages[0]?.discernedByIds).toEqual([spellTargetId]);
    assertBattleSnapshotCodecRoundTripForTest(snapshot);
    // Nothing is left for it to find out, but there is for the others.
    expect(offered(atNextTurnOf(session, spellTargetId), isStudy)).toEqual([]);
    const other = atNextTurnOf(session, imageBystanderId);
    expect(onlyImage(studied(other, 20).state).discernedByIds).toEqual([
      spellTargetId,
      imageBystanderId,
    ]);
  });

  test("that fails costs the action, and it can try again on a later turn", () => {
    const session = studied(targetTurn(), 12);
    expect(onlyImage(session.state).discernedByIds).toEqual([]);
    expect(session.state.currentTurnResources.actionResources).toEqual([]);
    expect(offered(session, isStudy)).toEqual([]);
    expect(offered(targetTurn(session), isStudy)).toHaveLength(1);
  });

  test("names each image on its own", () => {
    const first = castImage(imageBattle(), { slotLevel: 4 });
    const both = castImage(atNextTurnOf(first, spellCasterId), {
      slotLevel: 4,
      areaId: battleAreaId("second-image"),
    });
    const acts = discoverBattleActs(targetTurn(both)).filter(({ subject }) =>
      isStudy(subject),
    );
    expect(acts).toHaveLength(2);
    expect(new Set(acts.map(({ summary }) => summary)).size).toBe(2);
  });

  test("isn't for the caster, who knows what it is", () => {
    const session = atNextTurnOf(castImage(imageBattle()), spellCasterId);
    expect(offered(session, isStudy)).toEqual([]);
    const [subject] = offered(targetTurn(), isStudy);
    if (subject === undefined || !isStudy(subject))
      throw new Error("Expected the target's Study action.");
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: {
          ...subject,
          actorId: spellCasterId,
          effectRef: onlyImage(session.state).effectRef,
        },
        fills: [],
      }),
    ).toMatchObject(STALE);
  });

  test("isn't offered to a creature that can't take actions", () => {
    expect(
      offered(incapacitated(targetTurn(), spellTargetId), isStudy),
    ).toEqual([]);
  });

  test("is stale for an image that has ended", () => {
    const session = targetTurn();
    const [subject] = offered(session, isStudy);
    if (subject === undefined) throw new Error("Expected a Study action.");
    const ended = targetTurn(imageBattle());
    expect(
      resolveBattleSubject({ state: ended.state, subject, fills: [] }),
    ).toMatchObject(STALE);
  });
});

describe("the caster's Magic action to move its image", () => {
  const casterTurn = () =>
    atNextTurnOf(castImage(imageBattle()), spellCasterId);

  test("asks how far the image and its new spot are, and costs the action", () => {
    const session = casterTurn();
    const { effectRef, sourceProcedureRef } = onlyImage(session.state);
    expect(offered(session, isMove)).toEqual([
      {
        tag: "runtimeCommand",
        actorId: spellCasterId,
        command: "moveIllusoryImage",
        areaId: imageAreaId,
        effectRef,
      },
    ]);
    expect(onlyHole(takes(session, isMove))).toMatchObject({
      kind: "targetSpatialFacts",
      illusoryImageMoveRequest: {
        kind: "illusoryImageMove",
        casterId: spellCasterId,
        areaId: imageAreaId,
        sourceProcedureRef,
      },
    });
    const moved = tryMove(casterTurn());
    if (moved.tag !== "accepted") throw new Error(moved.message);
    const { state } = settledSession(moved.play);
    expect(state.currentTurnResources.actionResources).toEqual([]);
    expect(onlyImage(state)).toEqual(onlyImage(session.state));
    expect(offered(settledSession(moved.play), isMove)).toEqual([]);
  });

  test("isn't offered on the turn whose action cast the spell", () => {
    expect(offered(castImage(imageBattle()), isMove)).toEqual([]);
  });

  // "If you are within range of the illusion, you can take a Magic action to
  // cause the image to move to any other spot within range."
  test.each([
    { image: 120, newSpot: 120, message: null },
    {
      image: 121,
      newSpot: 0,
      message:
        "The caster can move the image only while within 120 feet of it.",
    },
    {
      image: 0,
      newSpot: 121,
      message: "The image's new spot must be within 120 feet of the caster.",
    },
  ])(
    "with the image at $image feet and its new spot at $newSpot feet",
    ({ image, newSpot, message }) => {
      expect(
        tryMove(casterTurn(), {
          imageDistanceFeet: movementFeet(image),
          newSpotDistanceFeet: movementFeet(newSpot),
        }),
      ).toMatchObject(
        message === null
          ? { tag: "accepted" }
          : { tag: "refused", reason: "invalidFill", message },
      );
    },
  );

  test("refuses facts about another image or caster, two facts and none", () => {
    const refusal = {
      tag: "refused",
      message:
        "State once how far the image is from its caster, and how far its new spot is.",
    };
    const play = takes(casterTurn(), isMove);
    const fill = moveFill(onlyHole(play));
    if (fill.kind !== "targetSpatialFacts")
      throw new Error("Expected spatial facts.");
    const withChanged = (changes: object) =>
      fill.spatialFacts.map((fact) => ({ ...fact, ...changes }));
    for (const spatialFacts of [
      [],
      [...fill.spatialFacts, ...fill.spatialFacts],
      withChanged({ areaId: battleAreaId("other") }),
      withChanged({ casterId: spellTargetId }),
    ])
      expect(tryAnswer(play, { ...fill, spatialFacts })).toMatchObject(refusal);
  });

  test("is only the caster's, while it can take actions", () => {
    expect(offered(targetTurn(), isMove)).toEqual([]);
    const unable = incapacitated(casterTurn(), spellCasterId);
    expect(offered(unable, isMove)).toEqual([]);
    const play = takes(casterTurn(), isMove);
    const [subject] = offered(casterTurn(), isMove);
    if (subject === undefined) throw new Error("Expected the move.");
    expect(
      resolveBattleSubject({
        state: unable.state,
        subject,
        fills: [moveFill(onlyHole(play))],
      }),
    ).toMatchObject(STALE);
  });

  test("is stale for an image that has ended", () => {
    const [subject] = offered(casterTurn(), isMove);
    if (subject === undefined) throw new Error("Expected the move.");
    expect(
      resolveBattleSubject({
        state: imageBattle().state,
        subject,
        fills: [],
      }),
    ).toMatchObject(STALE);
  });

  // "Resilient Sphere" (spells.md): nothing passes through the barrier.
  test("isn't for a caster in a sphere that nothing passes", () => {
    expect(offered(enclosing(casterTurn(), spellCasterId), isMove)).toEqual([]);
  });

  // "Antimagic Field" (spells.md): in the aura no one can take Magic actions.
  test("isn't for a caster in an Antimagic Field", () => {
    const session = targetTurn(
      castImage(
        imageBattle([], {
          targetSpellcasting: {
            ...counterspellTargetSpellcasting(),
            preparedSpells: [spellRecord("antimagic_field")],
            spellSlots: [{ spellLevel: 8, count: 1 }],
          },
        }),
      ),
    );
    const act = spellAct({ session, spellId: "antimagic_field", slotLevel: 8 });
    const cast = requireSettled(
      submitToBattle(session, null, {
        kind: "ordinarySubject",
        subject: act.subject,
        fills: [
          antimagicFieldFill(requireHole(act.initialHoles, "spellAreaChoice"), [
            spellCasterId,
          ]),
        ],
      }),
    ).session;
    const casterNext = atNextTurnOf(cast, spellCasterId);
    expect(illusoryImages(casterNext.state)).toHaveLength(1);
    expect(offered(casterNext, isMove)).toEqual([]);
  });
});

describe("reporting to whom physical interaction reveals an image", () => {
  const report = (session: BattleRuntimeSession, ids: readonly CombatantId[]) =>
    reportDiscerners(session, onlyImage(session.state), ids);
  const offeredReport = (
    state: BattleState,
    discernedByIds: readonly CombatantId[],
  ) => ({
    tag: "runtimeCommand",
    actorId: spellTargetId,
    command: "reportIllusoryImageDiscerners",
    effectOwnerId: spellCasterId,
    effectRef: onlyImage(state).effectRef,
    discernedByIds,
  });

  test("is offered on any creature's turn, with those that see through it already", () => {
    const session = targetTurn();
    expect(offered(session, isReport)).toEqual([
      offeredReport(session.state, []),
    ]);
    const revealed = requireSettled(report(session, [imageBystanderId]));
    expect(offered(revealed.session, isReport)).toEqual([
      offeredReport(revealed.session.state, [imageBystanderId]),
    ]);
  });

  test("costs nothing, and those creatures have nothing left to study", () => {
    const session = targetTurn();
    const { state } = requireSettled(
      report(session, [spellTargetId, imageBystanderId]),
    ).session;
    expect(onlyImage(state).discernedByIds).toEqual([
      spellTargetId,
      imageBystanderId,
    ]);
    expect(state.currentTurnResources).toEqual(
      session.state.currentTurnResources,
    );
    expect(offered(sessionWithState(session, state), isStudy)).toEqual([]);
  });

  test.each([
    [
      "a creature twice",
      [spellTargetId, spellTargetId],
      "Report each creature that sees through an image once.",
    ],
    [
      "the caster",
      [spellCasterId],
      "The caster of an image always knows what it is.",
    ],
    [
      "a creature that isn't in the battle",
      [combatantId("nobody")],
      "The creatures that newly see through an image must be in the battle.",
    ],
  ] as const)("refuses %s", (_name, ids, message) => {
    expect(report(targetTurn(), ids)).toMatchObject({
      tag: "invalid",
      resolution: { message },
    });
  });

  test("refuses to leave out a creature that has seen through it, even one now away", () => {
    const known = requireSettled(report(targetTurn(), [spellTargetId])).session;
    expect(report(known, [])).toMatchObject({
      tag: "invalid",
      resolution: {
        message:
          "A creature that has discerned an image keeps seeing through it.",
      },
    });
    const away = sessionWithState(known, {
      ...known.state,
      combatants: new Map(known.state.combatants).set(imageBystanderId, {
        ...requireCombatant(known.state, imageBystanderId),
        onAnotherPlane: true,
      }),
    });
    expect(report(away, [spellTargetId]).tag).toBe("settled");
    expect(report(away, [spellTargetId, imageBystanderId])).toMatchObject({
      tag: "invalid",
      resolution: {
        message:
          "The creatures that newly see through an image must be on the battlefield.",
      },
    });
  });

  test("takes no fills, and is stale for an image that isn't there", () => {
    const session = targetTurn();
    const image = onlyImage(session.state);
    const move = moveFill(
      onlyHole(takes(atNextTurnOf(targetTurn(), spellCasterId), isMove)),
    );
    expect(reportDiscerners(session, image, [], [move])).toMatchObject({
      tag: "invalid",
      resolution: { reason: "invalidFill" },
    });
    for (const other of [
      { effectRef: battleEffectExecutionRefForTest("another-image") },
      { sourceCombatantId: spellTargetId },
    ])
      expect(
        reportDiscerners(session, { ...image, ...other }, []),
      ).toMatchObject({
        tag: "invalid",
        resolution: { reason: "staleSubject" },
      });
  });

  test("a creature that leaves the battle is dropped, and an image goes with its caster", () => {
    const { state } = requireSettled(
      report(targetTurn(), [spellTargetId, imageBystanderId]),
    ).session;
    const without = (id: CombatantId) =>
      Result.getOrThrow(
        removeCombatantsFromBattle({ state, combatantIds: [id] }),
      );
    expect(onlyImage(without(imageBystanderId)).discernedByIds).toEqual([
      spellTargetId,
    ]);
    expect(illusoryImages(without(spellCasterId))).toEqual([]);
  });
});

describe("Dispel Magic", () => {
  test("ends an image that lasts until dispelled", () => {
    const session = atNextTurnOf(
      castImage(imageBattle([spellRecord("dispel_magic")]), { slotLevel: 4 }),
      spellCasterId,
    );
    const act = spellAct({ session, spellId: "dispel_magic", slotLevel: 4 });
    const hole = requireHole(act.initialHoles, "ongoingSpellTargetChoice");
    const fill = dispelEffectFill(hole, onlyImage(session.state).effectRef);
    expect(hole.choices).toContainEqual("value" in fill && fill.value);
    const { state } = requireSettled(
      submitToBattle(session, null, {
        kind: "ordinarySubject",
        subject: act.subject,
        fills: [fill],
      }),
    ).session;
    expect(illusoryImages(state)).toEqual([]);
  });

  // "On a successful check" of the spellcasting ability, DC 10 plus the level.
  test.each([
    { total: 14, left: 0 },
    { total: 13, left: 1 },
  ])(
    "from a level 3 slot needs a check of 14 against a level 4 image: $total leaves $left",
    ({ total, left }) => {
      const session = atNextTurnOf(
        castImage(imageBattle([spellRecord("dispel_magic")]), { slotLevel: 4 }),
        spellCasterId,
      );
      const asked = begun(
        openedPlay(session),
        spellAct({ session, spellId: "dispel_magic", slotLevel: 3 }),
      );
      const checking = answered(
        asked,
        dispelEffectFill(
          askedHole(asked, "ongoingSpellTargetChoice"),
          onlyImage(session.state).effectRef,
        ),
      );
      const { state } = settledSession(
        answered(
          checking,
          abilityCheckFill(askedHole(checking, "spellcastingAbilityCheck"), {
            total,
            naturalD20: 10,
          }),
        ),
      );
      expect(illusoryImages(state)).toHaveLength(left);
    },
  );
});

describe("the image of a monster", () => {
  const rakshasaId = combatantId("rakshasa");

  function rakshasaImage(): BattleRuntimeSession {
    const started = startBattle({
      battleId: battleId("rakshasa-image"),
      combatants: [
        {
          ...statBlockCreatureInit({
            combatantId: rakshasaId,
            initiative: 20,
            statBlock: assertStatBlockForTest(
              statBlockCatalog,
              statBlockId("stat_block_rakshasa"),
            ),
          }),
          unitCatalog: unitLibrary,
        },
        statBlockCreatureInit({ combatantId: spellTargetId, initiative: 10 }),
      ],
    });
    if (Result.isFailure(started)) throw new Error("Expected a battle.");
    const session = battleRuntimeSessionForTest(started.success);
    const acts = discoverBattleActs(session).filter(
      (act) =>
        battleActSpellPresentation(act)?.invocation.spellId ===
        majorImageSpellId,
    );
    const [act] = acts;
    if (act === undefined || acts.length > 1)
      throw new Error(`Expected one casting, got ${acts.length}.`);
    const play = begun(openedPlay(session), act);
    return settledSession(
      answered(play, imageFill(askedHole(play, "spellAreaChoice"))),
    );
  }

  test("is studied against the save DC of its Stat Block", () => {
    const discernedAt = (total: number) =>
      onlyImage(
        studied(atNextTurnOf(rakshasaImage(), spellTargetId), total).state,
      ).discernedByIds;
    expect(discernedAt(17)).toEqual([]);
    expect(discernedAt(18)).toEqual([spellTargetId]);
  });

  test("can be moved by that monster on its next turn", () => {
    const session = atNextTurnOf(
      atNextTurnOf(rakshasaImage(), spellTargetId),
      rakshasaId,
    );
    expect(tryMove(session)).toMatchObject({ tag: "accepted" });
  });
});
