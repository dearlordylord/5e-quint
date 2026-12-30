/** SRD classes.md:1735,7087 and spells.md:4909. A reduced miss grants no hit-triggered defense. */
export function cuttingWordsTimingFailures(observation) {
  const { scenario, before, afterCut, afterDefense, final, rows } = observation;
  const failures = [];
  const fail = (condition, reason) => { if (!condition) failures.push(reason); };
  fail(rows.length >= 4 && rows.slice(0, 4).every((row) => row.result === "accepted"), "the attack and Cutting Words must be accepted");
  fail(rows[1]?.state.ask.options?.includes("cutting-words"), "the actual attack must offer Cutting Words");
  fail(rows[2]?.state.ask.kind === "dice", "Cutting Words must request its actual die");
  fail(before.creatures.bard.reaction && !afterCut.creatures.bard.reaction, "Cutting Words must spend the Bard's Reaction");
  fail(afterCut.creatures.bard.uses["bardic-inspiration"] === before.creatures.bard.uses["bardic-inspiration"] - 1,
    "Cutting Words must spend one Bardic Inspiration use");
  const defender = before.creatures.defender;
  const offers = afterCut.ask.kind === "reaction" ? afterCut.ask.options : [];
  fail(afterCut.creatures.defender.hp === defender.hp, "damage must wait until the Reaction decision ends");
  fail(afterCut.creatures.defender.reaction === defender.reaction, "an offer alone must not spend the defender's Reaction");
  fail(JSON.stringify(afterCut.creatures.defender.slots) === JSON.stringify(defender.slots), "an offer alone must not spend a slot");
  if (scenario.convertedMiss) {
    fail(observation.roll.attackTotal - observation.roll.cutDie < observation.roll.defenderArmorClass,
      "the accepted Cutting Words die must actually convert the hit to a miss");
    fail(observation.roll.reducedFrameTotal === null || observation.roll.reducedFrameTotal < observation.roll.defenderArmorClass,
      "a retained checkpoint must contain the reduced miss");
    fail(!offers.includes("shield") && !offers.includes("uncanny-dodge"), "a converted miss must offer no hit-triggered defense");
    fail(afterCut.ask.kind === "command", "a converted miss must finish the attack without asking for damage");
  } else {
    fail(offers.includes(scenario.defense), "a surviving hit must offer the defender's eligible defense");
    fail(afterDefense !== undefined, "a surviving hit must reach the defender's accepted decision");
  }
  if (afterDefense) {
    const spent = !scenario.convertedMiss && scenario.choice === "resolve";
    fail(afterDefense.creatures.defender.reaction === !spent, "the defender's Reaction must follow its accepted decision");
    const slotCost = spent && scenario.defense === "shield" ? 1 : 0;
    const expectedSlots = defender.slots.map((count, index) => count - (index === 0 ? slotCost : 0));
    fail(JSON.stringify(afterDefense.creatures.defender.slots) === JSON.stringify(expectedSlots),
      "only an accepted Shield must spend one level-1 slot");
  }
  fail(final !== undefined, "the history must reach the completed attack");
  if (final) {
    const expectedDamage = scenario.convertedMiss || scenario.choice === "resolve" && scenario.defense === "shield" ? 0
      : scenario.choice === "resolve" && scenario.defense === "uncanny-dodge" ? 6 : 12;
    fail(final.ask.kind === "command", "the attack must end at the next command");
    fail(final.creatures.defender.hp === defender.hp - expectedDamage, "the completed attack must deal the expected damage once");
    fail(final.creatures.defender.reaction === (scenario.convertedMiss || scenario.choice === "decline"),
      "the completed attack must retain exactly the Reaction that was not spent");
  }
  return failures;
}
