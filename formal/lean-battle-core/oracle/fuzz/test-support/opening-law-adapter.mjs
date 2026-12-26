import fs from "node:fs";
export class Unsupported extends Error {}
export class Rejected extends Error {}
export const REACTIONS = [];
const startsSpent = () => ["law", "law-no-team"].includes(process.env.ORACLE_OPENING_PROTOCOL_FAULT);
export class Battle {
  // What the Reaction ledger reads at an opening: each creature's sheet, and whether it has its Reaction.
  constructor(setup) {
    this.setup = setup;
    this.sheets = Object.fromEntries(setup.roster.map(({ id }) => [id, { class: "fighter" }]));
    this.session = { state: { combatants: new Map(setup.roster.map(({ id, sheet }) => [id, { reactionAvailable: !(sheet === "fault" && id === "actor" && startsSpent()) }])) } };
  }
  observe() { return { actor: "actor", creatures: {} }; }
  reactionAdmissions() { return []; }
  // This protocol fault fixture supplies no resource-opening profile.
  resourceOpening() { return undefined; }
}
export function opening(battle) {
  const sheet = battle.setup.roster[0].sheet;
  fs.appendFileSync(process.env.ORACLE_OPENING_PROTOCOL_TRACE, `${JSON.stringify({ sheet, roster: battle.setup.roster })}\n`);
  if (sheet === "fault") {
    const fault = process.env.ORACLE_OPENING_PROTOCOL_FAULT;
    if (startsSpent()) return { state: { ask: { kind: "finished" } } };
    const Failure = fault === "unsupported" ? Unsupported : fault === "admission" ? Rejected : Error;
    throw new Failure(`TEST protocol ${fault} refusal`);
  }
  return { state: { ask: { kind: "finished" } } };
}
export function answerAll() { throw Error("TEST protocol must not request answers"); }
export function apply() { throw Error("TEST protocol must not apply engine commands"); }
export function modifier() { throw Error("TEST protocol must not calculate modifiers"); }
export function play() { throw Error("TEST protocol must not replay engine commands"); }
