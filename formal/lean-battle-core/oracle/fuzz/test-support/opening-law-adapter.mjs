import fs from "node:fs";
import { checkQuestionCount } from "../fuzz/laws.mjs";

export class Unsupported extends Error {}
export class Rejected extends Error {}
export const REACTIONS = [];
export class Battle {
  constructor(setup) { this.setup = setup; this.sheets = {}; }
  observe() { return { actor: "actor", creatures: {} }; }
}
export function opening(battle) {
  const sheet = battle.setup.roster[0].sheet;
  fs.appendFileSync(process.env.ORACLE_OPENING_PROTOCOL_TRACE, `${JSON.stringify({ sheet, roster: battle.setup.roster })}\n`);
  if (sheet === "fault") {
    const fault = process.env.ORACLE_OPENING_PROTOCOL_FAULT;
    if (fault === "law" || fault === "law-no-team") checkQuestionCount(81);
    const Failure = fault === "unsupported" ? Unsupported : fault === "admission" ? Rejected : Error;
    throw new Failure(`TEST protocol ${fault} refusal`);
  }
  return { state: { ask: { kind: "finished" } } };
}
export function answerAll() { throw Error("TEST protocol must not request answers"); }
export function apply() { throw Error("TEST protocol must not apply engine commands"); }
export function modifier() { throw Error("TEST protocol must not calculate modifiers"); }
export function play() { throw Error("TEST protocol must not replay engine commands"); }
