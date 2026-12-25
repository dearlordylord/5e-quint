#!/usr/bin/env python3
"""Time the `battle` executable. Median wall ms over repeated runs.

usage: tools/scenario_bench.py BATTLE N      (N = synthetic features in that build)
Cases: empty input (start-up), combo-long, 2000 dodge/end turns, and a short
battle with real words vs the same battle with the LAST synthetic features.
"""
import pathlib, statistics, subprocess, sys, time

ROOT = pathlib.Path(__file__).resolve().parent.parent
battle, n = sys.argv[1], int(sys.argv[2])


def short(attack, react, hold):
    return (f"grant 0 {attack}\ngrant 2 {react}\ngrant 1 {hold}\n{attack} 2\nd20 18\n{react}\ndice 4\n"
            f"end\nend\nend\n{hold} 0\nd20 2\nend\nend\nd20 1\nend\n")


cases = {"startup": "", "combo-long": (ROOT / "scenarios/combo-long.txt").read_text(),
         "2000-dodge-end": "dodge\nend\n" * 2000, "short-real": short("guiding-bolt", "shield", "hold-person")}
if n >= 5:
    last = n - n % 5 - 5  # kinds rotate: passive, attack, save, reaction, concentration
    cases["short-synthetic"] = short(f"syn-{last + 1}", f"syn-{last + 3}", f"syn-{last + 4}")

for label, text in cases.items():
    times = []
    for _ in range(41):
        t = time.perf_counter()
        out = subprocess.run([battle], input=text, capture_output=True, text=True, check=True).stdout
        times.append((time.perf_counter() - t) * 1000)
    bad = sum(l == "invalid" or l.startswith("rejected") for l in out.splitlines())
    print(f"N={n} {label}: median {statistics.median(times):.1f} ms, min {min(times):.1f}, "
          f"{len(out.splitlines())} lines, {bad} rejected")
