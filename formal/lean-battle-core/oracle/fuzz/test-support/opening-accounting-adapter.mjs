// Protocol fixture only. Real Duel.open, comparator, checkpoint, crew and CLI run around it.
import { LawViolation } from "../laws.mjs";
export class Unsupported extends Error {}
export class Rejected extends Error {}
export const REACTIONS = [];

export function snapshot(setup, native = false) {
  const sheet = setup.roster[0].sheet;
  return { actor: "actor", round: 1, action: 1, attacks: 0, bonusAction: 1, movement: 30, ask: { kind: "command" },
    creatures: Object.fromEntries(setup.roster.map(({ id }) => [id, {
      hp: id === "actor" && sheet.startsWith("malformed") && !native ? null : id === "actor" && sheet.startsWith("difference") && native ? 9 : 10,
      maxHp: 10, tempHp: 0, ac: 12, life: "alive", reaction: true, effects: [], slots: [], uses: {}, concentrating: false,
    }])) };
}
export class Battle {
  constructor(setup) {
    this.setup = setup;
    this.sheets = Object.fromEntries(setup.roster.map(({ id }) => [id, { class: "fighter" }]));
    this.session = { state: { combatants: new Map(setup.roster.map(({ id }) => [id, { reactionAvailable: true }])) } };
  }
  observe() { return snapshot(this.setup); }
  fork() { return new Battle(this.setup); }
  reactionAdmissions() { return []; }
  resourceOpening() { return undefined; }
}
export function opening(battle) {
  if (battle.setup.roster[0].sheet.startsWith("unsupported")) throw new Unsupported("TEST typed roster refusal");
  return { input: null, result: "start", state: snapshot(battle.setup) };
}
export function apply() { throw new LawViolation("protocol-command", "TEST actual tryStep catches a law before a command commits"); }
export function answerAll() { throw Error("TEST protocol must not answer holes"); }
export function modifier() { throw Error("TEST protocol must not calculate modifiers"); }
export function play() { throw Error("TEST protocol must not replay engine commands"); }
