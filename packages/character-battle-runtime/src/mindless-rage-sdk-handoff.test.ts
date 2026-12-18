// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.ONGOING_CONDITION_IMMUNITY
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.ongoing-feature-condition-immunity
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay GH570-BARBARIAN-MINDLESS-RAGE barbarian_mindless_rage
// UNIT-IDENTITY-REPLAY: GH570-BARBARIAN-MINDLESS-RAGE barbarian_mindless_rage doEnterSustainAndExpireMindlessRage
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH570-BARBARIAN-MINDLESS-RAGE barbarian_mindless_rage
import {
  battleActSpellPresentation,
  combatantId,
  discoverBattleActs,
  resolveBattleRuntimeSubject,
  spellId,
  type BattleCreatureState,
  type BattleFill,
  type BattleHole,
  type BattleRuntimeResolutionResult,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import {
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
  testUnitChoiceSourceKey,
} from "@dnd/character-creation-runtime/test-support";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { unitId } from "@dnd/shared/game-facts";
import { elapsedTimeTicks } from "@dnd/shared/elapsed-time";
import { Round } from "@dnd/shared/types";
import { expect, test } from "vitest";

import { battleRuntimeSessionForTest } from "../../battle-runtime/src/battle-runtime-session.test-support.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../../battle-runtime/src/effect-execution-ref.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "../../battle-runtime/src/battle-reducer/combatant-conditions.ts";
import { conditionApplicationPreventedByOngoingFeatureImmunity } from "../../battle-runtime/src/battle-reducer/ongoing-feature-augment.ts";
import { battleAfterEndingConditionContributions } from "../../battle-runtime/src/battle-reducer/spell-condition-effects-helpers.ts";
import { defineSelectedIdentityReplayWitness } from "../../battle-runtime/src/selected-identity-witness.test-support.ts";
import { spellTargetListFill } from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  levelFiveWizardBuild,
  requireHoleFromList,
  savingThrowOutcomeFill,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const barbarianId = combatantId("barbarian:mindless-rage");
const wizardId = combatantId("wizard:charm-person");
const charmPerson = unitId("charm_person");
const charmPersonSpellId = spellId(charmPerson);

function mindlessRageBattle() {
  const barbarian = unitId("class_barbarian");
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:mindless-rage",
    unitLibrary,
    progression: testProgression(unitLibrary, barbarian, 6),
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(barbarian, "class_subclass_choice")]: [
        creationChoiceOptionId("subclass_barbarian_path_of_the_berserker"),
      ],
    },
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready")
    throw new Error(`Expected level-six Berserker, got ${finalized.tag}.`);
  const berserker = characterSheet({
    characterIdText: "character:mindless-rage",
    combatantId: barbarianId,
    initiative: 10,
    build: finalized.build,
  });
  return battleSessionFromSheets({
    battleIdText: "mindless-rage-sdk",
    characters: [
      characterSheet({
        characterIdText: "character:charm-person",
        combatantId: wizardId,
        initiative: 20,
        build: levelFiveWizardBuild({ preparedSpells: [charmPerson] }),
      }),
      {
        ...berserker,
        sheet: { ...berserker.sheet, conditions: ["frightened", "poisoned"] },
      },
    ],
    monsters: [],
  });
}

function resolve(result: BattleRuntimeResolutionResult) {
  if (result.tag !== "resolved")
    throw new Error(`Expected resolved Battle act, got ${result.tag}.`);
  return result.session;
}

function hole<K extends BattleHole["kind"]>(
  result: BattleRuntimeResolutionResult,
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  if (result.tag !== "needsHoles" || result.envelope.frontier.kind !== "holes")
    throw new Error(`Expected ${kind} Battle hole.`);
  return requireHoleFromList(result.envelope.frontier.holes, kind);
}

function castCharmPerson(session: BattleRuntimeSession) {
  const act = discoverBattleActs(session).find((candidate) => {
    const invocation = battleActSpellPresentation(candidate)?.invocation;
    return (
      invocation?.tag === "spellSlot" &&
      invocation.spellId === charmPersonSpellId &&
      invocation.slotLevel === 1
    );
  });
  if (act === undefined) throw new Error("Expected prepared Charm Person.");
  const submit = (fills: readonly BattleFill[]) =>
    resolveBattleRuntimeSubject({ session, subject: act.subject, fills });
  const targets = spellTargetListFill(
    hole(submit([]), "spellTargetList"),
    wizardId,
    charmPerson,
    [barbarianId],
  );
  const save = hole(submit([targets]), "savingThrowOutcome");
  return resolve(
    submit([
      targets,
      savingThrowOutcomeFill(save, [
        { targetId: barbarianId, succeeded: false, withoutRoll: true },
      ]),
    ]),
  );
}

function endTurn(session: BattleRuntimeSession, actorId: typeof barbarianId) {
  return resolve(
    resolveBattleRuntimeSubject({
      session,
      subject: { tag: "runtimeCommand", command: "endTurn", actorId },
      fills: [],
    }),
  );
}

function useRage(session: BattleRuntimeSession) {
  const procedureRef = session.context.characters
    .get(barbarianId)
    ?.unitProcedureOwnership.find(
      ({ unitId }) => unitId === "barbarian_rage",
    )?.procedureRef;
  const rage = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "unitFeature" && subject.procedureRef === procedureRef,
  );
  if (rage === undefined) throw new Error("Expected bound Rage act.");
  return resolve(
    resolveBattleRuntimeSubject({ session, subject: rage.subject, fills: [] }),
  );
}

function target(session: BattleRuntimeSession) {
  const creature = session.state.combatants.get(barbarianId);
  if (creature === undefined)
    throw new Error("Expected a Berserker combatant.");
  return creature;
}

function projection(session: BattleRuntimeSession) {
  const conditions = combatantConditions(BATTLE_WITHOUT_AURAS, target(session));
  return {
    charmed: hasCondition(conditions, "charmed"),
    frightened: hasCondition(conditions, "frightened"),
    poisoned: hasCondition(conditions, "poisoned"),
  };
}

function enterSustainAndExpireMindlessRage() {
  const outsideRage = castCharmPerson(mindlessRageBattle());
  expect(projection(outsideRage)).toEqual({
    charmed: true,
    frightened: true,
    poisoned: true,
  });

  const entered = useRage(endTurn(outsideRage, wizardId));
  expect(projection(entered)).toEqual({
    charmed: false,
    frightened: false,
    poisoned: true,
  });
  expect(
    conditionApplicationPreventedByOngoingFeatureImmunity(
      entered.state,
      target(entered),
      "frightened",
    ),
  ).toBe(true);

  const attemptedDuringRage = castCharmPerson(endTurn(entered, barbarianId));
  expect(projection(attemptedDuringRage)).toEqual(projection(entered));

  const extended = useRage(endTurn(attemptedDuringRage, wizardId));
  expect(target(extended).activeOngoingFeatureOccurrences.size).toBe(1);
  const nextWizard = endTurn(extended, barbarianId);
  expect(
    conditionApplicationPreventedByOngoingFeatureImmunity(
      nextWizard.state,
      target(nextWizard),
      "frightened",
    ),
  ).toBe(true);

  const expired = endTurn(endTurn(nextWizard, wizardId), barbarianId);
  expect(target(expired).activeOngoingFeatureOccurrences.size).toBe(0);
  expect(projection(expired)).toEqual(projection(entered));
  expect(
    conditionApplicationPreventedByOngoingFeatureImmunity(
      expired.state,
      target(expired),
      "frightened",
    ),
  ).toBe(false);
  expect(projection(castCharmPerson(expired)).charmed).toBe(true);
  return projection(expired);
}

defineSelectedIdentityReplayWitness({
  describeLabel:
    "Mindless Rage ends conditions on entry and grants immunity during Rage",
  taskId: "GH570-BARBARIAN-MINDLESS-RAGE",
  initialProjection: { charmed: false, frightened: true, poisoned: true },
  units: [
    {
      unitId: "barbarian_mindless_rage",
      procedures: [
        {
          actionName: "doEnterSustainAndExpireMindlessRage",
          discover: enterSustainAndExpireMindlessRage,
          projectionAfter: {
            charmed: false,
            frightened: false,
            poisoned: true,
          },
        },
      ],
    },
  ],
});

function existingCharm() {
  const session = castCharmPerson(mindlessRageBattle());
  const creature = target(session);
  const charm = creature.activeEffects.find(
    (effect) => effect.kind === "condition",
  );
  if (charm === undefined)
    throw new Error("Expected the source-owned Charm Person effect.");
  return { session, creature, charm };
}

test("Rage ends a suppressed Charmed contribution before suppression expires", () => {
  const { session, creature, charm } = existingCharm();
  const suppression = allocateBattleEffectOccurrenceForCreature({
    owner: creature,
    effect: {
      kind: "conditionImmunity",
      sourceCombatantId: wizardId,
      sourceProcedureRef: charm.sourceProcedureRef,
      condition: "charmed",
      expiresAt: {
        kind: "endOfTurn",
        combatantId: barbarianId,
        round: Round(2),
      },
    },
  });
  const suppressed = battleRuntimeSessionForTest({
    context: session.context,
    state: {
      ...session.state,
      combatants: new Map(session.state.combatants).set(barbarianId, {
        ...suppression.owner,
        activeEffects: [...creature.activeEffects, suppression.effect],
      }),
    },
  });
  expect(projection(suppressed).charmed).toBe(false);
  const firstBarbarianTurn = endTurn(suppressed, wizardId);
  const pastSuppression = (first: BattleRuntimeSession) =>
    endTurn(endTurn(endTurn(first, barbarianId), wizardId), barbarianId);
  expect(projection(pastSuppression(firstBarbarianTurn)).charmed).toBe(true);
  expect(projection(pastSuppression(useRage(firstBarbarianTurn))).charmed).toBe(
    false,
  );
});

test("ending condition contributions preserves independent siblings and their Concentration", () => {
  const { session: afflicted, creature, charm } = existingCharm();
  const caster = afflicted.state.combatants.get(wizardId);
  if (caster === undefined) throw new Error("Expected the caster.");
  const concentration = {
    effectKind: "spellEffect",
    sourceProcedureRef: charm.sourceProcedureRef,
  } as const;
  const combatants = new Map(afflicted.state.combatants).set(wizardId, {
    ...caster,
    concentration,
  });
  const compound = {
    ...charm,
    conditions: ["charmed", "poisoned"],
    speed: { kind: "zeroWhileCharmed" },
    end: { kind: "expiry" },
    expiresAt: {
      kind: "concentration",
      combatantId: wizardId,
      durationTicks: elapsedTimeTicks(10),
    },
  } as const;
  const compoundTarget: BattleCreatureState = {
    ...creature,
    activeEffects: [compound],
  };
  const state = {
    ...afflicted.state,
    combatants: combatants.set(barbarianId, compoundTarget),
  };

  const ended = battleAfterEndingConditionContributions(state, barbarianId, [
    "charmed",
    "frightened",
  ]);
  const remaining = ended.combatants.get(barbarianId);
  if (remaining === undefined)
    throw new Error("Expected the affected creature.");
  expect(remaining.activeEffects).toEqual([
    {
      ...compound,
      conditions: ["poisoned"],
      speed: null,
    },
  ]);
  const effective = combatantConditions(BATTLE_WITHOUT_AURAS, remaining);
  expect(hasCondition(effective, "incapacitated")).toBe(false);
  expect(hasCondition(effective, "poisoned")).toBe(true);
  expect(ended.combatants.get(wizardId)?.concentration).toEqual(concentration);
  const final = battleAfterEndingConditionContributions(ended, barbarianId, [
    "poisoned",
  ]);
  expect(final.combatants.get(wizardId)?.concentration).toBeNull();
});
