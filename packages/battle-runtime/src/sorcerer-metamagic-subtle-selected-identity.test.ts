import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { battleActSpellPresentation } from "./battle-act-composition.ts";
import { resourceCount } from "@dnd/shared/types";
import { expect, it } from "vitest";
import {
  admitSpellMetamagicApplications,
  SUBTLE_METAMAGIC_EFFECT_KIND,
  subtleSpellComponentProjectionForApplications,
} from "./battle-reducer/metamagic.ts";
import { supportedSpellActs } from "./battle-reducer/spells-profiles.ts";
import {
  characterBattleResourceIsPointPool,
  type CharacterBattlePointPoolResourceState,
} from "./character-battle-resources.ts";
import { damageRollFillWithGroups } from "./battle-runtime.test-support.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import {
  barkskinUnitId,
  falseLifeUnitId,
  spellCasterId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  discoverBattleActs,
  type BattleRuntimeSession,
  type BattleSubject,
} from "./index.ts";
import {
  resolveBattleSubject,
  type BattleState,
} from "./unit-profile-admission.test-support.ts";
import {
  subtleFalseLifeAct,
  subtleFalseLifeBattle,
  subtleMetamagicOption,
} from "./sorcerer-metamagic-subtle.test-support.ts";

// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.metamagic-cast-component-suppression
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay PPW-T05-SUBTLE-METAMAGIC-FOCUSED-MBT sorcerer_metamagic
// UNIT-IDENTITY-REPLAY: PPW-T05-SUBTLE-METAMAGIC-FOCUSED-MBT sorcerer_metamagic doResolveSubtleFalseLife doRejectSubtleFalseLifeWithoutSorceryPoints
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.METAMAGIC_SUBTLE_COMPONENT_SUPPRESSION
// RAW trace:
// - .references/srd-5.2.1/classes.md#Subtle Spell: spending
//   1 Sorcery Point suppresses Verbal, Somatic, and focus-replaceable
//   Material components, while unaffordable use is rejected.
// - .references/srd-5.2.1/classes.md#Level 2: Metamagic: a spell
//   uses a known option by spending its Sorcery Point cost.
// - .references/srd-5.2.1/spells.md#Components:
//   component requirements are canonical Spell Definition facts.

type SubtleFalseLifeProjection = {
  readonly verbalSuppressed: boolean;
  readonly somaticSuppressed: boolean;
  readonly materialSuppressed: boolean;
  readonly materialPreserved: boolean;
  readonly sorceryPointsRemaining: number;
  readonly tempHp: number;
  readonly lastResult:
    | "init"
    | "subtleFalseLife"
    | "unaffordableSubtleFalseLife";
};

defineSelectedIdentityReplayWitness({
  describeLabel:
    "Sorcerer Subtle Spell component suppression selected identity replay",
  taskId: "PPW-T05-SUBTLE-METAMAGIC-FOCUSED-MBT",
  initialProjection: initialSubtleFalseLifeProjection(),
  expectedInitialProjection: {
    verbalSuppressed: false,
    somaticSuppressed: false,
    materialSuppressed: false,
    materialPreserved: false,
    sorceryPointsRemaining: 2,
    tempHp: 0,
    lastResult: "init",
  },
  units: [
    {
      unitId: "sorcerer_metamagic",
      procedures: [
        {
          projectionAfter: {
            verbalSuppressed: true,
            somaticSuppressed: true,
            materialSuppressed: true,
            materialPreserved: false,
            sorceryPointsRemaining: 1,
            tempHp: 11,
            lastResult: "subtleFalseLife",
          },
          actionName: "doResolveSubtleFalseLife",
          discover: () => subtleFalseLifeProjection(resolveSubtleFalseLife()),
        },
        {
          projectionAfter: {
            verbalSuppressed: false,
            somaticSuppressed: false,
            materialSuppressed: false,
            materialPreserved: false,
            sorceryPointsRemaining: 0,
            tempHp: 0,
            lastResult: "unaffordableSubtleFalseLife",
          },
          actionName: "doRejectSubtleFalseLifeWithoutSorceryPoints",
          discover: () => rejectSubtleFalseLifeWithoutSorceryPoints(),
        },
      ],
    },
  ],
});

it("labels public Subtle scalar-buff acts as Subtle Spell", () => {
  const act = subtleFalseLifeAct(subtleFalseLifeBattle({ sorceryPoints: 2 }));

  expect(act.label).toBe("False Life — Subtle Spell");
  expect(act.summary).toContain("Subtle Spell.");
  expect(act.label).not.toContain("Quickened Spell");
  expect(act.summary).not.toContain("Quickened Spell");
});

it("does not discover Subtle bonus-action scalar-buff acts rejected by admission", () => {
  const state = subtleBarkskinBattle({ sorceryPoints: 2 });
  const acts = discoverBattleActs(state);

  expect(
    acts.some(
      (candidate) =>
        candidate.subject.tag === "bonusActionSpell" &&
        battleActSpellPresentation(candidate)?.invocation.spellId ===
          barkskinUnitId &&
        battleActSpellPresentation(candidate)?.invocation.procedure ===
          "scalarBuff" &&
        candidate.subject.metamagic === undefined,
    ),
  ).toBe(true);
  expect(
    acts.some(
      (candidate) =>
        candidate.subject.tag === "bonusActionSpell" &&
        battleActSpellPresentation(candidate)?.invocation.spellId ===
          barkskinUnitId &&
        battleActSpellPresentation(candidate)?.invocation.procedure ===
          "scalarBuff" &&
        candidate.subject.metamagic?.some(
          (selection) => selection.effectKind === SUBTLE_METAMAGIC_EFFECT_KIND,
        ) === true,
    ),
  ).toBe(false);
});

function resolveSubtleFalseLife(): {
  readonly state: BattleState;
  readonly projection: Omit<
    SubtleFalseLifeProjection,
    "sorceryPointsRemaining" | "tempHp" | "lastResult"
  >;
} {
  const state = subtleFalseLifeBattle({ sorceryPoints: 2 });
  const actor = state.state.combatants.get(spellCasterId);
  if (actor === undefined) {
    throw new Error("Expected Subtle Spell caster.");
  }
  const act = subtleFalseLifeAct(state);
  const subject = act.subject;
  const falseLifeSpell = spellRecord(falseLifeUnitId);
  const admitted = admitSpellMetamagicApplications({
    state: state.state,
    actor,
    actorId: spellCasterId,
    invocation: supportedFalseLifeInvocation(state),
    subject,
  });
  if (admitted.tag !== "ok") {
    throw new Error(`Expected Subtle Spell admission: ${admitted.message}`);
  }
  const projection = subtleSpellComponentProjectionForApplications(
    admitted.applications,
  );
  if (projection === null) {
    throw new Error("Expected Subtle Spell component projection.");
  }
  expect(falseLifeSpell.mechanics.components).toEqual({
    v: true,
    s: true,
    m: "a drop of alcohol",
  });
  const rollHole = requireHole(act.initialHoles, "rolledDice");
  const resolved = resolveBattleSubject({
    state: state.state,
    subject,
    fills: [damageRollFillWithGroups(rollHole, [[4, 3]])],
  });
  if (resolved.tag !== "resolved") {
    throw new Error(
      `Expected Subtle False Life to resolve, got ${resolved.tag}.`,
    );
  }
  return {
    state: resolved.state,
    projection: {
      verbalSuppressed: projection.suppressedComponents.some(
        (component) => component.kind === "verbal",
      ),
      somaticSuppressed: projection.suppressedComponents.some(
        (component) => component.kind === "somatic",
      ),
      materialSuppressed: projection.suppressedComponents.some(
        (component) => component.kind === "material",
      ),
      materialPreserved: projection.preservedComponents.length > 0,
    },
  };
}

function rejectSubtleFalseLifeWithoutSorceryPoints(): SubtleFalseLifeProjection {
  const state = subtleFalseLifeBattle({ sorceryPoints: 0 });
  const rollHole = requireHole(
    spellAct({ session: state, spellId: falseLifeUnitId }).initialHoles,
    "rolledDice",
  );
  const rejected = resolveBattleSubject({
    state: state.state,
    subject: subtleFalseLifeSubject(state),
    fills: [damageRollFillWithGroups(rollHole, [[4, 3]])],
  });
  expect(rejected).toMatchObject({
    tag: "invalid",
    reason: "unsupportedSubject",
    message: "Metamagic requires enough unexpended Sorcery Points.",
  });
  expect(rejected).not.toHaveProperty("state");
  expect(sorceryPointsRemaining(state.state)).toBe(0);
  return {
    verbalSuppressed: false,
    somaticSuppressed: false,
    materialSuppressed: false,
    materialPreserved: false,
    sorceryPointsRemaining: sorceryPointsRemaining(state.state),
    tempHp: state.state.combatants.get(spellCasterId)?.tempHp ?? 0,
    lastResult: "unaffordableSubtleFalseLife",
  };
}

function subtleFalseLifeProjection(input: {
  readonly state: BattleState;
  readonly projection: Omit<
    SubtleFalseLifeProjection,
    "sorceryPointsRemaining" | "tempHp" | "lastResult"
  >;
}): SubtleFalseLifeProjection {
  return {
    ...input.projection,
    sorceryPointsRemaining: sorceryPointsRemaining(input.state),
    tempHp: input.state.combatants.get(spellCasterId)?.tempHp ?? 0,
    lastResult: "subtleFalseLife",
  };
}

function initialSubtleFalseLifeProjection(): SubtleFalseLifeProjection {
  const { state } = subtleFalseLifeBattle({ sorceryPoints: 2 });
  return {
    verbalSuppressed: false,
    somaticSuppressed: false,
    materialSuppressed: false,
    materialPreserved: false,
    sorceryPointsRemaining: sorceryPointsRemaining(state),
    tempHp: state.combatants.get(spellCasterId)?.tempHp ?? 0,
    lastResult: "init",
  };
}

function subtleBarkskinBattle(input: {
  readonly sorceryPoints: number;
}): BattleRuntimeSession {
  return spellBattle({
    preparedSpells: [spellRecord(barkskinUnitId)],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    casterClassLevels: [{ className: "sorcerer", level: 3 }],
    casterResources: [
      {
        unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
        pointsRemaining: resourceCount(input.sorceryPoints),
      },
    ],
    casterMetamagic: {
      sorceryPointResourceUnitId: parseSharedUnitId("sorcerer_font_of_magic"),
      spellUseLimit: "one_per_spell_unless_option_allows_stacking",
      knownOptions: [subtleMetamagicOption()],
    },
  });
}

function subtleFalseLifeSubject(
  session: BattleRuntimeSession,
): Extract<BattleSubject, { readonly tag: "actionSpell" }> {
  const act = spellAct({ session, spellId: falseLifeUnitId });
  if (act.subject.tag !== "actionSpell") {
    throw new Error("Expected False Life action spell subject.");
  }
  return {
    ...act.subject,
    metamagic: [{ effectKind: SUBTLE_METAMAGIC_EFFECT_KIND }],
  };
}

function supportedFalseLifeInvocation(session: BattleRuntimeSession) {
  const actor = session.state.combatants.get(spellCasterId);
  if (actor === undefined) {
    throw new Error("Expected Subtle Spell caster.");
  }
  const procedureRef = subtleFalseLifeSubject(session).procedureRef;
  const invocation = supportedSpellActs(session.state, actor).find(
    (candidate) => candidate.sourceProcedureRef === procedureRef,
  );
  if (invocation === undefined) {
    throw new Error("Expected False Life scalar buff invocation.");
  }
  return invocation;
}

function sorceryPointsRemaining(state: BattleState): number {
  const actor = state.combatants.get(spellCasterId);
  const resourcePoolRef =
    actor?.origin.kind === "character"
      ? actor.origin.metamagic?.sorceryPointResourcePoolRef
      : undefined;
  const resource =
    actor?.origin.kind === "character"
      ? actor.origin.resources.find(
          (candidate): candidate is CharacterBattlePointPoolResourceState =>
            candidate.resourcePoolRef === resourcePoolRef &&
            characterBattleResourceIsPointPool(candidate),
        )
      : undefined;
  if (resource === undefined) {
    throw new Error("Expected Sorcery Point resource.");
  }
  return Number(resource.pointsRemaining);
}
