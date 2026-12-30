// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L2-SILENCE silence
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-soundless-area
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SOUNDLESS_AREA
import { PositiveInteger } from "@dnd/shared/types";
import {
  spellDurationEndingPath,
  spellDurationValuePath,
  spellMechanicsHeaderPath,
  spellOngoingAttachmentPath,
  spellOngoingAuthoredConditionalMechanicPath,
  spellOngoingInitialPhasePath,
  spellOngoingOperationPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { SpellMechanics } from "@dnd/surface/surface/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import {
  atNextTurnOf,
  castSilence,
  onlySilence,
  requireSettled,
  silenceAreaId,
  silenceBattle,
  silenceFill,
  silenceSpellId,
  silencedBy,
  withSilence,
} from "./soundless-area.test-support.ts";
import { withState } from "./confusion.test-support.ts";
import { soundlessAreas } from "./battle-reducer/soundless-area.ts";
import { resolveBattleConcentrationDamage } from "./battle-reducer/damage-apply.ts";
import {
  SOUNDLESS_AREA_FAILED_FACTS,
  soundlessAreaProfile,
} from "./battle-reducer/spell-procedure-profiles/soundless-area.ts";
import {
  assertBattleSnapshotCodecRoundTripForTest,
  expendedSlotsForSpellLevel,
} from "./battle-runtime.test-support.ts";
import { battleAreaId, combatantId } from "./identity.ts";
import { BattleFillSchema } from "./index.ts";
import { projectSpellDefinitionRuleFacts } from "./procedure-admission/spell-definition-rule-facts.ts";
import {
  elapsedTimeTicks,
  movementFeet,
  requireCombatant,
  requireHole,
  resolveBattleSubject,
  spellAct,
  spellCasterId,
  spellHoleInvocation,
  spellRecord,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

type OngoingMechanics = Extract<
  SpellMechanics,
  { readonly family: "ongoing_effect" }
>;

function ongoingMechanics(spellId: string): OngoingMechanics {
  const { mechanics } = spellRecord(spellId);
  if (mechanics.family !== "ongoing_effect") {
    throw new Error(`Expected ${spellId} to have an ongoing effect.`);
  }
  return mechanics;
}

function inspect(changes: Partial<OngoingMechanics> = {}) {
  const mechanics = { ...ongoingMechanics(silenceSpellId), ...changes };
  return soundlessAreaProfile.admitMechanics({
    mechanics,
    spellDefinitionRuleFacts: projectSpellDefinitionRuleFacts(mechanics),
  });
}

function issues(changes: Partial<OngoingMechanics>) {
  const inspection = inspect(changes);
  if (inspection.tag !== "unsupported") {
    throw new Error("Expected unsupported mechanics.");
  }
  return inspection.issues.map(({ failedFact, mechanicsPath }) => [
    failedFact,
    mechanicsPath,
  ]);
}

describe("soundless area admission", () => {
  test("consumes every fact of the spell", () => {
    expect(inspect()).toMatchObject({
      tag: "supported",
      admitted: { evidence: { unowned: [] } },
    });
  });

  test("reports each changed fact at its path", () => {
    const base = ongoingMechanics(silenceSpellId);
    const fogCloud = ongoingMechanics("fog_cloud");
    const {
      attachment,
      authoredConditionalMechanics,
      initialPhase,
      operations,
    } = ongoingMechanics("phantasmal_force");
    const [silence] = base.operations;
    const [fog] = fogCloud.operations;
    const [study] = operations;
    if (
      base.duration.kind !== "concentration" ||
      authoredConditionalMechanics === undefined ||
      initialPhase === undefined ||
      silence === undefined ||
      fog === undefined ||
      study === undefined
    ) {
      throw new Error("Expected other spells' facts.");
    }
    const changedFacts = issues({
      castingTime: { kind: "bonus_action" },
      range: { kind: "self" },
      duration: {
        ...base.duration,
        earlyEnd: [{ kind: "target_dons_armor" }],
      },
      attachment,
      initialPhase,
      authoredConditionalMechanics,
      operations: [{ ...silence, trigger: study.trigger }, fog],
    });
    expect(changedFacts).toEqual([
      ["castingTime", spellMechanicsHeaderPath("castingTime")],
      ["range", spellMechanicsHeaderPath("range")],
      ["durationEnding", spellDurationEndingPath(PositiveInteger(1))],
      ["area", spellOngoingAttachmentPath()],
      ["initialPhase", spellOngoingInitialPhasePath()],
      [
        "authoredConditionalMechanics",
        spellOngoingAuthoredConditionalMechanicPath(PositiveInteger(1)),
      ],
      ["operationTrigger", spellOngoingOperationPath(PositiveInteger(1))],
      ["operationCount", spellOngoingOperationPath(PositiveInteger(2))],
    ]);
    const durationFact = issues({ duration: { kind: "instantaneous" } });
    expect(durationFact).toEqual([["duration", spellDurationValuePath()]]);
    expect(
      new Set([...changedFacts, ...durationFact].map(([fact]) => fact)),
    ).toEqual(new Set(SOUNDLESS_AREA_FAILED_FACTS));
  });

  test("leaves other spells alone", () => {
    for (const spellId of ["fog_cloud", "shatter"]) {
      const { mechanics } = spellRecord(spellId);
      expect(
        soundlessAreaProfile.admitMechanics({
          mechanics,
          spellDefinitionRuleFacts: projectSpellDefinitionRuleFacts(mechanics),
        }),
      ).toEqual({ tag: "notRepresented" });
    }
  });
});

describe("casting a soundless area", () => {
  test("asks for a 20-foot-radius Sphere within 120 feet", () => {
    const session = silenceBattle();
    const act = spellAct({ session, spellId: silenceSpellId, slotLevel: 2 });
    expect(requireHole(act.initialHoles, "spellAreaChoice").area).toStrictEqual(
      { kind: "pointOriginSphere", radiusFeet: movementFeet(20) },
    );
    expect(spellHoleInvocation(session, act.initialHoles)).toMatchObject({
      procedure: "soundlessArea",
      rangeFeet: movementFeet(120),
    });
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [],
      }),
    ).toMatchObject({ tag: "needsHoles" });
  });

  test("takes the Magic action, a slot and Concentration for up to 10 minutes", () => {
    const { session, resolution } = requireSettled(
      castSilence(silenceBattle(), {
        insideIds: [spellCasterId, spellTargetId],
      }),
    );
    const { state } = session;
    const { checkpoint: snapshot } = resolution.envelope;
    const area = onlySilence(state);
    expect(area).toEqual({
      kind: "soundlessArea",
      effectRef: expect.any(String),
      sourceProcedureRef: expect.any(String),
      sourceCombatantId: spellCasterId,
      sourceSpellLevel: 2,
      areaId: silenceAreaId,
      insideIds: [spellCasterId, spellTargetId],
      expiresAt: {
        kind: "concentration",
        combatantId: spellCasterId,
        durationTicks: elapsedTimeTicks(100),
      },
    });
    expect(requireCombatant(state, spellCasterId).concentration).toEqual({
      sourceProcedureRef: area.sourceProcedureRef,
      effectKind: "spellEffect",
    });
    expect(state.currentTurnResources.actionTakenThisTurn).toBe(true);
    expect(expendedSlotsForSpellLevel(state, spellCasterId, 2)).toBe(1);
    expect(snapshot.soundlessAreas).toEqual([
      {
        sourceCombatantId: spellCasterId,
        effectRef: area.effectRef,
        areaId: silenceAreaId,
        insideIds: [spellCasterId, spellTargetId],
      },
    ]);
    assertBattleSnapshotCodecRoundTripForTest(snapshot);
  });

  test("ends with the caster's Concentration", () => {
    const { state } = requireSettled(castSilence(silenceBattle())).session;
    expect(
      soundlessAreas(
        resolveBattleConcentrationDamage({
          state,
          combatantId: spellCasterId,
          damageAmount: 1,
          savingThrowSucceeded: false,
        }),
      ),
    ).toEqual([]);
  });

  test("ends after 10 minutes", () => {
    const cast = requireSettled(castSilence(silenceBattle())).session;
    const rounds = (count: number) =>
      Array.from({ length: count }).reduce<typeof cast>(
        (battle) => atNextTurnOf(battle, spellCasterId),
        cast,
      );
    expect(soundlessAreas(rounds(99).state)).toHaveLength(1);
    expect(soundlessAreas(rounds(101).state)).toEqual([]);
  });

  test("a second one replaces the first, whose Concentration it ends", () => {
    const second = battleAreaId("second-soundless-area");
    const { state } = requireSettled(
      castSilence(withSilence(silenceBattle(), []), { areaId: second }),
    ).session;
    expect(onlySilence(state).areaId).toBe(second);
  });

  test.each([
    [
      "a creature inside twice",
      { insideIds: [spellTargetId, spellTargetId] },
      "Report each creature inside a soundless area once.",
    ],
    [
      "a creature that isn't there",
      { insideIds: [combatantId("nobody")] },
      "The creatures inside a soundless area must be in the battle.",
    ],
  ] as const)("refuses %s", (_name, choice, message) => {
    expect(castSilence(silenceBattle(), choice)).toMatchObject({
      tag: "invalid",
      resolution: { reason: "invalidFill", message },
    });
  });

  test("refuses the name of an area that still stands", () => {
    const session = silenceBattle();
    const standing = withState(
      session,
      silencedBy(session.state, spellTargetId, []),
    );
    expect(castSilence(standing)).toMatchObject({
      tag: "invalid",
      resolution: {
        message: "A soundless area must have a name no other one has.",
      },
    });
  });

  // rules-glossary.md:455: the old area ends as the new casting starts.
  test("lets the caster use its own earlier area's name again", () => {
    const { session } = requireSettled(
      castSilence(withSilence(silenceBattle(), [spellTargetId])),
    );
    expect(soundlessAreas(session.state)).toMatchObject([
      { areaId: silenceAreaId, insideIds: [] },
    ]);
  });

  test("refuses an area of another kind", () => {
    const session = silenceBattle();
    const { subject, fill } = silenceFill(session);
    expect(
      resolveBattleSubject({
        state: session.state,
        subject,
        fills: [
          {
            kind: "spellAreaChoice",
            holeId: fill.holeId,
            value: {
              kind: "unanchoredPointOriginSphereArea",
              areaId: silenceAreaId,
            },
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: expect.stringContaining("The spell's area is a soundlessArea"),
    });
  });

  test("the fill round-trips", () => {
    const { fill } = silenceFill(silenceBattle(), {
      insideIds: [spellTargetId],
    });
    const encoded = Schema.encodeSync(BattleFillSchema)(fill);
    expect(Schema.decodeUnknownSync(BattleFillSchema)(encoded)).toEqual(fill);
  });
});
