import { Result, Schema } from "effect";
import { expect, it } from "vitest";
import { movementFeet } from "@dnd/shared/types";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import {
  battleId,
  battleTablePositionId,
  combatantId,
  discoverBattleActs,
  snapshotBattle,
  startBattle,
} from "./index.ts";
import {
  assertBattleSnapshotCodecRoundTripForTest,
  breakBattleConcentration,
  statBlockCreatureInit,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  answered,
  askedHole,
  begun,
  commandAct,
  openedPlay,
} from "./battle-play.test-support.ts";
import {
  battleActSpellPresentation,
  battleUseSourceName,
} from "./battle-act-composition.ts";
import { SpellInvocationRefSchema } from "./battle-subjects.ts";
import {
  creatureSpellEffectProcedures,
  creatureSpellProcedure,
} from "./creature-spell-procedure.ts";
import { movableLightManifestationProfile } from "./battle-reducer/spell-procedure-profiles/movable-illumination-manifestation.ts";

// SRD spells.md:1605–1615; monsters-A-Z.md:8447–8448.
// Green Hag's at-will spell creates four lights or one Medium form; each
// emits Dim Light 10 feet, and a Bonus Action moves it up to 60 feet.
const casterId = combatantId("hag-lights");
const otherId = combatantId("different-owner");

it.each(["separateLights", "combinedMediumForm"] as const)(
  "the Stat Block's %s persists, moves for free and ends with Concentration",
  (form) => {
    const statBlock = srdStatBlockCatalog
      .listStatBlocks()
      .find(({ id }) => id === "stat_block_green_hag");
    if (statBlock === undefined) throw new Error("Expected Green Hag.");
    const started = startBattle({
      battleId: battleId(`hag-lights-${form}`),
      combatants: [
        statBlockCreatureInit({
          combatantId: casterId,
          statBlock,
          initiative: 20,
        }),
      ],
    });
    if (Result.isFailure(started)) {
      throw new Error(
        `Expected admitted Hag: ${JSON.stringify(started.failure)}`,
      );
    }
    const { state, context } = started.success;
    const acts = (current: typeof state) =>
      discoverBattleActs(
        battleRuntimeSessionForTest({ state: current, context }),
      );
    const cast = acts(state).find(
      (act) =>
        act.subject.tag === "actionSpell" &&
        act.initialHoles.some(
          (hole) => hole.kind === "movableLightPlacement" && hole.form === form,
        ),
    );
    if (cast?.subject.tag !== "actionSpell") {
      throw new Error("Expected offered light form.");
    }
    const point = (index: number) => ({
      positionId: battleTablePositionId(`initial-${index}`),
      distanceFromCasterFeet: movementFeet(30),
      nearestSiblingDistanceFeet: movementFeet(10),
    });
    const creating = begun(
      openedPlay(battleRuntimeSessionForTest({ state, context })),
      cast,
    );
    const placement = askedHole(creating, "movableLightPlacement");
    const createdPlay = answered(creating, {
      kind: "movableLightPlacement",
      holeId: placement.holeId,
      value:
        form === "separateLights"
          ? {
              mode: "cast",
              form,
              lights: Array.from({ length: 4 }, (_, index) => point(index)),
            }
          : { mode: "cast", form, light: point(0) },
    });
    if (createdPlay.pending !== null)
      throw new Error("Expected valid placement.");
    const created = {
      state: createdPlay.session.state,
      snapshot: snapshotBattle(createdPlay.session.state),
    };
    expect(created.snapshot.lightEmitters).toHaveLength(
      form === "separateLights" ? 4 : 1,
    );
    expect(created.snapshot.turn.bonusActionQuotaAvailable).toBe(true);
    assertBattleSnapshotCodecRoundTripForTest(created.snapshot);
    const owner = created.state.combatants.get(casterId);
    if (owner?.origin.kind !== "statBlock")
      throw new Error("Expected Stat Block owner.");
    const effect = owner.activeEffects.find(
      (entry) => entry.kind === "movableLightManifestation",
    );
    if (effect?.kind !== "movableLightManifestation")
      throw new Error("Expected stored light effect.");
    expect(effect).toMatchObject({
      sourceCombatantId: casterId,
      sourceProcedureRef: cast.subject.procedureRef,
      form,
    });
    expect(owner.concentration?.sourceProcedureRef).toBe(
      effect.sourceProcedureRef,
    );
    const move = acts(created.state).find(
      (act) =>
        act.subject.tag === "bonusActionSpell" &&
        battleActSpellPresentation(act)?.invocation.procedure ===
          "movableLightManifestation",
    );
    if (move?.subject.tag !== "bonusActionSpell") {
      throw new Error("Expected offered light movement.");
    }
    const presentation = battleActSpellPresentation(move);
    expect(presentation).toMatchObject({
      procedureRef: move.subject.procedureRef,
      invocation: {
        tag: "spellEffect",
        spellId: "dancing_lights",
        sourceCombatantId: casterId,
        procedure: "movableLightManifestation",
      },
    });
    if (presentation === undefined)
      throw new Error("Expected spell effect presentation.");
    expect(
      Schema.decodeUnknownSync(SpellInvocationRefSchema)(
        Schema.encodeSync(SpellInvocationRefSchema)(presentation.invocation),
      ),
    ).toEqual(presentation.invocation);
    expect(
      battleUseSourceName(
        battleRuntimeSessionForTest({ state: created.state, context }),
        casterId,
        move.subject.procedureRef,
      ),
    ).toBe("Dancing Lights");
    expect(creatureSpellEffectProcedures(owner)[0]).toMatchObject({
      access: { tag: "spellEffect", sourceCombatantId: casterId },
      resource: { tag: "none" },
      activeEffectRef: effect.effectRef,
      sourceManifestationProcedureRef: effect.sourceProcedureRef,
    });
    const continuation = creatureSpellEffectProcedures(owner)[0];
    if (
      continuation?.procedure !== "movableLightManifestation" ||
      continuation.operation !== "reposition"
    )
      throw new Error("Expected live continuation.");
    const initial = creatureSpellProcedure(owner, effect.sourceProcedureRef);
    if (
      initial?.procedure !== "movableLightManifestation" ||
      initial.operation !== "create"
    ) {
      throw new Error("Expected retained creation procedure.");
    }
    const codec = movableLightManifestationProfile.executionSchema;
    expect(Schema.is(codec)(continuation)).toBe(true);
    const encoded = Schema.encodeSync(codec)(continuation);
    expect(Schema.decodeUnknownSync(codec)(encoded)).toMatchObject({
      access: { tag: "spellEffect", sourceCombatantId: casterId },
      resource: { tag: "none" },
      operation: "reposition",
      activeEffectRef: effect.effectRef,
      sourceManifestationProcedureRef: effect.sourceProcedureRef,
    });
    expect(
      Schema.is(codec)({ ...continuation, resource: initial.resource }),
    ).toBe(false);
    expect(Schema.is(codec)({ ...continuation, access: initial.access })).toBe(
      false,
    );
    const moving = begun(createdPlay, move);
    const question = askedHole(moving, "movableLightPlacement");
    const moved = question.activeLightIds.map((lightId, index) => ({
      lightId,
      positionId: battleTablePositionId(`moved-${index}`),
      distanceFromCasterFeet: movementFeet(40),
      nearestSiblingDistanceFeet: movementFeet(10),
      moveDistanceFeet: movementFeet(10),
    }));
    const first = moved[0];
    if (first === undefined) throw new Error("Expected light identity.");
    const repositionedPlay = answered(moving, {
      kind: "movableLightPlacement",
      holeId: question.holeId,
      value:
        form === "separateLights"
          ? { mode: "reposition", form, lights: moved }
          : { mode: "reposition", form, light: first },
    });
    if (repositionedPlay.pending !== null)
      throw new Error("Expected valid light movement.");
    const repositioned = {
      state: repositionedPlay.session.state,
      snapshot: snapshotBattle(repositionedPlay.session.state),
    };
    assertBattleSnapshotCodecRoundTripForTest(repositioned.snapshot);
    const movedOwner = repositioned.state.combatants.get(casterId);
    if (movedOwner?.origin.kind !== "statBlock")
      throw new Error("Expected same owner.");
    expect(movedOwner.origin.execution.resourcePools).toEqual(
      owner.origin.execution.resourcePools,
    );
    expect(repositioned.snapshot.turn.bonusActionQuotaAvailable).toBe(false);
    expect(movedOwner.concentration).toEqual(owner.concentration);
    expect(movedOwner.activeEffects[0]?.effectRef).toBe(effect.effectRef);
    expect(
      repositioned.snapshot.lightEmitters
        .filter((entry) => entry.kind === "spellLightEmitter")
        .map((entry) => entry.sourceProcedureRef),
    ).toEqual(
      created.snapshot.lightEmitters
        .filter((entry) => entry.kind === "spellLightEmitter")
        .map((entry) => entry.sourceProcedureRef),
    );
    expect(
      repositioned.snapshot.lightEmitters
        .filter((entry) => entry.kind === "spellLightEmitter")
        .map((entry) => entry.attachment),
    ).toEqual(
      moved.map(({ lightId, positionId }) =>
        expect.objectContaining({ lightId, positionId }),
      ),
    );
    const ended = breakBattleConcentration(repositioned.state, casterId);
    expect(snapshotBattle(ended).lightEmitters).toEqual([]);
    expect(
      creatureSpellEffectProcedures(
        ended.combatants.get(casterId) ?? movedOwner,
      ),
    ).toEqual([]);
    expect(
      creatureSpellEffectProcedures({
        ...owner,
        activeEffects: [{ ...effect, sourceCombatantId: otherId }],
      }),
    ).toEqual([]);
    expect(
      creatureSpellEffectProcedures({
        ...owner,
        activeEffects: [
          { ...effect, sourceProcedureRef: move.subject.procedureRef },
        ],
      }),
    ).toEqual([]);
    expect(
      creatureSpellEffectProcedures({ ...owner, concentration: null }),
    ).toEqual([]);
    expect(
      creatureSpellEffectProcedures({
        ...owner,
        activeEffects: [
          {
            ...effect,
            expiresAt: { ...effect.expiresAt, combatantId: otherId },
          },
        ],
      }),
    ).toEqual([]);
    // One minute is ten six-second rounds. Exercise natural expiration for
    // the Stat Block instead of injecting a shortened saved effect.
    let expiredPlay = createdPlay;
    for (let round = 0; round < 10; round++) {
      const endTurn = commandAct(expiredPlay, "endTurn");
      if (endTurn === undefined)
        throw new Error("Expected offered turn advance.");
      const advanced = begun(expiredPlay, endTurn);
      if (advanced.pending !== null) throw new Error("Expected turn advance.");
      expiredPlay = advanced;
    }
    const expiredState = expiredPlay.session.state;
    expect(snapshotBattle(expiredState).lightEmitters).toEqual([]);
    const expiredOwner = expiredState.combatants.get(casterId);
    if (expiredOwner === undefined) throw new Error("Expected expired owner.");
    expect(creatureSpellEffectProcedures(expiredOwner)).toEqual([]);
  },
);
