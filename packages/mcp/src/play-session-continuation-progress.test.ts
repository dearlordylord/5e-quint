import { asSent, bareId } from "./shown-question.test-support.ts";
import { describe, expect, test } from "vitest";
import { Result, Schema } from "effect";
import { characterId, combatantId } from "@dnd/battle-runtime";
import { D20Roll, Hp } from "@dnd/shared/types";
import { unitId } from "@dnd/shared/game-facts";
import { characterSheetId } from "@dnd/character-sheet-runtime";
import {
  FIENDISH_LEGACY_CHOICE_KEY,
  creationChoiceOptionId,
  finalizeCharacterDraft,
  type CharacterBuild,
  type UnitCatalog,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import {
  attackSubjectFromActs,
  attackTargetFill,
  attackRollFill,
  rolledDiceFill,
} from "../test-support/mcp-acceptance-scenarios.ts";
import {
  createMcpPlaySessionRoot,
  type McpPlaySessionRoot,
} from "./composition-root.ts";
import { reselectFighterMastery } from "../../character-sheet-runtime/src/mastery-retention.test-support.ts";
import { availableCharacterSession } from "./session-store.ts";
import { handleToolCall } from "./server.ts";
import { jsonContentPayload } from "./tool-content.ts";
import {
  BattleResolutionOutputSchema,
  BattleSessionOutputSchema,
} from "./battle-tool-output.ts";
import {
  encodePlaySessionContinuation,
  decodePlaySessionContinuation,
  parseContinuationGraph,
} from "./play-session-continuation-codec.ts";
import { encodeContinuationGraph } from "./continuation-graph.ts";
import { retainPlaySessionContinuation } from "./play-session-continuation.ts";
import { decodeDiceSeed } from "./dice-sampling-service.ts";

function value<A, E>(result: Result.Result<A, E>): A {
  if (Result.isFailure(result)) throw new Error(JSON.stringify(result.failure));
  return result.success;
}

const seed = value(
  decodeDiceSeed(["12345678", "87654321", "11223344", "55667788"]),
);

function restored(root: McpPlaySessionRoot): McpPlaySessionRoot {
  const graph = value(encodePlaySessionContinuation(root));
  return value(
    decodePlaySessionContinuation(
      root,
      seed,
      value(parseContinuationGraph(JSON.parse(JSON.stringify(graph)))),
    ),
  );
}

function tool(
  root: McpPlaySessionRoot,
  name: string,
  args: Readonly<Record<string, unknown>>,
) {
  const result = handleToolCall(root, name, args);
  if ("isError" in result) throw new Error(JSON.stringify(result));
  const current =
    name === "read_battle_state"
      ? result
      : handleToolCall(root, "read_battle_state", {});
  if ("isError" in current) throw new Error(JSON.stringify(current));
  return Schema.decodeUnknownSync(BattleSessionOutputSchema)(
    current.structuredContent,
  );
}

function envelope(root: McpPlaySessionRoot) {
  const output = tool(root, "read_battle_state", {});
  if (output.envelope === null)
    throw new Error("Expected an active Battle envelope.");
  return output.envelope;
}

function install(root: McpPlaySessionRoot, id: string, build: CharacterBuild) {
  const sheet = value(
    availableCharacterSession({
      characterId: characterSheetId(id),
      build,
      currentHp: Hp(10),
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
      companion: { tag: "none" },
      unitLibrary: root.unitLibrary,
      statBlockCatalog: root.statBlockCatalog,
    }),
  );
  root.sessionStore.characters.set(sheet);
  return sheet.characterId;
}

function finalizedBuild(
  input: Parameters<typeof completeSupportedProgressionDraft>[0],
): CharacterBuild {
  const result = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft(input),
    unitLibrary: input.unitLibrary,
  });
  if (result.tag !== "ready") throw new Error(JSON.stringify(result));
  return result.build;
}

function reactionWizard(unitLibrary: UnitCatalog): CharacterBuild {
  const spellbook = [
    "detect_magic",
    "mage_armor",
    "magic_missile",
    "shield",
    "sleep",
    "thunderwave",
    "chromatic_orb",
    "scorching_ray",
    "mirror_image",
    "misty_step",
    "acid_arrow",
    "shatter",
    "fireball",
    "counterspell",
  ];
  const prepared = [
    "mage_armor",
    "magic_missile",
    "shield",
    "chromatic_orb",
    "scorching_ray",
    "misty_step",
    "acid_arrow",
    "fireball",
    "counterspell",
  ];
  return finalizedBuild({
    draftId: "draft:continuation-reaction-wizard",
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_wizard"), 5),
    fixtureOptionIds: ({ unitId: source, choiceKey }) => {
      if (
        source === "wizard_evocation_savant" &&
        choiceKey === "wizard_spellbook_choices"
      )
        return ["continual_flame", "burning_hands"].map(creationChoiceOptionId);
      if (source !== "class_wizard") return undefined;
      if (choiceKey === "wizard_spellbook_choices")
        return spellbook.map(creationChoiceOptionId);
      if (choiceKey === "wizard_prepared_spell_choices")
        return prepared.map(creationChoiceOptionId);
      return undefined;
    },
  });
}

type Frontier = ReturnType<typeof envelope>["frontier"];
function reaction(
  frontier: Extract<Frontier, { kind: "interruptDecision" }>,
  reactor: string,
) {
  const candidate = frontier.choices.find(
    (candidate) =>
      candidate.choice.kind === "nestedProcedure" &&
      candidate.choice.subject.tag === "runtimeCommand" &&
      candidate.choice.subject.command === "castTriggeredReactionSpell" &&
      candidate.choice.subject.reactorId === reactor,
  );
  if (candidate?.choice.kind !== "nestedProcedure")
    throw new Error("Expected a nested reaction choice.");
  const subject = candidate.choice.subject;
  if (
    subject.tag !== "runtimeCommand" ||
    subject.command !== "castTriggeredReactionSpell"
  )
    throw new Error("Expected a triggered reaction Spell.");
  return { subject, initialHoles: candidate.choice.initialHoles };
}

describe("MCP continuation progress", () => {
  test("reopens a Reckless spell attack waiting for Shield", () => {
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    const casterId = "reckless-caster";
    const targetId = "shield-caster";
    const caster = install(
      root,
      "character:reckless-spell",
      finalizedBuild({
        draftId: "draft:reckless-spell",
        unitLibrary: root.unitLibrary,
        speciesUnitId: unitId("species_tiefling"),
        progression: testProgression(
          root.unitLibrary,
          unitId("class_barbarian"),
          2,
        ),
        fixtureOptionIds: ({ choiceKey }) =>
          choiceKey === FIENDISH_LEGACY_CHOICE_KEY
            ? [creationChoiceOptionId("chthonic")]
            : undefined,
      }),
    );
    const target = install(
      root,
      "character:reckless-spell-target",
      reactionWizard(root.unitLibrary),
    );
    const opening = tool(root, "start_battle", {
      battleId: "reckless-spell",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants: [
        {
          kind: "characterSession",
          characterId: caster,
          combatantId: casterId,
          initiative: 20,
          ammunitionStocks: [],
        },
        {
          kind: "characterSession",
          characterId: target,
          combatantId: targetId,
          initiative: 10,
          ammunitionStocks: [],
        },
      ],
    }).envelope?.frontier;
    if (opening?.kind !== "acts") throw new Error("Expected spell choices.");
    const act = opening.acts.find(
      (candidate) =>
        candidate.presentation?.kind === "spell" &&
        candidate.presentation.invocation?.spellId === "chill_touch",
    );
    const targetHole = act?.initialHoles.find(
      (hole) => hole.kind === "targetChoice",
    );
    const request = targetHole?.spellTargetSpatialFactRequest;
    if (act === undefined || targetHole === undefined || request === undefined)
      throw new Error("Expected the Chill Touch target.");
    const selected = tool(root, "fill_battle_hole", {
      subject: act.subject,
      fill: asSent(root, {
        kind: "targetChoice",
        holeId: targetHole.holeId,
        value: targetId,
        spatialFacts: [
          {
            kind: "spellTarget",
            casterId,
            targetId,
            sourceProcedureRef: request.sourceProcedureRef,
          },
        ],
      }),
    }).envelope?.frontier;
    if (selected?.kind !== "holes")
      throw new Error("Expected a Spell Attack Roll.");
    const roll = selected.holes.find((hole) => hole.kind === "attackRoll");
    const activation = roll?.ongoingFeatureActivations?.[0];
    if (roll === undefined || activation === undefined)
      throw new Error("Expected the Reckless Attack offer.");
    expect(activation.rollMode).toBe("normal");
    const fill = attackRollFill(14, 10);
    const beforeSave = tool(root, "fill_battle_hole", {
      subject: selected.replaySubject,
      fill: asSent(root, {
        ...fill,
        holeId: roll.holeId,
        value: {
          ...fill.value,
          activatedOngoingFeatureProcedureRef: activation.procedureRef,
        },
      }),
    }).envelope?.frontier;
    if (beforeSave?.kind !== "interruptDecision")
      throw new Error("Expected Shield after the spell hits.");
    const reopened = restored(root);
    const afterSave = envelope(reopened).frontier;
    expect(afterSave).toEqual(beforeSave);
    if (afterSave.kind !== "interruptDecision")
      throw new Error("Expected the reopened Shield decision.");
    const shield = reaction(afterSave, targetId);
    const afterShield = tool(reopened, "fill_battle_hole", {
      subject: selected.replaySubject,
      fill: asSent(reopened, {
        kind: "interruptDecision",
        holeId: afterSave.decisionHole.holeId,
        value: {
          kind: "resolve",
          responderId: targetId,
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: shield.subject.procedureRef,
            fills: [],
          },
        },
      }),
    });
    expect(afterShield.envelope?.frontier.kind).toBe("acts");
    const attacker = reopened.sessionStore.battleSession?.state.combatants.get(
      combatantId(casterId),
    );
    expect(
      attacker?.activeOngoingFeatureOccurrences.has(activation.procedureRef),
    ).toBe(true);
  });

  test("restores a Long Rest mastery selection into the session store", () => {
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    const characterId = install(
      root,
      "character:mastery-retention",
      finalizedBuild({
        draftId: "draft:continuation-mastery-fighter",
        unitLibrary: root.unitLibrary,
        progression: testProgression(
          root.unitLibrary,
          unitId("class_fighter"),
          1,
        ),
      }),
    );
    const sheet = root.sessionStore.characters.get(characterId);
    if (sheet?.tag !== "available")
      throw new Error("Expected an available Fighter.");
    const rested = reselectFighterMastery(sheet, root.unitLibrary);
    root.sessionStore.characters.set(rested);
    expect(restored(root).sessionStore.characters.get(characterId)).toEqual(
      rested,
    );
  });

  test("retains consumed initiative swaps before finalizing through MCP", () => {
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    const characterId = install(
      root,
      "character:synthetic-codec-alert",
      finalizedBuild({
        draftId: "draft:continuation-alert-fighter",
        unitLibrary: root.unitLibrary,
        backgroundUnitId: unitId("background_criminal"),
        progression: testProgression(
          root.unitLibrary,
          unitId("class_fighter"),
          1,
        ),
      }),
    );
    tool(root, "start_battle", {
      battleId: "synthetic-codec-initiative",
      initiativeMode: "initialSetup",
      companionAdmissions: [],
      initialCombatants: [
        {
          kind: "characterSession",
          characterId,
          combatantId: "alert-source",
          initiative: 10,
          ammunitionStocks: [],
        },
        {
          kind: "statBlock",
          statBlockId: "stat_block_goblin_warrior",
          combatantId: "willing-ally",
          initiative: 8,
          ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
          admissionSource: { kind: "encounterParticipant" },
        },
      ],
    });
    const args = {
      operation: {
        kind: "applyInitiativeSwap",
        sourceId: "alert-source",
        candidateId: "willing-ally",
        candidateWitness: { tag: "willingAlly" },
      },
    };
    tool(root, "battle_lifecycle", args);
    const copy = restored(root);
    const repeat = handleToolCall(copy, "battle_lifecycle", args);
    expect("isError" in repeat && repeat.isError).toBe(true);
    expect(repeat).toEqual(handleToolCall(root, "battle_lifecycle", args));
    expect(
      tool(copy, "battle_lifecycle", {
        operation: { kind: "finalizeInitialInitiativeSetup" },
      }),
    ).toEqual(
      tool(root, "battle_lifecycle", {
        operation: { kind: "finalizeInitialInitiativeSetup" },
      }),
    );
    expect(envelope(copy).checkpoint.turnOrder).toEqual([
      "willing-ally",
      "alert-source",
    ]);
  });

  test("reopens the second Scorching Ray's damage after Cutting Words", () => {
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    const wizard = install(
      root,
      "character:ray-wizard",
      reactionWizard(root.unitLibrary),
    );
    const bard = install(
      root,
      "character:ray-bard",
      finalizedBuild({
        draftId: "draft:ray-lore-bard",
        standardArrayAssignment: {
          str: 12,
          dex: 14,
          con: 13,
          int: 8,
          wis: 10,
          cha: 15,
        },
        unitLibrary: root.unitLibrary,
        progression: testProgression(root.unitLibrary, unitId("class_bard"), 3),
      }),
    );
    const opened = tool(root, "start_battle", {
      battleId: "battle:ray-continuation",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants: [
        {
          kind: "characterSession",
          characterId: wizard,
          combatantId: "ray-wizard",
          initiative: 20,
          ammunitionStocks: [],
        },
        {
          kind: "characterSession",
          characterId: bard,
          combatantId: "ray-bard",
          initiative: 10,
          ammunitionStocks: [],
        },
      ],
    });
    if (opened.envelope?.frontier.kind !== "acts")
      throw new Error("Expected the Wizard's available Acts.");
    const ray = opened.envelope.frontier.acts.find(
      ({ presentation }) =>
        presentation.kind === "spell" &&
        presentation.invocation.spellId === "scorching_ray" &&
        presentation.invocation.tag === "spellSlot" &&
        presentation.invocation.slotLevel === 2,
    );
    if (ray === undefined || ray.presentation.kind !== "spell")
      throw new Error("Expected an admitted level 2 Scorching Ray.");
    const sourceProcedureRef = ray.presentation.procedureRef;
    const subject = ray.subject;
    const ordinary = (session: McpPlaySessionRoot) => {
      const frontier = envelope(session).frontier;
      if (frontier.kind !== "holes") throw new Error("Expected ray input.");
      return frontier;
    };
    for (let rayIndex = 0; rayIndex < 3; rayIndex++) {
      const current = rayIndex === 0 ? null : ordinary(root);
      const holes = current?.holes ?? ray.initialHoles;
      const target = holes.find((hole) => hole.kind === "targetChoice");
      if (target === undefined) throw new Error("Expected a ray target.");
      tool(root, "fill_battle_hole", {
        subject: current?.replaySubject ?? subject,
        fill: asSent(root, {
          kind: "targetChoice",
          holeId: target.holeId,
          value: "ray-bard",
          spatialFacts: [
            {
              kind: "spellTarget",
              casterId: "ray-wizard",
              targetId: "ray-bard",
              sourceProcedureRef,
              distanceFeet: 30,
            },
            {
              kind: "rangedAttackEnemyProximity",
              attackerId: "ray-wizard",
              procedureRef: sourceProcedureRef,
              enemies: [],
            },
          ],
        }),
      });
    }
    const attack = (session: McpPlaySessionRoot) => {
      const frontier = ordinary(session);
      const roll = frontier.holes.find((hole) => hole.kind === "attackRoll");
      if (roll === undefined) throw new Error("Expected a ray attack roll.");
      tool(session, "fill_battle_hole", {
        subject: frontier.replaySubject,
        fill: asSent(session, {
          ...attackRollFill(24, 19),
          holeId: roll.holeId,
        }),
      });
      return roll.holeId;
    };
    const reactionWindow = () => {
      const frontier = envelope(root).frontier;
      if (
        frontier.kind !== "interruptDecision" ||
        frontier.trigger !== "attackHit"
      )
        throw new Error("Expected a Reaction to this ray's hit.");
      const choice = frontier.choices.find(
        ({ choice }) =>
          choice.kind === "reactionModifier" &&
          choice.responderId === "ray-bard" &&
          choice.modifier.kind === "attackRollReduction",
      )?.choice;
      if (choice?.kind !== "reactionModifier")
        throw new Error("Expected the Bard's Cutting Words choice.");
      const reduction = choice.modifier.reduction;
      if (reduction.kind !== "rolled" || !("spends" in reduction))
        throw new Error("Expected Cutting Words to spend a rolled resource.");
      return {
        decisionHole: frontier.decisionHole,
        choice,
        resourcePoolRef: reduction.spends.resourcePoolRef,
      };
    };
    const damage = (session: McpPlaySessionRoot) => {
      const frontier = ordinary(session);
      const hole = frontier.holes.find((hole) => hole.kind === "rolledDice");
      if (hole === undefined) throw new Error("Expected a ray damage roll.");
      tool(session, "fill_battle_hole", {
        subject: frontier.replaySubject,
        fill: asSent(session, rolledDiceFill(hole.holeId, [[1, 1]])),
      });
      return hole.holeId;
    };
    const firstRoll = attack(root);
    const first = reactionWindow();
    const usesRemaining = (session: McpPlaySessionRoot) => {
      const combatant = envelope(session).checkpoint.combatants.find(
        ({ combatantId }) => combatantId === "ray-bard",
      );
      const pool =
        combatant?.origin.kind === "character"
          ? combatant.origin.resources.find(
              ({ resourcePoolRef }) =>
                resourcePoolRef === first.resourcePoolRef,
            )
          : undefined;
      if (pool?.usage !== "limited")
        throw new Error("Expected the Bard's limited Cutting Words resource.");
      return pool.usesRemaining;
    };
    const beforeDecline = usesRemaining(root);
    expect(beforeDecline).toBeGreaterThanOrEqual(2);
    tool(root, "fill_battle_hole", {
      subject,
      fill: asSent(root, {
        kind: "interruptDecision",
        holeId: first.decisionHole.holeId,
        value: { kind: "decline", responderId: "ray-bard" },
      }),
    });
    const afterDecline = usesRemaining(root);
    expect(afterDecline).toBe(beforeDecline);
    const firstDamage = damage(root);
    const secondRoll = attack(root);
    expect(secondRoll).not.toBe(firstRoll);
    const second = reactionWindow();
    expect(second.resourcePoolRef).toBe(first.resourcePoolRef);
    expect(usesRemaining(root)).toBe(afterDecline);
    const reduction = second.choice.initialHoles.find(
      (hole) => hole.kind === "rolledDice",
    );
    if (reduction === undefined)
      throw new Error("Expected the Cutting Words die.");
    tool(root, "fill_battle_hole", {
      subject,
      fill: asSent(root, {
        kind: "interruptDecision",
        holeId: second.decisionHole.holeId,
        value: {
          kind: "resolve",
          responderId: "ray-bard",
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: second.choice.modifier.procedureRef,
            modifierKind: "attackRollReduction",
            fills: [rolledDiceFill(reduction.holeId, [[1]])],
          },
        },
      }),
    });
    const pendingDamage = ordinary(root);
    const pendingHole = pendingDamage.holes.find(
      (hole) => hole.kind === "rolledDice",
    );
    if (pendingHole === undefined)
      throw new Error("Expected the second ray's damage.");
    expect(pendingHole.holeId).not.toBe(firstDamage);

    function retainedRay(session: McpPlaySessionRoot) {
      const { battle } = value(retainPlaySessionContinuation(session));
      if (battle.tag !== "activeBattle")
        throw new Error("Expected an active retained Battle.");
      return battle.battle;
    }
    const copy = restored(root);
    for (const session of [root, copy]) {
      expect(usesRemaining(session)).toBe(afterDecline - 1);
      const retained = retainedRay(session);
      expect(retained.pending?.frontier).toMatchObject({
        kind: "spellAttackSequenceHoles",
        holeIds: [bareId(pendingHole.holeId)],
      });
      const state = retained.sessions[retained.currentSession]?.state;
      if (state === undefined)
        throw new Error("Expected the retained Battle state.");
      expect(state.interruptStack.at(-1)).toMatchObject({
        kind: "replayContinuation",
        continuation: {
          kind: "replay",
          spellAttackSequenceProgress: { partIndex: 1 },
        },
      });
      expect(state.combatants.get(combatantId("ray-bard"))).toMatchObject({
        hp: Hp(8),
        reactionAvailable: false,
      });
    }
    expect(ordinary(copy)).toEqual(pendingDamage);
    expect(damage(copy)).toBe(pendingHole.holeId);
    const thirdRoll = attack(copy);
    expect([firstRoll, secondRoll]).not.toContain(thirdRoll);
    damage(copy);
    expect(envelope(copy).frontier.kind).toBe("acts");
    expect(usesRemaining(copy)).toBe(afterDecline - 1);
    const settled = retainedRay(copy);
    expect(settled.pending).toBeNull();
    expect(
      settled.sessions[settled.currentSession]?.state.combatants.get(
        combatantId("ray-bard"),
      ),
    ).toMatchObject({ hp: Hp(4), reactionAvailable: false });
  });

  test("reopens an accepted Reckless object attack and settles its damage once through MCP", () => {
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    const barbarian = install(
      root,
      "character:reckless-object",
      finalizedBuild({
        draftId: "draft:reckless-object",
        unitLibrary: root.unitLibrary,
        backgroundUnitId: unitId("background_criminal"),
        progression: testProgression(
          root.unitLibrary,
          unitId("class_barbarian"),
          2,
        ),
        fixtureOptionIds: ({ choiceKey }) => {
          if (choiceKey === "equipment_purchase")
            return [creationChoiceOptionId("weapon_longsword")];
          if (
            choiceKey === "class_equipment_choice" ||
            choiceKey === "background_equipment_choice"
          )
            return [creationChoiceOptionId("option_b")];
          if (choiceKey === "weapon_mastery_options")
            return ["weapon_spear", "weapon_greataxe"].map(
              creationChoiceOptionId,
            );
          return undefined;
        },
        standardArrayAssignment: {
          str: 15,
          dex: 14,
          con: 13,
          int: 8,
          wis: 12,
          cha: 10,
        },
      }),
    );
    const actorId = "reckless-attacker";
    const objectId = "training-dummy";
    const started = tool(root, "start_battle", {
      battleId: "battle:reckless-object-codec",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants: [
        {
          kind: "characterSession",
          characterId: barbarian,
          combatantId: actorId,
          initiative: 20,
          ammunitionStocks: [],
        },
        {
          kind: "statBlock",
          statBlockId: "stat_block_goblin_warrior",
          combatantId: "goblin",
          initiative: 10,
          ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
          admissionSource: { kind: "encounterParticipant" },
        },
      ],
    });
    const initial = started.envelope?.frontier;
    if (initial?.kind !== "acts") throw new Error("Expected Battle acts.");
    const attack = initial.acts.find(
      ({ subject, summary }) =>
        subject.tag === "action" &&
        subject.action === "attack" &&
        subject.actorId === actorId &&
        summary === "Take the Attack action with Longsword.",
    );
    const target = attack?.initialHoles.find(
      (hole) => hole.kind === "targetChoice",
    );
    if (attack === undefined || target?.attack?.acceptsObjectTarget !== true)
      throw new Error("Expected the Longsword to admit an object target.");
    const objectFill = {
      kind: "objectTargetChoice",
      holeId: target.holeId,
      value: objectId,
      spatialFacts: [
        {
          kind: "attackObjectTarget",
          actorId,
          objectId,
          range: { kind: "meleeReach" },
          attackerCanSeeObject: true,
          cover: "none",
          armorClass: 15,
          damageDisposition: { kind: "hitPoints", hitPoints: 30 },
        },
      ],
    };
    const unarmed = initial.acts.find(
      ({ subject, summary }) =>
        subject.tag === "action" &&
        subject.action === "attack" &&
        subject.actorId === actorId &&
        summary === "Take the Attack action with Unarmed Strike.",
    );
    const unarmedTarget = unarmed?.initialHoles.find(
      (hole) => hole.kind === "targetChoice",
    );
    if (unarmed === undefined || unarmedTarget === undefined)
      throw new Error("Expected an unarmed attack target Hole.");
    expect(unarmedTarget.holeId).toBe(target.holeId);
    expect(unarmedTarget.attack?.acceptsObjectTarget).toBeUndefined();
    const rejected = handleToolCall(root, "fill_battle_hole", {
      subject: unarmed.subject,
      fill: asSent(root, objectFill),
    });
    expect(rejected).toMatchObject({ isError: true });
    expect(jsonContentPayload(rejected)).toMatchObject({
      details: { code: "BATTLE_FILL_KIND_MISMATCH" },
    });

    const afterTarget = tool(root, "fill_battle_hole", {
      subject: attack.subject,
      fill: asSent(root, objectFill),
    });
    const attackFrontier = afterTarget.envelope?.frontier;
    if (attackFrontier?.kind !== "holes")
      throw new Error("Expected the object attack roll frontier.");
    const roll = attackFrontier.holes.find(
      (hole) => hole.kind === "attackRoll",
    );
    if (roll === undefined || !("attack" in roll))
      throw new Error("Expected the object weapon attack roll hole.");
    const reckless = roll.ongoingFeatureActivations?.find(
      ({ rollMode }) => rollMode === "advantage",
    );
    if (reckless === undefined)
      throw new Error("Expected the offered Reckless Attack activation.");
    const rollFill = attackRollFill(18, 13, "advantage");
    const afterRoll = tool(root, "fill_battle_hole", {
      subject: attackFrontier.replaySubject,
      fill: asSent(root, {
        ...rollFill,
        holeId: roll.holeId,
        value: {
          ...rollFill.value,
          activatedOngoingFeatureProcedureRef: reckless.procedureRef,
        },
      }),
    });
    const damageFrontier = afterRoll.envelope?.frontier;
    if (damageFrontier?.kind !== "holes")
      throw new Error("Expected the object damage frontier.");
    const damage = damageFrontier.holes.find(
      (hole) => hole.kind === "rolledDice",
    );
    if (damage === undefined) throw new Error("Expected the damage roll.");

    const retained = value(retainPlaySessionContinuation(root));
    const active = retained.battle;
    if (active.tag !== "activeBattle" || active.selectionId === null)
      throw new Error("Expected retained Battle selection ownership.");
    const battle = active.battle;
    const pending = battle.pending;
    const saved = battle.sessions[battle.currentSession];
    if (pending === null || saved === undefined)
      throw new Error("Expected the pending object attack archive.");
    expect(saved.state.subjectResolutionPhase).toEqual({
      kind: "subjectSelection",
    });
    const recordedRoll = pending.fills.find(
      (fill) => fill.kind === "attackRoll",
    );
    const recordedTarget = pending.fills
      .find((fill) => fill.kind === "objectTargetChoice")
      ?.spatialFacts.find((fact) => fact.kind === "attackObjectTarget");
    if (recordedRoll === undefined || recordedTarget === undefined)
      throw new Error("Expected the retained object target and original roll.");
    const forgedCurrentSession = battle.sessions.length;
    const forged = value(
      encodeContinuationGraph(root, {
        ...retained,
        battle: {
          ...active,
          battle: {
            ...battle,
            currentSession: forgedCurrentSession,
            pending: { ...pending, currentSession: forgedCurrentSession },
            sessions: [
              ...battle.sessions,
              {
                ...saved,
                state: {
                  ...saved.state,
                  subjectResolutionPhase: {
                    kind: "subjectContinuation",
                    subject: pending.subject,
                    acceptedOrdinaryObjectAttackRoll: {
                      target: recordedTarget,
                      roll: recordedRoll.value,
                      effectiveRoll: {
                        ...recordedRoll.value,
                        total: 25,
                        d20TestRoll: {
                          tag: "multiple",
                          first: D20Roll.make(20),
                          second: D20Roll.make(13),
                          rollMode: "advantage",
                        },
                      },
                    },
                  },
                },
              },
            ],
          },
        },
      }),
    );
    expect(
      decodePlaySessionContinuation(
        root,
        seed,
        value(parseContinuationGraph(JSON.parse(JSON.stringify(forged)))),
      ),
    ).toEqual(
      Result.fail(
        "Saved pending Battle transaction differs from its replayed predecessor.",
      ),
    );

    const reopened = restored(root);
    expect(envelope(reopened).frontier).toEqual(damageFrontier);
    expect(value(retainPlaySessionContinuation(reopened)).battle).toMatchObject(
      {
        tag: "activeBattle",
        selectionId: active.selectionId,
      },
    );
    const occurrence = (session: McpPlaySessionRoot) =>
      session.sessionStore.battleSession?.state.combatants
        .get(combatantId(actorId))
        ?.activeOngoingFeatureOccurrences.get(reckless.procedureRef);
    expect(occurrence(root)).toBeUndefined();
    expect(occurrence(reopened)).toBeUndefined();

    const damageArgs = {
      subject: damageFrontier.replaySubject,
      fill: rolledDiceFill(damage.holeId, [[4]]),
    };
    const settle = (session: McpPlaySessionRoot) => {
      const result = handleToolCall(session, "fill_battle_hole", damageArgs);
      if ("isError" in result) throw new Error(JSON.stringify(result));
      return Schema.decodeUnknownSync(BattleResolutionOutputSchema)(
        result.structuredContent,
      );
    };
    const settled = settle(reopened);
    expect(settled).toEqual(settle(root));
    if (settled.result.tag !== "resolved")
      throw new Error("Expected object damage to settle.");
    expect(settled.result.objectDamages).toHaveLength(1);
    const [outcome] = settled.result.objectDamages ?? [];
    if (outcome?.kind !== "hitPoints")
      throw new Error("Expected damage to the object's Hit Points.");
    expect(outcome.objectId).toBe(objectId);
    expect(outcome.priorHitPoints).toBe(30);
    expect(outcome.effectiveDamage).toBeGreaterThan(0);
    expect(outcome.nextHitPoints).toBe(30 - outcome.effectiveDamage);
    const expectedOccurrence = occurrence(root);
    expect(expectedOccurrence).toMatchObject({ kind: "turnBoundary" });
    expect(occurrence(reopened)).toEqual(expectedOccurrence);
    expect(
      reopened.sessionStore.battleSession?.state.currentTurnResources
        .attackRollMadeThisTurn,
    ).toBe(true);
    expect(value(retainPlaySessionContinuation(reopened)).battle).toMatchObject(
      {
        tag: "activeBattle",
        selectionId: null,
      },
    );
    expect(
      handleToolCall(reopened, "fill_battle_hole", damageArgs),
    ).toMatchObject({ isError: true });
  });

  test("resumes a nested reaction and its parent damage through MCP without resetting resources", () => {
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    const first = install(
      root,
      "character:synthetic-codec-shield",
      reactionWizard(root.unitLibrary),
    );
    const second = install(
      root,
      "character:synthetic-codec-counterspell",
      reactionWizard(root.unitLibrary),
    );
    const shieldCaster = {
      kind: "characterSession" as const,
      characterId: first,
      combatantId: "shield-caster",
      initiative: 10,
      ammunitionStocks: [],
    };
    tool(root, "start_battle", {
      battleId: "synthetic-codec-nested",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants: [
        {
          kind: "statBlock",
          statBlockId: "stat_block_goblin_warrior",
          combatantId: "attacker",
          initiative: 20,
          ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
          admissionSource: { kind: "encounterParticipant" },
        },
        shieldCaster,
        {
          kind: "characterSession",
          characterId: second,
          combatantId: "counter-caster",
          initiative: 5,
          ammunitionStocks: [],
        },
      ],
    });
    const beforeRetirement = value(retainPlaySessionContinuation(root)).battle;
    const preRetirementSession =
      beforeRetirement.tag === "activeBattle"
        ? beforeRetirement.battle.sessions[
            beforeRetirement.battle.currentSession
          ]
        : undefined;
    if (preRetirementSession === undefined)
      throw new Error("Expected the Battle before retiring the Shield caster.");
    tool(root, "battle_lifecycle", {
      operation: {
        kind: "removeCombatant",
        combatantId: shieldCaster.combatantId,
      },
    });
    const readmitted = tool(root, "battle_lifecycle", {
      operation: { kind: "addCombatant", combatant: shieldCaster },
    });
    const subject = attackSubjectFromActs(readmitted, "attacker", "Scimitar");
    tool(root, "fill_battle_hole", {
      subject,
      fill: asSent(root, attackTargetFill(subject, "shield-caster")),
    });
    tool(root, "fill_battle_hole", {
      subject,
      fill: asSent(root, attackRollFill(14, 10)),
    });
    const firstFrontier = envelope(root).frontier;
    if (firstFrontier.kind !== "interruptDecision")
      throw new Error("Expected a Shield reaction frontier.");
    const shield = reaction(firstFrontier, "shield-caster");
    const factsHole = shield.initialHoles.find(
      (hole) => hole.kind === "targetSpatialFacts",
    );
    if (factsHole === undefined)
      throw new Error("Expected reaction trigger facts.");
    const counterSource = root.sessionStore.battleSession?.context.characters
      .get(combatantId("counter-caster"))
      ?.spellPresentationSources.find(
        (source) => source.invocation.spell.id === unitId("counterspell"),
      );
    if (counterSource === undefined)
      throw new Error("Expected the selected Counterspell procedure.");
    tool(root, "fill_battle_hole", {
      subject,
      fill: asSent(root, {
        kind: "interruptDecision",
        holeId: firstFrontier.decisionHole.holeId,
        value: {
          kind: "resolve",
          responderId: "shield-caster",
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: shield.subject.procedureRef,
            fills: [
              {
                kind: "targetSpatialFacts",
                holeId: factsHole.holeId,
                spatialFacts: [
                  {
                    kind: "spellCasterWithinReactionRange",
                    reactorId: "counter-caster",
                    casterId: "shield-caster",
                    sourceProcedureRef: counterSource.procedureRef,
                    rangeFeet: 60,
                    reactorCanSeeCaster: true,
                  },
                ],
              },
            ],
          },
        },
      }),
    });
    const nested = envelope(root).frontier;
    if (nested.kind !== "interruptDecision")
      throw new Error("Expected a nested Counterspell frontier.");
    const counter = reaction(nested, "counter-caster");
    const save = counter.initialHoles.find(
      (hole) => hole.kind === "savingThrowOutcome",
    );
    if (save === undefined)
      throw new Error("Expected a Counterspell saving throw.");

    const retained = value(retainPlaySessionContinuation(root));
    if (
      retained.battle.tag !== "activeBattle" ||
      retained.battle.selectionId === null
    )
      throw new Error("Expected the canonical pending Battle graph.");
    const continuation = retained.battle.battle;
    let outerAttack = continuation.pending;
    while (outerAttack !== null && outerAttack.completion.parent !== null) {
      outerAttack = outerAttack.completion.parent;
    }
    const archiveIndex = outerAttack?.baseSession;
    const archive =
      archiveIndex === undefined
        ? undefined
        : continuation.sessions[archiveIndex];
    const casterId = combatantId(shieldCaster.combatantId);
    const caster = archive?.state.combatants.get(casterId);
    if (
      archive === undefined ||
      archiveIndex === continuation.currentSession ||
      continuation.checkpointLinks.some(
        ({ session }) => session === archiveIndex,
      ) ||
      caster?.origin.kind !== "character"
    )
      throw new Error(
        "Expected a distinct replay base before the attack's first checkpoint.",
      );
    const admission = caster.origin;
    const retiredOrigin =
      preRetirementSession.state.combatants.get(casterId)?.origin;
    if (retiredOrigin?.kind !== "character")
      throw new Error("Expected the Shield caster before retirement.");
    expect(retiredOrigin.characterId).toBe(admission.characterId);
    expect(retiredOrigin.execution.scopeRef).not.toBe(
      admission.execution.scopeRef,
    );
    const missingSheetArchive = {
      ...archive,
      state: {
        ...archive.state,
        combatants: new Map(archive.state.combatants).set(casterId, {
          ...caster,
          origin: {
            ...admission,
            characterId: characterId("character:missing-opening-sheet"),
          },
        }),
      },
    };
    for (const { changedArchive, failure } of [
      {
        changedArchive: missingSheetArchive,
        failure: "no attached opening Sheet",
      },
      {
        changedArchive: preRetirementSession,
        failure: `Saved Battle replay admission is contradictory for ${casterId}.`,
      },
    ]) {
      const changed = value(
        encodeContinuationGraph(root, {
          ...retained,
          battle: {
            ...retained.battle,
            battle: {
              ...continuation,
              sessions: continuation.sessions.map((session, index) =>
                index === archiveIndex ? changedArchive : session,
              ),
            },
          },
        }),
      );
      expect(decodePlaySessionContinuation(root, seed, changed)).toEqual(
        Result.fail(expect.stringContaining(failure)),
      );
    }
    const copy = restored(root);
    const counterFill = {
      kind: "interruptDecision",
      holeId: nested.decisionHole.holeId,
      value: {
        kind: "resolve",
        responderId: "counter-caster",
        choice: {
          kind: "castTriggeredReactionSpell",
          procedureRef: counter.subject.procedureRef,
          fills: [
            {
              kind: "savingThrowOutcome",
              holeId: save.holeId,
              value: {
                outcomes: [
                  {
                    targetId: "shield-caster",
                    succeeded: false,
                    withoutRoll: true,
                  },
                ],
              },
            },
          ],
        },
      },
    };
    expect(
      tool(copy, "fill_battle_hole", {
        subject: shield.subject,
        fill: asSent(copy, counterFill),
      }),
    ).toEqual(
      tool(root, "fill_battle_hole", {
        subject: shield.subject,
        fill: asSent(root, counterFill),
      }),
    );
    const damage = envelope(copy).frontier;
    if (damage.kind !== "holes")
      throw new Error("Expected the parent damage frontier.");
    const damageHole = damage.holes.find((hole) => hole.kind === "rolledDice");
    if (damageHole === undefined)
      throw new Error("Expected parent damage dice.");
    const damageCopy = restored(copy);
    const damageArgs = {
      subject,
      fill: rolledDiceFill(damageHole.holeId, [[3]]),
    };
    expect(tool(damageCopy, "fill_battle_hole", damageArgs)).toEqual(
      tool(root, "fill_battle_hole", damageArgs),
    );
    expect(envelope(damageCopy).frontier.kind).toBe("acts");
    const counterCaster = envelope(damageCopy).checkpoint.combatants.find(
      (creature) => creature.combatantId === "counter-caster",
    );
    expect(counterCaster).toMatchObject({
      reactionAvailable: false,
      origin: {
        kind: "character",
        spellcasting: {
          spellSlots: expect.arrayContaining([
            expect.objectContaining({ spellLevel: 3, expended: 1 }),
          ]),
        },
      },
    });
  });
});
