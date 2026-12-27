from pathlib import Path

src = Path("packages/battle-runtime/src/battle-runtime-readied-attack-transaction.test.ts")
source = src.read_text()
start = source.index("test.each([\n  { maintained: true, seeking: false }")
end = source.index("\nfunction replayUpcastSiphoningRepeat", start)
body = source[start:end]
body = body[body.index("    const casting ="):body.rindex("  },\n);")]
body = body.replace(
    "    const driver = restorePaidTouchHit(paidHit, seeking);",
    """    if (paidHit.tag !== "needsHoles") throw new Error("No Ready offer.");
    recordArchive(seeking ? "offer Seeking" : "offer", paidHit);
    const driver = restorePaidTouchHit(paidHit, seeking);""",
)
body = body.replace(
    "    const con = findHole(save.holes,",
    """    const saveStep = lastStep;
    if (!saveStep || saveStep.result.tag !== "needsHoles") throw new Error("No Ray save.");
    recordArchive(seeking ? "save Seeking" : "save", saveStep.result);
    const con = findHole(save.holes,""",
)
body = body.replace(
    "    expect(resumed.replaySubject)",
    """    const resumedStep = lastStep;
    if (!resumedStep || resumedStep.result.tag !== "needsHoles") throw new Error("No Touch damage.");
    recordArchive(seeking ? "Touch damage Seeking" : "Touch damage", resumedStep.result);
    if (!seeking) recordLive(maintained ? "save pass" : "save fail", resumedStep);
    expect(resumed.replaySubject)""",
)
body = body.replace(
    '    expect(finished.tag).toBe("settled");',
    """    if (!lastStep || lastStep.result.tag !== "settled") throw new Error("Touch did not settle.");
    if (!seeking) recordLive(maintained ? "damage after pass" : "damage after fail", lastStep);
    expect(finished.tag).toBe("settled");""",
)

source = source[:start] + source[end:]
old = """    const result = settleBattleRuntimeTransaction({
      session,
      transaction,
      operation,
    });"""
new = """    const input = { session, transaction, operation };
    const result = settleBattleRuntimeTransaction(input);
    lastStep = { input, result };"""
assert source.count(old) == 1
source = source.replace(old, new)
import sys
sys.stdout.write(
    source + "\n" + Path(__file__).with_name("timing.ts.txt").read_text()
    + "\nfunction prepareTimingFixture(maintained: boolean, seeking: boolean) {\n"
    + body + "\n}\n"
)
