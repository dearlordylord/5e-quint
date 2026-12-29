# Common damage observers in the fixture host

Frozen `bdee3e689291066566392b1fa4cec27e7daa5295`, parent `eb4762dec7`, repairs the original fixture counterexample. This executes the shared ordered-hit generator through the experiment host. It is not production Runtime, restoration, MCP or Quint evidence.

| Executed check                                            | Result                                                                                   | Evidence                        |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------- |
| Baseline attack + observer + Rebuke                       | Accept misses retaliation 10; decline passes                                             | [baseline](base-rebuke.log)     |
| Same two variants after repair                            | Both pass; observer receives original 4 and retaliation 10 separately                    | [candidate](rebuke.log)         |
| Baseline non-hit Spike, damage 4 against 3 HP             | Returns scalar 3, no common result                                                       | [baseline](base-spike.log)      |
| Same Spike after repair                                   | Common result amount 4, HP loss 3, no Hit                                                | [candidate](spike.log)          |
| Trip, failed-save response, nested Ray, original response | Original loss 16, nested Ray 5 with Hit, then original observer and Rebuke 5 without Hit | [trial](trial.log)              |
| Dispatch only damage with a Hit                           | Omits the retaliation result; detected                                                   | [mutation](hit-only.log)        |
| Substitute damage amount for HP loss                      | Reports 4 instead of 3; detected                                                         | [mutation](amount-for-loss.log) |
| Existing authority checks                                 | Pass within fixture scope                                                                | [authority](authority.log)      |

Two accept/decline variants count as one configured interaction. Spike is a separate non-hit application. This bounded run does not establish new whole-series counts or greater nesting depth. The 512-input series and 11,160-run pressure repeat are deferred while the host is overloaded.

The host retains registered damage responders; a nested Unit cannot lose them by supplying its own attack rules. One application changes HP and produces source, target, amount, HP loss and an optional real Hit. Hit-local Trip and its failed-save response finish before the original damage responders. Rebuke and Spike use the same application without constructing a Hit. A new damage rule author calls this application; a responder registers the existing damage callback with the host. The author-facing occurrence identity remains chosen by the caller. Renamed Spark still applies again, so Runtime-admitted identity is not proved or repaired here.

Independent read-only review of the frozen source found no blocker within these checks. It also found that zero non-hit damage could ask Holy Aura's Concentration question. Follow-up `040a325926` guards common dispatch by positive damage amount, independently of HP loss; its execution is recorded separately when complete. The fixture has no Temporary HP, so a source-level predicate check is not an executed full-absorption test.

[Recorded commands](recorded-bounded-run.sh) preserve the original temporary paths and output plumbing. They require the frozen candidate and baseline trees and the workspace's tsx dependencies. [Portable replay](replay.sh) snapshots the baseline, repair and zero-damage follow-up from explicitly supplied revisions and runs controls only in scratch. Shell syntax is checked; this packaged batch has not been rerun. Its recorded proof used Node 22.22.2, while the repository currently pins Node 24; do not silently relabel that environment. No production route or migration gate changes.
