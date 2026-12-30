import { workflowInputExamples } from "./workflow-input-examples.ts";
import { Match } from "effect";
import {
  OPPORTUNITY_ATTACK_DECISION_INSTRUCTION,
  OPPORTUNITY_ATTACK_REACH_INSTRUCTION,
  SAME_NAME_ATTACKS_INSTRUCTION,
} from "./battle-table-fact-instructions.ts";
import type { McpToolSurface } from "./mcp-tool-surface.ts";

export function workflowGuide(toolSurface: McpToolSurface) {
  const {
    characterMutation,
    characterQuery,
    lifecycle,
    fillOperation,
    resolveOperation,
    battleInputLocation,
    opportunityAttackDecision,
  } = workflowTools(toolSurface);
  return {
    lifecycle: [
      "Call list_catalog_units for Unit ids (inspect_catalog_unit reads Unit details), list_stat_blocks for Stat Block ids (inspect_stat_block reads combat details), or create_character_draft to discover currently legal character choices.",
      "Call create_character_draft, then follow creationInputs[].fillSchema and preserve kind and holeId. For progression, copy class Unit ids from the hole's classes in level order, starting at level 1.",
      "After every accepted apply_character_creation_choices call, use the returned storedDraft.revision as the next expectedRevision.",
      "Creation asks one loadout question for each slot (armor, shield, weapon) that an owned item fits. Its options are each owned catalog item that fits the slot, and a weapon once for each grip it offers; option none leaves the slot empty. A Shield beside a weapon held two-handed is refused. An answer closes its slot; change the loadout later with setEquipmentLoadout. Answer loadout after the equipment purchase, so the purchased items are options too.",
      "Call finalize_character only when finalization.tag is ready or after holes are complete.",
      `After finalization, call ${characterMutation} with setEquipmentLoadout to select or clear owned armor, shield, or weapon references before start_battle; pass references from finalization.build.equipment.owned, omit a slot to retain it, and use null to clear it. Standard finalization stores weapon references in the main slot; passing that main:<unitId> reference as offHandWeapon is the canonical off-hand workflow, and the adapter rekeys it to off:<unitId> before validation. Armor and shield references must retain their own slots.`,
      `When the GM gives a character a magic item, call ${characterMutation} with giveMagicItem between battles and keep the returned result.item: it names the item in every later call. An item that requires Attunement takes effect only after completeShortRest with attunementFocus {kind: "attune", item}, a Short Rest for each item. Then wear it, hold it or wield it with setEquipmentLoadout: an itemInstance goes in wornItems or heldItem by its instanceId, a catalogItem in weapon, armor or shield by its itemId. wornItems replaces the whole list, so name every item the character still wears, not only the new one.`,
      "Call list_stat_blocks for Stat Block ids and inspect each summary's fixed or alternative Size. inspect_stat_block reads complete details without changing a Play Session; start_battle Stat Block combatants carry their own statBlockId.",
      "Call start_battle with an initialCombatants roster. Character-session combatants use characterId from list_characters, and armorClassBaseChoices when several classes give an unarmored Armor Class formula; Stat Block combatants use statBlockId from list_stat_blocks and must pass size when the summary exposes alternatives, chosenDamageType when it lists damageResistanceChoices, and inLair when it has usesDependOnLair true.",
      `Use ${lifecycle} with applyInitiativeSwap or finalizeInitialInitiativeSetup during initial setup; while a Battle is active, use addCombatant or removeCombatant to change the roster. Add only an available Character Session or an installed Stat Block projection, and retry typed recovery with battleAndCharacterSessionsUnchanged when a transition is rejected.`,
      toolSurface === "chatgpt"
        ? "Call discover_battle_acts and select a labeled chatGptBattleOperations.acts readyCalls entry. Copy its arguments unchanged and add only the selected playSessionId. A tableFactsRequired Act instead identifies the additional requiredArguments to supply from the table."
        : "Call discover_battle_acts and copy a returned subject exactly, except to make an act's report for one of its otherActorIds: then send that id as the subject's actorId and as targetId in a saving throw's outcome, and change nothing else. For an attack presentation, use presentation.name and the returned damage selection to distinguish attacks with the same generic label; retain the complete subject, including statBlockDamageSelection and any statBlockAttackType and attackDamageType.",
      "For every ordinary Holes frontier, read envelope.frontier.pendingProcedure as the canonical procedure awaiting the returned holes. A subjectResolution procedure is replay-root work; a turnBoundary procedure identifies the ending actor, incoming source turn, and either outgoing End Turn, start-turn occurrence ordering, or the exact start-turn occurrence request.",
      toolSurface === "chatgpt"
        ? "Select an Act through its readyCalls entry with copied arguments, even when it has initialHoles. The returned pending transaction owns that operation; supply one ordinary fact at a time through provide_battle_input with fill and no subject. For an attack target hole, copy actorId and the complete branch-specific selection from hole.attack into the attackTargetDistance fact."
        : `If an act has initialHoles, call ${fillOperation} with the typed subject and one typed fill at a time, reusing the same subject until result.tag is resolved. For an attack target hole, copy actorId from hole.attack.actorId and copy the complete branch-specific selection from hole.attack.selection into the attackTargetDistance fact.`,
      `${OPPORTUNITY_ATTACK_REACH_INSTRUCTION} ${opportunityAttackDecision}`,
      "Ranged Spell Attacks use one canonical spell range, not separate normal/long bands: provide the exact caster-to-target distance and keep it at or below the returned rangeFeet. When requiresEnemyProximityQualification is true, supply one rangedAttackEnemyProximity fact with attackerId set to casterId and procedureRef set to sourceProcedureRef. A ranged weapon or Stat Block attack, whose hole.attack.targetConstraint.kind is rangedRange, needs the same fact with attackerId and procedureRef copied from hole.attack.actorId and hole.attack.selection.procedureRef. Its enemies array records each contextual enemy with enemyId, exact distanceFeet, and enemyCanSeeAttacker, independently of the selected target; the engine checks Incapacitated. Use enemies: [] only after checking that no enemies qualify.",
      "For a saving-throw area request, use its returned areaInput requirement to choose the value.area branch. Supply every requested table fact. An explicitly empty object-facts array answers that no objects are being reported in the area; an omitted array is not that answer.",
      toolSurface === "chatgpt"
        ? "An Act ready call also selects an offered Act with no holes; the engine resolves it directly."
        : `If an act has no holes, call ${resolveOperation} with the typed subject.`,
      "Call end_turn only when no Battle continuation inputs are pending.",
      toolSurface === "chatgpt"
        ? "If end_turn asks for a Death Saving Throw hole, answer it through provide_battle_input with fill and no subject before taking other Battle actions."
        : `If end_turn asks for a Death Saving Throw hole, copy envelope.frontier.replaySubject into the next ${fillOperation} request as its subject and fill that pending replay subject before taking other battle actions.`,
      "Call end_battle only when no Battle continuation inputs are pending, then list_characters for durable HP, zero-HP lifecycle, and Spell Slot handoff. Tell the players what its leftToTable lists: the battle no longer tracks those effects.",
      `For Wizard spellbook Find Familiar, inspect_character_session returns findFamiliarRitual. Copy its generation to start, then its progress for each continuous casting interval, completion or interruption using ${toolSurface === "chatgpt" ? "cast_find_familiar_ritual" : "apply_character_session_operation"}. Calendar time alone supplies no casting activity.`,
      `Call ${characterQuery} with one returned characterId and a discriminated query variant to inspect existing Character Sheet projections; it returns typed rejection while that character is in Battle and admits only ritual Spell Invocation inspection outside Battle.`,
    ],
    resultPaths: {
      creationHoles: "holes",
      draftRevision: "draft.revision or storedDraft.revision",
      finalization: "finalization",
      characters: "characters",
      battleActs: "envelope.frontier.acts",
      followUpBattleHoles: "envelope.frontier.holes",
      pendingBattleFills: "envelope.frontier",
      pendingBattleProcedure: "envelope.frontier.pendingProcedure",
      battleCombatants: "envelope.checkpoint.combatants",
      characterSessionOperation: "result",
      magicItemReference: "result.item",
      dawnRollHoles: "result.holes",
      calendarTimeResult: "result",
      calendarTimeRecoveryHoles: "result.holes",
    },
    acceptedInputs: {
      choiceFill: workflowInputExamples.choiceFill,
      progressionFill: workflowInputExamples.progressionFill,
      abilityScoresFill: workflowInputExamples.abilityScoresFill,
      targetChoiceFill:
        "Copy the current target hole's holeId and use the spatial-fact kind requested by that hole. Examples use illustrative identities and table values; copy the complete current selection from discovery and substitute actual table facts. Character attack facts omit statBlockDamageSelection; Stat Block attack facts omit attackAbility, and carry attackDamageType only when the selection has it. Attack target branches are documented separately below; spellTarget and other target facts must use only their returned branch fields. When spellTargetSpatialFactRequest.requiresExactDistance is true, include distanceFeet with the exact caster-to-target distance. When the hole has spellAttackFactRequests, answer each entry; its distanceFeet, the caster's distance, matters because the caster within 5 feet of a Prone, Paralyzed or Unconscious target can change the roll mode or make the hit a Critical Hit. When the table rules that a target has cover from the attacker or caster, add cover: half, threeQuarters or total to that attack or spell target fact; total refuses the target, and a fact without cover gets no cover. A chained Spell Attack leap hole requires both that exact spellTarget fact and the spellLeapTargetWithinRange fact named by spellLeapTargetSpatialFactRequest; the leap's cover goes on that spellLeapTargetWithinRange fact, from the previous target, and cover on its spellTarget fact is ignored. When requiresEnemyProximityQualification is true, or an attack hole's attack.targetConstraint.kind is rangedRange, include one rangedAttackEnemyProximity fact with attackerId (the caster or attack.actorId), procedureRef (sourceProcedureRef or attack.selection.procedureRef), and enemies containing enemyId, distanceFeet, and enemyCanSeeAttacker for each contextual enemy. Check independently of the selected target, including object targets and each sequence part. Use enemies: [] only after checking no enemies qualify; omission is rejected. The engine checks Incapacitated.",
      characterAttackTargetChoiceFill:
        workflowInputExamples.characterAttackTargetChoiceFill,
      statBlockAttackTargetChoiceFill:
        workflowInputExamples.statBlockAttackTargetChoiceFill,
      spellTargetAllocationFill:
        workflowInputExamples.spellTargetAllocationFill,
      attackRollFill: workflowInputExamples.attackRollFill,
      savingThrowOutcomeFill: workflowInputExamples.savingThrowOutcomeFill,
      savingThrowAreaFacts: `Read ${battleInputLocation} for the current input. The savingThrowOutcomeFill example includes a rolled save and shows ordinary area membership only. Follow the current hole's areaInput requirement for specialized areas. Copy the required area kind and provide its object, push, or persistent-area facts. Use an empty requested collection only when the table confirms there are no facts to report.`,
      rolledDiceFill: workflowInputExamples.rolledDiceFill,
      characterSessionOperations: `${characterMutation} accepts atomic completeShortRest, interruptShortRest, completeLongRest, composed interruptLongRest histories with strictly increasing cumulativeRestedTicks boundaries and a final cumulative resumed segment, and passCalendarTime operations.`,
      passDawnOperation: `When the table says that dawn comes, call ${characterMutation} with passDawn for each character who owns an item that regains charges at dawn, or a magic weapon whose property returns then; calendar time and a Long Rest don't recharge items. Give each dawn its own occurrenceId. With fills: [] it returns result.holes with one charge roll for each item that needs one; roll them and send the same call again with every fill.`,
      setEquipmentLoadoutOperation: `Use ${characterMutation} with setEquipmentLoadout and its advertised loadout schema; omit slots to retain them. Use heldItem: null to clear the held reference. The chosen hand must be free. A Two-Handed weapon can be held with one hand but needs the two_handed grip to attack. A two_handed grip leaves no hand for a shield or an off-hand weapon. Standard finalization stores weapon refs as main:<unitId>; when moving one to offHandWeapon, pass that main:<unitId> ref and the adapter rekeys it to off:<unitId>. Only main/off weapon aliases are accepted; armor and shield refs must keep their own slots. Battle admission remains authoritative for executable weapon mechanics.`,
    },
    selectionPolicies: {
      finesseWeaponAbility:
        "For a Finesse weapon, Battle considers the character's Strength and Dexterity modifiers, selects the stronger modifier as the default attack ability, and returns both attack variants when the modifiers tie. This is a product selection policy over both rules-legal abilities; it does not claim that the SRD requires automatic selection. Separately granted ability choices, such as Pact of the Blade, remain available through their feature contracts.",
      abilityCheckAbility:
        "When an ability check's hole lists abilitySubstitutions, the roller can make that check with a listed ability instead of the check's own. Add that ability's modifier, keep the same skill's Proficiency Bonus or Expertise, and roll with that entry's rollMode (one d20 if it has none) instead of the hole's. A modifier that names the check's own ability, such as +10 to Dexterity (Stealth) checks, doesn't apply to it.",
      failedSaveReactionReroll:
        "When a saving throw's hole comes back with failedSavingThrowReactionRerolls, the creature named as rollerId failed, and the one named as reactorId can take its Reaction to have that save rerolled. Whoever plays the reactor decides. Give the same fill again with d20TestRerolls on that outcome: kind reroll with reactorId and the new roll as replacement in the listed newRollMode, or kind decline. When reactorWithinRangeFact is required, add reactorWithinRange true if the table confirms that the roller is within rangeFeet, and decline otherwise.",
    },
    naturalLanguagePolicy:
      "MCP does not own synonym lists for character options. Use returned Unit names/ids and current creation holes as the source of truth; ask a clarification for terms such as 'warrior' before selecting class_fighter.",
    recovery: [
      "On UNKNOWN_* errors, rediscover current sessions, holes, Stat Blocks, or battle acts.",
      "On revision errors, read storedDraft.revision and retry against the current draft.",
      toolSurface === "chatgpt"
        ? "On BATTLE_ACT_NOT_AVAILABLE, call discover_battle_acts and choose a current readyCalls entry."
        : "On BATTLE_ACT_NOT_AVAILABLE, call discover_battle_acts and use a current subject.",
      "Use cancel_battle_action to withdraw a selected player Act when actionCancellation or chatGptBattleOperations.cancellation allows it, for example when a question has no true answer because no target is in range. Copy its arguments, including expectedSelectionId, so a delayed call cannot cancel a later selection. Cancellation withdraws accepted choices and facts, and the battle is as it was before the Act. It cannot undo an accepted roll or creature movement, a spent resource, Reactions, answered event reports, or turn-boundary work, nor withdraw an Act once a question tells how its target is defended (reason revealedDefense). The one report it can withdraw is a standing area's report that has no accepted answer yet, for example one opened for the wrong creature; the list then offers it again. If cancellation is refused, continue the retained request.",
      `On BATTLE_ACT_REQUIRES_HOLES, use ${fillOperation} instead of ${resolveOperation}.`,
      toolSurface === "chatgpt"
        ? 'On any ordinary pending-fill response, preserve the returned holes and supply one current fact through provide_battle_input with fill and no subject. Select a Reaction through its named tool with an interruptDecision fill and no subject. A reactionRollOrDamageReduction choice includes its requested rolledDice fill in choice.fills, or [] when no roll is requested. When the choice\'s sightRequirement.sightFacts is "required", state the table\'s sightFacts for its targetId in choice.sightFacts; when "optional", state them if the line, light or distance could stop the responder from seeing it. Other Reaction choices use choice.fills: []; answer their returned ordinary holes through provide_battle_input.'
        : "On any ordinary pending-fill response, copy envelope.frontier.replaySubject as subject and send one current fill to fill_battle_hole. MCP retains the accepted Fill prefix.",
      toolSurface === "chatgpt"
        ? "On pending-fill errors, rediscover the current hole and retry provide_battle_input with fill and no subject; the retained transaction owns the subject."
        : `On pending-fill errors, copy envelope.frontier.replaySubject into the next ${fillOperation} request as its subject, then continue filling it until the result resolves.`,
      `Short Rest, composed Long Rest interruption/resumption, and calendar-time Stable recovery are supported through ${characterMutation}; unresolved calendar recovery returns result.holes for a subsequent call, while a resumed Long Rest must supply strictly increasing cumulativeRestedTicks segments and its final cumulative segment in the same call.`,
    ],
    limits: [
      `Use get_character_creation_choices, list_characters, inspect_character_session, ${characterQuery}, list_stat_blocks, and discover_battle_acts for the currently executable workflows, projections, and acts.`,
      "The progression hole lists classLevelFrontiers: the highest supported level in each class. A classPath may mix the listed classes in any order, each up to its throughClassLevel, and holds at most 20 levels. To gain a new class, the character needs a score of at least 13 in the primary ability of that class and of every class it already has, counting background increases and the feats of earlier levels. For each level after 1, use a class Unit id for fixed HP or supply its rolled Hit Die result in the advertised fill schema.",
      "roll_dice is an optional independent raw-face sampler: it returns bounded groups from the declared DRDice semantic profiles, and each call advances the Play Session's dice sequence. It does not derive modifiers or outcomes, inspect or auto-fill Battle holes, or retain Battle history; calculations must use canonical returned facts.",
      "Treat the returned Battle checkpoint as the source of applied HP, resources, and effects. A pending request is not proof that its proposed outcome occurred. Build map status from that checkpoint and keep table-supplied positions distinct. External narration or raw dice do not update the saved Battle.",
      "Character Session queries do not persist derived facts, expose generic out-of-Battle casting, maintain a spell ledger, or add search, pagination, indexing, or recommendation infrastructure.",
      "Revival workflows beyond the typed zero-HP character closeout remain unsupported.",
    ],
  };
}

function workflowTools(surface: McpToolSurface) {
  return Match.value(surface).pipe(
    Match.when("chatgpt", () => ({
      characterMutation:
        "the named character operation (such as set_equipment_loadout)",
      characterQuery: "the named query tool (such as query_spell_access)",
      lifecycle:
        "apply_initiative_swap, finalize_initial_initiative_setup, add_combatant, or remove_combatant",
      battleInputLocation: "chatGptBattleOperations.inputs",
      fillOperation: "provide_battle_input, with fill and without subject",
      resolveOperation:
        "the owning named tool from chatGptBattleOperations, omitting fill",
      opportunityAttackDecision: `In an Opportunity Attack decision, each envelope.frontier.choices entry names its attack in presentation.name; take it with the readyCalls entry whose choice.selection matches that choice's subject, or pass with decline_reaction. ${SAME_NAME_ATTACKS_INSTRUCTION}`,
    })),
    Match.when("regular", () => ({
      characterMutation: "apply_character_session_operation",
      characterQuery: "query_character_session",
      lifecycle: "battle_lifecycle",
      battleInputLocation:
        "envelope.frontier.holes and their areaInput requirements",
      fillOperation: "fill_battle_hole",
      resolveOperation: "resolve_battle_act",
      opportunityAttackDecision: OPPORTUNITY_ATTACK_DECISION_INSTRUCTION,
    })),
    Match.exhaustive,
  );
}
