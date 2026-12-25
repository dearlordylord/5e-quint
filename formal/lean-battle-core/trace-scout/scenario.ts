const REPO = new URL("../../../packages", import.meta.url).pathname;
const br: any = await import(`${REPO}/battle-runtime/src/index.ts`);
const sdk: any = await import(`${REPO}/character-battle-runtime/src/sdk-integration.test-support.ts`);
const cc: any = await import(`${REPO}/character-creation-runtime/src/index.ts`);
const types: any = await import(`${REPO}/shared/src/types.ts`);
const facts: any = await import(`${REPO}/shared/src/game-facts.ts`);

const must = sdk.requireSuccess;
const unit = (id: string) => facts.unitId(id);
const item = (slot: string, id: string) =>
  cc.characterEquipmentItemId({ slot, unitId: must(cc.characterEquipmentItemUnitId(unit(id))) });

function build(classId: string, weapon: string, armor: string, scores: any, spellcasting?: any) {
  const weaponId = item("main", weapon);
  const armorId = item("armor", armor);
  const owned = [weaponId, armorId].map((itemId) => ({ kind: "catalogItem", itemId, quantity: types.PositiveInteger(1) }));
  return {
    development: undefined,
    progression: { startingClass: cc.classUnitId(unit(classId)), advancements: [] },
    background: unit("background_criminal"),
    species: unit("species_human"),
    speciesSize: "medium",
    originLanguages: ["Common", "Dwarvish", "Goblin"],
    classFeatureLanguages: [],
    alignment: { order: "lawful", morality: "good" },
    abilityScores: must(cc.abilityScoreAssignment(scores)),
    proficiencyChoices: [],
    features: [],
    magicInitiateSpellAccesses: [],
    ...(spellcasting ? { spellcasting } : {}),
    equipment: {
      startingEquipmentCurrencyRemainderCp: cc.copperPieceAmount(0),
      owned,
      loadout: { armor: armorId, weapon: { itemId: weaponId, grip: "one_handed" } },
    },
  };
}

export const FIGHTER = br.combatantId("fighter");
export const CLERIC = br.combatantId("cleric");
export const SKELETON = br.combatantId("skeleton");
export const GOBLIN = br.combatantId("goblin");

export function startSession(overrides: { fighterHp?: number } = {}) {
  return sdk.battleSessionFromSheets({
    battleIdText: "battle:lean-scout",
    characters: [
      sdk.characterSheet({
        characterIdText: "character:fighter",
        build: build("class_fighter", "weapon_longsword", "armor_chain_mail", { str: 16, dex: 12, con: 14, int: 10, wis: 10, cha: 10 }),
        combatantId: FIGHTER,
        initiative: 20,
        currentHp: overrides.fighterHp ?? 3,
      }),
      sdk.characterSheet({
        characterIdText: "character:cleric",
        build: build(
          "class_cleric",
          "weapon_mace",
          "armor_chain_shirt",
          { str: 14, dex: 10, con: 14, int: 10, wis: 16, cha: 10 },
          {
            sources: [{
              sourceUnitId: unit("class_cleric"),
              spellcastingAbility: "wis",
              cantrips: ["guidance", "sacred_flame", "thaumaturgy"].map(unit),
              spellbook: [],
              preparedSpells: ["bless", "cure_wounds", "guiding_bolt", "shield_of_faith"].map(unit),
              spellcastingFocuses: ["holy_symbol"],
            }],
            slotPools: { spellcasting: { kind: "spellcasting", slots: [{ spellLevel: 1, count: 2 }] } },
          },
        ),
        combatantId: CLERIC,
        initiative: 15,
      }),
    ],
    monsters: [
      sdk.monsterBattleInput(SKELETON, 10, sdk.srdStatBlock(facts.statBlockId("stat_block_skeleton"))),
      sdk.monsterBattleInput(GOBLIN, 5, sdk.srdStatBlock(facts.statBlockId("stat_block_goblin_warrior"))),
    ],
  });
}
export { br, sdk };
