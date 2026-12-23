import {
  wizardFamiliarStart,
  wizardFamiliarInterval,
} from "./find-familiar-ritual.ts";
import { movementFeet } from "@dnd/shared/types";
import assert from "node:assert/strict";

import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { declineAttackDamageUsesAsync } from "./attack-damage-uses.ts";
import {
  PHASE1_WEAPON_FLAIL_UNIT_ID,
  PHASE1_WEAPON_LONGSWORD_UNIT_ID,
  PHASE1_WEAPON_QUARTERSTAFF_UNIT_ID,
  PHASE1_WEAPON_SPEAR_UNIT_ID,
  characterClassLevel,
  characterDraftId,
} from "@dnd/character-creation-runtime";
import { Schema } from "effect";
import { ELAPSED_TIME_TICKS_PER_HOUR } from "@dnd/shared/elapsed-time";
import { unitId, type Skill } from "@dnd/shared/game-facts";
import { srdStatBlockCollection } from "@dnd/surface/surface/stat-block-catalog";
import { srdUnitCollection } from "@dnd/surface/surface/unit-catalog";
import { characterIdFromDraftId } from "../src/session-store.ts";
import type { PlaySessionToolName } from "../src/play-session-tool-names.ts";
import { CONTENT_TOOL_NAMES } from "../src/content-tools.ts";

import {
  GENERIC_COMBAT_ACTION_LABELS,
  GENERIC_COMBAT_ACTION_LABELS_WITH_HELP,
} from "./battle-act-labels.ts";
import {
  initialProgressionFill,
  loadoutHoleId,
  unitHoleId,
} from "./creation-hole-ids.ts";
import { battleToolWireArgs } from "./battle-tool-wire-args.ts";

export type JsonObject = Record<string, unknown>;

const CatalogUnitListProtocolSchema = Schema.Struct({
  unitsByKind: Schema.Record(
    Schema.String,
    Schema.Array(Schema.Struct({ id: Schema.String })),
  ),
});
const StatBlockCatalogPageProtocolSchema = Schema.Struct({
  statBlocks: Schema.Array(Schema.Struct({ statBlockId: Schema.String })),
  nextOffset: Schema.NullOr(Schema.Number),
});
const CatalogUnitDetailProtocolSchema = Schema.Struct({
  unitRecordJson: Schema.String,
});

function testCharacterId(draftId: string) {
  return characterIdFromDraftId(characterDraftId(draftId));
}

const expectedTools = [
  "create_play_session",
  "read_play_session",
  "describe_mcp_workflow",
  "list_stat_blocks",
  "list_catalog_units",
  "inspect_catalog_unit",
  "inspect_stat_block",
  "create_character_draft",
  "apply_character_session_operation",
  "get_character_creation_choices",
  "apply_character_creation_choices",
  "finalize_character",
  "list_characters",
  "inspect_character_session",
  "query_character_session",
  "select_stat_block",
  "start_battle",
  "battle_lifecycle",
  "read_battle_state",
  "discover_battle_acts",
  "fill_battle_hole",
  "resolve_battle_act",
  "end_turn",
  "end_battle",
  "cancel_battle_action",
  "roll_dice",
] as const;

const statelessToolNames = new Set([
  "create_play_session",
  ...CONTENT_TOOL_NAMES,
]);
type AcceptancePlaySessionAccess = {
  readonly playSessionId: string;
};
const playSessionAccessByClient = new WeakMap<
  Client,
  Promise<AcceptancePlaySessionAccess>
>();

const levelFourWizardClassPath = sameClassPath("class_wizard", 4);
const levelFiveWizardClassPath = sameClassPath("class_wizard", 5);

const levelFiveWizardSlotCapacities = [
  { count: 4, spellLevel: 1 },
  { count: 3, spellLevel: 2 },
  { count: 2, spellLevel: 3 },
] as const;
const levelFiveWizardUnexpendedSpellSlots = levelFiveWizardSlotCapacities.map(
  (slot) => ({ ...slot, expended: 0 }),
);
const levelFiveWizardOneThirdLevelSlotExpended =
  levelFiveWizardSlotCapacities.map((slot) => ({
    ...slot,
    expended: slot.spellLevel === 3 ? 1 : 0,
  }));
const levelFiveWizardFireballDraftId =
  "draft:stdio-level-five-elf-soldier-wizard-fireball";
const levelFiveWizardFireballCombatantId = "wizard-level-5";
const levelFiveWizardFireballBattleId = "battle:stdio-level-five-fireball";
const iceKnifeCasterDraftId = "draft:stdio-ice-knife-caster-wizard";
const iceKnifePrimaryDraftId = "draft:stdio-ice-knife-primary-wizard";
const iceKnifeSecondaryDraftId = "draft:stdio-ice-knife-secondary-wizard";
const iceKnifeCasterCombatantId = "ice-knife-caster";
const iceKnifePrimaryCombatantId = "ice-knife-primary-wizard";
const iceKnifeSecondaryCombatantId = "ice-knife-secondary-wizard";
const iceKnifeBattleId = "battle:stdio-ice-knife-wizards";
const levelSixRogueExpertiseDraftId =
  "draft:stdio-level-six-orc-soldier-rogue-expertise";
const levelSixRogueExpertiseBattleId =
  "battle:stdio-level-six-rogue-steady-aim";
const levelSixRogueExpertiseCombatantId = "rogue-level-6";
const levelSixRogueSteadyAimUnitId = "rogue_steady_aim";
const levelSixRogueSteadyAimActLabel = "Steady Aim";
const levelSixRogueClassPath = sameClassPath("class_rogue", 6);
const levelSixRogueExpertiseSkills = [
  "acrobatics",
  "athletics",
  "perception",
  "stealth",
] as const satisfies ReadonlyArray<Skill>;
const levelSixRogueWeaponMasteries = [
  PHASE1_WEAPON_SPEAR_UNIT_ID,
  PHASE1_WEAPON_QUARTERSTAFF_UNIT_ID,
] as const;
const levelNineRangerExpertiseDraftId =
  "draft:stdio-level-nine-orc-soldier-ranger-expertise";
const levelNineRangerExpertiseBattleId =
  "battle:stdio-level-nine-ranger-expertise";
const levelNineRangerExpertiseCombatantId = "ranger-level-9";
const levelNineRangerClassPath = sameClassPath("class_ranger", 9);
const levelNineRangerExpertiseSkills = [
  "athletics",
  "perception",
  "survival",
] as const satisfies ReadonlyArray<Skill>;
const levelNineRangerPreparedSpells = [
  "cure_wounds",
  "ensnaring_strike",
  "fog_cloud",
  "aid",
  "barkskin",
  "lesser_restoration",
  "magic_weapon",
  "protection_from_energy",
  "dispel_magic",
] as const;
const levelNineRangerSpellSlots = [
  { count: 4, spellLevel: 1 },
  { count: 3, spellLevel: 2 },
  { count: 2, spellLevel: 3 },
] as const;
const levelNineRangerUnexpendedSpellSlots = levelNineRangerSpellSlots.map(
  (slot) => ({ ...slot, expended: 0 }),
);
const levelTenFighterChampionDraftId =
  "draft:stdio-level-ten-orc-soldier-fighter-champion";
const levelTenFighterChampionBattleId =
  "battle:stdio-level-ten-fighter-champion";
const levelTenFighterChampionCombatantId = "fighter-level-10";
const levelTenFighterWeaponMasteries = [
  PHASE1_WEAPON_LONGSWORD_UNIT_ID,
  PHASE1_WEAPON_SPEAR_UNIT_ID,
  PHASE1_WEAPON_FLAIL_UNIT_ID,
  unitId("weapon_greataxe"),
  PHASE1_WEAPON_QUARTERSTAFF_UNIT_ID,
] as const;
// Weapon Mastery grows from four to five weapons at Fighter level 10.
const levelEightFighterWeaponMasteries = levelTenFighterWeaponMasteries.slice(
  0,
  4,
);
type FighterChampionLevel = 8 | 9 | 10;

const agentConversationScenarios = [
  {
    id: "discover-mcp-surface",
    name: "Discover the MCP surface",
    userSays: "What can you do for DND character creation and battle?",
    agentReads:
      "The agent calls listTools and sees workflow guide, catalog discovery, create/discover/fill/finalize/list character tools plus select/start/read/discover/fill/resolve/end battle tools.",
    agentDecision:
      "It first calls describe_mcp_workflow, list_catalog_units, or list_stat_blocks as needed, then treats returned holes and battle subjects as the source of truth for sequencing.",
    executableCoverage: "verifyToolContract",
    insufficiency:
      "Tools publish codec-derived input schemas and return structuredContent.",
  },
  {
    id: "complete-newcomer-journey",
    name: "Complete the SRD newcomer journey",
    userSays:
      "Show me the installed SRD choices, help me create a character, and run a short battle before showing my character list.",
    agentReads:
      "The live Play Session envelope, Creation Holes, Character Session projections, Battle lifecycle state, Battle Acts, Runtime Holes, and typed operation results are the only workflow facts.",
    agentDecision:
      "It retains the returned Play Session handle, batches concurrently available independent meaningful choices into one user turn, defers dependent choices until their holes are returned, copies returned ids and subjects exactly, optionally requests raw dice without deriving outcomes, and returns to list_characters after end_battle.",
    executableCoverage: "verifyCompleteNewcomerJourney",
    insufficiency:
      "The repository proves this headless MCP journey. Installed ChatGPT Skill activation and complete-plugin behavior require the separately statused external evidence artifact.",
  },
  {
    id: "create-warrior-second-level",
    name: "Create a warrior 2nd level",
    userSays: "Create a warrior 2nd level.",
    agentReads:
      "No tool accepts natural language character goals. The agent can call list_catalog_units and see Fighter as class_fighter, but the workflow guide says MCP does not own synonym lists.",
    agentDecision:
      "It should either ask whether 'warrior' means Fighter or proceed only if its product vocabulary maps warrior to Fighter. It then fills progression, background, species, ability scores, languages, alignment, class/background choices, equipment purchase, and loadout using optionIds returned by get_character_creation_choices.",
    executableCoverage: "createAndFinalizeFighterTwo",
    insufficiency:
      "The ambiguity is now explicit: a cold agent knows it should ask before mapping 'warrior' to Fighter.",
  },
  {
    id: "query-character-sheet-facts",
    name: "Query Character Sheet facts",
    userSays:
      "What ability substitutions, Armor Class, Spell Access, and ritual options does this character have?",
    agentReads:
      "query_character_session exposes one discriminated read surface for the existing Character Sheet projections and returns the canonical projection or a typed rejection; it is unavailable while that character is in Battle.",
    agentDecision:
      "It copies the characterId and query variant from the session result, presents returned facts without inventing derived state, and uses only the ritual Spell Invocation variant for out-of-Battle spell inspection.",
    executableCoverage: "verifyToolContract and verifyBaselineVertical",
    insufficiency:
      "The Skill may summarize large returned projections, but MCP adds no search, pagination, indexing, recommendation, spell-ledger, or generic out-of-Battle casting layer.",
  },
  {
    id: "create-baseline-character",
    name: "Create the baseline character",
    userSays: "Create the Orc Soldier Fighter we support.",
    agentReads:
      "create_character_draft returns initial holes and finalization status. get_character_creation_choices returns concrete holeId and optionId values after each accepted batch.",
    agentDecision:
      "It fills only currently returned holes, tracks expectedRevision from the draft, and calls finalize_character only after finalization reports ready or no holes remain.",
    executableCoverage: "verifyBaselineVertical",
    insufficiency:
      "The input schema now exposes the fill union shapes. Cardinality and option meaning still correctly come from the returned runtime hole payload.",
  },
  {
    id: "create-wizard-with-spells",
    name: "Create a Wizard with spells",
    userSays:
      "Create an Elf Soldier Wizard 2 with Ray of Frost, Shield, and Magic Missile.",
    agentReads:
      "After the level-2 Wizard progression fill, discovery returns wizard skill, cantrip, spellbook, prepared spell, background, equipment, and loadout holes.",
    agentDecision:
      "It selects ray_of_frost in wizard_cantrip_choices, magic_missile and shield in both spellbook and prepared spell choices, and verifies finalization exposes level-1 spellSlots before entering battle.",
    executableCoverage: "createAndFinalizeElfWizardTwo",
    insufficiency:
      "Spell Unit ids are now catalog-discoverable, but legal prepared/cantrip choices still correctly come from creation holes.",
  },
  {
    id: "create-level-three-wizard-and-cast-scorching-ray",
    name: "Create a level 3 Wizard and cast Scorching Ray",
    userSays:
      "Create an Elf Soldier Wizard 3 Evoker with Scorching Ray, then cast it in battle.",
    agentReads:
      "After the Wizard 3 progression fill, discovery returns the subclass, spellbook, prepared spell, equipment, and Evocation Savant holes. The finalized Character Sheet exposes four level-1 Spell Slots and two level-2 Spell Slots before battle.",
    agentDecision:
      "It selects subclass_wizard_evoker, includes scorching_ray in the returned spellbook and prepared-spell holes, starts battle from the finalized Character Sheet and an SRD Stat Block, then follows Scorching Ray target, attack-roll, and damage holes returned by discover_battle_acts and fill_battle_hole.",
    executableCoverage: "verifyLevelThreeWizardVertical",
    insufficiency:
      "This is a known-good MCP scenario. It proves the level-3 path and level-2 Spell Slot handoff, while autonomous id selection remains delegated to catalog and hole discovery.",
  },
  {
    id: "create-level-four-wizard-asi-and-battle-handoff",
    name: "Create a level 4 Wizard with Ability Score Improvement",
    userSays:
      "Create an Elf Soldier Wizard 4 Evoker, take Ability Score Improvement, then show the sheet and start battle.",
    agentReads:
      "After the Wizard 4 progression fill, discovery returns the level-4 Ability Score Improvement feat choice, the ASI ability-score increase choice, Wizard cantrip, spellbook, prepared-spell, equipment, and loadout holes. The finalized Character Sheet exposes Intelligence 17 plus four level-1 Spell Slots and three level-2 Spell Slots.",
    agentDecision:
      "It selects the Ability Score Improvement feat and its returned Intelligence +2 option, finalizes only after MCP reports no remaining holes, reads list_characters for durable Character Sheet state, then starts battle from the finalized Character Sheet and inspects the returned battle spell-slot projection.",
    executableCoverage: "verifyLevelFourWizardVertical",
    insufficiency:
      "This is a known-good MCP scenario for level 4. It still relies on MCP-returned holes and option ids for sequencing, while autonomous natural-language planning remains outside this acceptance runner.",
  },
  {
    id: "create-level-five-wizard-fireball-and-battle-handoff",
    name: "Create a level 5 Wizard and cast Fireball",
    userSays:
      "Create an Elf Soldier Wizard 5 Evoker with Fireball, then cast Fireball in battle.",
    agentReads:
      "After the Wizard 5 progression fill, discovery returns Wizard cantrip, spellbook, prepared-spell, equipment, loadout, subclass, and feature holes. The finalized Character Sheet exposes Fireball Spell Access plus four level-1 Spell Slots, three level-2 Spell Slots, and two level-3 Spell Slots before battle.",
    agentDecision:
      "It selects Fireball only through returned spellbook and prepared-spell option ids, starts battle from the finalized Character Sheet, follows the returned Fireball subject and battle holes, supplies area, saving throw, object ignition, and rolled dice facts, then verifies one level-3 Spell Slot is expended.",
    executableCoverage: "verifyLevelFiveWizardFireballBattleHandoff",
    insufficiency:
      "This is a known-good MCP scenario for level 5. It proves durable Wizard 5 sheet state, Fireball Spell Access, level-3 Spell Slot projection, and battle handoff while keeping tactical fills caller-owned.",
  },
  {
    id: "create-level-six-rogue-expertise-and-steady-aim-battle-handoff",
    name: "Create a level 6 Rogue with Expertise and use Steady Aim",
    userSays:
      "Create an Orc Soldier Rogue 6 with Expertise, then start battle and use Steady Aim.",
    agentReads:
      "After the Rogue 6 progression fill, discovery returns skill and Expertise holes. The finalized Character Sheet exposes the chosen skill proficiencies and Expertise choices before battle, and discover_battle_acts returns Steady Aim as a no-hole unit feature act.",
    agentDecision:
      "It selects only returned skill and Expertise option ids, finalizes after MCP reports no remaining holes, starts battle from the returned character id, copies the returned Steady Aim subject, and resolves the no-hole act to verify the battle handoff.",
    executableCoverage: "verifyLevelSixRogueSteadyAimBattleHandoff",
    insufficiency:
      "This is a known-good MCP scenario for level 6. It proves durable Rogue 6 sheet state, Expertise projection, and Steady Aim battle handoff while keeping character and battle ids caller-owned.",
  },
  {
    id: "create-level-nine-ranger-expertise-and-battle-handoff",
    name: "Create a level 9 Ranger with Expertise and start battle",
    userSays:
      "Create an Orc Soldier Ranger 9 with Expertise, then show the sheet and start battle.",
    agentReads:
      "MCP catalog discovery exposes class_ranger and ranger_expertise. Creation discovery returns the Ranger 9 progression, skill, Deft Explorer, Fighting Style, Hunter subclass, prepared spell, Ability Score Improvement, Expertise, equipment, and loadout holes with draft revisions.",
    agentDecision:
      "It fills only returned hole ids with returned option ids, including Ranger level-9 Expertise choices, finalizes after no holes remain, reads the durable Character Sheet, starts battle from the returned character id, and discovers battle acts from the returned battle state.",
    executableCoverage: "verifyLevelNineRangerExpertiseBattleHandoff",
    insufficiency:
      "This is a known-good MCP scenario for level 9. It proves durable Ranger 9 sheet state, level-9 Expertise projection, returned-state sequencing, and battle handoff; level-5 full-caster MCP creation remains a separate Surface creation expansion because Wizard creation facts are currently authored only through level 5.",
  },
  {
    id: "create-level-ten-fighter-champion-and-battle-handoff",
    name: "Create a level 10 Fighter Champion and start battle",
    userSays:
      "Create an Orc Soldier Fighter 10 Champion, show the sheet, then start battle.",
    agentReads:
      "The ordinary MCP server admits Fighter 10, and create/discover/fill/finalize returns draft revisions, the Fighter 10 progression option, five Weapon Mastery choices, subclass selection, Ability Score Improvement choices, equipment, loadout, and the finalized Character Sheet id.",
    agentDecision:
      "It fills only returned Level 10 hole ids and option ids, verifies the Character Sheet exposes Fighter 10 state and selected Champion/ASI facts, starts battle from the returned character id, and discovers the returned battle acts.",
    executableCoverage: "verifyLevelTenFighterChampionBattleHandoff",
    insufficiency:
      "MCP can hand off the Level 10 sheet to battle, but Fighter Heroic Warrior is a passive turn-start runtime behavior and has no returned MCP battle act or hole yet; runtime behavior remains owned by the battle lane.",
  },
  {
    id: "select-monsters",
    name: "Select monsters",
    userSays: "Fight a Goblin Warrior, then fight a Skeleton.",
    agentReads:
      "select_stat_block requires a statBlockId string and returns the selected record if the id exists.",
    agentDecision:
      "It calls select_stat_block with stat_block_goblin_warrior or stat_block_skeleton, then verifies the returned name/provenance before starting battle.",
    executableCoverage: "verifyBaselineVertical and verifyWidthVertical",
    insufficiency:
      "Stat Block ids are now discoverable through list_stat_blocks.",
  },
  {
    id: "start-battle-with-initiative",
    name: "Start battle with Initiative",
    userSays: "Start battle with these characters and initiative scores.",
    agentReads:
      "start_battle exposes battleId, a non-empty initialCombatants roster, and per-combatant Initiative.",
    agentDecision:
      "It uses characterIds from finalized character sessions, statBlock roster entries with Stat Block ids from list_stat_blocks, caller-chosen combatantIds for table actors, and rejects/repairs an empty initialCombatants array.",
    executableCoverage:
      "verifyToolContract, verifyBaselineVertical, verifyWidthVertical",
    insufficiency:
      "The input schema describes initialCombatants, characterId, statBlockId, and combatantId entries; list_characters returns characterId result rows.",
  },
  {
    id: "take-turns-and-resolve-attacks",
    name: "Take turns and resolve attacks",
    userSays: "Run the battle round.",
    agentReads:
      "discover_battle_acts returns the current actor, turn order, acts, subjects, and initial holes. fill_battle_hole requires the exact subject returned by discovery and one fill at a time.",
    agentDecision:
      "It chooses an available act, copies its subject exactly, fills targetChoice, then attackRoll, then each use the hit offers with its damage roll (triggeredUseDecision, such as Savage Attacker), then rolledDice using the holeIds requested by the runtime. If the result says needsHoles, it continues the same subject; if resolved, it rediscovers or ends turn.",
    executableCoverage: "verifyBaselineVertical and verifyWidthVertical",
    insufficiency:
      "Battle fill shapes are schema-discoverable. The optional roll_dice tool returns bounded independent raw faces with caller-owned idempotency and explicit random-source profiles; it does not derive modifiers, outcomes, holes, auto-fill, or battle history.",
  },
  {
    id: "use-action-surge",
    name: "Use Action Surge",
    userSays: "Use Action Surge and attack again.",
    agentReads:
      "discover_battle_acts returns an Action Surge act with a unitFeature subject and no initial holes.",
    agentDecision:
      "It calls resolve_battle_act with that subject, verifies the resource has zero uses remaining and usedThisTurn=true, then rediscovers available acts before attacking again.",
    executableCoverage: "verifyWidthVertical",
    insufficiency:
      "Only no-hole acts fit resolve_battle_act. If the agent tries resolve_battle_act for Attack or Magic, MCP returns a requires-holes error and the agent must switch to fill_battle_hole.",
  },
  {
    id: "cast-cantrips-and-slotted-spells",
    name: "Cast cantrips and slotted spells",
    userSays: "Cast Ray of Frost, then Magic Missile.",
    agentReads:
      "discover_battle_acts returns action-time spell subjects for wizard spells. Ray of Frost uses targetChoice and attackRoll; Magic Missile uses targetChoice and rolledDice.",
    agentDecision:
      "It resolves Ray of Frost and verifies spellSlots remain unspent, then resolves Magic Missile and verifies one level-1 slot is expended.",
    executableCoverage: "verifyWidthVertical",
    insufficiency:
      "Tool metadata now describes fill shapes, while the exact per-spell fill sequence remains runtime-owned and discoverable from battle act holes.",
  },
  {
    id: "finish-battle-and-inspect-character-state",
    name: "Finish battle and inspect durable character state",
    userSays: "End the battle and show the updated character list.",
    agentReads:
      "end_battle takes empty args and returns endedBattleId, the closedAt SDK-derived Initiative position, character sessions, and session snapshot. list_characters returns available rows; inspect_character_session returns one selected canonical stored session and its core build-derived facts.",
    agentDecision:
      "It calls end_battle only when no accepted battle fills are pending, lists the durable sessions, and inspects the selected character to continue from its current HP and Spell Slot expenditure handoff.",
    executableCoverage: "verifyBaselineVertical and verifyWidthVertical",
    insufficiency:
      "Post-battle handoff currently rejects 0 HP characters; the first vertical cannot finish a battle where a character is at 0 HP.",
  },
  {
    id: "recover-from-invalid-or-stale-actions",
    name: "Recover from invalid or stale actions",
    userSays: "Do the thing from earlier.",
    agentReads:
      "MCP rejects stale or ambiguous creation fills with typed issue codes while returning the current stored draft, Creation Holes, unresolvedInputs, and nextOperations; other stale or unavailable session operations retain the current Play Session projection.",
    agentDecision:
      "It reads the typed issue and current frontier, presents the returned options when clarification is needed, then retries with the current revision or subject instead of replaying stale input or inventing an id.",
    executableCoverage:
      "mcp-protocol current-frontier restoration test, verifyToolContract, and verifyBaselineVertical",
    insufficiency:
      "Recovery remains deliberately state-based: the envelope names relevant next operations but does not choose an option or manufacture a replacement identifier.",
  },
  {
    id: "navigate-result-payloads",
    name: "Navigate result payloads without repository context",
    userSays: "Use whatever the MCP returns to decide the next step.",
    agentReads:
      "Tool results arrive as JSON text content. Creation state is under holes/finalization/draft, battle options are under envelope.frontier.acts, ordinary follow-up holes carry envelope.frontier.replaySubject, envelope.frontier.pendingProcedure, and envelope.frontier.holes, and committed checkpoints are under envelope.checkpoint.",
    agentDecision:
      "It must parse the text payload as JSON, learn the response shape by inspection, and keep using returned holeIds, optionIds, subjects, revisions, actorIds, and result tags instead of inventing them.",
    executableCoverage:
      "callTool, holeIds, actionLabels, combatantHp, wizardSpellSlots",
    insufficiency:
      "describe_mcp_workflow documents these result paths, and runtime tools return structuredContent for machine readers.",
  },
  {
    id: "distinguish-known-good-acceptance",
    name: "Distinguish known-good acceptance from autonomous discovery",
    userSays:
      "Can an LLM with only this MCP create and run the whole scenario?",
    agentReads:
      "The executable client can run the full current domain and now verifies that key catalogs, input schemas, and result-path guidance are discoverable from MCP.",
    agentDecision:
      "A real LLM agent should still rely on discovery responses once started, but it cannot bootstrap every id and protocol detail from listTools alone. It needs examples, richer schemas, or catalog/guide tools.",
    executableCoverage: "whole file",
    insufficiency:
      "This QA runner still uses known-good decisions for speed. True autonomous validation would need a separate agent that chooses from discovered response payloads at runtime.",
  },
] as const;

export async function verifyToolContract(
  client: Client,
  additionalExpectedToolNames: ReadonlyArray<PlaySessionToolName> = [],
) {
  const listed = await client.listTools();
  const toolNames = listed.tools.map((tool) => tool.name).sort();
  assert.deepEqual(
    toolNames,
    [...expectedTools, ...additionalExpectedToolNames].sort(),
  );
  for (const tool of listed.tools) {
    assert.ok(tool.inputSchema, `${tool.name} must expose inputSchema`);
  }

  const startBattle = listed.tools.find((tool) => tool.name === "start_battle");
  assert.ok(startBattle, "start_battle tool must be registered");
  const schemaText = JSON.stringify(startBattle.inputSchema);
  assert.match(schemaText, /initialCombatants/);
  assert.match(schemaText, /characterSession/);
  assert.match(schemaText, /statBlockId/);
  assert.doesNotMatch(schemaText, /characterCombatantId/);
  assert.doesNotMatch(schemaText, /additionalCharacters/);
  const fillCreationHoles = listed.tools.find(
    (tool) => tool.name === "apply_character_creation_choices",
  );
  assert.ok(
    fillCreationHoles,
    "apply_character_creation_choices tool must be registered",
  );
  const creationSchemaText = JSON.stringify(fillCreationHoles.inputSchema);
  assert.match(creationSchemaText, /anyOf|oneOf/);
  assert.match(creationSchemaText, /abilityScores/);
  assert.match(creationSchemaText, /optionIds/);

  const fillBattleHole = listed.tools.find(
    (tool) => tool.name === "fill_battle_hole",
  );
  assert.ok(fillBattleHole, "fill_battle_hole tool must be registered");
  const battleFillSchemaText = JSON.stringify(fillBattleHole.inputSchema);
  assert.match(battleFillSchemaText, /subject/);
  assert.match(battleFillSchemaText, /fill/);
  assert.ok(battleFillSchemaText.length < 700_000);

  const characterSessionQuery = listed.tools.find(
    (tool) => tool.name === "query_character_session",
  );
  assert.ok(
    characterSessionQuery,
    "query_character_session tool must be registered",
  );
  const characterSessionQuerySchemaText = JSON.stringify(
    characterSessionQuery.inputSchema,
  );
  assert.match(characterSessionQuerySchemaText, /abilityCheckAbility/);
  assert.match(characterSessionQuerySchemaText, /spellInvocation/);
  assert.match(characterSessionQuerySchemaText, /ritual/);
  assert.doesNotMatch(characterSessionQuerySchemaText, /nonRitual|spellLedger/);
  assert.doesNotMatch(
    characterSessionQuerySchemaText,
    /search|pagination|index|recommendation/,
  );

  const selected = await callTool(client, "select_stat_block", {
    statBlockId: "stat_block_goblin_warrior",
  });
  assert.equal(get(selected, "selectedStatBlock.name"), "Goblin Warrior");

  await expectToolError(client, "start_battle", {
    battleId: "battle:empty-rejected",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [],
  });

  const workflow = await callTool(client, "describe_mcp_workflow", {});
  assert.ok((get(workflow, "lifecycle") as string[]).length > 0);
  assert.equal(
    get(workflow, "resultPaths.battleActs"),
    "envelope.frontier.acts",
  );

  const units = await callTool(client, "list_catalog_units", {});
  const unitGroups = Schema.decodeUnknownSync(CatalogUnitListProtocolSchema)(
    units,
  ).unitsByKind;
  assert.deepEqual(
    Object.values(unitGroups)
      .flat()
      .map(({ id }) => id)
      .sort(),
    srdUnitCollection.units.map(({ id }) => id).sort(),
  );
  assert.ok(
    unitSummaries(units, "class").some((unit) => unit.id === "class_fighter"),
  );
  assert.ok(
    unitSummaries(units, "spell").some((unit) => unit.id === "magic_missile"),
  );

  const unitDetail = await callTool(client, "inspect_catalog_unit", {
    unitId: "magic_missile",
  });
  const unitRecord = JSON.parse(
    Schema.decodeUnknownSync(CatalogUnitDetailProtocolSchema)(unitDetail)
      .unitRecordJson,
  );
  assert.equal(get(unitRecord, "id"), "magic_missile");
  assert.equal(get(unitRecord, "name"), "Magic Missile");
  assert.equal(get(unitRecord, "kind"), "spell");
  assert.equal(get(unitRecord, "provenance.kind"), "srd-5.2.1");
  assert.equal(get(unitRecord, "executable"), undefined);
  assert.deepEqual(
    unitRecord,
    srdUnitCollection.units.find(({ id }) => id === "magic_missile"),
  );

  const statBlockIds: string[] = [];
  let offset: number | null = 0;
  do {
    const page = Schema.decodeUnknownSync(StatBlockCatalogPageProtocolSchema)(
      await callTool(client, "list_stat_blocks", { offset }),
    );
    statBlockIds.push(...page.statBlocks.map(({ statBlockId }) => statBlockId));
    offset = page.nextOffset;
  } while (offset !== null);
  assert.ok(statBlockIds.includes("stat_block_goblin_warrior"));
  assert.ok(statBlockIds.includes("stat_block_skeleton"));
  assert.deepEqual(
    statBlockIds.sort(),
    srdStatBlockCollection.statBlocks.map(({ id }) => id).sort(),
  );
}

export type BaselineVerticalFacts = {
  readonly draftId: string;
  readonly characterId: string;
  readonly statBlockId: string;
};

export type BaselineCharacterSessionFacts = Pick<
  BaselineVerticalFacts,
  "draftId" | "characterId"
>;

export async function createBaselineCharacterSession(
  client: Client,
): Promise<BaselineCharacterSessionFacts> {
  const requestedDraftId = "draft:stdio-accepted-orc-soldier-fighter";
  const created = await callTool(client, "create_character_draft", {
    draftId: requestedDraftId,
  });
  const draftId = parseString(get(created, "draft.draftId"), "draft.draftId");
  assert.deepEqual(holeIds(created), [
    "cc:draft:draft.progression.initial",
    "cc:draft:draft.background",
    "cc:draft:draft.species",
    "cc:draft:draft.abilityScoreGeneration",
    "cc:draft:draft.languages",
    "cc:draft:draft.alignment",
  ]);

  await callTool(client, "apply_character_creation_choices", {
    draftId,
    expectedRevision: 0,
    fills: [
      initialProgressionFill(["class_fighter"]),
      choiceFill("cc:draft:draft.background", "background_soldier"),
      choiceFill("cc:draft:draft.species", "species_orc"),
      {
        kind: "abilityScores",
        holeId: "cc:draft:draft.abilityScoreGeneration",
        method: "standardArray",
        value: { str: 15, dex: 14, con: 13, int: 8, wis: 10, cha: 12 },
      },
      choiceFill("cc:draft:draft.languages", "Dwarvish", "Goblin"),
      choiceFill("cc:draft:draft.alignment", "lawful_good"),
    ],
  });

  const choices = await callTool(client, "get_character_creation_choices", {
    draftId,
  });
  assert.deepEqual(holeIds(choices), [
    unitHoleId("class_fighter", "class_skill_proficiency_choice"),
    unitHoleId("fighter_fighting_style", "class_feature_feat_choice"),
    unitHoleId("fighter_weapon_mastery", "weapon_mastery_options"),
    unitHoleId("class_fighter", "class_equipment_choice"),
    unitHoleId("background_soldier", "background_ability_score_increase"),
    unitHoleId("background_soldier", "background_tool_choice"),
    unitHoleId("background_soldier", "background_equipment_choice"),
  ]);

  await callTool(client, "apply_character_creation_choices", {
    draftId,
    expectedRevision: 1,
    fills: [
      choiceFill(
        unitHoleId("class_fighter", "class_skill_proficiency_choice"),
        "perception",
        "survival",
      ),
      choiceFill(
        unitHoleId("fighter_fighting_style", "class_feature_feat_choice"),
        "defense",
      ),
      choiceFill(
        unitHoleId("fighter_weapon_mastery", "weapon_mastery_options"),
        "weapon_longsword",
        "weapon_spear",
        "weapon_flail",
      ),
      choiceFill(
        unitHoleId("class_fighter", "class_equipment_choice"),
        "option_c",
      ),
      choiceFill(
        unitHoleId("background_soldier", "background_ability_score_increase"),
        "two_and_one:str:con",
      ),
      choiceFill(
        unitHoleId("background_soldier", "background_tool_choice"),
        "tool_dice_set",
      ),
      choiceFill(
        unitHoleId("background_soldier", "background_equipment_choice"),
        "option_b",
      ),
    ],
  });
  await callTool(client, "apply_character_creation_choices", {
    draftId,
    expectedRevision: 2,
    fills: [
      choiceFill(
        unitHoleId("class_fighter", "equipment_purchase"),
        "armor_chain_mail",
        "weapon_longsword",
        "equipment_shield",
      ),
    ],
  });
  await callTool(client, "apply_character_creation_choices", {
    draftId,
    expectedRevision: 3,
    fills: [
      choiceFill(loadoutHoleId("armor_chain_mail", "armor"), "worn"),
      choiceFill(loadoutHoleId("equipment_shield", "shield"), "wielded"),
      choiceFill(
        loadoutHoleId("weapon_longsword", "weapon"),
        "wielded_one_handed",
      ),
    ],
  });

  const finalized = await callTool(client, "finalize_character", { draftId });
  assert.equal(get(finalized, "finalization.tag"), "ready");

  const listedBeforeBattle = await callTool(client, "list_characters", {});
  assert.equal(get(listedBeforeBattle, "characters.0.hitPoints.current"), 12);
  const listedCharacter = jsonObjectArrayAt(
    listedBeforeBattle,
    "characters",
  ).find((character) => typeof character.characterId === "string");
  assert.ok(listedCharacter, "list_characters must return a Character Session");
  const characterId = parseString(
    listedCharacter.characterId,
    "characters[].characterId",
  );
  const detailBeforeBattle = await callTool(
    client,
    "inspect_character_session",
    { characterId },
  );
  assert.equal(get(detailBeforeBattle, "detail.characterId"), characterId);
  assert.equal(get(detailBeforeBattle, "detail.tag"), "available");
  assert.equal(
    get(detailBeforeBattle, "detail.sheetProjection.hitPointMaximum"),
    12,
  );
  assert.deepEqual(get(detailBeforeBattle, "detail.sheetProjection.hitDice"), [
    { classUnitId: "class_fighter", dieSize: 10, total: 1, spent: 0 },
  ]);

  return { draftId, characterId };
}

export async function verifyBaselineVertical(
  client: Client,
): Promise<BaselineVerticalFacts> {
  const { draftId, characterId } = await createBaselineCharacterSession(client);

  const selected = await callTool(client, "select_stat_block", {
    statBlockId: "stat_block_goblin_warrior",
  });
  const statBlockId = parseString(
    get(selected, "selectedStatBlock.id"),
    "selectedStatBlock.id",
  );
  assert.equal(get(selected, "selectedStatBlock.name"), "Goblin Warrior");

  const started = await callTool(client, "start_battle", {
    battleId: "battle:stdio-accepted-vertical",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId,
        combatantId: "fighter",
        initiative: 18,
      },
      {
        kind: "statBlock",
        ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
        statBlockId,
        combatantId: "goblin",
        initiative: 7,
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  assert.deepEqual(get(started, "envelope.checkpoint.turnOrder"), [
    "fighter",
    "goblin",
  ]);
  assert.equal(get(started, "envelope.checkpoint.currentActorId"), "fighter");

  const read = await callTool(client, "read_battle_state", {});
  assert.equal(get(read, "envelope.checkpoint.currentActorId"), "fighter");
  const fighterActs = await callTool(client, "discover_battle_acts", {});
  assert.deepEqual(actionLabels(fighterActs), [
    "Attack",
    "Attack",
    // An Unarmed Strike that first stows, or first drops, the held weapon.
    "Attack",
    "Attack",
    ...GENERIC_COMBAT_ACTION_LABELS,
    "Help (Ability Check)",
    "Unarmed Strike (Shove)",
    // A Grapple or Shove that first stows, or first drops, the held weapon.
    "Unarmed Strike (Grapple)",
    "Unarmed Strike (Grapple)",
    "Unarmed Strike (Shove)",
    "Unarmed Strike (Shove)",
    "Adrenaline Rush: Dash",
    "Second Wind",
    "Move",
    "Drop Prone",
    "Interact with an Object",
    "Ready",
    "End Turn",
  ]);
  const longswordSubject = attackSubjectFromActs(
    fighterActs,
    "fighter",
    "Longsword",
  );

  await callTool(client, "fill_battle_hole", {
    subject: longswordSubject,
    fill: attackTargetFill(longswordSubject, "goblin"),
  });
  await expectToolError(client, "end_turn", { actorId: "fighter" });
  await expectToolError(client, "end_battle", {});

  await declineAttackDamageUses(
    client,
    longswordSubject,
    await callTool(client, "fill_battle_hole", {
      subject: longswordSubject,
      fill: attackRollFill(16, 14),
    }),
  );
  const fighterDamage = await callTool(client, "fill_battle_hole", {
    subject: longswordSubject,
    fill: rolledDiceFill("battle:attack:damage-result:1d8+3-slashing", [[5]]),
  });
  assert.equal(get(fighterDamage, "result.tag"), "resolved");
  assert.equal(combatantHp(fighterDamage, "goblin"), 2);

  const endedFighterTurn = await callTool(client, "end_turn", {
    actorId: "fighter",
  });
  assert.equal(
    get(endedFighterTurn, "envelope.checkpoint.currentActorId"),
    "goblin",
  );
  const goblinActs = await callTool(client, "discover_battle_acts", {});
  assert.deepEqual(actionLabels(goblinActs), [
    "Attack",
    "Attack",
    "Attack",
    "Attack",
    "Attack",
    "Attack",
    "Attack",
    "Attack",
    "Attack",
    ...GENERIC_COMBAT_ACTION_LABELS,
    "Help (Ability Check)",
    "Unarmed Strike (Grapple)",
    "Unarmed Strike (Shove)",
    "Nimble Escape",
    "Move",
    "Drop Prone",
    "Interact with an Object",
    "Ready",
    "End Turn",
  ]);
  const goblinAttack = attackSubjectFromActs(goblinActs, "goblin", "Scimitar");

  const goblinTarget = await callTool(client, "fill_battle_hole", {
    subject: goblinAttack,
    fill: attackTargetFill(goblinAttack, "fighter"),
  });
  const goblinAttackRoll = jsonObjectArrayAt(
    goblinTarget,
    "envelope.frontier.holes",
  ).find((hole) => hole.kind === "attackRoll");
  assert.ok(goblinAttackRoll);
  await callTool(client, "fill_battle_hole", {
    subject: goblinAttack,
    fill: attackRollFill(
      20,
      18,
      typeof goblinAttackRoll.rollMode === "string"
        ? goblinAttackRoll.rollMode
        : undefined,
    ),
  });
  const goblinDamage = await callTool(client, "fill_battle_hole", {
    subject: goblinAttack,
    fill: rolledDiceFill("battle:attack:damage-result:1d6+2-slashing", [[5]]),
  });
  assert.equal(combatantHp(goblinDamage, "fighter"), 5);
  const inBattleDetail = await callTool(client, "inspect_character_session", {
    characterId,
  });
  assert.equal(get(inBattleDetail, "detail.tag"), "inBattle");
  assert.equal(
    get(inBattleDetail, "detail.battleId"),
    "battle:stdio-accepted-vertical",
  );
  assert.equal(get(inBattleDetail, "detail.sheet"), undefined);
  assert.equal(get(inBattleDetail, "detail.sheetProjection"), undefined);

  const inBattleQuery = await expectToolError(
    client,
    "query_character_session",
    {
      characterId,
      query: { kind: "linkedSpeedGrants" },
    },
  );
  assert.equal(
    get(inBattleQuery, "details.code"),
    "CHARACTER_SESSION_QUERY_IN_BATTLE",
  );

  const ended = await callTool(client, "end_battle", {});
  assert.equal(get(ended, "endedBattleId"), "battle:stdio-accepted-vertical");
  assert.deepEqual(get(ended, "session.battleState"), { tag: "none" });

  const listed = await callTool(client, "list_characters", {});
  assert.equal(get(listed, "characters.0.status"), "available");
  assert.equal(get(listed, "characters.0.displayName"), "Orc Soldier Fighter");
  assert.equal(get(listed, "characters.0.hitPoints.current"), 5);
  assert.equal(get(listed, "characters.0.hitPoints.maximum"), 12);
  const continuedDetail = await callTool(client, "inspect_character_session", {
    characterId,
  });
  assert.equal(get(continuedDetail, "detail.sheetProjection.currentHp"), 5);
  assert.equal(
    get(continuedDetail, "detail.sheetProjection.hitPointMaximum"),
    12,
  );
  assert.equal(
    jsonObjectArrayAt(listed, "characters").some(
      (character) => character.displayName === "Goblin Warrior",
    ),
    false,
  );

  const abilityQuery = await callTool(client, "query_character_session", {
    characterId,
    query: {
      kind: "abilityCheckAbility",
      skill: "athletics",
      defaultAbility: "str",
      activeFeatureUnitIds: [],
    },
  });
  assert.equal(get(abilityQuery, "query.kind"), "abilityCheckAbility");
  assert.equal(get(abilityQuery, "query.projection.defaultAbility"), "str");
  assert.deepEqual(
    get(abilityQuery, "query.projection.optionalSubstitutions"),
    [],
  );

  const knownFormsQuery = await expectToolError(
    client,
    "query_character_session",
    {
      characterId,
      query: { kind: "knownForms" },
    },
  );
  assert.equal(
    get(knownFormsQuery, "details.code"),
    "CHARACTER_SESSION_QUERY_REJECTED",
  );
  return { draftId, characterId, statBlockId };
}

/**
 * Runs one model-facing newcomer path over the real MCP protocol. The path
 * deliberately keeps all facts returned by the preceding operation and then
 * exercises the shared Character Session and Battle lifecycle surfaces before
 * returning to the durable Character Session list.
 */
export async function verifyCompleteNewcomerJourney(
  client: Client,
  additionalExpectedToolNames: ReadonlyArray<PlaySessionToolName> = [],
) {
  await verifyToolContract(client, additionalExpectedToolNames);
  const baseline = await verifyBaselineVertical(client);
  const { characterId } = baseline;

  const queried = await callTool(client, "query_character_session", {
    characterId,
    query: {
      kind: "abilityCheckAbility",
      skill: "athletics",
      defaultAbility: "str",
      activeFeatureUnitIds: [],
    },
  });
  assert.equal(get(queried, "query.projection.defaultAbility"), "str");

  const advanced = await callTool(client, "apply_character_session_operation", {
    characterId,
    operation: {
      kind: "advanceClassLevel",
      levelGain: {
        tag: "classLevelGain",
        classUnitId: "class_fighter",
        hitPointRule: { tag: "fixedHigherLevelGain" },
      },
    },
  });
  assert.equal(get(advanced, "detail.tag"), "available");

  const rested = await callTool(client, "apply_character_session_operation", {
    characterId,
    operation: {
      kind: "completeShortRest",
      restedTicks: ELAPSED_TIME_TICKS_PER_HOUR,
      spendHitDice: [{ classUnitId: "class_fighter", roll: 3 }],
    },
  });
  assert.equal(get(rested, "result.tag"), "shortRestCompleted");

  const healedAfterRest = await callTool(client, "list_characters", {});
  const healedCharacter = jsonObjectArrayAt(healedAfterRest, "characters").find(
    (row) => row.characterId === characterId,
  );
  assert.ok(healedCharacter, "Short Rest must retain the Character Session.");
  assert.equal(get(healedCharacter, "hitPoints.current"), 10);
  assert.equal(get(healedCharacter, "hitDice.0.spent"), 1);

  // This boundary remains intentionally exercised as a typed exclusion: the
  // baseline Fighter does not own Lay On Hands, so the caller must not invent
  // a feature capability merely because the operation is advertised.
  await expectToolError(client, "apply_character_session_operation", {
    characterId,
    operation: {
      kind: "applyLayOnHands",
      targetCharacterId: characterId,
      restoreHp: 1,
      removePoisoned: false,
    },
  });

  const dice = await callTool(client, "roll_dice", {
    groups: [
      { dice: 1, dieSize: 20 },
      { dice: 2, dieSize: 6 },
    ],
  });
  assert.equal(get(dice, "requestId"), undefined);
  assert.equal(get(dice, "disposition"), undefined);
  assert.equal(get(dice, "randomSource"), undefined);
  assert.deepEqual(
    jsonObjectArrayAt(dice, "groups").map((group) => group.dieSize),
    [20, 6],
  );

  // This existing level-9 creation path keeps the resource spend in the same
  // Play Session while still making the chosen character through real holes.
  const rangerFacts = await verifyLevelNineRangerExpertiseSheetScenario(client);
  const { characterId: rangerId } = rangerFacts;
  const freeCast = await callTool(client, "apply_character_session_operation", {
    characterId: rangerId,
    operation: {
      kind: "spendSpellAccessFreeCast",
      sourceUnitId: "ranger_favored_enemy",
      spellId: "hunters_mark",
    },
  });
  assert.equal(get(freeCast, "result.tag"), "spellAccessFreeCastSpent");

  const setup = await callTool(client, "start_battle", {
    battleId: "battle:stdio-complete-newcomer-setup",
    initiativeMode: "initialSetup",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId,
        combatantId: "newcomer-fighter",
        initiative: 18,
      },
      {
        kind: "statBlock",
        ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
        statBlockId: "stat_block_goblin_warrior",
        combatantId: "newcomer-goblin",
        initiative: 7,
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  assert.equal(get(setup, "session.battleState.tag"), "initialInitiativeSetup");
  const battleId = parseString(
    get(setup, "session.battleState.battleId"),
    "session.battleState.battleId",
  );

  const active = await callTool(client, "battle_lifecycle", {
    operation: { kind: "finalizeInitialInitiativeSetup" },
  });
  assert.equal(get(active, "session.battleState.tag"), "activeBattle");
  const activeActorId = parseString(
    get(active, "envelope.checkpoint.currentActorId"),
    "envelope.checkpoint.currentActorId",
  );

  const added = await callTool(client, "battle_lifecycle", {
    operation: {
      kind: "addCombatant",
      combatant: {
        kind: "statBlock",
        ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
        statBlockId: "stat_block_skeleton",
        combatantId: "newcomer-skeleton",
        initiative: 4,
        admissionSource: { kind: "encounterParticipant" },
      },
    },
  });
  assert.equal(get(added, "result.tag"), "combatantAdded");

  const removed = await callTool(client, "battle_lifecycle", {
    operation: {
      kind: "removeCombatant",
      combatantId: "newcomer-skeleton",
    },
  });
  assert.equal(get(removed, "result.tag"), "combatantRemoved");

  const endedFighterTurn = await callTool(client, "end_turn", {
    actorId: activeActorId,
  });
  const nextActorId = parseString(
    get(endedFighterTurn, "envelope.checkpoint.currentActorId"),
    "envelope.checkpoint.currentActorId",
  );
  await callTool(client, "end_turn", { actorId: nextActorId });

  const ended = await callTool(client, "end_battle", {});
  assert.equal(get(ended, "session.battleState.tag"), "none");
  assert.equal(get(ended, "endedBattleId"), battleId);

  const listed = await callTool(client, "list_characters", {});
  const characterRows = jsonObjectArrayAt(listed, "characters");
  assert.ok(
    characterRows.some(
      (row) => row.characterId === characterId && row.status === "available",
    ),
  );
  assert.ok(
    characterRows.some(
      (row) => row.characterId === rangerId && row.status === "available",
    ),
  );

  return {
    shortRestHealing: {
      currentHp: get(healedCharacter, "hitPoints.current"),
      spentHitDice: get(healedCharacter, "hitDice.0.spent"),
    },
  };
}

export async function verifyRuntimeAssignedDraftReplay(
  client: Client,
): Promise<{ readonly draftId: string }> {
  const created = await callTool(client, "create_character_draft", {});
  const draftId = parseString(get(created, "draft.draftId"), "draft.draftId");
  const discovered = await callTool(client, "get_character_creation_choices", {
    draftId,
  });
  assert.equal(get(discovered, "draft.draftId"), draftId);
  return { draftId };
}

export async function verifyWidthVertical(client: Client) {
  const fighterDraftId = "draft:stdio-post5-orc-soldier-fighter-two";
  const wizardDraftId = "draft:stdio-post5-elf-soldier-wizard-two";
  await createAndFinalizeFighterTwo(client, fighterDraftId);
  const finalizedWizard = await createAndFinalizeElfWizardTwo(
    client,
    wizardDraftId,
  );
  assert.deepEqual(
    get(
      finalizedWizard,
      "finalization.build.spellcasting.slotPools.spellcasting.slots",
    ),
    [{ count: 3, spellLevel: 1 }],
  );
  assert.equal(
    get(finalizedWizard, "finalization.build.species"),
    "species_elf",
  );
  assert.ok(
    (
      get(
        finalizedWizard,
        "finalization.build.spellcasting.sources.0.cantrips",
      ) as string[]
    ).includes("ray_of_frost"),
  );
  const preparedSpells = get(
    finalizedWizard,
    "finalization.build.spellcasting.sources.0.preparedSpells",
  ) as string[];
  assert.ok(preparedSpells.includes("magic_missile"));
  assert.ok(preparedSpells.includes("shield"));

  const selected = await callTool(client, "select_stat_block", {
    statBlockId: "stat_block_skeleton",
  });
  assert.equal(get(selected, "selectedStatBlock.name"), "Skeleton");
  assert.deepEqual(
    get(selected, "selectedStatBlock.statBlock.vulnerabilities.damageTypes"),
    ["bludgeoning"],
  );
  assert.deepEqual(
    get(selected, "selectedStatBlock.statBlock.immunities.damageTypes"),
    ["poison"],
  );

  const started = await callTool(client, "start_battle", {
    battleId: "battle:stdio-post5-width",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId: testCharacterId(fighterDraftId),
        combatantId: "fighter",
        initiative: 18,
      },
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId: testCharacterId(wizardDraftId),
        combatantId: "wizard",
        initiative: 14,
      },
      statBlockCombatant("skeleton-a", "stat_block_skeleton", 8, [
        { ammunition: "arrow", remaining: 20 },
      ]),
      statBlockCombatant("skeleton-b", "stat_block_skeleton", 7, [
        { ammunition: "arrow", remaining: 20 },
      ]),
      statBlockCombatant("goblin", "stat_block_goblin_warrior", 6, [
        { ammunition: "arrow", remaining: 20 },
      ]),
    ],
  });
  assert.deepEqual(get(started, "envelope.checkpoint.turnOrder"), [
    "fighter",
    "wizard",
    "skeleton-a",
    "skeleton-b",
    "goblin",
  ]);
  assert.equal(combatantHp(started, "fighter"), 20);
  assert.equal(combatantHp(started, "wizard"), 14);
  assert.equal(combatantHp(started, "skeleton-a"), 13);
  assert.equal(combatantHp(started, "skeleton-b"), 13);
  assert.equal(combatantHp(started, "goblin"), 10);

  const fighterActs = await callTool(client, "discover_battle_acts", {});
  assert.deepEqual(actionLabels(fighterActs), [
    "Attack",
    "Attack",
    // An Unarmed Strike that first stows, or first drops, the held weapon.
    "Attack",
    "Attack",
    ...GENERIC_COMBAT_ACTION_LABELS_WITH_HELP,
    "Help (Ability Check)",
    "Unarmed Strike (Shove)",
    // A Grapple or Shove that first stows, or first drops, the held weapon.
    "Unarmed Strike (Grapple)",
    "Unarmed Strike (Grapple)",
    "Unarmed Strike (Shove)",
    "Unarmed Strike (Shove)",
    "Adrenaline Rush: Dash",
    "Second Wind",
    "Action Surge",
    "Move",
    "Drop Prone",
    "Interact with an Object",
    "Ready",
    "End Turn",
  ]);
  const flailSubject = attackSubjectFromActs(fighterActs, "fighter", "Flail");
  const actionSurgeSubject = actionSubjectFromActs(
    fighterActs,
    "fighter",
    "Action Surge",
  );

  const afterFirstTarget = await callTool(client, "fill_battle_hole", {
    subject: flailSubject,
    fill: attackTargetFill(flailSubject, "skeleton-a"),
  });
  const afterFirstAttackRoll = await declineAttackDamageUses(
    client,
    flailSubject,
    await callTool(client, "fill_battle_hole", {
      subject: flailSubject,
      fill: battleAttackRollFill(
        resultHole(afterFirstTarget, "attackRoll").holeId,
        18,
        15,
      ),
    }),
  );
  const afterBludgeoning = await callTool(client, "fill_battle_hole", {
    subject: flailSubject,
    fill: rolledDiceFill(
      resultHole(afterFirstAttackRoll, "rolledDice").holeId,
      [[1]],
    ),
  });
  assert.equal(combatantHp(afterBludgeoning, "skeleton-a"), 5);

  const resolvedActionSurge = await callTool(client, "resolve_battle_act", {
    subject: actionSurgeSubject,
  });
  assert.equal(get(resolvedActionSurge, "result.tag"), "resolved");
  const afterSecondTarget = await callTool(client, "fill_battle_hole", {
    subject: flailSubject,
    fill: attackTargetFill(flailSubject, "skeleton-a"),
  });
  const afterSecondAttackRoll = await callTool(client, "fill_battle_hole", {
    subject: flailSubject,
    fill: battleAttackRollFill(
      resultHole(afterSecondTarget, "attackRoll").holeId,
      1,
      1,
    ),
  });
  assert.equal(get(afterSecondAttackRoll, "result.tag"), "resolved");
  assert.equal(combatantHp(afterSecondAttackRoll, "skeleton-a"), 5);

  assert.equal(
    get(
      await callTool(client, "end_turn", { actorId: "fighter" }),
      "envelope.checkpoint.currentActorId",
    ),
    "wizard",
  );

  const wizardActs = await callTool(client, "discover_battle_acts", {});
  assert.ok(actionLabels(wizardActs).includes("Magic Missile"));
  assert.ok(actionLabels(wizardActs).includes("Ray of Frost"));
  const rayOfFrostAct = battleActByLabel(wizardActs, "Ray of Frost");
  assert.ok(rayOfFrostAct, "Missing Ray of Frost act");
  const rayOfFrostSubject = rayOfFrostAct.subject;
  const rayOfFrostTargetHole = singleInitialHoleOfKind(
    rayOfFrostAct,
    "targetChoice",
  );
  const afterRayTarget = await callTool(client, "fill_battle_hole", {
    subject: rayOfFrostSubject,
    fill: targetFill(rayOfFrostTargetHole, "skeleton-b", 30),
  });
  assert.equal(get(afterRayTarget, "result.tag"), "needsHoles");
  const rayAttackHole = resultHole(afterRayTarget, "attackRoll");
  const afterRayAttack = await callTool(client, "fill_battle_hole", {
    subject: rayOfFrostSubject,
    fill: battleAttackRollFill(rayAttackHole.holeId, 18, 15),
  });
  assert.equal(get(afterRayAttack, "result.tag"), "needsHoles");
  const rayDamageHole = resultHole(afterRayAttack, "rolledDice");
  const afterRayDamage = await callTool(client, "fill_battle_hole", {
    subject: rayOfFrostSubject,
    fill: rolledDiceFill(rayDamageHole.holeId, [[4]]),
  });
  assert.equal(get(afterRayDamage, "result.tag"), "resolved");
  assert.deepEqual(wizardSpellSlots(afterRayDamage), [
    { count: 3, expended: 0, spellLevel: 1 },
  ]);
  assert.equal(combatantHp(afterRayDamage, "skeleton-b"), 9);

  assert.equal(
    get(
      await callTool(client, "end_turn", { actorId: "wizard" }),
      "envelope.checkpoint.currentActorId",
    ),
    "skeleton-a",
  );
  assert.equal(
    get(
      await callTool(client, "end_turn", { actorId: "skeleton-a" }),
      "envelope.checkpoint.currentActorId",
    ),
    "skeleton-b",
  );
  const skeletonActs = await callTool(client, "discover_battle_acts", {});
  const skeletonAttack = attackSubjectFromActs(
    skeletonActs,
    "skeleton-b",
    "Shortsword",
  );

  await callTool(client, "fill_battle_hole", {
    subject: skeletonAttack,
    fill: attackTargetFill(skeletonAttack, "fighter"),
  });
  await callTool(client, "fill_battle_hole", {
    subject: skeletonAttack,
    fill: attackRollFill(20, 15),
  });
  const afterSkeletonAttack = await callTool(client, "fill_battle_hole", {
    subject: skeletonAttack,
    fill: rolledDiceFill("battle:attack:damage-result:1d6+3-piercing", [[1]]),
  });
  assert.equal(combatantHp(afterSkeletonAttack, "fighter"), 16);

  assert.equal(
    get(
      await callTool(client, "end_turn", { actorId: "skeleton-b" }),
      "envelope.checkpoint.currentActorId",
    ),
    "goblin",
  );
  assert.equal(
    get(
      await callTool(client, "end_turn", { actorId: "goblin" }),
      "envelope.checkpoint.currentActorId",
    ),
    "fighter",
  );
  assert.equal(
    get(
      await callTool(client, "end_turn", { actorId: "fighter" }),
      "envelope.checkpoint.currentActorId",
    ),
    "wizard",
  );

  const nextWizardActs = await callTool(client, "discover_battle_acts", {});
  const magicMissileAct = battleActByLabel(nextWizardActs, "Magic Missile");
  assert.ok(magicMissileAct, "Missing Magic Missile act");
  const magicMissileSubject = magicMissileAct.subject;
  const magicMissileTargetHole = singleInitialHoleOfKind(
    magicMissileAct,
    "spellTargetAllocation",
  );

  const afterMagicMissileTargets = await callTool(client, "fill_battle_hole", {
    subject: magicMissileSubject,
    fill: {
      kind: "spellTargetAllocation",
      holeId: magicMissileTargetHole.holeId,
      value: { allocations: [{ targetId: "skeleton-b", count: 3 }] },
      spatialFacts: [
        {
          kind: "spellTarget",
          casterId: "wizard",
          targetId: "skeleton-b",
          sourceProcedureRef:
            sourceProcedureRefFromSubject(magicMissileSubject),
        },
      ],
    },
  });
  assert.equal(get(afterMagicMissileTargets, "result.tag"), "needsHoles");
  const magicMissileDamageHole = resultHole(
    afterMagicMissileTargets,
    "rolledDice",
  );
  const afterMagicMissile = await callTool(client, "fill_battle_hole", {
    subject: magicMissileSubject,
    fill: rolledDiceFill(magicMissileDamageHole.holeId, [[2, 2, 2]]),
  });
  assert.equal(get(afterMagicMissile, "result.tag"), "resolved");
  assert.equal(combatantHp(afterMagicMissile, "skeleton-b"), 0);
  assert.deepEqual(wizardSpellSlots(afterMagicMissile), [
    { count: 3, expended: 1, spellLevel: 1 },
  ]);

  const ended = await callTool(client, "end_battle", {});
  const characterIds = get(ended, "session.characterIds") as string[];
  assert.ok(characterIds.includes(testCharacterId(fighterDraftId)));
  assert.ok(characterIds.includes(testCharacterId(wizardDraftId)));
  const listed = await callTool(client, "list_characters", {});
  const fighter = characterRow(listed, testCharacterId(fighterDraftId));
  const wizard = characterRow(listed, testCharacterId(wizardDraftId));
  assert.equal(get(fighter, "hitPoints.current"), 16);
  assert.equal(get(fighter, "hitPoints.maximum"), 20);
  assert.equal(get(wizard, "hitPoints.current"), 14);
  assert.deepEqual(get(wizard, "spellSlots"), [
    { count: 3, expended: 1, spellLevel: 1 },
  ]);
  const characterId = testCharacterId(wizardDraftId);
  const inspected = await callTool(client, "inspect_character_session", {
    characterId,
  });
  const startedRitual = await callTool(
    client,
    "apply_character_session_operation",
    {
      characterId,
      operation: wizardFamiliarStart(
        get(inspected, "detail.findFamiliarRitual.expectedGeneration"),
        "protocol-retained-familiar",
      ),
    },
  );
  const retained = await callTool(client, "apply_character_session_operation", {
    characterId,
    operation: wizardFamiliarInterval(
      get(startedRitual, "result.progress"),
      700,
      "completion",
    ),
  });
  assert.equal(
    get(retained, "result.companionId"),
    "protocol-retained-familiar",
  );
  const retainedDetail = await callTool(client, "inspect_character_session", {
    characterId: testCharacterId(wizardDraftId),
  });
  assert.equal(
    get(
      retainedDetail,
      "detail.sheetProjection.companion.companion.manifestation.resolvedStatBlockId",
    ),
    "stat_block_cat",
  );
}

export async function verifyLevelThreeWizardVertical(client: Client) {
  const wizardDraftId = "draft:stdio-level-three-elf-soldier-wizard";
  const finalizedWizard = await createAndFinalizeElfWizardThree(
    client,
    wizardDraftId,
  );
  assert.deepEqual(
    get(
      finalizedWizard,
      "finalization.build.spellcasting.slotPools.spellcasting.slots",
    ),
    [
      { count: 4, spellLevel: 1 },
      { count: 2, spellLevel: 2 },
    ],
  );
  assert.equal(
    get(finalizedWizard, "finalization.build.species"),
    "species_elf",
  );
  assert.ok(
    stringArrayAt(
      finalizedWizard,
      "finalization.build.spellcasting.sources.0.spellbook",
    ).includes("scorching_ray"),
  );
  assert.ok(
    stringArrayAt(
      finalizedWizard,
      "finalization.build.spellcasting.sources.0.preparedSpells",
    ).includes("scorching_ray"),
  );

  const listedBeforeBattle = await callTool(client, "list_characters", {});
  assert.deepEqual(
    get(
      characterRow(listedBeforeBattle, testCharacterId(wizardDraftId)),
      "spellSlots",
    ),
    [
      { count: 4, expended: 0, spellLevel: 1 },
      { count: 2, expended: 0, spellLevel: 2 },
    ],
  );

  const selected = await callTool(client, "select_stat_block", {
    statBlockId: "stat_block_sphinx_of_wonder",
  });
  assert.equal(get(selected, "selectedStatBlock.name"), "Sphinx of Wonder");

  const started = await callTool(client, "start_battle", {
    battleId: "battle:stdio-level-three-scorching-ray",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId: testCharacterId(wizardDraftId),
        combatantId: "wizard-level-3",
        initiative: 16,
      },
      statBlockCombatant("sphinx", "stat_block_sphinx_of_wonder", 8, []),
    ],
  });
  assert.deepEqual(get(started, "envelope.checkpoint.turnOrder"), [
    "wizard-level-3",
    "sphinx",
  ]);
  assert.deepEqual(wizardSpellSlotsFor(started, "wizard-level-3"), [
    { count: 4, expended: 0, spellLevel: 1 },
    { count: 2, expended: 0, spellLevel: 2 },
  ]);

  const wizardActs = await callTool(client, "discover_battle_acts", {});
  const scorchingRayAct = battleActByLabel(wizardActs, "Scorching Ray");
  assert.ok(scorchingRayAct, "Missing Scorching Ray act");
  const targetHoles = initialHolesOfKind(scorchingRayAct, "targetChoice");
  assert.equal(targetHoles.length, 3);
  const scorchingRaySubject = scorchingRayAct.subject;

  let pendingScorchingRay = wizardActs;
  for (const hole of targetHoles) {
    pendingScorchingRay = await callTool(client, "fill_battle_hole", {
      subject: scorchingRaySubject,
      fill: spellTargetFill(
        hole.holeId,
        "wizard-level-3",
        "sphinx",
        sourceProcedureRefFromHole(hole),
        30,
      ),
    });
  }

  let next = await fillAttackSequencePart(client, {
    subject: scorchingRaySubject,
    pending: pendingScorchingRay,
    attackTotal: 18,
    naturalD20: 13,
    damageRolls: [3, 4],
  });
  assert.equal(combatantHp(next, "sphinx"), 24);
  next = await fillAttackSequencePart(client, {
    subject: scorchingRaySubject,
    pending: next,
    attackTotal: 17,
    naturalD20: 12,
    damageRolls: [2, 3],
  });
  assert.equal(combatantHp(next, "sphinx"), 24);
  next = await fillAttackSequencePart(client, {
    subject: scorchingRaySubject,
    pending: next,
    attackTotal: 16,
    naturalD20: 11,
    damageRolls: [1, 1],
  });
  assert.equal(get(next, "result.tag"), "resolved");
  assert.equal(combatantHp(next, "sphinx"), 10);
  assert.deepEqual(wizardSpellSlotsFor(next, "wizard-level-3"), [
    { count: 4, expended: 0, spellLevel: 1 },
    { count: 2, expended: 1, spellLevel: 2 },
  ]);

  const ended = await callTool(client, "end_battle", {});
  assert.equal(
    get(ended, "endedBattleId"),
    "battle:stdio-level-three-scorching-ray",
  );
  const listedAfterBattle = await callTool(client, "list_characters", {});
  const wizard = characterRow(
    listedAfterBattle,
    testCharacterId(wizardDraftId),
  );
  assert.equal(get(wizard, "displayName"), "Elf Soldier Wizard 3");
  assert.deepEqual(get(wizard, "spellSlots"), [
    { count: 4, expended: 0, spellLevel: 1 },
    { count: 2, expended: 1, spellLevel: 2 },
  ]);
}

export async function verifyLevelFourWizardVertical(client: Client) {
  const workflow = await callTool(client, "describe_mcp_workflow", {});
  assert.equal(get(workflow, "resultPaths.creationHoles"), "holes");
  assert.equal(
    get(workflow, "resultPaths.draftRevision"),
    "draft.revision or storedDraft.revision",
  );

  const units = await callTool(client, "list_catalog_units", {});
  assert.ok(
    unitSummaries(units, "class").some((unit) => unit.id === "class_wizard"),
  );
  assert.ok(
    unitSummaries(units, "class_feature").some(
      (unit) => unit.id === "wizard_ability_score_improvement_l4",
    ),
  );

  const wizardDraftId = "draft:stdio-level-four-elf-soldier-wizard";
  const finalizedWizard = await createAndFinalizeElfWizardFour(
    client,
    wizardDraftId,
  );
  assert.equal(get(finalizedWizard, "finalization.tag"), "ready");
  assert.deepEqual(get(finalizedWizard, "finalization.build.abilityScores"), {
    str: 10,
    dex: 14,
    con: 14,
    int: 17,
    wis: 10,
    cha: 12,
  });
  assert.deepEqual(
    get(
      finalizedWizard,
      "finalization.build.spellcasting.slotPools.spellcasting.slots",
    ),
    [
      { count: 4, spellLevel: 1 },
      { count: 3, spellLevel: 2 },
    ],
  );
  assert.ok(
    jsonObjectArrayAt(finalizedWizard, "finalization.build.features").some(
      (feature) =>
        feature.kind === "selectedClassChoice" &&
        feature.selectedFromUnitId === "wizard_ability_score_improvement_l4" &&
        feature.unitId === "feat_ability_score_improvement",
    ),
  );

  const listedBeforeBattle = await callTool(client, "list_characters", {});
  const wizard = characterRow(
    listedBeforeBattle,
    testCharacterId(wizardDraftId),
  );
  assert.equal(get(wizard, "displayName"), "Elf Soldier Wizard 4");
  assert.equal(get(wizard, "hitPoints.current"), 26);
  assert.equal(get(wizard, "hitPoints.maximum"), 26);
  assert.deepEqual(get(wizard, "build.abilityScores"), {
    str: 10,
    dex: 14,
    con: 14,
    int: 17,
    wis: 10,
    cha: 12,
  });
  assert.deepEqual(get(wizard, "spellSlots"), [
    { count: 4, expended: 0, spellLevel: 1 },
    { count: 3, expended: 0, spellLevel: 2 },
  ]);

  const started = await callTool(client, "start_battle", {
    battleId: "battle:stdio-level-four-wizard-asi",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId: testCharacterId(wizardDraftId),
        combatantId: "wizard-level-4",
        initiative: 16,
      },
      statBlockCombatant("sphinx", "stat_block_sphinx_of_wonder", 8, []),
    ],
  });
  assert.deepEqual(get(started, "envelope.checkpoint.turnOrder"), [
    "wizard-level-4",
    "sphinx",
  ]);
  assert.deepEqual(wizardSpellSlotsFor(started, "wizard-level-4"), [
    { count: 4, expended: 0, spellLevel: 1 },
    { count: 3, expended: 0, spellLevel: 2 },
  ]);

  const wizardActs = await callTool(client, "discover_battle_acts", {});
  assert.ok(battleActByLabel(wizardActs, "Scorching Ray"));
}

export async function verifyLevelFiveWizardFireballSheetScenario(
  client: Client,
) {
  const workflow = await callTool(client, "describe_mcp_workflow", {});
  assert.equal(get(workflow, "resultPaths.creationHoles"), "holes");
  assert.equal(
    get(workflow, "resultPaths.draftRevision"),
    "draft.revision or storedDraft.revision",
  );

  const units = await callTool(client, "list_catalog_units", {});
  assert.ok(
    unitSummaries(units, "class").some((unit) => unit.id === "class_wizard"),
  );
  assert.ok(
    unitSummaries(units, "spell").some((unit) => unit.id === "fireball"),
  );

  const finalizedWizard = await createAndFinalizeElfWizardFive(
    client,
    levelFiveWizardFireballDraftId,
  );
  assert.equal(get(finalizedWizard, "finalization.tag"), "ready");
  assert.equal(
    get(finalizedWizard, "finalization.build.species"),
    "species_elf",
  );
  assert.deepEqual(
    get(
      finalizedWizard,
      "finalization.build.spellcasting.slotPools.spellcasting.slots",
    ),
    levelFiveWizardSlotCapacities,
  );
  assert.ok(
    stringArrayAt(
      finalizedWizard,
      "finalization.build.spellcasting.sources.0.spellbook",
    ).includes("fireball"),
  );
  assert.ok(
    stringArrayAt(
      finalizedWizard,
      "finalization.build.spellcasting.sources.0.preparedSpells",
    ).includes("fireball"),
  );

  const listedBeforeBattle = await callTool(client, "list_characters", {});
  const wizard = characterRow(
    listedBeforeBattle,
    testCharacterId(levelFiveWizardFireballDraftId),
  );
  assert.equal(get(wizard, "displayName"), "Elf Soldier Wizard 5");
  assert.equal(get(wizard, "hitPoints.current"), 32);
  assert.equal(get(wizard, "hitPoints.maximum"), 32);
  assert.ok(
    stringArrayAt(wizard, "build.spellcasting.sources.0.spellbook").includes(
      "fireball",
    ),
  );
  assert.ok(
    stringArrayAt(
      wizard,
      "build.spellcasting.sources.0.preparedSpells",
    ).includes("fireball"),
  );
  assert.deepEqual(
    get(wizard, "spellSlots"),
    levelFiveWizardUnexpendedSpellSlots,
  );
}

export async function verifyLevelFiveWizardFireballBattleHandoff(
  client: Client,
) {
  const workflow = await callTool(client, "describe_mcp_workflow", {});
  assert.equal(
    get(workflow, "resultPaths.battleActs"),
    "envelope.frontier.acts",
  );
  assert.equal(
    get(workflow, "resultPaths.battleCombatants"),
    "envelope.checkpoint.combatants",
  );

  const units = await callTool(client, "list_catalog_units", {});
  assert.ok(
    unitSummaries(units, "spell").some((unit) => unit.id === "fireball"),
  );

  const finalizedWizard = await createAndFinalizeElfWizardFive(
    client,
    levelFiveWizardFireballDraftId,
  );
  assert.equal(get(finalizedWizard, "finalization.tag"), "ready");

  const listedBeforeBattle = await callTool(client, "list_characters", {});
  assert.deepEqual(
    get(
      characterRow(
        listedBeforeBattle,
        testCharacterId(levelFiveWizardFireballDraftId),
      ),
      "spellSlots",
    ),
    levelFiveWizardUnexpendedSpellSlots,
  );

  const selected = await callTool(client, "select_stat_block", {
    statBlockId: "stat_block_sphinx_of_wonder",
  });
  assert.equal(get(selected, "selectedStatBlock.name"), "Sphinx of Wonder");

  const started = await callTool(client, "start_battle", {
    battleId: levelFiveWizardFireballBattleId,
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId: testCharacterId(levelFiveWizardFireballDraftId),
        combatantId: levelFiveWizardFireballCombatantId,
        initiative: 16,
      },
      statBlockCombatant("sphinx", "stat_block_sphinx_of_wonder", 8, []),
    ],
  });
  assert.equal(
    get(started, "envelope.checkpoint.battleId"),
    levelFiveWizardFireballBattleId,
  );
  assert.deepEqual(get(started, "envelope.checkpoint.turnOrder"), [
    levelFiveWizardFireballCombatantId,
    "sphinx",
  ]);
  assert.deepEqual(
    wizardSpellSlotsFor(started, levelFiveWizardFireballCombatantId),
    levelFiveWizardUnexpendedSpellSlots,
  );

  const wizardActs = await callTool(client, "discover_battle_acts", {});
  assert.equal(
    get(wizardActs, "envelope.checkpoint.currentActorId"),
    levelFiveWizardFireballCombatantId,
  );
  const fireballAct = battleActByLabel(wizardActs, "Fireball");
  assert.ok(fireballAct, "Missing Fireball act");
  const savingThrowHole = singleInitialHoleOfKind(
    fireballAct,
    "savingThrowOutcome",
  );

  const incompleteArea = await callTool(client, "fill_battle_hole", {
    subject: fireballAct.subject,
    fill: {
      kind: "savingThrowOutcome",
      holeId: savingThrowHole.holeId,
      value: {
        area: {
          originAnchorId: "sphinx",
          affectedTargetIds: ["sphinx"],
        },
        outcomes: [{ targetId: "sphinx", succeeded: false, withoutRoll: true }],
      },
    },
  });
  assert.equal(get(incompleteArea, "result.tag"), "invalid");
  assert.equal(get(incompleteArea, "result.reason"), "invalidFill");
  assert.deepEqual(
    wizardSpellSlotsFor(incompleteArea, levelFiveWizardFireballCombatantId),
    levelFiveWizardUnexpendedSpellSlots,
  );
  const retriedState = await callTool(client, "read_battle_state", {});
  const retriedHole = resultHole(retriedState, "savingThrowOutcome");
  const areaKind = get(retriedHole, "areaInput.kind");
  assert.equal(areaKind, "pointOriginSphereSaveDamageArea");

  const afterSavingThrow = await callTool(client, "fill_battle_hole", {
    subject: fireballAct.subject,
    fill: {
      kind: "savingThrowOutcome",
      holeId: savingThrowHole.holeId,
      value: {
        area: {
          kind: areaKind,
          originAnchor: { kind: "combatant", combatantId: "sphinx" },
          affectedTargetIds: ["sphinx"],
          objectIgnitionFacts: [],
        },
        outcomes: [{ targetId: "sphinx", succeeded: false, withoutRoll: true }],
      },
    },
  });
  assert.equal(get(afterSavingThrow, "result.tag"), "needsHoles");
  const damageHole = resultHole(afterSavingThrow, "rolledDice");
  const afterDamage = await callTool(client, "fill_battle_hole", {
    subject: fireballAct.subject,
    fill: rolledDiceFill(damageHole.holeId, [[4, 4, 4, 4, 3, 3, 3, 3]]),
  });
  assert.equal(get(afterDamage, "result.tag"), "resolved");
  assert.deepEqual(
    wizardSpellSlotsFor(afterDamage, levelFiveWizardFireballCombatantId),
    levelFiveWizardOneThirdLevelSlotExpended,
  );
}

async function startVampiricTouchEncounter(client: Client) {
  const draftId = "draft:vampiric-touch-wizard";
  const finalized = await createAndFinalizeElfWizardFive(
    client,
    draftId,
    "vampiric_touch",
    "sleep",
  );
  assert.equal(get(finalized, "finalization.tag"), "ready");
  for (const field of ["spellbook", "preparedSpells"]) {
    assert.ok(
      stringArrayAt(
        finalized,
        `finalization.build.spellcasting.sources.0.${field}`,
      ).includes("vampiric_touch"),
    );
  }
  const listed = await callTool(client, "list_characters", {});
  const wizard = characterRow(listed, testCharacterId(draftId));
  const characterId = parseString(
    wizard.characterId,
    "created Wizard characterId",
  );
  assert.deepEqual(wizard.spellSlots, levelFiveWizardUnexpendedSpellSlots);
  const started = await callTool(client, "start_battle", {
    battleId: "battle:vampiric-touch",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      statBlockCombatant("ogre", "stat_block_ogre", 18, []),
      {
        kind: "characterSession",
        characterId,
        combatantId: "wizard",
        initiative: 16,
        ammunitionStocks: [],
      },
      statBlockCombatant("wight", "stat_block_wight", 8, []),
    ],
  });
  assert.deepEqual(get(started, "envelope.checkpoint.turnOrder"), [
    "ogre",
    "wizard",
    "wight",
  ]);
  const maximumHp = combatantHp(started, "wizard");
  assert.equal(maximumHp, get(wizard, "hitPoints.maximum"));
  assert.deepEqual(
    [combatantHp(started, "ogre"), combatantHp(started, "wight")],
    [68, 82],
  );
  const ogreActs = await callTool(client, "discover_battle_acts", {});
  const club = attackActFromActs(ogreActs, "ogre", "Greatclub");
  const hole = singleInitialHoleOfKind(
    { initialHoles: jsonObjectArrayAt(club.act, "initialHoles") },
    "targetChoice",
  );
  const pending = await callTool(client, "fill_battle_hole", {
    subject: club.subject,
    fill: { ...attackTargetFill(club.subject, "wizard"), holeId: hole.holeId },
  });
  assert.equal(get(pending, "result.tag"), "needsHoles");
  const wounded = await fillAttackSequencePart(client, {
    subject: club.subject,
    pending,
    attackTotal: 21,
    naturalD20: 15,
    damageRolls: [1, 1],
  });
  assert.equal(get(wounded, "result.tag"), "resolved");
  assertTouchEncounterHp(wounded, maximumHp - 6, 68, 82);
  await callTool(client, "end_turn", { actorId: "ogre" });
  return { maximumHp, characterId };
}

function assertTouchEncounterHp(
  state: JsonObject,
  wizard: number,
  ogre: number,
  wight: number,
) {
  assert.deepEqual(
    ["wizard", "ogre", "wight"].map((id) => combatantHp(state, id)),
    [wizard, ogre, wight],
  );
}

async function nextWizardTurn(client: Client) {
  for (const actorId of ["wizard", "wight", "ogre"]) {
    await callTool(client, "end_turn", { actorId });
  }
  const acts = await callTool(client, "discover_battle_acts", {});
  assert.equal(get(acts, "envelope.checkpoint.currentActorId"), "wizard");
  assert.ok(battleActByLabel(acts, "Dodge"));
  return acts;
}

async function submitTouchTarget(
  client: Client,
  act: {
    readonly subject: JsonObject;
    readonly initialHoles: readonly JsonObject[];
  },
  targetId: string,
  distanceFeet: number,
) {
  const target = singleInitialHoleOfKind(act, "targetChoice");
  const request = target.spellTargetSpatialFactRequest;
  assert.ok(isJsonObject(request));
  assert.equal(request.casterId, "wizard");
  assert.equal(request.rangeFeet, 5);
  assert.equal(request.requiresExactDistance, true);
  assert.equal(request.visibility, "notSpecifiedByProcedure");
  assert.equal(request.requiresEnemyProximityQualification, undefined);
  assert.ok(stringArrayAt(target, "choices").includes(targetId));
  const subject = act.subject;
  return callTool(client, "fill_battle_hole", {
    subject,
    fill: {
      kind: "targetChoice",
      holeId: target.holeId,
      value: targetId,
      spatialFacts: [
        {
          kind: "spellTarget",
          casterId: request.casterId,
          targetId,
          sourceProcedureRef: request.sourceProcedureRef,
          distanceFeet,
        },
      ],
    },
  });
}

async function resolveTouchAgainst(
  client: Client,
  act: Parameters<typeof submitTouchTarget>[1],
  targetId: string,
) {
  const pending = await submitTouchTarget(client, act, targetId, 5);
  const subject = act.subject;
  assert.equal(get(pending, "result.tag"), "needsHoles");
  const settled = await fillAttackSequencePart(client, {
    subject,
    pending,
    attackTotal: 21,
    naturalD20: 15,
    damageRolls: [3, 4, 4],
    expectedDamageLabel: "Spell damage (3d6-necrotic)",
  });
  assert.equal(get(settled, "result.tag"), "resolved");
  return settled;
}

function vampiricTouchRepeat(payload: JsonObject) {
  const matches = jsonObjectArrayAt(payload, "envelope.frontier.acts").filter(
    (act) =>
      get(act, "subject.tag") === "actionSpell" &&
      get(act, "subject.actorId") === "wizard" &&
      get(act, "subject.mode.tag") === "repeatSiphon",
  );
  assert.ok(matches.length <= 1);
  const act = matches[0];
  if (!act) return undefined;
  assert.ok(isJsonObject(act.subject));
  return {
    subject: act.subject,
    initialHoles: jsonObjectArrayAt(act, "initialHoles"),
  };
}

function wizardEndConcentration(payload: JsonObject) {
  const matches = jsonObjectArrayAt(payload, "envelope.frontier.acts").filter(
    (act) =>
      get(act, "subject.tag") === "runtimeCommand" &&
      get(act, "subject.command") === "endConcentration" &&
      get(act, "subject.actorId") === "wizard",
  );
  assert.ok(matches.length <= 1);
  return matches[0];
}

export async function verifyLevelFiveWizardVampiricTouchBattleHandoff(
  client: Client,
) {
  const { maximumHp, characterId } = await startVampiricTouchEncounter(client);
  const beforeCast = await callTool(client, "discover_battle_acts", {});
  assert.equal(get(beforeCast, "envelope.checkpoint.currentActorId"), "wizard");
  assert.ok(battleActByLabel(beforeCast, "Dodge"));
  assert.equal(vampiricTouchRepeat(beforeCast), undefined);
  assert.equal(wizardEndConcentration(beforeCast), undefined);
  const cast = battleActByLabel(beforeCast, "Vampiric Touch");
  assert.ok(cast);
  assert.equal(cast.subject.tag, "actionSpell");
  assert.equal(get(cast.subject, "mode.tag"), "cast");
  const initial = await resolveTouchAgainst(client, cast, "wight");
  assertTouchEncounterHp(initial, maximumHp - 4, 68, 77);
  assert.deepEqual(
    wizardSpellSlots(initial),
    levelFiveWizardOneThirdLevelSlotExpended,
  );
  const afterCast = await callTool(client, "discover_battle_acts", {});
  assert.equal(battleActByLabel(afterCast, "Dodge"), undefined);
  assert.ok(wizardEndConcentration(afterCast));

  const skipped = vampiricTouchRepeat(await nextWizardTurn(client));
  assert.ok(skipped);
  const fresh = await nextWizardTurn(client);
  const repeat = vampiricTouchRepeat(fresh);
  assert.ok(repeat);
  assert.deepEqual(get(repeat.subject, "mode.turn"), {
    actorId: "wizard",
    round: get(fresh, "envelope.checkpoint.round"),
  });
  assert.notEqual(
    sourceProcedureRefFromSubject(repeat.subject),
    sourceProcedureRefFromSubject(cast.subject),
  );
  await assert.rejects(
    submitTouchTarget(client, skipped, "ogre", 5),
    /BATTLE_ACT_NOT_AVAILABLE/,
  );
  const beyondReach = await submitTouchTarget(client, repeat, "ogre", 10);
  assert.equal(get(beyondReach, "result.tag"), "invalid");
  assertTouchEncounterHp(beyondReach, maximumHp - 4, 68, 77);
  assert.deepEqual(wizardSpellSlots(beyondReach), wizardSpellSlots(initial));

  const repeated = await resolveTouchAgainst(client, repeat, "ogre");
  assertTouchEncounterHp(repeated, maximumHp, 57, 77);
  assert.deepEqual(wizardSpellSlots(repeated), wizardSpellSlots(initial));
  const afterRepeat = await callTool(client, "discover_battle_acts", {});
  assert.equal(battleActByLabel(afterRepeat, "Dodge"), undefined);
  const missedTurn = vampiricTouchRepeat(await nextWizardTurn(client));
  assert.ok(missedTurn);
  const targetPending = await submitTouchTarget(client, missedTurn, "ogre", 5);
  const attackRollHole = resultHole(targetPending, "attackRoll");
  const miss = await callTool(client, "fill_battle_hole", {
    subject: missedTurn.subject,
    fill: battleAttackRollFill(attackRollHole.holeId, 3, 1),
  });
  assert.equal(get(miss, "result.tag"), "resolved");
  assertTouchEncounterHp(miss, maximumHp, 57, 77);
  assert.deepEqual(wizardSpellSlots(miss), wizardSpellSlots(initial));
  const afterMiss = await callTool(client, "discover_battle_acts", {});
  assert.equal(battleActByLabel(afterMiss, "Dodge"), undefined);
  const end = wizardEndConcentration(afterMiss);
  assert.ok(end && isJsonObject(end.subject));
  const ended = await callTool(client, "resolve_battle_act", {
    subject: end.subject,
  });
  assert.equal(get(ended, "result.tag"), "resolved");
  assertTouchEncounterHp(ended, maximumHp, 57, 77);
  assert.deepEqual(wizardSpellSlots(ended), wizardSpellSlots(initial));

  const dismissed = await nextWizardTurn(client);
  assert.equal(vampiricTouchRepeat(dismissed), undefined);
  assert.equal(wizardEndConcentration(dismissed), undefined);
  assert.equal(
    get(battleActByLabel(dismissed, "Vampiric Touch"), "subject.mode.tag"),
    "cast",
  );
  const closed = await callTool(client, "end_battle", {});
  assert.equal(closed.endedBattleId, "battle:vampiric-touch");
  const sheet = characterRow(
    await callTool(client, "list_characters", {}),
    characterId,
  );
  assert.equal(get(sheet, "hitPoints.current"), maximumHp);
  assert.deepEqual(sheet.spellSlots, levelFiveWizardOneThirdLevelSlotExpended);
}

export async function verifyWizardIceKnifeBattleHandoff(client: Client) {
  const workflow = await callTool(client, "describe_mcp_workflow", {});
  assert.equal(
    get(workflow, "resultPaths.battleActs"),
    "envelope.frontier.acts",
  );

  const units = await callTool(client, "list_catalog_units", {});
  assert.ok(
    unitSummaries(units, "spell").some((unit) => unit.id === "ice_knife"),
  );

  await createAndFinalizeElfWizardTwoWithSpells(client, iceKnifeCasterDraftId, {
    spellbook: [
      "detect_magic",
      "mage_armor",
      "magic_missile",
      "shield",
      "sleep",
      "thunderwave",
      "ice_knife",
      "feather_fall",
    ],
    preparedSpells: [
      "mage_armor",
      "magic_missile",
      "shield",
      "thunderwave",
      "ice_knife",
    ],
  });
  await createAndFinalizeElfWizardTwoWithSpells(
    client,
    iceKnifePrimaryDraftId,
    {
      preparedSpells: [
        "mage_armor",
        "magic_missile",
        "sleep",
        "thunderwave",
        "chromatic_orb",
      ],
    },
  );
  await createAndFinalizeElfWizardTwoWithSpells(
    client,
    iceKnifeSecondaryDraftId,
    {
      preparedSpells: [
        "mage_armor",
        "magic_missile",
        "sleep",
        "thunderwave",
        "chromatic_orb",
      ],
    },
  );

  const started = await callTool(client, "start_battle", {
    battleId: iceKnifeBattleId,
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId: testCharacterId(iceKnifeCasterDraftId),
        combatantId: iceKnifeCasterCombatantId,
        initiative: 18,
      },
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId: testCharacterId(iceKnifePrimaryDraftId),
        combatantId: iceKnifePrimaryCombatantId,
        initiative: 12,
      },
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId: testCharacterId(iceKnifeSecondaryDraftId),
        combatantId: iceKnifeSecondaryCombatantId,
        initiative: 10,
      },
    ],
  });
  assert.equal(get(started, "envelope.checkpoint.battleId"), iceKnifeBattleId);
  assert.deepEqual(get(started, "envelope.checkpoint.turnOrder"), [
    iceKnifeCasterCombatantId,
    iceKnifePrimaryCombatantId,
    iceKnifeSecondaryCombatantId,
  ]);
  const primaryStartingHp = combatantHp(started, iceKnifePrimaryCombatantId);
  const secondaryStartingHp = combatantHp(
    started,
    iceKnifeSecondaryCombatantId,
  );

  const casterActs = await callTool(client, "discover_battle_acts", {});
  assert.equal(
    get(casterActs, "envelope.checkpoint.currentActorId"),
    iceKnifeCasterCombatantId,
  );
  const iceKnifeAct = battleActByLabel(casterActs, "Ice Knife");
  assert.ok(iceKnifeAct, "Missing Ice Knife act");
  const targetHole = singleInitialHoleOfKind(iceKnifeAct, "targetChoice");

  const afterTarget = await callTool(client, "fill_battle_hole", {
    subject: iceKnifeAct.subject,
    fill: spellTargetFill(
      targetHole.holeId,
      iceKnifeCasterCombatantId,
      iceKnifePrimaryCombatantId,
      sourceProcedureRefFromHole(targetHole),
      30,
    ),
  });
  assert.equal(get(afterTarget, "result.tag"), "needsHoles");
  const attackHole = resultHole(afterTarget, "attackRoll");

  const afterAttack = await callTool(client, "fill_battle_hole", {
    subject: iceKnifeAct.subject,
    fill: battleAttackRollFill(attackHole.holeId, 25, 17),
  });
  assert.equal(get(afterAttack, "result.tag"), "needsHoles");
  const attackDamageHole = resultHole(afterAttack, "rolledDice");

  const afterAttackDamage = await callTool(client, "fill_battle_hole", {
    subject: iceKnifeAct.subject,
    fill: rolledDiceFill(attackDamageHole.holeId, [[4]]),
  });
  assert.equal(get(afterAttackDamage, "result.tag"), "needsHoles");
  const savingThrowHole = resultHole(afterAttackDamage, "savingThrowOutcome");

  const afterSavingThrows = await callTool(client, "fill_battle_hole", {
    subject: iceKnifeAct.subject,
    fill: {
      kind: "savingThrowOutcome",
      holeId: savingThrowHole.holeId,
      value: {
        area: {
          originAnchorId: iceKnifePrimaryCombatantId,
          affectedTargetIds: [
            iceKnifePrimaryCombatantId,
            iceKnifeSecondaryCombatantId,
          ],
        },
        outcomes: [
          {
            targetId: iceKnifePrimaryCombatantId,
            succeeded: false,
            withoutRoll: true,
          },
          {
            targetId: iceKnifeSecondaryCombatantId,
            succeeded: false,
            withoutRoll: true,
          },
        ],
      },
    },
  });
  assert.equal(get(afterSavingThrows, "result.tag"), "needsHoles");
  const burstDamageHole = resultHole(afterSavingThrows, "rolledDice");

  const afterBurstDamage = await callTool(client, "fill_battle_hole", {
    subject: iceKnifeAct.subject,
    fill: rolledDiceFill(burstDamageHole.holeId, [[2, 2]]),
  });
  assert.equal(get(afterBurstDamage, "result.tag"), "resolved");
  assert.equal(
    combatantHp(afterBurstDamage, iceKnifePrimaryCombatantId),
    primaryStartingHp - 8,
  );
  assert.equal(
    combatantHp(afterBurstDamage, iceKnifeSecondaryCombatantId),
    secondaryStartingHp - 4,
  );
  assert.deepEqual(
    wizardSpellSlotsFor(afterBurstDamage, iceKnifeCasterCombatantId),
    [{ count: 3, expended: 1, spellLevel: 1 }],
  );
}

export async function verifyLevelSixRogueExpertiseSheetScenario(
  client: Client,
) {
  const workflow = await callTool(client, "describe_mcp_workflow", {});
  assert.equal(get(workflow, "resultPaths.creationHoles"), "holes");
  assert.equal(
    get(workflow, "resultPaths.draftRevision"),
    "draft.revision or storedDraft.revision",
  );

  const units = await callTool(client, "list_catalog_units", {});
  assert.ok(
    unitSummaries(units, "class").some((unit) => unit.id === "class_rogue"),
  );
  assert.ok(
    unitSummaries(units, "class_feature").some(
      (unit) => unit.id === "rogue_expertise",
    ),
  );

  const finalizedRogue = await createAndFinalizeOrcRogueSixWithExpertise(
    client,
    levelSixRogueExpertiseDraftId,
  );
  assert.equal(get(finalizedRogue, "finalization.tag"), "ready");
  assert.equal(
    get(finalizedRogue, "finalization.build.species"),
    "species_orc",
  );
  assert.deepEqual(get(finalizedRogue, "finalization.build.abilityScores"), {
    str: 8,
    dex: 19,
    con: 15,
    int: 12,
    wis: 10,
    cha: 13,
  });
  assertLevelSixRogueExpertiseBuild(finalizedRogue, "finalization.build");

  const listedBeforeBattle = await callTool(client, "list_characters", {});
  const rogue = characterRow(
    listedBeforeBattle,
    testCharacterId(levelSixRogueExpertiseDraftId),
  );
  assert.equal(get(rogue, "status"), "available");
  assert.equal(get(rogue, "displayName"), "Orc Soldier Rogue 6");
  assert.equal(get(rogue, "hitPoints.current"), 45);
  assert.equal(get(rogue, "hitPoints.maximum"), 45);
  assertLevelSixRogueExpertiseBuild(rogue, "build");
}

export async function verifyLevelSixRogueSteadyAimBattleHandoff(
  client: Client,
) {
  const workflow = await callTool(client, "describe_mcp_workflow", {});
  assert.equal(
    get(workflow, "resultPaths.battleActs"),
    "envelope.frontier.acts",
  );
  assert.equal(
    get(workflow, "resultPaths.battleCombatants"),
    "envelope.checkpoint.combatants",
  );

  const units = await callTool(client, "list_catalog_units", {});
  assert.ok(
    unitSummaries(units, "class_feature").some(
      (unit) => unit.id === levelSixRogueSteadyAimUnitId,
    ),
  );

  const finalizedRogue = await createAndFinalizeOrcRogueSixWithExpertise(
    client,
    levelSixRogueExpertiseDraftId,
  );
  assert.equal(get(finalizedRogue, "finalization.tag"), "ready");

  const returnedCharacterIds = stringArrayAt(
    finalizedRogue,
    "session.characterIds",
  );
  assert.equal(returnedCharacterIds.length, 1);
  const [characterId] = returnedCharacterIds;
  assert.ok(characterId, "finalize_character must return a characterId");
  const listedBeforeBattle = await callTool(client, "list_characters", {});
  const rogueSheet = characterRow(listedBeforeBattle, characterId);
  assert.equal(get(rogueSheet, "status"), "available");
  assertLevelSixRogueExpertiseBuild(rogueSheet, "build");

  const selected = await callTool(client, "select_stat_block", {
    statBlockId: "stat_block_goblin_warrior",
  });
  assert.equal(get(selected, "selectedStatBlock.name"), "Goblin Warrior");

  const started = await callTool(client, "start_battle", {
    battleId: levelSixRogueExpertiseBattleId,
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId,
        combatantId: levelSixRogueExpertiseCombatantId,
        initiative: 16,
      },
      statBlockCombatant("goblin", "stat_block_goblin_warrior", 8, [
        { ammunition: "arrow", remaining: 20 },
      ]),
    ],
  });
  assert.equal(
    get(started, "envelope.checkpoint.battleId"),
    levelSixRogueExpertiseBattleId,
  );
  assert.deepEqual(get(started, "envelope.checkpoint.turnOrder"), [
    levelSixRogueExpertiseCombatantId,
    "goblin",
  ]);
  assert.equal(
    get(started, "envelope.checkpoint.currentActorId"),
    levelSixRogueExpertiseCombatantId,
  );
  const startedRogue = battleCombatant(
    started,
    levelSixRogueExpertiseCombatantId,
  );
  assert.equal(get(startedRogue, "origin.kind"), "character");
  assert.equal(get(startedRogue, "origin.characterId"), characterId);

  const read = await callTool(client, "read_battle_state", {});
  assert.equal(
    get(read, "envelope.checkpoint.currentActorId"),
    levelSixRogueExpertiseCombatantId,
  );
  assert.equal(
    get(
      battleCombatant(read, levelSixRogueExpertiseCombatantId),
      "origin.characterId",
    ),
    characterId,
  );

  const rogueActs = await callTool(client, "discover_battle_acts", {});
  assert.equal(
    get(rogueActs, "envelope.checkpoint.currentActorId"),
    levelSixRogueExpertiseCombatantId,
  );
  const steadyAimAct = battleActByLabel(
    rogueActs,
    levelSixRogueSteadyAimActLabel,
  );
  assert.ok(steadyAimAct, `Missing ${levelSixRogueSteadyAimActLabel} act`);
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(steadyAimAct.subject).filter(
        ([key]) => key !== "procedureRef",
      ),
    ),
    {
      tag: "unitFeature",
      actorId: levelSixRogueExpertiseCombatantId,
    },
  );
  assert.equal(typeof steadyAimAct.subject.procedureRef, "string");
  assert.deepEqual(steadyAimAct.initialHoles, []);

  const aimed = await callTool(client, "resolve_battle_act", {
    subject: steadyAimAct.subject,
  });
  assert.equal(get(aimed, "result.tag"), "resolved");
  assert.equal(
    get(aimed, "envelope.checkpoint.turn.bonusActionQuotaAvailable"),
    false,
  );
  const aimedMovement = get(
    battleCombatant(aimed, levelSixRogueExpertiseCombatantId),
    "movement",
  );
  assert.ok(isJsonObject(aimedMovement));
  assert.equal(get(aimedMovement, "speedFeet"), 0);
  assert.equal(get(aimedMovement, "remainingFeet"), 0);
  assert.equal(get(aimedMovement, "spentFeet"), 0);
  assert.equal(
    get(
      battleCombatant(aimed, levelSixRogueExpertiseCombatantId),
      "origin.characterId",
    ),
    characterId,
  );
}

export async function verifyLevelNineRangerExpertiseSheetScenario(
  client: Client,
) {
  const workflow = await callTool(client, "describe_mcp_workflow", {});
  assert.equal(get(workflow, "resultPaths.creationHoles"), "holes");
  assert.equal(
    get(workflow, "resultPaths.draftRevision"),
    "draft.revision or storedDraft.revision",
  );

  const units = await callTool(client, "list_catalog_units", {});
  assert.ok(
    unitSummaries(units, "class").some((unit) => unit.id === "class_ranger"),
  );
  assert.ok(
    unitSummaries(units, "class_feature").some(
      (unit) => unit.id === "ranger_expertise",
    ),
  );

  const finalizedRanger = await createAndFinalizeOrcRangerNineWithExpertise(
    client,
    levelNineRangerExpertiseDraftId,
  );
  assert.equal(get(finalizedRanger, "finalization.tag"), "ready");
  assert.equal(
    get(finalizedRanger, "finalization.build.species"),
    "species_orc",
  );
  assert.deepEqual(
    get(
      finalizedRanger,
      "finalization.build.spellcasting.slotPools.spellcasting.slots",
    ),
    levelNineRangerSpellSlots,
  );
  assert.deepEqual(
    stringArrayAt(
      finalizedRanger,
      "finalization.build.spellcasting.sources.0.preparedSpells",
    ),
    [...levelNineRangerPreparedSpells],
  );
  assertLevelNineRangerExpertiseBuild(
    finalizedRanger,
    "finalization.build.proficiencyChoices",
  );

  const listedBeforeBattle = await callTool(client, "list_characters", {});
  const ranger = characterRow(
    listedBeforeBattle,
    testCharacterId(levelNineRangerExpertiseDraftId),
  );
  assert.equal(get(ranger, "status"), "available");
  assert.equal(get(ranger, "displayName"), "Orc Soldier Ranger 9");
  assertLevelNineRangerExpertiseBuild(ranger, "build.proficiencyChoices");
  assert.deepEqual(
    get(ranger, "spellSlots"),
    levelNineRangerUnexpendedSpellSlots,
  );
  return {
    characterId: parseString(ranger.characterId, "characters[].characterId"),
  };
}

export async function verifyLevelNineRangerExpertiseBattleHandoff(
  client: Client,
) {
  const finalizedRanger = await createAndFinalizeOrcRangerNineWithExpertise(
    client,
    levelNineRangerExpertiseDraftId,
  );
  assert.equal(get(finalizedRanger, "finalization.tag"), "ready");
  const returnedCharacterIds = stringArrayAt(
    finalizedRanger,
    "session.characterIds",
  );
  assert.equal(returnedCharacterIds.length, 1);
  const [characterId] = returnedCharacterIds;
  assert.ok(characterId, "finalize_character must return a characterId");

  const listedBeforeBattle = await callTool(client, "list_characters", {});
  const rangerSheet = characterRow(listedBeforeBattle, characterId);
  assertLevelNineRangerExpertiseBuild(rangerSheet, "build.proficiencyChoices");

  const selected = await callTool(client, "select_stat_block", {
    statBlockId: "stat_block_goblin_warrior",
  });
  assert.equal(get(selected, "selectedStatBlock.name"), "Goblin Warrior");

  const started = await callTool(client, "start_battle", {
    battleId: levelNineRangerExpertiseBattleId,
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId,
        combatantId: levelNineRangerExpertiseCombatantId,
        initiative: 16,
      },
      statBlockCombatant("goblin", "stat_block_goblin_warrior", 8, [
        { ammunition: "arrow", remaining: 20 },
      ]),
    ],
  });
  assert.equal(
    get(started, "envelope.checkpoint.battleId"),
    levelNineRangerExpertiseBattleId,
  );
  assert.deepEqual(get(started, "envelope.checkpoint.turnOrder"), [
    levelNineRangerExpertiseCombatantId,
    "goblin",
  ]);
  assert.equal(
    get(started, "envelope.checkpoint.currentActorId"),
    levelNineRangerExpertiseCombatantId,
  );
  assert.deepEqual(
    wizardSpellSlotsFor(started, levelNineRangerExpertiseCombatantId),
    levelNineRangerUnexpendedSpellSlots,
  );

  const rangerActs = await callTool(client, "discover_battle_acts", {});
  assert.equal(
    get(rangerActs, "envelope.checkpoint.currentActorId"),
    levelNineRangerExpertiseCombatantId,
  );
  assert.ok(
    battleActByLabel(rangerActs, "Attack"),
    "Missing Ranger Attack act",
  );
  assert.ok(
    battleActByLabel(rangerActs, "Hunter's Mark"),
    "Missing Ranger Hunter's Mark act",
  );
  assert.equal(
    get(
      battleCombatant(rangerActs, levelNineRangerExpertiseCombatantId),
      "origin.characterId",
    ),
    characterId,
  );
}

export async function verifyLevelTenFighterChampionSheetScenario(
  client: Client,
) {
  const workflow = await callTool(client, "describe_mcp_workflow", {});
  assert.equal(get(workflow, "resultPaths.creationHoles"), "holes");
  assert.equal(
    get(workflow, "resultPaths.draftRevision"),
    "draft.revision or storedDraft.revision",
  );

  const units = await callTool(client, "list_catalog_units", {});
  assert.ok(
    unitSummaries(units, "class").some((unit) => unit.id === "class_fighter"),
  );
  assert.ok(
    unitSummaries(units, "class_feature").some(
      (unit) => unit.id === "fighter_heroic_warrior",
    ),
  );

  const finalizedFighter = await createAndFinalizeOrcFighterChampion(
    client,
    levelTenFighterChampionDraftId,
    10,
  );
  assert.equal(get(finalizedFighter, "finalization.tag"), "ready");
  assert.equal(
    get(finalizedFighter, "finalization.build.species"),
    "species_orc",
  );
  assert.deepEqual(get(finalizedFighter, "finalization.build.abilityScores"), {
    str: 19,
    dex: 14,
    con: 14,
    int: 12,
    wis: 10,
    cha: 12,
  });
  assertLevelTenFighterChampionBuild(finalizedFighter, "finalization.build");

  const listedBeforeBattle = await callTool(client, "list_characters", {});
  const fighter = characterRow(
    listedBeforeBattle,
    testCharacterId(levelTenFighterChampionDraftId),
  );
  assert.equal(get(fighter, "status"), "available");
  assert.equal(get(fighter, "displayName"), "Orc Soldier Fighter 10");
  assert.equal(get(fighter, "hitPoints.current"), 84);
  assert.equal(get(fighter, "hitPoints.maximum"), 84);
  assertLevelTenFighterChampionBuild(fighter, "build");
}

export async function verifyLevelTenFighterChampionBattleHandoff(
  client: Client,
) {
  const finalizedFighter = await createAndFinalizeOrcFighterChampion(
    client,
    levelTenFighterChampionDraftId,
    10,
  );
  assert.equal(get(finalizedFighter, "finalization.tag"), "ready");
  const returnedCharacterIds = stringArrayAt(
    finalizedFighter,
    "session.characterIds",
  );
  assert.equal(returnedCharacterIds.length, 1);
  const [characterId] = returnedCharacterIds;
  assert.ok(characterId, "finalize_character must return a characterId");

  const listedBeforeBattle = await callTool(client, "list_characters", {});
  assertLevelTenFighterChampionBuild(
    characterRow(listedBeforeBattle, characterId),
    "build",
  );

  const selected = await callTool(client, "select_stat_block", {
    statBlockId: "stat_block_goblin_warrior",
  });
  assert.equal(get(selected, "selectedStatBlock.name"), "Goblin Warrior");

  const started = await callTool(client, "start_battle", {
    battleId: levelTenFighterChampionBattleId,
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId,
        combatantId: levelTenFighterChampionCombatantId,
        initiative: 16,
      },
      statBlockCombatant("goblin", "stat_block_goblin_warrior", 8, [
        { ammunition: "arrow", remaining: 20 },
      ]),
    ],
  });
  assert.equal(
    get(started, "envelope.checkpoint.battleId"),
    levelTenFighterChampionBattleId,
  );
  assert.deepEqual(get(started, "envelope.checkpoint.turnOrder"), [
    levelTenFighterChampionCombatantId,
    "goblin",
  ]);
  assert.equal(
    get(started, "envelope.checkpoint.currentActorId"),
    levelTenFighterChampionCombatantId,
  );
  assert.equal(
    get(
      battleCombatant(started, levelTenFighterChampionCombatantId),
      "origin.characterId",
    ),
    characterId,
  );

  // The Champion starts the battle's first turn without Heroic Inspiration,
  // so Heroic Warrior's offer comes before any other act.
  const openingActs = await callTool(client, "discover_battle_acts", {});
  const startTurnAct = battleActByLabel(openingActs, "Start Turn");
  assert.ok(startTurnAct, "The opening turn must start before other acts");
  assert.equal(
    (get(openingActs, "envelope.frontier.acts") as readonly JsonObject[])
      .length,
    1,
  );
  const offered = await callTool(client, "resolve_battle_act", {
    subject: startTurnAct.subject,
  });
  assert.equal(get(offered, "result.tag"), "needsHoles");
  assert.equal(
    get(offered, "envelope.frontier.pendingProcedure.kind"),
    "turnStart",
  );
  const turnStarted = await callTool(client, "fill_battle_hole", {
    subject: startTurnAct.subject,
    fill: {
      kind: "turnStartHeroicInspirationChoice",
      holeId: resultHole(offered, "turnStartHeroicInspirationChoice").holeId,
      value: "giveHeroicInspiration",
    },
  });
  assert.equal(get(turnStarted, "result.tag"), "resolved");

  const fighterActs = await callTool(client, "discover_battle_acts", {});
  assert.equal(
    get(fighterActs, "envelope.checkpoint.currentActorId"),
    levelTenFighterChampionCombatantId,
  );
  assert.equal(battleActByLabel(fighterActs, "Start Turn"), undefined);
  assert.ok(
    battleActByLabel(fighterActs, "Attack"),
    "Missing Fighter Attack act",
  );
  assert.ok(
    battleActByLabel(fighterActs, "Action Surge"),
    "Missing Fighter Action Surge act",
  );
  assert.ok(
    battleActByLabel(fighterActs, "Second Wind"),
    "Missing Fighter Second Wind act",
  );
  assert.equal(
    get(
      battleCombatant(fighterActs, levelTenFighterChampionCombatantId),
      "origin.characterId",
    ),
    characterId,
  );
  assert.equal(
    battleActByLabel(fighterActs, "Heroic Warrior"),
    undefined,
    "Heroic Warrior is not currently exposed as an MCP battle act",
  );
}

type AcceptanceConnection = {
  readonly client: Client;
  readonly close: () => Promise<void>;
};

export async function verifyFighterChampionLevelProgression(
  connectToSavedPlaySessions: () => Promise<AcceptanceConnection>,
) {
  const advancedDraftId = "draft:fighter-champion-advanced";
  const characterId = testCharacterId(advancedDraftId);
  const combatantId = "fighter-advanced";
  let connection = await connectToSavedPlaySessions();
  try {
    const playSessionAtStart = await playSessionId(connection.client);
    const created = await createAndFinalizeOrcFighterChampion(
      connection.client,
      advancedDraftId,
      8,
    );
    assert.equal(get(created, "finalization.tag"), "ready");

    const levelEight = await startFighterBattle(connection.client, {
      battleId: "battle:fighter-champion-level-8",
      characterId,
      combatantId,
      others: [goblinCombatant()],
    });
    assert.equal(indomitableResourcePool(levelEight, combatantId), undefined);
    const levelEightActs = await callTool(
      connection.client,
      "discover_battle_acts",
      {},
    );
    const actionSurge = battleActByLabel(levelEightActs, "Action Surge");
    assert.ok(actionSurge, "Missing Fighter 8 Action Surge act");
    await callTool(connection.client, "resolve_battle_act", {
      subject: actionSurge.subject,
    });
    await callTool(connection.client, "end_battle", {});
    await expectActionSurgeExpended(connection.client, characterId);

    await advanceAfterRejection(connection.client, characterId, {
      // Weapon Mastery does not grow at level 9.
      reason: /table count for the new class level/u,
      rejected: fighterWeaponMasteryLevelGain(levelTenFighterWeaponMasteries),
      accepted: {
        tag: "classLevelGain",
        classUnitId: "class_fighter",
        hitPointRule: { tag: "fixedHigherLevelGain" },
      },
    });
    await expectMatchesDirectCreation(connection.client, characterId, 9);

    const beforeRestore = await inspectCharacter(
      connection.client,
      characterId,
    );
    await connection.close();
    connection = await connectToSavedPlaySessions();
    retainAcceptancePlaySessionAccess(connection.client, {
      playSessionId: playSessionAtStart,
    });
    assert.deepEqual(
      await inspectCharacter(connection.client, characterId),
      beforeRestore,
    );

    await advanceAfterRejection(connection.client, characterId, {
      reason: /must not duplicate/u,
      rejected: fighterWeaponMasteryLevelGain([
        ...levelEightFighterWeaponMasteries,
        PHASE1_WEAPON_LONGSWORD_UNIT_ID,
      ]),
      accepted: fighterWeaponMasteryLevelGain(levelTenFighterWeaponMasteries),
    });
    await expectMatchesDirectCreation(connection.client, characterId, 10);

    await verifyAdvancedFighterTenBattle(connection.client, {
      characterId,
      combatantId,
    });
  } finally {
    await connection.close();
  }
}

async function verifyAdvancedFighterTenBattle(
  client: Client,
  input: { readonly characterId: string; readonly combatantId: string },
) {
  const { characterId, combatantId } = input;
  const wizardDraftId = "draft:fighter-champion-fireball-wizard";
  await createAndFinalizeElfWizardFive(client, wizardDraftId);
  const started = await startFighterBattle(client, {
    battleId: "battle:fighter-champion-level-10-advanced",
    characterId,
    combatantId,
    others: [
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId: testCharacterId(wizardDraftId),
        combatantId: "wizard",
        initiative: 12,
      },
      goblinCombatant(),
    ],
  });
  assert.equal(indomitableResourcePool(started, combatantId)?.usesRemaining, 1);

  await takeHeroicWarriorInspiration(client);
  const fighterActs = await callTool(client, "discover_battle_acts", {});
  assert.equal(
    battleActByLabel(fighterActs, "Action Surge"),
    undefined,
    "The Action Surge spent at level 8 stays spent",
  );
  await callTool(client, "end_turn", { actorId: combatantId });

  await rerollFailedSaveWithIndomitable(client, combatantId);
  await callTool(client, "end_turn", { actorId: "wizard" });
  await callTool(client, "end_turn", { actorId: "goblin" });

  // Heroic Inspiration is still held, so Heroic Warrior offers nothing more.
  const secondTurn = await callTool(client, "discover_battle_acts", {});
  assert.equal(
    get(secondTurn, "envelope.checkpoint.currentActorId"),
    combatantId,
  );
  assert.equal(battleActByLabel(secondTurn, "Start Turn"), undefined);
  const ended = await callTool(client, "end_turn", { actorId: combatantId });
  assert.equal(get(ended, "envelope.checkpoint.currentActorId"), "wizard");
}

async function takeHeroicWarriorInspiration(client: Client) {
  const openingActs = await callTool(client, "discover_battle_acts", {});
  const startTurnAct = battleActByLabel(openingActs, "Start Turn");
  assert.ok(startTurnAct, "Missing the Heroic Warrior turn start");
  const offered = await callTool(client, "resolve_battle_act", {
    subject: startTurnAct.subject,
  });
  await callTool(client, "fill_battle_hole", {
    subject: startTurnAct.subject,
    fill: {
      kind: "turnStartHeroicInspirationChoice",
      holeId: resultHole(offered, "turnStartHeroicInspirationChoice").holeId,
      value: "giveHeroicInspiration",
    },
  });
}

async function rerollFailedSaveWithIndomitable(
  client: Client,
  combatantId: string,
) {
  const wizardActs = await callTool(client, "discover_battle_acts", {});
  const fireball = battleActByLabel(wizardActs, "Fireball");
  assert.ok(fireball, "Missing Fireball act");
  const saveHole = singleInitialHoleOfKind(fireball, "savingThrowOutcome");
  const failedSave = {
    targetId: combatantId,
    succeeded: false,
    d20TestRoll: { tag: "single", naturalD20: 4 },
  };
  const fillSave = (outcome: JsonObject) =>
    callTool(client, "fill_battle_hole", {
      subject: fireball.subject,
      fill: {
        kind: "savingThrowOutcome",
        holeId: saveHole.holeId,
        value: {
          area: {
            kind: "pointOriginSphereSaveDamageArea",
            originAnchor: { kind: "combatant", combatantId },
            affectedTargetIds: [combatantId],
            objectIgnitionFacts: [],
          },
          outcomes: [outcome],
        },
      },
    });
  const rerollOffered = await fillSave(failedSave);
  assert.deepEqual(
    jsonObjectArrayAt(
      resultHole(rerollOffered, "savingThrowOutcome"),
      "failedSavingThrowRerolls",
    ).map(({ rollerId, bonus }) => ({ rollerId, bonus })),
    [{ rollerId: combatantId, bonus: 10 }],
  );
  const rerolled = await fillSave({
    ...failedSave,
    d20TestRerolls: [
      {
        kind: "reroll",
        effectKind: "failed_saving_throw_reroll",
        replacement: {
          succeeded: true,
          d20TestRoll: { tag: "single", naturalD20: 12 },
        },
      },
      { kind: "decline", effectKind: "heroic_inspiration_reroll" },
    ],
  });
  const afterDamage = await callTool(client, "fill_battle_hole", {
    subject: fireball.subject,
    fill: rolledDiceFill(resultHole(rerolled, "rolledDice").holeId, [
      [1, 1, 1, 1, 1, 1, 1, 1],
    ]),
  });
  assert.equal(get(afterDamage, "result.tag"), "resolved");
  assert.equal(
    indomitableResourcePool(afterDamage, combatantId)?.usesRemaining,
    0,
  );
}

function goblinCombatant() {
  return statBlockCombatant("goblin", "stat_block_goblin_warrior", 8, [
    { ammunition: "arrow", remaining: 20 },
  ]);
}

function startFighterBattle(
  client: Client,
  input: {
    readonly battleId: string;
    readonly characterId: string;
    readonly combatantId: string;
    readonly others: readonly unknown[];
  },
) {
  return callTool(client, "start_battle", {
    battleId: input.battleId,
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId: input.characterId,
        combatantId: input.combatantId,
        initiative: 16,
      },
      ...input.others,
    ],
  });
}

function indomitableResourcePool(payload: JsonObject, combatantId: string) {
  const combatant = battleCombatant(payload, combatantId);
  const binding = jsonObjectArrayAt(
    combatant,
    "origin.execution.procedureBindings",
  ).find(
    (candidate) =>
      get(candidate, "procedure.execution.kind") === "failedSavingThrowReroll",
  );
  if (binding === undefined) return undefined;
  return jsonObjectArrayAt(combatant, "origin.resources").find(
    (resource) =>
      resource.resourcePoolRef ===
      get(binding, "procedure.source.resourcePoolRef"),
  );
}

function fighterWeaponMasteryLevelGain(
  selectedWeaponUnitIds: readonly string[],
) {
  return {
    tag: "classLevelGainWithWeaponMasterySelection",
    classUnitId: "class_fighter",
    hitPointRule: { tag: "fixedHigherLevelGain" },
    weaponMastery: {
      featureUnitId: "fighter_weapon_mastery",
      selectedWeaponUnitIds,
    },
  };
}

async function inspectCharacter(client: Client, characterId: string) {
  const inspected = await callTool(client, "inspect_character_session", {
    characterId,
  });
  return get(inspected, "detail") as JsonObject;
}

async function expectActionSurgeExpended(client: Client, characterId: string) {
  const detail = await inspectCharacter(client, characterId);
  assert.deepEqual(
    jsonObjectArrayAt(detail, "sheetProjection.resources").map(
      ({ unitId, expended }) => ({ unitId, expended }),
    ),
    [{ unitId: "fighter_action_surge", expended: 1 }],
  );
}

async function advanceAfterRejection(
  client: Client,
  characterId: string,
  gains: {
    readonly rejected: JsonObject;
    readonly reason: RegExp;
    readonly accepted: JsonObject;
  },
) {
  const before = await inspectCharacter(client, characterId);
  const advance = (levelGain: JsonObject) => ({
    characterId,
    operation: { kind: "advanceClassLevel", levelGain },
  });
  const rejection = await expectToolError(
    client,
    "apply_character_session_operation",
    advance(gains.rejected),
  );
  assert.match(JSON.stringify(rejection), gains.reason);
  assert.deepEqual(await inspectCharacter(client, characterId), before);
  await callTool(
    client,
    "apply_character_session_operation",
    advance(gains.accepted),
  );
  await expectActionSurgeExpended(client, characterId);
}

async function expectMatchesDirectCreation(
  client: Client,
  characterId: string,
  level: 9 | 10,
) {
  const draftId = `draft:fighter-champion-direct-${level}`;
  const created = await createAndFinalizeOrcFighterChampion(
    client,
    draftId,
    level,
  );
  assert.equal(get(created, "finalization.tag"), "ready");
  const direct = await inspectCharacter(client, testCharacterId(draftId));
  const advanced = await inspectCharacter(client, characterId);
  const sheetIgnoringOrderAndChoiceHistory = (detail: JsonObject) => ({
    build: withSortedArrays({
      ...(detail.build as JsonObject),
      development: undefined,
    }),
    hitPointMaximum: get(detail, "sheetProjection.hitPointMaximum"),
    hitDice: get(detail, "sheetProjection.hitDice"),
    resources: jsonObjectArrayAt(detail, "sheetProjection.resources").map(
      ({ unitId, count }) => ({ unitId, count }),
    ),
  });
  assert.deepEqual(
    sheetIgnoringOrderAndChoiceHistory(advanced),
    sheetIgnoringOrderAndChoiceHistory(direct),
  );
}

function withSortedArrays(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value
      .map(withSortedArrays)
      .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  }
  if (!isJsonObject(value)) return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, entry]) => [key, withSortedArrays(entry)]),
  );
}

async function createAndFinalizeFighterTwo(client: Client, draftId: string) {
  await callTool(client, "create_character_draft", { draftId });
  await fillBaseOrcSoldier(
    client,
    draftId,
    ["class_fighter", "class_fighter"],
    {
      str: 15,
      dex: 14,
      con: 13,
      int: 8,
      wis: 10,
      cha: 12,
    },
  );
  await callTool(client, "apply_character_creation_choices", {
    draftId,
    expectedRevision: 1,
    fills: [
      choiceFill(
        unitHoleId("class_fighter", "class_skill_proficiency_choice"),
        "perception",
        "survival",
      ),
      choiceFill(
        unitHoleId("fighter_fighting_style", "class_feature_feat_choice"),
        "defense",
      ),
      choiceFill(
        unitHoleId("fighter_weapon_mastery", "weapon_mastery_options"),
        "weapon_longsword",
        "weapon_spear",
        "weapon_flail",
      ),
      choiceFill(
        unitHoleId("class_fighter", "class_equipment_choice"),
        "option_c",
      ),
      choiceFill(
        unitHoleId("background_soldier", "background_ability_score_increase"),
        "two_and_one:str:con",
      ),
      choiceFill(
        unitHoleId("background_soldier", "background_tool_choice"),
        "tool_dice_set",
      ),
      choiceFill(
        unitHoleId("background_soldier", "background_equipment_choice"),
        "option_b",
      ),
    ],
  });
  await callTool(client, "apply_character_creation_choices", {
    draftId,
    expectedRevision: 2,
    fills: [
      choiceFill(
        unitHoleId("class_fighter", "equipment_purchase"),
        "armor_chain_mail",
        "weapon_flail",
        "equipment_shield",
      ),
    ],
  });
  await callTool(client, "apply_character_creation_choices", {
    draftId,
    expectedRevision: 3,
    fills: [
      choiceFill(loadoutHoleId("armor_chain_mail", "armor"), "worn"),
      choiceFill(loadoutHoleId("equipment_shield", "shield"), "wielded"),
      choiceFill(loadoutHoleId("weapon_flail", "weapon"), "wielded_one_handed"),
    ],
  });
  return callTool(client, "finalize_character", { draftId });
}

export async function createAndFinalizeElfWizardTwo(
  client: Client,
  draftId: string,
) {
  return createAndFinalizeElfWizardTwoWithSpells(client, draftId);
}

async function createAndFinalizeElfWizardTwoWithSpells(
  client: Client,
  draftId: string,
  spells: {
    readonly spellbook?: readonly string[];
    readonly preparedSpells?: readonly string[];
  } = {},
) {
  const spellbook = spells.spellbook ?? [
    "find_familiar",
    "mage_armor",
    "magic_missile",
    "shield",
    "sleep",
    "thunderwave",
    "chromatic_orb",
    "feather_fall",
  ];
  const preparedSpells = spells.preparedSpells ?? [
    "mage_armor",
    "magic_missile",
    "shield",
    "thunderwave",
    "chromatic_orb",
  ];
  await callTool(client, "create_character_draft", { draftId });
  await fillBaseCharacter(client, draftId, {
    classPath: ["class_wizard", "class_wizard"],
    species: "species_elf",
    abilityScores: {
      str: 8,
      dex: 14,
      con: 13,
      int: 15,
      wis: 10,
      cha: 12,
    },
  });
  await callTool(client, "apply_character_creation_choices", {
    draftId,
    expectedRevision: 1,
    fills: [
      choiceFill(
        unitHoleId(
          "species_elf_keen_senses",
          "species_trait_proficiency_choice",
        ),
        "perception",
      ),
      choiceFill(
        unitHoleId("species_elf_elven_lineage", "elven_lineage"),
        "drow",
      ),
      choiceFill(
        unitHoleId(
          "species_elf_elven_lineage",
          "species_lineage_spellcasting_ability",
        ),
        "int",
      ),
      choiceFill(
        unitHoleId("class_wizard", "class_skill_proficiency_choice"),
        "arcana",
        "history",
      ),
      choiceFill(
        unitHoleId("class_wizard", "wizard_cantrip_choices"),
        "light",
        "fire_bolt",
        "ray_of_frost",
      ),
      choiceFill(
        unitHoleId("class_wizard", "wizard_spellbook_choices"),
        ...spellbook,
      ),
      choiceFill(
        unitHoleId("class_wizard", "wizard_prepared_spell_choices"),
        ...preparedSpells,
      ),
      choiceFill(
        unitHoleId("background_soldier", "background_ability_score_increase"),
        "two_and_one:str:con",
      ),
      choiceFill(
        unitHoleId("background_soldier", "background_tool_choice"),
        "tool_dice_set",
      ),
      choiceFill(
        unitHoleId("class_wizard", "class_equipment_choice"),
        "option_b",
      ),
      choiceFill(
        unitHoleId("background_soldier", "background_equipment_choice"),
        "option_b",
      ),
    ],
  });
  await callTool(client, "apply_character_creation_choices", {
    draftId,
    expectedRevision: 2,
    fills: [
      choiceFill(
        unitHoleId("class_wizard", "equipment_purchase"),
        "weapon_longsword",
        "weapon_dagger",
        "equipment_shield",
      ),
    ],
  });
  await callTool(client, "apply_character_creation_choices", {
    draftId,
    expectedRevision: 3,
    fills: [
      choiceFill(loadoutHoleId("equipment_shield", "shield"), "wielded"),
      choiceFill(
        loadoutHoleId("weapon_longsword", "weapon"),
        "wielded_one_handed",
      ),
    ],
  });
  await callTool(client, "apply_character_creation_choices", {
    draftId,
    expectedRevision: 4,
    fills: [
      choiceFill(
        unitHoleId("wizard_scholar", "class_feature_proficiency_choice"),
        "arcana",
      ),
    ],
  });
  return callTool(client, "finalize_character", { draftId });
}

async function createAndFinalizeElfWizardThree(
  client: Client,
  draftId: string,
) {
  await callTool(client, "create_character_draft", { draftId });
  await fillBaseCharacter(client, draftId, {
    classPath: ["class_wizard", "class_wizard", "class_wizard"],
    species: "species_elf",
    abilityScores: {
      str: 8,
      dex: 14,
      con: 13,
      int: 15,
      wis: 10,
      cha: 12,
    },
  });

  const choices = await callTool(client, "get_character_creation_choices", {
    draftId,
  });
  assert.ok(
    holeIds(choices).includes(
      unitHoleId("class_wizard", "class_subclass_choice"),
    ),
  );
  assert.ok(
    holeIds(choices).includes(
      unitHoleId("class_wizard", "wizard_spellbook_choices"),
    ),
  );
  assert.ok(
    holeIds(choices).includes(
      unitHoleId("class_wizard", "wizard_prepared_spell_choices"),
    ),
  );

  await callTool(client, "apply_character_creation_choices", {
    draftId,
    expectedRevision: 1,
    fills: [
      choiceFill(
        unitHoleId(
          "species_elf_keen_senses",
          "species_trait_proficiency_choice",
        ),
        "perception",
      ),
      choiceFill(
        unitHoleId("species_elf_elven_lineage", "elven_lineage"),
        "drow",
      ),
      choiceFill(
        unitHoleId(
          "species_elf_elven_lineage",
          "species_lineage_spellcasting_ability",
        ),
        "int",
      ),
      choiceFill(
        unitHoleId("class_wizard", "class_skill_proficiency_choice"),
        "arcana",
        "history",
      ),
      choiceFill(
        unitHoleId("class_wizard", "class_subclass_choice"),
        "subclass_wizard_evoker",
      ),
      choiceFill(
        unitHoleId("class_wizard", "wizard_cantrip_choices"),
        "light",
        "fire_bolt",
        "ray_of_frost",
      ),
      choiceFill(
        unitHoleId("class_wizard", "wizard_spellbook_choices"),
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
      ),
      choiceFill(
        unitHoleId("class_wizard", "wizard_prepared_spell_choices"),
        "mage_armor",
        "magic_missile",
        "shield",
        "chromatic_orb",
        "scorching_ray",
        "misty_step",
      ),
      choiceFill(
        unitHoleId("background_soldier", "background_ability_score_increase"),
        "two_and_one:str:con",
      ),
      choiceFill(
        unitHoleId("background_soldier", "background_tool_choice"),
        "tool_dice_set",
      ),
      choiceFill(
        unitHoleId("class_wizard", "class_equipment_choice"),
        "option_b",
      ),
      choiceFill(
        unitHoleId("background_soldier", "background_equipment_choice"),
        "option_b",
      ),
    ],
  });

  const evocationSavantChoices = await callTool(
    client,
    "get_character_creation_choices",
    { draftId },
  );
  assert.ok(
    holeIds(evocationSavantChoices).includes(
      unitHoleId("wizard_evocation_savant", "wizard_spellbook_choices"),
    ),
  );
  await callTool(client, "apply_character_creation_choices", {
    draftId,
    expectedRevision: 2,
    fills: [
      choiceFill(
        unitHoleId("wizard_evocation_savant", "wizard_spellbook_choices"),
        "continual_flame",
        "shatter",
      ),
    ],
  });
  await callTool(client, "apply_character_creation_choices", {
    draftId,
    expectedRevision: 3,
    fills: [
      choiceFill(
        unitHoleId("class_wizard", "equipment_purchase"),
        "weapon_longsword",
        "weapon_dagger",
        "equipment_shield",
      ),
    ],
  });
  await callTool(client, "apply_character_creation_choices", {
    draftId,
    expectedRevision: 4,
    fills: [
      choiceFill(loadoutHoleId("equipment_shield", "shield"), "wielded"),
      choiceFill(
        loadoutHoleId("weapon_longsword", "weapon"),
        "wielded_one_handed",
      ),
    ],
  });
  await callTool(client, "apply_character_creation_choices", {
    draftId,
    expectedRevision: 5,
    fills: [
      choiceFill(
        unitHoleId("wizard_scholar", "class_feature_proficiency_choice"),
        "arcana",
      ),
    ],
  });
  return callTool(client, "finalize_character", { draftId });
}

async function createAndFinalizeElfWizardFour(client: Client, draftId: string) {
  return createAndFinalizeElfSoldierWizardWithAsi(client, draftId, {
    classPath: levelFourWizardClassPath,
    wizardSpellbookOptionIds: [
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
    ],
    wizardPreparedSpellOptionIds: [
      "mage_armor",
      "magic_missile",
      "shield",
      "chromatic_orb",
      "scorching_ray",
      "misty_step",
      "acid_arrow",
    ],
  });
}

async function createAndFinalizeElfWizardFive(
  client: Client,
  draftId: string,
  secondThirdLevelSpell:
    | "lightning_bolt"
    | "counterspell"
    | "vampiric_touch" = "lightning_bolt",
  firstLevelPreparation: "shield" | "sleep" = "shield",
) {
  return createAndFinalizeElfSoldierWizardWithAsi(client, draftId, {
    classPath: levelFiveWizardClassPath,
    wizardSpellbookOptionIds: [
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
      secondThirdLevelSpell,
    ],
    wizardPreparedSpellOptionIds: [
      "mage_armor",
      "magic_missile",
      firstLevelPreparation,
      "chromatic_orb",
      "scorching_ray",
      "misty_step",
      "acid_arrow",
      "fireball",
      secondThirdLevelSpell,
    ],
  });
}

export async function createAndFinalizeElfWizardFiveWithCounterspell(
  client: Client,
  draftId: string,
) {
  return createAndFinalizeElfWizardFive(client, draftId, "counterspell");
}

async function createAndFinalizeOrcRogueSixWithExpertise(
  client: Client,
  draftId: string,
) {
  const created = await callTool(client, "create_character_draft", { draftId });
  const initialFill = await callTool(
    client,
    "apply_character_creation_choices",
    {
      draftId,
      expectedRevision: returnedDraftRevision(created),
      fills: [
        progressionFillFromReturnedHole(created, levelSixRogueClassPath),
        choiceFillFromReturnedHole(
          created,
          "cc:draft:draft.background",
          "background_soldier",
        ),
        choiceFillFromReturnedHole(
          created,
          "cc:draft:draft.species",
          "species_orc",
        ),
        abilityScoresFillFromReturnedHole(
          created,
          "cc:draft:draft.abilityScoreGeneration",
          {
            str: 8,
            dex: 15,
            con: 14,
            int: 12,
            wis: 10,
            cha: 13,
          },
        ),
        choiceFillFromReturnedHole(
          created,
          "cc:draft:draft.languages",
          "Dwarvish",
          "Goblin",
        ),
        choiceFillFromReturnedHole(
          created,
          "cc:draft:draft.alignment",
          "lawful_good",
        ),
      ],
    },
  );
  const afterInitialRevision = acceptedFillDraftRevision(initialFill);

  const classChoices = await callTool(
    client,
    "get_character_creation_choices",
    {
      draftId,
    },
  );
  assert.equal(returnedDraftRevision(classChoices), afterInitialRevision);
  assert.deepEqual(holeIds(classChoices), [
    unitHoleId("class_rogue", "class_skill_proficiency_choice"),
    unitHoleId("rogue_thieves_cant", "class_feature_language_choice"),
    unitHoleId("rogue_weapon_mastery", "weapon_mastery_options"),
    unitHoleId(
      "rogue_ability_score_improvement_l4",
      "class_feature_feat_choice",
    ),
    unitHoleId("class_rogue", "class_subclass_choice"),
    unitHoleId("class_rogue", "class_equipment_choice"),
    unitHoleId("background_soldier", "background_ability_score_increase"),
    unitHoleId("background_soldier", "background_tool_choice"),
    unitHoleId("background_soldier", "background_equipment_choice"),
  ]);

  const classFill = await callTool(client, "apply_character_creation_choices", {
    draftId,
    expectedRevision: returnedDraftRevision(classChoices),
    fills: [
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId("class_rogue", "class_skill_proficiency_choice"),
        ...levelSixRogueExpertiseSkills,
      ),
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId("rogue_thieves_cant", "class_feature_language_choice"),
        "Orc",
      ),
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId("rogue_weapon_mastery", "weapon_mastery_options"),
        ...levelSixRogueWeaponMasteries,
      ),
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId(
          "rogue_ability_score_improvement_l4",
          "class_feature_feat_choice",
        ),
        "feat_ability_score_improvement",
      ),
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId("class_rogue", "class_subclass_choice"),
        "subclass_rogue_thief",
      ),
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId("class_rogue", "class_equipment_choice"),
        "option_b",
      ),
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId("background_soldier", "background_ability_score_increase"),
        "two_and_one:dex:con",
      ),
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId("background_soldier", "background_tool_choice"),
        "tool_dice_set",
      ),
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId("background_soldier", "background_equipment_choice"),
        "option_b",
      ),
    ],
  });
  const afterClassRevision = acceptedFillDraftRevision(classFill);

  const featureChoices = await callTool(
    client,
    "get_character_creation_choices",
    {
      draftId,
    },
  );
  assert.equal(returnedDraftRevision(featureChoices), afterClassRevision);
  assert.deepEqual(holeIds(featureChoices), [
    unitHoleId("rogue_expertise", "class_feature_proficiency_choice"),
    unitHoleId(
      "rogue_ability_score_improvement_l4",
      "class_feature_ability_score_increase_choice",
    ),
    unitHoleId("class_rogue", "equipment_purchase"),
  ]);

  const featureFill = await callTool(
    client,
    "apply_character_creation_choices",
    {
      draftId,
      expectedRevision: returnedDraftRevision(featureChoices),
      fills: [
        choiceFillFromReturnedHole(
          featureChoices,
          unitHoleId("rogue_expertise", "class_feature_proficiency_choice"),
          ...levelSixRogueExpertiseSkills,
        ),
        choiceFillFromReturnedHole(
          featureChoices,
          unitHoleId(
            "rogue_ability_score_improvement_l4",
            "class_feature_ability_score_increase_choice",
          ),
          "ability_score:dex:+2:max20",
        ),
        choiceFillFromReturnedHole(
          featureChoices,
          unitHoleId("class_rogue", "equipment_purchase"),
          "weapon_quarterstaff",
        ),
      ],
    },
  );
  const afterFeatureRevision = acceptedFillDraftRevision(featureFill);

  const loadoutChoices = await callTool(
    client,
    "get_character_creation_choices",
    {
      draftId,
    },
  );
  assert.equal(returnedDraftRevision(loadoutChoices), afterFeatureRevision);
  assert.deepEqual(holeIds(loadoutChoices), [
    loadoutHoleId("weapon_quarterstaff", "weapon"),
  ]);

  const loadoutFill = await callTool(
    client,
    "apply_character_creation_choices",
    {
      draftId,
      expectedRevision: returnedDraftRevision(loadoutChoices),
      fills: [
        choiceFillFromReturnedHole(
          loadoutChoices,
          loadoutHoleId("weapon_quarterstaff", "weapon"),
          "wielded_one_handed",
        ),
      ],
    },
  );
  const afterLoadoutRevision = acceptedFillDraftRevision(loadoutFill);

  const complete = await callTool(client, "get_character_creation_choices", {
    draftId,
  });
  assert.equal(returnedDraftRevision(complete), afterLoadoutRevision);
  assert.deepEqual(holeIds(complete), []);
  return callTool(client, "finalize_character", { draftId });
}

export async function createAndFinalizeOrcRangerNineWithExpertise(
  client: Client,
  draftId: string,
) {
  const created = await callTool(client, "create_character_draft", { draftId });
  let current = await callTool(client, "apply_character_creation_choices", {
    draftId,
    expectedRevision: returnedDraftRevision(created),
    fills: creationFillsForReturnedHoles(
      created,
      rangerNineCreationPreferences,
    ),
  });
  assert.equal(get(current, "result.tag"), "accepted");

  for (let pass = 0; pass < 12; pass += 1) {
    const holes = await callTool(client, "get_character_creation_choices", {
      draftId,
    });
    if (holeIds(holes).length === 0) {
      return callTool(client, "finalize_character", { draftId });
    }
    current = await callTool(client, "apply_character_creation_choices", {
      draftId,
      expectedRevision: returnedDraftRevision(holes),
      fills: creationFillsForReturnedHoles(
        holes,
        rangerNineCreationPreferences,
      ),
    });
    assert.equal(
      get(current, "result.tag"),
      "accepted",
      JSON.stringify(current),
    );
  }

  assert.fail("Ranger 9 creation still has holes after iterative fills.");
}

async function createAndFinalizeOrcFighterChampion(
  client: Client,
  draftId: string,
  level: FighterChampionLevel,
) {
  const preferences = fighterChampionCreationPreferences(level);
  const created = await callTool(client, "create_character_draft", { draftId });
  let current = await callTool(client, "apply_character_creation_choices", {
    draftId,
    expectedRevision: returnedDraftRevision(created),
    fills: creationFillsForReturnedHoles(created, preferences),
  });
  assert.equal(get(current, "result.tag"), "accepted");

  for (let pass = 0; pass < 12; pass += 1) {
    const holes = await callTool(client, "get_character_creation_choices", {
      draftId,
    });
    if (holeIds(holes).length === 0) {
      return callTool(client, "finalize_character", { draftId });
    }
    current = await callTool(client, "apply_character_creation_choices", {
      draftId,
      expectedRevision: returnedDraftRevision(holes),
      fills: creationFillsForReturnedHoles(holes, preferences),
    });
    assert.equal(
      get(current, "result.tag"),
      "accepted",
      JSON.stringify(current),
    );
  }

  assert.fail(
    `Fighter ${level} creation still has holes after iterative fills.`,
  );
}

async function createAndFinalizeElfSoldierWizardWithAsi(
  client: Client,
  draftId: string,
  input: {
    readonly classPath: Parameters<typeof initialProgressionFill>[0];
    readonly wizardSpellbookOptionIds: readonly string[];
    readonly wizardPreparedSpellOptionIds: readonly string[];
  },
) {
  const created = await callTool(client, "create_character_draft", { draftId });
  const createdRevision = returnedDraftRevision(created);
  const initialFill = await callTool(
    client,
    "apply_character_creation_choices",
    {
      draftId,
      expectedRevision: createdRevision,
      fills: [
        progressionFillFromReturnedHole(created, input.classPath),
        choiceFillFromReturnedHole(
          created,
          "cc:draft:draft.background",
          "background_soldier",
        ),
        choiceFillFromReturnedHole(
          created,
          "cc:draft:draft.species",
          "species_elf",
        ),
        {
          kind: "abilityScores",
          holeId: "cc:draft:draft.abilityScoreGeneration",
          method: "standardArray",
          value: {
            str: 8,
            dex: 14,
            con: 13,
            int: 15,
            wis: 10,
            cha: 12,
          },
        },
        choiceFillFromReturnedHole(
          created,
          "cc:draft:draft.languages",
          "Dwarvish",
          "Goblin",
        ),
        choiceFillFromReturnedHole(
          created,
          "cc:draft:draft.alignment",
          "lawful_good",
        ),
      ],
    },
  );
  const afterInitialRevision = acceptedFillDraftRevision(initialFill);

  const classChoices = await callTool(
    client,
    "get_character_creation_choices",
    {
      draftId,
    },
  );
  assert.equal(returnedDraftRevision(classChoices), afterInitialRevision);
  assert.deepEqual(holeIds(classChoices), [
    unitHoleId("class_wizard", "class_skill_proficiency_choice"),
    unitHoleId(
      "wizard_ability_score_improvement_l4",
      "class_feature_feat_choice",
    ),
    unitHoleId("class_wizard", "class_subclass_choice"),
    unitHoleId("class_wizard", "class_equipment_choice"),
    unitHoleId("class_wizard", "wizard_cantrip_choices"),
    unitHoleId("class_wizard", "wizard_spellbook_choices"),
    unitHoleId("class_wizard", "wizard_prepared_spell_choices"),
    unitHoleId("background_soldier", "background_ability_score_increase"),
    unitHoleId("background_soldier", "background_tool_choice"),
    unitHoleId("background_soldier", "background_equipment_choice"),
    unitHoleId("species_elf_keen_senses", "species_trait_proficiency_choice"),
    unitHoleId("species_elf_elven_lineage", "elven_lineage"),
    unitHoleId(
      "species_elf_elven_lineage",
      "species_lineage_spellcasting_ability",
    ),
  ]);

  const classFill = await callTool(client, "apply_character_creation_choices", {
    draftId,
    expectedRevision: returnedDraftRevision(classChoices),
    fills: [
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId("class_wizard", "class_skill_proficiency_choice"),
        "arcana",
        "history",
      ),
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId(
          "wizard_ability_score_improvement_l4",
          "class_feature_feat_choice",
        ),
        "feat_ability_score_improvement",
      ),
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId("class_wizard", "class_subclass_choice"),
        "subclass_wizard_evoker",
      ),
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId("class_wizard", "wizard_cantrip_choices"),
        "light",
        "fire_bolt",
        "ray_of_frost",
        "minor_illusion",
      ),
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId("class_wizard", "wizard_spellbook_choices"),
        ...input.wizardSpellbookOptionIds,
      ),
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId("class_wizard", "wizard_prepared_spell_choices"),
        ...input.wizardPreparedSpellOptionIds,
      ),
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId("background_soldier", "background_ability_score_increase"),
        "two_and_one:str:con",
      ),
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId("background_soldier", "background_tool_choice"),
        "tool_dice_set",
      ),
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId("class_wizard", "class_equipment_choice"),
        "option_b",
      ),
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId("background_soldier", "background_equipment_choice"),
        "option_b",
      ),
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId(
          "species_elf_keen_senses",
          "species_trait_proficiency_choice",
        ),
        "perception",
      ),
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId("species_elf_elven_lineage", "elven_lineage"),
        "drow",
      ),
      choiceFillFromReturnedHole(
        classChoices,
        unitHoleId(
          "species_elf_elven_lineage",
          "species_lineage_spellcasting_ability",
        ),
        "int",
      ),
    ],
  });
  const afterClassRevision = acceptedFillDraftRevision(classFill);

  const featureChoices = await callTool(
    client,
    "get_character_creation_choices",
    {
      draftId,
    },
  );
  assert.equal(returnedDraftRevision(featureChoices), afterClassRevision);
  assert.deepEqual(holeIds(featureChoices), [
    unitHoleId("wizard_scholar", "class_feature_proficiency_choice"),
    unitHoleId("wizard_evocation_savant", "wizard_spellbook_choices"),
    unitHoleId(
      "wizard_ability_score_improvement_l4",
      "class_feature_ability_score_increase_choice",
    ),
    unitHoleId("class_wizard", "equipment_purchase"),
  ]);
  const featureFill = await callTool(
    client,
    "apply_character_creation_choices",
    {
      draftId,
      expectedRevision: returnedDraftRevision(featureChoices),
      fills: [
        choiceFillFromReturnedHole(
          featureChoices,
          unitHoleId("wizard_scholar", "class_feature_proficiency_choice"),
          "arcana",
        ),
        choiceFillFromReturnedHole(
          featureChoices,
          unitHoleId("wizard_evocation_savant", "wizard_spellbook_choices"),
          "continual_flame",
          "darkness",
        ),
        choiceFillFromReturnedHole(
          featureChoices,
          unitHoleId(
            "wizard_ability_score_improvement_l4",
            "class_feature_ability_score_increase_choice",
          ),
          "ability_score:int:+2:max20",
        ),
        choiceFillFromReturnedHole(
          featureChoices,
          unitHoleId("class_wizard", "equipment_purchase"),
          "weapon_longsword",
          "weapon_dagger",
          "equipment_shield",
        ),
      ],
    },
  );
  const afterFeatureRevision = acceptedFillDraftRevision(featureFill);

  const loadoutChoices = await callTool(
    client,
    "get_character_creation_choices",
    {
      draftId,
    },
  );
  assert.equal(returnedDraftRevision(loadoutChoices), afterFeatureRevision);
  assert.deepEqual(holeIds(loadoutChoices), [
    loadoutHoleId("equipment_shield", "shield"),
    loadoutHoleId("weapon_longsword", "weapon"),
  ]);
  const loadoutFill = await callTool(
    client,
    "apply_character_creation_choices",
    {
      draftId,
      expectedRevision: returnedDraftRevision(loadoutChoices),
      fills: [
        choiceFillFromReturnedHole(
          loadoutChoices,
          loadoutHoleId("equipment_shield", "shield"),
          "wielded",
        ),
        choiceFillFromReturnedHole(
          loadoutChoices,
          loadoutHoleId("weapon_longsword", "weapon"),
          "wielded_one_handed",
        ),
      ],
    },
  );
  const afterLoadoutRevision = acceptedFillDraftRevision(loadoutFill);

  const complete = await callTool(client, "get_character_creation_choices", {
    draftId,
  });
  assert.equal(returnedDraftRevision(complete), afterLoadoutRevision);
  assert.deepEqual(holeIds(complete), []);
  return callTool(client, "finalize_character", { draftId });
}

type CreationPreferences = {
  readonly classPath: Parameters<typeof initialProgressionFill>[0];
  readonly abilityScores: JsonObject;
  readonly unsupportedHoleMessage: string;
  readonly optionIdsForReturnedHole: (
    holeId: string,
  ) => readonly string[] | undefined;
};

const rangerNineCreationPreferences: CreationPreferences = {
  classPath: levelNineRangerClassPath,
  abilityScores: {
    str: 13,
    dex: 15,
    con: 14,
    int: 8,
    wis: 12,
    cha: 10,
  },
  unsupportedHoleMessage: "Unsupported Ranger 9 creation hole kind",
  optionIdsForReturnedHole: rangerNinePreferredOptionIds,
};

const fighterChampionCreationPreferences = (
  level: FighterChampionLevel,
): CreationPreferences => ({
  classPath: sameClassPath("class_fighter", level),
  abilityScores: {
    str: 15,
    dex: 14,
    con: 13,
    int: 8,
    wis: 10,
    cha: 12,
  },
  unsupportedHoleMessage: `Unsupported Fighter ${level} creation hole kind`,
  optionIdsForReturnedHole: (holeId) =>
    fighterChampionPreferredOptionIds(holeId, level),
});

function creationFillsForReturnedHoles(
  payload: JsonObject,
  preferences: CreationPreferences,
) {
  return jsonObjectArrayAt(payload, "holes").map((hole) =>
    creationFillForReturnedHole(payload, hole, preferences),
  );
}

function creationFillForReturnedHole(
  payload: JsonObject,
  hole: JsonObject,
  preferences: CreationPreferences,
) {
  const holeId = parseString(hole.holeId, "creation holeId");
  if (hole.kind === "abilityScores") {
    return abilityScoresFillFromReturnedHole(
      payload,
      holeId,
      preferences.abilityScores,
    );
  }
  if (hole.kind === "progression") {
    return progressionFillFromReturnedHole(payload, preferences.classPath);
  }
  if (hole.kind !== "choice") {
    assert.fail(`${preferences.unsupportedHoleMessage}: ${hole.kind}`);
  }
  return choiceFillFromReturnedHole(
    payload,
    holeId,
    ...optionIdsForReturnedHole(hole, preferences),
  );
}

function optionIdsForReturnedHole(
  hole: JsonObject,
  preferences: CreationPreferences,
) {
  const holeId = parseString(hole.holeId, "choice holeId");
  const preferred = preferences.optionIdsForReturnedHole(holeId);
  if (preferred !== undefined) return preferred;

  const options = jsonObjectArrayAt(hole, "options").map((option, index) =>
    parseString(option.optionId, `${holeId}.options.${index}.optionId`),
  );
  const max = choiceCardinalityMax(hole);
  assert.ok(
    options.length >= max,
    `Expected at least ${max} options for ${holeId}`,
  );
  return options.slice(0, max);
}

function rangerNinePreferredOptionIds(
  holeId: string,
): readonly string[] | undefined {
  const choices: Readonly<Record<string, readonly string[]>> = {
    "cc:draft:draft.background": ["background_soldier"],
    "cc:draft:draft.species": ["species_orc"],
    "cc:draft:draft.languages": ["Dwarvish", "Goblin"],
    "cc:draft:draft.alignment": ["lawful_good"],
    [unitHoleId("class_ranger", "class_skill_proficiency_choice")]: [
      "animal_handling",
      "perception",
      "survival",
    ],
    [unitHoleId("class_ranger", "class_subclass_choice")]: [
      "subclass_ranger_hunter",
    ],
    [unitHoleId("class_ranger", "class_equipment_choice")]: ["option_b"],
    [unitHoleId("class_ranger", "class_prepared_spell_choices")]:
      levelNineRangerPreparedSpells,
    [unitHoleId("ranger_weapon_mastery", "weapon_mastery_options")]: [
      "weapon_longsword",
      "weapon_spear",
    ],
    [unitHoleId("ranger_deft_explorer", "class_feature_proficiency_choice")]: [
      "athletics",
    ],
    [unitHoleId("ranger_deft_explorer", "class_feature_language_choice")]: [
      "Elvish",
      "Gnomish",
    ],
    [unitHoleId("ranger_fighting_style", "ranger_fighting_style")]: [
      "druidic_warrior",
    ],
    [unitHoleId("ranger_fighting_style", "class_cantrip_choices")]: [
      "guidance",
      "starry_wisp",
    ],
    [unitHoleId("ranger_hunters_prey", "hunters_prey")]: ["colossus_slayer"],
    [unitHoleId(
      "ranger_ability_score_improvement_l4",
      "class_feature_feat_choice",
    )]: ["feat_ability_score_improvement"],
    [unitHoleId(
      "ranger_ability_score_improvement_l4",
      "class_feature_ability_score_increase_choice",
    )]: ["ability_score:dex:+2:max20"],
    [unitHoleId(
      "ranger_ability_score_improvement_l8",
      "class_feature_feat_choice",
    )]: ["feat_ability_score_improvement"],
    [unitHoleId(
      "ranger_ability_score_improvement_l8",
      "class_feature_ability_score_increase_choice",
    )]: ["ability_score:wis:+2:max20"],
    [unitHoleId("ranger_expertise", "class_feature_proficiency_choice")]: [
      "perception",
      "survival",
    ],
    [unitHoleId("background_soldier", "background_ability_score_increase")]: [
      "two_and_one:dex:con",
    ],
    [unitHoleId("background_soldier", "background_tool_choice")]: [
      "tool_dice_set",
    ],
    [unitHoleId("background_soldier", "background_equipment_choice")]: [
      "option_b",
    ],
  };
  return choices[holeId];
}

function fighterChampionPreferredOptionIds(
  holeId: string,
  level: FighterChampionLevel,
): readonly string[] | undefined {
  const choices: Readonly<Record<string, readonly string[]>> = {
    "cc:draft:draft.background": ["background_soldier"],
    "cc:draft:draft.species": ["species_orc"],
    "cc:draft:draft.languages": ["Dwarvish", "Goblin"],
    "cc:draft:draft.alignment": ["lawful_good"],
    [unitHoleId("class_fighter", "class_skill_proficiency_choice")]: [
      "perception",
      "survival",
    ],
    [unitHoleId("fighter_fighting_style", "class_feature_feat_choice")]: [
      "defense",
    ],
    [unitHoleId(
      "fighter_additional_fighting_style",
      "class_feature_feat_choice",
    )]: ["feat_archery"],
    [unitHoleId(
      "fighter_ability_score_improvement_l4",
      "class_feature_feat_choice",
      characterClassLevel(6),
    )]: ["feat_ability_score_improvement"],
    [unitHoleId(
      "fighter_ability_score_improvement_l4",
      "class_feature_feat_choice",
      characterClassLevel(8),
    )]: ["feat_ability_score_improvement"],
    [unitHoleId(
      "fighter_ability_score_improvement_l4",
      "class_feature_ability_score_increase_choice",
      characterClassLevel(6),
    )]: ["ability_score:int:+2:max20"],
    [unitHoleId(
      "fighter_ability_score_improvement_l4",
      "class_feature_ability_score_increase_choice",
      characterClassLevel(8),
    )]: ["ability_score:int:+2:max20"],
    [unitHoleId("fighter_weapon_mastery", "weapon_mastery_options")]:
      level === 10
        ? levelTenFighterWeaponMasteries
        : levelEightFighterWeaponMasteries,
    [unitHoleId("class_fighter", "class_subclass_choice")]: [
      "subclass_fighter_champion",
    ],
    [unitHoleId("class_fighter", "class_equipment_choice")]: ["option_c"],
    [unitHoleId(
      "fighter_ability_score_improvement_l4",
      "class_feature_feat_choice",
    )]: ["feat_ability_score_improvement"],
    [unitHoleId(
      "fighter_ability_score_improvement_l4",
      "class_feature_ability_score_increase_choice",
    )]: ["ability_score:str:+2:max20"],
    [unitHoleId("background_soldier", "background_ability_score_increase")]: [
      "two_and_one:str:con",
    ],
    [unitHoleId("background_soldier", "background_tool_choice")]: [
      "tool_dice_set",
    ],
    [unitHoleId("background_soldier", "background_equipment_choice")]: [
      "option_b",
    ],
    [unitHoleId("class_fighter", "equipment_purchase")]: [
      "armor_chain_mail",
      "weapon_longsword",
      "equipment_shield",
    ],
    [loadoutHoleId("armor_chain_mail", "armor")]: ["worn"],
    [loadoutHoleId("equipment_shield", "shield")]: ["wielded"],
    [loadoutHoleId("weapon_longsword", "weapon")]: ["wielded_one_handed"],
  };
  return choices[holeId];
}

function choiceCardinalityMax(hole: JsonObject): number {
  const cardinality = get(hole, "cardinality");
  assert.ok(isJsonObject(cardinality), "choice cardinality must be an object");
  if (cardinality.tag === "exactly") {
    const count = get(cardinality, "count");
    if (typeof count !== "number") {
      assert.fail("choice cardinality count must be a number");
    }
    return count;
  }
  if (cardinality.tag === "range" || cardinality.tag === "between") {
    const max = get(cardinality, "max");
    if (typeof max !== "number") {
      assert.fail("choice cardinality max must be a number");
    }
    return max;
  }
  assert.fail(`Unsupported choice cardinality: ${JSON.stringify(cardinality)}`);
}

function sameClassPath(
  classUnitId: string,
  totalLevel: number,
): Parameters<typeof initialProgressionFill>[0] {
  return [
    classUnitId,
    ...Array.from({ length: totalLevel - 1 }, () => classUnitId),
  ];
}

async function fillBaseOrcSoldier(
  client: Client,
  draftId: string,
  classPath: Parameters<typeof initialProgressionFill>[0],
  abilityScores: JsonObject,
) {
  await fillBaseCharacter(client, draftId, {
    classPath,
    species: "species_orc",
    abilityScores,
  });
}

async function fillBaseCharacter(
  client: Client,
  draftId: string,
  input: {
    readonly classPath: Parameters<typeof initialProgressionFill>[0];
    readonly species: string;
    readonly abilityScores: JsonObject;
  },
) {
  await callTool(client, "apply_character_creation_choices", {
    draftId,
    expectedRevision: 0,
    fills: [
      initialProgressionFill(input.classPath),
      choiceFill("cc:draft:draft.background", "background_soldier"),
      choiceFill("cc:draft:draft.species", input.species),
      {
        kind: "abilityScores",
        holeId: "cc:draft:draft.abilityScoreGeneration",
        method: "standardArray",
        value: input.abilityScores,
      },
      choiceFill("cc:draft:draft.languages", "Dwarvish", "Goblin"),
      choiceFill("cc:draft:draft.alignment", "lawful_good"),
    ],
  });
}

async function callTool(client: Client, name: string, args: JsonObject) {
  const routedArgs = await acceptancePlaySessionRoutedArgs(client, name, args);
  const result = await client.callTool({
    name,
    arguments: battleToolWireArgs(name, routedArgs),
  });
  if (result.isError === true) {
    throw new Error(`${name} returned error: ${JSON.stringify(result)}`);
  }
  assert.notEqual(
    result.structuredContent,
    undefined,
    `${name} success result must include structuredContent`,
  );
  return operationPayload(parseToolPayload(result, name), name);
}

async function expectToolError(client: Client, name: string, args: JsonObject) {
  const routedArgs = await acceptancePlaySessionRoutedArgs(client, name, args);
  const result = await client.callTool({
    name,
    arguments: battleToolWireArgs(name, routedArgs),
  });
  assert.equal(result.isError, true, `${name} should return a tool error`);
  return operationPayload(parseToolPayload(result, name), name);
}

export async function acceptancePlaySessionRoutedArgs(
  client: Client,
  name: string,
  args: JsonObject,
): Promise<JsonObject> {
  if (statelessToolNames.has(name)) return args;
  if (typeof args.playSessionId === "string") return args;
  const access = await playSessionAccess(client);
  return {
    ...args,
    ...(args.playSessionId === undefined
      ? { playSessionId: access.playSessionId }
      : {}),
  };
}

function playSessionId(client: Client): Promise<string> {
  return playSessionAccess(client).then(({ playSessionId }) => playSessionId);
}

function playSessionAccess(
  client: Client,
): Promise<AcceptancePlaySessionAccess> {
  const retained = playSessionAccessByClient.get(client);
  if (retained !== undefined) return retained;
  const created = createPlaySession(client);
  playSessionAccessByClient.set(client, created);
  return created;
}

export function acceptancePlaySessionId(client: Client): Promise<string> {
  return playSessionId(client);
}

export function retainAcceptancePlaySessionAccess(
  client: Client,
  access: AcceptancePlaySessionAccess,
): void {
  playSessionAccessByClient.set(client, Promise.resolve(access));
}

async function createPlaySession(
  client: Client,
): Promise<AcceptancePlaySessionAccess> {
  const result = await client.callTool({
    name: "create_play_session",
    arguments: {},
  });
  assert.notEqual(result.isError, true, "create_play_session must succeed");
  const payload = parseToolPayload(result, "create_play_session");
  if (!isJsonObject(payload)) {
    throw new Error("create_play_session did not return an object payload");
  }
  const playSessionId = payload.playSessionId;
  if (typeof playSessionId !== "string") {
    throw new Error("create_play_session did not return a string handle");
  }
  const retained = { playSessionId };
  retainAcceptancePlaySessionAccess(client, retained);
  return retained;
}

function operationPayload(payload: unknown, name: string): JsonObject {
  if (!isJsonObject(payload)) {
    throw new Error(`${name} did not return an object payload`);
  }
  if (statelessToolNames.has(name)) return payload;
  assert.equal(payload.tag, "playSessionAvailable");
  const operation = payload.operation;
  if (!isJsonObject(operation)) {
    throw new Error(`${name} did not return an operation object`);
  }
  assert.equal(operation.name, name);
  if (!isJsonObject(operation.result)) {
    throw new Error(`${name} did not return an object operation result`);
  }
  return operation.result;
}

function parseToolPayload(result: unknown, name: string) {
  const content = (result as { readonly content?: unknown }).content;
  const structuredContent = (result as { readonly structuredContent?: unknown })
    .structuredContent;
  assert.ok(Array.isArray(content), `${name} result content must be an array`);
  const [first] = content;
  assert.equal(
    (first as { readonly type?: unknown }).type,
    "text",
    `${name} result content must be text`,
  );
  const textPayload = JSON.parse((first as { readonly text: string }).text);
  if (structuredContent !== undefined) {
    assert.deepEqual(
      redactGuestAccessGrants(structuredContent),
      textPayload,
      `${name} structuredContent must match text JSON after secret redaction`,
    );
    return structuredContent;
  }
  return textPayload;
}

function redactGuestAccessGrants(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactGuestAccessGrants);
  if (!isJsonObject(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, nested]) => [
      key,
      key === "guestAccessGrant"
        ? "[REDACTED]"
        : redactGuestAccessGrants(nested),
    ]),
  );
}

function choiceFillFromReturnedHole(
  payload: JsonObject,
  holeId: string,
  ...optionIds: readonly string[]
) {
  const hole = returnedChoiceHole(payload, holeId);
  const returnedOptionIds = new Set(
    hole.options.map((option) => option.optionId),
  );
  for (const optionId of optionIds) {
    assert.ok(
      returnedOptionIds.has(optionId),
      `Expected returned hole ${holeId} to include option ${optionId}`,
    );
  }
  return choiceFill(hole.holeId, ...optionIds);
}

function progressionFillFromReturnedHole(
  payload: JsonObject,
  classPath: Parameters<typeof initialProgressionFill>[0],
) {
  const fill = initialProgressionFill(classPath);
  const hole = returnedCreationHole(payload, fill.holeId);
  assert.equal(hole.kind, "progression");
  const discoveredClassIds = new Set(
    jsonObjectArrayAt(hole, "classes").map((entry) => entry.classUnitId),
  );
  for (const classUnitId of fill.classPath) {
    assert.ok(
      discoveredClassIds.has(classUnitId),
      `Expected discovered class ${classUnitId}`,
    );
  }
  return fill;
}

function abilityScoresFillFromReturnedHole(
  payload: JsonObject,
  holeId: string,
  value: JsonObject,
) {
  const hole = returnedCreationHole(payload, holeId);
  assert.equal(hole.kind, "abilityScores");
  assert.ok(
    stringArrayAt(hole, "methods").includes("standardArray"),
    `Expected returned hole ${holeId} to include Standard Array`,
  );
  return {
    kind: "abilityScores",
    holeId: parseString(hole.holeId, `${holeId}.holeId`),
    method: "standardArray",
    value,
  };
}

function returnedChoiceHole(payload: JsonObject, holeId: string) {
  const hole = returnedCreationHole(payload, holeId);
  assert.equal(hole.kind, "choice");
  const options = jsonObjectArrayAt(hole, "options");
  return {
    holeId: parseString(hole.holeId, `${holeId}.holeId`),
    options: options.map((option, index) => ({
      optionId: parseString(
        get(option, "optionId"),
        `${holeId}.options.${index}.optionId`,
      ),
    })),
  };
}

function returnedCreationHole(payload: JsonObject, holeId: string) {
  const holes = jsonObjectArrayAt(payload, "holes");
  const hole = holes.find((candidate) => candidate.holeId === holeId);
  assert.ok(hole, `Expected returned creation hole ${holeId}`);
  return hole;
}

function choiceFill(holeId: string, ...optionIds: readonly string[]) {
  return { kind: "choice", holeId, optionIds };
}

function acceptedFillDraftRevision(payload: JsonObject) {
  assert.equal(get(payload, "result.tag"), "accepted");
  return returnedDraftRevision(payload);
}

function returnedDraftRevision(payload: JsonObject) {
  const revision =
    get(payload, "storedDraft.revision") ?? get(payload, "draft.revision");
  assert.equal(typeof revision, "number");
  return revision;
}

function attackActFromActs(
  payload: JsonObject,
  actorId: string,
  attackName: string,
) {
  const acts = jsonObjectArrayAt(payload, "envelope.frontier.acts");
  const matchingActs = acts.filter((candidate) => {
    const subject = candidate.subject;
    if (!isJsonObject(subject)) return false;
    return (
      subject.tag === "action" &&
      subject.action === "attack" &&
      subject.actorId === actorId &&
      candidate.summary === `Take the Attack action with ${attackName}.` &&
      (subject.statBlockDamageSelection === undefined ||
        (Array.isArray(subject.statBlockDamageSelection) &&
          subject.statBlockDamageSelection.length > 0 &&
          subject.statBlockDamageSelection.every(
            (component) =>
              isJsonObject(component) && component.notation === "rolled",
          )))
    );
  });
  assert.equal(
    matchingActs.length,
    1,
    `Expected exactly one rolled ${actorId} ${attackName} Attack action.`,
  );
  const act = matchingActs[0];
  assert.ok(act);
  assert.ok(
    isJsonObject(act.subject),
    "Attack action subject must be an object.",
  );
  return { act, subject: act.subject };
}

export function attackSubjectFromActs(
  payload: JsonObject,
  actorId: string,
  attackName: string,
): JsonObject {
  return attackActFromActs(payload, actorId, attackName).subject;
}

function actionSubjectFromActs(
  payload: JsonObject,
  actorId: string,
  label: string,
): JsonObject {
  const matchingActs = jsonObjectArrayAt(
    payload,
    "envelope.frontier.acts",
  ).filter(
    (candidate) =>
      candidate.label === label &&
      isJsonObject(candidate.subject) &&
      candidate.subject.actorId === actorId,
  );
  assert.equal(
    matchingActs.length,
    1,
    `Expected exactly one ${actorId} ${label} act.`,
  );
  const act = matchingActs[0];
  assert.ok(act && isJsonObject(act.subject));
  return act.subject;
}

export function attackTargetFill(subject: JsonObject, value: string) {
  assert.equal(typeof subject.actorId, "string");
  assert.equal(typeof subject.procedureRef, "string");
  const selection = {
    procedureRef: subject.procedureRef,
    ...(typeof subject.attackAbility === "string"
      ? { attackAbility: subject.attackAbility }
      : {}),
    ...(typeof subject.attackDamageType === "string"
      ? { attackDamageType: subject.attackDamageType }
      : {}),
    ...(Array.isArray(subject.statBlockDamageSelection)
      ? { statBlockDamageSelection: subject.statBlockDamageSelection }
      : {}),
  };
  return {
    kind: "targetChoice",
    holeId: "battle:attack:target",
    value,
    spatialFacts: [
      {
        kind: "attackTargetDistance",
        actorId: subject.actorId,
        targetId: value,
        distanceFeet: movementFeet(5),
        ...selection,
      },
    ],
  };
}

export function statBlockCombatant(
  combatantId: string,
  statBlockId: string,
  initiative: number,
  ammunitionStocks: readonly {
    readonly ammunition: "arrow";
    readonly remaining: number;
  }[],
) {
  return {
    kind: "statBlock",
    ammunitionStocks,
    statBlockId,
    combatantId,
    initiative,
    admissionSource: { kind: "encounterParticipant" },
  };
}

function targetFill(hole: JsonObject, value: string, distanceFeet?: number) {
  const request = isJsonObject(hole.spellTargetSpatialFactRequest)
    ? hole.spellTargetSpatialFactRequest
    : undefined;
  if (
    isJsonObject(request) &&
    request.requiresExactDistance === true &&
    distanceFeet === undefined
  ) {
    throw new Error(
      "MCP spell-target fixtures must provide an explicit table distance.",
    );
  }
  const exactDistanceFeet =
    isJsonObject(request) && request.requiresExactDistance === true
      ? distanceFeet
      : undefined;
  return {
    kind: "targetChoice",
    holeId: "battle:attack:target",
    value,
    spatialFacts: [
      ...(request?.requiresEnemyProximityQualification === true
        ? [
            {
              kind: "rangedAttackEnemyProximity",
              attackerId: "wizard",
              procedureRef: sourceProcedureRefFromHole(hole),
              enemies: [],
            },
          ]
        : []),
      {
        kind: "spellTarget",
        casterId: "wizard",
        targetId: value,
        sourceProcedureRef: sourceProcedureRefFromHole(hole),
        ...(exactDistanceFeet === undefined
          ? {}
          : { distanceFeet: exactDistanceFeet }),
      },
    ],
  };
}

function spellTargetFill(
  holeId: string,
  casterId: string,
  targetId: string,
  sourceProcedureRef: string,
  distanceFeet?: number,
) {
  return {
    kind: "targetChoice",
    holeId,
    value: targetId,
    spatialFacts: [
      ...(distanceFeet === undefined
        ? []
        : [
            {
              kind: "rangedAttackEnemyProximity",
              attackerId: casterId,
              procedureRef: sourceProcedureRef,
              enemies: [],
            },
          ]),
      {
        kind: "spellTarget",
        casterId,
        targetId,
        sourceProcedureRef,
        ...(distanceFeet === undefined ? {} : { distanceFeet }),
      },
    ],
  };
}

function sourceProcedureRefFromHole(hole: JsonObject): string {
  if (typeof hole.procedureRef === "string") return hole.procedureRef;
  if (typeof hole.sourceProcedureRef === "string") {
    return hole.sourceProcedureRef;
  }
  const request = hole.spellTargetSpatialFactRequest;
  if (isJsonObject(request)) {
    return parseString(
      request.sourceProcedureRef,
      "spell target request sourceProcedureRef",
    );
  }
  assert.fail("Expected an execution-bound spell target hole");
}

function sourceProcedureRefFromSubject(subject: JsonObject): string {
  return parseString(subject.procedureRef, "battle subject procedureRef");
}

export function attackRollFill(
  total: number,
  naturalD20: number,
  rollMode?: string,
) {
  return battleAttackRollFill(
    "battle:attack:roll",
    total,
    naturalD20,
    rollMode,
  );
}

function battleAttackRollFill(
  holeId: string,
  total: number,
  naturalD20: number,
  rollMode?: string,
) {
  const d20TestRoll =
    rollMode === "advantage" || rollMode === "disadvantage"
      ? {
          tag: "multiple" as const,
          first: naturalD20,
          second: naturalD20,
          rollMode,
        }
      : {
          tag: "single" as const,
          naturalD20,
        };
  return {
    kind: "attackRoll",
    holeId,
    value: {
      total,
      d20TestRoll,
    },
  };
}

async function fillAttackSequencePart(
  client: Client,
  input: {
    readonly subject: JsonObject;
    readonly pending: JsonObject;
    readonly attackTotal: number;
    readonly naturalD20: number;
    readonly damageRolls: readonly number[];
    readonly expectedDamageLabel?: string;
  },
) {
  const attackRollHole = resultHole(input.pending, "attackRoll");
  const attackResult = await callTool(client, "fill_battle_hole", {
    subject: input.subject,
    fill: battleAttackRollFill(
      attackRollHole.holeId,
      input.attackTotal,
      input.naturalD20,
    ),
  });
  assert.equal(get(attackResult, "result.tag"), "needsHoles");
  const damageHole = resultHole(attackResult, "rolledDice");
  if (input.expectedDamageLabel !== undefined) {
    assert.equal(get(damageHole, "label"), input.expectedDamageLabel);
  }
  return callTool(client, "fill_battle_hole", {
    subject: input.subject,
    fill: rolledDiceFill(damageHole.holeId, [input.damageRolls]),
  });
}

export function rolledDiceFill(
  holeId: string,
  groups: readonly (readonly number[])[],
) {
  return {
    kind: "rolledDice",
    holeId,
    value: groups.map((results) => ({ results })),
  };
}

function holeIds(payload: JsonObject) {
  return (payload.holes as ReadonlyArray<{ readonly holeId: string }>).map(
    (hole) => hole.holeId,
  );
}

function actionLabels(payload: JsonObject) {
  return (
    get(payload, "envelope.frontier.acts") as ReadonlyArray<{
      readonly label: string;
    }>
  ).map((act) => act.label);
}

function combatantHp(payload: JsonObject, combatantId: string) {
  const combatants = get(
    payload,
    "envelope.checkpoint.combatants",
  ) as ReadonlyArray<{
    readonly combatantId: string;
    readonly hp: number;
  }>;
  const combatant = combatants.find(
    (candidate) => candidate.combatantId === combatantId,
  );
  assert.ok(combatant, `Missing combatant ${combatantId}`);
  return combatant.hp;
}

function battleCombatant(payload: JsonObject, combatantId: string) {
  const combatants = jsonObjectArrayAt(
    payload,
    "envelope.checkpoint.combatants",
  );
  const combatant = combatants.find(
    (candidate) => candidate.combatantId === combatantId,
  );
  assert.ok(combatant, `Missing battle combatant ${combatantId}`);
  return combatant;
}

/** Declines the hit's damage uses through `fill_battle_hole`. */
function declineAttackDamageUses(
  client: Client,
  subject: JsonObject,
  payload: JsonObject,
): Promise<JsonObject> {
  return declineAttackDamageUsesAsync(
    payload,
    (current) => get(current, "envelope.frontier.holes"),
    (fill) => callTool(client, "fill_battle_hole", { subject, fill }),
  );
}

function resultHole(payload: JsonObject, kind: string) {
  const holes = get(payload, "envelope.frontier.holes") as
    | ReadonlyArray<{ readonly kind: string; readonly holeId: string }>
    | undefined;
  assert.ok(holes, "Expected result holes");
  const hole = holes.find((candidate) => candidate.kind === kind);
  assert.ok(hole, `Missing ${kind} result hole`);
  return hole;
}

function wizardSpellSlots(payload: JsonObject) {
  return wizardSpellSlotsFor(payload, "wizard");
}

function wizardSpellSlotsFor(payload: JsonObject, combatantId: string) {
  const combatants = get(
    payload,
    "envelope.checkpoint.combatants",
  ) as ReadonlyArray<{
    readonly combatantId: string;
    readonly origin: {
      readonly spellcasting?: {
        readonly spellSlots: readonly JsonObject[];
      };
    };
  }>;
  const wizard = combatants.find(
    (candidate) => candidate.combatantId === combatantId,
  );
  assert.ok(wizard, `Missing ${combatantId} combatant`);
  return wizard.origin.spellcasting?.spellSlots;
}

function battleActByLabel(payload: JsonObject, label: string) {
  return (
    get(payload, "envelope.frontier.acts") as ReadonlyArray<{
      readonly label: string;
      readonly subject: JsonObject;
      readonly initialHoles: readonly JsonObject[];
    }>
  ).find((act) => act.label === label);
}

function singleInitialHoleOfKind(
  act: { readonly initialHoles: readonly JsonObject[] },
  kind: string,
) {
  const matchingHoles = initialHolesOfKind(act, kind);
  assert.equal(matchingHoles.length, 1);
  const [hole] = matchingHoles;
  assert.ok(hole, `Missing ${kind} initial hole`);
  return hole;
}

function initialHolesOfKind(
  act: { readonly initialHoles: readonly JsonObject[] },
  kind: string,
) {
  const matchingHoles: Array<
    JsonObject & {
      readonly kind: string;
      readonly holeId: string;
    }
  > = [];
  for (const hole of act.initialHoles) {
    if (hole.kind !== kind) continue;
    const holeId = parseString(hole.holeId, `${kind} holeId`);
    matchingHoles.push({ ...hole, kind, holeId });
  }
  return matchingHoles;
}

function characterRow(payload: JsonObject, characterId: string) {
  const characters = jsonObjectArrayAt(payload, "characters");
  const character = characters.find(
    (candidate) => candidate.characterId === characterId,
  );
  assert.ok(character, `Missing listed character ${characterId}`);
  return character;
}

function unitSummaries(payload: JsonObject, kind: string) {
  return get(payload, `unitsByKind.${kind}`) as Array<{ readonly id: string }>;
}

function assertLevelSixRogueExpertiseBuild(
  payload: JsonObject,
  buildPath: string,
) {
  const proficiencyChoicesPath = `${buildPath}.proficiencyChoices`;
  const skillProficiencies = proficiencyChoiceSkills(
    payload,
    proficiencyChoicesPath,
    "skill",
  );
  const expertise = proficiencyChoiceSkills(
    payload,
    proficiencyChoicesPath,
    "skill_expertise",
  );
  assert.deepEqual(
    [...expertise].sort(),
    [...levelSixRogueExpertiseSkills].sort(),
  );
  assert.equal(new Set(expertise).size, levelSixRogueExpertiseSkills.length);
  for (const skill of expertise) {
    assert.ok(
      skillProficiencies.includes(skill),
      `${skill} Expertise must be over an owned skill proficiency`,
    );
  }
  const weaponMasteryChoices = jsonObjectArrayAt(
    payload,
    `${buildPath}.features`,
  ).filter(
    (feature) =>
      feature.kind === "selectedClassChoice" &&
      feature.selectedFromUnitId === "rogue_weapon_mastery",
  );
  assert.deepEqual(
    weaponMasteryChoices.map((feature) => feature.unitId).sort(),
    [...levelSixRogueWeaponMasteries].sort(),
  );
}

function assertLevelNineRangerExpertiseBuild(
  payload: JsonObject,
  path: string,
) {
  const expertise = proficiencyChoiceSkills(payload, path, "skill_expertise");
  assert.deepEqual(
    [...expertise].sort(),
    [...levelNineRangerExpertiseSkills].sort(),
  );
  assert.equal(new Set(expertise).size, levelNineRangerExpertiseSkills.length);
}

function assertLevelTenFighterChampionBuild(payload: JsonObject, path: string) {
  const features = jsonObjectArrayAt(payload, `${path}.features`);
  assert.ok(
    features.some(
      (feature) =>
        feature.kind === "selectedClassChoice" &&
        feature.selectedFromUnitId === "class_fighter" &&
        feature.unitId === "subclass_fighter_champion",
    ),
    "Fighter 10 build must retain the selected Champion subclass",
  );
  assert.ok(
    features.some(
      (feature) =>
        feature.kind === "selectedClassChoice" &&
        feature.selectedFromUnitId === "fighter_ability_score_improvement_l4" &&
        feature.unitId === "feat_ability_score_improvement",
    ),
    "Fighter 10 build must retain the selected Ability Score Improvement feat",
  );
  assert.deepEqual(
    features
      .filter(
        (feature) =>
          feature.selectedFromUnitId === "fighter_ability_score_improvement_l4",
      )
      .map((feature) => feature.selectedFromGrantLevel ?? 4)
      .sort(),
    [4, 6, 8],
  );
  assert.ok(
    features.some(
      (feature) =>
        feature.selectedFromUnitId === "fighter_additional_fighting_style" &&
        feature.unitId === "feat_archery",
    ),
  );
  const weaponMasteryChoices = jsonObjectArrayAt(
    payload,
    `${path}.features`,
  ).filter(
    (feature) =>
      feature.kind === "selectedClassChoice" &&
      feature.selectedFromUnitId === "fighter_weapon_mastery",
  );
  assert.deepEqual(
    weaponMasteryChoices.map((feature) => feature.unitId).sort(),
    [...levelTenFighterWeaponMasteries].sort(),
  );
}

function proficiencyChoiceSkills(
  payload: JsonObject,
  path: string,
  kind: "skill" | "skill_expertise",
) {
  return jsonObjectArrayAt(payload, path).flatMap((choice, index) => {
    if (choice.kind !== kind) return [];
    return [parseString(choice.skill, `${path}.${index}.skill`)];
  });
}

function get(value: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((current, key) => {
    if (current == null) return undefined;
    if (Array.isArray(current)) return current[Number(key)];
    return (current as JsonObject)[key];
  }, value);
}

function stringArrayAt(payload: JsonObject, path: string) {
  const value = get(payload, path);
  assert.ok(Array.isArray(value), `${path} must be an array`);
  const strings: string[] = [];
  for (const [index, entry] of value.entries()) {
    strings.push(parseString(entry, `${path}.${index}`));
  }
  return strings;
}

function jsonObjectArrayAt(payload: JsonObject, path: string) {
  const value = get(payload, path);
  assert.ok(Array.isArray(value), `${path} must be an array`);
  const objects: JsonObject[] = [];
  for (const [index, entry] of value.entries()) {
    assert.ok(isJsonObject(entry), `${path}.${index} must be an object`);
    objects.push(entry);
  }
  return objects;
}

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseString(value: unknown, context: string) {
  if (typeof value !== "string") {
    assert.fail(`${context} must be a string`);
  }
  return value;
}

export function verifyAgentConversationScenarios() {
  assert.equal(agentConversationScenarios.length, 21);
  const scenarioIds = new Set<string>();
  for (const scenario of agentConversationScenarios) {
    assert.match(scenario.id, /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/);
    assert.equal(scenarioIds.has(scenario.id), false);
    scenarioIds.add(scenario.id);
    assert.notEqual(scenario.name.trim(), "");
    assert.notEqual(scenario.userSays.trim(), "");
    assert.notEqual(scenario.agentReads.trim(), "");
    assert.notEqual(scenario.agentDecision.trim(), "");
    assert.notEqual(scenario.executableCoverage.trim(), "");
    assert.notEqual(scenario.insufficiency.trim(), "");
  }
}
