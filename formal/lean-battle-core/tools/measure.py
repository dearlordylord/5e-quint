#!/usr/bin/env python3
"""Time one command and record peak memory. Appends one JSON line to --out.

usage: tools/measure.py --label L --out F [--timeout S] -- cmd...
peak_tree_mb: highest sampled RSS sum of the process tree (0.2 s samples).
peak_proc_mb: largest single child (rusage).
"""
import argparse, json, os, resource, signal, subprocess, sys, time


def tree_rss_mb(root):
    kids, rss = {}, {}
    for pid in os.listdir("/proc"):
        if not pid.isdigit():
            continue
        try:
            with open(f"/proc/{pid}/stat") as f:
                fields = f.read().rsplit(")", 1)[1].split()
        except OSError:
            continue
        kids.setdefault(int(fields[1]), []).append(int(pid))
        rss[int(pid)] = int(fields[21]) * os.sysconf("SC_PAGE_SIZE")
    total, todo = 0, [root]
    while todo:
        p = todo.pop()
        total += rss.get(p, 0)
        todo += kids.get(p, [])
    return total / 1e6


ap = argparse.ArgumentParser()
ap.add_argument("--label", required=True)
ap.add_argument("--out", required=True)
ap.add_argument("--timeout", type=float, default=1800)
ap.add_argument("cmd", nargs=argparse.REMAINDER)
a = ap.parse_args()
cmd = a.cmd[1:] if a.cmd[0] == "--" else a.cmd
if a.label.endswith("-full"):  # a clean build of 1000 modules can outlast the probe limit
    a.timeout = max(a.timeout, 3600)

load = os.getloadavg()[0]
log = f"{a.out}.{a.label}.log"
start, peak, timed_out = time.time(), 0.0, False
with open(log, "w") as f:
    p = subprocess.Popen(cmd, stdout=f, stderr=subprocess.STDOUT, start_new_session=True)
    while p.poll() is None:
        peak = max(peak, tree_rss_mb(p.pid))
        if time.time() - start > a.timeout:
            os.killpg(p.pid, signal.SIGKILL)
            timed_out = True
            p.wait()
        time.sleep(0.2)
wall = time.time() - start
ru = resource.getrusage(resource.RUSAGE_CHILDREN)
row = dict(label=a.label, wall_s=round(wall, 1), cpu_s=round(ru.ru_utime + ru.ru_stime, 1),
           peak_tree_mb=round(peak), peak_proc_mb=round(ru.ru_maxrss / 1024), exit=p.returncode,
           timeout=timed_out, load_start=round(load, 1), load_end=round(os.getloadavg()[0], 1))
print(json.dumps(row))
with open(a.out, "a") as f:
    f.write(json.dumps(row) + "\n")
